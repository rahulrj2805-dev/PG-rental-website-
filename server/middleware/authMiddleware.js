const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const { findUserById, toPublicUser } = require("../utils/fallbackStore");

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

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      res.status(401);
      throw new Error("Not authorized. Missing token.");
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded.tokenType && decoded.tokenType !== "access") {
      res.status(401);
      throw new Error("Invalid token type.");
    }
    let user = null;

    if (isDbConnected()) {
      user = await User.findById(decoded.id).select("-password");
    }

    if (!user && isFallbackAuthEnabled()) {
      const localUser = findUserById(decoded.id);
      if (localUser) {
        user = toPublicUser(localUser);
      }
    }

    if (!user) {
      res.status(401);
      throw new Error("User not found for this token.");
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403);
      return next(new Error("Access denied for this role."));
    }
    next();
  };
};

module.exports = { protect, authorizeRoles };
