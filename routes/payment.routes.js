// routes/paymentRoutes.js
const express = require("express");
const router = express.Router();
const {
  createPayment,
  getAllPayments,
  getPaymentById,
  updatePaymentStatus,
  verifyPayment,
  getPaymentStats,
  getFinancialStats,
  getPaymentsByBookingId,
  processRefund,
} = require("../controllers/payment.controller");
const { authenticate, authorize } = require("../middlewares/auth.middleware");

// Public routes (no authentication required)
// Create payment (for client payments)
router.post("/", createPayment);

// Protected routes (authentication required)
// IMPORTANT: Specific routes must come BEFORE parameterized routes

// Statistics routes - must come before /:id
router.get(
  "/stats",
  authenticate,
  authorize("manager", "accountant"),
  getPaymentStats
);
router.get(
  "/financial-stats",
  authenticate,
  authorize("manager", "accountant"),
  getFinancialStats
);

// Booking-specific payments - must come before /:id
router.get("/booking/:bookingId", authenticate, getPaymentsByBookingId);

// Get all payments (with filtering and pagination)
router.get(
  "/",
  authenticate,
  authorize("manager", "accountant", "head_of_cleaning"),
  getAllPayments
);

// Get payment by ID - must come AFTER specific routes
router.get("/:id", authenticate, getPaymentById);

// Update payment status
router.put(
  "/:id/status",
  authenticate,
  authorize("manager", "accountant"),
  updatePaymentStatus
);

// Verify payment
router.put(
  "/:id/verify",
  authenticate,
  authorize("manager", "accountant"),
  verifyPayment
);

// Process refund
router.put(
  "/:id/refund",
  authenticate,
  authorize("manager", "accountant"),
  processRefund
);

module.exports = router;
