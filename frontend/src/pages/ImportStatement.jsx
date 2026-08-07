/**
 * Bank-statement import: upload CSV → review auto-categorised rows
 * (edit category/payment, untick rows to skip) → import in bulk → reports.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { expenseApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCurrency } from '../context/CurrencyContext';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { formatDate } from '../utils/format';

export default function ImportStatement() {
  useDocumentTitle('Import statement');
  const [file, setFile] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [rows, setRows] = useState(null); // parsed transactions + include flag
  const [skipped, setSkipped] = useState(null);
  const [meta, setMeta] = useState({ categories: [], paymentMethods: [] });
  const [importing, setImporting] = useState(false);
  const { user } = useAuth();
  const toast = useToast();
  const { fmt } = useCurrency();
  const navigate = useNavigate();

  useEffect(() => {
    expenseApi.meta().then(setMeta).catch(() => {});
  }, []);

  const onFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (!/\.(csv|xls|xlsx|pdf)$/i.test(selected.name)) {
      toast.error('Please choose a .csv, .xls, .xlsx, or .pdf statement file');
      return;
    }
    setFile(selected);
    setRows(null);
    setSkipped(null);
  };

  const handleParse = async () => {
    if (!file) return;
    setParsing(true);
    setProgress(0);
    try {
      const result = await expenseApi.importPreview(file, (evt) => {
        if (evt.total) setProgress(Math.round((evt.loaded / evt.total) * 100));
      });
      setRows(result.transactions.map((t) => ({ ...t, include: true })));
      setSkipped(result.skipped);
      toast.success(`Found ${result.transactions.length} debit transactions`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setParsing(false);
    }
  };

  const updateRow = (index, field, value) => {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const included = useMemo(() => (rows || []).filter((r) => r.include), [rows]);
  const includedTotal = useMemo(() => included.reduce((sum, r) => sum + r.amount, 0), [included]);

  const handleImport = async () => {
    if (included.length === 0) {
      toast.error('Select at least one transaction to import');
      return;
    }
    setImporting(true);
    try {
      const { imported } = await expenseApi.importCommit(
        included.map(({ include, ...expense }) => expense)
      );
      toast.success(`Imported ${imported} expenses`);
      navigate('/reports');
    } catch (err) {
      toast.error(err.errors?.[0]?.message || err.message);
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Import bank statement</h1>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
          Upload a CSV statement from your bank — CloudLedger reads the debit entries,
          auto-categorises them, and adds them all in one go.
        </p>
      </div>

      {/* Step 1: choose + parse */}
      <div className="card space-y-3">
        <h2 className="font-semibold">1 · Upload your statement (CSV, Excel, or PDF)</h2>
        <p className="text-sm text-ink-500 dark:text-ink-400">
          In your bank's netbanking site, open your account statement, choose a date range, and
          download it as <strong>CSV or Excel</strong> (best results) or <strong>PDF</strong>{' '}
          (text-based PDFs only — scanned copies can't be read). Credits (money received) are
          skipped automatically — only spending is imported.
        </p>
        <input
          type="file"
          accept=".csv,.xls,.xlsx,.pdf,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf"
          onChange={onFileChange}
          className="block w-full text-sm text-ink-500 file:mr-3 file:rounded-lg file:border-0 file:bg-accent-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-accent-700 hover:file:bg-accent-100 dark:file:bg-ink-800 dark:file:text-accent-300"
        />
        {file && (
          <div className="flex items-center gap-3">
            <span className="text-sm">{file.name}</span>
            <Button onClick={handleParse} loading={parsing}>
              Read statement
            </Button>
          </div>
        )}
        {parsing && (
          <div className="h-2 w-full overflow-hidden rounded-full bg-ink-200 dark:bg-ink-800">
            <div className="h-full rounded-full bg-accent-600 transition-all" style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>

      {/* Step 2: review */}
      {rows && (
        <>
          <div className="card space-y-3 animate-fade-up">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">2 · Review before importing</h2>
              <div className="flex gap-2 text-xs">
                <button className="text-accent-600 hover:underline dark:text-accent-400" onClick={() => setRows((r) => r.map((row) => ({ ...row, include: true })))}>
                  Select all
                </button>
                <span className="text-ink-300">·</span>
                <button className="text-accent-600 hover:underline dark:text-accent-400" onClick={() => setRows((r) => r.map((row) => ({ ...row, include: false })))}>
                  Deselect all
                </button>
              </div>
            </div>
            {skipped && (skipped.credits > 0 || skipped.invalid > 0) && (
              <p className="text-xs text-ink-400">
                Skipped automatically: {skipped.credits} credit (incoming) row{skipped.credits === 1 ? '' : 's'}
                {skipped.invalid > 0 && `, ${skipped.invalid} unreadable row${skipped.invalid === 1 ? '' : 's'}`}.
              </p>
            )}
            <p className="text-sm text-ink-500 dark:text-ink-400">
              Categories and payment methods were guessed from the transaction text — fix any
              that look wrong, and untick rows you don't want.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-400 dark:border-ink-800">
                    <th className="px-2 py-2" />
                    <th className="px-2 py-2">Date</th>
                    <th className="px-2 py-2">Title</th>
                    <th className="px-2 py-2">Category</th>
                    <th className="px-2 py-2">Payment</th>
                    <th className="px-2 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100 dark:divide-ink-800">
                  {rows.map((row, i) => (
                    <tr key={i} className={row.include ? '' : 'opacity-40'}>
                      <td className="px-2 py-2">
                        <input
                          type="checkbox"
                          checked={row.include}
                          onChange={(e) => updateRow(i, 'include', e.target.checked)}
                          aria-label={`Include ${row.title}`}
                        />
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 text-ink-500">{formatDate(row.date)}</td>
                      <td className="max-w-[220px] truncate px-2 py-2 font-medium" title={row.description}>
                        {row.title}
                      </td>
                      <td className="px-2 py-2">
                        <select
                          className="input py-1 text-xs"
                          value={row.category}
                          onChange={(e) => updateRow(i, 'category', e.target.value)}
                          aria-label="Category"
                        >
                          {meta.categories.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <select
                          className="input py-1 text-xs"
                          value={row.paymentMethod}
                          onChange={(e) => updateRow(i, 'paymentMethod', e.target.value)}
                          aria-label="Payment method"
                        >
                          {meta.paymentMethods.map((m) => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 text-right font-semibold">
                        {fmt(row.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Step 3: import */}
          <div className="card flex flex-wrap items-center justify-between gap-3 animate-fade-up">
            <div>
              <p className="font-semibold">
                3 · Import {included.length} expense{included.length === 1 ? '' : 's'}
              </p>
              <p className="text-sm text-ink-500 dark:text-ink-400">
                Total: {fmt(includedTotal)} · tagged <Badge>#imported</Badge>
              </p>
            </div>
            <div className="flex gap-2">
              <Link to="/expenses" className="rounded-lg border border-ink-300 px-4 py-2 text-sm font-semibold hover:bg-ink-50 dark:border-ink-700 dark:hover:bg-ink-800">
                Cancel
              </Link>
              <Button onClick={handleImport} loading={importing}>
                Import & view reports →
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
