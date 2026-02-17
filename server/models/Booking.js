const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    pg: { type: mongoose.Schema.Types.ObjectId, ref: "PG", required: true },
    checkInDate: { type: Date, required: true },
    checkOutDate: { type: Date, required: true },
    checkInTime: { type: String, default: "" },
    members: { type: Number, required: true, min: 1 },
    durationDays: { type: Number, required: true, min: 1 },
    roomNumber: { type: Number, required: true, min: 1 },
    bookingCode: { type: String, required: true },
    idProofName: { type: String, default: "" },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },
    paymentStatus: {
      type: String,
      enum: ["pending", "processing", "paid", "failed", "refunded"],
      default: "pending"
    },
    paymentProvider: { type: String, default: "manual" },
    paymentIntentId: { type: String, default: "" },
    paymentTransactionId: { type: String, default: "" },
    paymentPaidAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled"],
      default: "pending"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Booking", bookingSchema);
