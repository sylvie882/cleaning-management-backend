// controllers/auth.controller.js
const User = require("../models/user.model");
const { StatusCodes } = require("http-status-codes");
const {
  BadRequestError,
  UnauthenticatedError,
  NotFoundError,
  ForbiddenError,
} = require("../utils/errors");

// Register User - Only for Admin
const registerUser = async (req, res) => {
  try {
    // Extract only the fields we want to allow
    const { name, email, password, phone, role } = req.body;

    // Validate required fields
    if (!name || !email || !password || !phone) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: "Please provide name, email, password, and phone number",
      });
    }

    // Validate role if provided
    const allowedRoles = [
      "cleaner",
      "head_cleaner",
      "accountant",
      "manager",
      "admin",
    ];
    if (role && !allowedRoles.includes(role)) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: "Invalid role provided",
      });
    }

    // Create user with only allowed fields
    const userData = { name, email, password, phone };
    if (role) userData.role = role;

    const user = await User.create(userData);

    res.status(StatusCodes.CREATED).json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    // Handle duplicate email error
    if (error.code === 11000) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: "Email already exists",
      });
    }

    // Handle validation errors
    if (error.name === "ValidationError") {
      const errors = Object.values(error.errors).map((err) => err.message);
      return res.status(StatusCodes.BAD_REQUEST).json({
        error: errors.join(", "),
      });
    }

    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      error: "Something went wrong",
    });
  }
};

// Login User
const loginUser = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new BadRequestError("Please provide email and password");
  }

  const user = await User.findOne({ email });
  if (!user) {
    throw new UnauthenticatedError("Invalid credentials");
  }

  // Check if user is active
  if (user.status !== "active") {
    throw new UnauthenticatedError("Account is inactive. Please contact admin");
  }

  const isPasswordCorrect = await user.comparePassword(password);
  if (!isPasswordCorrect) {
    throw new UnauthenticatedError("Invalid credentials");
  }

  // Generate token
  const token = user.createJWT();
  res.status(StatusCodes.OK).json({
    user: {
      id: user._id,
      name: user.name,
      role: user.role,
    },
    token,
  });
};

// Get all users - Admin only
const getAllUsers = async (req, res) => {
  const users = await User.find({}).select("-password");
  res.status(StatusCodes.OK).json({ users, count: users.length });
};

// Get users by role - Admin and specific role access
const getUsersByRole = async (req, res) => {
  const { role } = req.params;
  const { status, isActive, isAvailable } = req.query;

  // Validate role parameter
  const allowedRoles = [
    "cleaner",
    "head_cleaner",
    "accountant",
    "manager",
    "admin",
  ];

  if (!allowedRoles.includes(role)) {
    throw new BadRequestError("Invalid role specified");
  }

  // Check authorization - more flexible access control
  const userRole = req.user.role;
  const allowedAccess = {
    admin: ["cleaner", "head_cleaner", "accountant", "manager", "admin"],
    manager: ["cleaner", "head_cleaner"],
    head_cleaner: ["cleaner"],
    accountant: [], // Can be expanded based on business needs
  };

  if (!allowedAccess[userRole] || !allowedAccess[userRole].includes(role)) {
    throw new ForbiddenError(`Not authorized to access ${role} information`);
  }

  // Build query
  let query = { role };

  // Add status filter if provided
  if (status) {
    query.status = status;
  }

  // For cleaner-specific filters
  if (role === "cleaner") {
    if (isActive !== undefined) {
      query.status = isActive === "true" ? "active" : "inactive";
    }
    if (isAvailable !== undefined) {
      query.isAvailable = isAvailable === "true";
    }
  }

  try {
    const users = await User.find(query)
      .select("-password")
      .sort({ createdAt: -1 });

    // Add additional cleaner-specific data if needed
    let responseData = users;
    if (role === "cleaner") {
      // Import Booking model for cleaner statistics
      const Booking = require("../models/booking.model");

      responseData = await Promise.all(
        users.map(async (user) => {
          // Get completed bookings count
          const completedTasks = await Booking.countDocuments({
            assignedCleaner: user._id,
            status: "completed",
          });

          // Get average rating
          const ratedBookings = await Booking.find({
            assignedCleaner: user._id,
            status: "completed",
            "rating.score": { $exists: true },
          }).select("rating");

          const averageRating =
            ratedBookings.length > 0
              ? ratedBookings.reduce(
                  (sum, booking) => sum + booking.rating.score,
                  0
                ) / ratedBookings.length
              : 0;

          // Calculate on-time percentage (simplified - can be enhanced based on business logic)
          const totalAssignedBookings = await Booking.countDocuments({
            assignedCleaner: user._id,
            status: { $in: ["completed", "in_progress"] },
          });

          const onTimeBookings = await Booking.countDocuments({
            assignedCleaner: user._id,
            status: "completed",
            // Add logic for on-time completion if you have scheduled vs actual completion times
          });

          const onTimePercentage =
            totalAssignedBookings > 0
              ? Math.round((onTimeBookings / totalAssignedBookings) * 100)
              : 0;

          return {
            ...user.toObject(),
            completedTasks,
            rating: parseFloat(averageRating.toFixed(1)),
            onTimePercentage,
            profileImage: user.profileImage || null,
            isActive: user.status === "active", // Map status to isActive for frontend compatibility
          };
        })
      );
    }

    res.status(StatusCodes.OK).json({
      users: responseData,
      count: users.length,
      role: role,
    });
  } catch (error) {
    throw new BadRequestError("Error fetching users");
  }
};

// Get available cleaners - Specific endpoint for booking assignments
const getAvailableCleaners = async (req, res) => {
  // Check authorization
  const userRole = req.user.role;
  if (!["admin", "manager", "head_cleaner"].includes(userRole)) {
    throw new ForbiddenError("Not authorized to access cleaner information");
  }

  try {
    const availableCleaners = await User.find({
      role: "cleaner",
      status: "active",
      isAvailable: true,
    })
      .select("-password")
      .sort({ rating: -1, completedTasks: -1 }); // Sort by rating and experience

    const cleanersWithStats = availableCleaners.map((cleaner) => ({
      _id: cleaner._id,
      name: cleaner.name,
      email: cleaner.email,
      phone: cleaner.phone,
      rating: cleaner.rating || 0,
      completedTasks: cleaner.completedTasks || 0,
      onTimePercentage: cleaner.onTimePercentage || 0,
      profileImage: cleaner.profileImage || null,
      isAvailable: cleaner.isAvailable,
      isActive: cleaner.status === "active", // Map status to isActive for frontend compatibility
      createdAt: cleaner.createdAt,
    }));

    res.status(StatusCodes.OK).json({
      cleaners: cleanersWithStats,
      count: cleanersWithStats.length,
    });
  } catch (error) {
    throw new BadRequestError("Error fetching available cleaners");
  }
};

// Get user by ID - Admin, or user themselves
const getUserById = async (req, res) => {
  const { id: userId } = req.params;

  // Check if user is admin or the user themselves
  if (req.user.role !== "admin" && req.user.userId !== userId) {
    throw new ForbiddenError("Not authorized to access this information");
  }

  const user = await User.findOne({ _id: userId }).select("-password");
  if (!user) {
    throw new NotFoundError(`No user with id ${userId}`);
  }

  res.status(StatusCodes.OK).json({ user });
};

// Update user - Admin, user themselves, or head_cleaner updating cleaners
const updateUser = async (req, res) => {
  const { id: userId } = req.params;

  console.log("🔧 UpdateUser Debug:");
  console.log("User ID to update:", userId);
  console.log("Requesting user role:", req.user.role);
  console.log("Requesting user ID:", req.user.userId);
  console.log("Update data:", req.body);

  // Check authorization
  const userRole = req.user.role;
  const isAdmin = userRole === "admin";
  const isSelfUpdate = req.user.userId === userId;

  // Allow head_cleaner to update cleaner status
  const isHeadCleanerUpdatingCleaner = userRole === "head_cleaner";

  console.log("Authorization checks:");
  console.log("- Is admin:", isAdmin);
  console.log("- Is self update:", isSelfUpdate);
  console.log(
    "- Is head_cleaner updating cleaner:",
    isHeadCleanerUpdatingCleaner
  );

  if (!isAdmin && !isSelfUpdate && !isHeadCleanerUpdatingCleaner) {
    console.log("❌ Authorization failed");
    throw new ForbiddenError("Not authorized to update this user");
  }

  // For head_cleaner, only allow updating cleaner status and availability
  if (isHeadCleanerUpdatingCleaner) {
    console.log("🔍 Head cleaner authorization check");
    const allowedFields = ["isActive", "isAvailable", "status"];
    const updateFields = Object.keys(req.body);

    console.log("Allowed fields:", allowedFields);
    console.log("Requested fields:", updateFields);

    const hasUnauthorizedFields = updateFields.some(
      (field) => !allowedFields.includes(field)
    );
    if (hasUnauthorizedFields) {
      console.log("❌ Unauthorized fields detected");
      throw new ForbiddenError(
        "Head of cleaning can only update cleaner status and availability"
      );
    }

    // Verify the user being updated is actually a cleaner
    const targetUser = await User.findById(userId).select("role");
    console.log("Target user role:", targetUser?.role);

    if (!targetUser || targetUser.role !== "cleaner") {
      console.log("❌ Target user is not a cleaner");
      throw new ForbiddenError(
        "Head of cleaning can only update cleaner accounts"
      );
    }

    console.log("✅ Head cleaner authorization passed");
  }

  // Don't allow role updates unless admin
  if (req.body.role && !isAdmin) {
    console.log("❌ Non-admin trying to update role");
    throw new ForbiddenError("Not authorized to change role");
  }

  // Handle isActive field - sync with status field
  const updateData = { ...req.body };
  if (updateData.isActive !== undefined) {
    updateData.status = updateData.isActive ? "active" : "inactive";
    console.log("Synced isActive to status:", updateData.status);
  }

  console.log("Final update data:", updateData);

  const user = await User.findOneAndUpdate({ _id: userId }, updateData, {
    new: true,
    runValidators: true,
  }).select("-password");

  if (!user) {
    console.log("❌ User not found");
    throw new NotFoundError(`No user with id ${userId}`);
  }

  console.log("✅ User updated successfully");

  // Add isActive field to response for frontend compatibility
  const responseUser = {
    ...user.toObject(),
    isActive: user.status === "active",
  };

  console.log("Response user:", responseUser);

  res.status(StatusCodes.OK).json({ user: responseUser });
};

// Update cleaner availability - For head_cleaner and admin
const updateCleanerAvailability = async (req, res) => {
  const { id: cleanerId } = req.params;
  const { isAvailable } = req.body;

  // Check authorization
  const userRole = req.user.role;
  if (!["admin", "manager", "head_cleaner"].includes(userRole)) {
    throw new ForbiddenError("Not authorized to update cleaner availability");
  }

  if (typeof isAvailable !== "boolean") {
    throw new BadRequestError("isAvailable must be a boolean value");
  }

  const cleaner = await User.findOneAndUpdate(
    { _id: cleanerId, role: "cleaner" },
    { isAvailable },
    { new: true, runValidators: true }
  ).select("-password");

  if (!cleaner) {
    throw new NotFoundError(`No cleaner found with id ${cleanerId}`);
  }

  res.status(StatusCodes.OK).json({
    message: `Cleaner availability updated to ${
      isAvailable ? "available" : "busy"
    }`,
    cleaner: {
      id: cleaner._id,
      name: cleaner.name,
      isAvailable: cleaner.isAvailable,
    },
  });
};

// Delete/Deactivate user - Admin only
const deleteUser = async (req, res) => {
  const { id: userId } = req.params;

  // Soft delete - change status to inactive
  const user = await User.findOneAndUpdate(
    { _id: userId },
    { status: "inactive" },
    { new: true }
  );

  if (!user) {
    throw new NotFoundError(`No user with id ${userId}`);
  }

  res.status(StatusCodes.OK).json({ message: "User deactivated successfully" });
};
// Delete user permanently - Admin only
const deleteUser1 = async (req, res) => {
  const { id: userId } = req.params;

  // Find and delete the user completely from database
  const user = await User.findByIdAndDelete(userId);

  if (!user) {
    throw new NotFoundError(`No user with id ${userId}`);
  }

  res.status(StatusCodes.OK).json({
    message: "User deleted successfully",
    deletedUser: {
      id: user._id,
      name: user.name,
      email: user.email,
    },
  });
};

module.exports = {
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
};
