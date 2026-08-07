/**
 * Line chart: spending trend over months (area-filled).
 */
import { Line } from 'react-chartjs-2';
import { accentColor } from './chartSetup';
import { monthLabel } from '../../utils/format';
import { useCurrency } from '../../context/CurrencyContext';
import { useAccent } from '../../context/AccentContext';

export default function TrendLine({ data }) {
  const { fmtRaw, convert } = useCurrency();
  // Re-render with the new palette when the accent changes.
  useAccent();

  if (!data?.length) {
    return <p className="py-10 text-center text-sm text-ink-400">No trend data yet</p>;
  }

  const chartData = {
    labels: data.map(monthLabel),
    datasets: [
      {
        label: 'Spend',
        data: data.map((d) => convert(d.total)),
        borderColor: accentColor(500),
        backgroundColor: accentColor(500, 0.14),
        fill: true,
        tension: 0.35,
        pointRadius: 4,
        pointBackgroundColor: accentColor(500),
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
      <Line data={chartData} options={options} />
    </div>
  );
}
