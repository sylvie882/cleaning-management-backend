// routes/auth.routes.js
const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
  getAllUsers,
  getUsersByRole,
  getAvailableCleaners,
  getUserById,
  updateUser,
  updateCleanerAvailability,
  deleteUser,
  deleteUser1,
} = require("../controllers/auth.controller");

const { authenticate, authorize } = require("../middlewares/auth.middleware");

// Public routes
router.post("/login", loginUser);

// Protected routes
router.post("/register", authenticate, authorize("admin"), registerUser);
router.get("/users", authenticate, authorize("admin", "manager"), getAllUsers);
router.get("/users/:id", authenticate, getUserById);
router.put("/users/:id", authenticate, updateUser);
// router.delete("/users/:id", authenticate, authorize("admin"), deleteUser);
router.delete("/users/:id", authenticate, authorize("admin"), deleteUser1);

router.get("/users/role/:role", authenticate, getUsersByRole);
router.get("/cleaners/available", authenticate, getAvailableCleaners);
router.patch(
  "/cleaners/:id/availability",
  authenticate,
  updateCleanerAvailability
);

module.exports = router;
