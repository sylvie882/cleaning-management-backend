// middlewares/auth.middleware.js
const jwt = require("jsonwebtoken");
const config = require("../config/config");

// Authentication Middleware
const authenticate = async (req, res, next) => {
  try {
    console.log("🔐 Authentication Middleware Debug:");
    console.log(
      "Headers:",
      req.headers.authorization
        ? "Authorization header present"
        : "No authorization header"
    );

    // Get token from header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      console.log("❌ No valid authorization header");
      return res.status(401).json({ message: "Authentication invalid" });
    }

    const token = authHeader.split(" ")[1];
    console.log("Token extracted:", token ? "Token exists" : "No token");

    if (!token) {
      console.log("❌ Empty token");
      return res.status(401).json({ message: "Authentication invalid" });
    }

    // Verify token
    const decoded = jwt.verify(token, config.jwt.secret);
    console.log("✅ Token decoded:", {
      userId: decoded.userId,
      role: decoded.role,
    });

    // Add user from payload to request object
    // Fix: Make sure both 'id' and 'userId' are available for compatibility
    req.user = {
      id: decoded.userId, // For booking controller compatibility
      userId: decoded.userId, // Original property
      name: decoded.name,
      role: decoded.role,
    };

    console.log("✅ User set on request:", req.user);
    next();
  } catch (error) {
    console.error("❌ Authentication error:", error.message);

    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({ message: "Invalid token" });
    } else if (error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Token expired" });
    }

    return res.status(401).json({ message: "Authentication invalid" });
  }
};

// Authorization Middleware
const authorize = (...roles) => {
  return (req, res, next) => {
    console.log("🔒 Authorization Middleware Debug:");
    console.log("Required roles:", roles);
    console.log("User role:", req.user?.role);

    if (!req.user || !roles.includes(req.user.role)) {
      console.log("❌ User role not authorized");
      return res
        .status(403)
        .json({ message: "Not authorized to access this route" });
    }

    console.log("✅ Authorization successful");
    next();
  };
};

// For backward compatibility
const authenticateUser = authenticate;
const authorizeRoles = authorize;

module.exports = {
  authenticate,
  authorize,
  authenticateUser,
  authorizeRoles,
};
