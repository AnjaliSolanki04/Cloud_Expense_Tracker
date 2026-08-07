import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { expenseApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ExpenseForm from '../components/expenses/ExpenseForm';
import ReceiptScanner from '../components/expenses/ReceiptScanner';
import useDocumentTitle from '../hooks/useDocumentTitle';

export default function AddExpense() {
  useDocumentTitle('Add expense');
  // Fields extracted by the scanner, fed into the form as initial values.
  const [scanned, setScanned] = useState(null);
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const handleSubmit = async (payload, file, onProgress) => {
    try {
      // If the bill was scanned and no other file was picked, store the
      // scanned image itself as the receipt.
      const receiptFile = file || scanned?.file || null;
      const expense = await expenseApi.create(payload, receiptFile, onProgress);
      toast.success('Expense added');
      navigate(`/expenses/${expense._id}`);
    } catch (err) {
      toast.error(err.errors?.[0]?.message || err.message);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Add expense</h1>

      <ReceiptScanner currency={user?.currency} onScanned={setScanned} />

      <ExpenseForm
        // Remounts the form with the scanned values as defaults.
        key={scanned ? `scan-${scanned.title}-${scanned.amount}` : 'blank'}
        initial={scanned}
        submitLabel="Add expense"
        onSubmit={handleSubmit}
      />
    </div>
  );
}
