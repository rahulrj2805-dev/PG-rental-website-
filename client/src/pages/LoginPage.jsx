import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { detectUserLocation } from "../utils/location";

const AUTH_API = "/api/auth";

const normalizeMobile = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  return digits;
};

const withDetectedLocation = async (user) => {
  try {
    const location = await detectUserLocation();
    return {
      ...user,
      currentCity: location.city || user.currentCity || "",
      currentLocationLabel: location.label || user.currentLocationLabel || "",
      currentCoords:
        typeof location.lat === "number" && typeof location.lng === "number"
          ? { lat: location.lat, lng: location.lng }
          : user.currentCoords || null
    };
  } catch {
    return user;
  }
};

const LoginPage = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login"); // login | register | forgot
  const [form, setForm] = useState({
    name: "",
    mobile: "",
    password: "",
    otp: "",
    newPassword: ""
  });
  const [registerStep, setRegisterStep] = useState("form"); // form | otp
  const [forgotStep, setForgotStep] = useState("request"); // request | verify
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setInterval(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const resetUi = () => {
    setRegisterStep("form");
    setForgotStep("request");
    setCooldown(0);
    setMessage("");
    setIsError(false);
    setForm((prev) => ({ ...prev, otp: "", newPassword: "" }));
  };

  const onInputChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const requestOtp = async (kind) => {
    const mobile = normalizeMobile(form.mobile);
    if (mobile.length !== 10) {
      setIsError(true);
      setMessage("Please enter a valid 10-digit mobile number.");
      return null;
    }

    setLoading(true);
    setMessage("");
    setIsError(false);

    const endpoint =
      kind === "register" ? "register/request-otp" : "forgot-password/request-otp";
    try {
      const response = await fetch(`${AUTH_API}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile })
      });
      const raw = await response.text();
      const data = raw ? JSON.parse(raw) : {};
      if (!response.ok) {
        throw new Error(data.message || "Unable to send OTP.");
      }
      setCooldown(30);
      setMessage(data.debugOtp ? `OTP sent. Demo OTP: ${data.debugOtp}` : data.message);
      return true;
    } catch (error) {
      setIsError(false);
      setIsError(true);
      setMessage(String(error.message || "Unable to send OTP."));
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const mobile = normalizeMobile(form.mobile);

    if (mode === "login") {
      if (mobile.length !== 10) {
        setIsError(true);
        setMessage("Please enter a valid 10-digit mobile number.");
        return;
      }
      if (!form.password) {
        setIsError(true);
        setMessage("Please enter password.");
        return;
      }

      setLoading(true);
      setMessage("");
      setIsError(false);
      try {
        const response = await fetch(`${AUTH_API}/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mobile, password: form.password })
        });
        const raw = await response.text();
        const data = raw ? JSON.parse(raw) : {};
        if (!response.ok) throw new Error(data.message || "Login failed.");
        const enrichedUser = await withDetectedLocation(data);
        localStorage.setItem("stayspace_user", JSON.stringify(enrichedUser));
        setMessage("Login successful.");
        navigate("/");
      } catch (error) {
        setIsError(true);
        setMessage(String(error.message || "Login failed."));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === "register") {
      if (!form.name.trim()) {
        setIsError(true);
        setMessage("Please enter your name.");
        return;
      }
      if (mobile.length !== 10) {
        setIsError(true);
        setMessage("Please enter a valid 10-digit mobile number.");
        return;
      }
      if (!form.password) {
        setIsError(true);
        setMessage("Please enter password.");
        return;
      }

      if (registerStep === "form") {
        const ok = await requestOtp("register");
        if (ok) setRegisterStep("otp");
        return;
      }

      if (!form.otp.trim()) {
        setIsError(true);
        setMessage("Please enter OTP.");
        return;
      }

      setLoading(true);
      setMessage("");
      setIsError(false);
      try {
        const response = await fetch(`${AUTH_API}/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name,
            mobile,
            password: form.password,
            otp: form.otp
          })
        });
        const raw = await response.text();
        const data = raw ? JSON.parse(raw) : {};
        if (!response.ok) throw new Error(data.message || "Registration failed.");
        const enrichedUser = await withDetectedLocation(data);
        localStorage.setItem("stayspace_user", JSON.stringify(enrichedUser));
        setMessage("Registration successful. Logged in.");
        navigate("/");
      } catch (error) {
        setIsError(true);
        setMessage(String(error.message || "Registration failed."));
      } finally {
        setLoading(false);
      }
      return;
    }

    // forgot
    if (mobile.length !== 10) {
      setIsError(true);
      setMessage("Please enter a valid 10-digit mobile number.");
      return;
    }

    if (forgotStep === "request") {
      const ok = await requestOtp("forgot");
      if (ok) setForgotStep("verify");
      return;
    }

    if (!form.otp.trim()) {
      setIsError(true);
      setMessage("Please enter OTP.");
      return;
    }
    if (form.newPassword.length < 6) {
      setIsError(true);
      setMessage("New password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch(`${AUTH_API}/forgot-password/reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile, otp: form.otp, newPassword: form.newPassword })
      });
      const raw = await response.text();
      const data = raw ? JSON.parse(raw) : {};
      if (!response.ok) throw new Error(data.message || "Reset failed.");
      setMessage(data.message || "Password reset successful. Please login.");
      setMode("login");
      resetUi();
    } catch (error) {
      setIsError(true);
      setMessage(String(error.message || "Reset failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="login-page">
      <div className="login-layout">
        <div className="login-hero-panel">
          <p className="login-hero-brand">StaySpace</p>
          <h2>Premium stays across India&apos;s top cities.</h2>
          <p>
            Smart booking experience, verified owners, faster approvals, and city-wise premium
            listings.
          </p>
        </div>

        <div className="login-panel">
          <p className="login-ribbon">Sign up now and unlock priority booking benefits</p>
          <p className="login-eyebrow">Member Access</p>
          <h1>
            {mode === "login"
              ? "Login to StaySpace"
              : mode === "register"
                ? "Create your StaySpace account"
                : "Reset your password"}
          </h1>
          <p className="login-sub">Use your mobile number for secure access.</p>

          <div className="auth-switch">
            <button
              type="button"
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                resetUi();
              }}
            >
              Login
            </button>
            <button
              type="button"
              className={mode === "register" ? "active" : ""}
              onClick={() => {
                setMode("register");
                resetUi();
              }}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="login-form">
            {mode === "register" && (
              <>
                <label htmlFor="name">Full Name</label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  placeholder="Your full name"
                  value={form.name}
                  onChange={onInputChange}
                />
              </>
            )}

            <label htmlFor="mobile">Mobile Number</label>
            <input
              id="mobile"
              name="mobile"
              type="tel"
              placeholder="10-digit mobile number"
              value={form.mobile}
              onChange={onInputChange}
            />

            {mode === "login" && (
              <>
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={onInputChange}
                />
              </>
            )}

            {mode === "register" && (
              <>
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="Set a password"
                  value={form.password}
                  onChange={onInputChange}
                />

                {registerStep === "otp" && (
                  <>
                    <label htmlFor="otp">OTP</label>
                    <input
                      id="otp"
                      name="otp"
                      type="text"
                      placeholder="Enter OTP"
                      value={form.otp}
                      onChange={onInputChange}
                    />
                    <button
                      type="button"
                      className="forgot-link"
                      disabled={cooldown > 0 || loading}
                      onClick={async () => {
                        const ok = await requestOtp("register");
                        if (ok) setRegisterStep("otp");
                      }}
                    >
                      {cooldown > 0 ? `Resend OTP (${cooldown}s)` : "Resend OTP"}
                    </button>
                  </>
                )}
              </>
            )}

            {mode === "forgot" && (
              <>
                {forgotStep === "verify" && (
                  <>
                    <label htmlFor="otp">OTP</label>
                    <input
                      id="otp"
                      name="otp"
                      type="text"
                      placeholder="Enter OTP"
                      value={form.otp}
                      onChange={onInputChange}
                    />
                    <label htmlFor="newPassword">New Password</label>
                    <input
                      id="newPassword"
                      name="newPassword"
                      type="password"
                      placeholder="Set a new password"
                      value={form.newPassword}
                      onChange={onInputChange}
                    />
                    <button
                      type="button"
                      className="forgot-link"
                      disabled={cooldown > 0 || loading}
                      onClick={async () => {
                        const ok = await requestOtp("forgot");
                        if (ok) setForgotStep("verify");
                      }}
                    >
                      {cooldown > 0 ? `Resend OTP (${cooldown}s)` : "Resend OTP"}
                    </button>
                  </>
                )}
              </>
            )}

            <button type="submit" disabled={loading}>
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Login"
                  : mode === "register"
                    ? registerStep === "form"
                      ? "Send OTP"
                      : "Verify OTP & Register"
                    : forgotStep === "request"
                      ? "Send OTP"
                      : "Verify OTP & Reset"}
            </button>
          </form>

          {mode === "login" && (
            <button
              type="button"
              className="forgot-link"
              onClick={() => {
                setMode("forgot");
                resetUi();
              }}
            >
              Forgot Password?
            </button>
          )}

          {message && <p className={`login-message ${isError ? "error" : "success"}`}>{message}</p>}

          <Link to="/" className="back-home">
            Back to Home
          </Link>
        </div>
      </div>
    </section>
  );
};

export default LoginPage;
