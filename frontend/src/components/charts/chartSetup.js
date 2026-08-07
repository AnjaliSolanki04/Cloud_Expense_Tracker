/**
 * Chart.js global registration - imported once by each chart component.
 * Registering only the pieces we use keeps the bundle lean.
 */
import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
  Filler
);

/**
 * Reads an accent step from the live CSS custom properties.
 * Chart.js draws to canvas and can't use Tailwind classes, so charts have
 * to resolve the current accent themselves.
 */
export function accentColor(step = 500, alpha = 1) {
  if (typeof window === 'undefined') return '#6a5df6';
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(`--accent-${step}`)
    .trim();
  if (!raw) return '#6a5df6';
  return alpha === 1 ? `rgb(${raw})` : `rgb(${raw} / ${alpha})`;
}

/**
 * Category palette. The first entry follows the user's accent so charts
 * feel part of the chosen theme; the rest are fixed, evenly-spaced hues
 * chosen to stay distinguishable in both light and dark mode.
 */
export function chartPalette() {
  return [
    accentColor(500),
    '#22c55e', '#f59e0b', '#ef4444', '#0ea5e9',
    '#a855f7', '#14b8a6', '#f97316', '#ec4899', '#84cc16',
    '#64748b', '#eab308', '#06b6d4',
  ];
}

/** Static fallback kept for any non-reactive usage. */
export const CHART_COLORS = [
  '#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#0ea5e9',
  '#a855f7', '#14b8a6', '#f97316', '#ec4899', '#84cc16',
  '#64748b', '#eab308', '#06b6d4',
];
