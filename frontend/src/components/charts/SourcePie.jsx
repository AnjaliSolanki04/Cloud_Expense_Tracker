/**
 * Doughnut chart: income share per source.
 * Green-leaning palette so income reads differently from expense charts.
 */
import { Doughnut } from 'react-chartjs-2';
import './chartSetup';
import { useCurrency } from '../../context/CurrencyContext';

const INCOME_COLORS = [
  '#10b981', '#22c55e', '#84cc16', '#14b8a6', '#06b6d4',
  '#0ea5e9', '#6366f1', '#a855f7', '#f59e0b', '#64748b',
];

export default function SourcePie({ data }) {
  const { fmtRaw, convert } = useCurrency();

  if (!data?.length) {
    return <p className="py-10 text-center text-sm text-ink-400">No income recorded yet</p>;
  }

  const chartData = {
    labels: data.map((d) => d.source),
    datasets: [
      {
        data: data.map((d) => convert(d.total)),
        backgroundColor: INCOME_COLORS,
        borderWidth: 0,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '62%',
    plugins: {
      legend: { position: 'bottom', labels: { boxWidth: 12, padding: 12 } },
      tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${fmtRaw(ctx.parsed)}` } },
    },
  };

  return (
    <div className="h-72">
      <Doughnut data={chartData} options={options} />
    </div>
  );
}
