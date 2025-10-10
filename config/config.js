// config/config.js
require("dotenv").config();

const config = {
  // Application
  appName: process.env.COMPANY_NAME || "Sylvie Cleaning Services",
  environment: process.env.NODE_ENV || "development",
  port: process.env.PORT || 8000, // Changed to 8000

  // URLs
  frontendUrl: process.env.FRONTEND_URL || "https://www.sylviecleaningservices.com/",
  dashboardUrl: process.env.DASHBOARD_URL || "https://www.sylviecleaningservices.com/",

  // Database
  database: {
    uri: process.env.MONGODB_URI, // Changed to MONGODB_URI
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    },
  },

  // JWT
  jwt: {
    secret: process.env.JWT_SECRET || "your-secure-jwt-secret-here",
    expiresIn: process.env.JWT_LIFETIME || "30d",
  },

  // Email Configuration - UPDATED
  email: {
    service: process.env.EMAIL_SERVICE || "gmail", // Added service
    host: process.env.EMAIL_HOST || "smtp.gmail.com",
    port: parseInt(process.env.EMAIL_PORT || "587"),
    secure: process.env.EMAIL_SECURE === "true",
    user: process.env.EMAIL_USER || "konganisylvia316@gmail.com", // Fixed: single user field
    password: process.env.EMAIL_PASSWORD || "jzzk dipe frzo hztn", // Updated password
  },

  // Company Email Addresses - UPDATED
  supportEmail: process.env.SUPPORT_EMAIL || "konganisylvia316@gmail.com",
  headOfCleaningEmail: process.env.HEAD_OF_CLEANING_EMAIL || "konganisylvia316@gmail.com",

  // Payment - UPDATED
  payment: {
    paybillNumber: process.env.PAYBILL_NUMBER || "123456",
    accountNumber: process.env.ACCOUNT_NUMBER || "CLEANPROac",
    callbackUrl: process.env.PAYMENT_CALLBACK_URL || "http://localhost:8000/api/v1/payments/callback",
  },

  // Service Types
  serviceTypes: [
    "Residential Cleaning",
    "Office Cleaning",
    "Post-Construction Cleaning",
    "Deep Cleaning",
    "Carpet Cleaning",
    "Window Cleaning",
    "Move-in/Move-out Cleaning",
    "Event Cleaning",
  ],

  // Booking Status Values
  bookingStatuses: {
    PENDING: "pending",
    PREVISIT_SCHEDULED: "previsit_scheduled",
    BUDGET_PROPOSED: "budget_proposed",
    BUDGET_APPROVED: "budget_approved",
    CLEANER_ASSIGNED: "cleaner_assigned",
    IN_PROGRESS: "in_progress",
    COMPLETED: "completed",
    RATED: "rated",
    CANCELLED: "cancelled",
  },
};

module.exports = config;