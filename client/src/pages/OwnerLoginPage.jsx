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

const parseApiResponse = async (response) => {
  const raw = await response.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return { message: raw };
  }
};

const OwnerLoginPage = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [registerStep, setRegisterStep] = useState("form");
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [form, setForm] = useState({
    name: "",
    mobile: "",
    password: "",
    otp: ""
  });

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const resetUi = () => {
    setRegisterStep("form");
    setCooldown(0);
    setMessage("");
    setIsError(false);
    setForm((prev) => ({ ...prev, otp: "" }));
  };

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const requestOtp = async () => {
    const mobile = normalizeMobile(form.mobile);
    if (mobile.length !== 10) {
      setIsError(true);
      setMessage("Please enter a valid 10-digit mobile number.");
      return false;
    }

    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      const response = await fetch(`${AUTH_API}/register/request-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile })
      });
      const data = await parseApiResponse(response);
      if (!response.ok) {
        throw new Error(data.message || "Unable to send OTP.");
      }
      setCooldown(30);
      setMessage(data.debugOtp ? `OTP sent. Demo OTP: ${data.debugOtp}` : data.message || "OTP sent successfully.");
      return true;
    } catch (error) {
      setIsError(true);
      setMessage(String(error.message || "Unable to send OTP."));
      return false;
    } finally {
      setLoading(false);
    }
  };

  const loginOwner = async () => {
    const mobile = normalizeMobile(form.mobile);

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
      const data = await parseApiResponse(response);
      if (!response.ok) {
        throw new Error(data.message || "Owner login failed.");
      }

      if (!["owner", "admin"].includes(String(data.role || ""))) {
        throw new Error("This mobile is not registered as owner. Please create owner account first.");
      }

      const enriched = await withDetectedLocation(data);
      localStorage.setItem("stayspace_user", JSON.stringify(enriched));
      navigate("/owner/dashboard");
    } catch (error) {
      setIsError(true);
      setMessage(String(error.message || "Owner login failed."));
    } finally {
      setLoading(false);
    }
  };

  const registerOwner = async () => {
    const mobile = normalizeMobile(form.mobile);

    if (!form.name.trim()) {
      setIsError(true);
      setMessage("Please enter owner name.");
      return;
    }
    if (mobile.length !== 10) {
      setIsError(true);
      setMessage("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!form.password || form.password.length < 6) {
      setIsError(true);
      setMessage("Password must be at least 6 characters.");
      return;
    }

    if (registerStep === "form") {
      const ok = await requestOtp();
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
          name: form.name.trim(),
          mobile,
          password: form.password,
          otp: form.otp.trim(),
          role: "owner"
        })
      });
      const data = await parseApiResponse(response);
      if (!response.ok) {
        throw new Error(data.message || "Owner registration failed.");
      }

      const enriched = await withDetectedLocation(data);
      localStorage.setItem("stayspace_user", JSON.stringify(enriched));
      setMessage("Owner account created successfully.");
      navigate("/owner/dashboard");
    } catch (error) {
      setIsError(true);
      setMessage(String(error.message || "Owner registration failed."));
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (mode === "login") {
      await loginOwner();
      return;
    }
    await registerOwner();
  };

  return (
    <section className="login-page owner-login-page">
      <div className="login-layout owner-login-layout">
        <div className="login-hero-panel owner-hero-panel">
          <p className="login-hero-brand">StaySpace Partner</p>
          <h2>List your property and get quality tenants faster.</h2>
          <p>
            Owner dashboard with smart listing form, room details, and real-time approval tracking.
          </p>
          <ul className="owner-hero-points">
            <li>Phone-based secure owner access</li>
            <li>AC / Non-AC, room type, and facility setup</li>
            <li>Track listing status from one panel</li>
          </ul>
        </div>

        <div className="login-panel owner-auth-panel">
          <p className="login-ribbon">Owner Access Portal</p>
          <p className="login-eyebrow">List Your Property</p>
          <h1>{mode === "login" ? "Owner Login" : "Create Owner Account"}</h1>
          <p className="login-sub">Login with your mobile number to manage property listings.</p>

          <div className="auth-switch">
            <button
              type="button"
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                resetUi();
              }}
            >
              Owner Login
            </button>
            <button
              type="button"
              className={mode === "register" ? "active" : ""}
              onClick={() => {
                setMode("register");
                resetUi();
              }}
            >
              Owner Register
            </button>
          </div>

          <form className="login-form" onSubmit={onSubmit}>
            {mode === "register" && (
              <>
                <label htmlFor="ownerName">Owner Name</label>
                <input
                  id="ownerName"
                  type="text"
                  value={form.name}
                  onChange={(event) => setField("name", event.target.value)}
                  placeholder="Full owner name"
                />
              </>
            )}

            <label htmlFor="ownerMobile">Mobile Number</label>
            <input
              id="ownerMobile"
              type="tel"
              value={form.mobile}
              onChange={(event) => setField("mobile", event.target.value)}
              placeholder="10-digit mobile number"
            />

            <label htmlFor="ownerPassword">Password</label>
            <input
              id="ownerPassword"
              type="password"
              value={form.password}
              onChange={(event) => setField("password", event.target.value)}
              placeholder="Enter password"
            />

            {mode === "register" && registerStep === "otp" && (
              <>
                <label htmlFor="ownerOtp">OTP</label>
                <input
                  id="ownerOtp"
                  type="text"
                  value={form.otp}
                  onChange={(event) => setField("otp", event.target.value)}
                  placeholder="Enter received OTP"
                />
                <button
                  type="button"
                  className="forgot-link"
                  disabled={cooldown > 0 || loading}
                  onClick={requestOtp}
                >
                  {cooldown > 0 ? `Resend OTP (${cooldown}s)` : "Resend OTP"}
                </button>
              </>
            )}

            <button type="submit" disabled={loading}>
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Login to Owner Panel"
                  : registerStep === "form"
                    ? "Send OTP"
                    : "Verify OTP & Continue"}
            </button>
          </form>

          {message && <p className={`login-message ${isError ? "error" : "success"}`}>{message}</p>}

          <div className="owner-auth-links">
            <Link to="/login" className="back-home">User Login</Link>
            <Link to="/" className="back-home">Back to Home</Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default OwnerLoginPage;
