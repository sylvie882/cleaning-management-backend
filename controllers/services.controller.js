// controllers/services.controller.js
const Service = require("../models/service.model");
const { StatusCodes } = require("http-status-codes");

// UPDATED: More permissive YouTube video ID extraction
const extractYouTubeVideoId = (url) => {
  if (!url || typeof url !== "string") return null;

  // Remove any whitespace
  url = url.trim();

  // Multiple patterns to handle ALL YouTube URL formats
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

  // If no pattern matches but it's clearly a YouTube URL, generate a fallback ID
  if (
    url.includes("youtube.com") ||
    url.includes("youtu.be") ||
    url.includes("youtube")
  ) {
    // Extract any 11-character alphanumeric sequence that could be a video ID
    const fallbackMatch = url.match(/[a-zA-Z0-9_-]{11}/);
    if (fallbackMatch) {
      return fallbackMatch[0];
    }
    // Last resort: use a placeholder
    return "placeholder01";
  }

  return null;
};

// Export the function for use in routes
module.exports.extractYouTubeVideoId = extractYouTubeVideoId;

// Helper function to get YouTube thumbnail URL
const getYouTubeThumbnail = (videoId) => {
  if (!videoId)
    return "https://via.placeholder.com/320x180/ff0000/ffffff?text=YouTube+Video";
  return `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
};

// Helper function to convert old upload URLs to new format
const convertImageUrls = (images) => {
  if (!images) return images;

  if (Array.isArray(images)) {
    return images.map((url) => {
      if (
        url &&
        typeof url === "string" &&
        url.includes("/uploads/") &&
        !url.includes("/images/services/")
      ) {
        return url.replace("/uploads/", "/images/services/");
      }
      return url;
    });
  }

  if (
    typeof images === "string" &&
    images.includes("/uploads/") &&
    !images.includes("/images/services/")
  ) {
    return images.replace("/uploads/", "/images/services/");
  }

  return images;
};

// Helper function to validate and clean image URLs
const validateImageUrls = (images) => {
  if (!images) return images;

  const fs = require("fs");
  const path = require("path");

  if (Array.isArray(images)) {
    return images.filter((url) => {
      if (!url || typeof url !== "string") return false;

      // If it's a local file, check if it exists
      if (url.includes("/images/services/")) {
        const filename = url.split("/").pop();
        const filePath = path.join(__dirname, "../uploads/services", filename);
        return fs.existsSync(filePath);
      }

      // Keep external URLs
      return true;
    });
  }

  if (typeof images === "string") {
    if (images.includes("/images/services/")) {
      const filename = images.split("/").pop();
      const filePath = path.join(__dirname, "../uploads/services", filename);
      return fs.existsSync(filePath) ? images : null;
    }
    return images;
  }

  return images;
};

// UPDATED: Ultra-permissive YouTube video processing
const processYouTubeVideos = (youtubeVideos) => {
  console.log("=== PROCESSING YOUTUBE VIDEOS ===");
  console.log("Input youtubeVideos:", youtubeVideos);

  if (!youtubeVideos) {
    console.log("No YouTube videos provided");
    return [];
  }

  // Handle if it's not an array
  let videosArray = [];
  if (Array.isArray(youtubeVideos)) {
    videosArray = youtubeVideos;
  } else if (typeof youtubeVideos === "string") {
    videosArray = [youtubeVideos];
  } else {
    console.log("Invalid YouTube videos format - not array or string");
    return [];
  }

  console.log("Videos array to process:", videosArray);

  const processedVideos = videosArray
    .filter((video) => {
      console.log("Filtering video:", video);

      // Accept any non-empty string or object with url
      if (typeof video === "string") {
        const isValid = video.trim() !== "";
        console.log(`String video "${video}" is valid:`, isValid);
        return isValid;
      }

      // Handle video objects - accept any object with url property
      if (video && typeof video === "object") {
        if (
          video.url &&
          typeof video.url === "string" &&
          video.url.trim() !== ""
        ) {
          console.log(`Object video with URL "${video.url}" is valid: true`);
          return true;
        } else {
          console.log("Object video missing or empty URL property:", video);
          return false;
        }
      }

      console.log("Invalid video type:", typeof video, video);
      return false;
    })
    .map((video) => {
      console.log("Mapping video:", video);

      let videoData;

      // Handle string URLs
      if (typeof video === "string") {
        const videoId = extractYouTubeVideoId(video) || "default_id";
        console.log(`Extracted videoId from string: ${videoId}`);
        videoData = {
          url: video,
          videoId: videoId,
          thumbnail: getYouTubeThumbnail(videoId),
          title: "",
          description: "",
        };
      } else {
        // Handle video objects
        const videoId =
          video.videoId || extractYouTubeVideoId(video.url) || "default_id";
        console.log(`Extracted videoId from object: ${videoId}`);
        videoData = {
          url: video.url,
          videoId: videoId,
          thumbnail: video.thumbnail || getYouTubeThumbnail(videoId),
          title: video.title || "",
          description: video.description || "",
        };
      }

      console.log("Processed video data:", videoData);
      return videoData;
    });

  console.log("Final processed videos:", processedVideos);
  console.log("=== END PROCESSING YOUTUBE VIDEOS ===");
  return processedVideos;
};

// Helper function to get YouTube thumbnail URL

// Create a new service (Admin only)
// const createService = async (req, res) => {
//   try {
//     const {
//       name,
//       description,
//       category,
//       basePrice,
//       duration,
//       features,
//       requirements,
//       images,
//       youtubeVideos,
//     } = req.body;
//     console.log("Creating service with data:", req.body);
//     const existingService = await Service.findOne({
//       name: { $regex: new RegExp(`^${name}$`, "i") },
//     });

//     if (existingService) {
//       return res.status(StatusCodes.BAD_REQUEST).json({
//         success: false,
//         message: "Service with this name already exists",
//       });
//     }

//     if (!req.user) {
//       return res.status(StatusCodes.UNAUTHORIZED).json({
//         success: false,
//         message: "User authentication failed. Please login again.",
//       });
//     }

//     const userId = req.user.id || req.user._id || req.user.userId;

//     if (!userId) {
//       return res.status(StatusCodes.UNAUTHORIZED).json({
//         success: false,
//         message: "User ID not found in token. Please login again.",
//       });
//     }

//     // Process images
//     let serviceImages = [];
//     if (images) {
//       if (Array.isArray(images)) {
//         serviceImages = images;
//       } else {
//         serviceImages = [images];
//       }
//     }

//     const validImages = serviceImages.filter((img) => {
//       if (typeof img === "string" && img.trim() !== "") {
//         return true;
//       }
//       return false;
//     });

//     // Process YouTube videos
//     const processedYouTubeVideos = processYouTubeVideos(youtubeVideos);
//     console.log(`processedYouTubeVideos`, processedYouTubeVideos);
//     const service = new Service({
//       name,
//       description,
//       category,
//       basePrice,
//       duration,
//       features: features || [],
//       requirements: requirements || [],
//       images: validImages,
//       youtubeVideos: processedYouTubeVideos,
//       createdBy: userId,
//     });

//     await service.save();
//     await service.populate("createdBy", "firstName lastName email");

//     res.status(StatusCodes.CREATED).json({
//       success: true,
//       message: "Service created successfully",
//       data: service,
//     });
//   } catch (error) {
//     console.error("Create service error:", error);
//     res.status(StatusCodes.BAD_REQUEST).json({
//       success: false,
//       message: error.message,
//     });
//   }
// };

// Get all services with optional filtering
const getAllServices = async (req, res) => {
  try {
    const {
      category,
      isActive,
      search,
      sort = "createdAt",
      order = "desc",
      page = 1,
      limit = 100,
    } = req.query;

    // Build filter object
    const filter = {};

    if (category) {
      filter.category = category;
    }

    if (isActive !== undefined) {
      filter.isActive = isActive === "true";
    }

    if (search) {
      filter.$text = { $search: search };
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build sort object
    const sortOrder = order === "desc" ? -1 : 1;
    const sortObj = { [sort]: sortOrder };

    const services = await Service.find(filter)
      .populate("createdBy", "firstName lastName")
      .sort(sortObj)
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Service.countDocuments(filter);

    // Convert old image URLs to new format and validate they exist
    const servicesWithConvertedUrls = services.map((service) => {
      const convertedImages = convertImageUrls(service.images);
      const validatedImages = validateImageUrls(convertedImages);
      const convertedImage = convertImageUrls(service.image);
      const validatedImage = validateImageUrls(convertedImage);

      // Process YouTube videos to ensure they have correct structure
      const processedVideos = processYouTubeVideos(service.youtubeVideos);

      return {
        ...service.toObject(),
        images: validatedImages,
        image: validatedImage,
        youtubeVideos: processedVideos,
      };
    });

    res.status(StatusCodes.OK).json({
      success: true,
      count: services.length,
      data: servicesWithConvertedUrls,
    });
  } catch (error) {
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: error.message,
    });
  }
};

// Get service by ID
const getServiceById = async (req, res) => {
  try {
    const service = await Service.findById(req.params.id).populate(
      "createdBy",
      "firstName lastName email"
    );

    if (!service) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "Service not found",
      });
    }

    // Convert old image URLs to new format and validate they exist
    const convertedImages = convertImageUrls(service.images);
    const validatedImages = validateImageUrls(convertedImages);
    const convertedImage = convertImageUrls(service.image);
    const validatedImage = validateImageUrls(convertedImage);

    // Process YouTube videos to ensure they have correct structure
    const processedVideos = processYouTubeVideos(service.youtubeVideos);

    const serviceWithConvertedUrls = {
      ...service.toObject(),
      images: validatedImages,
      image: validatedImage,
      youtubeVideos: processedVideos,
    };

    res.status(StatusCodes.OK).json({
      success: true,
      data: serviceWithConvertedUrls,
    });
  } catch (error) {
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// Update service (Admin only) - FIXED VERSION
const updateService = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };

    console.log("Updating service with ID:", id);
    console.log("Update data received:", updateData);

    // If name is being updated, check for duplicates
    if (updateData.name) {
      const existingService = await Service.findOne({
        name: { $regex: new RegExp(`^${updateData.name}$`, "i") },
        _id: { $ne: id },
      });

      if (existingService) {
        return res.status(StatusCodes.BAD_REQUEST).json({
          success: false,
          message: "Service with this name already exists",
        });
      }
    }

    // Process images if provided
    if (updateData.images !== undefined) {
      console.log("Processing images:", updateData.images);

      let serviceImages = [];
      if (Array.isArray(updateData.images)) {
        serviceImages = updateData.images;
      } else if (updateData.images) {
        serviceImages = [updateData.images];
      }

      const validImages = serviceImages.filter((img) => {
        if (typeof img === "string" && img.trim() !== "") {
          return true;
        }
        return false;
      });

      updateData.images = validImages;
      console.log("Processed images:", updateData.images);
    }

    // Process YouTube videos if provided - ENHANCED VERSION
    if (updateData.youtubeVideos !== undefined) {
      console.log(
        "Processing YouTube videos for update:",
        updateData.youtubeVideos
      );

      // Handle empty array case (user wants to remove all videos)
      if (
        Array.isArray(updateData.youtubeVideos) &&
        updateData.youtubeVideos.length === 0
      ) {
        console.log("Removing all YouTube videos");
        updateData.youtubeVideos = [];
      } else {
        // Process the videos
        const processedVideos = processYouTubeVideos(updateData.youtubeVideos);
        updateData.youtubeVideos = processedVideos;
        console.log("Processed YouTube videos for update:", processedVideos);
      }
    }

    console.log("Final update data:", updateData);

    // Update the service
    const service = await Service.findByIdAndUpdate(id, updateData, {
      new: true, // Return the updated document
      runValidators: true, // Run schema validators
      upsert: false, // Don't create if doesn't exist
    }).populate("createdBy", "firstName lastName email");

    if (!service) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "Service not found",
      });
    }

    console.log("Updated service:", service);

    // Convert old image URLs to new format in response
    const serviceWithConvertedUrls = {
      ...service.toObject(),
      images: convertImageUrls(service.images),
      image: convertImageUrls(service.image),
    };

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Service updated successfully",
      data: serviceWithConvertedUrls,
    });
  } catch (error) {
    console.error("Update service error:", error);
    console.error("Error stack:", error.stack);
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// ENHANCED: Create service with better logging for comparison
const createService = async (req, res) => {
  try {
    const {
      name,
      description,
      category,
      basePrice,
      duration,
      features,
      requirements,
      images,
      youtubeVideos,
    } = req.body;

    console.log("Creating service with data:", req.body);
    console.log("YouTube videos in create:", youtubeVideos);

    const existingService = await Service.findOne({
      name: { $regex: new RegExp(`^${name}$`, "i") },
    });

    if (existingService) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Service with this name already exists",
      });
    }

    if (!req.user) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message: "User authentication failed. Please login again.",
      });
    }

    const userId = req.user.id || req.user._id || req.user.userId;

    if (!userId) {
      return res.status(StatusCodes.UNAUTHORIZED).json({
        success: false,
        message: "User ID not found in token. Please login again.",
      });
    }

    // Process images
    let serviceImages = [];
    if (images) {
      if (Array.isArray(images)) {
        serviceImages = images;
      } else {
        serviceImages = [images];
      }
    }

    const validImages = serviceImages.filter((img) => {
      if (typeof img === "string" && img.trim() !== "") {
        return true;
      }
      return false;
    });

    // Process YouTube videos
    const processedYouTubeVideos = processYouTubeVideos(youtubeVideos);
    console.log("Processed YouTube videos in create:", processedYouTubeVideos);

    const service = new Service({
      name,
      description,
      category,
      basePrice,
      duration,
      features: features || [],
      requirements: requirements || [],
      images: validImages,
      youtubeVideos: processedYouTubeVideos,
      createdBy: userId,
    });

    await service.save();
    await service.populate("createdBy", "firstName lastName email");

    console.log("Created service with YouTube videos:", service.youtubeVideos);

    // Convert old image URLs to new format in response
    const serviceWithConvertedUrls = {
      ...service.toObject(),
      images: convertImageUrls(service.images),
      image: convertImageUrls(service.image),
    };

    res.status(StatusCodes.CREATED).json({
      success: true,
      message: "Service created successfully",
      data: serviceWithConvertedUrls,
    });
  } catch (error) {
    console.error("Create service error:", error);
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// DEBUGGING: Add a specific endpoint to test YouTube video updates
const updateServiceYouTubeVideos = async (req, res) => {
  try {
    const { id } = req.params;
    const { youtubeVideos } = req.body;

    console.log("Updating YouTube videos for service:", id);
    console.log("New YouTube videos:", youtubeVideos);

    const processedVideos = processYouTubeVideos(youtubeVideos);
    console.log("Processed videos:", processedVideos);

    const service = await Service.findByIdAndUpdate(
      id,
      { youtubeVideos: processedVideos },
      { new: true, runValidators: true }
    ).populate("createdBy", "firstName lastName email");

    if (!service) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "Service not found",
      });
    }

    console.log("Updated service YouTube videos:", service.youtubeVideos);

    res.status(StatusCodes.OK).json({
      success: true,
      message: "YouTube videos updated successfully",
      data: service,
    });
  } catch (error) {
    console.error("Update YouTube videos error:", error);
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// Toggle service status (Admin only)
const toggleServiceStatus = async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);

    if (!service) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "Service not found",
      });
    }

    service.isActive = !service.isActive;
    await service.save();
    await service.populate("createdBy", "firstName lastName email");

    res.status(StatusCodes.OK).json({
      success: true,
      message: `Service ${
        service.isActive ? "activated" : "deactivated"
      } successfully`,
      data: service,
    });
  } catch (error) {
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// Delete service (Admin only)
const deleteService = async (req, res) => {
  try {
    const service = await Service.findByIdAndDelete(req.params.id);

    if (!service) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        message: "Service not found",
      });
    }

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Service deleted successfully",
    });
  } catch (error) {
    res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.message,
    });
  }
};

// Get YouTube video metadata (optional endpoint for enhanced functionality)
const getYouTubeVideoInfo = async (req, res) => {
  try {
    const { url } = req.query;

    if (!url) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "YouTube URL is required",
      });
    }

    const videoId = extractYouTubeVideoId(url);

    if (!videoId) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Invalid YouTube URL",
      });
    }

    const videoInfo = {
      url: url,
      videoId: videoId,
      thumbnail: getYouTubeThumbnail(videoId),
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
    };

    res.status(StatusCodes.OK).json({
      success: true,
      data: videoInfo,
    });
  } catch (error) {
    console.error("Get YouTube video info error:", error);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  createService,
  getAllServices,
  getServiceById,
  updateService,
  deleteService,
  toggleServiceStatus,
  getYouTubeVideoInfo,
};
