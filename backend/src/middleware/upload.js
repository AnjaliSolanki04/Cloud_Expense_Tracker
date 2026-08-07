/**
 * Multer configuration for receipt uploads.
 *
 * memoryStorage is used deliberately: the file lives in RAM only for the
 * few hundred milliseconds between request parsing and the S3 PutObject
 * call. Nothing is ever written to the server's disk, which matters on
 * ephemeral hosts like Render and removes a whole class of path-traversal
 * and cleanup problems.
 *
 * Defence layers (file-upload attack surface):
 *   1. fileFilter rejects any MIME type outside the allow-list.
 *   2. limits.fileSize rejects files > 5 MB before buffering completes.
 *   3. The S3 key is server-generated (UUID) - the user-supplied filename
 *      is stored only as display metadata, never used as a path.
 */
const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { ALLOWED_RECEIPT_MIME_TYPES } = require('../constants');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_RECEIPT_SIZE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_RECEIPT_MIME_TYPES.includes(file.mimetype)) {
      return cb(
        ApiError.badRequest('Only JPEG, PNG, WebP images or PDF files are allowed as receipts')
      );
    }
    cb(null, true);
  },
});

// Bank-statement upload: CSV, Excel (.xls/.xlsx), or PDF. Browsers/banks
// label these inconsistently, so both MIME type and extension are checked.
const STATEMENT_MIMES = [
  'text/csv',
  'application/csv',
  'text/plain',
  'application/vnd.ms-excel', // .xls (and some banks' CSVs)
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/pdf',
];

const statementUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 }, // PDFs can run a few MB
  fileFilter: (req, file, cb) => {
    const okName = /\.(csv|xls|xlsx|pdf)$/i.test(file.originalname || '');
    if (!STATEMENT_MIMES.includes(file.mimetype) && !okName) {
      return cb(ApiError.badRequest('Please upload your statement as a .csv, .xls, .xlsx, or .pdf file'));
    }
    cb(null, true);
  },
});

// Receipt scanning (OCR): same file types as a stored receipt, but the
// upload is transient - the image is read, parsed, and discarded.
const scanUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_RECEIPT_SIZE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    const ok = [...ALLOWED_RECEIPT_MIME_TYPES, 'application/pdf'].includes(file.mimetype);
    if (!ok) return cb(ApiError.badRequest('Upload a photo (JPEG/PNG/WebP) or PDF of the bill'));
    cb(null, true);
  },
});

module.exports = {
  uploadReceipt: upload.single('receipt'),
  uploadStatement: statementUpload.single('statement'),
  uploadScan: scanUpload.single('receipt'),
};
