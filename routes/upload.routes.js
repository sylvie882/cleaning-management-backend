// routes/upload.routes.js
const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const {
  uploadSingleImage,
  uploadMultipleImages,
  handleUploadError,
  uploadsDir,
  servicesDir,
} = require("../middlewares/upload.middleware");
const { authenticate, authorize } = require("../middlewares/auth.middleware");

// Test endpoint to verify authentication
router.get("/test", authenticate, authorize("admin"), (req, res) => {
  res.json({
    success: true,
    message: "Upload routes are working",
    user: req.user,
  });
});

// Test endpoint to verify file serving
router.get("/test-files", (req, res) => {
  try {
    const fs = require("fs");
    const path = require("path");

    // Check if directories exist
    const uploadsExists = fs.existsSync(uploadsDir);
    const servicesExists = fs.existsSync(servicesDir);

    // List files in services directory
    let files = [];
    if (servicesExists) {
      files = fs.readdirSync(servicesDir);
    }

    // List all files in uploads directory (including subdirectories)
    let allFiles = [];
    if (uploadsExists) {
      const listAllFiles = (dir, prefix = "") => {
        const items = fs.readdirSync(dir);
        items.forEach((item) => {
          const fullPath = path.join(dir, item);
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) {
            listAllFiles(fullPath, prefix + item + "/");
          } else {
            allFiles.push(prefix + item);
          }
        });
      };
      listAllFiles(uploadsDir);
    }

    res.json({
      success: true,
      message: "File serving test",
      uploadsDir,
      servicesDir,
      uploadsExists,
      servicesExists,
      files,
      allFiles,
      uploadsUrl: `${req.protocol}://${req.get("host")}/uploads`,
      imagesUrl: `${req.protocol}://${req.get("host")}/images/services`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error testing file serving",
      error: error.message,
    });
  }
});

// Upload single image
router.post(
  "/single",
  authenticate,
  authorize("admin"),
  uploadSingleImage,
  handleUploadError,
  (req, res) => {
    try {
      console.log("Upload request received");
      console.log("User:", req.user);
      console.log("File:", req.file);

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "No file uploaded",
        });
      }

      // Create URL for the uploaded file
      const fileUrl = `${req.protocol}://${req.get("host")}/images/services/${
        req.file.filename
      }`;

      res.status(200).json({
        success: true,
        message: "Image uploaded successfully",
        data: {
          filename: req.file.filename,
          originalName: req.file.originalname,
          size: req.file.size,
          url: fileUrl,
        },
      });
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({
        success: false,
        message: "Error uploading file",
      });
    }
  }
);

// Upload multiple images
router.post(
  "/multiple",
  authenticate,
  authorize("admin"),
  uploadMultipleImages,
  handleUploadError,
  (req, res) => {
    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          success: false,
          message: "No files uploaded",
        });
      }

      const uploadedFiles = req.files.map((file) => ({
        filename: file.filename,
        originalName: file.originalname,
        size: file.size,
        url: `${req.protocol}://${req.get("host")}/images/services/${
          file.filename
        }`,
      }));

      res.status(200).json({
        success: true,
        message: `${uploadedFiles.length} image(s) uploaded successfully`,
        data: uploadedFiles,
      });
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({
        success: false,
        message: "Error uploading files",
      });
    }
  }
);

// Delete uploaded image
router.delete("/:filename", authenticate, authorize("admin"), (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(servicesDir, filename);

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      res.status(200).json({
        success: true,
        message: "File deleted successfully",
      });
    } else {
      res.status(404).json({
        success: false,
        message: "File not found",
      });
    }
  } catch (error) {
    console.error("Delete file error:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting file",
    });
  }
});

// Migration endpoint to move files from old structure to new structure
router.post("/migrate-files", authenticate, authorize("admin"), (req, res) => {
  try {
    const fs = require("fs");
    const path = require("path");

    // Check if old files exist in uploads directory
    const oldFiles = [];
    if (fs.existsSync(uploadsDir)) {
      const items = fs.readdirSync(uploadsDir);
      items.forEach((item) => {
        const fullPath = path.join(uploadsDir, item);
        const stat = fs.statSync(fullPath);
        if (stat.isFile() && item.startsWith("service-")) {
          oldFiles.push(item);
        }
      });
    }

    // Move files to services directory
    let movedFiles = [];
    oldFiles.forEach((filename) => {
      const oldPath = path.join(uploadsDir, filename);
      const newPath = path.join(servicesDir, filename);

      if (!fs.existsSync(newPath)) {
        fs.copyFileSync(oldPath, newPath);
        movedFiles.push(filename);
      }
    });

    res.json({
      success: true,
      message: `Migration completed. ${movedFiles.length} files moved.`,
      movedFiles,
      oldFiles,
      servicesDir,
    });
  } catch (error) {
    console.error("Migration error:", error);
    res.status(500).json({
      success: false,
      message: "Error during migration",
      error: error.message,
    });
  }
});

module.exports = router;
