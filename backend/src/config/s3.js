/**
 * Single shared AWS S3 client (SDK v3).
 *
 * SDK v3 is modular: we import only the S3 client instead of the whole AWS
 * SDK, which keeps cold starts and bundle size small. Credentials come from
 * environment variables backed by a dedicated IAM user whose policy allows
 * only PutObject / GetObject / DeleteObject on this one bucket
 * (principle of least privilege - see docs/AWS_SETUP.md).
 */
const { S3Client } = require('@aws-sdk/client-s3');
const env = require('./env');

const s3Client = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
});

module.exports = s3Client;
