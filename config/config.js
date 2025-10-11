require("dotenv").config();

const config = {
  // Application
  appName: "CleanPro Services",
  environment: process.env.NODE_ENV || "development",
  port: process.env.PORT || 5000,

  // URLs
  frontendUrl: process.env.FRONTEND_URL || "https://www.sylviecleaningservices.com",
  dashboardUrl: process.env.DASHBOARD_URL || "https://www.sylviecleaningservices.com/dashboard",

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

  // Email Configuration - UPDATED FOR RENDER
  email: {
    host: process.env.EMAIL_HOST || "smtp.gmail.com",
    port: parseInt(process.env.EMAIL_PORT || "465"), // Use 465 for SSL
    secure: process.env.EMAIL_SECURE === "true" || true, // true for SSL
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
    // Enhanced settings for Render
    connectionTimeout: 60000, // 60 seconds
    socketTimeout: 60000, // 60 seconds
    greetingTimeout: 30000, // 30 seconds
    retryDelay: 5000, // 5 seconds
    debug: true, // Enable debug to see what's happening
    logger: true,
    // Pool configuration
    pool: true,
    maxConnections: 3,
    maxMessages: 100,
  },

  // Company Email Addresses
  supportEmail: process.env.SUPPORT_EMAIL,
  headOfCleaningEmail: process.env.HEAD_OF_CLEANING_EMAIL,

  // Payment
  payment: {
    paybillNumber: process.env.PAYBILL_NUMBER,
    accountNumber: process.env.ACCOUNT_NUMBER,
    callbackUrl: process.env.PAYMENT_CALLBACK_URL || "https://your-app-name.onrender.com/api/v1/payments/callback",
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