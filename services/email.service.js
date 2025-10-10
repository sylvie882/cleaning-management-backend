const nodemailer = require("nodemailer");
const config = require("../config/config");
const dns = require('dns').promises;

// Enhanced network connectivity test
const testNetworkConnectivity = async () => {
  try {
    await dns.resolve('smtp.gmail.com');
    console.log('✓ Network connectivity to Gmail servers confirmed');
    return true;
  } catch (error) {
    console.log('✗ Network connectivity issue:', error.message);
    throw new Error(`Network connectivity issue: ${error.message}`);
  }
};

// Enhanced email configuration with better error handling and multiple fallbacks
const createTransporter = async () => {
  const configs = [
    // Primary: Gmail with App Password (port 587) - Enhanced settings
    {
      host: 'smtp.gmail.com',
      port: 587,
      secure: false, // TLS
      requireTLS: true,
      auth: {
        user: config.email.user,
        pass: config.email.password,
      },
      connectionTimeout: 30000,
      socketTimeout: 30000,
      greetingTimeout: 30000,
      tls: {
        rejectUnauthorized: false,
        ciphers: 'TLSv1.2'
      },
      debug: false,
      logger: false
    },
    // Fallback: Gmail with SSL (port 465)
    {
      host: 'smtp.gmail.com',
      port: 465,
      secure: true, // SSL
      auth: {
        user: config.email.user,
        pass: config.email.password,
      },
      connectionTimeout: 30000,
      socketTimeout: 30000,
      greetingTimeout: 30000,
      tls: {
        rejectUnauthorized: false
      }
    },
    // Fallback: Simple Gmail service config
    {
      service: 'gmail',
      auth: {
        user: config.email.user,
        pass: config.email.password,
      },
      connectionTimeout: 30000,
      socketTimeout: 30000
    },
    // Development fallback: Mailtrap or local SMTP
    {
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: process.env.SMTP_PORT || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER || config.email.user,
        pass: process.env.SMTP_PASS || config.email.password,
      },
      connectionTimeout: 30000,
      socketTimeout: 30000,
      tls: {
        rejectUnauthorized: false
      }
    }
  ];

  for (const [index, emailConfig] of configs.entries()) {
    try {
      const configType = emailConfig.port ? `Port ${emailConfig.port}` : 
                        emailConfig.service ? `Service ${emailConfig.service}` : 
                        'Custom SMTP';
      console.log(`Testing email config ${index + 1}: ${configType}`);
      
      const transporter = nodemailer.createTransport(emailConfig);
      
      // Test the connection with timeout
      await Promise.race([
        transporter.verify(),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Connection timeout after 15s')), 15000)
        )
      ]);
      
      console.log(`✓ Email configuration ${index + 1} successful`);
      return transporter;
    } catch (error) {
      console.log(`✗ Email configuration ${index + 1} failed:`, error.message);
      
      // If this is the last configuration, throw the error
      if (index === configs.length - 1) {
        throw new Error(`All email configurations failed. Last error: ${error.message}`);
      }
    }
  }
};

let transporter;
let emailEnabled = false;

// Setup fallback transporter
const setupFallbackTransporter = () => {
  console.log('🔄 Setting up fallback email transporter...');
  transporter = {
    sendMail: async (mailOptions) => {
      const previewText = mailOptions.text || 
                         (mailOptions.html ? 
                          mailOptions.html.replace(/<[^>]*>/g, '').substring(0, 150) + '...' : 
                          'No content');
      
      console.log('📧 EMAIL (FALLBACK MODE - Not sent):', {
        to: mailOptions.to,
        subject: mailOptions.subject,
        preview: previewText,
        timestamp: new Date().toISOString()
      });
      
      // Simulate successful send to prevent application errors
      return { 
        messageId: 'dummy-message-id-' + Date.now(), 
        accepted: [mailOptions.to],
        rejected: [],
        envelope: { 
          from: mailOptions.from || `"Sylvie Cleaning Services" <${config.email.user}>`, 
          to: [mailOptions.to] 
        },
        response: '250 Fallback mode - email logged but not sent'
      };
    },
    verify: async () => {
      throw new Error('Email service unavailable - using fallback mode');
    },
    close: async () => {
      console.log('Fallback transporter closed');
    }
  };
  
  emailEnabled = false;
  console.log('⚠ Email service running in fallback mode - emails will be logged but not sent');
};

// Initialize transporter with retry and better error handling
const initializeTransporter = async (maxRetries = 3) => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`\n📧 Initializing email transporter (attempt ${attempt}/${maxRetries})...`);
      
      // Test network connectivity first
      await testNetworkConnectivity();
      
      transporter = await createTransporter();
      emailEnabled = true;
      console.log('✅ Email server is ready to send messages');
      return true;
    } catch (error) {
      console.error(`❌ Email initialization attempt ${attempt} failed:`, error.message);
      
      if (attempt === maxRetries) {
        console.error('🚨 All email initialization attempts failed. Using fallback mode.');
        setupFallbackTransporter();
        return false;
      }
      
      // Wait before retrying with exponential backoff
      const delay = Math.min(1000 * Math.pow(2, attempt), 10000);
      console.log(`⏳ Retrying email initialization in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
};

// Initialize on startup
initializeTransporter().then(success => {
  if (success) {
    console.log('✅ Email service initialized successfully');
  } else {
    console.log('⚠️  Email service running in fallback mode - emails will be logged but not sent');
  }
});

// Enhanced email function with better error handling
const sendEmailWithRetry = async (mailOptions, maxRetries = 2) => {
  if (!transporter) {
    console.log('📧 Email transporter not initialized, attempting initialization...');
    const initialized = await initializeTransporter(1); // Single retry for initialization
    if (!initialized) {
      console.log('📧 Using fallback mode for email sending');
    }
  }

  // Add default from address if not provided
  if (!mailOptions.from) {
    mailOptions.from = `"Sylvie Cleaning Services" <${config.email.user}>`;
  }

  let retryCount = 0;
  
  while (retryCount < maxRetries) {
    try {
      const result = await transporter.sendMail(mailOptions);
      
      if (emailEnabled) {
        console.log('✅ Email sent successfully to:', mailOptions.to);
      } else {
        console.log('📧 Email logged (fallback mode) to:', mailOptions.to);
      }
      
      return result;
    } catch (error) {
      retryCount++;
      console.log(`❌ Email attempt ${retryCount}/${maxRetries} failed for ${mailOptions.to}:`, error.message);
      
      // If it's an authentication error, no point in retrying
      if (error.code === 'EAUTH') {
        console.error('🔐 Email authentication failed. Check your email credentials.');
        break;
      }
      
      if (retryCount === maxRetries) {
        console.error('🚨 All email attempts failed for:', mailOptions.to);
        
        // Log the error but don't break the application
        const previewText = mailOptions.text || 
                           (mailOptions.html ? 
                            mailOptions.html.replace(/<[^>]*>/g, '').substring(0, 150) + '...' : 
                            'No content');
        
        console.log('📧 Email content would have been:', {
          to: mailOptions.to,
          subject: mailOptions.subject,
          preview: previewText
        });
        
        // Return a dummy response to prevent application crashes
        return { 
          messageId: 'failed-message-id-' + Date.now(), 
          accepted: [],
          rejected: [mailOptions.to],
          envelope: { 
            from: mailOptions.from, 
            to: [mailOptions.to] 
          }
        };
      }
      
      // Wait before retrying with exponential backoff
      const delay = Math.min(1000 * Math.pow(2, retryCount), 10000);
      console.log(`⏳ Retrying email in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
      
      // Try to reinitialize transporter if connection was lost
      if (error.code === 'ECONNECTION' || error.code === 'ETIMEDOUT' || error.code === 'ESOCKET') {
        console.log('🔄 Reinitializing email transporter due to connection error...');
        await initializeTransporter(1); // Single retry for reinitialization
      }
    }
  }
  
  return null;
};

// Send booking confirmation to client
exports.sendBookingConfirmation = async (
  email,
  name,
  bookingId,
  serviceType,
  dateTime,
  token
) => {
  const formattedDate = new Date(dateTime).toLocaleString();

  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.user}>`,
    to: email,
    subject: "Booking Confirmation - Sylvie Cleaning Services",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #4CAF50; color: white; padding: 20px; text-align: center;">
          <h1>Booking Confirmation</h1>
        </div>
        <div style="padding: 20px;">
          <p>Hello ${name},</p>
          <p>Thank you for choosing Sylvie Cleaning Services. Your booking has been received and is being processed.</p>
          
          <div style="background-color: #f8f8f8; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3>Booking Details:</h3>
            <p><strong>Reference Number:</strong> #${bookingId
              .toString()
              .slice(-6)
              .toUpperCase()}</p>
            <p><strong>Service Type:</strong> ${serviceType}</p>
            <p><strong>Preferred Date & Time:</strong> ${formattedDate}</p>
          </div>
          
          <h3>What happens next?</h3>
          <ol>
            <li>Our head of cleaning will review your request</li>
            <li>We'll contact you to confirm the pre-visit appointment</li>
            <li>After the pre-visit, you'll receive a budget for the service</li>
            <li>Once approved, we'll schedule the cleaning service</li>
          </ol>
          
          <p>If you have any questions, please don't hesitate to contact us.</p>
          
          <div style="text-align: center; margin-top: 30px;">
            <a href="${config.frontendUrl}/booking/${bookingId}/${token}" 
               style="background-color: #4CAF50; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Booking
            </a>
          </div>
        </div>
        <div style="background-color: #f1f1f1; padding: 10px; text-align: center; font-size: 12px;">
          <p>&copy; ${new Date().getFullYear()} Sylvie Cleaning Services. All rights reserved.</p>
        </div>
      </div>
    `,
  };

  return sendEmailWithRetry(mailOptions);
};

// Notify head of cleaning about new booking
exports.notifyHeadOfCleaning = async (booking) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.user}>`,
    to: config.headOfCleaningEmail,
    subject: "New Booking Request - Sylvie Cleaning Services",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #3f51b5; color: white; padding: 20px; text-align: center;">
          <h1>New Booking Request</h1>
        </div>
        <div style="padding: 20px;">
          <p>A new booking request has been received:</p>
          
          <div style="background-color: #f8f8f8; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Client:</strong> ${booking.client.name}</p>
            <p><strong>Contact:</strong> ${booking.client.email} | ${
      booking.client.phone
    }</p>
            <p><strong>Service:</strong> ${booking.serviceType}</p>
            <p><strong>Location:</strong> ${booking.location.address}, ${
      booking.location.city
    }</p>
            <p><strong>Requested Date:</strong> ${new Date(
              booking.preferredDateTime
            ).toLocaleString()}</p>
            <p><strong>Description:</strong> ${
              booking.description || "No additional details provided"
            }</p>
          </div>
          
          <div style="text-align: center; margin-top: 30px;">
            <a href="${config.dashboardUrl}/head/booking/${booking._id}" 
               style="background-color: #3f51b5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              Process Request
            </a>
          </div>
        </div>
      </div>
    `,
  };

  return sendEmailWithRetry(mailOptions);
};

// Notify client of pre-visit schedule
exports.notifyClientOfPreVisit = async (
  email,
  name,
  bookingId,
  preVisitDate,
  token
) => {
  const formattedDate = new Date(preVisitDate).toLocaleString();

  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.user}>`,
    to: email,
    subject: "Pre-Visit Scheduled - Sylvie Cleaning Services",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #2196F3; color: white; padding: 20px; text-align: center;">
          <h1>Pre-Visit Scheduled</h1>
        </div>
        <div style="padding: 20px;">
          <p>Hello ${name},</p>
          <p>We're pleased to inform you that we've scheduled a pre-visit assessment for your cleaning service.</p>
          
          <div style="background-color: #f8f8f8; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3>Pre-Visit Details:</h3>
            <p><strong>Reference Number:</strong> #${bookingId
              .toString()
              .slice(-6)
              .toUpperCase()}</p>
            <p><strong>Date & Time:</strong> ${formattedDate}</p>
            <p><strong>What to Expect:</strong> Our head of cleaning will visit your location to assess the cleaning requirements and provide a detailed budget.</p>
          </div>
          
          <p>If you need to reschedule or have any questions, please contact us as soon as possible.</p>
          
          <div style="text-align: center; margin-top: 30px;">
            <a href="${config.frontendUrl}/booking/${bookingId}/${token}" 
               style="background-color: #2196F3; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Booking Details
            </a>
          </div>
        </div>
        <div style="background-color: #f1f1f1; padding: 10px; text-align: center; font-size: 12px;">
          <p>&copy; ${new Date().getFullYear()} Sylvie Cleaning Services. All rights reserved.</p>
        </div>
      </div>
    `,
  };

  return sendEmailWithRetry(mailOptions);
};

// Send budget proposal after pre-visit
exports.sendBudgetProposal = async (
  email,
  name,
  bookingId,
  serviceType,
  budget,
  token
) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.user}>`,
    to: email,
    subject: "Cleaning Service Budget Proposal - Sylvie Cleaning Services",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #FF9800; color: white; padding: 20px; text-align: center;">
          <h1>Budget Proposal</h1>
        </div>
        <div style="padding: 20px;">
          <p>Hello ${name},</p>
          <p>Following our pre-visit assessment, we're pleased to provide you with our budget proposal for your cleaning service:</p>
          
          <div style="background-color: #f8f8f8; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3>Service Details:</h3>
            <p><strong>Reference Number:</strong> #${bookingId
              .toString()
              .slice(-6)
              .toUpperCase()}</p>
            <p><strong>Service Type:</strong> ${serviceType}</p>
            <p><strong>Proposed Budget:</strong> Ksh.${budget.toFixed(2)}</p>
          </div>
          
          <p>To proceed with the cleaning service, please approve the budget by clicking the button below:</p>
          
          <div style="text-align: center; margin-top: 30px;">
            <a href="${
              config.frontendUrl
            }/approve-budget/${bookingId}/${token}" 
               style="background-color: #4CAF50; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; margin-right: 10px;">
              Approve Budget
            </a>
            <a href="${config.frontendUrl}/contact" 
               style="background-color: #f1f1f1; color: #333; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              Request Changes
            </a>
          </div>
          
          <p style="margin-top: 20px;">If you have any questions or would like to discuss the proposal, please don't hesitate to contact us.</p>
        </div>
        <div style="background-color: #f1f1f1; padding: 10px; text-align: center; font-size: 12px;">
          <p>&copy; ${new Date().getFullYear()} Sylvie Cleaning Services. All rights reserved.</p>
        </div>
      </div>
    `,
  };

  return sendEmailWithRetry(mailOptions);
};

// Notify client that budget was approved
exports.notifyBudgetApproved = async (
  email,
  name,
  bookingId,
  serviceType,
  budget
) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.user}>`,
    to: email,
    subject: "Budget Approved - Cleaning Service Confirmed",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #4CAF50; color: white; padding: 20px; text-align: center;">
          <h1>Budget Approved!</h1>
        </div>
        <div style="padding: 20px;">
          <p>Hello ${name},</p>
          <p>Thank you for approving our budget proposal! Your cleaning service has been confirmed and is now scheduled.</p>
          
          <div style="background-color: #f8f8f8; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3>Service Details:</h3>
            <p><strong>Reference Number:</strong> #${bookingId
              .toString()
              .slice(-6)
              .toUpperCase()}</p>
            <p><strong>Service Type:</strong> ${serviceType}</p>
            <p><strong>Approved Budget:</strong> Ksh.${budget.toFixed(2)}</p>
          </div>
          
          <p>Our team will contact you shortly to confirm the final schedule and provide you with the cleaner's details.</p>
          
          <p>If you have any questions, please don't hesitate to contact us.</p>
          
          <p>Best regards,<br>
          The Sylvie Cleaning Services Team</p>
        </div>
        <div style="background-color: #f5f5f5; padding: 20px; text-align: center; color: #666; font-size: 12px;">
          <p>© ${new Date().getFullYear()} Sylvie Cleaning Services. All rights reserved.</p>
        </div>
      </div>
    `,
  };

  return sendEmailWithRetry(mailOptions);
};

// Notify client that budget was rejected
exports.notifyBudgetRejected = async (email, name, bookingId, serviceType) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.user}>`,
    to: email,
    subject: "Budget Rejected - Alternative Options Available",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #FF9800; color: white; padding: 20px; text-align: center;">
          <h1>Budget Rejected</h1>
        </div>
        <div style="padding: 20px;">
          <p>Hello ${name},</p>
          <p>We understand that our budget proposal didn't meet your requirements. We're here to help find a solution that works for you.</p>
          
          <div style="background-color: #f8f8f8; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3>Service Details:</h3>
            <p><strong>Reference Number:</strong> #${bookingId
              .toString()
              .slice(-6)
              .toUpperCase()}</p>
            <p><strong>Service Type:</strong> ${serviceType}</p>
          </div>
          
          <p>We'd be happy to:</p>
          <ul>
            <li>Discuss alternative service options</li>
            <li>Provide a revised budget proposal</li>
            <li>Offer different service packages</li>
            <li>Schedule another consultation</li>
          </ul>
          
          <p>Please contact us at <strong>0726 933 261</strong> or reply to this email to discuss your options.</p>
          
          <p>We value your business and want to ensure you're completely satisfied with our services.</p>
          
          <p>Best regards,<br>
          The Sylvie Cleaning Services Team</p>
        </div>
        <div style="background-color: #f5f5f5; padding: 20px; text-align: center; color: #666; font-size: 12px;">
          <p>© ${new Date().getFullYear()} Sylvie Cleaning Services. All rights reserved.</p>
        </div>
      </div>
    `,
  };

  return sendEmailWithRetry(mailOptions);
};

// Notify cleaner of assignment
exports.notifyCleanerOfAssignment = async (email, name, booking) => {
  const formattedDate = new Date(booking.preferredDateTime).toLocaleString();

  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.user}>`,
    to: email,
    subject: "New Cleaning Assignment - Sylvie Cleaning Services",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #673AB7; color: white; padding: 20px; text-align: center;">
          <h1>New Cleaning Assignment</h1>
        </div>
        <div style="padding: 20px;">
          <p>Hello ${name},</p>
          <p>You have been assigned to a new cleaning job:</p>
          
          <div style="background-color: #f8f8f8; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3>Assignment Details:</h3>
            <p><strong>Client:</strong> ${booking.client.name}</p>
            <p><strong>Service Type:</strong> ${booking.serviceType}</p>
            <p><strong>Location:</strong> ${booking.location.address}, ${
      booking.location.city
    }</p>
            <p><strong>Date & Time:</strong> ${formattedDate}</p>
            <p><strong>Special Instructions:</strong> ${
              booking.description || "None provided"
            }</p>
          </div>
          
          <p>Please ensure you arrive on time and complete the service according to our company standards.</p>
          
          <div style="text-align: center; margin-top: 30px;">
            <a href="${config.dashboardUrl}/cleaner/task/${booking._id}" 
               style="background-color: #673AB7; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Assignment Details
            </a>
          </div>
        </div>
        <div style="background-color: #f1f1f1; padding: 10px; text-align: center; font-size: 12px;">
          <p>&copy; ${new Date().getFullYear()} Sylvie Cleaning Services. All rights reserved.</p>
        </div>
      </div>
    `,
  };

  return sendEmailWithRetry(mailOptions);
};

// Request rating after service completion
exports.requestRating = async (email, name, bookingId, serviceType, token) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.user}>`,
    to: email,
    subject:
      "How Did We Do? Rate Your Cleaning Service - Sylvie Cleaning Services",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #009688; color: white; padding: 20px; text-align: center;">
          <h1>Service Completed</h1>
        </div>
        <div style="padding: 20px;">
          <p>Hello ${name},</p>
          <p>Thank you for choosing Sylvie Cleaning Services. We hope you're satisfied with your recent ${serviceType} service.</p>
          
          <p>We'd love to hear your feedback! Please take a moment to rate your experience:</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${config.frontendUrl}/rate/${bookingId}/${token}" 
               style="background-color: #009688; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              Rate Your Experience
            </a>
          </div>
          
          <p>Your feedback helps us improve our services and better serve customers like you.</p>
          
          <p>If you have any questions or would like to book another service, please don't hesitate to contact us.</p>
        </div>
        <div style="background-color: #f1f1f1; padding: 10px; text-align: center; font-size: 12px;">
          <p>&copy; ${new Date().getFullYear()} Sylvie Cleaning Services. All rights reserved.</p>
        </div>
      </div>
    `,
  };

  return sendEmailWithRetry(mailOptions);
};

// Thank you email for rating
exports.sendRatingThankYou = async (email, name, rating) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.user}>`,
    to: email,
    subject: "Thank You for Your Feedback - Sylvie Cleaning Services",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #E91E63; color: white; padding: 20px; text-align: center;">
          <h1>Thank You!</h1>
        </div>
        <div style="padding: 20px;">
          <p>Hello ${name},</p>
          <p>Thank you for taking the time to rate our service. We appreciate your feedback!</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <p style="font-size: 24px; margin-bottom: 10px;">You rated us: ${rating} / 5</p>
            <div>
              ${Array(5)
                .fill()
                .map(
                  (_, i) =>
                    `<span style="color: ${
                      i < rating ? "#FFD700" : "#ccc"
                    }; font-size: 30px;">★</span>`
                )
                .join("")}
            </div>
          </div>
          
          ${
            rating >= 4
              ? `<p>We're thrilled that you had a positive experience with our service! If you're satisfied with our work, we'd greatly appreciate if you could share your experience with others who might benefit from our services.</p>`
              : `<p>We're always looking to improve. Your feedback helps us enhance our service quality for all customers.</p>`
          }
          
          <p>Thank you for choosing Sylvie Cleaning Services. We look forward to serving you again in the future!</p>
        </div>
        <div style="background-color: #f1f1f1; padding: 10px; text-align: center; font-size: 12px;">
          <p>&copy; ${new Date().getFullYear()} Sylvie Cleaning Services. All rights reserved.</p>
        </div>
      </div>
    `,
  };

  return sendEmailWithRetry(mailOptions);
};

// Send invoice receipt after payment
exports.sendInvoiceReceipt = async (
  email,
  name,
  bookingId,
  serviceType,
  invoiceNumber,
  paymentDate,
  amountPaid,
  paymentMethod,
  serviceDetails,
  token
) => {
  const formattedPaymentDate = new Date(paymentDate).toLocaleString();

  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.user}>`,
    to: email,
    subject: "Payment Receipt - Sylvie Cleaning Services",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #607D8B; color: white; padding: 20px; text-align: center;">
          <h1>Payment Receipt</h1>
        </div>
        <div style="padding: 20px;">
          <p>Hello ${name},</p>
          <p>Thank you for your payment. This email serves as your official receipt for the cleaning services provided.</p>
          
          <div style="background-color: #f8f8f8; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3>Receipt Details:</h3>
            <p><strong>Invoice Number:</strong> INV-${invoiceNumber}</p>
            <p><strong>Reference Number:</strong> #${bookingId
              .toString()
              .slice(-6)
              .toUpperCase()}</p>
            <p><strong>Service Type:</strong> ${serviceType}</p>
            <p><strong>Payment Date:</strong> ${formattedPaymentDate}</p>
            <p><strong>Amount Paid:</strong> Ksh.${amountPaid.toFixed(2)}</p>
            <p><strong>Payment Method:</strong> ${paymentMethod}</p>
          </div>
          
          <div style="background-color: #f8f8f8; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3>Service Details:</h3>
            <table style="width: 100%; border-collapse: collapse;">
              <tr style="border-bottom: 1px solid #ddd; background-color: #eee;">
                <th style="padding: 8px; text-align: left;">Description</th>
                <th style="padding: 8px; text-align: right;">Amount</th>
              </tr>
              ${serviceDetails
                .map(
                  (item) => `
                <tr style="border-bottom: 1px solid #ddd;">
                  <td style="padding: 8px;">${item.description}</td>
                  <td style="padding: 8px; text-align: right;">Ksh.${item.amount.toFixed(
                    2
                  )}</td>
                </tr>
              `
                )
                .join("")}
              <tr style="border-bottom: 1px solid #ddd; font-weight: bold;">
                <td style="padding: 8px;">Total</td>
                <td style="padding: 8px; text-align: right;">Ksh.${amountPaid.toFixed(
                  2
                )}</td>
              </tr>
            </table>
          </div>
          
          <p>If you have any questions about this receipt or our services, please don't hesitate to contact us.</p>
          
          <div style="text-align: center; margin-top: 30px;">
            <a href="${config.frontendUrl}/invoices/${bookingId}/${token}" 
               style="background-color: #607D8B; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Complete Invoice
            </a>
          </div>
        </div>
        <div style="background-color: #f1f1f1; padding: 10px; text-align: center; font-size: 12px;">
          <p>&copy; ${new Date().getFullYear()} Sylvie Cleaning Services. All rights reserved.</p>
          <p>This is an automatically generated receipt. Please keep it for your records.</p>
        </div>
      </div>
    `,
  };

  return sendEmailWithRetry(mailOptions);
};

// Notify head of cleaning about service completion
exports.notifyHeadOfCleaningCompletion = async (booking) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.user}>`,
    to: config.headOfCleaningEmail,
    subject: "Service Completed - Client Rating Requested",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #009688; color: white; padding: 20px; text-align: center;">
          <h1>Service Completed</h1>
        </div>
        <div style="padding: 20px;">
          <p>A cleaning service has been marked as completed:</p>
          
          <div style="background-color: #f8f8f8; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Client:</strong> ${booking.client.name}</p>
            <p><strong>Service:</strong> ${booking.serviceType}</p>
            <p><strong>Location:</strong> ${booking.location.address}, ${
      booking.location.city
    }</p>
            <p><strong>Cleaner:</strong> ${
              booking.assignedCleaner
                ? "ID: " + booking.assignedCleaner
                : "Not specified"
            }</p>
          </div>
          
          <p>The client has been requested to provide a rating for the service.</p>
          
          <div style="text-align: center; margin-top: 30px;">
            <a href="${config.dashboardUrl}/head/booking/${booking._id}" 
               style="background-color: #009688; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Booking Details
            </a>
          </div>
        </div>
      </div>
    `,
  };

  return sendEmailWithRetry(mailOptions);
};

// Test email function
exports.testEmailConnection = async () => {
  return await initializeTransporter();
};

// Get email service status
exports.getEmailStatus = () => {
  return {
    enabled: emailEnabled,
    status: emailEnabled ? 'Operational' : 'Fallback Mode',
    message: emailEnabled 
      ? 'Email service is ready to send messages' 
      : 'Email service is in fallback mode - emails are logged but not sent',
    timestamp: new Date().toISOString()
  };
};

// Manual reinitialization function
exports.reinitializeEmailService = async () => {
  console.log('🔄 Manual email service reinitialization requested...');
  return await initializeTransporter();
};