/**
 * Category / status pill.
 *
 * Colour is derived deterministically from the label, so a category always
 * gets the same hue without maintaining a hard-coded map. Tones are muted
 * (soft tint + readable text) rather than solid fills, so a table full of
 * badges stays calm.
 */
const TONES = [
  'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  'bg-rose-500/10 text-rose-700 dark:text-rose-300',
  'bg-sky-500/10 text-sky-700 dark:text-sky-300',
  'bg-violet-500/10 text-violet-700 dark:text-violet-300',
  'bg-teal-500/10 text-teal-700 dark:text-teal-300',
  'bg-orange-500/10 text-orange-700 dark:text-orange-300',
];

// Cheap deterministic hash so the same text always maps to the same tone.
const hash = (text) => [...String(text)].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

export default function Badge({ children, tone, className = '' }) {
  const colour = tone || TONES[hash(children) % TONES.length];
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[12px] font-medium ${colour} ${className}`}
    >
      {children}
    </span>
  );
}
