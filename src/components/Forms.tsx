'use client';
// Shared enquiry form (FR-ENQ-10): contact details, organisation, role, country, message,
// structured extra fields, consent record and a honeypot. Submissions go to the in-memory
// admin enquiry inbox (ADM-18) with a unique reference (FR-ENQ-11).
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from '@/lib/router';
import { useStore } from '@/lib/store';
import { validateEnquiry, type EnquiryErrors } from '@/lib/validation';
import type { EnquiryType } from '@/data/admin';

export interface ExtraField { name: string; label: string; type?: 'text' | 'select' | 'textarea' | 'number'; options?: string[]; required?: boolean; placeholder?: string }

const COUNTRIES = ['United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Kuwait', 'Bahrain', 'Oman', 'Egypt', 'Morocco', 'Nigeria', 'Kenya', 'South Africa', 'Other'];

export function EnquiryForm({ type, related, title, intro, extra, disclosure, submitLabel, marketplace, compact, referral }: {
  type: EnquiryType; related?: string; title?: string; intro?: ReactNode; extra?: ExtraField[]; disclosure?: ReactNode;
  submitLabel?: string; marketplace?: boolean; compact?: boolean;
  /** Text of the third-party consent (e.g. passing details to Olmec or to a lister). */
  referral?: string;
}) {
  const { addEnquiry } = useStore();
  const [done, setDone] = useState<{ ref: string; newsletter: boolean } | null>(null);
  const [errors, setErrors] = useState<EnquiryErrors & { extra?: string }>({});
  const thirdParty = referral ?? (disclosure ? 'I agree that EduBI may pass my details to the party described above.' : marketplace ? 'I agree that EduBI may forward my enquiry to the lister.' : undefined);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? '');
    const res = validateEnquiry({
      name: get('name'), email: get('email'), organisation: get('organisation'), role: get('role'), message: get('message'),
      consent: f.get('consent') === 'on', honeypot: get('website'),
    });
    if (res.spam) { setDone({ ref: 'Received', newsletter: false }); return; }
    const missingExtra = (extra ?? []).filter((x) => x.required && !get(x.name)).map((x) => x.label);
    const errs: EnquiryErrors & { extra?: string } = { ...res.errors };
    if (missingExtra.length) errs.extra = `Please complete: ${missingExtra.join(', ')}.`;
    if (thirdParty && f.get('thirdParty') !== 'on' && type === 'Advisory request') errs.extra = (errs.extra ? errs.extra + ' ' : '') + 'Advisory requests need consent to refer your details to Olmec.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const fields: Record<string, string> = {};
    (extra ?? []).forEach((x) => { const v = get(x.name); if (v) fields[x.name] = v; });
    const newsletter = f.get('newsletter') === 'on';
    const ref = addEnquiry({
      type, related, fields,
      name: get('name'), organisation: get('organisation'), role: get('role'), email: get('email'), country: get('country') || 'Not given',
      message: get('message'),
      consents: { dataProcessing: true, newsletter, thirdPartyReferral: f.get('thirdParty') === 'on' },
    });
    setDone({ ref, newsletter });
  };

  if (done) {
    return (
      <div className="confirm" role="status">
        <h3>Thank you. Your reference is {done.ref}</h3>
        <p className="small" style={{ marginBottom: 8 }}>
          In the live product you would receive an acknowledgement email within 2 minutes, and our team responds within 2 working days.
          {done.newsletter && ' You also asked for the newsletter; you would receive a confirmation email first (double opt-in).'}
          {' '}This prototype sends nothing. Your submission, with its consent record, is in the <Link to="/admin/enquiries"><b>admin enquiry inbox</b></Link> for this browser tab.
        </p>
        <button className="btn btn-ghost btn-sm" onClick={() => setDone(null)}>Submit another</button>
      </div>
    );
  }

  const err = (k: keyof EnquiryErrors) => errors[k] && <span className="field-error">{errors[k]}</span>;
  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      {title && <h3 style={{ fontSize: 17 }}>{title}</h3>}
      {intro && <div className="small muted">{intro}</div>}
      <div className="two">
        <label className="field">Full name<input name="name" autoComplete="name" aria-invalid={!!errors.name} />{err('name')}</label>
        <label className="field">Work email<input name="email" type="email" autoComplete="email" aria-invalid={!!errors.email} />{err('email')}</label>
      </div>
      <div className="two">
        <label className="field">Organisation<input name="organisation" autoComplete="organization" aria-invalid={!!errors.organisation} />{err('organisation')}</label>
        <label className="field">Role<input name="role" autoComplete="organization-title" aria-invalid={!!errors.role} />{err('role')}</label>
      </div>
      {!compact && (
        <label className="field">Country
          <select name="country" defaultValue="">
            <option value="">Select a country</option>
            {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      )}
      {(extra ?? []).length > 0 && (
        <div className="two">
          {extra!.map((x) => (
            <label key={x.name} className="field" style={x.type === 'textarea' ? { gridColumn: '1 / -1' } : undefined}>{x.label}{x.required ? ' *' : ''}
              {x.type === 'select' ? (
                <select name={x.name} defaultValue="">
                  <option value="">Select</option>
                  {x.options!.map((o) => <option key={o}>{o}</option>)}
                </select>
              ) : x.type === 'textarea' ? (
                <textarea name={x.name} placeholder={x.placeholder} />
              ) : (
                <input name={x.name} type={x.type ?? 'text'} placeholder={x.placeholder} />
              )}
            </label>
          ))}
        </div>
      )}
      <label className="field">Message<textarea name="message" placeholder="Tell us what you are looking for" aria-invalid={!!errors.message} />{err('message')}</label>
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden />
      {disclosure && <div className="notice warn small">{disclosure}</div>}
      {marketplace && (
        <div className="notice small">
          Marketplace disclaimer: information is supplied by the lister or a public source. It is not investment advice and not an offer of securities.
        </div>
      )}
      <fieldset className="consents">
        <legend className="small muted">Consent (recorded with wording version consent-v1)</legend>
        <label className="check"><input type="checkbox" name="consent" /> I agree that EduBI may store these details and contact me about this enquiry (required).</label>
        {err('consent')}
        {thirdParty && <label className="check"><input type="checkbox" name="thirdParty" /> {thirdParty}</label>}
        <label className="check"><input type="checkbox" name="newsletter" /> Send me the weekly EduBI newsletter (optional, separate consent).</label>
      </fieldset>
      {errors.extra && <span className="field-error">{errors.extra}</span>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button className="btn btn-accent" type="submit">{submitLabel ?? 'Send enquiry'}</button>
        <span className="small muted">We respond within 2 working days.</span>
      </div>
    </form>
  );
}
