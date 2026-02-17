const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const SupportTicket = require("../models/SupportTicket");
const User = require("../models/User");
const {
  createLocalSupportTicket,
  getAllLocalSupportTickets
} = require("../utils/fallbackSupportStore");

const ALLOWED_CATEGORIES = ["booking", "payment", "owner-listing", "technical", "other"];
const ALLOWED_PRIORITIES = ["low", "medium", "high", "urgent"];

const isDbConnected = () => mongoose.connection.readyState === 1;

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim()) return secret.trim();
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET is required in production.");
  }
  return "dev_jwt_secret_12345";
};

const normalizeMobile = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  return digits;
};

const createTicketId = () => {
  const now = new Date();
  const date = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate()
  ).padStart(2, "0")}`;
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `STSP-${date}-${rand}`;
};

const getOptionalUserFromAuth = async (req) => {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) return null;
  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded?.id) return null;
    if (!isDbConnected()) return null;
    const user = await User.findById(decoded.id).select("_id name email mobile role");
    return user || null;
  } catch {
    return null;
  }
};

const createSupportTicket = async (req, res, next) => {
  try {
    const optionalUser = await getOptionalUserFromAuth(req);
    const { name, mobile, email, category, priority, bookingCode, message } = req.body;

    const resolvedName = String(name || optionalUser?.name || "").trim();
    const resolvedMobile = normalizeMobile(mobile || optionalUser?.mobile || "");
    const resolvedEmail = String(email || optionalUser?.email || "").toLowerCase().trim();
    const resolvedCategory = String(category || "").trim();
    const resolvedPriority = String(priority || "medium").trim().toLowerCase();
    const resolvedBookingCode = bookingCode ? String(bookingCode).trim() : "";
    const resolvedMessage = String(message || "").trim();

    if (!resolvedName || !resolvedMobile || !resolvedCategory || !resolvedMessage) {
      res.status(400);
      throw new Error("name, mobile, category and message are required.");
    }

    if (resolvedMobile.length !== 10) {
      res.status(400);
      throw new Error("Enter a valid 10-digit mobile number.");
    }

    if (!ALLOWED_CATEGORIES.includes(resolvedCategory)) {
      res.status(400);
      throw new Error("Invalid category selected.");
    }

    if (!ALLOWED_PRIORITIES.includes(resolvedPriority)) {
      res.status(400);
      throw new Error("Invalid priority selected.");
    }

    if (resolvedMessage.length < 12) {
      res.status(400);
      throw new Error("Please provide issue details with at least 12 characters.");
    }

    const ticketPayload = {
      ticketId: createTicketId(),
      name: resolvedName,
      mobile: resolvedMobile,
      email: resolvedEmail,
      category: resolvedCategory,
      priority: resolvedPriority,
      bookingCode: resolvedBookingCode,
      message: resolvedMessage,
      status: "open",
      source: "web",
      user: optionalUser?._id || null
    };

    if (!isDbConnected()) {
      const created = createLocalSupportTicket(ticketPayload);
      return res.status(201).json({
        ...created,
        message: "Support ticket created successfully."
      });
    }

    const created = await SupportTicket.create(ticketPayload);
    res.status(201).json({
      ...created.toObject(),
      message: "Support ticket created successfully."
    });
  } catch (error) {
    next(error);
  }
};

const getAllSupportTickets = async (req, res, next) => {
  try {
    if (!req.user || req.user.role !== "admin") {
      res.status(403);
      throw new Error("Admin access required.");
    }

    if (!isDbConnected()) {
      return res.json(getAllLocalSupportTickets());
    }

    const tickets = await SupportTicket.find({})
      .sort({ createdAt: -1 })
      .populate("user", "name email mobile role");
    res.json(tickets);
  } catch (error) {
    next(error);
  }
};

module.exports = { createSupportTicket, getAllSupportTickets };
