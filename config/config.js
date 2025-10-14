require("dotenv").config();

// Validate required environment variables
const requiredEnvVars = ['MONGO_URI', 'JWT_SECRET', 'EMAIL_USER', 'EMAIL_PASSWORD'];
const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

if (missingEnvVars.length > 0 && process.env.NODE_ENV === 'production') {
  console.error('❌ Missing required environment variables:', missingEnvVars);
  console.error('💡 Please set these in your Render environment variables');
}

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

  // Email Configuration - UPDATED WITH FALLBACKS
  email: {
    host: process.env.EMAIL_HOST || "smtp.gmail.com",
    port: parseInt(process.env.EMAIL_PORT || "465"),
    secure: process.env.EMAIL_SECURE === "true" || false, // false for port 587
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
    connectionTimeout: 60000,
    socketTimeout: 60000,
    greetingTimeout: 30000,
    retryDelay: 5000,
    debug: process.env.NODE_ENV !== 'production',
    logger: process.env.NODE_ENV !== 'production',
    pool: true,
    maxConnections: 3,
    maxMessages: 100,
  },

  // Company Email Addresses
  supportEmail: process.env.SUPPORT_EMAIL || process.env.EMAIL_USER,
  headOfCleaningEmail: process.env.HEAD_OF_CLEANING_EMAIL || process.env.EMAIL_USER,

  // Payment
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

// Log email configuration status
console.log('📧 Email Configuration Status:');
console.log('   User:', config.email.auth.user ? '✅ Set' : '❌ Missing');
console.log('   Password:', config.email.auth.pass ? '✅ Set' : '❌ Missing');
console.log('   Host:', config.email.host);
console.log('   Port:', config.email.port);

module.exports = config;