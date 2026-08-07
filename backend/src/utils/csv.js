/**
 * CSV generation for expense exports.
 *
 * Hand-rolled (RFC 4180) instead of pulling a dependency: the format is
 * trivial, and we control escaping explicitly.
 *
 * Security note: cells beginning with = + - @ are prefixed with a single
 * quote to neutralise CSV/formula injection when the file is opened in
 * Excel or Google Sheets.
 */
function escapeCell(value) {
  if (value === null || value === undefined) return '';
  let cell = String(value);
  if (/^[=+\-@]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) cell = `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

/**
 * @param {string[]} headers Column titles
 * @param {Array<Array<any>>} rows Row data matching header order
 * @returns {string} CSV document
 */
function buildCsv(headers, rows) {
  const lines = [headers.map(escapeCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCell).join(','));
  }
  return lines.join('\r\n');
}

/**
 * Builds a multi-section CSV: a titled block per section, blank line
 * between. Spreadsheets read this fine, and a human opening the file gets
 * a summary before the raw rows instead of a bare data dump.
 *
 * @param {Array<{title:string, headers?:string[], rows:Array<Array<any>>}>} sections
 */
function buildSectionedCsv(sections) {
  const lines = [];
  for (const section of sections) {
    if (lines.length) lines.push(''); // blank separator row
    if (section.title) lines.push(escapeCell(section.title.toUpperCase()));
    if (section.headers) lines.push(section.headers.map(escapeCell).join(','));
    for (const row of section.rows) {
      lines.push(row.map(escapeCell).join(','));
    }
  }
  return lines.join('\r\n');
}

module.exports = { buildCsv, buildSectionedCsv };
