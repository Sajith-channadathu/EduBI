// Brief §2: follow-up research. When a discovery raises a question (an unnamed value, a new
// organisation, a hinted market entry), the engine writes follow-up queries and runs them in
// the same cycle, bounded by depth, request count, elapsed time and spend.
import type { Candidate, CycleLimits, FollowUpTask, Hypothesis, ProviderUsage, SearchQuery } from './types';

export interface Budget { requests: number; seconds: number; usd: number }

/** Why the cycle must stop issuing queries, or undefined if it may continue. */
export function overLimit(limits: CycleLimits, used: Budget): string | undefined {
  if (used.requests >= limits.maxRequests) return `request limit reached (${used.requests}/${limits.maxRequests})`;
  if (used.seconds >= limits.maxSeconds) return `time limit reached (${Math.round(used.seconds)}s/${limits.maxSeconds}s)`;
  if (used.usd >= limits.maxUsd) return `spend limit reached (USD ${used.usd.toFixed(2)}/${limits.maxUsd})`;
  return undefined;
}

export const addUsage = (b: Budget, u?: ProviderUsage): Budget => ({ requests: b.requests + (u?.requests ?? 1), seconds: b.seconds, usd: b.usd + (u?.estUsd ?? 0) });

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Write follow-up tasks for the strongest new candidates. Depth is the parent query's depth + 1. */
export function planFollowUps(p: {
  candidates: Candidate[];
  queries: SearchQuery[];             // every query run so far (for depth and de-duplication)
  hypotheses: Hypothesis[];
  limits: CycleLimits;
  scoreOf: (id: string) => number;
  minScore: number;
  maxTasks: number;
  nextId: () => string;
}): FollowUpTask[] {
  const tasks: FollowUpTask[] = [];
  const seen = new Set(p.queries.map((q) => norm(q.text)));
  const byId = new Map(p.queries.map((q) => [q.id, q]));
  const strong = p.candidates.filter((c) => !c.excluded && !c.injectionFlags.length && p.scoreOf(c.id) >= p.minScore).sort((a, b) => p.scoreOf(b.id) - p.scoreOf(a.id));
  for (const c of strong) {
    const parent = byId.get(c.queryId);
    const depth = (parent?.depth ?? 0) + 1;
    const org = c.entities.find((e) => e.mention.kind !== 'person' && e.mention.kind !== 'country');
    const name = org?.matchedLabel ?? org?.mention.name;
    if (!name) continue;
    const qs: [string, string][] = [];
    if (c.classes.includes('transaction') && !c.extracted.amounts.length) qs.push([`What was the value of the ${name} deal?`, `${name} acquisition value stake`]);
    if (c.classes.includes('education_project') && !c.extracted.capacity) qs.push([`What capacity and opening date does the ${name} project have?`, `${name} new school capacity opening`]);
    if (org && !org.matchedId) qs.push([`Who is ${name} and who owns it?`, `${name} education company owner investors`]);
    for (const h of p.hypotheses.filter((x) => x.status !== 'refuted' && c.hypothesisIds.includes(x.id))) qs.push([`Can we confirm: ${h.statement}?`, `${name} ${c.countries[0] === 'SA' ? 'Saudi Arabia' : c.countries[0] === 'AE' ? 'UAE' : ''} expansion announcement`.trim()]);
    if (c.lang === 'en' && c.countries.includes('SA') && org && !org.matchedId) qs.push([`Arabic coverage of ${name}?`, `${name} تعليم السعودية`]);
    for (const [question, text] of qs) {
      if (tasks.length >= p.maxTasks) break;
      const id = p.nextId();
      const q: SearchQuery = { id: `QRY-F${id}`, text, lang: /[؀-ۿ]/.test(text) ? 'ar' : 'en', country: c.countries[0], sector: c.sectors[0], category: 'news', topic: 'follow-up', windowDays: 365, origin: 'follow_up', parentId: c.queryId, depth, active: true };
      const task: FollowUpTask = { id: `FUT-${id}`, question, fromCandidateId: c.id, depth, queries: [q], status: 'queued' };
      if (seen.has(norm(text))) { task.status = 'duplicate'; task.reason = 'Same query already run in this cycle'; }
      else if (depth > p.limits.maxDepth) { task.status = 'dropped_limit'; task.reason = `Depth ${depth} exceeds the limit of ${p.limits.maxDepth}; queued for the next cycle`; }
      seen.add(norm(text));
      tasks.push(task);
      c.followUps.push(question);
    }
    if (tasks.length >= p.maxTasks) break;
  }
  return tasks;
}
