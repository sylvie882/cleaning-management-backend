// controllers/article.controller.js
const Article = require("../models/article.model");
const { StatusCodes } = require("http-status-codes");
const {
  BadRequestError,
  NotFoundError,
  UnauthorizedError,
} = require("../utils/errors");

// Create a new article
const createArticle = async (req, res) => {
  try {
    const {
      title,
      content,
      excerpt,
      metaTitle,
      metaDescription,
      keywords,
      category,
      tags,
      featuredImage,
      images,
      status,
      schema,
    } = req.body;

    // Validate required fields
    if (!title || !content || !excerpt || !category) {
      throw new BadRequestError(
        "Please provide title, content, excerpt, and category"
      );
    }

    // Generate slug from title
    let slug = Article.generateSlug(title);

    // Check if slug already exists
    let existingArticle = await Article.findOne({ slug });
    let counter = 1;
    while (existingArticle) {
      slug = `${Article.generateSlug(title)}-${counter}`;
      existingArticle = await Article.findOne({ slug });
      counter++;
    }

    // Create article
    const article = new Article({
      title,
      slug,
      content,
      excerpt,
      metaTitle: metaTitle || title,
      metaDescription: metaDescription || excerpt,
      keywords: keywords || [],
      category,
      tags: tags || [],
      featuredImage,
      images: images || [],
      status: status || "draft",
      author: req.user.userId,
      schemaType: schema?.type || "Article",
      structuredData: schema?.structuredData || {},
    });

    // Calculate SEO score
    article.seoScore = article.calculateSEOScore();

    await article.save();
    await article.populate("author", "name email");

    res.status(StatusCodes.CREATED).json({
      success: true,
      message: "Article created successfully",
      data: article,
    });
  } catch (error) {
    console.error("Create article error:", error);
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// Get all articles with filtering and pagination
const getAllArticles = async (req, res) => {
  try {
    const {
      status,
      category,
      author,
      search,
      tags,
      sort = "createdAt",
      order = "desc",
      page = 1,
      limit = 10,
    } = req.query;

    // Build filter object
    const filter = {};

    // Only admins can see all articles, others see only published
    if (req.user.role !== "admin") {
      filter.status = "published";
    } else if (status) {
      filter.status = status;
    }

    if (category) {
      filter.category = category;
    }

    if (author) {
      filter.author = author;
    }

    if (tags) {
      const tagArray = tags.split(",");
      filter.tags = { $in: tagArray };
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { content: { $regex: search, $options: "i" } },
        { excerpt: { $regex: search, $options: "i" } },
      ];
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build sort object
    const sortOrder = order === "desc" ? -1 : 1;
    const sortObj = { [sort]: sortOrder };

    const articles = await Article.find(filter)
      .populate("author", "name email")
      .sort(sortObj)
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Article.countDocuments(filter);

    res.status(StatusCodes.OK).json({
      success: true,
      data: articles,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / parseInt(limit)),
        totalArticles: total,
        hasNext: skip + articles.length < total,
        hasPrev: parseInt(page) > 1,
      },
    });
  } catch (error) {
    console.error("Get articles error:", error);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: error.message,
    });
  }
};

// Get article by ID
const getArticleById = async (req, res) => {
  try {
    const { id } = req.params;

    const article = await Article.findById(id).populate("author", "name email");

    if (!article) {
      throw new NotFoundError("Article not found");
    }

    // Check if user can access this article
    if (article.status !== "published" && req.user.role !== "admin") {
      throw new UnauthorizedError("Access denied");
    }

    // Increment views for published articles
    if (article.status === "published") {
      article.views += 1;
      await article.save();
    }

    res.status(StatusCodes.OK).json({
      success: true,
      data: article,
    });
  } catch (error) {
    console.error("Get article error:", error);
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// Get article by slug (public route)
const getArticleBySlug = async (req, res) => {
  try {
    const { slug } = req.params;

    const article = await Article.findOne({
      slug,
      status: "published",
    }).populate("author", "name email");

    if (!article) {
      throw new NotFoundError("Article not found");
    }

    // Increment views
    article.views += 1;
    await article.save();

    res.status(StatusCodes.OK).json({
      success: true,
      data: article,
    });
  } catch (error) {
    console.error("Get article by slug error:", error);
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// Update article
const updateArticle = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const article = await Article.findById(id);

    if (!article) {
      throw new NotFoundError("Article not found");
    }

    // Check if user is author or admin
    if (
      article.author.toString() !== req.user.userId &&
      req.user.role !== "admin"
    ) {
      throw new UnauthorizedError("Not authorized to update this article");
    }

    // Handle slug update
    if (updateData.title && updateData.title !== article.title) {
      let newSlug = Article.generateSlug(updateData.title);

      // Check if new slug already exists
      let existingArticle = await Article.findOne({
        slug: newSlug,
        _id: { $ne: id },
      });
      let counter = 1;
      while (existingArticle) {
        newSlug = `${Article.generateSlug(updateData.title)}-${counter}`;
        existingArticle = await Article.findOne({
          slug: newSlug,
          _id: { $ne: id },
        });
        counter++;
      }
      updateData.slug = newSlug;
    }

    // Update article
    const updatedArticle = await Article.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    }).populate("author", "name email");

    // Recalculate SEO score
    updatedArticle.seoScore = updatedArticle.calculateSEOScore();
    await updatedArticle.save();

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Article updated successfully",
      data: updatedArticle,
    });
  } catch (error) {
    console.error("Update article error:", error);
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// Delete article
const deleteArticle = async (req, res) => {
  try {
    const { id } = req.params;

    const article = await Article.findById(id);

    if (!article) {
      throw new NotFoundError("Article not found");
    }

    // Check if user is author or admin
    if (
      article.author.toString() !== req.user.userId &&
      req.user.role !== "admin"
    ) {
      throw new UnauthorizedError("Not authorized to delete this article");
    }

    await Article.findByIdAndDelete(id);

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Article deleted successfully",
    });
  } catch (error) {
    console.error("Delete article error:", error);
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// Publish/Unpublish article
const toggleArticleStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["draft", "published", "archived"].includes(status)) {
      throw new BadRequestError("Invalid status");
    }

    const article = await Article.findById(id);

    if (!article) {
      throw new NotFoundError("Article not found");
    }

    // Check if user is author or admin
    if (
      article.author.toString() !== req.user.userId &&
      req.user.role !== "admin"
    ) {
      throw new UnauthorizedError("Not authorized to update this article");
    }

    article.status = status;

    // Set publishedAt if publishing
    if (status === "published" && !article.publishedAt) {
      article.publishedAt = new Date();
    }

    await article.save();
    await article.populate("author", "name email");

    res.status(StatusCodes.OK).json({
      success: true,
      message: `Article ${status} successfully`,
      data: article,
    });
  } catch (error) {
    console.error("Toggle article status error:", error);
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// Add comment to article
const addComment = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, content } = req.body;

    if (!name || !email || !content) {
      throw new BadRequestError("Please provide name, email, and content");
    }

    const article = await Article.findById(id);

    if (!article) {
      throw new NotFoundError("Article not found");
    }

    if (article.status !== "published") {
      throw new BadRequestError("Cannot comment on unpublished article");
    }

    article.comments.push({
      name,
      email,
      content,
    });

    await article.save();

    res.status(StatusCodes.CREATED).json({
      success: true,
      message: "Comment added successfully",
    });
  } catch (error) {
    console.error("Add comment error:", error);
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// Get article statistics
const getArticleStats = async (req, res) => {
  try {
    // Only admins can access stats
    if (req.user.role !== "admin") {
      throw new UnauthorizedError("Not authorized to access statistics");
    }

    const stats = await Article.aggregate([
      {
        $group: {
          _id: null,
          totalArticles: { $sum: 1 },
          publishedArticles: {
            $sum: { $cond: [{ $eq: ["$status", "published"] }, 1, 0] },
          },
          draftArticles: {
            $sum: { $cond: [{ $eq: ["$status", "draft"] }, 1, 0] },
          },
          archivedArticles: {
            $sum: { $cond: [{ $eq: ["$status", "archived"] }, 1, 0] },
          },
          totalViews: { $sum: "$views" },
          totalLikes: { $sum: "$likes" },
          totalShares: { $sum: "$shares" },
          avgSEOScore: { $avg: "$seoScore" },
        },
      },
    ]);

    // Articles by category
    const categoryStats = await Article.aggregate([
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
          views: { $sum: "$views" },
        },
      },
      { $sort: { count: -1 } },
    ]);

    // Recent articles
    const recentArticles = await Article.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate("author", "name");

    res.status(StatusCodes.OK).json({
      success: true,
      data: {
        overview: stats[0] || {
          totalArticles: 0,
          publishedArticles: 0,
          draftArticles: 0,
          archivedArticles: 0,
          totalViews: 0,
          totalLikes: 0,
          totalShares: 0,
          avgSEOScore: 0,
        },
        categoryStats,
        recentArticles,
      },
    });
  } catch (error) {
    console.error("Get article stats error:", error);
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// Get related articles
const getRelatedArticles = async (req, res) => {
  try {
    const { id } = req.params;
    const { limit = 5 } = req.query;

    const article = await Article.findById(id);

    if (!article) {
      throw new NotFoundError("Article not found");
    }

    // Find related articles based on category and tags
    const relatedArticles = await Article.find({
      _id: { $ne: id },
      status: "published",
      $or: [{ category: article.category }, { tags: { $in: article.tags } }],
    })
      .sort({ views: -1, createdAt: -1 })
      .limit(parseInt(limit))
      .populate("author", "name");

    res.status(StatusCodes.OK).json({
      success: true,
      data: relatedArticles,
    });
  } catch (error) {
    console.error("Get related articles error:", error);
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  createArticle,
  getAllArticles,
  getArticleById,
  getArticleBySlug,
  updateArticle,
  deleteArticle,
  toggleArticleStatus,
  addComment,
  getArticleStats,
  getRelatedArticles,
};
