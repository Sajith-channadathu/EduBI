// Step 7: identify entities and match them against the intelligence database (brief §7).
// Matches are proposals for review; nothing is linked until an editor approves the bundle.
import type { EntityMatch, EntityMention } from './types';

export interface MatchTarget { id: string; label: string; kind: EntityMention['kind']; aliases: string[] }

const GRAM = new Set(['The', 'A', 'An', 'In', 'On', 'At', 'For', 'And', 'Of', 'To', 'With', 'By', 'From', 'New', 'How', 'Why', 'What', 'Exclusive', 'Report', 'Update', 'Breaking', 'Interview', 'Watch', 'Read', 'More', 'Its', 'Their', 'This', 'That', 'As', 'After', 'Over', 'Into', 'Says', 'DFM-listed', 'Opening', 'Regulations', 'Official']);
const STOP = new Set(['The', 'A', 'An', 'In', 'On', 'At', 'For', 'And', 'Of', 'To', 'With', 'By', 'From', 'New', 'How', 'Why', 'What', 'Exclusive', 'Report', 'Update', 'Breaking', 'Interview', 'Watch', 'Read', 'More', 'Its', 'Their', 'This', 'That', 'As', 'After', 'Over', 'Into', 'Says', 'Saudi', 'UAE', 'Dubai', 'Abu', 'Dhabi', 'Riyadh', 'Jeddah', 'Egypt', 'Africa', 'GCC', 'Gulf', 'Middle', 'East', 'UK', 'US', 'USA', 'Spain', 'India', 'Ajman', 'Sharjah', 'Ain', 'Al Ain', 'Qatar', 'Kuwait', 'Bahrain', 'Oman', 'Kenya', 'Nigeria', 'KSA', 'Arabia', 'Emirates', 'Watch', 'DFM-listed', 'Opening', 'Regulations', 'Official', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']);
const ORG_HINT = /\b(group|holding|holdings|education|schools?|academy|academies|university|college|capital|partners|investments?|fund|ventures|company|co\.?|plc|llc|ltd|inc|edtech|learning|institute|international|global|properties|developments?|authority|ministry|council)\b/i;
const VERBISH = /^(Marks|Spotlights|Enters|Opens|Plans|Buys|Acquires|Launches|Signs|Targets|Secures|Raises|Expands|Welcomes|Sets|Eyes|Begins|Grows|Debuts|Announces|Gets|Takes|Wins|Adds|Says|Starts|Becomes|Looks)$/;
const ORG_WORD_ONLY = /^(international|global|education|schools?|academy|group|university|college|learning|holdings?|capital|partners|company)$/i;
const PERSON_ROLE = /\b(ceo|chief executive|founder|chair(man|woman)?|president|director|principal|minister|managing director|vice[- ]chancellor)\b/i;

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9؀-ۿ ]+/g, ' ').replace(/\b(the|group|holding|holdings|plc|llc|ltd|inc|co|company|pjsc|psc|for|of)\b/g, ' ').replace(/\s+/g, ' ').trim();

/** Pull candidate names from a headline and snippet: runs of capitalised words, with an organisation or role hint. */
export function extractMentions(text: string): EntityMention[] {
  const out = new Map<string, EntityMention>();
  const re = /([A-Z][A-Za-z0-9&'’-]*(?:\s+(?:of|for|&|al|Al|el|El|bin|de)?\s*[A-Z0-9][A-Za-z0-9&'’-]*){0,5})/g;
  for (const m of text.matchAll(re)) {
    let name = m[1].trim().replace(/[’']s$/, '').replace(/[.,]$/, '').replace(/-(owner|based|listed|led)$/i, '').replace(/^[A-Z][a-z]+-based\s+/, '');
    if (/^(SAR|AED|USD|EGP|QAR|KWD|Dh|Dhs)\b/.test(name) || /\b(Times|News|Gazette|Post|Tribune|Herald|Media)$/.test(name)) continue;
    const words = name.split(/\s+/);
    while (words.length && (GRAM.has(words[0]) || (STOP.has(words[0]) && words.slice(1).every((w) => STOP.has(w) || !ORG_HINT.test(w))))) words.shift();
    while (words.length && STOP.has(words[words.length - 1])) words.pop();
    name = words.join(' ');
    if (words.every((w) => STOP.has(w) || /^(Al|El)$/.test(w))) continue;
    if (name.length < 4 || words.length === 0 || (words.length === 1 && !ORG_HINT.test(name) && name.length < 6)) continue;
    const after = text.slice((m.index ?? 0) + m[1].length, (m.index ?? 0) + m[1].length + 40);
    const before = text.slice(Math.max(0, (m.index ?? 0) - 40), m.index).replace(/[A-Z][a-z]+-based\s*$/, '');
    const kind: EntityMention['kind'] = /university|college/i.test(name) ? 'university'
      : /ministry|authority|council|khda|adek/i.test(name) ? 'regulator'
      : /capital|partners|investments?|fund|ventures/i.test(name) ? 'investor'
      : /properties|developments?|real estate/i.test(name) ? 'developer'
      : ORG_HINT.test(name) ? 'org'
      : PERSON_ROLE.test(after) || PERSON_ROLE.test(before) ? 'person' : 'org';
    // Title Case headlines turn verbs into capitalised words: drop runs that start with one.
    if (VERBISH.test(words[0])) continue;
    if (/\b(law|policy|regulations?|framework|programme|program|forum|summit|conference|expo)$/i.test(name)) continue;
    const typedBefore = /\b(operator|company|group|firm|investor|developer|provider|owner|platform|start-?up|shareholder in|stake in|acquired|acquire|acquires|invests? in)\s*$/i.test(before);
    if (kind === 'org' && !typedBefore && (words.length < 2 ? !ORG_HINT.test(name) || ORG_WORD_ONLY.test(name) : false)) continue;
    if (!out.has(norm(name))) out.set(norm(name), { name, kind });
  }
  return [...out.values()].slice(0, 8);
}

export function matchMention(mention: EntityMention, targets: MatchTarget[]): EntityMatch {
  const n = norm(mention.name);
  if (!n) return { mention, score: 0, method: 'none' };
  for (const t of targets) {
    if ([t.label, ...t.aliases].some((a) => norm(a) === n)) return { mention, matchedId: t.id, matchedLabel: t.label, score: 1, method: 'exact_alias' };
  }
  let best: EntityMatch = { mention, score: 0, method: 'none' };
  const tokens = new Set(n.split(' ').filter((w) => w.length > 2));
  for (const t of targets) {
    for (const a of [t.label, ...t.aliases]) {
      const tt = new Set(norm(a).split(' ').filter((w) => w.length > 2));
      if (!tt.size || !tokens.size) continue;
      const inter = [...tokens].filter((w) => tt.has(w)).length;
      const score = inter / Math.max(tokens.size, tt.size);
      if (score > best.score) best = { mention, matchedId: t.id, matchedLabel: t.label, score: Math.round(score * 100) / 100, method: 'token_overlap' };
    }
  }
  return best.score >= 0.67 ? best : { mention, score: best.score, method: 'none' };
}

export function matchAll(mentions: EntityMention[], targets: MatchTarget[]): EntityMatch[] {
  return mentions.map((m) => matchMention(m, targets));
}
