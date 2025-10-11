const nodemailer = require("nodemailer");
const config = require("../config/config");

class EmailService {
  constructor() {
    this.transporter = null;
    this.isEnabled = false;
    this.retryCount = 0;
    this.maxRetries = 3;
    this.initializeTransporter();
  }

  initializeTransporter() {
    // Check if we have basic email configuration
    if (!config.email.auth.user || !config.email.auth.pass) {
      console.log('❌ Email service disabled: Missing email user or password');
      console.log('💡 Please set EMAIL_USER and EMAIL_PASSWORD environment variables in Render');
      this.isEnabled = false;
      return;
    }

    try {
      console.log('📧 Initializing email transporter...');
      console.log('🔧 Using configuration:', {
        host: config.email.host,
        port: config.email.port,
        secure: config.email.secure,
        user: config.email.auth.user
      });

      this.transporter = nodemailer.createTransport({
        host: config.email.host,
        port: config.email.port,
        secure: config.email.secure,
        auth: {
          user: config.email.auth.user,
          pass: config.email.auth.pass,
        },
        connectionTimeout: config.email.connectionTimeout,
        socketTimeout: config.email.socketTimeout,
        greetingTimeout: config.email.greetingTimeout,
        debug: config.email.debug,
        logger: config.email.logger,
        pool: config.email.pool,
        maxConnections: config.email.maxConnections,
        maxMessages: config.email.maxMessages,
        tls: config.email.tls
      });

      this.verifyTransporter();
    } catch (error) {
      console.error('❌ Failed to initialize email transporter:', error.message);
      this.isEnabled = false;
    }
  }

  async verifyTransporter() {
    if (!this.transporter) {
      console.log('❌ No transporter available for verification');
      this.isEnabled = false;
      return;
    }

    try {
      console.log('🔍 Verifying email transporter connection...');
      await this.transporter.verify();
      console.log('✅ Email transporter verified successfully!');
      console.log('📧 Ready to send emails from:', config.email.auth.user);
      this.isEnabled = true;
      this.retryCount = 0; // Reset retry count on success
    } catch (error) {
      console.error('❌ Email transporter verification failed:', error.message);
      
      // Provide specific troubleshooting tips based on error
      if (error.code === 'EAUTH') {
        console.log('💡 Authentication failed. Please check:');
        console.log('   - Gmail App Password is correct');
        console.log('   - 2-Factor Authentication is enabled');
        console.log('   - App Password was generated for "Mail"');
      } else if (error.code === 'ECONNECTION' || error.code === 'ETIMEDOUT') {
        console.log('💡 Connection failed. Please check:');
        console.log('   - Port 465 is not blocked');
        console.log('   - Gmail SMTP server is accessible');
        console.log('   - Network connectivity');
      }
      
      this.isEnabled = false;
      this.retryCount++;
      
      // Try to reinitialize after a delay if we haven't exceeded max retries
      if (this.retryCount < this.maxRetries) {
        console.log(`🔄 Retrying initialization in 10 seconds... (${this.retryCount}/${this.maxRetries})`);
        setTimeout(() => this.initializeTransporter(), 10000);
      }
    }
  }

  async sendEmailWithRetry(mailOptions, retries = 5) {
    // If email service is not enabled, try to reinitialize once
    if (!this.isEnabled) {
      console.log('🔄 Email service not enabled, attempting to reinitialize...');
      await this.initializeTransporter();
      
      // If still not enabled after reinitialization, throw meaningful error
      if (!this.isEnabled) {
        const errorMsg = 'Email service is not available. Please check your email configuration in Render environment variables.';
        console.error('❌', errorMsg);
        throw new Error(errorMsg);
      }
    }

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        console.log(`📨 Attempt ${attempt}/${retries} to send email to: ${mailOptions.to}`);
        console.log(`📝 Subject: ${mailOptions.subject}`);
        
        const result = await this.transporter.sendMail(mailOptions);
        
        console.log(`✅ Email sent successfully to: ${mailOptions.to}`);
        console.log(`📫 Message ID: ${result.messageId}`);
        
        return result;
      } catch (error) {
        console.error(`❌ Attempt ${attempt} failed:`, error.message);
        
        if (attempt === retries) {
          console.error(`💥 All ${retries} attempts failed for email to: ${mailOptions.to}`);
          throw new Error(`Failed to send email after ${retries} attempts: ${error.message}`);
        }
        
        // Wait before retrying with exponential backoff
        const delay = 5000 * Math.pow(2, attempt - 1);
        console.log(`⏳ Waiting ${delay/1000} seconds before retry...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  // Method to manually reinitialize the service
  async reinitialize() {
    console.log('🔄 Manual reinitialization requested...');
    this.retryCount = 0;
    await this.initializeTransporter();
    return this.isEnabled;
  }
}

// Create singleton instance
const emailService = new EmailService();

// Send booking confirmation to client
const sendBookingConfirmation = async (email, name, bookingId, serviceType, dateTime, token) => {
  const formattedDate = new Date(dateTime).toLocaleString();

  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.auth.user}>`,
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
            <p><strong>Reference Number:</strong> #${bookingId.toString().slice(-6).toUpperCase()}</p>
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

  return emailService.sendEmailWithRetry(mailOptions);
};

// Notify head of cleaning about new booking
const notifyHeadOfCleaning = async (booking) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.auth.user}>`,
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
            <p><strong>Contact:</strong> ${booking.client.email} | ${booking.client.phone}</p>
            <p><strong>Service:</strong> ${booking.serviceType}</p>
            <p><strong>Location:</strong> ${booking.location.address}, ${booking.location.city}</p>
            <p><strong>Requested Date:</strong> ${new Date(booking.preferredDateTime).toLocaleString()}</p>
            <p><strong>Description:</strong> ${booking.description || "No additional details provided"}</p>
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

  return emailService.sendEmailWithRetry(mailOptions);
};

// Notify client of pre-visit schedule
const notifyClientOfPreVisit = async (email, name, bookingId, preVisitDate, token) => {
  const formattedDate = new Date(preVisitDate).toLocaleString();

  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.auth.user}>`,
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
            <p><strong>Reference Number:</strong> #${bookingId.toString().slice(-6).toUpperCase()}</p>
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

  return emailService.sendEmailWithRetry(mailOptions);
};

// Send budget proposal after pre-visit
const sendBudgetProposal = async (email, name, bookingId, serviceType, budget, token) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.auth.user}>`,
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
            <p><strong>Reference Number:</strong> #${bookingId.toString().slice(-6).toUpperCase()}</p>
            <p><strong>Service Type:</strong> ${serviceType}</p>
            <p><strong>Proposed Budget:</strong> Ksh.${budget.toFixed(2)}</p>
          </div>
          
          <p>To proceed with the cleaning service, please approve the budget by clicking the button below:</p>
          
          <div style="text-align: center; margin-top: 30px;">
            <a href="${config.frontendUrl}/approve-budget/${bookingId}/${token}" 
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

  return emailService.sendEmailWithRetry(mailOptions);
};

// Notify client that budget was approved
const notifyBudgetApproved = async (email, name, bookingId, serviceType, budget) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.auth.user}>`,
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
            <p><strong>Reference Number:</strong> #${bookingId.toString().slice(-6).toUpperCase()}</p>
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

  return emailService.sendEmailWithRetry(mailOptions);
};

// Notify client that budget was rejected
const notifyBudgetRejected = async (email, name, bookingId, serviceType) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.auth.user}>`,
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
            <p><strong>Reference Number:</strong> #${bookingId.toString().slice(-6).toUpperCase()}</p>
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

  return emailService.sendEmailWithRetry(mailOptions);
};

// Notify cleaner of assignment
const notifyCleanerOfAssignment = async (email, name, booking) => {
  const formattedDate = new Date(booking.preferredDateTime).toLocaleString();

  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.auth.user}>`,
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
            <p><strong>Location:</strong> ${booking.location.address}, ${booking.location.city}</p>
            <p><strong>Date & Time:</strong> ${formattedDate}</p>
            <p><strong>Special Instructions:</strong> ${booking.description || "None provided"}</p>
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

  return emailService.sendEmailWithRetry(mailOptions);
};

// Request rating after service completion
const requestRating = async (email, name, bookingId, serviceType, token) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.auth.user}>`,
    to: email,
    subject: "How Did We Do? Rate Your Cleaning Service - Sylvie Cleaning Services",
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

  return emailService.sendEmailWithRetry(mailOptions);
};

// Thank you email for rating
const sendRatingThankYou = async (email, name, rating) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.auth.user}>`,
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
              ${Array(5).fill().map((_, i) =>
                `<span style="color: ${i < rating ? "#FFD700" : "#ccc"}; font-size: 30px;">★</span>`
              ).join("")}
            </div>
          </div>
          
          ${rating >= 4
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

  return emailService.sendEmailWithRetry(mailOptions);
};

// Send invoice receipt after payment
const sendInvoiceReceipt = async (email, name, bookingId, serviceType, invoiceNumber, paymentDate, amountPaid, paymentMethod, serviceDetails, token) => {
  const formattedPaymentDate = new Date(paymentDate).toLocaleString();

  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.auth.user}>`,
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
            <p><strong>Reference Number:</strong> #${bookingId.toString().slice(-6).toUpperCase()}</p>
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
              ${serviceDetails.map((item) => `
                <tr style="border-bottom: 1px solid #ddd;">
                  <td style="padding: 8px;">${item.description}</td>
                  <td style="padding: 8px; text-align: right;">Ksh.${item.amount.toFixed(2)}</td>
                </tr>
              `).join("")}
              <tr style="border-bottom: 1px solid #ddd; font-weight: bold;">
                <td style="padding: 8px;">Total</td>
                <td style="padding: 8px; text-align: right;">Ksh.${amountPaid.toFixed(2)}</td>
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

  return emailService.sendEmailWithRetry(mailOptions);
};

// Notify head of cleaning about service completion
const notifyHeadOfCleaningCompletion = async (booking) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.auth.user}>`,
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
            <p><strong>Location:</strong> ${booking.location.address}, ${booking.location.city}</p>
            <p><strong>Cleaner:</strong> ${booking.assignedCleaner ? "ID: " + booking.assignedCleaner : "Not specified"}</p>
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

  return emailService.sendEmailWithRetry(mailOptions);
};

// Test email function
const sendTestEmail = async (toEmail) => {
  const mailOptions = {
    from: `"Sylvie Cleaning Services" <${config.email.auth.user}>`,
    to: toEmail,
    subject: "Test Email - Sylvie Cleaning Services",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #4CAF50; color: white; padding: 20px; text-align: center;">
          <h1>Test Email Successful!</h1>
        </div>
        <div style="padding: 20px;">
          <p>Hello,</p>
          <p>This is a test email from Sylvie Cleaning Services backend system.</p>
          <p>If you're receiving this, your email configuration is working correctly!</p>
          <p><strong>Environment:</strong> ${config.environment}</p>
          <p><strong>Timestamp:</strong> ${new Date().toLocaleString()}</p>
          <p><strong>Backend URL:</strong> ${config.backendUrl || 'Not set'}</p>
        </div>
        <div style="background-color: #f1f1f1; padding: 10px; text-align: center; font-size: 12px;">
          <p>&copy; ${new Date().getFullYear()} Sylvie Cleaning Services. All rights reserved.</p>
        </div>
      </div>
    `,
  };

  return emailService.sendEmailWithRetry(mailOptions);
};

// Export all functions
module.exports = {
  sendBookingConfirmation,
  notifyHeadOfCleaning,
  notifyClientOfPreVisit,
  sendBudgetProposal,
  notifyBudgetApproved,
  notifyBudgetRejected,
  notifyCleanerOfAssignment,
  requestRating,
  sendRatingThankYou,
  sendInvoiceReceipt,
  notifyHeadOfCleaningCompletion,
  sendTestEmail,
  getEmailStatus: () => emailService.isEnabled,
  testEmailConnection: () => emailService.verifyTransporter(),
  reinitializeEmailService: () => emailService.reinitialize(),
};