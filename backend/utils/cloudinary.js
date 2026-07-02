/**
 * Cloudinary helper for e-book uploads.
 * E-books are uploaded as public raw files and can be accessed directly via URL.
 */
const cloudinary = require('cloudinary').v2;

const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
const API_KEY    = process.env.CLOUDINARY_API_KEY;
const API_SECRET = process.env.CLOUDINARY_API_SECRET;

if (CLOUD_NAME && API_KEY && API_SECRET) {
  cloudinary.config({
    cloud_name: CLOUD_NAME,
    api_key:    API_KEY,
    api_secret: API_SECRET
  });
}

const isConfigured = () => !!(CLOUD_NAME && API_KEY && API_SECRET);

/**
 * Upload a PDF buffer to Cloudinary as a PUBLIC raw file.
 * Anyone with the URL can open the PDF directly in the browser.
 */
async function uploadEbook(buffer, folder = 'ebooks', filename) {
  if (!isConfigured()) {
    throw new Error('Cloudinary is not configured.');
  }

  const base64  = buffer.toString('base64');
  const dataUri = `data:application/pdf;base64,${base64}`;

  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload(
      dataUri,
      {
        upload_preset: 'nowfdhwb', // ✅ Forces your unsigned public preset
        resource_type: 'raw',      // ✅ Required for PDFs
        type: 'upload',            // ✅ Public delivery type
        access_mode: 'public',     // ✅ Publicly accessible
        folder,
        public_id: filename
          ? `${folder}/${String(filename)
              .replace(/\.[^.]+$/, '')
              .replace(/[^a-zA-Z0-9_-]/g, '_')}`
          : undefined
      },
      (err, result) => {
        if (err) return reject(err);
        if (!result || !result.public_id)
          return reject(new Error('Cloudinary upload failed'));

        resolve({
          url:      result.secure_url, // ✅ Direct public URL — opens in browser
          publicId: result.public_id
        });
      }
    );
  });
}

/**
 * Return the direct public URL for an e-book (no signing needed).
 */
function getEbookUrl(publicId) {
  if (!isConfigured() || !publicId) return null;
  return cloudinary.url(publicId, {
    resource_type: 'raw',
    type: 'upload', // ✅ Public, not private
    secure: true
  });
}

module.exports = {
  isConfigured,
  uploadEbook,
  getSignedEbookUrl: getEbookUrl // ✅ Same export name so nothing else breaks
};