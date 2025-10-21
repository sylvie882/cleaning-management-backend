// routes/upload.routes.js
const express = require('express');
const router = express.Router();
const {
  uploadSingleImage,
  uploadMultipleImages,
  handleUploadError,
} = require('../middlewares/upload.middleware');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { cloudinary } = require('../config/cloudinary.config.js');

// Debug endpoint to test Cloudinary connection
router.get('/test-connection', authenticate, authorize('admin'), async (req, res) => {
  try {
    const result = await cloudinary.api.ping();
    const account = await cloudinary.api.account();
    
    res.json({
      success: true,
      message: 'Cloudinary connection test',
      ping: result,
      account: {
        cloud_name: account.cloud_name,
        plan: account.plan,
        credits: account.credits
      }
    });
  } catch (error) {
    console.error('Cloudinary test error:', error);
    res.status(500).json({
      success: false,
      message: 'Cloudinary test failed',
      error: error.message
    });
  }
});

// Upload single image to Cloudinary
router.post(
  '/single',
  authenticate,
  authorize('admin'),
  uploadSingleImage,
  handleUploadError,
  async (req, res) => {
    try {
      console.log('📤 Upload request received');
      console.log('User:', req.user?.email);
      console.log('File details:', {
        originalname: req.file?.originalname,
        mimetype: req.file?.mimetype,
        size: req.file?.size,
        path: req.file?.path
      });

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded',
        });
      }

      // Cloudinary provides the URL and public_id in the file object
      const fileData = {
        filename: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
        url: req.file.path,
        secure_url: req.file.path, // Cloudinary always uses HTTPS
        public_id: req.file.filename,
        format: req.file.mimetype.split('/')[1],
        resource_type: req.file.resource_type || 'image'
      };

      console.log('✅ File uploaded successfully:', fileData);

      res.status(200).json({
        success: true,
        message: 'Image uploaded successfully to Cloudinary',
        data: fileData
      });

    } catch (error) {
      console.error('❌ Upload error:', error);
      res.status(500).json({
        success: false,
        message: 'Error uploading file to Cloudinary',
        error: error.message
      });
    }
  }
);

// Upload multiple images to Cloudinary
router.post(
  '/multiple',
  authenticate,
  authorize('admin'),
  uploadMultipleImages,
  handleUploadError,
  async (req, res) => {
    try {
      console.log('📤 Multiple upload request:', req.files?.length, 'files');

      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No files uploaded',
        });
      }

      const uploadedFiles = req.files.map((file) => ({
        filename: file.filename,
        originalName: file.originalname,
        size: file.size,
        url: file.path,
        secure_url: file.path,
        public_id: file.filename,
        format: file.mimetype.split('/')[1],
        resource_type: file.resource_type || 'image'
      }));

      console.log('✅ Files uploaded successfully:', uploadedFiles.length);

      res.status(200).json({
        success: true,
        message: `${uploadedFiles.length} image(s) uploaded successfully to Cloudinary`,
        data: uploadedFiles,
      });
    } catch (error) {
      console.error('❌ Multiple upload error:', error);
      res.status(500).json({
        success: false,
        message: 'Error uploading files to Cloudinary',
        error: error.message
      });
    }
  }
);

// List all images in Cloudinary (for debugging)
router.get('/list-images', authenticate, authorize('admin'), async (req, res) => {
  try {
    const result = await cloudinary.api.resources({
      type: 'upload',
      prefix: 'cleaning-services',
      max_results: 50
    });

    res.json({
      success: true,
      message: `Found ${result.resources.length} images in Cloudinary`,
      data: {
        total_count: result.total_count,
        resources: result.resources.map(r => ({
          public_id: r.public_id,
          secure_url: r.secure_url,
          format: r.format,
          bytes: r.bytes,
          created_at: r.created_at,
          width: r.width,
          height: r.height
        }))
      }
    });
  } catch (error) {
    console.error('List images error:', error);
    res.status(500).json({
      success: false,
      message: 'Error listing images from Cloudinary',
      error: error.message
    });
  }
});

// Delete image from Cloudinary
router.delete('/:publicId', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { publicId } = req.params;
    
    console.log('🗑️ Deleting image:', publicId);

    // The public_id should already include the folder path
    const result = await cloudinary.uploader.destroy(publicId);

    console.log('Delete result:', result);

    if (result.result === 'ok') {
      res.status(200).json({
        success: true,
        message: 'File deleted successfully from Cloudinary',
        data: result
      });
    } else {
      res.status(404).json({
        success: false,
        message: 'File not found in Cloudinary',
        data: result
      });
    }
  } catch (error) {
    console.error('Delete file error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting file from Cloudinary',
      error: error.message
    });
  }
});

module.exports = router;