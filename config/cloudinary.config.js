// config/cloudinary.config.js
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

// Configure Cloudinary with better error handling
const cloudinaryConfig = {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'dnqsiqqu9',
  api_key: process.env.CLOUDINARY_API_KEY || '671314852468814',
  api_secret: process.env.CLOUDINARY_API_SECRET || 'q9aexJMZf9PCnq0ziEBMQMnMuYk',
  secure: true
};

console.log('🔧 Cloudinary Config:', {
  cloud_name: cloudinaryConfig.cloud_name,
  api_key: cloudinaryConfig.api_key ? 'Set' : 'Not set',
  api_secret: cloudinaryConfig.api_secret ? 'Set' : 'Not set'
});

cloudinary.config(cloudinaryConfig);

// Test connection on startup
cloudinary.api.ping()
  .then(() => console.log('✅ Cloudinary connected successfully'))
  .catch(err => console.error('❌ Cloudinary connection failed:', err.message));

// Create storage engine for Multer
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'cleaning-services',
    allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
    public_id: (req, file) => {
      const timestamp = Date.now();
      const randomString = Math.random().toString(36).substring(2, 8);
      const originalName = file.originalname.replace(/\.[^/.]+$/, ""); // Remove extension
      return `service-${timestamp}-${randomString}-${originalName}`;
    },
    transformation: [
      { width: 1200, height: 800, crop: 'limit' },
      { quality: 'auto:good' },
      { format: 'auto' }
    ]
  },
});

module.exports = {
  cloudinary,
  storage
};