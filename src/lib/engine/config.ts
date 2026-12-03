// Engine defaults. Every value here is editable in the admin (and, in production, stored in
// editorial_scoring_models, search_providers and automation_controls).
import type { CycleLimits, Permission, Publisher, ScoreComponent } from './types';

export type Weights = Record<ScoreComponent, number>;
export interface Thresholds { lead: number; featured: number; regular: number; database: number }

/** Brief §4: initial weights (percent). */
export const DEFAULT_WEIGHTS: Weights = {
  commercial: 25, strategic: 20, credibility: 15, geographic: 10, freshness: 10, impact: 10, depth: 5, novelty: 5,
};

/** Brief §4: provisional thresholds. 85+ lead, 75–84 featured, 60–74 regular, 45–59 database only, <45 reject. */
export const DEFAULT_THRESHOLDS: Thresholds = { lead: 85, featured: 75, regular: 60, database: 45 };

export const COMPONENT_LABELS: Record<ScoreComponent, string> = {
  commercial: 'Commercial significance', strategic: 'Strategic relevance', credibility: 'Source credibility',
  geographic: 'Geographic relevance', freshness: 'Freshness', impact: 'Market impact', depth: 'Information depth', novelty: 'Novelty',
};

export const DEFAULT_LIMITS: CycleLimits = { maxDepth: 2, maxRequests: 60, maxSeconds: 900, maxUsd: 3, perQueryResults: 8 };

/** Brief §10: three cycles a day, UAE time (GST, UTC+4). */
export const SCHEDULE = [
  { slot: 'morning' as const, time: '07:00', tz: 'Asia/Dubai' },
  { slot: 'midday' as const, time: '12:30', tz: 'Asia/Dubai' },
  { slot: 'evening' as const, time: '18:30', tz: 'Asia/Dubai' },
];

/** Geographic relevance by country (GEO-01/02: UAE and Saudi Arabia primary; rest of GCC and Africa secondary). */
export const GEO_SCORE: Record<string, number> = {
  AE: 100, SA: 100, QA: 80, KW: 80, BH: 80, OM: 80, EG: 70, NG: 65, KE: 65, ZA: 65, MA: 65, GH: 60, ET: 55, RW: 55, TZ: 55,
};
export const GEO_DEFAULT = 25;

/**
 * Starting credibility for publisher types, and known publishers. Unknown publishers are allowed
 * (brief: "must work with newly discovered publishers") and start at the type default until an
 * editor reviews them in "Newly discovered sources".
 */
export const TYPE_CREDIBILITY: Record<Publisher['type'], number> = {
  government: 90, regulator: 92, research: 80, media: 70, company: 65, association: 70, podcast_video: 55, blog: 40, unknown: 50,
};

export interface KnownPublisher { domain: string; name: string; type: Publisher['type']; credibility: number; permission?: Permission; paywalled?: boolean }

export const KNOWN_PUBLISHERS: KnownPublisher[] = [
  { domain: 'reuters.com', name: 'Reuters', type: 'media', credibility: 92, permission: 'link_and_summary', paywalled: false },
  { domain: 'bloomberg.com', name: 'Bloomberg', type: 'media', credibility: 90, permission: 'link_only', paywalled: true },
  { domain: 'ft.com', name: 'Financial Times', type: 'media', credibility: 90, permission: 'link_only', paywalled: true },
  { domain: 'zawya.com', name: 'Zawya', type: 'media', credibility: 80 },
  { domain: 'agbi.com', name: 'AGBI', type: 'media', credibility: 80 },
  { domain: 'thenationalnews.com', name: 'The National', type: 'media', credibility: 80 },
  { domain: 'arabnews.com', name: 'Arab News', type: 'media', credibility: 78 },
  { domain: 'gulfnews.com', name: 'Gulf News', type: 'media', credibility: 75 },
  { domain: 'khaleejtimes.com', name: 'Khaleej Times', type: 'media', credibility: 75 },
  { domain: 'argaam.com', name: 'Argaam', type: 'media', credibility: 80 },
  { domain: 'arabianbusiness.com', name: 'Arabian Business', type: 'media', credibility: 72 },
  { domain: 'gulfbusiness.com', name: 'Gulf Business', type: 'media', credibility: 72 },
  { domain: 'wamda.com', name: 'Wamda', type: 'media', credibility: 72 },
  { domain: 'magnitt.com', name: 'MAGNiTT', type: 'research', credibility: 80 },
  { domain: 'timeshighereducation.com', name: 'Times Higher Education', type: 'media', credibility: 82 },
  { domain: 'thepienews.com', name: 'The PIE News', type: 'media', credibility: 78 },
  { domain: 'universityworldnews.com', name: 'University World News', type: 'media', credibility: 78 },
  { domain: 'holoniq.com', name: 'HolonIQ', type: 'research', credibility: 82 },
  { domain: 'techcabal.com', name: 'TechCabal', type: 'media', credibility: 72 },
  { domain: 'disrupt-africa.com', name: 'Disrupt Africa', type: 'media', credibility: 70 },
  { domain: 'wam.ae', name: 'WAM (Emirates News Agency)', type: 'government', credibility: 92 },
  { domain: 'spa.gov.sa', name: 'Saudi Press Agency', type: 'government', credibility: 92 },
  { domain: 'khda.gov.ae', name: 'KHDA', type: 'regulator', credibility: 95 },
  { domain: 'adek.gov.ae', name: 'ADEK', type: 'regulator', credibility: 95 },
  { domain: 'moe.gov.sa', name: 'Saudi Ministry of Education', type: 'regulator', credibility: 95 },
  { domain: 'menafn.com', name: 'MENAFN (syndicated)', type: 'media', credibility: 60 },
  { domain: 'meed.com', name: 'MEED', type: 'media', credibility: 85, permission: 'link_only', paywalled: true },
  { domain: 'dealroom.co', name: 'Dealroom', type: 'research', credibility: 75 },
  { domain: 'pinsentmasons.com', name: 'Pinsent Masons Out-Law', type: 'research', credibility: 80 },
  { domain: 'tamimi.com', name: 'Al Tamimi & Company', type: 'research', credibility: 80 },
  { domain: 'saudigazette.com.sa', name: 'Saudi Gazette', type: 'media', credibility: 75 },
  { domain: 'aleqt.com', name: 'Al Eqtisadiah', type: 'media', credibility: 80 },
  { domain: 'semafor.com', name: 'Semafor', type: 'media', credibility: 80 },
  { domain: 'prnewswire.com', name: 'PR Newswire', type: 'company', credibility: 60 },
  { domain: 'businesswire.com', name: 'Business Wire', type: 'company', credibility: 60 },
];

/** Strategic priority of each class (brief: projects, expansion, ownership, transactions first; FR-DATA-07). */
export const CLASS_PRIORITY: Record<string, number> = {
  transaction: 95, education_project: 92, investment_opportunity: 92, tender: 85, regulatory: 80, commercial_signal: 85,
  leadership_appointment: 70, research_report: 78, analysis: 72, interview: 75, opinion: 55, news: 60,
};

/** Freshness half-life in days by primary class: routine news ages fast, interviews and research slowly. */
export const HALF_LIFE_DAYS: Record<string, number> = {
  news: 4, transaction: 7, education_project: 10, tender: 10, regulatory: 14, leadership_appointment: 7, commercial_signal: 10,
  investment_opportunity: 14, interview: 45, research_report: 60, analysis: 30, opinion: 14,
};
