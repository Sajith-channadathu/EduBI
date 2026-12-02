'use client';
// Shared enquiry form (FR-ENQ-10): contact details, organisation, role, country, message,
// consent, honeypot. Submissions go to the in-memory admin enquiry inbox (ADM-18).
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from '@/lib/router';
import { useStore } from '@/lib/store';
import type { EnquiryType } from '@/data/admin';

export interface ExtraField { name: string; label: string; type?: 'text' | 'select' | 'textarea' | 'number'; options?: string[]; required?: boolean; placeholder?: string }

const COUNTRIES = ['United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Kuwait', 'Bahrain', 'Oman', 'Egypt', 'Morocco', 'Nigeria', 'Kenya', 'South Africa', 'Other'];

export function EnquiryForm({ type, related, title, intro, extra, disclosure, submitLabel, marketplace, compact }: {
  type: EnquiryType; related?: string; title?: string; intro?: ReactNode; extra?: ExtraField[]; disclosure?: ReactNode;
  submitLabel?: string; marketplace?: boolean; compact?: boolean;
}) {
  const { addEnquiry } = useStore();
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState('');

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get('website')) { setDone('EBI-ENQ-SPAM'); return; } // honeypot
    if (!f.get('consent')) { setError('Please confirm consent so we can respond.'); return; }
    const extras = (extra ?? []).map((x) => `${x.label}: ${f.get(x.name) || '—'}`).join('\n');
    const ref = addEnquiry({
      type, related,
      name: String(f.get('name')), organisation: String(f.get('organisation')), role: String(f.get('role')),
      email: String(f.get('email')), country: String(f.get('country') || 'Not given'),
      message: [String(f.get('message') || ''), extras].filter(Boolean).join('\n'),
    });
    setDone(ref);
  };

  if (done) {
    return (
      <div className="confirm" role="status">
        <h3>Thank you. Your reference is {done}</h3>
        <p className="small" style={{ marginBottom: 8 }}>
          In the live product you would receive an acknowledgement email within 2 minutes, and our team responds within 2 working days.
          This prototype sends nothing; your submission is visible only in the <Link to="/admin/enquiries"><b>admin enquiry inbox</b></Link> in this browser tab.
        </p>
        <button className="btn btn-ghost btn-sm" onClick={() => setDone(null)}>Submit another</button>
      </div>
    );
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate={false}>
      {title && <h3 style={{ fontSize: 17 }}>{title}</h3>}
      {intro && <div className="small muted">{intro}</div>}
      <div className="two">
        <label className="field">Full name<input name="name" required autoComplete="name" /></label>
        <label className="field">Work email<input name="email" type="email" required autoComplete="email" /></label>
      </div>
      <div className="two">
        <label className="field">Organisation<input name="organisation" required autoComplete="organization" /></label>
        <label className="field">Role<input name="role" required autoComplete="organization-title" /></label>
      </div>
      {!compact && (
        <label className="field">Country
          <select name="country" defaultValue="">
            <option value="" disabled>Select a country</option>
            {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      )}
      {(extra ?? []).length > 0 && (
        <div className="two">
          {extra!.map((x) => (
            <label key={x.name} className="field" style={x.type === 'textarea' ? { gridColumn: '1 / -1' } : undefined}>{x.label}
              {x.type === 'select' ? (
                <select name={x.name} required={x.required} defaultValue="">
                  <option value="" disabled>Select</option>
                  {x.options!.map((o) => <option key={o}>{o}</option>)}
                </select>
              ) : x.type === 'textarea' ? (
                <textarea name={x.name} required={x.required} placeholder={x.placeholder} />
              ) : (
                <input name={x.name} type={x.type ?? 'text'} required={x.required} placeholder={x.placeholder} />
              )}
            </label>
          ))}
        </div>
      )}
      <label className="field">Message<textarea name="message" required placeholder="Tell us what you are looking for" /></label>
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden />
      {disclosure && <div className="notice warn small">{disclosure}</div>}
      {marketplace && (
        <div className="notice small">
          Marketplace disclaimer: information is supplied by the lister or a public source. It is not investment advice and not an offer of securities.
        </div>
      )}
      <label className="check"><input type="checkbox" name="consent" /> I agree that EduBI may store these details and contact me about this enquiry{disclosure ? ', and pass them to the party described above' : ''}.</label>
      <label className="check"><input type="checkbox" name="newsletter" /> Send me the weekly EduBI newsletter (optional).</label>
      {error && <div className="small" style={{ color: 'var(--bad)' }}>{error}</div>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button className="btn btn-accent" type="submit">{submitLabel ?? 'Send enquiry'}</button>
        <span className="small muted">We respond within 2 working days.</span>
      </div>
    </form>
  );
}
