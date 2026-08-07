/**
 * Grouped bar chart: income vs spending per month.
 * The single clearest "am I living within my means?" visual.
 */
import { Bar } from 'react-chartjs-2';
import { accentColor } from './chartSetup';
import { monthLabel } from '../../utils/format';
import { useCurrency } from '../../context/CurrencyContext';
import { useAccent } from '../../context/AccentContext';

export default function IncomeExpenseBar({ incomeTrend = [], expenseTrend = [] }) {
  const { fmtRaw, convert } = useCurrency();
  // Re-render with the new palette when the accent changes.
  useAccent();

  // Union of months present in either series, so a month with income but no
  // spending (or vice versa) still gets a column.
  const keys = new Map();
  for (const row of [...incomeTrend, ...expenseTrend]) {
    keys.set(`${row.year}-${String(row.month).padStart(2, '0')}`, { year: row.year, month: row.month });
  }
  const months = [...keys.entries()].sort(([a], [b]) => a.localeCompare(b));

  if (months.length === 0) {
    return <p className="py-10 text-center text-sm text-ink-400">No data for the last 6 months yet</p>;
  }

  const lookup = (trend, year, month) =>
    convert(trend.find((r) => r.year === year && r.month === month)?.total || 0);

  const chartData = {
    labels: months.map(([, m]) => monthLabel(m)),
    datasets: [
      {
        label: 'Income',
        data: months.map(([, m]) => lookup(incomeTrend, m.year, m.month)),
        backgroundColor: '#10b981',
        borderRadius: 6,
        maxBarThickness: 28,
      },
      {
        label: 'Spending',
        data: months.map(([, m]) => lookup(expenseTrend, m.year, m.month)),
        backgroundColor: accentColor(500),
        borderRadius: 6,
        maxBarThickness: 28,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { boxWidth: 12, padding: 12 } },
      tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${fmtRaw(ctx.parsed.y)}` } },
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
