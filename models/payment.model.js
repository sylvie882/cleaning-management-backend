// models/payment.model.js
const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    // Reference to the booking
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
    },

    // Payment amount
    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    // Currency (default USD)
    currency: {
      type: String,
      default: "USD",
      enum: ["USD", "EUR", "GBP", "KES"], // Add more currencies as needed
    },

    // Payment method
    paymentMethod: {
      type: String,
      required: true,
      enum: [
        "credit_card",
        "debit_card",
        "paypal",
        "stripe",
        "mpesa",
        "bank_transfer",
        "cash",
      ],
    },

    // Payment status
    status: {
      type: String,
      required: true,
      enum: [
        "pending",
        "processing",
        "completed",
        "failed",
        "refunded",
        "cancelled",
      ],
      default: "pending",
    },

    // Payment gateway transaction ID
    transactionId: {
      type: String,
      unique: true,
      sparse: true, // Allows multiple null values
    },

    // Payment gateway reference
    gatewayReference: {
      type: String,
    },

    // Client information
    client: {
      name: {
        type: String,
        required: true,
      },
      email: {
        type: String,
        required: true,
      },
      phone: {
        type: String,
      },
    },

    // Billing address
    billingAddress: {
      address: String,
      city: String,
      state: String,
      zipCode: String,
      country: String,
    },

    // Payment breakdown
    breakdown: {
      subtotal: {
        type: Number,
        required: true,
      },
      tax: {
        type: Number,
        default: 0,
      },
      discount: {
        type: Number,
        default: 0,
      },
      serviceFee: {
        type: Number,
        default: 0,
      },
      total: {
        type: Number,
        required: true,
      },
    },

    // Payment dates
    paymentDate: {
      type: Date,
    },

    dueDate: {
      type: Date,
    },

    // Refund information
    refund: {
      amount: {
        type: Number,
        default: 0,
      },
      reason: String,
      refundDate: Date,
      refundTransactionId: String,
    },

    // Payment verification
    verification: {
      isVerified: {
        type: Boolean,
        default: false,
      },
      verifiedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      verificationDate: Date,
      verificationNotes: String,
    },

    // Invoice information
    invoice: {
      invoiceNumber: {
        type: String,
        unique: true,
        sparse: true,
      },
      invoiceDate: Date,
      invoiceUrl: String, // URL to generated invoice PDF
    },

    // Additional metadata
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    // Failure information
    failureReason: String,
    failureCode: String,

    // Notes
    notes: String,

    // Created by (for manual payments)
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for better performance
paymentSchema.index({ booking: 1 });
paymentSchema.index({ status: 1 });
paymentSchema.index({ paymentDate: -1 });
paymentSchema.index({ "client.email": 1 });
// REMOVED: paymentSchema.index({ transactionId: 1 }); // Duplicate - already created by unique: true
paymentSchema.index({ createdAt: -1 });

// Virtual for payment age
paymentSchema.virtual("paymentAge").get(function () {
  if (this.paymentDate) {
    return Math.floor((new Date() - this.paymentDate) / (1000 * 60 * 60 * 24));
  }
  return null;
});

// Virtual for overdue status
paymentSchema.virtual("isOverdue").get(function () {
  if (this.dueDate && this.status === "pending") {
    return new Date() > this.dueDate;
  }
  return false;
});

// Pre-save middleware to generate invoice number
paymentSchema.pre("save", function (next) {
  if (this.isNew && !this.invoice.invoiceNumber) {
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, "0");
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    this.invoice.invoiceNumber = `INV-${year}${month}-${random}`;
    this.invoice.invoiceDate = new Date();
  }
  next();
});

// Static method to get payment statistics
paymentSchema.statics.getPaymentStats = async function () {
  const stats = await this.aggregate([
    {
      $group: {
        _id: null,
        totalPayments: { $sum: 1 },
        totalAmount: { $sum: "$amount" },
        completedPayments: {
          $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
        },
        completedAmount: {
          $sum: { $cond: [{ $eq: ["$status", "completed"] }, "$amount", 0] },
        },
        pendingPayments: {
          $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
        },
        failedPayments: {
          $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] },
        },
        avgPaymentAmount: { $avg: "$amount" },
      },
    },
  ]);

  return stats[0] || {};
};

// Static method to get financial statistics
paymentSchema.statics.getFinancialStats = async function (period = "monthly") {
  const now = new Date();
  let startDate;

  switch (period) {
    case "weekly":
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case "monthly":
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case "quarterly":
      startDate = new Date(
        now.getFullYear(),
        Math.floor(now.getMonth() / 3) * 3,
        1
      );
      break;
    case "yearly":
      startDate = new Date(now.getFullYear(), 0, 1);
      break;
    default:
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  const pipeline = [
    {
      $match: {
        createdAt: { $gte: startDate },
        status: "completed",
      },
    },
    {
      $lookup: {
        from: "bookings",
        localField: "booking",
        foreignField: "_id",
        as: "bookingDetails",
      },
    },
    {
      $unwind: "$bookingDetails",
    },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: "$amount" },
        totalTransactions: { $sum: 1 },
        avgTransactionValue: { $avg: "$amount" },
        revenueByService: {
          $push: {
            service: "$bookingDetails.serviceType",
            amount: "$amount",
          },
        },
      },
    },
  ];

  const result = await this.aggregate(pipeline);
  return result[0] || {};
};

const Payment = mongoose.model("Payment", paymentSchema);

module.exports = Payment;