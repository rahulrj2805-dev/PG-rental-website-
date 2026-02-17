const mongoose = require("mongoose");

const pgSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    city: { type: String, required: true },
    address: { type: String, default: "" },
    landmark: { type: String, default: "" },
    location: { type: String, required: true },
    rent: { type: Number, required: true },
    securityDeposit: { type: Number, default: 0, min: 0 },
    availableFrom: { type: Date, default: Date.now },
    rating: { type: Number, default: 4.2 },
    occupancy: { type: String, enum: ["Single", "Double", "Triple"], required: true },
    roomType: { type: String, enum: ["AC", "Non-AC", "Mixed"], default: "Non-AC" },
    propertyType: {
      type: String,
      enum: ["Boys PG", "Girls PG", "Co-Living", "Hostel", "Family PG"],
      default: "Co-Living"
    },
    genderPreference: {
      type: String,
      enum: ["Male", "Female", "Any"],
      default: "Any"
    },
    furnishing: {
      type: String,
      enum: ["Furnished", "Semi-Furnished", "Basic"],
      default: "Furnished"
    },
    mealAvailable: { type: Boolean, default: false },
    powerBackup: { type: Boolean, default: false },
    parkingAvailable: { type: Boolean, default: false },
    cctvAvailable: { type: Boolean, default: false },
    amenities: [{ type: String }],
    image: { type: String, required: true },
    roomPhotos: {
      bedroom: { type: String, default: "" },
      bathroom: { type: String, default: "" },
      kitchen: { type: String, default: "" },
      diningHall: { type: String, default: "" }
    },
    featured: { type: Boolean, default: false },
    description: { type: String, required: true },
    contactPhone: { type: String, required: true },
    totalRooms: { type: Number, default: 1, min: 1 },
    availableRooms: { type: Number, default: 1, min: 0 },
    isAvailable: { type: Boolean, default: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "approved"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("PG", pgSchema);
