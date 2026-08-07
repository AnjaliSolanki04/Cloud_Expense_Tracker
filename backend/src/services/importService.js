/**
 * Bank-statement import service.
 *
 * Parses a bank statement in CSV, Excel (.xls/.xlsx), or text-based PDF
 * form, keeps only debit rows (money going OUT = expenses), and
 * auto-suggests a category and payment method from the narration.
 *
 * Format handling:
 *  - CSV: parsed directly (RFC-4180-ish).
 *  - Excel: SheetJS converts the first sheet to rows; many Indian bank
 *    ".xls" downloads are actually HTML tables, which SheetJS also reads.
 *  - PDF: pdf-parse extracts text; transaction lines are detected by a
 *    leading date, and debit-vs-credit is resolved by tracking the running
 *    balance column (balance went down = expense). Scanned/image PDFs
 *    cannot be read - the error message tells the user to try CSV/Excel.
 *
 * Flow: POST /expenses/import/preview returns the parsed rows for the user
 * to review/edit; POST /expenses/import commits the (possibly edited)
 * rows in bulk. Nothing is written to the database during preview.
 */
const XLSX = require('xlsx');
const pdfParse = require('pdf-parse');

const ApiError = require('../utils/ApiError');
const Expense = require('../models/Expense');
const activityRepository = require('../repositories/activityRepository');
// Category/payment guessing is shared with the receipt scanner.
const { guessCategory, guessPaymentMethod } = require('../utils/categorize');
const { toLocalIso } = require('../utils/date');

// ---------------------------------------------------------------------------
// CSV parsing (RFC-4180-ish: quoted fields, escaped quotes, CRLF)
// ---------------------------------------------------------------------------
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

// ---------------------------------------------------------------------------
// Header detection - bank exports differ, so we locate columns by name.
// ---------------------------------------------------------------------------
const HEADER_MATCHERS = {
  date: ['txn date', 'transaction date', 'value date', 'date'],
  description: ['narration', 'description', 'particulars', 'details', 'remarks', 'transaction remarks'],
  debit: ['withdrawal amt', 'withdrawal', 'debit amount', 'debit', 'dr amount', 'dr'],
  credit: ['deposit amt', 'deposit', 'credit amount', 'credit', 'cr amount', 'cr'],
  amount: ['transaction amount', 'amount (inr)', 'amount'],
  type: ['dr/cr', 'cr/dr', 'type', 'transaction type'],
};

function findColumn(headerCells, candidates) {
  for (const candidate of candidates) {
    const idx = headerCells.findIndex((h) => h.includes(candidate));
    if (idx !== -1) return idx;
  }
  return -1;
}

function detectHeader(rows) {
  // The header is rarely the first line (banks prepend account info), so
  // scan the first 25 rows for one containing a date column + money column.
  for (let i = 0; i < Math.min(rows.length, 25); i += 1) {
    const cells = rows[i].map((c) => c.trim().toLowerCase());
    const date = findColumn(cells, HEADER_MATCHERS.date);
    const debit = findColumn(cells, HEADER_MATCHERS.debit);
    const amount = findColumn(cells, HEADER_MATCHERS.amount);
    if (date !== -1 && (debit !== -1 || amount !== -1)) {
      return {
        rowIndex: i,
        date,
        description: findColumn(cells, HEADER_MATCHERS.description),
        debit,
        credit: findColumn(cells, HEADER_MATCHERS.credit),
        amount,
        type: findColumn(cells, HEADER_MATCHERS.type),
      };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Field parsing helpers
// ---------------------------------------------------------------------------
function parseDate(raw) {
  const value = String(raw || '').trim();
  if (!value) return null;

  // dd/mm/yyyy, dd-mm-yy, dd.mm.yyyy (Indian bank default: day first)
  const dmy = value.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (dmy) {
    let [, d, m, y] = dmy;
    if (y.length === 2) y = `20${y}`;
    const date = new Date(Number(y), Number(m) - 1, Number(d));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  // yyyy-mm-dd, "01 Jul 2026", and anything else Date understands
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseMoney(raw) {
  const value = String(raw || '').replace(/[₹,\s]/g, '').replace(/^\((.*)\)$/, '-$1');
  if (!value || value === '-') return null;
  const num = Number(value);
  return Number.isNaN(num) ? null : num;
}

/** Turns a raw bank narration into a readable expense title. */
function cleanTitle(narration) {
  let title = String(narration || '').trim();
  // Strip common technical prefixes: "UPI-", "POS 1234-", "NEFT/AX1234/",
  // long reference numbers, and collapse separators.
  title = title
    .replace(/^(upi|pos|neft|imps|rtgs|ach|nach|atw|inb|vps|ecom)[\s/:-]+/i, '')
    .replace(/\b\d{9,}\b/g, '')
    .replace(/[/_]+/g, ' ')
    .replace(/-{2,}/g, '-')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (title.length < 2) title = 'Bank transaction';
  // Title-case ugly ALL-CAPS narrations for readability.
  if (title === title.toUpperCase()) {
    title = title.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return title.slice(0, 100);
}

/** Builds one suggested-expense row with auto category/payment guesses. */
function makeTransaction(date, narration, amount) {
  return {
    date: toLocalIso(date),
    title: cleanTitle(narration),
    description: String(narration).trim().slice(0, 500),
    amount: Math.round(amount * 100) / 100,
    category: guessCategory(narration),
    paymentMethod: guessPaymentMethod(narration),
    tags: ['imported'],
  };
}

// ---------------------------------------------------------------------------
// Tabular parsing (shared by CSV and Excel once rows are extracted)
// ---------------------------------------------------------------------------
function parseTabular(rows) {
  const header = detectHeader(rows);
  if (!header) {
    throw ApiError.badRequest(
      'Could not find the statement columns. The file needs a Date column and a Debit/Withdrawal or Amount column (standard bank exports have these).'
    );
  }

  const transactions = [];
  let credits = 0;
  let invalid = 0;

  for (let i = header.rowIndex + 1; i < rows.length; i += 1) {
    const cells = rows[i];
    const date = parseDate(cells[header.date]);
    const narration = header.description !== -1 ? cells[header.description] : '';

    // Resolve the debit amount from whichever columns this bank provides.
    let amount = null;
    if (header.debit !== -1) {
      amount = parseMoney(cells[header.debit]);
      // Row is a credit (deposit) if the debit cell is empty but credit has a value.
      if ((amount === null || amount === 0) && header.credit !== -1 && parseMoney(cells[header.credit])) {
        credits += 1;
        continue;
      }
    } else if (header.amount !== -1) {
      amount = parseMoney(cells[header.amount]);
      const typeCell = header.type !== -1 ? String(cells[header.type]).trim().toLowerCase() : '';
      if (typeCell.startsWith('cr') || (amount !== null && amount > 0 && typeCell === '' && header.type !== -1)) {
        credits += 1;
        continue;
      }
      // Signed-amount exports: negative = money out, positive = money in.
      if (amount !== null && header.type === -1) {
        if (amount > 0) {
          credits += 1;
          continue;
        }
        amount = Math.abs(amount);
      } else if (amount !== null) {
        amount = Math.abs(amount);
      }
    }

    if (!date || !amount || amount <= 0 || amount > 10000000) {
      invalid += 1;
      continue;
    }

    transactions.push(makeTransaction(date, narration, amount));
  }

  return { transactions, skipped: { credits, invalid } };
}

// ---------------------------------------------------------------------------
// Excel (.xls / .xlsx) -> rows. raw:false gives display-formatted strings,
// so dates come out as text our parseDate already understands.
// ---------------------------------------------------------------------------
function rowsFromExcel(buffer) {
  let workbook;
  try {
    workbook = XLSX.read(buffer, { type: 'buffer' });
  } catch {
    throw ApiError.badRequest('Could not read this Excel file. Try re-exporting it, or use CSV.');
  }
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw ApiError.badRequest('The Excel file has no sheets.');
  return XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
    header: 1,
    raw: false,
    defval: '',
  }).map((row) => row.map((cell) => String(cell ?? '')));
}

// ---------------------------------------------------------------------------
// PDF -> transactions. Text-based statements only (no OCR).
//
// Strategy: a transaction line starts with a date. The numbers at the end
// of the line are [amount, balance] (or [debit, credit, balance] etc.).
// The running BALANCE column decides direction: balance decreased by the
// amount => debit (expense); increased => credit (skipped). When the
// direction cannot be determined (no usable balance), the row is included
// anyway - the preview screen exists precisely so the user can untick.
// ---------------------------------------------------------------------------
const PDF_DATE_RE = /^(\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}|\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{2,4})\s+/;
const PDF_NUMBER_RE = /-?[\d,]+\.\d{2}(?=\s|$)/g;

function parsePdfText(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const transactions = [];
  let credits = 0;
  let invalid = 0;
  let prevBalance = null;

  for (const line of lines) {
    const dateMatch = line.match(PDF_DATE_RE);
    if (!dateMatch) continue;

    const date = parseDate(dateMatch[1].replace(',', ''));
    const numbers = (line.match(PDF_NUMBER_RE) || []).map((n) => parseMoney(n));
    if (!date || numbers.length === 0) {
      invalid += 1;
      continue;
    }

    // Last number on a statement line is (almost always) the running balance.
    const balance = numbers.length >= 2 ? numbers[numbers.length - 1] : null;
    const amount = Math.abs(numbers.length >= 2 ? numbers[numbers.length - 2] : numbers[0]);

    // Narration = text between the date and the first trailing number.
    const afterDate = line.slice(dateMatch[0].length);
    const firstNumIdx = afterDate.search(/-?[\d,]+\.\d{2}/);
    const narration = (firstNumIdx > 0 ? afterDate.slice(0, firstNumIdx) : afterDate).trim();

    if (!amount || amount <= 0 || amount > 10000000) {
      invalid += 1;
      continue;
    }

    if (balance !== null && prevBalance !== null) {
      const delta = Math.round((balance - prevBalance) * 100) / 100;
      if (Math.abs(delta - amount) < 0.02) {
        // Balance went UP by the amount: it's a credit.
        credits += 1;
        prevBalance = balance;
        continue;
      }
      // Balance went down (or delta unclear): treat as debit.
    }
    if (balance !== null) prevBalance = balance;

    transactions.push(makeTransaction(date, narration, amount));
  }

  return { transactions, skipped: { credits, invalid } };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
module.exports = {
  /**
   * Parses a statement file (CSV / XLS / XLSX / PDF) into suggested
   * expenses. Returns { transactions, skipped: { credits, invalid } }.
   */
  async parseStatement(file) {
    const name = (file.originalname || '').toLowerCase();
    const mime = file.mimetype || '';
    let result;

    if (name.endsWith('.pdf') || mime === 'application/pdf') {
      let parsed;
      try {
        parsed = await pdfParse(file.buffer);
      } catch {
        throw ApiError.badRequest('Could not read this PDF. If it is password-protected, remove the password first.');
      }
      if (!parsed.text || parsed.text.trim().length < 20) {
        throw ApiError.badRequest(
          'This PDF appears to be a scanned image, which cannot be read. Download your statement as CSV or Excel instead.'
        );
      }
      result = parsePdfText(parsed.text);
    } else if (name.endsWith('.xls') || name.endsWith('.xlsx') || mime.includes('spreadsheet') || mime === 'application/vnd.ms-excel') {
      result = parseTabular(rowsFromExcel(file.buffer));
    } else {
      const text = file.buffer.toString('utf8').replace(/^﻿/, ''); // strip BOM
      const rows = parseCsv(text);
      if (rows.length < 2) {
        throw ApiError.badRequest('The file looks empty. Export your statement again and retry.');
      }
      result = parseTabular(rows);
    }

    if (result.transactions.length === 0) {
      throw ApiError.badRequest(
        `No debit transactions found (${result.skipped.credits} credit rows and ${result.skipped.invalid} unreadable rows were skipped).`
      );
    }
    return result;
  },

  /** Bulk-inserts reviewed rows for a user. Validation ran upstream. */
  async commit(userId, expenses) {
    const docs = expenses.map((exp) => ({
      user: userId,
      title: exp.title,
      amount: exp.amount,
      category: exp.category,
      paymentMethod: exp.paymentMethod,
      date: new Date(exp.date),
      description: exp.description || '',
      notes: exp.notes || '',
      tags: Array.isArray(exp.tags) && exp.tags.length ? exp.tags.slice(0, 10) : ['imported'],
      receipt: null,
    }));

    const inserted = await Expense.insertMany(docs);
    await activityRepository.record(userId, 'STATEMENT_IMPORTED', { count: inserted.length });
    return { imported: inserted.length };
  },
};
