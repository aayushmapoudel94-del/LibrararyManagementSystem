const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload directory exists
const ebookDir = path.join(__dirname, '..', 'uploads', 'ebooks');
const imageDir = path.join(__dirname, '..', 'uploads', 'profiles');
const authorDocDir = path.join(__dirname, '..', 'uploads', 'authorDocs');

if (!fs.existsSync(ebookDir)) {
  fs.mkdirSync(ebookDir, { recursive: true });
}
if (!fs.existsSync(imageDir)) {
  fs.mkdirSync(imageDir, { recursive: true });
}
if (!fs.existsSync(authorDocDir)) {
  fs.mkdirSync(authorDocDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, ebookDir),
  filename: (req, file, cb) => {
    const safeName = `${Date.now()}-${(file.originalname || 'ebook').replace(/[^a-zA-Z0-9.-]/g, '_')}`;
    cb(null, safeName);
  }
});

const fileFilter = (req, file, cb) => {
  // Browser MIME types can vary (sometimes it's application/octet-stream),
  // so we validate using both mimetype and file extension.
  const mimetypeAllowed = ['application/pdf', 'application/x-pdf'];
  const originalName = (file.originalname || '').toLowerCase();
  const isPdfByName = originalName.endsWith('.pdf');
  const isPdfByMime = mimetypeAllowed.includes(file.mimetype);

  if (isPdfByMime || isPdfByName) return cb(null, true);

  cb(new Error('Only PDF files are allowed for e-books.'), false);
};

const uploadEbook = multer({
  storage,
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB
});

const imageStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, imageDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '';
    const safeName = `${req.user?._id || 'user'}_${Date.now()}${ext}`;
    cb(null, safeName);
  }
});

const imageFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed.'), false);
  }
};

const uploadAuthorDocument = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, authorDocDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname) || '';
      const safeName = `${req.user?._id || 'author'}_${Date.now()}${ext}`;
      cb(null, safeName);
    }
  }),
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
    const originalName = (file.originalname || '').toLowerCase();
    const isAllowed = allowedTypes.includes(file.mimetype) || originalName.endsWith('.pdf') || originalName.endsWith('.png') || originalName.endsWith('.jpg') || originalName.endsWith('.jpeg');
    if (isAllowed) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, PNG, or JPEG files are allowed for author verification documents.'), false);
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

const uploadImage = multer({
  storage: imageStorage,
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

module.exports = { uploadEbook, uploadImage, uploadAuthorDocument };
