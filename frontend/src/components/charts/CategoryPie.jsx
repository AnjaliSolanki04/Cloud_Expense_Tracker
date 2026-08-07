/**
 * Doughnut chart: spend share per category.
 */
import { Doughnut } from 'react-chartjs-2';
import { chartPalette } from './chartSetup';
import { useCurrency } from '../../context/CurrencyContext';
import { useAccent } from '../../context/AccentContext';

export default function CategoryPie({ data }) {
  // Values arrive in the base currency; convert so the chart matches the cards.
  const { fmtRaw, convert } = useCurrency();
  // Re-read the palette when the accent changes so the chart recolours.
  const { accent } = useAccent();
  const colors = chartPalette(accent);

  if (!data?.length) {
    return <p className="py-10 text-center text-sm text-ink-400">No category data yet</p>;
  }

  const chartData = {
    labels: data.map((d) => d.category),
    datasets: [
      {
        data: data.map((d) => convert(d.total)),
        backgroundColor: colors,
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
      tooltip: {
        // ctx.parsed is already converted, so format without converting again.
        callbacks: { label: (ctx) => ` ${ctx.label}: ${fmtRaw(ctx.parsed)}` },
      },
    },
  };

  return (
    <div className="h-72">
      <Doughnut data={chartData} options={options} />
    </div>
  );
}
