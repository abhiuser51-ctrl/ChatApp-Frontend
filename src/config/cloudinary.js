/**
 * Cloudinary configuration for the frontend client.
 * Provides URL transformation utilities for optimized image delivery.
 */

const cloudName = import.meta.env.VITE_CLOUDINARY_NAME || '';
const uploadPrefix = import.meta.env.VITE_CLOUDINARY_UPLOAD_PREFIX || 'https://api.cloudinary.com/v1_1';

/**
 * Check if a URL is a Cloudinary URL
 * @param {string} url - URL to check
 * @returns {boolean}
 */
export function isCloudinaryUrl(url) {
  if (!url) return false;
  return url.includes('cloudinary.com') || url.includes('/upload/');
}

/**
 * Extract public ID from Cloudinary URL
 * @param {string} url - Cloudinary URL
 * @returns {string|null}
 */
export function getPublicIdFromUrl(url) {
  if (!url || !isCloudinaryUrl(url)) return null;
  
  try {
    // Handle URLs like: https://res.cloudinary.com/cloud_name/image/upload/v1234567890/folder/filename.jpg
    const regex = /\/upload\/(?:v\d+\/)?([^\.]+)/;
    const match = url.match(regex);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * Generate a transformed Cloudinary URL with optimizations
 * @param {string} url - Original Cloudinary URL
 * @param {Object} options - Transformation options
 * @param {number} options.width - Target width
 * @param {number} options.height - Target height
 * @param {string} options.crop - Crop mode: 'fill', 'fit', 'scale', 'thumb', 'crop'
 * @param {number} options.quality - Quality (1-100 or 'auto')
 * @param {string} options.format - Output format: 'auto', 'webp', 'avif', 'jpg', 'png'
 * @param {string} options.gravity - Gravity: 'face', 'auto', 'center'
 * @returns {string} - Transformed URL
 */
export function getTransformedUrl(url, options = {}) {
  if (!url || !isCloudinaryUrl(url)) return url;
  
  const {
    width,
    height,
    crop = 'fill',
    quality = 'auto',
    format = 'auto',
    gravity = 'auto',
  } = options;

  // Build transformation string
  const transformations = [];
  
  if (width) transformations.push(`w_${width}`);
  if (height) transformations.push(`h_${height}`);
  if (crop) transformations.push(`c_${crop}`);
  if (quality) transformations.push(`q_${quality}`);
  if (format) transformations.push(`f_${format}`);
  if (gravity && (crop === 'fill' || crop === 'thumb')) transformations.push(`g_${gravity}`);

  // If no transformations, return original
  if (transformations.length === 0) return url;

  const transformString = transformations.join(',');
  
  // Insert transformation into URL
  // Original: .../image/upload/v1234567890/folder/filename.jpg
  // Transformed: .../image/upload/w_300,h_300,c_fill,q_auto,f_auto/v1234567890/folder/filename.jpg
  return url.replace('/upload/', `/upload/${transformString}/`);
}

/**
 * Get thumbnail URL for message attachments
 * @param {string} url - Original Cloudinary URL
 * @returns {string} - Optimized thumbnail URL
 */
export function getThumbnailUrl(url) {
  return getTransformedUrl(url, {
    width: 320,
    height: 240,
    crop: 'fill',
    quality: 'auto',
    format: 'auto',
    gravity: 'auto',
  });
}

/**
 * Get preview URL for image previews (larger than thumbnail)
 * @param {string} url - Original Cloudinary URL
 * @returns {string} - Preview URL
 */
export function getPreviewUrl(url) {
  return getTransformedUrl(url, {
    width: 640,
    height: 480,
    crop: 'fit',
    quality: 'auto',
    format: 'auto',
  });
}

/**
 * Get full-size optimized URL for modal viewing
 * @param {string} url - Original Cloudinary URL
 * @returns {string} - Full-size optimized URL
 */
export function getFullSizeUrl(url) {
  return getTransformedUrl(url, {
    quality: 'auto',
    format: 'auto',
  });
}

/**
 * Get avatar URL with face detection and sizing
 * @param {string} url - Original Cloudinary URL (or user avatar URL)
 * @param {number} size - Target size (width and height)
 * @returns {string} - Avatar URL
 */
export function getAvatarUrl(url, size = 100) {
  if (!url || !isCloudinaryUrl(url)) return url;
  
  return getTransformedUrl(url, {
    width: size,
    height: size,
    crop: 'thumb',
    quality: 'auto',
    format: 'auto',
    gravity: 'face',
  });
}

/**
 * Get video thumbnail URL
 * @param {string} url - Cloudinary video URL
 * @param {number} time - Start time in seconds
 * @returns {string} - Video thumbnail URL
 */
export function getVideoThumbnailUrl(url, time = 0) {
  if (!url || !isCloudinaryUrl(url)) return url;
  
  // Replace video/upload with image/upload and add time parameter
  return url.replace('/video/upload/', `/video/upload/so_${time},w_320,h_240,c_fill,q_auto,f_jpg/`);
}

export default {
  cloudName,
  uploadPrefix,
  isCloudinaryUrl,
  getPublicIdFromUrl,
  getTransformedUrl,
  getThumbnailUrl,
  getPreviewUrl,
  getFullSizeUrl,
  getAvatarUrl,
  getVideoThumbnailUrl,
};
