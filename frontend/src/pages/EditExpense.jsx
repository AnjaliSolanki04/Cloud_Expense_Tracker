/**
 * Edit page: loads the expense, reuses ExpenseForm for fields, and offers
 * receipt replace/delete as separate actions (receipt operations hit their
 * own endpoints so field edits and file changes stay independent).
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { expenseApi } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import ExpenseForm from '../components/expenses/ExpenseForm';
import Button from '../components/ui/Button';
import { SkeletonCard } from '../components/ui/Skeleton';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { formatBytes } from '../utils/format';
import Icon from '../components/ui/Icon';

export default function EditExpense() {
  useDocumentTitle('Edit expense');
  const { id } = useParams();
  const [expense, setExpense] = useState(null);
  const [loading, setLoading] = useState(true);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    expenseApi
      .get(id)
      .then(setExpense)
      .catch((err) => {
        toast.error(err.message);
        navigate('/expenses');
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleSubmit = async (payload) => {
    try {
      await expenseApi.update(id, payload);
      toast.success('Expense updated');
      navigate(`/expenses/${id}`);
    } catch (err) {
      toast.error(err.errors?.[0]?.message || err.message);
    }
  };

  const handleReceiptReplace = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptBusy(true);
    setProgress(0);
    try {
      const updated = await expenseApi.uploadReceipt(id, file, (evt) => {
        if (evt.total) setProgress(Math.round((evt.loaded / evt.total) * 100));
      });
      setExpense(updated);
      toast.success('Receipt uploaded');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setReceiptBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleReceiptDelete = async () => {
    setReceiptBusy(true);
    try {
      const updated = await expenseApi.removeReceipt(id);
      setExpense(updated);
      toast.success('Receipt removed');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setReceiptBusy(false);
    }
  };

  if (loading) return <SkeletonCard lines={8} />;
  if (!expense) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Edit expense</h1>

      <ExpenseForm initial={expense} submitLabel="Save changes" showReceipt={false} onSubmit={handleSubmit} />

      {/* Receipt management */}
      <div className="card space-y-3">
        <h2 className="font-semibold">Receipt</h2>
        {expense.receipt ? (
          <div className="flex flex-wrap items-center gap-3">
            <Icon name="receipt" size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{expense.receipt.originalName}</p>
              <p className="text-xs text-ink-500">{formatBytes(expense.receipt.size)}</p>
            </div>
            {expense.receipt.url && (
              <a href={expense.receipt.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-accent-600 hover:underline dark:text-accent-400">
                View
              </a>
            )}
            <Button variant="danger" loading={receiptBusy} onClick={handleReceiptDelete}>
              Delete receipt
            </Button>
          </div>
        ) : (
          <p className="text-sm text-ink-500">No receipt attached.</p>
        )}

        <div>
          <label className="label" htmlFor="replace-receipt">
            {expense.receipt ? 'Replace receipt' : 'Upload receipt'}
          </label>
          <input
            id="replace-receipt"
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            disabled={receiptBusy}
            onChange={handleReceiptReplace}
            className="block w-full text-sm text-ink-500 file:mr-3 file:rounded-lg file:border-0 file:bg-accent-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-accent-700 hover:file:bg-accent-100 dark:file:bg-ink-800 dark:file:text-accent-300"
          />
          {receiptBusy && (
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-ink-200 dark:bg-ink-800">
              <div className="h-full rounded-full bg-accent-600 transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
