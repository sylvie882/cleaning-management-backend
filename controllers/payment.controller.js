// controllers/payment.controller.js
const Payment = require("../models/payment.model");
const Booking = require("../models/booking.model");
const crypto = require("crypto");

// Create a new payment (public route for clients)
exports.createPayment = async (req, res) => {
  try {
    const { bookingId, paymentMethod } = req.body || {};

    if (!bookingId || typeof paymentMethod !== "string") {
      return res.status(400).json({ message: "Booking and payment method are required." });
    }

    const allowedMethods = ["credit_card", "debit_card", "paypal", "stripe", "mpesa", "bank_transfer", "cash"];
    if (!allowedMethods.includes(paymentMethod)) {
      return res.status(400).json({ message: "Unsupported payment method." });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found." });
    }

    // Never trust a browser-supplied amount or customer identity for a payment.
    // A payment can only be created after staff have approved the booking budget.
    const approvedAmount = Number(booking.budget);
    if (booking.status !== "budgeted" || !Number.isFinite(approvedAmount) || approvedAmount <= 0) {
      return res.status(409).json({
        message: "Payment is available after your cleaning quotation has been approved.",
      });
    }

    const existingPayment = await Payment.findOne({
      booking: booking._id,
      status: { $in: ["pending", "processing", "completed"] },
    });
    if (existingPayment) {
      return res.status(409).json({
        message: "A payment record already exists for this booking.",
        payment: existingPayment,
      });
    }

    const transactionId = crypto.randomBytes(16).toString("hex");
    const payment = new Payment({
      booking: booking._id,
      amount: approvedAmount,
      currency: "KES",
      paymentMethod,
      client: {
        name: booking.client.name,
        email: booking.client.email,
        phone: booking.client.phone,
      },
      billingAddress: {
        address: booking.location?.address,
        city: booking.location?.city,
        state: booking.location?.state,
        zipCode: booking.location?.zipCode,
        country: "Kenya",
      },
      breakdown: {
        subtotal: approvedAmount,
        tax: 0,
        discount: 0,
        serviceFee: 0,
        total: approvedAmount,
      },
      transactionId,
      status: "pending",
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const savedPayment = await payment.save();
    booking.paymentStatus = "pending";
    booking.paymentId = savedPayment._id;
    await booking.save();

    const populatedPayment = await Payment.findById(savedPayment._id)
      .populate("booking", "serviceType client location preferredDateTime")
      .populate("createdBy", "name email");

    return res.status(201).json({
      message: "Payment record created. Complete payment using the selected payment channel.",
      payment: populatedPayment,
    });
  } catch (error) {
    console.error("Error creating payment:", error);
    if (error.name === "CastError") {
      return res.status(400).json({ message: "Invalid booking ID." });
    }
    return res.status(500).json({ message: "Unable to create payment right now." });
  }
};

// Get all payments (protected route)
exports.getAllPayments = async (req, res) => {
  try {
    const {
      status,
      paymentMethod,
      startDate,
      endDate,
      page = 1,
      limit = 10,
    } = req.query;

    // Build filter object
    const filter = {};

    if (status) {
      filter.status = status;
    }

    if (paymentMethod) {
      filter.paymentMethod = paymentMethod;
    }

    if (startDate && endDate) {
      filter.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    // Calculate pagination
    const skip = (page - 1) * limit;

    // Get payments with pagination
    const payments = await Payment.find(filter)
      .populate("booking", "serviceType client location preferredDateTime")
      .populate("createdBy", "name email")
      .populate("verification.verifiedBy", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Get total count for pagination
    const totalPayments = await Payment.countDocuments(filter);

    res.status(200).json({
      payments,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalPayments / limit),
        totalPayments,
        hasNextPage: page * limit < totalPayments,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Error fetching payments:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get payment by ID (protected route)
exports.getPaymentById = async (req, res) => {
  try {
    const { id } = req.params;

    const payment = await Payment.findById(id)
      .populate(
        "booking",
        "serviceType client location preferredDateTime status"
      )
      .populate("createdBy", "name email")
      .populate("verification.verifiedBy", "name email");

    if (!payment) {
      return res.status(404).json({ message: "Payment not found" });
    }

    res.status(200).json(payment);
  } catch (error) {
    console.error("Error fetching payment:", error);
    if (error.name === "CastError") {
      return res.status(400).json({ message: "Invalid payment ID format" });
    }
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Update payment status (protected route)
exports.updatePaymentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, gatewayReference, failureReason, notes } = req.body;

    const payment = await Payment.findById(id);
    if (!payment) {
      return res.status(404).json({ message: "Payment not found" });
    }

    // Update payment status
    payment.status = status;
    if (gatewayReference) payment.gatewayReference = gatewayReference;
    if (failureReason) payment.failureReason = failureReason;
    if (notes) payment.notes = notes;

    // Set payment date if completed
    if (status === "completed" && !payment.paymentDate) {
      payment.paymentDate = new Date();
    }

    await payment.save();

    // Update booking payment status
    const booking = await Booking.findById(payment.booking);
    if (booking) {
      booking.paymentStatus = status;
      await booking.save();
    }

    // Populate for response
    const updatedPayment = await Payment.findById(id)
      .populate("booking", "serviceType client location")
      .populate("createdBy", "name email");

    res.status(200).json({
      message: "Payment status updated successfully",
      payment: updatedPayment,
    });
  } catch (error) {
    console.error("Error updating payment status:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Verify payment (protected route)
exports.verifyPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { isVerified, verificationNotes } = req.body;

    const payment = await Payment.findById(id);
    if (!payment) {
      return res.status(404).json({ message: "Payment not found" });
    }

    // Update verification status
    payment.verification = {
      isVerified,
      verifiedBy: req.user.id,
      verificationDate: new Date(),
      verificationNotes,
    };

    await payment.save();

    // Populate for response
    const verifiedPayment = await Payment.findById(id)
      .populate("booking", "serviceType client location")
      .populate("verification.verifiedBy", "name email");

    res.status(200).json({
      message: "Payment verification updated successfully",
      payment: verifiedPayment,
    });
  } catch (error) {
    console.error("Error verifying payment:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get payment statistics (protected route)
exports.getPaymentStats = async (req, res) => {
  try {
    const stats = await Payment.getPaymentStats();

    // Get payments by status
    const paymentsByStatus = await Payment.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          totalAmount: { $sum: "$amount" },
        },
      },
    ]);

    // Get payments by method
    const paymentsByMethod = await Payment.aggregate([
      {
        $group: {
          _id: "$paymentMethod",
          count: { $sum: 1 },
          totalAmount: { $sum: "$amount" },
        },
      },
    ]);

    // Get monthly revenue trend
    const monthlyRevenue = await Payment.aggregate([
      {
        $match: {
          status: "completed",
          paymentDate: {
            $gte: new Date(new Date().getFullYear(), 0, 1), // Start of current year
          },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: "$paymentDate" },
            month: { $month: "$paymentDate" },
          },
          totalRevenue: { $sum: "$amount" },
          transactionCount: { $sum: 1 },
        },
      },
      {
        $sort: { "_id.year": 1, "_id.month": 1 },
      },
    ]);

    res.status(200).json({
      overview: stats,
      paymentsByStatus,
      paymentsByMethod,
      monthlyRevenue,
    });
  } catch (error) {
    console.error("Error generating payment stats:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get financial statistics (protected route)
exports.getFinancialStats = async (req, res) => {
  try {
    const { period = "monthly", startDate, endDate } = req.query;

    let dateFilter = {};
    let previousDateFilter = {};

    if (startDate && endDate) {
      dateFilter = {
        createdAt: {
          $gte: new Date(startDate),
          $lte: new Date(endDate),
        },
      };

      // Calculate previous period for comparison
      const start = new Date(startDate);
      const end = new Date(endDate);
      const periodLength = end - start;
      const previousStart = new Date(start.getTime() - periodLength);
      const previousEnd = new Date(end.getTime() - periodLength);

      previousDateFilter = {
        createdAt: {
          $gte: previousStart,
          $lte: previousEnd,
        },
      };
    } else {
      // Default to current month
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      dateFilter = {
        createdAt: {
          $gte: startOfMonth,
          $lte: endOfMonth,
        },
      };

      // Previous month for comparison
      const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const previousMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

      previousDateFilter = {
        createdAt: {
          $gte: previousMonth,
          $lte: previousMonthEnd,
        },
      };
    }

    // Current period statistics
    const currentStats = await Payment.aggregate([
      {
        $match: {
          ...dateFilter,
          status: "completed",
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$amount" },
          totalTransactions: { $sum: 1 },
          avgTransactionValue: { $avg: "$amount" },
        },
      },
    ]);

    // Previous period statistics for comparison
    const previousStats = await Payment.aggregate([
      {
        $match: {
          ...previousDateFilter,
          status: "completed",
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$amount" },
          totalTransactions: { $sum: 1 },
        },
      },
    ]);

    // Revenue by service type
    const revenueByService = await Payment.aggregate([
      {
        $match: {
          ...dateFilter,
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
          _id: "$bookingDetails.serviceType",
          totalRevenue: { $sum: "$amount" },
          transactionCount: { $sum: 1 },
        },
      },
      {
        $sort: { totalRevenue: -1 },
      },
    ]);

    // Recent transactions
    const recentTransactions = await Payment.find({
      ...dateFilter,
      status: "completed",
    })
      .populate("booking", "serviceType client")
      .sort({ paymentDate: -1 })
      .limit(10)
      .select("amount paymentDate booking status client");

    // Format recent transactions
    const formattedTransactions = recentTransactions.map((payment) => ({
      date: payment.paymentDate,
      client:
        payment.client?.name || payment.booking?.client?.name || "Unknown",
      service: payment.booking?.serviceType || "Unknown",
      amount: payment.amount,
      status: payment.status,
    }));

    // Calculate growth rates
    const current = currentStats[0] || {
      totalRevenue: 0,
      totalTransactions: 0,
    };
    const previous = previousStats[0] || {
      totalRevenue: 0,
      totalTransactions: 0,
    };

    const revenueGrowth =
      previous.totalRevenue > 0
        ? ((current.totalRevenue - previous.totalRevenue) /
            previous.totalRevenue) *
          100
        : 0;

    // Mock expenses data (you would get this from an expenses collection)
    const totalExpenses = current.totalRevenue * 0.3; // Mock: 30% of revenue as expenses
    const netProfit = current.totalRevenue - totalExpenses;
    const profitMargin =
      current.totalRevenue > 0 ? (netProfit / current.totalRevenue) * 100 : 0;

    res.status(200).json({
      totalRevenue: current.totalRevenue,
      totalTransactions: current.totalTransactions,
      avgTransactionValue: current.avgTransactionValue,
      revenueGrowth,
      totalExpenses,
      netProfit,
      profitMargin,
      revenueByService,
      recentTransactions: formattedTransactions,
    });
  } catch (error) {
    console.error("Error generating financial stats:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get payments by booking ID (protected route)
exports.getPaymentsByBookingId = async (req, res) => {
  try {
    const { bookingId } = req.params;

    const payments = await Payment.find({ booking: bookingId })
      .populate("createdBy", "name email")
      .populate("verification.verifiedBy", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json(payments);
  } catch (error) {
    console.error("Error fetching payments by booking ID:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Process refund (protected route)
exports.processRefund = async (req, res) => {
  try {
    const { id } = req.params;
    const { refundAmount, reason } = req.body;

    const payment = await Payment.findById(id);
    if (!payment) {
      return res.status(404).json({ message: "Payment not found" });
    }

    if (payment.status !== "completed") {
      return res.status(400).json({
        message: "Can only refund completed payments",
      });
    }

    if (refundAmount > payment.amount) {
      return res.status(400).json({
        message: "Refund amount cannot exceed payment amount",
      });
    }

    // Update payment with refund information
    payment.refund = {
      amount: refundAmount,
      reason,
      refundDate: new Date(),
      refundTransactionId: crypto.randomBytes(16).toString("hex"),
    };

    // Update status based on refund amount
    if (refundAmount === payment.amount) {
      payment.status = "refunded";
    } else {
      payment.status = "partially_refunded";
    }

    await payment.save();

    res.status(200).json({
      message: "Refund processed successfully",
      payment,
    });
  } catch (error) {
    console.error("Error processing refund:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
