// models/article.model.js
const mongoose = require("mongoose");

const articleSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Article title is required"],
      trim: true,
      maxlength: [200, "Title cannot exceed 200 characters"],
    },
    slug: {
      type: String,
      required: [true, "Article slug is required"],
      unique: true,
      trim: true,
      lowercase: true,
    },
    content: {
      type: String,
      required: [true, "Article content is required"],
      trim: true,
    },
    excerpt: {
      type: String,
      required: [true, "Article excerpt is required"],
      trim: true,
      maxlength: [300, "Excerpt cannot exceed 300 characters"],
    },
    metaTitle: {
      type: String,
      trim: true,
      maxlength: [60, "Meta title cannot exceed 60 characters"],
    },
    metaDescription: {
      type: String,
      trim: true,
      maxlength: [160, "Meta description cannot exceed 160 characters"],
    },
    keywords: [String],
    category: {
      type: String,
      required: [true, "Article category is required"],
      enum: [
        "cleaning-tips",
        "eco-friendly-cleaning",
        "commercial-cleaning",
        "residential-cleaning",
        "cleaning-products",
        "maintenance",
        "health-safety",
        "industry-news",
        "company-updates",
        "testimonials",
        "how-to-guides",
        "seasonal-cleaning",
      ],
    },
    tags: [String],
    featuredImage: {
      type: String,
      trim: true,
    },
    images: [
      {
        url: String,
        alt: String,
        caption: String,
      },
    ],
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
    },
    publishedAt: {
      type: Date,
    },
    readingTime: {
      type: Number,
      default: 0,
    },
    wordCount: {
      type: Number,
      default: 0,
    },
    seoScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    views: {
      type: Number,
      default: 0,
    },
    likes: {
      type: Number,
      default: 0,
    },
    shares: {
      type: Number,
      default: 0,
    },
    comments: [
      {
        name: {
          type: String,
          required: true,
        },
        email: {
          type: String,
          required: true,
        },
        content: {
          type: String,
          required: true,
        },
        status: {
          type: String,
          enum: ["pending", "approved", "spam"],
          default: "pending",
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    relatedArticles: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Article",
      },
    ],
    schemaType: {
      type: String,
      enum: ["Article", "HowTo", "FAQPage", "BlogPosting"],
      default: "Article",
    },
    structuredData: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for better performance
// REMOVED: articleSchema.index({ slug: 1 }); - duplicate of unique: true in schema
articleSchema.index({ status: 1, publishedAt: -1 });
articleSchema.index({ category: 1, status: 1 });
articleSchema.index({ tags: 1 });
articleSchema.index({ author: 1, status: 1 });
// Text index for search functionality
articleSchema.index({ title: "text", content: "text" });

// Pre-save middleware to calculate word count and reading time
articleSchema.pre("save", function (next) {
  if (this.isModified("content")) {
    // Calculate word count
    const words = this.content.trim().split(/\s+/).length;
    this.wordCount = words;

    // Calculate reading time (average 200 words per minute)
    this.readingTime = Math.ceil(words / 200);
  }

  // Set publishedAt when status changes to published
  if (
    this.isModified("status") &&
    this.status === "published" &&
    !this.publishedAt
  ) {
    this.publishedAt = new Date();
  }

  next();
});

// Method to calculate SEO score
articleSchema.methods.calculateSEOScore = function () {
  let score = 0;

  // Title length (optimal: 50-60 characters)
  if (this.title && this.title.length >= 30 && this.title.length <= 60) {
    score += 20;
  } else if (this.title && this.title.length > 0) {
    score += 10;
  }

  // Meta description length (optimal: 150-160 characters)
  if (
    this.metaDescription &&
    this.metaDescription.length >= 120 &&
    this.metaDescription.length <= 160
  ) {
    score += 20;
  } else if (this.metaDescription && this.metaDescription.length > 0) {
    score += 10;
  }

  // Content length (minimum 300 words for good SEO)
  if (this.wordCount >= 300) {
    score += 20;
  } else if (this.wordCount >= 150) {
    score += 10;
  }

  // Keywords presence
  if (this.keywords && this.keywords.length >= 3) {
    score += 15;
  } else if (this.keywords && this.keywords.length > 0) {
    score += 5;
  }

  // Featured image
  if (this.featuredImage) {
    score += 10;
  }

  // Excerpt
  if (this.excerpt && this.excerpt.length >= 100) {
    score += 10;
  }

  // Tags
  if (this.tags && this.tags.length >= 3) {
    score += 5;
  }

  return Math.min(score, 100);
};

// Static method to generate slug from title
articleSchema.statics.generateSlug = function (title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
};

// Instance method to get URL
articleSchema.methods.getUrl = function () {
  return `/blog/${this.slug}`;
};

// Export the model with error handling
let Article;
try {
  Article = mongoose.model("Article", articleSchema);
} catch (error) {
  // If model already exists, export it
  Article = mongoose.model("Article");
}

module.exports = Article;