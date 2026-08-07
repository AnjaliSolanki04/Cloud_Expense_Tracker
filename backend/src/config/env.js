/**
 * Centralised, validated access to environment variables.
 *
 * Every other module imports configuration from here instead of reading
 * process.env directly. This gives us one place to document defaults and to
 * fail fast when a deployment is missing a secret.
 */

const REQUIRED_IN_PRODUCTION = [
  'MONGODB_URI',
  'JWT_SECRET',
  'AWS_REGION',
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
  'S3_BUCKET_NAME',
];

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 5000,

  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cloudledger',

  JWT_SECRET: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',

  AWS_REGION: process.env.AWS_REGION || 'ap-south-1',
  AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID || '',
  AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY || '',
  S3_BUCKET_NAME: process.env.S3_BUCKET_NAME || '',
  // Presigned GET URLs stay valid for 1 hour: long enough to view a receipt,
  // short enough that a leaked URL quickly becomes useless.
  S3_URL_EXPIRY_SECONDS: Number(process.env.S3_URL_EXPIRY_SECONDS) || 3600,

  // Comma-separated list so we can allow localhost + the Vercel domain.
  CORS_ORIGINS: (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim()),

  MAX_RECEIPT_SIZE_BYTES: Number(process.env.MAX_RECEIPT_SIZE_BYTES) || 5 * 1024 * 1024, // 5 MB

  // --- Email (password reset) ---
  // Optional: without SMTP_USER/SMTP_PASS the app logs reset links to the
  // console instead of emailing them, so the flow still works in dev.
  SMTP_HOST: process.env.SMTP_HOST || 'smtp.gmail.com',
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || '',

  // Where reset links point (the frontend, not the API).
  APP_URL: process.env.APP_URL || 'http://localhost:5173',
  // Reset links are short-lived: long enough to check email, short enough
  // that a leaked link in an inbox backup is useless.
  RESET_TOKEN_TTL_MINUTES: Number(process.env.RESET_TOKEN_TTL_MINUTES) || 60,

  assertRequired() {
    if (env.NODE_ENV !== 'production') return;
    const missing = REQUIRED_IN_PRODUCTION.filter((key) => !process.env[key]);
    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
    if (process.env.JWT_SECRET === 'dev-only-secret-change-me') {
      throw new Error('JWT_SECRET must be overridden in production');
    }
  },
};

module.exports = env;
