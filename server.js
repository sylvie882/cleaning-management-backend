const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;

const configuredOrigins = [
  process.env.FRONTEND_URL,
  process.env.DASHBOARD_URL,
  "https://sylviecleaningservices.com",
  "https://www.sylviecleaningservices.com",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
].filter(Boolean);
const allowedOrigins = new Set(configuredOrigins.flatMap((value) =>
  value.split(",").map((origin) => {
    try { return new URL(origin.trim()).origin; } catch { return null; }
  }).filter(Boolean)
));

app.disable("x-powered-by");
if (process.env.TRUST_PROXY === "true") app.set("trust proxy", 1);

app.use(cors({
  origin(origin, callback) {
    // Allow server-to-server and same-origin requests without an Origin header.
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS"));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  credentials: true,
  maxAge: 86400,
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

const authRoutes = require("./routes/auth.routes");
const setupRouter = require("./routes/setup.routes");
const servicesRouter = require("./routes/services.routes");
const bookingRoutes = require("./routes/booking.routes");
const adminRoutes = require("./routes/admin.routes");
const uploadRoutes = require("./routes/upload.routes");
const paymentRoutes = require("./routes/payment.routes");

let articleRoutes;
try {
  articleRoutes = require("./routes/article.routes");
  console.log("Article routes loaded successfully");
} catch (error) {
  console.error("Article routes unavailable:", error.message);
  articleRoutes = express.Router();
}

const notFoundMiddleware = require("./middlewares/not-found");
const errorHandlerMiddleware = require("./middlewares/error-handler");

app.use("/api/auth", authRoutes);
app.use("/api/v1/setup", setupRouter);
app.use("/api/v1/services", servicesRouter);
app.use("/api/bookings", bookingRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/articles", articleRoutes);
app.use("/api/payments", paymentRoutes);

app.get("/health", (req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  res.status(databaseReady ? 200 : 503).json({
    status: databaseReady ? "OK" : "DEGRADED",
    database: databaseReady ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
    service: "Sylvie Cleaning Services API",
    storage: process.env.CLOUDINARY_CLOUD_NAME ? "Cloudinary configured" : "Cloudinary configuration required",
  });
});

app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);

async function startServer() {
  if (!mongoUri) {
    throw new Error("Missing MongoDB connection string. Set MONGODB_URI or MONGO_URI.");
  }

  await mongoose.connect(mongoUri, {
    connectTimeoutMS: 30000,
    socketTimeoutMS: 45000,
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 30000,
  });

  console.log("Connected to MongoDB");
  const server = app.listen(PORT, () => {
    console.log(`Sylvie Cleaning Services API listening on port ${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received; shutting down gracefully`);
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
}

startServer().catch((error) => {
  console.error("API startup failed:", error.message);
  process.exit(1);
});
