const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { ensureUploadDirectory, createStoredName, isAllowedUpload } = require('../utils/file');

ensureUploadDirectory();

const storage = multer.diskStorage({
  destination(req, file, callback) {
    ensureUploadDirectory();
    callback(null, env.upload.dir);
  },
  filename(req, file, callback) {
    callback(null, createStoredName(file.originalname));
  },
});

function fileFilter(req, file, callback) {
  if (!isAllowedUpload(file.mimetype, file.originalname)) {
    return callback(
      ApiError.badRequest(
        'Unsupported evidence file. Upload a JPG, PNG, WebP, PDF, DOC or DOCX file whose extension matches its media type.',
        null,
        'UNSUPPORTED_FILE_TYPE'
      )
    );
  }
  return callback(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.upload.maxSizeBytes,
    files: 1,
  },
});

module.exports = {
  uploadRequestAttachment: upload.single('attachment'),
  uploadEvidenceFile: upload.single('file'),
};
