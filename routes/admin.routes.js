const express = require("express");
const router = express.Router();
const adminController = require("../controllers/admin.controller");
const { authenticate, authorize } = require("../middlewares/auth.middleware");

// Apply authentication and admin middleware to all routes
router.use(authenticate, authorize("admin"));

// Dashboard statistics
router.get("/dashboard-stats", adminController.getDashboardStats);

// Cleaner performance
router.get("/cleaner-performance", adminController.getCleanerPerformance);

// Booking trends (for charts)
router.get("/booking-trends", adminController.getBookingTrends);

// Service distribution
router.get("/service-distribution", adminController.getServiceDistribution);

module.exports = router;
