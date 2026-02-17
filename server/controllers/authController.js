const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const RefreshToken = require("../models/RefreshToken");
const {
  createUser,
  findUserByMobile,
  updateUserPasswordByMobile,
  toPublicUser
} = require("../utils/fallbackStore");
const {
  isTwilioVerifyEnabled,
  sendOtpViaTwilio,
  verifyOtpViaTwilio
} = require("../services/smsProvider");

const isDbConnected = () => mongoose.connection.readyState === 1;
const getEnvBoolean = (value, defaultValue) => {
  if (value === undefined) return defaultValue;
  return String(value).toLowerCase() === "true";
};

const isFallbackAuthEnabled = () => getEnvBoolean(process.env.ALLOW_FALLBACK_AUTH, false);
const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim()) return secret.trim();

  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET is required in production.");
  }
  return "dev_jwt_secret_12345";
};
const getJwtExpiry = () => process.env.JWT_EXPIRES_IN || "1d";
const OTP_EXPIRY_MS = 5 * 60 * 1000;
const otpStore = new Map();
const refreshTokenStore = new Map();
const authAttemptStore = new Map();
const AUTH_RATE_LIMIT_WINDOW_MS = Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000);
const AUTH_RATE_LIMIT_MAX_ATTEMPTS = Number(process.env.AUTH_RATE_LIMIT_MAX_ATTEMPTS || 8);
const REFRESH_TOKEN_EXPIRES_DAYS = Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS || 30);

const createAccessToken = (id) =>
  jwt.sign({ id, tokenType: "access" }, getJwtSecret(), { expiresIn: getJwtExpiry() });

const hashToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");

const newRefreshToken = () => crypto.randomBytes(48).toString("hex");

const getRefreshExpiryDate = () => {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRES_DAYS);
  return expiresAt;
};

const normalizeMobile = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  return digits;
};

const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000));
const shouldFallbackToLocalOtp = () => (process.env.TWILIO_FALLBACK_ON_ERROR || "true") === "true";
const isRegisterOtpRequired = () => (process.env.REGISTER_OTP_REQUIRED || "true") === "true";
const getClientIp = (req) => {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
};

const getRateLimitKey = (action, req, mobile) =>
  `${action}:${getClientIp(req)}:${normalizeMobile(mobile || "na")}`;

const readAttempts = (key) => {
  const now = Date.now();
  const item = authAttemptStore.get(key);
  if (!item) return { count: 0, firstAt: now };
  if (now - item.firstAt > AUTH_RATE_LIMIT_WINDOW_MS) {
    authAttemptStore.delete(key);
    return { count: 0, firstAt: now };
  }
  return item;
};

const throwIfRateLimited = (action, req, mobile, res) => {
  const key = getRateLimitKey(action, req, mobile);
  const entry = readAttempts(key);
  if (entry.count < AUTH_RATE_LIMIT_MAX_ATTEMPTS) {
    return key;
  }

  const retryAfterSec = Math.ceil((AUTH_RATE_LIMIT_WINDOW_MS - (Date.now() - entry.firstAt)) / 1000);
  res.setHeader("Retry-After", String(Math.max(1, retryAfterSec)));
  res.status(429);
  throw new Error("Too many attempts. Please try again later.");
};

const increaseAttempts = (key) => {
  const entry = readAttempts(key);
  authAttemptStore.set(key, {
    count: entry.count + 1,
    firstAt: entry.firstAt
  });
};

const clearAttempts = (key) => {
  authAttemptStore.delete(key);
};

const ensureAuthBackendAvailable = (res) => {
  if (!isDbConnected() && !isFallbackAuthEnabled()) {
    res.status(503);
    throw new Error("Database not connected. Start MongoDB or enable ALLOW_FALLBACK_AUTH.");
  }
};

const issueAuthTokens = async ({ userId, req }) => {
  const refreshToken = newRefreshToken();
  const tokenHash = hashToken(refreshToken);
  const expiresAt = getRefreshExpiryDate();

  if (isDbConnected()) {
    await RefreshToken.create({
      user: userId,
      tokenHash,
      expiresAt,
      createdByIp: getClientIp(req)
    });
  } else {
    refreshTokenStore.set(tokenHash, {
      userId: String(userId),
      tokenHash,
      expiresAt: expiresAt.toISOString(),
      revokedAt: null,
      replacedByTokenHash: null,
      createdByIp: getClientIp(req)
    });
  }

  return {
    token: createAccessToken(userId),
    refreshToken,
    accessTokenExpiresIn: getJwtExpiry(),
    refreshTokenExpiresAt: expiresAt.toISOString()
  };
};

const findRefreshTokenRecord = async (refreshToken) => {
  const tokenHash = hashToken(refreshToken);
  if (isDbConnected()) {
    const record = await RefreshToken.findOne({ tokenHash });
    return { tokenHash, record };
  }
  const record = refreshTokenStore.get(tokenHash) || null;
  return { tokenHash, record };
};

const revokeRefreshRecord = async ({ record, tokenHash, replacedByTokenHash = null }) => {
  if (!record) return;
  if (isDbConnected()) {
    record.revokedAt = new Date();
    if (replacedByTokenHash) {
      record.replacedByTokenHash = replacedByTokenHash;
    }
    await record.save();
    return;
  }
  const next = {
    ...record,
    revokedAt: new Date().toISOString(),
    replacedByTokenHash: replacedByTokenHash || record.replacedByTokenHash || null
  };
  refreshTokenStore.set(tokenHash, next);
};

const createLocalOtpPayload = (mobile) => {
  const otp = generateOtp();
  otpStore.set(mobile, {
    otp,
    expiresAt: Date.now() + OTP_EXPIRY_MS
  });

  const payload = {
    provider: "local",
    message: "OTP sent successfully.",
    expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000)
  };
  if (process.env.NODE_ENV !== "production") {
    payload.debugOtp = otp;
  }
  return { otp, payload };
};

const registerUser = async (req, res, next) => {
  try {
    ensureAuthBackendAvailable(res);
    const { name, email, mobile, password, otp, role } = req.body;

    if (!name || !mobile || !password) {
      res.status(400);
      throw new Error("Name, mobile number and password are required.");
    }

    const normalizedMobile = normalizeMobile(mobile);
    if (normalizedMobile.length !== 10) {
      res.status(400);
      throw new Error("Enter a valid 10-digit mobile number.");
    }

    const normalizedEmail = email ? email.toLowerCase().trim() : `${normalizedMobile}@stayspace.local`;
    const normalizedRole = String(role || "user").toLowerCase();
    const allowedRole = normalizedRole === "owner" ? "owner" : "user";
    const existing = isDbConnected()
      ? await User.findOne({ mobile: normalizedMobile })
      : findUserByMobile(normalizedMobile);

    if (existing) {
      res.status(409);
      throw new Error("User already exists with this mobile number.");
    }

    if (isRegisterOtpRequired()) {
      if (!otp) {
        res.status(400);
        throw new Error("OTP is required to complete registration.");
      }

      const localOtpEntry = otpStore.get(normalizedMobile);
      if (!localOtpEntry && isTwilioVerifyEnabled()) {
        const isValidOtp = await verifyOtpViaTwilio(normalizedMobile, otp);
        if (!isValidOtp) {
          res.status(400);
          throw new Error("Invalid or expired OTP.");
        }
      } else {
        if (!localOtpEntry) {
          res.status(400);
          throw new Error("OTP not requested. Please request OTP first.");
        }

        if (Date.now() > localOtpEntry.expiresAt) {
          otpStore.delete(normalizedMobile);
          res.status(400);
          throw new Error("OTP expired. Please request a new OTP.");
        }

        if (String(localOtpEntry.otp) !== String(otp).trim()) {
          res.status(400);
          throw new Error("Invalid OTP.");
        }
      }

      if (localOtpEntry) {
        otpStore.delete(normalizedMobile);
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = isDbConnected()
      ? await User.create({
          name: name.trim(),
          email: normalizedEmail,
          mobile: normalizedMobile,
          password: hashedPassword,
          role: allowedRole
        })
      : createUser({
          name: name.trim(),
          email: normalizedEmail,
          mobile: normalizedMobile,
          password: hashedPassword,
          role: allowedRole
        });

    const publicUser = isDbConnected() ? user : toPublicUser(user);
    const authTokens = await issueAuthTokens({ userId: publicUser._id, req });

    res.status(201).json({
      _id: publicUser._id,
      name: publicUser.name,
      email: publicUser.email,
      mobile: publicUser.mobile,
      role: publicUser.role,
      token: authTokens.token,
      refreshToken: authTokens.refreshToken,
      accessTokenExpiresIn: authTokens.accessTokenExpiresIn,
      refreshTokenExpiresAt: authTokens.refreshTokenExpiresAt
    });
  } catch (error) {
    next(error);
  }
};

const requestRegisterOtp = async (req, res, next) => {
  try {
    ensureAuthBackendAvailable(res);
    const { mobile } = req.body;
    if (!mobile) {
      res.status(400);
      throw new Error("Mobile number is required.");
    }

    const normalizedMobile = normalizeMobile(mobile);
    if (normalizedMobile.length !== 10) {
      res.status(400);
      throw new Error("Enter a valid 10-digit mobile number.");
    }

    throwIfRateLimited("register-otp", req, normalizedMobile, res);

    const existing = isDbConnected()
      ? await User.findOne({ mobile: normalizedMobile })
      : findUserByMobile(normalizedMobile);

    if (existing) {
      res.status(409);
      throw new Error("User already exists with this mobile number.");
    }

    if (isTwilioVerifyEnabled()) {
      try {
        const payload = await sendOtpViaTwilio(normalizedMobile);
        clearAttempts(getRateLimitKey("register-otp", req, normalizedMobile));
        return res.json({ ...payload, provider: "twilio" });
      } catch (twilioError) {
        if (!shouldFallbackToLocalOtp()) {
          increaseAttempts(getRateLimitKey("register-otp", req, normalizedMobile));
          res.status(400);
          throw new Error(
            `OTP SMS failed: ${twilioError.message || "Twilio verification could not send OTP."}`
          );
        }
      }
    }

    const local = createLocalOtpPayload(normalizedMobile);
    clearAttempts(getRateLimitKey("register-otp", req, normalizedMobile));
    res.json(local.payload);
  } catch (error) {
    next(error);
  }
};

const loginUser = async (req, res, next) => {
  try {
    ensureAuthBackendAvailable(res);
    const { mobile, password } = req.body;
    if (!mobile || !password) {
      res.status(400);
      throw new Error("Mobile number and password are required.");
    }

    const normalizedMobile = normalizeMobile(mobile);
    if (normalizedMobile.length !== 10) {
      res.status(400);
      throw new Error("Enter a valid 10-digit mobile number.");
    }

    const loginAttemptKey = throwIfRateLimited("login", req, normalizedMobile, res);

    const user = isDbConnected()
      ? await User.findOne({ mobile: normalizedMobile })
      : findUserByMobile(normalizedMobile);

    if (!user) {
      increaseAttempts(loginAttemptKey);
      res.status(401);
      throw new Error("Invalid mobile number or password.");
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      increaseAttempts(loginAttemptKey);
      res.status(401);
      throw new Error("Invalid mobile number or password.");
    }
    clearAttempts(loginAttemptKey);

    const publicUser = isDbConnected() ? user : toPublicUser(user);
    const authTokens = await issueAuthTokens({ userId: publicUser._id, req });

    res.json({
      _id: publicUser._id,
      name: publicUser.name,
      email: publicUser.email,
      mobile: publicUser.mobile,
      role: publicUser.role,
      token: authTokens.token,
      refreshToken: authTokens.refreshToken,
      accessTokenExpiresIn: authTokens.accessTokenExpiresIn,
      refreshTokenExpiresAt: authTokens.refreshTokenExpiresAt
    });
  } catch (error) {
    next(error);
  }
};

const requestForgotPasswordOtp = async (req, res, next) => {
  try {
    ensureAuthBackendAvailable(res);
    const { mobile } = req.body;
    if (!mobile) {
      res.status(400);
      throw new Error("Mobile number is required.");
    }

    const normalizedMobile = normalizeMobile(mobile);
    if (normalizedMobile.length !== 10) {
      res.status(400);
      throw new Error("Enter a valid 10-digit mobile number.");
    }

    throwIfRateLimited("forgot-otp", req, normalizedMobile, res);

    const user = isDbConnected()
      ? await User.findOne({ mobile: normalizedMobile })
      : findUserByMobile(normalizedMobile);

    if (!user) {
      res.status(404);
      throw new Error("No user found with this mobile number.");
    }

    if (isTwilioVerifyEnabled()) {
      try {
        const payload = await sendOtpViaTwilio(normalizedMobile);
        clearAttempts(getRateLimitKey("forgot-otp", req, normalizedMobile));
        return res.json({ ...payload, provider: "twilio" });
      } catch (twilioError) {
        if (!shouldFallbackToLocalOtp()) {
          increaseAttempts(getRateLimitKey("forgot-otp", req, normalizedMobile));
          res.status(400);
          throw new Error(
            `OTP SMS failed: ${twilioError.message || "Twilio verification could not send OTP."}`
          );
        }
      }
    }

    const local = createLocalOtpPayload(normalizedMobile);
    clearAttempts(getRateLimitKey("forgot-otp", req, normalizedMobile));
    res.json(local.payload);
  } catch (error) {
    next(error);
  }
};

const resetPasswordWithOtp = async (req, res, next) => {
  try {
    ensureAuthBackendAvailable(res);
    const { mobile, otp, newPassword } = req.body;
    if (!mobile || !otp || !newPassword) {
      res.status(400);
      throw new Error("Mobile number, OTP and new password are required.");
    }

    if (String(newPassword).length < 6) {
      res.status(400);
      throw new Error("Password must be at least 6 characters.");
    }

    const normalizedMobile = normalizeMobile(mobile);
    if (normalizedMobile.length !== 10) {
      res.status(400);
      throw new Error("Enter a valid 10-digit mobile number.");
    }

    const localOtpEntry = otpStore.get(normalizedMobile);

    if (!localOtpEntry && isTwilioVerifyEnabled()) {
      const isValidOtp = await verifyOtpViaTwilio(normalizedMobile, otp);
      if (!isValidOtp) {
        res.status(400);
        throw new Error("Invalid or expired OTP.");
      }
    } else {
      if (!localOtpEntry) {
        res.status(400);
        throw new Error("OTP not requested. Please request OTP first.");
      }

      if (Date.now() > localOtpEntry.expiresAt) {
        otpStore.delete(normalizedMobile);
        res.status(400);
        throw new Error("OTP expired. Please request a new OTP.");
      }

      if (String(localOtpEntry.otp) !== String(otp).trim()) {
        res.status(400);
        throw new Error("Invalid OTP.");
      }
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    if (isDbConnected()) {
      const user = await User.findOne({ mobile: normalizedMobile });
      if (!user) {
        res.status(404);
        throw new Error("No user found with this mobile number.");
      }
      user.password = hashedPassword;
      await user.save();
    } else {
      const updated = updateUserPasswordByMobile({
        mobile: normalizedMobile,
        password: hashedPassword
      });
      if (!updated) {
        res.status(404);
        throw new Error("No user found with this mobile number.");
      }
    }

    if (localOtpEntry) {
      otpStore.delete(normalizedMobile);
    }
    res.json({ message: "Password reset successful. Please login." });
  } catch (error) {
    next(error);
  }
};

const refreshAccessToken = async (req, res, next) => {
  try {
    ensureAuthBackendAvailable(res);
    const { refreshToken } = req.body;
    if (!refreshToken) {
      res.status(400);
      throw new Error("Refresh token is required.");
    }

    const { tokenHash, record } = await findRefreshTokenRecord(refreshToken);
    if (!record) {
      res.status(401);
      throw new Error("Invalid refresh token.");
    }

    const now = new Date();
    const expiresAt = new Date(record.expiresAt);
    const isRevoked = Boolean(record.revokedAt);
    if (isRevoked || Number.isNaN(expiresAt.getTime()) || expiresAt <= now) {
      res.status(401);
      throw new Error("Refresh token expired or revoked.");
    }

    const userId = String(record.user || record.userId || "");
    if (!userId) {
      res.status(401);
      throw new Error("Invalid refresh token owner.");
    }

    const newTokens = await issueAuthTokens({ userId, req });
    await revokeRefreshRecord({
      record,
      tokenHash,
      replacedByTokenHash: hashToken(newTokens.refreshToken)
    });

    res.json({
      token: newTokens.token,
      refreshToken: newTokens.refreshToken,
      accessTokenExpiresIn: newTokens.accessTokenExpiresIn,
      refreshTokenExpiresAt: newTokens.refreshTokenExpiresAt
    });
  } catch (error) {
    next(error);
  }
};

const logoutUser = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.json({ message: "Logged out." });
    }

    const { tokenHash, record } = await findRefreshTokenRecord(refreshToken);
    await revokeRefreshRecord({ record, tokenHash });

    res.json({ message: "Logged out." });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    res.json(req.user);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  registerUser,
  requestRegisterOtp,
  loginUser,
  requestForgotPasswordOtp,
  resetPasswordWithOtp,
  refreshAccessToken,
  logoutUser,
  getMe
};

