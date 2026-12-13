const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const env = require('../config/env');

const EXTENSION_BY_MIME = Object.freeze({
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
});

function isAllowedUpload(mimeType, originalName) {
  const extension = path.extname(String(originalName || '')).toLowerCase();
  const allowedExtensions = EXTENSION_BY_MIME[mimeType];
  return Boolean(
    allowedExtensions &&
      env.upload.allowedMimeTypes.includes(mimeType) &&
      allowedExtensions.includes(extension)
  );
}

function safeExtension(originalName) {
  const extension = path.extname(String(originalName || '')).toLowerCase();
  return /^[.][a-z0-9]{1,10}$/.test(extension) ? extension : '';
}

function createStoredName(originalName) {
  return `${Date.now()}-${crypto.randomUUID()}${safeExtension(originalName)}`;
}

function absoluteUploadPath(storedName) {
  const resolved = path.resolve(env.upload.dir, storedName);
  if (!resolved.startsWith(path.resolve(env.upload.dir) + path.sep)) {
    throw new Error('Invalid stored file path.');
  }
  return resolved;
}

/** Remove a file that is no longer referenced, ignoring filesystem errors. */
function removeFileQuietly(absolutePath) {
  if (!absolutePath) {
    return;
  }
  fs.promises.unlink(absolutePath).catch(() => {});
}

/** Remove an uploaded file by its stored name. */
function removeStoredFileQuietly(storedName) {
  try {
    removeFileQuietly(absoluteUploadPath(storedName));
  } catch {
    // Ignore invalid/removed paths.
  }
}

function ensureUploadDirectory() {
  fs.mkdirSync(env.upload.dir, { recursive: true });
}

module.exports = {
  EXTENSION_BY_MIME,
  isAllowedUpload,
  createStoredName,
  absoluteUploadPath,
  removeFileQuietly,
  removeStoredFileQuietly,
  ensureUploadDirectory,
};
