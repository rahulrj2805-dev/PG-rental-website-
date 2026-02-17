const express = require("express");
const { createSupportTicket, getAllSupportTickets } = require("../controllers/supportController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", createSupportTicket);
router.get("/", protect, getAllSupportTickets);

module.exports = router;
