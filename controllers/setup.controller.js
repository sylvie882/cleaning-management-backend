// controllers/setup.controller.js
const User = require("../models/user.model");
const { StatusCodes } = require("http-status-codes");
const { BadRequestError } = require("../utils/errors");

const setupAdmin = async (req, res) => {
  // Check if any admin user already exists
  const adminExists = await User.findOne({ role: "admin" });

  if (adminExists) {
    throw new BadRequestError("Setup has already been completed");
  }

  // Validate request body
  const { name, email, password, phone } = req.body;

  if (!name || !email || !password || !phone) {
    throw new BadRequestError("Please provide all required fields");
  }

  // Create admin user
  const admin = await User.create({
    name,
    email,
    password,
    phone,
    role: "admin",
  });

  res.status(StatusCodes.CREATED).json({
    success: true,
    message: "System setup completed successfully",
    user: {
      id: admin._id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
    },
  });
};

module.exports = {
  setupAdmin,
};
