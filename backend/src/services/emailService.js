/**
 * Transactional email via SMTP (nodemailer).
 *
 * Configured for Gmail by default, but any SMTP provider works by setting
 * SMTP_HOST/SMTP_PORT. Gmail requires an APP PASSWORD (not the account
 * password) - see docs/EMAIL_SETUP.md.
 *
 * Graceful degradation: if SMTP is not configured, emails are logged to the
 * server console instead of throwing. That keeps local development and the
 * portfolio demo working without credentials, while production (where the
 * vars are set) sends for real.
 */
const nodemailer = require('nodemailer');
const env = require('../config/env');
const logger = require('../utils/logger');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!env.SMTP_USER || !env.SMTP_PASS) return null;

  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    // 465 = implicit TLS; 587 = STARTTLS upgrade.
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return transporter;
}

/** Minimal, email-client-safe HTML (inline styles, table-free layout). */
function resetTemplate(name, resetUrl) {
  return `
  <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0f172a">
    <p style="font-size:22px;font-weight:800;margin:0 0 24px">☁️ Cloud<span style="color:#4f46e5">Ledger</span></p>
    <h1 style="font-size:20px;margin:0 0 12px">Reset your password</h1>
    <p style="font-size:15px;line-height:1.6;color:#334155;margin:0 0 16px">
      Hi ${name || 'there'}, we received a request to reset your CloudLedger password.
      Click the button below to choose a new one.
    </p>
    <p style="margin:0 0 24px">
      <a href="${resetUrl}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 24px;border-radius:8px">
        Reset my password
      </a>
    </p>
    <p style="font-size:13px;line-height:1.6;color:#64748b;margin:0 0 8px">
      This link expires in 60 minutes and can only be used once.
    </p>
    <p style="font-size:13px;line-height:1.6;color:#64748b;margin:0 0 24px">
      If you didn't request this, you can safely ignore this email — your password will not change.
    </p>
    <p style="font-size:12px;color:#94a3b8;margin:0;word-break:break-all">
      Button not working? Paste this into your browser:<br>${resetUrl}
    </p>
  </div>`;
}

module.exports = {
  isConfigured: () => Boolean(env.SMTP_USER && env.SMTP_PASS),

  async sendPasswordReset(to, name, resetUrl) {
    const mailer = getTransporter();

    // No SMTP configured (local dev / demo): log the link so the flow is
    // still fully testable. Never throw - a missing mailer must not break
    // the endpoint's anti-enumeration behaviour.
    if (!mailer) {
      logger.warn(
        `SMTP not configured. Password reset link for ${to}:\n  ${resetUrl}\n  (set SMTP_USER/SMTP_PASS to send real emails)`
      );
      return { delivered: false, reason: 'smtp-not-configured' };
    }

    try {
      await mailer.sendMail({
        from: env.SMTP_FROM || `CloudLedger <${env.SMTP_USER}>`,
        to,
        subject: 'Reset your CloudLedger password',
        html: resetTemplate(name, resetUrl),
        text: `Reset your CloudLedger password: ${resetUrl}\n\nThis link expires in 60 minutes. If you didn't request it, ignore this email.`,
      });
      logger.info(`Password reset email sent to ${to}`);
      return { delivered: true };
    } catch (err) {
      // Log, but don't surface SMTP internals to the client.
      logger.error(`Failed to send password reset email to ${to}`, err);
      return { delivered: false, reason: 'send-failed' };
    }
  },
};
