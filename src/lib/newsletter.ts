// Next newsletter issue (FR-NL-01/03): assembled from the shared records, so anything an editor
// approves (including items from the agent workflow) is available for the next issue.
import { TODAY } from './format';
import { articles, listings, projects, tenders } from './repo';

const since = (days: number) => new Date(Date.parse(TODAY) - days * 86400000).toISOString().slice(0, 10);

export function nextIssue(today = TODAY) {
  const from = since(7);
  const stories = articles
    .filter((a) => a.newsletterReady || (a.date >= from && a.date <= today && a.type !== 'interview'))
    .sort((a, b) => Number(!!b.newsletterReady) - Number(!!a.newsletterReady) || b.date.localeCompare(a.date));
  const newProjects = projects.filter((p) => p.history.some((h) => h.date >= since(14) && h.date <= today))
    .sort((a, b) => (b.history.at(-1)?.date ?? '').localeCompare(a.history.at(-1)?.date ?? ''));
  const newOpps = listings.filter((l) => l.posted >= since(14) && l.status === 'Live');
  const openTenders = tenders.filter((t) => t.status === 'Open' || t.status === 'Closing soon').sort((a, b) => a.deadline.localeCompare(b.deadline)).slice(0, 4);
  return { date: '2026-12-07', stories, newProjects, newOpps, openTenders };
}
