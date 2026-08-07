/**
 * Contact page - demo form (no backend endpoint by design; states so
 * clearly instead of pretending to send).
 */
import { useState } from 'react';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { useToast } from '../context/ToastContext';
import useDocumentTitle from '../hooks/useDocumentTitle';

export default function Contact() {
  useDocumentTitle('Contact');
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const toast = useToast();

  const handleSubmit = (e) => {
    e.preventDefault();
    // Demo project: no mail service is wired up. Acknowledge locally.
    toast.info('Thanks! This demo form does not send emails — reach out via the details below.');
    setForm({ name: '', email: '', message: '' });
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-bold">Contact us</h1>
      <p className="mt-2 text-ink-500 dark:text-ink-400">
        Questions about the project, the architecture, or the code? Get in touch.
      </p>

      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <form onSubmit={handleSubmit} className="card space-y-4">
          <Input id="c-name" label="Your name" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <Input id="c-email" label="Email" type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          <div>
            <label htmlFor="c-message" className="label">Message</label>
            <textarea id="c-message" rows={5} required className="input" value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} />
          </div>
          <Button type="submit">Send message</Button>
          <p className="text-xs text-ink-400">Demo form — messages are not actually sent.</p>
        </form>

        <div className="space-y-4">
          <div className="card">
            <h2 className="font-semibold">Email</h2>
            <p className="mt-1 text-sm text-ink-500">mehtavansh6626@gmail.com</p>
          </div>
          <div className="card">
            <h2 className="font-semibold">Project</h2>
            <p className="mt-1 text-sm text-ink-500">
              CloudLedger is an open portfolio project — the full source, architecture docs, and
              deployment guides live in the repository.
            </p>
          </div>
          <div className="card">
            <h2 className="font-semibold">Response time</h2>
            <p className="mt-1 text-sm text-ink-500">Usually within 1–2 business days.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
