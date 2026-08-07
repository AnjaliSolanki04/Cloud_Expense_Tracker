/**
 * Sparkline bar chart that sits inside a metric tile.
 *
 * Rendered as plain divs rather than a charting library: at this size a
 * canvas chart costs more than it gives, and CSS gradients let each bar
 * fade downward the way the reference design does.
 *
 * The most recent bar is highlighted at full accent; earlier bars are
 * muted, so the eye lands on "now" without a legend explaining it.
 */
export default function MiniBars({
  data = [],
  labels = [],
  height = 44,
  highlightLast = true,
  tone = 'accent',
}) {
  if (!data.length) {
    return <div style={{ height }} aria-hidden />;
  }

  const max = Math.max(...data, 1);

  const FILLS = {
    accent: {
      active: 'linear-gradient(to bottom, rgb(var(--accent-400)), rgb(var(--accent-600) / 0.35))',
      muted: 'linear-gradient(to bottom, rgb(var(--accent-500) / 0.45), rgb(var(--accent-500) / 0.08))',
    },
    positive: {
      active: 'linear-gradient(to bottom, #34d399, rgb(5 150 105 / 0.35))',
      muted: 'linear-gradient(to bottom, rgb(16 185 129 / 0.45), rgb(16 185 129 / 0.08))',
    },
    negative: {
      active: 'linear-gradient(to bottom, #fb7185, rgb(225 29 72 / 0.35))',
      muted: 'linear-gradient(to bottom, rgb(244 63 94 / 0.45), rgb(244 63 94 / 0.08))',
    },
    neutral: {
      active: 'linear-gradient(to bottom, rgb(113 113 122), rgb(113 113 122 / 0.3))',
      muted: 'linear-gradient(to bottom, rgb(113 113 122 / 0.35), rgb(113 113 122 / 0.06))',
    },
  }[tone];

  return (
    <div className="flex items-end gap-[3px]" style={{ height }} aria-hidden>
      {data.map((value, i) => {
        const isLast = highlightLast && i === data.length - 1;
        // Floor at 8% so a zero month still shows a visible tick.
        const pct = Math.max(8, (value / max) * 100);
        return (
          <div key={i} className="group/bar relative flex-1" style={{ height: '100%' }}>
            <div
              className="absolute bottom-0 w-full rounded-[2px] transition-all duration-500"
              style={{
                height: `${pct}%`,
                backgroundImage: isLast ? FILLS.active : FILLS.muted,
              }}
              title={labels[i] ? `${labels[i]}` : undefined}
            />
          </div>
        );
      })}
    </div>
  );
}
