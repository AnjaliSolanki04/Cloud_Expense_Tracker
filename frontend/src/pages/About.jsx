import useDocumentTitle from '../hooks/useDocumentTitle';
import Icon from '../components/ui/Icon';

export default function About() {
  useDocumentTitle('About');
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">About CloudLedger</h1>
      <div className="mt-6 space-y-4 text-ink-600 dark:text-ink-300">
        <p>
          CloudLedger began with a familiar problem: a startup tracking every rupee in a shared Excel
          sheet — broken formulas, lost receipts, and zero visibility into where the money actually went.
        </p>
        <p>
          We built CloudLedger the way a real SaaS product is built: a layered Node.js/Express API,
          MongoDB Atlas for data, AWS S3 for receipt storage, JWT authentication, and a fast React
          frontend — all deployed to the cloud and secured end to end.
        </p>
        <p>
          This project doubles as an engineering showcase: clean architecture (controllers → services →
          repositories), professional security practices, full documentation, and a deployment pipeline
          across Vercel, Render, Atlas, and AWS.
        </p>
      </div>

      <h2 className="mt-12 text-xl font-bold">Our principles</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {[
          { icon: 'lock', title: 'Privacy first', text: 'Your data is yours. Private buckets, scoped queries, expiring links.' },
          { icon: 'sparkles', title: 'Fast by default', text: 'Indexed queries, aggregation pipelines, and a CDN-served frontend.' },
          { icon: 'shield', title: 'Built to last', text: 'Layered architecture that a team could actually maintain and extend.' },
        ].map((principle) => (
          <div key={principle.title} className="card">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-500/10 text-accent-600 dark:text-accent-400"><Icon name={principle.icon} size="md" /></span>
            <h3 className="mt-2 font-semibold">{principle.title}</h3>
            <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">{principle.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
