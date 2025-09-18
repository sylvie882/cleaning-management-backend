const Booking = require("../models/booking.model");
const User = require("../models/user.model"); // Assuming you have a User model
const Payment = require("../models/payment.model"); // Assuming you have a Payment model

// Get dashboard statistics
exports.getDashboardStats = async (req, res) => {
  try {
    // Get current date information
    const today = new Date();
    const startOfToday = new Date(today.setHours(0, 0, 0, 0));
    const endOfToday = new Date(today.setHours(23, 59, 59, 999));

    // Get first and last day of current month
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endOfMonth = new Date(
      today.getFullYear(),
      today.getMonth() + 1,
      0,
      23,
      59,
      59,
      999
    );

    // Get first and last day of previous month
    const startOfPrevMonth = new Date(
      today.getFullYear(),
      today.getMonth() - 1,
      1
    );
    const endOfPrevMonth = new Date(
      today.getFullYear(),
      today.getMonth(),
      0,
      23,
      59,
      59,
      999
    );

    // Total clients (unique clients from bookings)
    const totalClientsCount = await Booking.distinct(
      "client.email"
    ).countDocuments();

    // Total cleaners
    const totalCleaners = await User.countDocuments({ role: "cleaner" });

    // Total bookings
    const totalBookings = await Booking.countDocuments();

    // Total revenue (from payments)
    const totalRevenueResult = await Payment.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: "$amount" },
        },
      },
    ]);
    const totalRevenue =
      totalRevenueResult.length > 0 ? totalRevenueResult[0].total : 0;

    // Pending bookings
    const pendingBookings = await Booking.countDocuments({
      status: { $in: ["pending", "pre_visit_scheduled"] },
    });

    // Bookings completed today
    const completedToday = await Booking.countDocuments({
      status: "completed",
      updatedAt: { $gte: startOfToday, $lte: endOfToday },
    });

    // Active cleaners (cleaners assigned to at least one active booking)
    const activeCleanersResult = await Booking.distinct("assignedCleaner", {
      status: { $in: ["assigned", "in_progress"] },
    });
    const activeCleaners = activeCleanersResult.length;

    // Monthly growth calculation (compare current month bookings to previous month)
    const currentMonthBookings = await Booking.countDocuments({
      createdAt: { $gte: startOfMonth, $lte: endOfMonth },
    });

    const previousMonthBookings = await Booking.countDocuments({
      createdAt: { $gte: startOfPrevMonth, $lte: endOfPrevMonth },
    });

    let monthlyGrowth = 0;
    if (previousMonthBookings > 0) {
      monthlyGrowth =
        ((currentMonthBookings - previousMonthBookings) /
          previousMonthBookings) *
        100;
    } else if (currentMonthBookings > 0) {
      monthlyGrowth = 100; // If there were 0 bookings last month but some this month
    }

    // Fetch recent activities
    const recentBookings = await Booking.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select("client.name serviceType status createdAt updatedAt");

    const recentPayments = await Payment.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select("amount bookingId createdAt");

    // Format recent bookings as activities
    const bookingActivities = recentBookings.map((booking) => {
      let message = "";
      let type = "";

      if (booking.status === "pending") {
        message = `New booking from ${booking.client.name}`;
        type = "booking";
      } else if (booking.status === "assigned") {
        message = `Cleaner assigned to ${booking.client.name}'s ${booking.serviceType}`;
        type = "assignment";
      } else if (booking.status === "completed") {
        message = `${booking.serviceType} completed for ${booking.client.name}`;
        type = "completion";
      }

      return {
        id: booking._id,
        type,
        message,
        time: getTimeAgo(booking.updatedAt || booking.createdAt),
      };
    });

    // Format recent payments as activities
    const paymentActivities = recentPayments.map((payment) => {
      return {
        id: payment._id,
        type: "payment",
        message: `Payment received - $${payment.amount}`,
        time: getTimeAgo(payment.createdAt),
      };
    });

    // Combine and sort activities
    const allActivities = [...bookingActivities, ...paymentActivities]
      .sort((a, b) => new Date(b.time) - new Date(a.time))
      .slice(0, 10); // Take the most recent 10 activities

    // Return formatted dashboard data
    res.status(200).json({
      stats: {
        totalClients: totalClientsCount,
        totalCleaners,
        totalBookings,
        totalRevenue,
        pendingBookings,
        completedToday,
        activeCleaners,
        monthlyGrowth: parseFloat(monthlyGrowth.toFixed(1)),
      },
      recentActivities: allActivities,
    });
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Helper function to format time ago
function getTimeAgo(date) {
  const now = new Date();
  const diffInSeconds = Math.floor((now - new Date(date)) / 1000);

  if (diffInSeconds < 60) {
    return `${diffInSeconds} seconds ago`;
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes} minute${diffInMinutes !== 1 ? "s" : ""} ago`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours} hour${diffInHours !== 1 ? "s" : ""} ago`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 30) {
    return `${diffInDays} day${diffInDays !== 1 ? "s" : ""} ago`;
  }

  const diffInMonths = Math.floor(diffInDays / 30);
  return `${diffInMonths} month${diffInMonths !== 1 ? "s" : ""} ago`;
}

// Get cleaner performance metrics
exports.getCleanerPerformance = async (req, res) => {
  try {
    const cleaners = await User.find({ role: "cleaner" })
      .select("name email phone")
      .lean();

    // For each cleaner, get their completed bookings and ratings
    const cleanerPerformance = await Promise.all(
      cleaners.map(async (cleaner) => {
        const completedBookings = await Booking.countDocuments({
          assignedCleaner: cleaner._id,
          status: "completed",
        });

        const ratings = await Booking.find({
          assignedCleaner: cleaner._id,
          status: "completed",
          "rating.score": { $exists: true },
        }).select("rating");

        const averageRating =
          ratings.length > 0
            ? ratings.reduce((sum, booking) => sum + booking.rating.score, 0) /
              ratings.length
            : 0;

        return {
          ...cleaner,
          completedBookings,
          averageRating: parseFloat(averageRating.toFixed(1)),
          totalRatings: ratings.length,
        };
      })
    );

    res.status(200).json(cleanerPerformance);
  } catch (error) {
    console.error("Error fetching cleaner performance:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get booking trends (for charts)
exports.getBookingTrends = async (req, res) => {
  try {
    const { period = "month" } = req.query;
    const today = new Date();
    let startDate, endDate;
    let groupFormat;

    // Set the date range based on the requested period
    if (period === "week") {
      // Last 7 days
      startDate = new Date(today);
      startDate.setDate(today.getDate() - 6);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(today);
      endDate.setHours(23, 59, 59, 999);
      groupFormat = "%Y-%m-%d";
    } else if (period === "month") {
      // Current month daily
      startDate = new Date(today.getFullYear(), today.getMonth(), 1);
      endDate = new Date(
        today.getFullYear(),
        today.getMonth() + 1,
        0,
        23,
        59,
        59,
        999
      );
      groupFormat = "%Y-%m-%d";
    } else if (period === "year") {
      // Last 12 months
      startDate = new Date(today.getFullYear() - 1, today.getMonth() + 1, 1);
      endDate = new Date(
        today.getFullYear(),
        today.getMonth() + 1,
        0,
        23,
        59,
        59,
        999
      );
      groupFormat = "%Y-%m";
    }

    // Aggregate bookings by date
    const bookingTrends = await Booking.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: groupFormat, date: "$createdAt" },
          },
          count: { $sum: 1 },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    // Aggregate completed bookings by date
    const completionTrends = await Booking.aggregate([
      {
        $match: {
          status: "completed",
          updatedAt: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: groupFormat, date: "$updatedAt" },
          },
          count: { $sum: 1 },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    // Aggregate revenue by date
    const revenueTrends = await Payment.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: groupFormat, date: "$createdAt" },
          },
          total: { $sum: "$amount" },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    res.status(200).json({
      bookingTrends,
      completionTrends,
      revenueTrends,
    });
  } catch (error) {
    console.error("Error fetching booking trends:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get service type distribution
exports.getServiceDistribution = async (req, res) => {
  try {
    const serviceDistribution = await Booking.aggregate([
      {
        $group: {
          _id: "$serviceType",
          count: { $sum: 1 },
        },
      },
      {
        $sort: { count: -1 },
      },
    ]);

    res.status(200).json(serviceDistribution);
  } catch (error) {
    console.error("Error fetching service distribution:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
