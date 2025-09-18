const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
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
        required: true,
      },
    },
    serviceType: {
      type: String,
      required: true,
    },
    location: {
      address: String,
      city: String,
      state: String,
      zipCode: String,
      coordinates: {
        lat: Number,
        lng: Number,
      },
    },
    preferredDateTime: {
      type: Date,
      required: true,
    },
    preVisitDate: {
      type: Date,
    },
    description: String,
    status: {
      type: String,
      enum: [
        "pending",
        "pre_visit_scheduled",
        "pre_visit_completed",
        "budgeted",
        "assigned",
        "in_progress",
        "completed",
        "cancelled",
      ],
      default: "pending",
    },
    budget: {
      type: Number,
      default: 0,
    },
    assignedCleaner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    rating: {
      score: {
        type: Number,
        min: 1,
        max: 5,
      },
      feedback: String,
      date: Date,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "partial", "completed"],
      default: "pending",
    },
    accessToken: {
      type: String,
    },
    // Add these new fields
    notes: {
      type: String,
    },
    completionPhotos: {
      type: [String], // Array of URLs
    },
    issues: {
      type: String,
    },
  },
  { timestamps: true }
);

const Booking = mongoose.model("Booking", bookingSchema);
module.exports = Booking;
