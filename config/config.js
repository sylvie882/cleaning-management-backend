require("dotenv").config();

// Validate required environment variables
const requiredEnvVars = ['JWT_SECRET', 'EMAIL_HOST', 'EMAIL_USER', 'EMAIL_PASS'];
const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);
if (!process.env.MONGO_URI && !process.env.MONGODB_URI) missingEnvVars.push('MONGO_URI or MONGODB_URI');

if (missingEnvVars.length > 0 && process.env.NODE_ENV === 'production') {
  console.error('❌ Missing required environment variables:', missingEnvVars);
  console.error('💡 Please set these in your Render environment variables');
}

const config = {
  // Application
  appName: "Sylvie Cleaning Services",
  environment: process.env.NODE_ENV || "development",
  port: process.env.PORT || 8000,

  // URLs
  frontendUrl: process.env.FRONTEND_URL || "https://www.sylviecleaningservices.com",
  dashboardUrl: process.env.DASHBOARD_URL || "https://www.sylviecleaningservices.com",

  // Database
  database: {
    uri: process.env.MONGODB_URI || process.env.MONGO_URI,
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

  // Email Configuration - cPanel Email
  email: {
    host: process.env.EMAIL_HOST || "mail.sylviecleaningservices.com",
    port: parseInt(process.env.EMAIL_PORT || "587"),
    secure: Number(process.env.EMAIL_PORT || 587) === 465, // TLS is enabled for implicit-TLS port 465
    auth: {
      user: process.env.EMAIL_USER || "hello@sylviecleaningservices.com",
      pass: process.env.EMAIL_PASS,
    },
    from: process.env.FROM_EMAIL || "Sylvie Cleaning Services <hello@sylviecleaningservices.com>",
    notificationEmail: process.env.NOTIFICATION_EMAIL || "sylvieintercleaning@gmail.com",
    connectionTimeout: 60000,
    socketTimeout: 60000,
    greetingTimeout: 30000,
    retryDelay: 3000,
    debug: process.env.NODE_ENV !== 'production',
    logger: process.env.NODE_ENV !== 'production',
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
  },

  // Company Email Addresses
  supportEmail: process.env.SUPPORT_EMAIL || "hello@sylviecleaningservices.com",
  headOfCleaningEmail: process.env.HEAD_OF_CLEANING_EMAIL || "hello@sylviecleaningservices.com",
  notificationEmail: process.env.NOTIFICATION_EMAIL || "sylvieintercleaning@gmail.com",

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
console.log('   Service:', config.email.auth.user ? '✅ Configured' : '❌ Missing');
console.log('   User:', config.email.auth.user);
console.log('   Password:', config.email.auth.pass ? '✅ Set' : '❌ Missing');
console.log('   Host:', config.email.host);
console.log('   Port:', config.email.port);
console.log('   From:', config.email.from);
console.log('   Notification Email:', config.email.notificationEmail);

// Log missing required variables (non-critical)
const optionalEnvVars = ['PAYBILL_NUMBER', 'ACCOUNT_NUMBER'];
const missingOptional = optionalEnvVars.filter(envVar => !process.env[envVar]);
if (missingOptional.length > 0) {
  console.log('⚠️ Optional environment variables not set:', missingOptional);
}

module.exports = config;