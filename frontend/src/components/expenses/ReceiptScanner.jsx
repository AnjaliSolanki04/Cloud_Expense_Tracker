/**
 * Receipt scanner: photograph or upload a bill, OCR it, and hand the
 * extracted fields back to the parent form to prefill.
 *
 * `capture="environment"` makes mobile browsers open the rear camera
 * directly, which is the intended "snap a photo of the bill" flow.
 *
 * Every extracted field is a suggestion - the parent form stays editable,
 * and low-confidence fields are called out so the user knows what to check.
 */
import { useRef, useState } from 'react';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import { expenseApi } from '../../api/endpoints';
import { useToast } from '../../context/ToastContext';
import { useCurrency } from '../../context/CurrencyContext';

export default function ReceiptScanner({ onScanned, currency }) {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState(null);
  const inputRef = useRef(null);
  const toast = useToast();
  const { fmt } = useCurrency();

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('image/')) {
      setPreview(URL.createObjectURL(file));
    } else {
      setPreview(null);
    }

    setScanning(true);
    setResult(null);
    try {
      const suggestion = await expenseApi.scanReceipt(file);
      setResult(suggestion);

      const missing = Object.entries(suggestion.confidence)
        .filter(([, ok]) => !ok)
        .map(([field]) => field);

      if (missing.length === 0) {
        toast.success('Bill read successfully — check the details below');
      } else {
        toast.info(`Bill read, but couldn't find the ${missing.join(' or ')} — please fill it in`);
      }

      // Hand the usable fields up; the parent prefills its form.
      onScanned({
        title: suggestion.title,
        amount: suggestion.amount,
        date: suggestion.date,
        category: suggestion.category,
        paymentMethod: suggestion.paymentMethod,
        // Keep the original file so it can be saved as the receipt too.
        file,
      });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setScanning(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="card space-y-3 border-accent-200 bg-accent-50/40 dark:border-accent-900 dark:bg-accent-950/20">
      <div>
        <h2 className="font-semibold">Scan a bill</h2>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
          Take a photo of a paper bill (or upload a PDF) and we'll read the shop name, amount, and
          date for you — no typing needed.
        </p>
      </div>

      <input
        ref={inputRef}
        id="scan-input"
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        capture="environment"
        onChange={handleFile}
        disabled={scanning}
        className="hidden"
      />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={() => inputRef.current?.click()} loading={scanning}>
          {scanning ? 'Reading bill…' : 'Choose photo or PDF'}
        </Button>
        {preview && !scanning && (
          <img src={preview} alt="Scanned bill" className="h-16 w-16 rounded-lg object-cover" />
        )}
      </div>

      {scanning && (
        <div className="flex items-center gap-2 text-sm text-ink-500" aria-live="polite">
          <Spinner size="sm" />
          Reading the text… this takes a few seconds on the first scan.
        </div>
      )}

      {result && (
        <div className="rounded-xl border border-ink-200 bg-white p-3 text-sm dark:border-ink-700 dark:bg-ink-900">
          <p className="mb-2 font-medium">What we found:</p>
          <ul className="space-y-1 text-ink-600 dark:text-ink-300">
            <li>
              Shop: <strong>{result.merchant || '—'}</strong>
              {!result.confidence.merchant && <span className="ml-1 text-amber-600">(not detected)</span>}
            </li>
            <li>
              Amount:{' '}
              <strong>{result.amount !== null ? fmt(result.amount) : '—'}</strong>
              {!result.confidence.amount && <span className="ml-1 text-amber-600">(please enter manually)</span>}
            </li>
            <li>
              Date: <strong>{result.date || '—'}</strong>
              {!result.confidence.date && <span className="ml-1 text-amber-600">(using today)</span>}
            </li>
            <li>Suggested category: <strong>{result.category}</strong></li>
          </ul>
          <p className="mt-2 text-xs text-ink-400">
            The form below has been filled in — please check it before saving.
          </p>
        </div>
      )}
    </div>
  );
}
