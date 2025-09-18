// routes/booking.routes.js
const express = require("express");
const { authenticate, authorize } = require("../middlewares/auth.middleware");
const router = express.Router();
const {
  createBooking,
  getBookingById,
  getBookingByToken,
  submitRating,
  getAllBookings,
  getPendingBookings,
  getCleanerBookings,
  getCleanerBookingsById, // New function for admin/head_cleaner
  updateBookingStatus,
  updateCleanerProgress,
  getBookingStats,
  approveBudget,
} = require("../controllers/booking.controller");

// Public routes (no authentication required)
router.post("/", createBooking);
router.get("/:id/:token", getBookingByToken);
router.post("/:id/:token/rate", submitRating);
router.post("/:id/:token/approve-budget", approveBudget);

// Protected routes (authentication required)
// IMPORTANT: Specific routes must come BEFORE parameterized routes

// Stats route - must come before /:id
router.get(
  "/stats",
  authenticate,
  authorize("manager", "head_cleaner", "admin"),
  getBookingStats
);

// Pending bookings - must come before /:id
router.get(
  "/pending",
  authenticate,
  authorize("head_cleaner", "admin"),
  getPendingBookings
);

// Cleaner bookings for authenticated cleaner - must come before /:id
router.get("/cleaner", authenticate, authorize("cleaner"), getCleanerBookings);

// Get bookings for a specific cleaner (admin/head_cleaner only)
router.get(
  "/cleaner/:cleanerId",
  authenticate,
  authorize("head_cleaner", "admin"),
  getCleanerBookingsById
);

// Get all bookings
router.get(
  "/",
  authenticate,
  authorize("manager", "head_cleaner", "admin"),
  getAllBookings
);

// Get booking by ID - must come AFTER specific routes
router.get("/:id", authenticate, getBookingById);

// Update booking status
router.put(
  "/:id",
  authenticate,
  authorize("head_cleaner", "admin"),
  updateBookingStatus
);

// Update cleaner progress
router.put(
  "/:id/progress",
  authenticate,
  authorize("cleaner"),
  updateCleanerProgress
);

module.exports = router;
