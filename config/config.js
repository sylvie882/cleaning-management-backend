// Load environment variables from .env
require("dotenv").config();

const config = {
  // ---------------------------------------------------
  // 🏗️ Application
  // ---------------------------------------------------
  appName: "CleanPro Services",
  environment: process.env.NODE_ENV || "development",
  port: process.env.PORT || 5000,

  // ---------------------------------------------------
  // 🌐 URLs
  // ---------------------------------------------------
  frontendUrl:
    process.env.FRONTEND_URL || "https://www.sylviecleaningservices.com/",
  dashboardUrl:
    process.env.DASHBOARD_URL ||
    "https://www.sylviecleaningservices.com/dashboard",

  // ---------------------------------------------------
  // 🗄️ Database
  // ---------------------------------------------------
  database: {
    uri: process.env.MONGO_URI,
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    },
  },

  // ---------------------------------------------------
  // 🔐 JWT Configuration
  // ---------------------------------------------------
  jwt: {
    secret: process.env.JWT_SECRET || "your-secret-key-for-development",
    expiresIn: process.env.JWT_LIFETIME || "30d",
  },

  // ---------------------------------------------------
  // 📧 Email Configuration
  // ---------------------------------------------------
  email: {
    host: process.env.EMAIL_HOST || "smtp.gmail.com",
    port: parseInt(process.env.EMAIL_PORT || "587", 10),
    secure: process.env.EMAIL_SECURE === "true" || false, // false for STARTTLS (port 587)
    user: process.env.EMAIL_USER || "omondijeff88@gmail.com",
    password: process.env.EMAIL_PASSWORD || "fugh joea gdoc cpzs",
  },

  // ---------------------------------------------------
  // 🏢 Company Email Addresses
  // ---------------------------------------------------
  supportEmail: process.env.SUPPORT_EMAIL || "support@cleanproservices.com",
  headOfCleaningEmail:
    process.env.HEAD_OF_CLEANING_EMAIL || "headcleaning@cleanproservices.com",

  // ---------------------------------------------------
  // 💳 Payment Configuration
  // ---------------------------------------------------
  payment: {
    paybillNumber: process.env.PAYBILL_NUMBER || "123456",
    accountNumber: process.env.ACCOUNT_NUMBER || "CLEANPRO",
    callbackUrl:
      process.env.PAYMENT_CALLBACK_URL ||
      "https://api.cleanproservices.com/api/v1/payments/callback",
  },

  // ---------------------------------------------------
  // 🧹 Service Types
  // ---------------------------------------------------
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

  // ---------------------------------------------------
  // 📅 Booking Status Values
  // ---------------------------------------------------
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
