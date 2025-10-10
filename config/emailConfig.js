// config/emailConfig.js
require("dotenv").config();

const emailConfig = {
  // Primary: Gmail with enhanced settings for cloud environments
  primary: {
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER || "konganisylvia316@gmail.com",
      pass: process.env.EMAIL_PASSWORD || "jzzk dipe frzo hztn",
    },
    // Enhanced settings for cloud environments
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
    rateDelta: 1000,
    rateLimit: 5,
    connectionTimeout: 30000,
    socketTimeout: 30000,
    greetingTimeout: 30000,
    secure: false, // Use TLS
    requireTLS: true,
    tls: {
      rejectUnauthorized: false,
      ciphers: 'TLSv1.2'
    },
    debug: false,
    logger: false
  },

  // Fallback: Mailtrap for development/testing
  development: {
    host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
    port: process.env.SMTP_PORT || 2525,
    secure: false,
    auth: {
      user: process.env.SMTP_USER || 'your_mailtrap_user',
      pass: process.env.SMTP_PASS || 'your_mailtrap_pass',
    },
    connectionTimeout: 15000,
    socketTimeout: 15000
  },

  // Backup: SendGrid as alternative
  sendgrid: {
    host: 'smtp.sendgrid.net',
    port: 587,
    secure: false,
    auth: {
      user: 'apikey',
      pass: process.env.SENDGRID_API_KEY || 'your_sendgrid_api_key',
    }
  }
};

module.exports = emailConfig;