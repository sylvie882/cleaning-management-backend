require("dotenv").config();

const config = {
  // Application
  appName: "CleanPro Services",
  environment: process.env.NODE_ENV || "development",
  port: process.env.PORT || 5000,

  // URLs - Update for Render
  frontendUrl: process.env.FRONTEND_URL || "https://www.sylviecleaningservices.com",
  dashboardUrl: process.env.DASHBOARD_URL || "https://www.sylviecleaningservices.com/dashboard",
  backendUrl: process.env.BACKEND_URL || "https://cleaning-management-backend.onrender.com",

  // Database
  database: {
    uri: process.env.MONGO_URI,
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    },
  },

  // JWT
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_LIFETIME || "30d",
  },

  // Email Configuration - Enhanced for Production
  email: {
    host: process.env.EMAIL_HOST || "smtp.gmail.com",
    port: parseInt(process.env.EMAIL_PORT || "587"),
    secure: process.env.EMAIL_SECURE === "true",
    user: process.env.EMAIL_USER,
    password: process.env.EMAIL_PASSWORD,
    connectionTimeout: 30000, // 30 seconds for production
    socketTimeout: 45000, // 45 seconds for production
    retryDelay: 2000, // 2 seconds between retries
    maxRetries: 5, // More retries for production
  },

  // Company Email Addresses
  supportEmail: process.env.SUPPORT_EMAIL,
  headOfCleaningEmail: process.env.HEAD_OF_CLEANING_EMAIL,

  // Payment - Update callback URL for production
  payment: {
    paybillNumber: process.env.PAYBILL_NUMBER,
    accountNumber: process.env.ACCOUNT_NUMBER,
    callbackUrl: process.env.PAYMENT_CALLBACK_URL || "https://cleaning-management-backend.onrender.com/api/v1/payments/callback",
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