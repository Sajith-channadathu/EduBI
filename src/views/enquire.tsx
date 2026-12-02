'use client';
import { useState, type FormEvent } from 'react';
import { Link, useRoute } from '@/lib/router';
import { useStore } from '@/lib/store';
import { articleHref, getOrg } from '@/lib/graph';
import { articles } from '@/lib/repo';
import { validateNewsletter } from '@/lib/validation';
import { fmtDate } from '@/lib/format';
import { Crumbs, DemoNote, Tag } from '@/components/ui';
import { EnquiryForm } from '@/components/Forms';
import { SideBox } from '@/components/related';
import type { EnquiryType } from '@/data/admin';

const HUB: { to: string; title: string; text: string; tag: string }[] = [
  { to: '/opportunities/submit', title: 'Submit an opportunity', text: 'A school for sale, a stake, land, a building, a franchise or a partnership.', tag: 'Marketplace' },
  { to: '/opportunities/requirements/submit', title: 'Post an investor or operator requirement', text: 'Tell owners and developers what you are looking for. Published anonymised.', tag: 'Marketplace' },
  { to: '/enquire/advisory', title: 'Request advisory assistance', text: 'Feasibility, market entry, transactions, PPP bids. Referred to Olmec with your consent.', tag: 'Advisory' },
  { to: '/enquire/submit-news', title: 'Submit news, a project, deal or tender', text: 'Editors verify every submission before publishing.', tag: 'Editorial' },
  { to: '/interviews', title: 'Propose an executive interview', text: 'For senior leaders of operators, investors, developers and universities.', tag: 'Editorial' },
  { to: '/enquire/claim', title: 'Claim or add an organisation', text: 'Update your profile. Owner edits go through review.', tag: 'Directory' },
  { to: '/enquire/advertise', title: 'Advertising and sponsorship', text: 'Enquiry only during launch.', tag: 'Commercial' },
  { to: '/enquire/correction', title: 'Correction or takedown', text: 'Report an error on any page.', tag: 'Editorial' },
  { to: '/enquire/general', title: 'General business enquiry', text: 'Anything else.', tag: 'General' },
];

export function EnquireHub() {
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Submit or enquire' }]} />
      <div className="page-head"><div><h1>Submit or enquire</h1><p>Every form creates a reference number and lands in one inbox. We respond within 2 working days.</p></div></div>
      <div className="cards">
        {HUB.map((h) => (
          <Link key={h.to} to={h.to} className="card">
            <Tag tone="plain">{h.tag}</Tag>
            <h3>{h.title}</h3>
            <p className="small muted" style={{ margin: 0 }}>{h.text}</p>
            <span className="small" style={{ color: 'var(--accent-ink)', fontWeight: 600, marginTop: 'auto' }}>Open form →</span>
          </Link>
        ))}
      </div>
    </div></div>
  );
}

const FORMS: Record<string, { title: string; intro: string; type: EnquiryType; disclosure?: string; extra?: Parameters<typeof EnquiryForm>[0]['extra']; aside?: string }> = {
  advisory: {
    title: 'Request professional advisory assistance', type: 'Advisory request',
    intro: 'Feasibility studies, market entry, school development, transaction and PPP advisory, management contracts and custom research.',
    disclosure: 'Disclosure: EduBI is promoted by Olmec Consulting. Advisory requests are referred to Olmec only with your consent. EduBI coverage, rankings and data are never influenced by whether an organisation is an Olmec client.',
    extra: [
      { name: 'service', label: 'Service needed', type: 'select', required: true, options: ['Feasibility study', 'Market entry', 'Transaction advisory (buy-side)', 'Transaction advisory (sell-side)', 'PPP and tender bid support', 'Operator search', 'Custom research'] },
      { name: 'timing', label: 'Timing', type: 'select', options: ['Immediately', 'Within 3 months', '3–12 months', 'Exploring'] },
    ],
    aside: 'Referrals are tracked separately from EduBI revenue, and the conflict-of-interest policy is published.',
  },
  'submit-news': {
    title: 'Submit news, a project, a deal or a tender', type: 'Submit news or project',
    intro: 'Send an announcement, a new school or campus project, a transaction or a tender. Include a source link where possible.',
    extra: [
      { name: 'kind', label: 'What are you submitting?', type: 'select', required: true, options: ['News', 'New project', 'Project status change', 'Transaction', 'Tender'] },
      { name: 'source', label: 'Source link (optional)', placeholder: 'https://' },
    ],
  },
  advertise: { title: 'Advertising and sponsorship enquiry', type: 'Advertising', intro: 'Tell us about your goals. Sponsorship launches later; we are taking enquiries now.' },
  correction: { title: 'Report a correction or takedown', type: 'Correction or takedown', intro: 'Tell us what is wrong and, if you can, where the correct information is published. Corrections are logged and shown on the page.', extra: [{ name: 'page', label: 'Page with the error' }] },
  claim: { title: 'Claim or add an organisation', type: 'General enquiry', intro: 'Verify that you represent the organisation. Once approved, you can propose edits, which go through review.', extra: [{ name: 'orgName', label: 'Organisation name', required: true }, { name: 'website', label: 'Official website' }] },
  general: { title: 'General business enquiry', type: 'General enquiry', intro: 'Questions about EduBI, data, partnerships or anything else.' },
};

export function EnquiryPage({ kind }: { kind: string }) {
  const { query } = useRoute();
  const f = FORMS[kind] ?? FORMS.general;
  const page = query.get('page') ?? undefined;
  const org = query.get('org') ? getOrg(query.get('org')!) : undefined;
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Submit or enquire', to: '/enquire' }, { label: f.title }]} />
      <div className="page-head"><div><h1>{f.title}</h1><p>{f.intro}</p></div></div>
      <div className="grid">
        <div className="c8 panel panel-pad">
          {page && <div className="notice small" style={{ marginBottom: 14 }}>About page: <b>{page}</b></div>}
          {org && <div className="notice small" style={{ marginBottom: 14 }}>Claiming: <b>{org.name}</b></div>}
          <EnquiryForm type={f.type} related={page ?? (org ? `/org/${org.slug}` : `/enquire/${kind}`)} extra={f.extra} disclosure={f.disclosure} />
        </div>
        <aside className="c4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <SideBox title="What happens next">
            <ol className="small" style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 6 }}>
              <li>You get a reference number straight away.</li>
              <li>An acknowledgement email follows within 2 minutes (in the live product).</li>
              <li>A named owner picks it up within 1 working day.</li>
              <li>We respond within 2 working days.</li>
            </ol>
          </SideBox>
          {f.aside && <SideBox title="Independence"><p className="small muted" style={{ margin: 0 }}>{f.aside} <Link to="/enquire/general">Read the policies</Link>.</p></SideBox>}
        </aside>
      </div>
    </div></div>
  );
}

const ISSUES = [
  { date: '2026-11-30', title: 'Riyadh North breaks ground; Sandline buys into early years', items: 14 },
  { date: '2026-11-23', title: 'Saudi PPP Phase 3 opens; Calderbrook Riyadh approved', items: 12 },
  { date: '2026-11-16', title: 'Dubai school plot seeks operator; five new requirements', items: 11 },
  { date: '2026-11-09', title: 'Wadi Noor delay; Muscat PPP shortlist', items: 10 },
];

export function NewsletterPage() {
  const { addSubscriber, subscribers } = useStore();
  const [done, setDone] = useState(false);
  const [email, setEmail] = useState('');
  const [orgType, setOrgType] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<'email' | 'consent', string>>>({});
  const [prefs, setPrefs] = useState<string[]>(['UAE', 'Saudi Arabia']);
  const toggle = (p: string) => setPrefs((x) => (x.includes(p) ? x.filter((y) => y !== p) : [...x, p]));
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const v = validateNewsletter({ email, consent, markets: prefs });
    setErrors(v.errors);
    if (!v.ok) return;
    addSubscriber({ email: email.trim(), orgType: orgType || undefined, markets: prefs, source: 'Newsletter page' });
    setDone(true);
  };
  const ready = articles.filter((a) => a.newsletterReady).sort((x, y) => y.date.localeCompare(x.date));
  return (
    <div className="page"><div className="wrap">
      <Crumbs items={[{ label: 'Home', to: '/' }, { label: 'Newsletter' }]} />
      <div className="page-head"><div><h1>The EduBI Weekly</h1><p>Every Monday: top news, new projects, deals, new opportunities and requirements, and selected tenders.</p></div><DemoNote text={`${subscribers.length} demo subscribers in this session`} /></div>
<div className="grid">
        <div className="c7 panel panel-pad">
          {done ? (
            <div className="confirm" role="status"><h3>Almost done</h3><p className="small" style={{ margin: 0 }}>Your consent was recorded and you are listed as a pending subscriber (see Admin, Newsletter). In the live product we would send a confirmation email (double opt-in). Nothing was sent from this prototype.</p></div>
          ) : (
            <form className="form" onSubmit={onSubmit} noValidate>
              <div className="two">
                <label className="field">Work email<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />{errors.email && <span className="field-error">{errors.email}</span>}</label>
                <label className="field">Organisation type<select value={orgType} onChange={(e) => setOrgType(e.target.value)}><option value="">Select</option>{['Investor', 'Operator', 'Developer', 'University', 'Government', 'Adviser', 'Supplier or EdTech', 'Other'].map((o) => <option key={o}>{o}</option>)}</select></label>
              </div>
              <div className="field">Markets you follow
                <div className="chips" style={{ marginTop: 4 }}>{['UAE', 'Saudi Arabia', 'Rest of GCC', 'Africa'].map((p) => <button type="button" key={p} className="chip" aria-pressed={prefs.includes(p)} onClick={() => toggle(p)}>{p}</button>)}</div>
              </div>
              <label className="check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> I agree to receive the EduBI Weekly and can unsubscribe at any time.</label>
              {errors.consent && <span className="field-error">{errors.consent}</span>}
              <button className="btn btn-accent" type="submit" style={{ justifySelf: 'start' }}>Subscribe</button>
            </form>
          )}
        </div>
        <aside className="c5">
          {ready.length > 0 && <SideBox title="Queued for the next issue"><ul className="rel-list">{ready.slice(0, 5).map((x) => <li key={x.slug} style={{ display: 'block' }}><Link to={articleHref(x.slug)}><b>{x.headline}</b></Link><div className="meta">{fmtDate(x.date)}</div></li>)}</ul></SideBox>}
          <SideBox title="Recent issues (demonstration)">
            <ul className="rel-list">{ISSUES.map((i) => <li key={i.date} style={{ display: 'block' }}><b>{i.title}</b><div className="meta">{fmtDate(i.date)} · {i.items} items</div></li>)}</ul>
          </SideBox>
        </aside>
      </div>
    </div></div>
  );
}
