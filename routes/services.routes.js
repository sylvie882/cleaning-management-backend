// routes/services.routes.js
const express = require("express");
const router = express.Router();

const {
  createService,
  getAllServices,
  getServiceById,
  updateService,
  deleteService,
  toggleServiceStatus,
} = require("../controllers/services.controller");

const { authenticate, authorize } = require("../middlewares/auth.middleware");

// Public routes - Anyone can view services
router.get("/", getAllServices);
router.get("/:id", getServiceById);

// Protected routes - Admin only for service management
router.post("/", authenticate, authorize("admin"), createService);
router.put("/:id", authenticate, authorize("admin"), updateService);
// router.patch("/:id", authenticate, authorize("admin"), updateService);
router.put(
  "/:id/toggle-status",
  authenticate,
  authorize("admin"),
  toggleServiceStatus
);
router.delete("/:id", authenticate, authorize("admin"), deleteService);
// Add this route to your services.routes.js for debugging
router.get("/debug-user", authenticate, authorize("admin"), (req, res) => {
  res.json({
    success: true,
    user: req.user,
    userId: req.user?.id || req.user?._id,
    userKeys: Object.keys(req.user || {}),
  });
});

// Debug endpoint to test YouTube video processing
router.get("/debug/youtube", (req, res) => {
  try {
    const { url } = req.query;

    if (!url) {
      return res.status(400).json({
        success: false,
        message: "Please provide a YouTube URL in the query parameter 'url'",
      });
    }

    const extractYouTubeVideoId =
      require("../controllers/services.controller").extractYouTubeVideoId;
    const videoId = extractYouTubeVideoId(url);

    res.json({
      success: true,
      originalUrl: url,
      extractedVideoId: videoId,
      embedUrl: videoId ? `https://www.youtube.com/embed/${videoId}` : null,
      thumbnailUrl: videoId
        ? `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`
        : null,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error processing YouTube URL",
      error: error.message,
    });
  }
});

module.exports = router;
