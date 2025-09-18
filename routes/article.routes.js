// routes/article.routes.js
const express = require("express");
const router = express.Router();
const {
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
} = require("../controllers/article.controller");
const { authenticateUser } = require("../middlewares/auth.middleware");

// Public routes
router.get("/public/slug/:slug", getArticleBySlug);
router.get("/public/related/:id", getRelatedArticles);
router.post("/public/:id/comments", addComment);

// Protected routes (require authentication)
router.use(authenticateUser);

// Admin and author routes
router.post("/", createArticle);
router.get("/", getAllArticles);
router.get("/stats", getArticleStats);
router.get("/:id", getArticleById);
router.put("/:id", updateArticle);
router.delete("/:id", deleteArticle);
router.patch("/:id/status", toggleArticleStatus);

module.exports = router;
