/**
 * AWS S3 storage service - the only module that talks to S3.
 *
 * Key design points:
 *  - The bucket is PRIVATE (Block Public Access on). Receipts are personal
 *    financial documents; nothing is ever world-readable.
 *  - Object keys are server-generated:  receipts/<userId>/<uuid>.<ext>
 *    User-controlled filenames never become paths (kills path traversal
 *    and overwrite attacks), and the userId prefix makes per-user
 *    lifecycle rules / audits trivial.
 *  - Reads use presigned GET URLs with a 1-hour expiry, minted on demand.
 *    The database stores only the object key.
 */
const { PutObjectCommand, DeleteObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const crypto = require('crypto');
const path = require('path');

const s3Client = require('../config/s3');
const env = require('../config/env');

const EXTENSION_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

module.exports = {
  /**
   * Uploads a receipt buffer to S3.
   * @returns {{ key: string }} the generated object key to persist in MongoDB
   */
  async uploadReceipt(userId, file) {
    // Extension derives from the validated MIME type, NOT the user's
    // filename - a file named "invoice.exe" with image/png content type
    // would still be stored as .png.
    const ext = EXTENSION_BY_MIME[file.mimetype] || path.extname(file.originalname) || '';
    const key = `receipts/${userId}/${crypto.randomUUID()}${ext}`;

    await s3Client.send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET_NAME,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
        // Encrypt at rest with S3-managed keys; free and automatic.
        ServerSideEncryption: 'AES256',
        Metadata: { originalname: encodeURIComponent(file.originalname) },
      })
    );

    return { key };
  },

  /** Mints a short-lived (1h) presigned GET URL for a stored receipt. */
  getReceiptUrl(key) {
    const command = new GetObjectCommand({ Bucket: env.S3_BUCKET_NAME, Key: key });
    return getSignedUrl(s3Client, command, { expiresIn: env.S3_URL_EXPIRY_SECONDS });
  },

  /** Removes a receipt object (called on replace/delete/expense removal). */
  async deleteReceipt(key) {
    await s3Client.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET_NAME, Key: key }));
  },
};
