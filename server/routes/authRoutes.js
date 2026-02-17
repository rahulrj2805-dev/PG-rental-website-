const express = require("express");
const {
  getMe,
  loginUser,
  registerUser,
  requestRegisterOtp,
  requestForgotPasswordOtp,
  resetPasswordWithOtp,
  refreshAccessToken,
  logoutUser
} = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register/request-otp", requestRegisterOtp);
router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/refresh", refreshAccessToken);
router.post("/logout", logoutUser);
router.post("/forgot-password/request-otp", requestForgotPasswordOtp);
router.post("/forgot-password/reset", resetPasswordWithOtp);
router.get("/me", protect, getMe);

module.exports = router;
