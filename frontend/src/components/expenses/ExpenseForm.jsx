/**
 * Shared create/edit expense form.
 *
 * - Client-side validation mirrors the backend rules for instant feedback
 *   (the backend remains the source of truth).
 * - Receipt picker previews images, validates type/size locally, and
 *   reports upload progress via the onSubmit callback's progress handler.
 */
import { useEffect, useMemo, useState } from 'react';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Button from '../ui/Button';
import { expenseApi } from '../../api/endpoints';
import { formatBytes } from '../../utils/format';
import Icon from '../ui/Icon';

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const emptyForm = {
  title: '',
  amount: '',
  category: '',
  paymentMethod: '',
  date: new Date().toISOString().slice(0, 10),
  description: '',
  notes: '',
  tags: '',
};

export default function ExpenseForm({ initial, submitLabel = 'Save expense', showReceipt = true, onSubmit }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [meta, setMeta] = useState({ categories: [], paymentMethods: [] });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [progress, setProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Category/payment enums come from the API so they can never drift.
  useEffect(() => {
    expenseApi.meta().then(setMeta).catch(() => {});
  }, []);

  // Prefill when editing.
  useEffect(() => {
    if (!initial) return;
    setForm({
      title: initial.title || '',
      amount: initial.amount ?? '',
      category: initial.category || '',
      paymentMethod: initial.paymentMethod || '',
      date: initial.date ? new Date(initial.date).toISOString().slice(0, 10) : emptyForm.date,
      description: initial.description || '',
      notes: initial.notes || '',
      tags: (initial.tags || []).join(', '),
    });
  }, [initial]);

  // Image preview via object URL (revoked on change/unmount to avoid leaks).
  useEffect(() => {
    if (!file || !file.type.startsWith('image/')) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const validate = () => {
    const next = {};
    if (form.title.trim().length < 2) next.title = 'Title must be at least 2 characters';
    const amount = Number(form.amount);
    if (!form.amount || Number.isNaN(amount) || amount <= 0) next.amount = 'Enter a positive amount';
    if (!form.category) next.category = 'Pick a category';
    if (!form.paymentMethod) next.paymentMethod = 'Pick a payment method';
    if (!form.date) next.date = 'Pick a date';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (!ALLOWED_TYPES.includes(selected.type)) {
      setErrors((prev) => ({ ...prev, receipt: 'Only JPEG, PNG, WebP or PDF files are allowed' }));
      return;
    }
    if (selected.size > MAX_RECEIPT_BYTES) {
      setErrors((prev) => ({ ...prev, receipt: 'Receipt must be 5 MB or smaller' }));
      return;
    }
    setErrors((prev) => ({ ...prev, receipt: undefined }));
    setFile(selected);
  };

  const payload = useMemo(
    () => ({
      title: form.title.trim(),
      amount: Number(form.amount),
      category: form.category,
      paymentMethod: form.paymentMethod,
      date: form.date,
      description: form.description.trim(),
      notes: form.notes.trim(),
      tags: form.tags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 10),
    }),
    [form]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setProgress(0);
    try {
      await onSubmit(payload, file, (event) => {
        if (event.total) setProgress(Math.round((event.loaded / event.total) * 100));
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input id="title" label="Title *" value={form.title} onChange={set('title')} error={errors.title} placeholder="Lunch at cafe" maxLength={100} />
        <Input id="amount" label="Amount (₹) *" type="number" min="0.01" step="0.01" value={form.amount} onChange={set('amount')} error={errors.amount} placeholder="450.00" />
        <Select id="category" label="Category *" value={form.category} onChange={set('category')} options={meta.categories} placeholder="Select category" error={errors.category} />
        <Select id="paymentMethod" label="Payment method *" value={form.paymentMethod} onChange={set('paymentMethod')} options={meta.paymentMethods} placeholder="Select method" error={errors.paymentMethod} />
        <Input id="date" label="Date *" type="date" value={form.date} onChange={set('date')} error={errors.date} max={new Date().toISOString().slice(0, 10)} />
        <Input id="tags" label="Tags (comma separated)" value={form.tags} onChange={set('tags')} placeholder="work, travel" />
      </div>

      <Input id="description" label="Description" value={form.description} onChange={set('description')} placeholder="Short description" maxLength={500} />

      <div>
        <label htmlFor="notes" className="label">Notes</label>
        <textarea id="notes" rows={3} className="input" value={form.notes} onChange={set('notes')} placeholder="Anything worth remembering…" maxLength={1000} />
      </div>

      {showReceipt && (
        <div>
          <label htmlFor="receipt" className="label">Receipt (JPEG / PNG / WebP / PDF, max 5 MB)</label>
          <input
            id="receipt"
            type="file"
            accept={ALLOWED_TYPES.join(',')}
            onChange={onFileChange}
            className="block w-full text-sm text-ink-500 file:mr-3 file:rounded-lg file:border-0 file:bg-accent-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-accent-700 hover:file:bg-accent-100 dark:file:bg-ink-800 dark:file:text-accent-300"
          />
          {errors.receipt && <p className="mt-1 text-xs text-rose-600">{errors.receipt}</p>}

          {file && (
            <div className="mt-3 flex items-center gap-4 rounded-xl border border-ink-200 p-3 dark:border-ink-700">
              {preview ? (
                <img src={preview} alt="Receipt preview" className="h-16 w-16 rounded-lg object-cover" />
              ) : (
                <Icon name="report" size="md" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{file.name}</p>
                <p className="text-xs text-ink-500">{formatBytes(file.size)}</p>
              </div>
              <Button type="button" variant="ghost" onClick={() => setFile(null)}>
                Remove
              </Button>
            </div>
          )}

          {/* Upload progress bar */}
          {submitting && file && (
            <div className="mt-3" aria-live="polite">
              <div className="h-2 w-full overflow-hidden rounded-full bg-ink-200 dark:bg-ink-800">
                <div
                  className="h-full rounded-full bg-accent-600 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-ink-500">Uploading… {progress}%</p>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
