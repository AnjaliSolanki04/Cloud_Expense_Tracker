/**
 * Marketing landing page.
 *
 * Restrained by design: one accent colour, generous whitespace, real UI
 * shown rather than described, and no decorative gradients competing with
 * the message.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/ui/Icon';
import useDocumentTitle from '../hooks/useDocumentTitle';

const FEATURES = [
  { icon: 'camera', title: 'Scan any bill', text: 'Photograph a receipt and the shop, amount, and date are read automatically. No typing.' },
  { icon: 'upload', title: 'Import statements', text: 'Drop in a CSV, Excel, or PDF bank statement and every transaction is categorised for you.' },
  { icon: 'repeat', title: 'Autopay', text: 'Schedule rent, EMIs, and subscriptions. Fixed amounts post themselves; variable bills wait for your nod.' },
  { icon: 'income', title: 'Income-aware budgets', text: 'Your budget follows what you actually earned this month — not a number you guessed in January.' },
  { icon: 'chart', title: 'Analytics that answer things', text: 'Category, trend, and income-vs-spending views that tell you where the money went.' },
  { icon: 'globe', title: 'Ten currencies, live rates', text: 'Switch currency and every figure converts at today’s rate — reports and exports included.' },
];

const STEPS = [
  { n: '01', title: 'Add what you earn', text: 'Log salary, freelance work, or any other income. This becomes your budget for the month.' },
  { n: '02', title: 'Capture what you spend', text: 'Snap a bill, import a statement, or type it in. Everything lands in one place.' },
  { n: '03', title: 'See where you stand', text: 'A live balance, category breakdowns, and reports you can hand to an accountant.' },
];

const FAQS = [
  { q: 'Is CloudLedger free?', a: 'Yes. This is a portfolio project and every feature is unlocked — expenses, income, receipts, autopay, analytics, and exports.' },
  { q: 'Where are my receipts stored?', a: 'In a private Amazon S3 bucket, encrypted at rest. Files are only reachable through signed links that expire after an hour.' },
  { q: 'Can anyone else see my data?', a: 'No. Every database query is scoped to your account, and every API route requires your own token.' },
  { q: 'Does the bill scanner really work?', a: 'It reads text from photos and PDFs, then picks out the labelled total, date, and merchant. Everything is shown in an editable form before saving, so you always get the final say.' },
  { q: 'Can I get my data out?', a: 'Any report can be downloaded as a formatted PDF or a sectioned CSV, at any time.' },
];

function Faq({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-ink-200 dark:border-ink-800">
      <button
        className="flex w-full items-center justify-between gap-4 py-4 text-left"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className="text-[15px] font-medium">{q}</span>
        <Icon
          name="chevronDown"
          size="sm"
          className={`shrink-0 text-ink-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <div className={`grid transition-all duration-200 ${open ? 'grid-rows-[1fr] pb-4' : 'grid-rows-[0fr]'}`}>
        <p className="overflow-hidden text-sm leading-relaxed muted">{a}</p>
      </div>
    </div>
  );
}

/** Static mock of the real dashboard - shows the product without a screenshot. */
function AppPreview() {
  const bars = [38, 62, 45, 78, 56, 88, 70, 96, 64, 82, 52, 74];
  return (
    <div className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-pop dark:border-ink-800 dark:bg-ink-900">
      {/* Window chrome */}
      <div className="flex items-center gap-1.5 border-b border-ink-200 px-4 py-3 dark:border-ink-800">
        <span className="h-2.5 w-2.5 rounded-full bg-ink-200 dark:bg-ink-700" />
        <span className="h-2.5 w-2.5 rounded-full bg-ink-200 dark:bg-ink-700" />
        <span className="h-2.5 w-2.5 rounded-full bg-ink-200 dark:bg-ink-700" />
        <span className="ml-3 text-xs muted">Dashboard</span>
      </div>

      <div className="space-y-4 bg-ink-50 p-4 dark:bg-ink-950/50">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Income', value: '₹1,00,000', tone: 'text-positive-600 dark:text-positive-400' },
            { label: 'Spent', value: '₹34,299', tone: '' },
            { label: 'Balance', value: '₹65,701', tone: 'text-positive-600 dark:text-positive-400' },
            { label: 'Top category', value: 'Housing', tone: '' },
          ].map((c) => (
            <div key={c.label} className="rounded-xl border border-ink-200 bg-white p-3 dark:border-ink-800 dark:bg-ink-900">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">{c.label}</p>
              <p className={`tabular mt-1.5 text-sm font-semibold ${c.tone}`}>{c.value}</p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-ink-200 bg-white p-4 dark:border-ink-800 dark:bg-ink-900">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-medium">Income vs spending</p>
            <div className="flex items-center gap-3 text-[10px] muted">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-positive-500" />Income</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-accent-500" />Spending</span>
            </div>
          </div>
          <div className="flex h-24 items-end gap-1.5" aria-hidden>
            {bars.map((h, i) => (
              <div key={i} className="flex flex-1 items-end gap-0.5">
                <div className="flex-1 rounded-t bg-positive-500/80" style={{ height: `${h}%` }} />
                <div className="flex-1 rounded-t bg-accent-500/80" style={{ height: `${Math.max(12, h - 22)}%` }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  useDocumentTitle('');

  return (
    <div>
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden">
        {/* Single soft radial wash instead of a full-bleed gradient. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-40 h-[420px] opacity-[0.14] dark:opacity-[0.18]"
          style={{ background: 'radial-gradient(50% 60% at 50% 40%, #5a3fea 0%, transparent 70%)' }}
        />
        <div className="relative mx-auto max-w-4xl px-4 pb-16 pt-16 text-center sm:px-6 sm:pt-24">
          <Link
            to="/features"
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-ink-200 bg-white/80 py-1 pl-1 pr-3 text-xs backdrop-blur transition hover:border-ink-300 dark:border-ink-800 dark:bg-ink-900/80"
          >
            <span className="rounded-full bg-accent-600 px-2 py-0.5 text-[11px] font-medium text-white">New</span>
            <span className="muted">Scan a paper bill and we'll read it for you</span>
            <Icon name="arrowRight" size="xs" className="text-ink-400" />
          </Link>

          <h1 className="text-4xl font-semibold sm:text-5xl lg:text-6xl">
            Know where your money
            <br className="hidden sm:block" /> actually goes
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed muted sm:text-lg">
            CloudLedger replaces the spreadsheet: scan bills, import statements, track income, and
            get reports worth sending — all in one place.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/register"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent-600 px-6 text-sm font-medium text-white transition hover:bg-accent-700"
            >
              Start free
              <Icon name="arrowRight" size="sm" />
            </Link>
            <Link
              to="/login"
              className="inline-flex h-11 items-center rounded-lg border border-ink-200 bg-white px-6 text-sm font-medium transition hover:border-ink-300 hover:bg-ink-50 dark:border-ink-700 dark:bg-ink-900 dark:hover:bg-ink-800"
            >
              Try the demo
            </Link>
          </div>
          <p className="mt-4 text-xs muted">No credit card · Free forever</p>
        </div>

        <div className="mx-auto max-w-4xl px-4 pb-20 sm:px-6">
          <AppPreview />
        </div>
      </section>

      {/* ---------- Features ---------- */}
      <section className="border-t border-ink-200 py-20 dark:border-ink-800">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="eyebrow">Features</p>
            <h2 className="mt-2 text-3xl font-semibold">Built for how people actually track money</h2>
            <p className="mt-3 text-[15px] muted">
              Less data entry, more understanding. Every feature exists to remove a step you'd
              otherwise do by hand.
            </p>
          </div>

          <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title}>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-500/10 text-accent-600 dark:text-accent-400">
                  <Icon name={f.icon} size="md" />
                </span>
                <h3 className="mt-4 text-[15px] font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed muted">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="border-t border-ink-200 bg-white py-20 dark:border-ink-800 dark:bg-ink-900/40">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="eyebrow">How it works</p>
            <h2 className="mt-2 text-3xl font-semibold">Three steps, then it runs itself</h2>
          </div>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="relative">
                <span className="tabular text-sm font-semibold text-accent-600 dark:text-accent-400">{s.n}</span>
                <h3 className="mt-3 text-[15px] font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed muted">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Architecture ---------- */}
      <section className="border-t border-ink-200 py-20 dark:border-ink-800">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="eyebrow">Under the hood</p>
              <h2 className="mt-2 text-3xl font-semibold">Real cloud architecture</h2>
              <p className="mt-3 text-[15px] leading-relaxed muted">
                A layered Express API, MongoDB Atlas for data, and a private S3 bucket for receipts —
                deployed the way a production service would be.
              </p>
              <ul className="mt-7 space-y-3.5">
                {[
                  ['lock', 'Passwords hashed with bcrypt, sessions signed with JWT'],
                  ['shield', 'Private bucket, encrypted at rest, links that expire in an hour'],
                  ['globe', 'Static frontend on a CDN, stateless API that scales horizontally'],
                  ['check', 'Every input validated at the boundary and again at the schema'],
                ].map(([icon, text]) => (
                  <li key={text} className="flex gap-3">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-positive-500/12 text-positive-600 dark:text-positive-400">
                      <Icon name={icon} size="xs" strokeWidth={2.25} />
                    </span>
                    <span className="text-sm muted">{text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              {[
                { name: 'React on Vercel', desc: 'Vite build served from the edge' },
                { name: 'Express API on Render', desc: 'Auth, validation, rate limiting' },
                { name: 'MongoDB Atlas', desc: 'Indexed queries and aggregations' },
                { name: 'AWS S3 + IAM', desc: 'Private receipts, signed URLs' },
              ].map((node, i, arr) => (
                <div key={node.name}>
                  <div className="flex items-center gap-3 rounded-xl border border-ink-200 bg-white p-3.5 dark:border-ink-800 dark:bg-ink-900">
                    <span className="tabular grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-ink-100 text-[11px] font-semibold text-ink-500 dark:bg-ink-800 dark:text-ink-400">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{node.name}</p>
                      <p className="text-xs muted">{node.desc}</p>
                    </div>
                  </div>
                  {i < arr.length - 1 && (
                    <div className="ml-[26px] h-2.5 w-px bg-ink-200 dark:bg-ink-800" aria-hidden />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="border-t border-ink-200 py-20 dark:border-ink-800">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <p className="eyebrow">FAQ</p>
          <h2 className="mt-2 text-3xl font-semibold">Questions</h2>
          <div className="mt-8">
            {FAQS.map((faq) => (
              <Faq key={faq.q} {...faq} />
            ))}
          </div>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="border-t border-ink-200 dark:border-ink-800">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="rounded-2xl border border-ink-200 bg-white px-6 py-14 text-center dark:border-ink-800 dark:bg-ink-900">
            <h2 className="text-3xl font-semibold">Start tracking in two minutes</h2>
            <p className="mx-auto mt-3 max-w-md text-[15px] muted">
              Create an account, add one expense, and see your dashboard come alive.
            </p>
            <Link
              to="/register"
              className="mt-7 inline-flex h-11 items-center gap-2 rounded-lg bg-accent-600 px-6 text-sm font-medium text-white transition hover:bg-accent-700"
            >
              Create your free account
              <Icon name="arrowRight" size="sm" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
