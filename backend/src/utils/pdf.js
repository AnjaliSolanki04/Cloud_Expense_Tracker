/**
 * PDF report generation (PDFKit).
 *
 * Layout is built from small primitives (statCard, sectionTitle, barRow,
 * table) rather than one long procedural script, so sections can be
 * reordered or reused without recomputing positions by hand.
 *
 * The document is streamed straight into the HTTP response - large reports
 * never buffer fully in memory.
 */
const PDFDocument = require('pdfkit');

// ---------------------------------------------------------------------------
// Design tokens - one place to restyle the whole document
// ---------------------------------------------------------------------------
const COLORS = {
  brand: '#4f46e5',
  brandLight: '#eef2ff',
  ink: '#0f172a',
  body: '#334155',
  muted: '#64748b',
  faint: '#94a3b8',
  line: '#e2e8f0',
  zebra: '#f8fafc',
  income: '#059669',
  expense: '#e11d48',
  white: '#ffffff',
};

// Distinct colours for category bars, reused cyclically.
const CATEGORY_COLORS = [
  '#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#0ea5e9',
  '#a855f7', '#14b8a6', '#f97316', '#ec4899', '#84cc16',
  '#64748b', '#eab308', '#06b6d4',
];

const PAGE = { margin: 45, width: 595.28, height: 841.89 };
const CONTENT_WIDTH = PAGE.width - PAGE.margin * 2;
const FOOTER_LIMIT = PAGE.height - 70; // start a new page below this

/** Currency formatting that works for any ISO code without Intl surprises. */
function money(amount, currency = 'INR') {
  const value = Number(amount) || 0;
  const formatted = value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const symbols = { INR: 'Rs.', USD: '$', EUR: 'EUR ', GBP: 'GBP ', AED: 'AED ', JPY: 'JPY ' };
  return `${symbols[currency] || `${currency} `}${formatted}`;
}

const shortDate = (d) =>
  new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });

/** Truncates text to fit a column, adding an ellipsis. */
function clip(text, max) {
  const str = String(text ?? '');
  return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

// ---------------------------------------------------------------------------
// Layout primitives
// ---------------------------------------------------------------------------

function sectionTitle(doc, text, subtitle) {
  if (doc.y > FOOTER_LIMIT - 80) doc.addPage();
  doc.moveDown(0.8);
  doc.fillColor(COLORS.ink).fontSize(13).font('Helvetica-Bold').text(text, PAGE.margin, doc.y);
  if (subtitle) {
    doc.fillColor(COLORS.muted).fontSize(8.5).font('Helvetica').text(subtitle);
  }
  // Accent rule under the heading.
  const y = doc.y + 4;
  doc.moveTo(PAGE.margin, y).lineTo(PAGE.margin + 38, y).lineWidth(2).strokeColor(COLORS.brand).stroke();
  doc.moveDown(0.9);
}

/** A rounded KPI card. Returns nothing; caller controls positioning. */
function statCard(doc, x, y, width, { label, value, accent = COLORS.ink, hint }) {
  const height = hint ? 62 : 52;
  doc.roundedRect(x, y, width, height, 6).fillAndStroke(COLORS.white, COLORS.line);

  doc.fillColor(COLORS.muted).fontSize(7.5).font('Helvetica-Bold')
    .text(label.toUpperCase(), x + 10, y + 9, { width: width - 20, characterSpacing: 0.4 });

  doc.fillColor(accent).fontSize(14).font('Helvetica-Bold')
    .text(value, x + 10, y + 23, { width: width - 20 });

  if (hint) {
    doc.fillColor(COLORS.faint).fontSize(7.5).font('Helvetica')
      .text(hint, x + 10, y + 43, { width: width - 20 });
  }
  return height;
}

/** Category row with a proportional bar - the "at a glance" visual. */
function barRow(doc, y, { label, amount, count, share, currency, color }) {
  const labelW = 132;
  const barX = PAGE.margin + labelW + 8;
  const barW = 210;

  doc.fillColor(COLORS.body).fontSize(9).font('Helvetica')
    .text(clip(label, 22), PAGE.margin, y, { width: labelW });

  // Track + filled portion.
  doc.roundedRect(barX, y + 1, barW, 9, 4.5).fill(COLORS.line);
  const filled = Math.max(3, (barW * share) / 100);
  doc.roundedRect(barX, y + 1, filled, 9, 4.5).fill(color);

  doc.fillColor(COLORS.ink).fontSize(9).font('Helvetica-Bold')
    .text(money(amount, currency), barX + barW + 10, y, {
      width: CONTENT_WIDTH - labelW - barW - 18,
      align: 'right',
    });

  doc.fillColor(COLORS.faint).fontSize(7.5).font('Helvetica')
    .text(`${share.toFixed(1)}%  ·  ${count} txn${count === 1 ? '' : 's'}`, barX, y + 12, { width: barW });

  return 26; // row height
}

/**
 * Generic table renderer with a repeating header and zebra striping.
 * @param {Array<{key,label,width,align,format}>} columns
 */
function table(doc, columns, rows, { currency, zebra = true } = {}) {
  const rowHeight = 17;

  const drawHeader = () => {
    const y = doc.y;
    doc.rect(PAGE.margin, y, CONTENT_WIDTH, 20).fill(COLORS.brandLight);
    let x = PAGE.margin + 6;
    doc.fillColor(COLORS.brand).fontSize(7.5).font('Helvetica-Bold');
    for (const col of columns) {
      doc.text(col.label.toUpperCase(), x, y + 6.5, {
        width: col.width - 8,
        align: col.align || 'left',
        characterSpacing: 0.3,
      });
      x += col.width;
    }
    doc.y = y + 20;
  };

  drawHeader();

  rows.forEach((row, index) => {
    if (doc.y + rowHeight > FOOTER_LIMIT) {
      doc.addPage();
      drawHeader();
    }
    const y = doc.y;
    if (zebra && index % 2 === 1) {
      doc.rect(PAGE.margin, y, CONTENT_WIDTH, rowHeight).fill(COLORS.zebra);
    }

    let x = PAGE.margin + 6;
    for (const col of columns) {
      const raw = row[col.key];
      const value = col.format ? col.format(raw, row, currency) : String(raw ?? '');
      doc.fillColor(col.color ? col.color(row) : COLORS.body)
        .fontSize(8.5)
        .font(col.bold ? 'Helvetica-Bold' : 'Helvetica')
        .text(value, x, y + 5, { width: col.width - 8, align: col.align || 'left', lineBreak: false });
      x += col.width;
    }

    doc.moveTo(PAGE.margin, y + rowHeight)
      .lineTo(PAGE.margin + CONTENT_WIDTH, y + rowHeight)
      .lineWidth(0.5).strokeColor(COLORS.line).stroke();

    doc.y = y + rowHeight;
  });
}

/** Brand header band on page 1. */
function coverHeader(doc, report, user, currency) {
  doc.rect(0, 0, PAGE.width, 104).fill(COLORS.brand);

  doc.fillColor(COLORS.white).fontSize(20).font('Helvetica-Bold')
    .text('CloudLedger', PAGE.margin, 26);
  doc.fontSize(9).font('Helvetica').fillColor('#c7d2fe')
    .text('Expense & Income Report', PAGE.margin, 51);

  // Right-aligned meta block.
  const metaX = PAGE.width / 2;
  doc.fillColor(COLORS.white).fontSize(11).font('Helvetica-Bold')
    .text(report.periodLabel, metaX, 28, { width: PAGE.width / 2 - PAGE.margin, align: 'right' });
  doc.fontSize(8.5).font('Helvetica').fillColor('#e0e7ff')
    .text(`${report.range.from}  to  ${report.range.to}`, metaX, 45, {
      width: PAGE.width / 2 - PAGE.margin, align: 'right',
    })
    .text(`${user.name}  ·  ${user.email}`, metaX, 58, {
      width: PAGE.width / 2 - PAGE.margin, align: 'right',
    })
    .text(`Generated ${new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`,
      metaX, 71, { width: PAGE.width / 2 - PAGE.margin, align: 'right' });

  if (currency !== 'INR') {
    doc.fontSize(7.5).fillColor('#c7d2fe')
      .text(`All amounts in ${currency}`, metaX, 84, {
        width: PAGE.width / 2 - PAGE.margin, align: 'right',
      });
  }

  doc.y = 126;
}

/**
 * Page numbers + disclaimer, applied to every page at the end.
 *
 * The footer sits BELOW the bottom margin. PDFKit auto-inserts a new page
 * whenever text is written past that margin, which would spawn one blank
 * page per footer - so the bottom margin is temporarily zeroed while
 * stamping, then restored.
 */
function paginate(doc) {
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i += 1) {
    doc.switchToPage(range.start + i);

    const savedBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;

    const y = PAGE.height - 42;
    doc.moveTo(PAGE.margin, y).lineTo(PAGE.width - PAGE.margin, y)
      .lineWidth(0.5).strokeColor(COLORS.line).stroke();
    doc.fillColor(COLORS.faint).fontSize(7.5).font('Helvetica')
      .text('Generated by CloudLedger — cloud-based expense management', PAGE.margin, y + 8, {
        width: CONTENT_WIDTH / 2, lineBreak: false,
      });
    doc.text(`Page ${i + 1} of ${range.count}`, PAGE.margin + CONTENT_WIDTH / 2, y + 8, {
      width: CONTENT_WIDTH / 2, align: 'right', lineBreak: false,
    });

    doc.page.margins.bottom = savedBottom;
  }
}

// ---------------------------------------------------------------------------
// Report body
// ---------------------------------------------------------------------------

/**
 * Streams a styled expense/income report into `res`.
 *
 * @param {object} res     Express response (headers already set)
 * @param {object} report  reportService.buildReport() output
 * @param {object} user    { name, email }
 * @param {string} currency Display currency code
 */
function streamReportPdf(res, report, user, currency = 'INR') {
  // bufferPages lets us stamp "Page x of y" once the total is known.
  const doc = new PDFDocument({ margin: PAGE.margin, size: 'A4', bufferPages: true });
  doc.pipe(res);

  const { summary, byCategory = [], byPaymentMethod = [], expenses = [], incomes = [] } = report;
  const totalIncome = summary.income ?? 0;
  const net = totalIncome - summary.total;

  coverHeader(doc, report, user, currency);

  // ----- KPI cards -------------------------------------------------------
  const gap = 10;
  const cardW = (CONTENT_WIDTH - gap * 2) / 3;
  let y = doc.y;
  statCard(doc, PAGE.margin, y, cardW, {
    label: 'Total spent', value: money(summary.total, currency), accent: COLORS.expense,
    hint: `${summary.count} transaction${summary.count === 1 ? '' : 's'}`,
  });
  statCard(doc, PAGE.margin + cardW + gap, y, cardW, {
    label: 'Total income', value: money(totalIncome, currency), accent: COLORS.income,
    hint: `${summary.incomeCount || 0} entr${(summary.incomeCount || 0) === 1 ? 'y' : 'ies'}`,
  });
  statCard(doc, PAGE.margin + (cardW + gap) * 2, y, cardW, {
    label: net >= 0 ? 'Net saved' : 'Net overspend',
    value: money(Math.abs(net), currency),
    accent: net >= 0 ? COLORS.income : COLORS.expense,
    hint: totalIncome > 0 ? `${Math.round((net / totalIncome) * 100)}% of income` : 'No income recorded',
  });
  doc.y = y + 62 + 8;

  y = doc.y;
  statCard(doc, PAGE.margin, y, cardW, {
    label: 'Average expense', value: money(summary.average, currency), hint: 'per transaction',
  });
  statCard(doc, PAGE.margin + cardW + gap, y, cardW, {
    label: 'Top category',
    value: clip(summary.topCategory?.category || '—', 16),
    hint: summary.topCategory ? money(summary.topCategory.total, currency) : 'No spending yet',
  });
  statCard(doc, PAGE.margin + (cardW + gap) * 2, y, cardW, {
    label: 'Largest expense',
    value: money(Math.max(0, ...expenses.map((e) => e.amount), 0), currency),
    hint: clip(expenses.reduce((a, b) => (b.amount > (a?.amount || 0) ? b : a), null)?.title || '—', 22),
  });
  doc.y = y + 62;

  // ----- Category breakdown ---------------------------------------------
  if (byCategory.length) {
    sectionTitle(doc, 'Where your money went', 'Spending grouped by category, largest first');
    const max = byCategory[0]?.total || 1;
    let rowY = doc.y;
    byCategory.forEach((row, i) => {
      if (rowY + 26 > FOOTER_LIMIT) {
        doc.addPage();
        rowY = doc.y;
      }
      rowY += barRow(doc, rowY, {
        label: row.category,
        amount: row.total,
        count: row.count,
        share: (row.total / max) * 100,
        currency,
        color: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
      });
    });
    doc.y = rowY + 4;

    // Percentage-of-total table beneath the bars.
    doc.moveDown(0.3);
    table(
      doc,
      [
        { key: 'category', label: 'Category', width: 190, bold: true },
        { key: 'count', label: 'Txns', width: 60, align: 'center' },
        { key: 'total', label: 'Amount', width: 130, align: 'right', format: (v) => money(v, currency) },
        {
          key: 'total', label: '% of spend', width: 125, align: 'right',
          format: (v) => `${summary.total ? ((v / summary.total) * 100).toFixed(1) : '0.0'}%`,
        },
      ],
      byCategory,
      { currency }
    );
  }

  // ----- Payment methods -------------------------------------------------
  if (byPaymentMethod.length) {
    sectionTitle(doc, 'How you paid', 'Spending grouped by payment method');
    table(
      doc,
      [
        { key: 'paymentMethod', label: 'Payment method', width: 200, bold: true },
        { key: 'count', label: 'Txns', width: 70, align: 'center' },
        { key: 'total', label: 'Amount', width: 120, align: 'right', format: (v) => money(v, currency) },
        {
          key: 'total', label: '% of spend', width: 115, align: 'right',
          format: (v) => `${summary.total ? ((v / summary.total) * 100).toFixed(1) : '0.0'}%`,
        },
      ],
      byPaymentMethod,
      { currency }
    );
  }

  // ----- Income ----------------------------------------------------------
  if (incomes.length) {
    sectionTitle(doc, 'Income received', `${incomes.length} entr${incomes.length === 1 ? 'y' : 'ies'} in this period`);
    table(
      doc,
      [
        { key: 'date', label: 'Date', width: 70, format: shortDate },
        { key: 'title', label: 'Description', width: 215, bold: true, format: (v) => clip(v, 40) },
        { key: 'source', label: 'Source', width: 110 },
        {
          key: 'amount', label: 'Amount', width: 110, align: 'right',
          format: (v) => `+ ${money(v, currency)}`, color: () => COLORS.income,
        },
      ],
      incomes,
      { currency }
    );
  }

  // ----- Expense detail --------------------------------------------------
  sectionTitle(doc, 'All expenses', `${expenses.length} transaction${expenses.length === 1 ? '' : 's'}, oldest first`);
  if (expenses.length === 0) {
    doc.fillColor(COLORS.muted).fontSize(9).font('Helvetica')
      .text('No expenses were recorded in this period.', PAGE.margin, doc.y);
  } else {
    table(
      doc,
      [
        { key: 'date', label: 'Date', width: 62, format: shortDate },
        { key: 'title', label: 'Description', width: 150, bold: true, format: (v) => clip(v, 28) },
        { key: 'category', label: 'Category', width: 105, format: (v) => clip(v, 18) },
        { key: 'paymentMethod', label: 'Method', width: 88, format: (v) => clip(v, 14) },
        {
          key: 'amount', label: 'Amount', width: 100, align: 'right',
          format: (v) => money(v, currency), color: () => COLORS.ink,
        },
      ],
      expenses,
      { currency }
    );

    // Total strip closing the table.
    const y2 = doc.y;
    doc.rect(PAGE.margin, y2, CONTENT_WIDTH, 22).fill(COLORS.brandLight);
    doc.fillColor(COLORS.brand).fontSize(9).font('Helvetica-Bold')
      .text('TOTAL', PAGE.margin + 6, y2 + 7)
      .text(money(summary.total, currency), PAGE.margin + CONTENT_WIDTH - 156, y2 + 7, {
        width: 150, align: 'right',
      });
    doc.y = y2 + 22;
  }

  paginate(doc);
  doc.end();
}

module.exports = { streamReportPdf };
