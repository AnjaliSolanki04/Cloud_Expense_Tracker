/**
 * Bar chart: total spend per month (trailing months).
 */
import { Bar } from 'react-chartjs-2';
import { accentColor } from './chartSetup';
import { monthLabel } from '../../utils/format';
import { useCurrency } from '../../context/CurrencyContext';
import { useAccent } from '../../context/AccentContext';

export default function MonthlyBar({ data }) {
  const { fmtRaw, convert } = useCurrency();
  // Re-render with the new palette when the accent changes.
  useAccent();

  if (!data?.length) {
    return <p className="py-10 text-center text-sm text-ink-400">No monthly data yet</p>;
  }

  const chartData = {
    labels: data.map(monthLabel),
    datasets: [
      {
        label: 'Spend',
        data: data.map((d) => convert(d.total)),
        backgroundColor: accentColor(500),
        borderRadius: 8,
        maxBarThickness: 42,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: (ctx) => ` ${fmtRaw(ctx.parsed.y)}` } },
    },
    scales: {
      y: { beginAtZero: true, ticks: { callback: (v) => fmtRaw(v, { maximumFractionDigits: 0 }) } },
      x: { grid: { display: false } },
    },
  };

  return (
    <div className="h-72">
      <Bar data={chartData} options={options} />
    </div>
  );
}
