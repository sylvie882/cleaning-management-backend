// models/service.model.js
const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Service name is required"],
      trim: true,
      maxlength: [100, "Service name cannot exceed 100 characters"],
    },
    description: {
      type: String,
      required: [true, "Service description is required"],
      trim: true,
    },
    category: {
      type: String,
      required: [true, "Service category is required"],
      default: "house-cleaning",
    },
    basePrice: {
      type: Number,
      required: [true, "Base price is required"],
      min: [0, "Price cannot be negative"],
    },
    duration: {
      type: Number, // Duration in minutes
      required: [true, "Service duration is required"],
      min: [15, "Duration must be at least 15 minutes"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    features: [
      {
        type: String,
        trim: true,
      },
    ],
    requirements: [
      {
        type: String,
        trim: true,
      },
    ],
    images: [
      {
        type: String,
        trim: true,
      },
    ],
    youtubeVideos: [
      {
        url: {
          type: String,
          trim: true,
          // REMOVED VALIDATION - Accept any URL
          // No validator means any string is accepted
        },
        videoId: {
          type: String,
          trim: true,
        },
        thumbnail: {
          type: String,
          trim: true,
        },
        title: {
          type: String,
          trim: true,
          default: "",
        },
        description: {
          type: String,
          trim: true,
          default: "",
        },
      },
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index for better query performance
serviceSchema.index({ category: 1, isActive: 1 });
serviceSchema.index({ name: "text", description: "text" });

// UPDATED: More permissive YouTube video ID extraction
serviceSchema.statics.extractYouTubeVideoId = function (url) {
  if (!url || typeof url !== "string") return null;

  // Multiple patterns to handle different YouTube URL formats
  const patterns = [
    // Standard youtube.com URLs with any parameters
    /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
    // youtu.be short URLs
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    // youtube.com embed URLs
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    // youtube.com/v/ URLs
    /(?:youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
    // Mobile youtube URLs
    /(?:m\.youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
    // Gaming youtube URLs
    /(?:gaming\.youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1] && match[1].length === 11) {
      return match[1];
    }
  }

  // Fallback: if it contains youtube, try to extract any 11-char sequence
  if (url.includes("youtube.com") || url.includes("youtu.be")) {
    const fallbackMatch = url.match(/[a-zA-Z0-9_-]{11}/);
    if (fallbackMatch) {
      return fallbackMatch[0];
    }
    // Last resort: generate a placeholder ID
    return "placeholder01";
  }

  return null;
};

// Helper method to get YouTube thumbnail URL
serviceSchema.statics.getYouTubeThumbnail = function (videoId) {
  if (!videoId)
    return "https://via.placeholder.com/320x180/ff0000/ffffff?text=YouTube+Video";
  return `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
};

// UPDATED: More permissive pre-save middleware
serviceSchema.pre("save", function (next) {
  if (this.youtubeVideos && this.youtubeVideos.length > 0) {
    this.youtubeVideos = this.youtubeVideos.map((video) => {
      if (video.url) {
        // Always try to extract video ID, even if URL doesn't match strict patterns
        if (!video.videoId) {
          const videoId =
            this.constructor.extractYouTubeVideoId(video.url) || "default_id";
          video.videoId = videoId;
        }

        // Always try to set thumbnail
        if (!video.thumbnail) {
          video.thumbnail = this.constructor.getYouTubeThumbnail(video.videoId);
        }
      }
      return video;
    });
  }
  next();
});

module.exports = mongoose.model("Service", serviceSchema);
