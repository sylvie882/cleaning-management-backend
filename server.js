const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(
  cors({
    origin: ["https://www.sylviecleaningservices.com", "http://localhost:5173"],
  })
);
app.use(express.json());

// Database connection
mongoose
  .connect(process.env.MONGODB_URI, {
    connectTimeoutMS: 30000,
    socketTimeoutMS: 45000,
    maxPoolSize: 50,
  })
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => console.error("MongoDB connection error:", err));

// Import routes
const authRoutes = require("./routes/auth.routes");
const setupRouter = require("./routes/setup.routes");
const servicesRouter = require("./routes/services.routes");
const bookingRoutes = require("./routes/booking.routes");
const adminRoutes = require("./routes/admin.routes");
const uploadRoutes = require("./routes/upload.routes");

// Import article routes with error handling
let articleRoutes;
try {
  articleRoutes = require("./routes/article.routes");
  console.log("Article routes loaded successfully");
} catch (error) {
  console.error("Error loading article routes:", error.message);
  articleRoutes = require("express").Router(); // Fallback to empty router
}

// const cleaningRoutes = require("./routes/cleaning.routes");
// const userRoutes = require("./routes/user.routes");
const paymentRoutes = require("./routes/payment.routes");

// Middleware
const notFoundMiddleware = require("./middlewares/not-found");
const errorHandlerMiddleware = require("./middlewares/error-handler");

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/v1/setup", setupRouter);
app.use("/api/v1/services", servicesRouter);
app.use("/api/bookings", bookingRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/upload", uploadRoutes);

// Serve uploaded files statically
app.use(
  "/uploads",
  express.static("uploads", {
    setHeaders: (res, path) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    },
  })
);

// Serve images from uploads directory with the expected path structure
app.use(
  "/images/services",
  express.static("uploads/services", {
    setHeaders: (res, path) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    },
  })
);

// Register article routes with error handling
try {
  app.use("/api/articles", articleRoutes);
  console.log("Article routes registered successfully");
} catch (error) {
  console.error("Error registering article routes:", error.message);
}

// app.use("/api/cleaning", cleaningRoutes);
// app.use("/api/users", userRoutes);
app.use("/api/payments", paymentRoutes);

// Error handling
app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});


app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    service: 'Cleaning Management API'
  });
});