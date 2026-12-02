// @vitest-environment jsdom
// Every sitemap route renders its page, and forms validate in the browser (PRD section 5).
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from '@/views/App';
import { db } from '@/lib/repo';

beforeAll(() => { window.scrollTo = () => {}; });
afterEach(() => cleanup());

async function open(hash: string) {
  window.location.hash = hash;
  const r = render(<App />);
  await act(async () => { await new Promise((res) => setTimeout(res, 0)); });
  return r;
}
const h1 = () => document.querySelector('h1')?.textContent ?? '';

const p = db.projects[0], d = db.deals[0], l = db.listings[0], q = db.requirements[0], t = db.tenders[0], o = db.organisations[0], i = db.institutions[0];
const news = db.articles.find((a) => a.type === 'news')!;

const ROUTES: [string, string | RegExp][] = [
  ['/news', 'Education business news'],
  ['/news/topic/ppp-and-tenders', 'PPP and tenders: news'],
  [`/news/${news.slug}`, news.headline],
  ['/projects', 'Projects and new institutions tracker'],
  [`/projects/${p.slug}`, p.name],
  ['/deals', 'Transactions database'],
  [`/deals/${d.slug}`, d.title],
  ['/opportunities', /investment opportunities/i],
  [`/opportunities/${l.ref}`, l.title],
  ['/opportunities/requirements', 'Investor and operator requirements'],
  [`/opportunities/requirements/${q.ref}`, q.title],
  ['/opportunities/tenders', 'Education tenders'],
  [`/opportunities/tenders/${t.slug}`, t.title],
  ['/opportunities/submit', 'Submit an opportunity'],
  ['/intelligence', 'Market intelligence'],
  ['/intelligence/monitor', 'Education Market Monitor'],
  ['/country/sa', 'Saudi Arabia: education market intelligence'],
  ['/directory', 'Education directory'],
  [`/org/${o.slug}`, o.name],
  ['/org/nakhla-schools', o.name], // historical slug still resolves
  [`/institution/${i.slug}`, i.name],
  ['/interviews', 'Executive interviews'],
  ['/newsletter', 'The EduBI Weekly'],
  ['/enquire', 'Submit or enquire'],
  ['/search?q=riyadh', 'Search results for “riyadh”'],
  ['/sector', 'Education sectors'],
  ['/sector/sen-specialist', 'SEN and specialist education'],
  ['/no-such-page', /couldn.t find/],
  ['/admin', 'Overview'],
  ['/admin/workflow', 'Agent discovery workflow'],
  ['/admin/enquiries', 'Enquiry inbox'],
  ['/admin/newsletter', 'Newsletter management'],
  ['/admin/corrections', 'Corrections queue'],
  ['/admin/tenders', 'Tender management'],
  ['/admin/audit', 'Audit and change history'],
];

describe('routes', () => {
  it('homepage renders the main sections', async () => {
    await open('/');
    for (const s of ['Latest news', 'Market activity, last 30 days', 'Investment opportunities', 'Project tracker', 'Transactions', 'Browse by education sector']) {
      expect(screen.getAllByText(s).length).toBeGreaterThan(0);
    }
  });
  it.each(ROUTES)('%s renders', async (hash, title) => {
    await open(hash);
    if (typeof title === 'string') expect(h1()).toBe(title); else expect(h1()).toMatch(title);
  });
});

describe('forms in the browser', () => {
  it('an empty enquiry shows field errors and creates nothing', async () => {
    await open(`/opportunities/${l.ref}`);
    fireEvent.submit(document.querySelector('form.form')!);
    await act(async () => {});
    expect(document.querySelectorAll('.field-error').length).toBeGreaterThanOrEqual(5);
    expect(document.querySelector('.confirm')).toBeNull();
  });
  it('the newsletter form refuses a sign-up without consent', async () => {
    await open('/newsletter');
    fireEvent.change(document.querySelector('input[type=email]')!, { target: { value: 'reader@example.com' } });
    fireEvent.submit(document.querySelector('form.form')!);
    await act(async () => {});
    expect(screen.getByText(/Tick the box/)).toBeTruthy();
  });
});
