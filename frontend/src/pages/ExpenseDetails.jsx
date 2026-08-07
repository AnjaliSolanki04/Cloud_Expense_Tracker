/**
 * Expense details: full record, receipt preview/download, edit & delete.
 */
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { expenseApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCurrency } from '../context/CurrencyContext';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { SkeletonCard } from '../components/ui/Skeleton';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { formatDate, formatDateTime, formatBytes } from '../utils/format';
import Icon from '../components/ui/Icon';

export default function ExpenseDetails() {
  const { id } = useParams();
  const [expense, setExpense] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { user } = useAuth();
  const toast = useToast();
  const { fmt } = useCurrency();
  const navigate = useNavigate();

  useDocumentTitle(expense?.title || 'Expense');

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

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await expenseApi.remove(id);
      toast.success('Expense deleted');
      navigate('/expenses');
    } catch (err) {
      toast.error(err.message);
      setDeleting(false);
    }
  };

  if (loading) return <SkeletonCard lines={8} />;
  if (!expense) return null;

  const isImage = expense.receipt?.mimeType?.startsWith('image/');

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/expenses" className="text-sm text-ink-500 hover:underline">← Back to expenses</Link>
          <h1 className="mt-1 text-2xl font-bold">{expense.title}</h1>
        </div>
        <div className="flex gap-2">
          <Link to={`/expenses/${id}/edit`} className="rounded-lg border border-ink-300 px-4 py-2 text-sm font-semibold hover:bg-ink-50 dark:border-ink-700 dark:hover:bg-ink-800">
            Edit
          </Link>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            Delete
          </Button>
        </div>
      </div>

      <div className="card">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm text-ink-500">Amount</p>
            <p className="text-3xl font-bold">{fmt(expense.amount)}</p>
          </div>
          <div className="flex flex-wrap items-start gap-2 sm:justify-end">
            <Badge>{expense.category}</Badge>
            <Badge>{expense.paymentMethod}</Badge>
          </div>
          <div>
            <p className="text-sm text-ink-500">Date</p>
            <p className="font-medium">{formatDate(expense.date)}</p>
          </div>
          <div>
            <p className="text-sm text-ink-500">Added</p>
            <p className="font-medium">{formatDateTime(expense.createdAt)}</p>
          </div>
          {expense.description && (
            <div className="sm:col-span-2">
              <p className="text-sm text-ink-500">Description</p>
              <p>{expense.description}</p>
            </div>
          )}
          {expense.notes && (
            <div className="sm:col-span-2">
              <p className="text-sm text-ink-500">Notes</p>
              <p className="whitespace-pre-wrap">{expense.notes}</p>
            </div>
          )}
          {expense.tags?.length > 0 && (
            <div className="sm:col-span-2">
              <p className="mb-1 text-sm text-ink-500">Tags</p>
              <div className="flex flex-wrap gap-1.5">
                {expense.tags.map((tag) => (
                  <Badge key={tag}>#{tag}</Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Receipt */}
      <div className="card">
        <h2 className="mb-3 font-semibold">Receipt</h2>
        {expense.receipt ? (
          <div className="space-y-3">
            {isImage && expense.receipt.url && (
              <img
                src={expense.receipt.url}
                alt={`Receipt for ${expense.title}`}
                className="max-h-96 w-full rounded-xl object-contain bg-ink-100 dark:bg-ink-800"
              />
            )}
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <Icon name="receipt" size="md" />
              <span className="font-medium">{expense.receipt.originalName}</span>
              <span className="text-ink-400">{formatBytes(expense.receipt.size)}</span>
              {expense.receipt.url && (
                <a
                  href={expense.receipt.url}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto font-semibold text-accent-600 hover:underline dark:text-accent-400"
                >
                  {isImage ? 'Open full size' : 'View / download PDF'} ↗
                </a>
              )}
            </div>
            <p className="text-xs text-ink-400">
              Stored securely in AWS S3 · link expires after 1 hour, refresh the page for a new one.
            </p>
          </div>
        ) : (
          <p className="text-sm text-ink-500">
            No receipt attached.{' '}
            <Link to={`/expenses/${id}/edit`} className="font-medium text-accent-600 hover:underline dark:text-accent-400">
              Upload one
            </Link>
          </p>
        )}
      </div>

      <Modal
        open={confirmOpen}
        title="Delete this expense?"
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setConfirmOpen(false)}
      >
        “{expense.title}” and its receipt will be permanently removed. This cannot be undone.
      </Modal>
    </div>
  );
}
