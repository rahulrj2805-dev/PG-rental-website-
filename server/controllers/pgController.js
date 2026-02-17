const mongoose = require("mongoose");
const PG = require("../models/PG");
const {
  createLocalOwnerListing,
  getApprovedLocalPGs,
  getLocalOwnerListings,
  getLocalPendingListings,
  updateLocalListingApproval,
  updateLocalOwnerListing
} = require("../utils/fallbackPGStore");

const ROOM_TYPES = ["AC", "Non-AC", "Mixed"];
const PROPERTY_TYPES = ["Boys PG", "Girls PG", "Co-Living", "Hostel", "Family PG"];
const GENDER_OPTIONS = ["Male", "Female", "Any"];
const FURNISHING_OPTIONS = ["Furnished", "Semi-Furnished", "Basic"];

const samplePGs = [
  {
    title: "Skyline Premium PG",
    city: "Bangalore",
    address: "12th Main Road, Koramangala",
    landmark: "Near Forum Mall",
    location: "Koramangala, Bangalore",
    rent: 349,
    securityDeposit: 5000,
    availableFrom: new Date(),
    rating: 4.7,
    occupancy: "Single",
    roomType: "AC",
    propertyType: "Co-Living",
    genderPreference: "Any",
    furnishing: "Furnished",
    mealAvailable: true,
    powerBackup: true,
    parkingAvailable: true,
    cctvAvailable: true,
    amenities: ["WiFi", "AC", "Laundry", "Food", "Gym", "Power Backup"],
    image: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1400&q=80",
    featured: true,
    description: "Luxury PG with premium interiors, daily housekeeping and power backup.",
    contactPhone: "+91-98765-11111",
    approvalStatus: "approved",
    totalRooms: 12,
    availableRooms: 5,
    isAvailable: true
  },
  {
    title: "Urban Nest Co-Living",
    city: "Pune",
    address: "Phase 1, Hinjewadi",
    landmark: "Near Infosys Circle",
    location: "Hinjewadi, Pune",
    rent: 399,
    securityDeposit: 4500,
    availableFrom: new Date(),
    rating: 4.3,
    occupancy: "Double",
    roomType: "Mixed",
    propertyType: "Co-Living",
    genderPreference: "Any",
    furnishing: "Semi-Furnished",
    mealAvailable: true,
    powerBackup: false,
    parkingAvailable: true,
    cctvAvailable: true,
    amenities: ["WiFi", "Food", "Parking", "CCTV"],
    image: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1400&q=80",
    featured: true,
    description: "Affordable and clean PG near IT parks with homely food.",
    contactPhone: "+91-98765-22222",
    approvalStatus: "approved",
    totalRooms: 20,
    availableRooms: 8,
    isAvailable: true
  },
  {
    title: "Lakeview Comfort Stay",
    city: "Kolkata",
    address: "Salt Lake Sector 5",
    landmark: "Near City Centre",
    location: "Salt Lake, Kolkata",
    rent: 299,
    securityDeposit: 3000,
    availableFrom: new Date(),
    rating: 4.1,
    occupancy: "Triple",
    roomType: "Non-AC",
    propertyType: "Girls PG",
    genderPreference: "Female",
    furnishing: "Basic",
    mealAvailable: false,
    powerBackup: false,
    parkingAvailable: false,
    cctvAvailable: true,
    amenities: ["WiFi", "Laundry", "Study Room"],
    image: "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1400&q=80",
    featured: false,
    description: "Student-friendly PG with common lounge and study setup.",
    contactPhone: "+91-98765-33333",
    approvalStatus: "approved",
    totalRooms: 14,
    availableRooms: 0,
    isAvailable: false
  },
  {
    title: "Metro Heights PG",
    city: "Noida",
    address: "Sector 62, Noida",
    landmark: "Near Electronic City Metro",
    location: "Noida Sector 62",
    rent: 449,
    securityDeposit: 5500,
    availableFrom: new Date(),
    rating: 4.5,
    occupancy: "Single",
    roomType: "AC",
    propertyType: "Boys PG",
    genderPreference: "Male",
    furnishing: "Furnished",
    mealAvailable: true,
    powerBackup: true,
    parkingAvailable: true,
    cctvAvailable: true,
    amenities: ["WiFi", "AC", "Food", "Lift", "Security"],
    image: "https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1400&q=80",
    featured: true,
    description: "Modern rooms near metro station with biometric entry.",
    contactPhone: "+91-98765-44444",
    approvalStatus: "approved",
    totalRooms: 16,
    availableRooms: 3,
    isAvailable: true
  }
];

const withIds = samplePGs.map((item, index) => ({
  ...item,
  _id: `sample-${index + 1}`
}));

const isDbConnected = () => mongoose.connection.readyState === 1;

const parseBoolean = (value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  const normalized = String(value || "").trim().toLowerCase();
  return ["true", "1", "yes", "on"].includes(normalized);
};

const normalizeEnum = (value, allowed, fallback) => {
  const normalized = String(value || "").trim();
  return allowed.includes(normalized) ? normalized : fallback;
};

const filterItems = (items, { location, city, occupancy, maxRent }) => {
  return items.filter((pg) => {
    const matchesCity = city ? pg.city?.toLowerCase().includes(String(city).toLowerCase()) : true;
    const matchesLocation = location
      ? String(pg.location || "").toLowerCase().includes(String(location).toLowerCase())
      : true;
    const matchesOccupancy = occupancy ? pg.occupancy === occupancy : true;
    const matchesRent = maxRent ? pg.rent <= Number(maxRent) : true;
    return matchesCity && matchesLocation && matchesOccupancy && matchesRent;
  });
};

const getAllPGs = async (req, res, next) => {
  try {
    const { location, city, occupancy, maxRent } = req.query;

    if (!isDbConnected()) {
      const fallbackBase = [...withIds, ...getApprovedLocalPGs()];
      const filtered = filterItems(fallbackBase, { location, city, occupancy, maxRent });
      return res.json(filtered);
    }

    const query = { approvalStatus: "approved" };
    if (location) query.location = { $regex: location, $options: "i" };
    if (city) query.city = { $regex: city, $options: "i" };
    if (occupancy) query.occupancy = occupancy;
    if (maxRent) query.rent = { $lte: Number(maxRent) };

    const pgs = await PG.find(query).sort({ createdAt: -1 });
    res.json(pgs);
  } catch (error) {
    next(error);
  }
};

const getFeaturedPGs = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      const featured = [...withIds, ...getApprovedLocalPGs()].filter((item) => item.featured);
      return res.json(featured.slice(0, 6));
    }

    const featured = await PG.find({ featured: true, approvalStatus: "approved" }).limit(6);
    res.json(featured);
  } catch (error) {
    next(error);
  }
};

const getPGById = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      const pg = [...withIds, ...getApprovedLocalPGs()].find((item) => item._id === req.params.id);
      if (!pg) {
        res.status(404);
        throw new Error("PG not found");
      }
      return res.json(pg);
    }

    const pg = await PG.findOne({ _id: req.params.id, approvalStatus: "approved" });
    if (!pg) {
      res.status(404);
      throw new Error("PG not found");
    }

    res.json(pg);
  } catch (error) {
    next(error);
  }
};

const seedPGs = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(400).json({
        message: "MongoDB not connected. Start MongoDB to seed persistent data."
      });
    }

    await PG.deleteMany({});
    const created = await PG.insertMany(samplePGs);
    res.status(201).json({ message: "Seed data inserted", count: created.length });
  } catch (error) {
    next(error);
  }
};

const parseAmenities = (value) => {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (!value) return [];
  return String(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
};

const getUploadedFileUrl = (file) => {
  if (!file?.filename) return "";
  return `/uploads/pgs/${file.filename}`;
};

const resolveUploadedPhotos = (files = {}) => {
  return {
    image: getUploadedFileUrl(files.coverImage?.[0]),
    roomPhotos: {
      bedroom: getUploadedFileUrl(files.bedroomPhoto?.[0]),
      bathroom: getUploadedFileUrl(files.bathroomPhoto?.[0]),
      kitchen: getUploadedFileUrl(files.kitchenPhoto?.[0]),
      diningHall: getUploadedFileUrl(files.diningHallPhoto?.[0])
    }
  };
};

const parseRoomPhotoObject = (value) => {
  if (!value) return {};
  if (typeof value === "object" && !Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
    return {};
  } catch {
    return {};
  }
};

const mergeRoomPhotos = (body, uploadedPhotos, existingRoomPhotos = {}) => {
  const fromBody = parseRoomPhotoObject(body.roomPhotos);
  return {
    bedroom:
      uploadedPhotos.roomPhotos.bedroom ||
      fromBody.bedroom ||
      body.bedroomPhoto ||
      existingRoomPhotos.bedroom ||
      "",
    bathroom:
      uploadedPhotos.roomPhotos.bathroom ||
      fromBody.bathroom ||
      body.bathroomPhoto ||
      existingRoomPhotos.bathroom ||
      "",
    kitchen:
      uploadedPhotos.roomPhotos.kitchen ||
      fromBody.kitchen ||
      body.kitchenPhoto ||
      existingRoomPhotos.kitchen ||
      "",
    diningHall:
      uploadedPhotos.roomPhotos.diningHall ||
      fromBody.diningHall ||
      body.diningHallPhoto ||
      existingRoomPhotos.diningHall ||
      ""
  };
};

const buildOwnerListingPayload = (body, user, existingListing = null) => {
  const totalRooms = Math.max(1, Number(body.totalRooms || 1));
  const availableRooms = Math.min(totalRooms, Math.max(0, Number(body.availableRooms ?? totalRooms)));

  const city = String(body.city || "").trim();
  const address = String(body.address || "").trim();
  const landmark = String(body.landmark || "").trim();
  const locationInput = String(body.location || "").trim();
  const location = locationInput || [address, landmark, city].filter(Boolean).join(", ");

  const roomType = normalizeEnum(body.roomType, ROOM_TYPES, "Non-AC");
  const propertyType = normalizeEnum(body.propertyType, PROPERTY_TYPES, "Co-Living");
  const genderPreference = normalizeEnum(body.genderPreference, GENDER_OPTIONS, "Any");
  const furnishing = normalizeEnum(body.furnishing, FURNISHING_OPTIONS, "Furnished");

  const mealAvailable = parseBoolean(body.mealAvailable);
  const powerBackup = parseBoolean(body.powerBackup);
  const parkingAvailable = parseBoolean(body.parkingAvailable);
  const cctvAvailable = parseBoolean(body.cctvAvailable);

  const amenitySet = new Set(parseAmenities(body.amenities));
  amenitySet.add(roomType);
  amenitySet.add(propertyType);
  amenitySet.add(furnishing);
  if (mealAvailable) amenitySet.add("Food");
  if (powerBackup) amenitySet.add("Power Backup");
  if (parkingAvailable) amenitySet.add("Parking");
  if (cctvAvailable) amenitySet.add("CCTV");

  const availableFromInput = body.availableFrom ? new Date(body.availableFrom) : new Date();
  const availableFrom = Number.isNaN(availableFromInput.getTime()) ? new Date() : availableFromInput;
  const previousApproval = existingListing?.approvalStatus || "pending";
  const nextApprovalStatus =
    user?.role === "admin"
      ? String(body.approvalStatus || previousApproval)
      : previousApproval === "rejected"
        ? "pending"
        : previousApproval;

  return {
    title: String(body.title || "").trim(),
    city,
    address,
    landmark,
    location,
    rent: Number(body.rent || 0),
    securityDeposit: Math.max(0, Number(body.securityDeposit || 0)),
    availableFrom,
    occupancy: body.occupancy || "Single",
    roomType,
    propertyType,
    genderPreference,
    furnishing,
    mealAvailable,
    powerBackup,
    parkingAvailable,
    cctvAvailable,
    amenities: [...amenitySet].filter(Boolean),
    image: String(body.image || "").trim(),
    roomPhotos: body.roomPhotos || {
      bedroom: "",
      bathroom: "",
      kitchen: "",
      diningHall: ""
    },
    description: String(body.description || "").trim(),
    contactPhone: String(body.contactPhone || "").trim(),
    totalRooms,
    availableRooms,
    isAvailable: availableRooms > 0,
    featured: existingListing?.featured ?? false,
    owner: existingListing?.owner || user?._id,
    ownerName: existingListing?.ownerName || user?.name || "",
    approvalStatus: nextApprovalStatus
  };
};

const validateOwnerListingPayload = (payload, res) => {
  const requiredFields = ["title", "city", "location", "rent", "occupancy", "description", "contactPhone", "image"];
  const missing = requiredFields.filter((key) => !payload[key]);
  if (missing.length > 0) {
    res.status(400);
    throw new Error(`Missing required fields: ${missing.join(", ")}`);
  }
  if (!["Single", "Double", "Triple"].includes(payload.occupancy)) {
    res.status(400);
    throw new Error("Occupancy must be Single, Double or Triple.");
  }
  if (!ROOM_TYPES.includes(payload.roomType)) {
    res.status(400);
    throw new Error("Room type must be AC, Non-AC or Mixed.");
  }
  if (!PROPERTY_TYPES.includes(payload.propertyType)) {
    res.status(400);
    throw new Error("Invalid property type.");
  }
  if (!GENDER_OPTIONS.includes(payload.genderPreference)) {
    res.status(400);
    throw new Error("Invalid gender preference.");
  }
  if (!FURNISHING_OPTIONS.includes(payload.furnishing)) {
    res.status(400);
    throw new Error("Invalid furnishing type.");
  }
  if (Number.isNaN(payload.rent) || Number(payload.rent) <= 0) {
    res.status(400);
    throw new Error("Rent must be a positive number.");
  }

  const digits = String(payload.contactPhone || "").replace(/\D/g, "");
  if (digits.length < 10) {
    res.status(400);
    throw new Error("Contact phone must be at least 10 digits.");
  }
};

const createOwnerListing = async (req, res, next) => {
  try {
    const uploadedPhotos = resolveUploadedPhotos(req.files || {});
    const payloadBody = {
      ...req.body,
      image: uploadedPhotos.image || req.body.image || "",
      roomPhotos: mergeRoomPhotos(req.body, uploadedPhotos)
    };

    const payload = buildOwnerListingPayload(payloadBody, req.user);
    validateOwnerListingPayload(payload, res);

    if (!isDbConnected()) {
      const created = createLocalOwnerListing(payload);
      return res.status(201).json({
        ...created,
        message: "Listing submitted and waiting for admin approval."
      });
    }

    const created = await PG.create(payload);
    res.status(201).json({
      ...created.toObject(),
      message: "Listing submitted and waiting for admin approval."
    });
  } catch (error) {
    next(error);
  }
};

const updateOwnerListing = async (req, res, next) => {
  try {
    const isAdmin = req.user?.role === "admin";

    if (!isDbConnected()) {
      const current = getLocalOwnerListings(req.user._id, isAdmin).find(
        (item) => String(item._id) === String(req.params.id)
      );
      if (!current) {
        res.status(404);
        throw new Error("Listing not found.");
      }

      const uploadedPhotos = resolveUploadedPhotos(req.files || {});
      const payloadBody = {
        ...req.body,
        image: uploadedPhotos.image || req.body.image || current.image || "",
        roomPhotos: mergeRoomPhotos(req.body, uploadedPhotos, current.roomPhotos || {})
      };

      const payload = buildOwnerListingPayload(payloadBody, req.user, current);
      validateOwnerListingPayload(payload, res);

      const updated = updateLocalOwnerListing({
        id: req.params.id,
        payload,
        ownerId: req.user._id,
        isAdmin
      });

      if (!updated) {
        res.status(403);
        throw new Error("You can only edit your own listing.");
      }

      return res.json({
        ...updated,
        message: "Listing updated successfully."
      });
    }

    const listing = await PG.findById(req.params.id);
    if (!listing) {
      res.status(404);
      throw new Error("Listing not found.");
    }

    if (!isAdmin && String(listing.owner) !== String(req.user._id)) {
      res.status(403);
      throw new Error("You can only edit your own listing.");
    }

    const uploadedPhotos = resolveUploadedPhotos(req.files || {});
    const payloadBody = {
      ...req.body,
      image: uploadedPhotos.image || req.body.image || listing.image || "",
      roomPhotos: mergeRoomPhotos(req.body, uploadedPhotos, listing.roomPhotos || {})
    };

    const payload = buildOwnerListingPayload(payloadBody, req.user, listing.toObject());
    validateOwnerListingPayload(payload, res);

    listing.set(payload);
    await listing.save();

    const populated = await PG.findById(listing._id).populate("owner", "name mobile email role");
    res.json({
      ...populated.toObject(),
      message: "Listing updated successfully."
    });
  } catch (error) {
    next(error);
  }
};

const getOwnerListings = async (req, res, next) => {
  try {
    const isAdmin = req.user?.role === "admin";

    if (!isDbConnected()) {
      return res.json(getLocalOwnerListings(req.user._id, isAdmin));
    }

    const query = isAdmin ? {} : { owner: req.user._id };
    const listings = await PG.find(query).sort({ createdAt: -1 }).populate("owner", "name mobile email role");
    res.json(listings);
  } catch (error) {
    next(error);
  }
};

const getPendingListings = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.json(getLocalPendingListings());
    }

    const listings = await PG.find({ approvalStatus: "pending" })
      .sort({ createdAt: -1 })
      .populate("owner", "name mobile email role");

    res.json(listings);
  } catch (error) {
    next(error);
  }
};

const updateListingApproval = async (req, res, next) => {
  try {
    const { approvalStatus } = req.body;
    if (!["approved", "rejected", "pending"].includes(String(approvalStatus || ""))) {
      res.status(400);
      throw new Error("approvalStatus must be approved, rejected or pending.");
    }

    if (!isDbConnected()) {
      const updated = updateLocalListingApproval({
        id: req.params.id,
        approvalStatus
      });
      if (!updated) {
        res.status(404);
        throw new Error("Listing not found.");
      }
      return res.json(updated);
    }

    const listing = await PG.findById(req.params.id);
    if (!listing) {
      res.status(404);
      throw new Error("Listing not found.");
    }

    listing.approvalStatus = approvalStatus;
    await listing.save();
    const populated = await PG.findById(listing._id).populate("owner", "name mobile email role");
    res.json(populated);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllPGs,
  getFeaturedPGs,
  getPGById,
  seedPGs,
  createOwnerListing,
  updateOwnerListing,
  getOwnerListings,
  getPendingListings,
  updateListingApproval
};

