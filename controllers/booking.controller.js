const Booking = require("../models/booking.model");
const crypto = require("crypto");
const emailService = require("../services/email.service");
const User = require("../models/user.model");

// Create a new public booking
exports.createBooking = async (req, res) => {
  try {
    const { client, serviceType, location, preferredDateTime, description } = req.body || {};

    if (
      !client ||
      typeof client.name !== "string" ||
      client.name.trim().length < 2 ||
      typeof client.email !== "string" ||
      !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(client.email) ||
      typeof client.phone !== "string" ||
      client.phone.trim().length < 7 ||
      typeof serviceType !== "string" ||
      !serviceType.trim() ||
      !location ||
      typeof location.address !== "string" ||
      !location.address.trim() ||
      !preferredDateTime ||
      Number.isNaN(new Date(preferredDateTime).getTime()) ||
      new Date(preferredDateTime) <= new Date()
    ) {
      return res.status(400).json({
        message: "Please provide valid contact details, service, address and a future preferred date.",
      });
    }

    const accessToken = crypto.randomBytes(32).toString("hex");
    const newBooking = new Booking({
      client: {
        name: client.name.trim(),
        email: client.email.trim().toLowerCase(),
        phone: client.phone.trim(),
      },
      serviceType: serviceType.trim(),
      location: {
        address: location.address.trim(),
        city: typeof location.city === "string" ? location.city.trim() : "Nairobi",
        state: location.state,
        zipCode: location.zipCode,
      },
      preferredDateTime: new Date(preferredDateTime),
      description: typeof description === "string" ? description.trim().slice(0, 2000) : "",
      status: "pending",
      accessToken,
    });

    const savedBooking = await newBooking.save();

    // A mail-provider outage must not turn a successfully saved booking into
    // a failed response; that caused duplicate customer submissions.
    const notifications = await Promise.allSettled([
      emailService.sendBookingConfirmation(
        savedBooking.client.email,
        savedBooking.client.name,
        savedBooking._id,
        savedBooking.serviceType,
        savedBooking.preferredDateTime,
        accessToken
      ),
      emailService.notifyHeadOfCleaning(savedBooking),
    ]);

    notifications.forEach((result) => {
      if (result.status === "rejected") {
        console.error("Booking notification failed:", result.reason?.message || result.reason);
      }
    });

    return res.status(201).json({
      message: "Booking received. Our team will contact you to confirm.",
      booking: savedBooking,
      accessToken,
    });
  } catch (error) {
    console.error("Error creating booking:", error);
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: "Unable to create booking right now." });
  }
};

// Get booking by ID (protected - for staff)
exports.getBookingById = async (req, res) => {
  try {
    const { id } = req.params;

    console.log("Fetching booking with ID:", id);

    const booking = await Booking.findById(id)
      .populate("assignedCleaner", "name email phone")
      .populate("assignedBy", "name email");

    if (!booking) {
      console.log("Booking not found for ID:", id);
      return res.status(404).json({ message: "Booking not found" });
    }

    console.log("Booking found:", booking._id);
    res.status(200).json(booking);
  } catch (error) {
    console.error("Error fetching booking by ID:", error);

    // Handle invalid ObjectId format
    if (error.name === "CastError") {
      return res.status(400).json({
        message: "Invalid booking ID format",
        error: "The provided ID is not a valid MongoDB ObjectId",
      });
    }

    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get booking by ID and token (for public access)
exports.getBookingByToken = async (req, res) => {
  try {
    const { id, token } = req.params;

    const booking = await Booking.findOne({
      _id: id,
      accessToken: token,
    });

    if (!booking) {
      return res
        .status(404)
        .json({ message: "Booking not found or invalid token" });
    }

    res.status(200).json(booking);
  } catch (error) {
    console.error("Error fetching booking:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Submit rating for a booking
exports.submitRating = async (req, res) => {
  try {
    const { id, token } = req.params;
    const { score, feedback } = req.body;

    const booking = await Booking.findOne({
      _id: id,
      accessToken: token,
    });

    if (!booking) {
      return res
        .status(404)
        .json({ message: "Booking not found or invalid token" });
    }

    // Check if booking is completed
    if (booking.status !== "completed") {
      return res
        .status(400)
        .json({ message: "Cannot rate a booking that is not completed" });
    }

    booking.rating = {
      score,
      feedback,
      date: new Date(),
    };

    await booking.save();

    // Send thank you email for the feedback
    await emailService.sendRatingThankYou(
      booking.client.email,
      booking.client.name,
      score
    );

    res.status(200).json({ message: "Rating submitted successfully" });
  } catch (error) {
    console.error("Error submitting rating:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Approve or reject budget (public - no authentication required)
exports.approveBudget = async (req, res) => {
  try {
    const { id, token } = req.params;
    const { approved } = req.body;

    console.log("Budget approval request:", { id, token, approved });

    const booking = await Booking.findOne({
      _id: id,
      accessToken: token,
    });

    if (!booking) {
      return res
        .status(404)
        .json({ message: "Booking not found or invalid token" });
    }

    // Check if budget is already approved or rejected
    if (booking.status === "budgeted" || booking.status === "cancelled") {
      return res.status(400).json({
        message: `Budget has already been ${
          booking.status === "budgeted" ? "approved" : "rejected"
        }`,
      });
    }

    // Check if booking is in the correct status for budget approval
    if (booking.status !== "pre_visit_completed") {
      return res.status(400).json({
        message: "Budget can only be approved after pre-visit is completed",
      });
    }

    // Update booking status based on approval decision
    if (approved) {
      booking.status = "budgeted";
      booking.budgetApproved = true;
      booking.budgetApprovalDate = new Date();
    } else {
      booking.status = "cancelled";
      booking.budgetApproved = false;
      booking.budgetApprovalDate = new Date();
    }

    await booking.save();

    // Send notification email based on decision
    if (approved) {
      await emailService.notifyBudgetApproved(
        booking.client.email,
        booking.client.name,
        booking._id,
        booking.serviceType,
        booking.budget
      );
    } else {
      await emailService.notifyBudgetRejected(
        booking.client.email,
        booking.client.name,
        booking._id,
        booking.serviceType
      );
    }

    res.status(200).json({
      message: `Budget ${approved ? "approved" : "rejected"} successfully`,
      booking: {
        id: booking._id,
        status: booking.status,
        budgetApproved: booking.budgetApproved,
        budgetApprovalDate: booking.budgetApprovalDate,
      },
    });
  } catch (error) {
    console.error("Error approving budget:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Other controller methods for staff...
exports.getAllBookings = async (req, res) => {
  try {
    const bookings = await Booking.find()
      .sort({ createdAt: -1 })
      .populate("assignedCleaner", "name email")
      .populate("assignedBy", "name");

    res.status(200).json(bookings);
  } catch (error) {
    console.error("Error fetching bookings:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// For head of cleaning
exports.getPendingBookings = async (req, res) => {
  try {
    const pendingBookings = await Booking.find({
      status: { $in: ["pending", "pre_visit_scheduled"] },
    }).sort({ createdAt: -1 });

    res.status(200).json(pendingBookings);
  } catch (error) {
    console.error("Error fetching pending bookings:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Update booking status (for head of cleaning)
exports.updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      status,
      preVisitDate,
      budget,
      assignedCleaner,
      scheduledDateTime,
      notes,
    } = req.body;

    const booking = await Booking.findById(id);

    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    booking.status = status || booking.status;

    if (preVisitDate) {
      booking.preVisitDate = preVisitDate;
    }

    if (budget) {
      booking.budget = budget;
    }

    if (assignedCleaner) {
      booking.assignedCleaner = assignedCleaner;
      booking.assignedBy = req.user.id;
    }

    if (scheduledDateTime) {
      booking.scheduledDateTime = scheduledDateTime;
    }

    if (notes) {
      booking.notes = notes;
    }

    const updatedBooking = await booking.save();

    // Send notification emails based on status
    if (status === "pre_visit_scheduled") {
      await emailService.notifyClientOfPreVisit(
        booking.client.email,
        booking.client.name,
        booking._id,
        booking.preVisitDate,
        booking.accessToken
      );
    } else if (status === "pre_visit_completed") {
      await emailService.sendBudgetProposal(
        booking.client.email,
        booking.client.name,
        booking._id,
        booking.serviceType,
        booking.budget,
        booking.accessToken
      );
    } else if (status === "assigned") {
      // Notify cleaner of assignment
      const cleaner = await User.findById(assignedCleaner);
      await emailService.notifyCleanerOfAssignment(
        cleaner.email,
        cleaner.name,
        booking
      );
    } else if (status === "completed") {
      // Send rating request to client
      await emailService.requestRating(
        booking.client.email,
        booking.client.name,
        booking._id,
        booking.serviceType,
        booking.accessToken
      );
    }

    res.status(200).json(updatedBooking);
  } catch (error) {
    console.error("Error updating booking:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get bookings assigned to cleaner
// Get bookings assigned to the authenticated cleaner
exports.getCleanerBookings = async (req, res) => {
  try {
    // Get the cleaner ID from the authenticated user
    const cleanerId = req.user.id;
    console.log("Fetching bookings for cleaner ID:", cleanerId);

    const bookings = await Booking.find({
      assignedCleaner: cleanerId,
    })
      .sort({ createdAt: -1 })
      .populate("assignedBy", "name email");

    console.log("Found bookings:", bookings.length);

    res.status(200).json(bookings);
  } catch (error) {
    console.error("Error fetching cleaner bookings:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Alternative: Get bookings for a specific cleaner (for admin/head_cleaner)
exports.getCleanerBookingsById = async (req, res) => {
  try {
    const { cleanerId } = req.params;

    console.log("Fetching bookings for cleaner ID:", cleanerId);

    const bookings = await Booking.find({
      assignedCleaner: cleanerId,
    })
      .sort({ createdAt: -1 })
      .populate("assignedBy", "name email")
      .populate("assignedCleaner", "name email phone");

    console.log("Found bookings:", bookings.length);

    res.status(200).json(bookings);
  } catch (error) {
    console.error("Error fetching cleaner bookings by ID:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Update cleaner progress
exports.updateCleanerProgress = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    const cleanerId = req.user.id;

    const booking = await Booking.findOne({
      _id: id,
      assignedCleaner: cleanerId,
    });

    if (!booking) {
      return res
        .status(404)
        .json({ message: "Booking not found or not assigned to you" });
    }

    booking.status = status;
    if (notes) {
      // Append to progress notes if we implement that feature
      booking.progressNotes = booking.progressNotes || [];
      booking.progressNotes.push({
        note: notes,
        date: new Date(),
        user: cleanerId,
      });
    }

    const updatedBooking = await booking.save();

    // If cleaning is completed, notify head of cleaning and client
    if (status === "completed") {
      //Notify head of cleaning
      await emailService.notifyHeadOfCleaningCompletion(booking);

      //Notify client and request rating
      await emailService.requestRating(
        booking.client.email,
        booking.client.name,
        booking._id,
        booking.serviceType,
        booking.accessToken
      );
      // await emailService.sendInvoiceReceipt(
      //   booking.client.email,
      //   booking.client.name,
      //   booking._id,
      //   booking.serviceType,
      //   "2025001", // Invoice number
      //   new Date(), // Payment date
      //   booking.budget, // Amount paid
      //   "M-Pesa", // Payment method
      //   [{ description: " Cleaning services" }], // Service details
      //   booking.accessToken
      // );
    }

    res.status(200).json(updatedBooking);
  } catch (error) {
    console.error("Error updating cleaner progress:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// For analytics/manager dashboard
exports.getBookingStats = async (req, res) => {
  try {
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    // Total bookings
    const totalBookings = await Booking.countDocuments();

    // Bookings by status
    const bookingsByStatus = await Booking.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]);

    // Bookings by service type
    const bookingsByService = await Booking.aggregate([
      {
        $group: {
          _id: "$serviceType",
          count: { $sum: 1 },
        },
      },
    ]);

    // This month's bookings
    const monthlyBookings = await Booking.countDocuments({
      createdAt: { $gte: startOfMonth, $lte: endOfMonth },
    });

    // Completed bookings this month
    const completedMonthly = await Booking.countDocuments({
      status: "completed",
      updatedAt: { $gte: startOfMonth, $lte: endOfMonth },
    });

    // Average rating
    const ratingsData = await Booking.aggregate([
      {
        $match: {
          "rating.score": { $exists: true, $ne: null },
        },
      },
      {
        $group: {
          _id: null,
          averageRating: { $avg: "$rating.score" },
          totalRatings: { $sum: 1 },
        },
      },
    ]);

    const averageRating = ratingsData[0]?.averageRating || 0;
    const totalRatings = ratingsData[0]?.totalRatings || 0;

    res.status(200).json({
      totalBookings,
      bookingsByStatus,
      bookingsByService,
      monthlyBookings,
      completedMonthly,
      averageRating,
      totalRatings,
    });
  } catch (error) {
    console.error("Error generating booking stats:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
