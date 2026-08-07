/**
 * Minimal structured logger.
 *
 * Render captures stdout/stderr, so console output IS the production log
 * stream. A tiny wrapper (instead of winston/pino) keeps the dependency
 * surface small while still giving timestamps + levels, and one obvious
 * seam to swap in a full logger later.
 */
const format = (level, message) =>
  `[${new Date().toISOString()}] [${level}] ${message}`;

module.exports = {
  info: (message) => console.log(format('INFO', message)),
  warn: (message) => console.warn(format('WARN', message)),
  error: (message, err) => {
    console.error(format('ERROR', message));
    if (err) console.error(err.stack || err);
  },
};
