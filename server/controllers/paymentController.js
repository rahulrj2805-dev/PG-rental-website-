const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const {
  findLocalBookingById,
  updateLocalBookingPayment
} = require("../utils/fallbackBookingStore");

const isDbConnected = () => mongoose.connection.readyState === 1;

const getPaymentProvider = () => process.env.PAYMENT_PROVIDER || "manual";
const getCurrency = () => process.env.PAYMENT_CURRENCY || "INR";

const ensureBookingAccess = (booking, user) => {
  if (!booking || !user) return false;
  if (user.role === "admin") return true;
  const bookingUserId = String(booking.user?._id || booking.user || "");
  return bookingUserId === String(user._id);
};

const createPaymentIntentId = () =>
  `PAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

const createPaymentIntent = async (req, res, next) => {
  try {
    const { bookingId } = req.body;
    if (!bookingId) {
      res.status(400);
      throw new Error("bookingId is required.");
    }

    const paymentProvider = getPaymentProvider();
    const currency = getCurrency();

    if (!isDbConnected()) {
      const booking = findLocalBookingById(bookingId);
      if (!booking) {
        res.status(404);
        throw new Error("Booking not found.");
      }
      if (!ensureBookingAccess(booking, req.user)) {
        res.status(403);
        throw new Error("Access denied for this booking.");
      }
      if (booking.paymentStatus === "paid") {
        return res.json({
          bookingId: booking._id,
          amount: booking.amount,
          currency: booking.currency || currency,
          paymentProvider,
          paymentStatus: booking.paymentStatus,
          paymentIntentId: booking.paymentIntentId || ""
        });
      }

      const paymentIntentId = createPaymentIntentId();
      const updated = updateLocalBookingPayment({
        bookingId,
        paymentStatus: "processing",
        paymentIntentId,
        paymentProvider
      });
      return res.json({
        bookingId: updated._id,
        amount: updated.amount,
        currency: updated.currency || currency,
        paymentProvider,
        paymentStatus: updated.paymentStatus,
        paymentIntentId
      });
    }

    const booking = await Booking.findById(bookingId).populate("user", "_id role");
    if (!booking) {
      res.status(404);
      throw new Error("Booking not found.");
    }
    if (!ensureBookingAccess(booking, req.user)) {
      res.status(403);
      throw new Error("Access denied for this booking.");
    }

    if (booking.paymentStatus === "paid") {
      return res.json({
        bookingId: booking._id,
        amount: booking.amount,
        currency: booking.currency || currency,
        paymentProvider: booking.paymentProvider || paymentProvider,
        paymentStatus: booking.paymentStatus,
        paymentIntentId: booking.paymentIntentId || ""
      });
    }

    const paymentIntentId = createPaymentIntentId();
    booking.paymentProvider = paymentProvider;
    booking.paymentStatus = "processing";
    booking.paymentIntentId = paymentIntentId;
    booking.currency = currency;
    await booking.save();

    return res.json({
      bookingId: booking._id,
      amount: booking.amount,
      currency: booking.currency || currency,
      paymentProvider: booking.paymentProvider || paymentProvider,
      paymentStatus: booking.paymentStatus,
      paymentIntentId
    });
  } catch (error) {
    next(error);
  }
};

const confirmPayment = async (req, res, next) => {
  try {
    const { bookingId, paymentTransactionId } = req.body;
    if (!bookingId || !paymentTransactionId) {
      res.status(400);
      throw new Error("bookingId and paymentTransactionId are required.");
    }

    if (!isDbConnected()) {
      const booking = findLocalBookingById(bookingId);
      if (!booking) {
        res.status(404);
        throw new Error("Booking not found.");
      }
      if (!ensureBookingAccess(booking, req.user)) {
        res.status(403);
        throw new Error("Access denied for this booking.");
      }

      const updated = updateLocalBookingPayment({
        bookingId,
        paymentStatus: "paid",
        paymentTransactionId: String(paymentTransactionId).trim(),
        paymentPaidAt: new Date().toISOString()
      });
      updated.status = "confirmed";
      return res.json(updated);
    }

    const booking = await Booking.findById(bookingId).populate("user", "_id role");
    if (!booking) {
      res.status(404);
      throw new Error("Booking not found.");
    }
    if (!ensureBookingAccess(booking, req.user)) {
      res.status(403);
      throw new Error("Access denied for this booking.");
    }

    booking.paymentStatus = "paid";
    booking.paymentTransactionId = String(paymentTransactionId).trim();
    booking.paymentPaidAt = new Date();
    booking.status = "confirmed";
    await booking.save();

    const populated = await Booking.findById(booking._id)
      .populate("pg", "title location rent occupancy image")
      .populate("user", "name email role");
    res.json(populated);
  } catch (error) {
    next(error);
  }
};

module.exports = { createPaymentIntent, confirmPayment };
