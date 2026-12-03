// Steps 5–6 (rules path): multi-label classification, consumer-content exclusion and structured
// extraction. The Claude path (engine/llm.ts) returns the same shape; this rules path runs when
// no API key is configured and is what the automated tests exercise.
import type { ContentClass, Extracted, Label } from './types';

const CLASS_RULES: [ContentClass, RegExp][] = [
  ['transaction', /\b(acquir(es|ed|ing|e)|acquisitions?|buys?( into)?|bought|takeover|mergers?|stakes?|(strategic )?shareholder|invest(s|ed|ment) in|funding round|raises?|raised|series [a-d]|ipo|listing on|private equity|sells?|sale of|divest|joint venture|jv)\b|استحواذ|صفقة|طرح عام|حصة|يستثمر|تمويل/i],
  ['education_project', /\b(new (school|campus|university|nursery)|to open|will open|opening in|groundbreaking|breaks ground|construction|under construction|planned (school|campus)|seats|capacity of|campus(es)? in|branch campus(es)?|expansion|to launch|launch(es)? .* (school|campus)|open (a|new) school)\b|افتتاح|مدرسة جديدة|حرم جامعي|فرع/i],
  ['investment_opportunity', /\b(for sale|seeks? (investor|operator|partner)|investment opportunit|request for (proposal|expression)|eoi|plot|land for|operator sought)\b|فرصة استثمارية/i],
  ['tender', /\b(tender|rfp|rfq|procurement|bid(s|ding)?|ppp|public[- ]private partnership|pre-?qualification|awarded (the )?contract)\b|مناقصة|منافسة|شراكة بين القطاعين/i],
  ['regulatory', /\b(ministry|regulat\w*|licen[cs]e|licensing|approval|policy|decree|law|framework|khda|adek|spea|moe|accreditat\w*|emiratisation|outsourc\w*|fee (cap|freeze|increase))\b|وزارة|ترخيص|لائحة|قرار/i],
  ['leadership_appointment', /\b(appoint(s|ed|ment)|names? .* (ceo|chief|president|director|chair)|new (ceo|chief executive|principal|president|vice[- ]chancellor)|steps down|joins as)\b|تعيين|رئيسا تنفيذيا/i],
  ['interview', /\b(interview|q&a|in conversation|speaks to|talks to|podcast|episode|fireside)\b|مقابلة|حوار/i],
  ['research_report', /\b(report|survey|study|white ?paper|market (size|outlook|analysis)|forecast|index|data shows|cagr)\b|تقرير|دراسة/i],
  ['analysis', /\b(analysis|why|what .* means|explainer|outlook|deep dive|how .* (is|are) )\b|تحليل/i],
  ['opinion', /\b(opinion|op-ed|comment(ary)?|column|viewpoint|i think|we must)\b|رأي/i],
  ['commercial_signal', /\b(plans? to|plans? entry|considering|eyes?|explor(es|ing)|in talks|starts talks|possible entry|weighs?|targets? (expansion|entry)|seeks? to enter|looking to|enters?|entry into|marks entry)\b|تعتزم|تخطط|تدرس/i],
];

const CONSUMER = /\b(admission tips|how to (choose|apply)|exam (results|timetable)|school holidays?|uniform|homework|back to school (tips|checklist)|scholarships? for students|student visa tips|ranking of best schools for parents|parenting|toddler|recipe)\b/i;
const INDUSTRY = /\b(investor|investment|operator|acquisition|fund|ipo|ppp|tender|capacity|market|enrolment growth|revenue|ebitda|developer|ministry|licen[cs]e|expansion)\b/i;
const EDUCATION = /\b(school|schools|education|edtech|university|universities|college|campus|nursery|nurseries|kindergarten|k-12|academy|academies|learning|tutoring|curriculum|students?)\b|مدرس|تعليم|جامع|طلاب|حضان/i;

export const COUNTRY_TERMS: Record<string, RegExp> = {
  AE: /\b(uae|united arab emirates|emirati|dubai|abu dhabi|sharjah|ajman|ras al khaimah|al ain)\b|الإمارات|دبي|أبوظبي|الشارقة/i,
  SA: /\b(saudi|ksa|riyadh|jeddah|dammam|khobar|makkah|mecca|medina|madinah|neom)\b|السعودية|الرياض|جدة|الدمام/i,
  QA: /\b(qatar|doha)\b|قطر|الدوحة/i,
  KW: /\b(kuwait)\b|الكويت/i,
  BH: /\b(bahrain|manama)\b|البحرين/i,
  OM: /\b(oman|muscat)\b|عمان|مسقط/i,
  EG: /\b(egypt|cairo|egyptian|alexandria)\b|مصر|القاهرة/i,
  NG: /\b(nigeria|lagos|abuja)\b/i,
  KE: /\b(kenya|nairobi)\b/i,
  ZA: /\b(south africa|johannesburg|cape town|durban)\b/i,
  MA: /\b(morocco|casablanca|rabat)\b|المغرب/i,
  GH: /\b(ghana|accra)\b/i,
};

const SECTOR_TERMS: [string, RegExp][] = [
  ['early-years', /\b(nurser(y|ies)|early years|early childhood|kindergarten|preschool|pre-school)\b|حضان|رياض الأطفال/i],
  ['higher-education', /\b(universit(y|ies)|higher education|college|branch campus|business school|tertiary)\b|جامع/i],
  ['sen-specialist', /\b(special (educational )?needs|sen\b|inclusion|autism|therapy|special education)\b|ذوي الاحتياجات/i],
  ['vocational', /\b(vocational|tvet|technical (college|institute)|skills training|apprentice)\b|تدريب مهني/i],
  ['edtech', /\b(edtech|ed-tech|learning platform|online learning|e-learning|app|software|ai tutor)\b|تقنية التعليم/i],
  ['education-real-estate', /\b(school (plot|land|building)|real estate|developer|leaseback|reit|property)\b|عقار/i],
  ['education-services', /\b(school transport|catering|facilities management|recruitment|uniform supplier|consultanc)\b/i],
  ['k-12', /\b(k-12|k12|school|schools|academy|academies|curriculum|ib |british curriculum|american curriculum)\b|مدرس/i],
];

const CURRENCY: [RegExp, string, number][] = [
  [/(?:US\$|USD|\$)\s?([\d.,]+)\s?(billion|bn|million|mn|m)\b/i, 'USD', 1],
  [/([\d.,]+)\s?(billion|bn|million|mn|m)\s?(?:US dollars|dollars|USD)\b/i, 'USD', 1],
  [/(?:AED|Dh|Dhs)\s?([\d.,]+)\s?(billion|bn|million|mn|m)\b/i, 'AED', 0.2723],
  [/([\d.,]+)\s?(billion|bn|million|mn|m)\s?(?:AED|dirhams?)\b/i, 'AED', 0.2723],
  [/(?:SAR|SR)\s?([\d.,]+)\s?(billion|bn|million|mn|m)\b/i, 'SAR', 0.2666],
  [/([\d.,]+)\s?(billion|bn|million|mn|m)\s?(?:SAR|riyals?)\b/i, 'SAR', 0.2666],
  [/(?:EGP|E£)\s?([\d.,]+)\s?(billion|bn|million|mn|m)\b/i, 'EGP', 0.0204],
  [/([\d.,]+)\s?(billion|bn|million|mn|m)\s?(?:EGP|Egyptian pounds?)\b/i, 'EGP', 0.0204],
];

export function classifyText(text: string): { classes: ContentClass[]; primary: ContentClass } {
  const classes = CLASS_RULES.filter(([, re]) => re.test(text)).map(([c]) => c);
  if (!classes.includes('news') && !classes.some((c) => ['interview', 'opinion', 'analysis', 'research_report'].includes(c))) classes.unshift('news');
  const order: ContentClass[] = ['transaction', 'education_project', 'investment_opportunity', 'tender', 'interview', 'research_report', 'leadership_appointment', 'regulatory', 'commercial_signal', 'analysis', 'opinion', 'news'];
  const primary = order.find((c) => classes.includes(c)) ?? 'news';
  return { classes: [...new Set(classes)], primary };
}

export function isEducationRelevant(text: string) { return EDUCATION.test(text); }

/** Brief §3: exclude low-relevance consumer content unless it has genuine industry significance. */
export function consumerExclusion(text: string): string | undefined {
  if (!isEducationRelevant(text)) return 'Not about education';
  if (CONSUMER.test(text) && !INDUSTRY.test(text)) return 'Consumer education content with no industry significance';
  return undefined;
}

export function detectCountries(text: string): string[] {
  return Object.entries(COUNTRY_TERMS).filter(([, re]) => re.test(text)).map(([iso]) => iso);
}

export function detectSectors(text: string): string[] {
  const s = SECTOR_TERMS.filter(([, re]) => re.test(text)).map(([k]) => k);
  return s.length ? s : ['k-12'];
}

export function extract(text: string): Extracted {
  const amounts: Extracted['amounts'] = [];
  for (const [re, currency, usdRate] of CURRENCY) {
    const m = text.match(re);
    if (!m) continue;
    const n = Number(m[1].replace(/,/g, ''));
    if (!isFinite(n)) continue;
    const mult = /^b/i.test(m[2]) ? 1000 : 1;
    if (!amounts.some((a) => a.text === m[0])) amounts.push({ value: n * mult, currency, usdMillions: Math.round(n * mult * usdRate * 10) / 10, text: m[0] });
  }
  const cap = text.match(/([\d,]{3,6})[- ](?:seat|student|pupil|learner)s?\b/i) ?? text.match(/capacity (?:of|for) ([\d,]{3,6})/i);
  const years = [...new Set((text.match(/\b20(2[5-9]|3[0-5])\b/g) ?? []).map(Number))];
  const locations = Object.keys(COUNTRY_TERMS).filter((iso) => COUNTRY_TERMS[iso].test(text));
  return { amounts, capacity: cap ? Number(cap[1].replace(/,/g, '')) : undefined, years, locations };
}

/** Commercial significance and market impact from rules (the Claude path replaces these with judgments). */
export function ruleJudgments(classes: ContentClass[], x: Extracted, text: string) {
  const usd = Math.max(0, ...x.amounts.map((a) => a.usdMillions ?? 0));
  let commercial = 35;
  if (classes.includes('transaction')) commercial += 30;
  if (classes.includes('education_project') || classes.includes('investment_opportunity')) commercial += 22;
  if (classes.includes('tender')) commercial += 18;
  if (classes.includes('commercial_signal')) commercial += 12;
  if (usd >= 100) commercial += 15; else if (usd >= 10) commercial += 8;
  if (/\b(ipo|acquisition|private equity|sovereign|fund)\b/i.test(text)) commercial += 5;
  let impact = 30 + Math.min(40, Math.round(Math.log10(usd + 1) * 18)) + (x.capacity ? Math.min(20, Math.round(x.capacity / 150)) : 0);
  if (classes.includes('regulatory')) impact += 15;
  return { commercial: Math.min(100, commercial), impact: Math.min(100, impact) };
}

/** Labels for the public portal (brief §6). */
export function labelFor(publisherType: string, classes: ContentClass[], title: string): Label {
  if (publisherType === 'company' || /press release/i.test(title)) return 'Press release';
  return 'External';
}

/**
 * Rules-path summary: built only from extracted facts, never from copied sentences. It is marked
 * as a machine summary in the admin and replaced by Claude's summary when a key is configured.
 */
export function ruleSummary(p: { publisher: string; primary: ContentClass; countries: string[]; sectors: string[]; x: Extracted; entities: string[] }) {
  const what: Record<ContentClass, string> = {
    transaction: 'a transaction', education_project: 'a new education project', investment_opportunity: 'an investment opportunity', tender: 'a tender or PPP',
    regulatory: 'a regulatory development', leadership_appointment: 'a leadership appointment', interview: 'an executive interview', research_report: 'market research',
    analysis: 'an analysis', opinion: 'an opinion piece', commercial_signal: 'a possible commercial move', news: 'a development',
  };
  const names: Record<string, string> = { AE: 'the UAE', SA: 'Saudi Arabia', QA: 'Qatar', KW: 'Kuwait', BH: 'Bahrain', OM: 'Oman', EG: 'Egypt', NG: 'Nigeria', KE: 'Kenya', ZA: 'South Africa', MA: 'Morocco', GH: 'Ghana' };
  const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
  const where = p.countries.length ? ` in ${list(p.countries.map((c) => names[c] ?? c))}` : '';
  const who = p.entities.length ? ` involving ${list(p.entities.slice(0, 3))}` : '';
  const sector = p.sectors.map((x) => x.replace('k-12', 'K-12').replace(/-/g, ' ')).join(', ');
  const facts = [
    p.x.amounts[0] ? `reported value ${p.x.amounts[0].currency} ${p.x.amounts[0].value.toLocaleString('en-GB')}m (≈ USD ${p.x.amounts[0].usdMillions}m)` : '',
    p.x.capacity ? `capacity about ${p.x.capacity.toLocaleString('en-GB')} seats` : '',
    p.x.years.filter((y) => y > 2026).length ? `target year ${p.x.years.filter((y) => y > 2026).join(', ')}` : '',
  ].filter(Boolean);
  const summary = `${p.publisher} reports ${what[p.primary]}${who}${where} (${sector}).${facts.length ? ' Key facts: ' + facts.join('; ') + '.' : ''}`;
  const why = p.primary === 'transaction' ? 'Signals capital flows and valuations in the sector; check parties against the transactions database.'
    : p.primary === 'education_project' ? 'Adds planned capacity to the pipeline; relevant to operators, developers and suppliers.'
    : p.primary === 'tender' ? 'A procurement opening for operators, contractors and service providers.'
    : p.primary === 'regulatory' ? 'Changes the operating or licensing environment for investors and operators.'
    : p.primary === 'interview' ? 'First-hand strategy signals from a market participant.'
    : p.primary === 'commercial_signal' ? 'An early signal of a possible deal, entry or expansion worth tracking.'
    : 'Context for investors and operators following this market.';
  return { summary, why };
}
