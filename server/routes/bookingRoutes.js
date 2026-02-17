const express = require("express");
const {
  createBooking,
  getAllBookings,
  getMyBookings,
  getOwnerBookings,
  updateBookingStatus
} = require("../controllers/bookingController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);
router.get("/", getAllBookings);
router.get("/my", getMyBookings);
router.get("/owner", getOwnerBookings);
router.post("/", createBooking);
router.patch("/:id/status", updateBookingStatus);

module.exports = router;
