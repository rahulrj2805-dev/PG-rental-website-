const express = require("express");
const {
  getAllPGs,
  getFeaturedPGs,
  getPGById,
  seedPGs,
  createOwnerListing,
  updateOwnerListing,
  getOwnerListings,
  getPendingListings,
  updateListingApproval
} = require("../controllers/pgController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const { ownerListingUpload } = require("../middleware/uploadMiddleware");

const router = express.Router();

router.get("/", getAllPGs);
router.get("/featured", getFeaturedPGs);
router.post("/owner", protect, authorizeRoles("owner", "admin"), ownerListingUpload, createOwnerListing);
router.patch("/owner/:id", protect, authorizeRoles("owner", "admin"), ownerListingUpload, updateOwnerListing);
router.get("/owner/mine", protect, authorizeRoles("owner", "admin"), getOwnerListings);
router.get("/admin/pending", protect, authorizeRoles("admin"), getPendingListings);
router.patch("/admin/:id/approval", protect, authorizeRoles("admin"), updateListingApproval);
router.get("/seed", seedPGs);
router.post("/seed", seedPGs);
router.get("/:id", getPGById);

module.exports = router;
