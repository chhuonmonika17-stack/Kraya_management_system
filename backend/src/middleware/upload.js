const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');
const ApiError = require('../utils/ApiError');

const PHOTO_DIR = path.resolve(__dirname, '../../uploads/photos');
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const PHOTO_FILENAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

// We check the file's real first bytes ("magic numbers"), not just the name or the
// browser-supplied MIME type, which an attacker can fake.
const IMAGE_TYPES = [
  { mime: 'image/jpeg', ext: '.jpg', matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: 'image/png',
    ext: '.png',
    matches: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    mime: 'image/webp',
    ext: '.webp',
    matches: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
  },
];

/** Multer middleware: one field named "photo", kept in memory, max 2 MB. */
const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (IMAGE_TYPES.some((t) => t.mime === file.mimetype)) return cb(null, true);
    return cb(new ApiError(400, 'Only JPEG, PNG or WEBP images are allowed'));
  },
}).single('photo');

/** Verifies the content and writes it with a random name. Returns the new filename. */
async function savePhoto(file) {
  if (!file) throw new ApiError(400, 'No photo uploaded (form field must be named "photo")');

  const type = IMAGE_TYPES.find((t) => t.mime === file.mimetype && t.matches(file.buffer));
  if (!type) throw new ApiError(400, 'The file content is not a valid JPEG, PNG or WEBP image');

  const filename = `${crypto.randomUUID()}${type.ext}`;
  await fs.writeFile(path.join(PHOTO_DIR, filename), file.buffer, { flag: 'wx' });
  return filename;
}

async function deletePhoto(filename) {
  if (!filename || !PHOTO_FILENAME.test(filename)) return;
  await fs.unlink(path.join(PHOTO_DIR, filename)).catch(() => {});
}

module.exports = { uploadPhoto, savePhoto, deletePhoto, PHOTO_DIR, PHOTO_FILENAME };
