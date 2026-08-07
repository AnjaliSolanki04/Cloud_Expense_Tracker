/**
 * Report controllers.
 */
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const reportService = require('../services/reportService');

module.exports = {
  // GET /reports?period=monthly - JSON report for the Reports page UI.
  getReport: asyncHandler(async (req, res) => {
    const { period, from, to } = req.query;
    const report = await reportService.buildReport(req.user._id, period, { from, to });
    ApiResponse.send(res, { message: 'Report generated', data: { report } });
  }),

  // GET /reports/export?period=monthly&format=csv|pdf - file download.
  exportReport: asyncHandler(async (req, res) => {
    const { period, format, from, to } = req.query;

    // Exports are rendered in the user's DISPLAY currency, converted from
    // the base currency their data is stored in.
    const display = req.user.currency || 'INR';
    const base = req.user.baseCurrency || 'INR';

    if (format === 'csv') {
      const { csv, filename } = await reportService.exportCsv(
        req.user._id,
        period,
        { from, to },
        display,
        base
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(csv);
    }

    // PDF is streamed directly into the response by PDFKit.
    await reportService.exportPdf(
      req.user._id,
      { name: req.user.name, email: req.user.email },
      period,
      { from, to },
      res,
      display,
      base
    );
  }),
};
