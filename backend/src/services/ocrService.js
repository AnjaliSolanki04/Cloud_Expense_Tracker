/**
 * Receipt scanning (OCR) - turns a photo or PDF of a bill into a
 * ready-to-save expense.
 *
 * Engines:
 *   images (jpg/png/webp) -> tesseract.js, an open-source OCR engine that
 *                            runs locally (no cloud cost, works offline)
 *   PDFs                  -> pdf-parse, which reads the embedded text
 *                            directly and is far more accurate than OCR
 *
 * Tesseract's worker is created per request and terminated afterwards.
 * Keeping a worker alive would be faster but leaks memory on a small dyno,
 * and scans are infrequent enough that a ~2-4s cold start is acceptable.
 *
 * The extracted fields are SUGGESTIONS. The UI always shows them in an
 * editable form before saving, because OCR on a crumpled receipt is never
 * guaranteed to be right.
 */
const { createWorker } = require('tesseract.js');
const pdfParse = require('pdf-parse');

const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { guessCategory, guessPaymentMethod } = require('../utils/categorize');
const { toLocalIso } = require('../utils/date');

// ---------------------------------------------------------------------------
// Amount extraction
// ---------------------------------------------------------------------------

// Lines that state the payable figure, strongest signal first. A receipt
// lists many numbers (item prices, tax, subtotal); the labelled total is
// far more reliable than "the biggest number on the page".
const TOTAL_LABELS = [
  /\b(?:grand\s*total|net\s*payable|amount\s*payable|total\s*payable|net\s*amount)\b/i,
  /\b(?:total\s*amount|bill\s*amount|invoice\s*total|order\s*total)\b/i,
  /\b(?:total|amount\s*due|balance\s*due|paid)\b/i,
];

// Amount patterns: "₹1,234.50", "Rs. 1234", "1234.50"
const AMOUNT_IN_LINE = /(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/gi;

function numbersInLine(line) {
  const found = [];
  let match;
  AMOUNT_IN_LINE.lastIndex = 0;
  while ((match = AMOUNT_IN_LINE.exec(line)) !== null) {
    const value = Number(match[1].replace(/,/g, ''));
    if (!Number.isNaN(value)) found.push(value);
  }
  return found;
}

/**
 * Finds the bill total. Scans labelled lines by priority; falls back to the
 * largest plausible number, which for most receipts IS the total.
 */
function extractAmount(lines) {
  for (const label of TOTAL_LABELS) {
    // Search bottom-up: totals live at the end of a receipt, and this
    // avoids matching a "total" that appears in a header or item name.
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const line = lines[i];
      if (!label.test(line)) continue;

      const candidates = numbersInLine(line).filter((n) => n > 0 && n < 10000000);
      if (candidates.length) return Math.max(...candidates);

      // Some layouts put the label and the number on adjacent lines.
      const neighbour = numbersInLine(lines[i + 1] || '').filter((n) => n > 0 && n < 10000000);
      if (neighbour.length) return Math.max(...neighbour);
    }
  }

  // Fallback: biggest decimal number anywhere (decimals beat integers,
  // since quantities and phone numbers rarely carry two decimal places).
  const decimals = [];
  const integers = [];
  for (const line of lines) {
    for (const n of numbersInLine(line)) {
      if (n <= 0 || n >= 10000000) continue;
      (/\.\d{1,2}\b/.test(line) ? decimals : integers).push(n);
    }
  }
  if (decimals.length) return Math.max(...decimals);
  if (integers.length) return Math.max(...integers);
  return null;
}

// ---------------------------------------------------------------------------
// Date extraction
// ---------------------------------------------------------------------------
const DATE_PATTERNS = [
  /\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})\b/, // dd/mm/yyyy
  /\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2})\b/, // dd/mm/yy
  /\b(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})\b/, // yyyy-mm-dd
];

const MONTH_NAME_RE =
  /\b(\d{1,2})\s*[-\s]\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*[-,\s]\s*(\d{2,4})\b/i;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function validDate(y, m, d) {
  const year = y < 100 ? 2000 + y : y;
  if (year < 2000 || year > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(year, m - 1, d);
  // Receipts are never for the future; reject OCR misreads that land there.
  return date > new Date(Date.now() + 86400000) ? null : date;
}

function extractDate(text) {
  const named = text.match(MONTH_NAME_RE);
  if (named) {
    const date = validDate(Number(named[3]), MONTHS.indexOf(named[2].toLowerCase()) + 1, Number(named[1]));
    if (date) return date;
  }

  for (const pattern of DATE_PATTERNS) {
    const match = text.match(pattern);
    if (!match) continue;
    const [, a, b, c] = match.map(Number);
    // yyyy-first vs dd-first
    const date = String(match[1]).length === 4 ? validDate(a, b, c) : validDate(c, b, a);
    if (date) return date;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Merchant extraction
// ---------------------------------------------------------------------------
const NOISE_LINE =
  /^(tax\s*invoice|invoice|receipt|bill|gst|gstin|cin|fssai|phone|tel|ph\b|mobile|www\.|http|address|welcome|thank)/i;

/**
 * The shop name is almost always the first substantial line of a receipt
 * (often the largest text). Skip obvious boilerplate and pick the first
 * line that reads like a name.
 */
function extractMerchant(lines) {
  for (const raw of lines.slice(0, 8)) {
    const line = raw.trim();
    if (line.length < 3 || line.length > 60) continue;
    if (NOISE_LINE.test(line)) continue;
    // Skip lines that are mostly digits/symbols (addresses, GST numbers).
    const letters = (line.match(/[A-Za-z]/g) || []).length;
    if (letters < line.length * 0.5) continue;

    let name = line.replace(/[^\w\s&'.-]/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (name.length < 3) continue;
    if (name === name.toUpperCase()) {
      name = name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return name.slice(0, 100);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
module.exports = {
  /** Exposed for unit-testing the parser without running OCR. */
  parseReceiptText(text) {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const amount = extractAmount(lines);
    const date = extractDate(text);
    const merchant = extractMerchant(lines);
    const title = merchant || 'Scanned receipt';

    return {
      title,
      merchant,
      amount,
      date: date ? toLocalIso(date) : null,
      category: guessCategory(`${merchant || ''} ${text.slice(0, 400)}`),
      // Receipts often print "CASH" / "UPI" / "CARD" near the total.
      paymentMethod: guessPaymentMethod(text, 'Cash'),
      // Trimmed so the UI can show what was read without dumping a wall of text.
      rawText: text.slice(0, 2000),
      // Flags the UI uses to warn "check this field".
      confidence: {
        amount: amount !== null,
        date: date !== null,
        merchant: merchant !== null,
      },
    };
  },

  /**
   * Runs OCR/text-extraction on an uploaded bill and returns suggested
   * expense fields.
   * @param {{ buffer: Buffer, mimetype: string, originalname: string }} file
   */
  async scanReceipt(file) {
    const name = (file.originalname || '').toLowerCase();
    const isPdf = file.mimetype === 'application/pdf' || name.endsWith('.pdf');

    let text = '';
    if (isPdf) {
      try {
        const parsed = await pdfParse(file.buffer);
        text = parsed.text || '';
      } catch {
        throw ApiError.badRequest('Could not read this PDF. If it is password-protected, remove the password first.');
      }
      if (text.trim().length < 10) {
        throw ApiError.badRequest(
          'This PDF has no readable text (it may be a scan). Take a photo of the bill instead and upload that.'
        );
      }
    } else {
      let worker;
      try {
        // 'eng' covers English receipts including Indian ones, which print
        // amounts and labels in English even when branding is not.
        worker = await createWorker('eng');
        const { data } = await worker.recognize(file.buffer);
        text = data.text || '';
      } catch (err) {
        logger.error('Tesseract OCR failed', err);
        throw new ApiError(500, 'Could not read the image. Try a clearer, well-lit photo.');
      } finally {
        if (worker) await worker.terminate().catch(() => {});
      }

      if (text.trim().length < 10) {
        throw ApiError.badRequest(
          'No text could be read from that image. Try a sharper photo with the whole bill in frame.'
        );
      }
    }

    return module.exports.parseReceiptText(text);
  },
};
