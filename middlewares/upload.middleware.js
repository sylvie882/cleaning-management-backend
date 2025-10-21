// middlewares/upload.middleware.js
const multer = require('multer');
const { storage } = require('../config/cloudinary.config');

// File filter function
const fileFilter = (req, file, cb) => {
  console.log('🔍 File filter checking:', {
    originalname: file.originalname,
    mimetype: file.mimetype,
    size: file.size
  });

  // Check if file is an image
  if (file.mimetype.startsWith('image/')) {
    console.log('✅ File accepted:', file.originalname);
    cb(null, true);
  } else {
    console.log('❌ File rejected (not an image):', file.originalname);
    cb(new Error('Only image files are allowed!'), false);
  }
};

// Create multer instance with Cloudinary storage
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
});

// Single file upload middleware
const uploadSingleImage = upload.single('image');

// Multiple files upload middleware
const uploadMultipleImages = upload.array('images', 10); // Max 10 files

// Error handling middleware
const handleUploadError = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    console.error('Multer Error:', error.code, error.message);
    
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File too large. Maximum size is 5MB.',
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        message: 'Too many files. Maximum is 10 files.',
      });
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        success: false,
        message: 'Unexpected field name for file upload. Use "image" for single or "images" for multiple.',
      });
    }
  } else if (error) {
    console.error('Upload Error:', error.message);
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
  next();
};

module.exports = {
  uploadSingleImage,
  uploadMultipleImages,
  handleUploadError,
};