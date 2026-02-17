const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const PG = require("../models/PG");
const {
  createLocalBooking,
  getAllLocalBookings,
  getLocalBookingsByUser,
  updateLocalBookingStatus
} = require("../utils/fallbackBookingStore");
const { getLocalOwnerListings } = require("../utils/fallbackPGStore");

const isDbConnected = () => mongoose.connection.readyState === 1;
const ensureAdmin = (req) => {
  if (!req.user || req.user.role !== "admin") {
    const error = new Error("Admin access required.");
    error.statusCode = 403;
    throw error;
  }
};

const normalizeStartDate = (inputDate) => {
  const date = new Date(inputDate);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(0, 0, 0, 0);
  return date;
};

const getCheckoutDate = (checkInDate, durationDays) => {
  const checkoutDate = new Date(checkInDate);
  checkoutDate.setDate(checkoutDate.getDate() + Number(durationDays));
  checkoutDate.setHours(0, 0, 0, 0);
  return checkoutDate;
};

const generateBookingCode = () => {
  const stamp = Date.now().toString().slice(-6);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `SS-${stamp}-${random}`;
};

const recalculatePgAvailability = async (pgId) => {
  const pg = await PG.findById(pgId);
  if (!pg) return;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const occupiedToday = await Booking.countDocuments({
    pg: pg._id,
    status: { $in: ["pending", "confirmed"] },
    checkInDate: { $lt: today },
    checkOutDate: { $gt: today }
  });

  const nextAvailableRooms = Math.max(0, Number(pg.totalRooms || 1) - occupiedToday);
  pg.availableRooms = nextAvailableRooms;
  pg.isAvailable = nextAvailableRooms > 0;
  await pg.save();
};

const createBooking = async (req, res, next) => {
  try {
    const { pgId, checkInDate, checkInTime, members, durationDays, idProofName, pgMeta } = req.body;
    if (!pgId || !checkInDate || !members || !durationDays) {
      res.status(400);
      throw new Error("pgId, checkInDate, members and durationDays are required.");
    }

    if (!isDbConnected()) {
      const parsedCheckInDate = normalizeStartDate(checkInDate);
      if (!parsedCheckInDate) {
        res.status(400);
        throw new Error("Invalid check-in date.");
      }
      const parsedDurationDays = Number(durationDays);
      if (Number.isNaN(parsedDurationDays) || parsedDurationDays < 1) {
        res.status(400);
        throw new Error("Duration days must be at least 1.");
      }

      const fallback = createLocalBooking({
        userId: req.user._id,
        userName: req.user.name,
        userEmail: req.user.email,
        pgMeta,
        checkInDate: parsedCheckInDate.toISOString(),
        checkOutDate: getCheckoutDate(parsedCheckInDate, parsedDurationDays).toISOString(),
        checkInTime: checkInTime || "",
        members: Number(members),
        durationDays: parsedDurationDays,
        roomNumber: Number(pgMeta?.roomNumber || 1),
        bookingCode: generateBookingCode(),
        idProofName: idProofName || "",
        amount: Number(pgMeta?.rent || 0) * parsedDurationDays,
        currency: "INR"
      });
      return res.status(201).json(fallback);
    }

    const pg = await PG.findById(pgId);
    if (!pg) {
      res.status(404);
      throw new Error("Selected PG not found.");
    }

    const parsedCheckInDate = normalizeStartDate(checkInDate);
    if (!parsedCheckInDate) {
      res.status(400);
      throw new Error("Invalid check-in date.");
    }

    const parsedDurationDays = Number(durationDays);
    if (Number.isNaN(parsedDurationDays) || parsedDurationDays < 1) {
      res.status(400);
      throw new Error("Duration days must be at least 1.");
    }
    const parsedMembers = Number(members);
    if (Number.isNaN(parsedMembers) || parsedMembers < 1) {
      res.status(400);
      throw new Error("Members must be at least 1.");
    }

    const checkOutDate = getCheckoutDate(parsedCheckInDate, parsedDurationDays);
    const totalRooms = Number(pg.totalRooms || 1);
    const overlapping = await Booking.find({
      pg: pg._id,
      status: { $in: ["pending", "confirmed"] },
      checkInDate: { $lt: checkOutDate },
      checkOutDate: { $gt: parsedCheckInDate }
    }).select("roomNumber");

    const usedRooms = new Set(overlapping.map((item) => Number(item.roomNumber)));
    let assignedRoom = null;
    for (let roomNo = 1; roomNo <= totalRooms; roomNo += 1) {
      if (!usedRooms.has(roomNo)) {
        assignedRoom = roomNo;
        break;
      }
    }

    if (!assignedRoom) {
      res.status(409);
      throw new Error("No rooms available for selected dates. Please choose different dates.");
    }

    const booking = await Booking.create({
      user: req.user._id,
      pg: pg._id,
      checkInDate: parsedCheckInDate,
      checkOutDate,
      checkInTime: checkInTime || "",
      members: parsedMembers,
      durationDays: parsedDurationDays,
      roomNumber: assignedRoom,
      bookingCode: generateBookingCode(),
      idProofName: idProofName || "",
      amount: Number(pg.rent || 0) * parsedDurationDays,
      currency: "INR",
      paymentStatus: "pending",
      paymentProvider: process.env.PAYMENT_PROVIDER || "manual"
    });

    await recalculatePgAvailability(pg._id);

    const populated = await Booking.findById(booking._id)
      .populate("pg", "title location rent occupancy image")
      .populate("user", "name email");

    res.status(201).json(populated);
  } catch (error) {
    next(error);
  }
};

const getMyBookings = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.json(getLocalBookingsByUser(req.user._id));
    }

    const bookings = await Booking.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .populate("pg", "title location rent occupancy image");

    res.json(bookings);
  } catch (error) {
    next(error);
  }
};

const getAllBookings = async (req, res, next) => {
  try {
    ensureAdmin(req);

    if (!isDbConnected()) {
      return res.json(getAllLocalBookings());
    }

    const bookings = await Booking.find({})
      .sort({ createdAt: -1 })
      .populate("pg", "title location rent occupancy image")
      .populate("user", "name email role");

    res.json(bookings);
  } catch (error) {
    if (error.statusCode) {
      res.status(error.statusCode);
    }
    next(error);
  }
};

const getOwnerBookings = async (req, res, next) => {
  try {
    const isAdmin = req.user?.role === "admin";
    const isOwner = req.user?.role === "owner";

    if (!isOwner && !isAdmin) {
      res.status(403);
      throw new Error("Owner access required.");
    }

    if (!isDbConnected()) {
      if (isAdmin) {
        return res.json(getAllLocalBookings());
      }

      const ownerListings = getLocalOwnerListings(req.user._id, false);
      const ownerPgIdSet = new Set(ownerListings.map((item) => String(item._id)));
      const ownerBookings = getAllLocalBookings().filter((item) =>
        ownerPgIdSet.has(String(item.pg?._id || item.pg))
      );
      return res.json(ownerBookings);
    }

    if (isAdmin) {
      const bookings = await Booking.find({})
        .sort({ createdAt: -1 })
        .populate("pg", "title city location rent occupancy image owner")
        .populate("user", "name email mobile role");
      return res.json(bookings);
    }

    const ownerPgs = await PG.find({ owner: req.user._id }).select("_id");
    if (!ownerPgs.length) {
      return res.json([]);
    }

    const ownerPgIds = ownerPgs.map((item) => item._id);
    const bookings = await Booking.find({ pg: { $in: ownerPgIds } })
      .sort({ createdAt: -1 })
      .populate("pg", "title city location rent occupancy image owner")
      .populate("user", "name email mobile role");

    res.json(bookings);
  } catch (error) {
    if (error.statusCode) {
      res.status(error.statusCode);
    }
    next(error);
  }
};

const updateBookingStatus = async (req, res, next) => {
  try {
    ensureAdmin(req);
    const { status } = req.body;
    if (!status || !["pending", "confirmed", "cancelled"].includes(status)) {
      res.status(400);
      throw new Error("Valid status is required.");
    }

    if (!isDbConnected()) {
      const updated = updateLocalBookingStatus(req.params.id, status);
      if (!updated) {
        res.status(404);
        throw new Error("Booking not found.");
      }
      return res.json(updated);
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      res.status(404);
      throw new Error("Booking not found.");
    }

    booking.status = status;
    await booking.save();
    await recalculatePgAvailability(booking.pg);

    const populated = await Booking.findById(booking._id)
      .populate("pg", "title location rent occupancy image")
      .populate("user", "name email role");

    res.json(populated);
  } catch (error) {
    if (error.statusCode) {
      res.status(error.statusCode);
    }
    next(error);
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getAllBookings,
  getOwnerBookings,
  updateBookingStatus
};
