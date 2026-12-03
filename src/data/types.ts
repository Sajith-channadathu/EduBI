// Shared data model for the EduBI prototype.
// Mirrors the PRD v1.1 entities (section 16.5). All records are fictional demonstration data.

export type CountryCode = 'AE' | 'SA' | 'QA' | 'KW' | 'BH' | 'OM' | 'EG' | 'MA' | 'NG' | 'KE' | 'ZA';
export type Region = 'ALL' | 'AE' | 'SA' | 'GCC' | 'AFRICA';
export type CoverageLevel = 'primary' | 'secondary' | 'watch' | 'future';
/** FR-DATA-04: A = confirmed/official, B = reliable source, C = single secondary source or estimate. */
export type Confidence = 'A' | 'B' | 'C';
export type Segment = 'K-12' | 'Higher education' | 'Early years' | 'SEN and specialist' | 'EdTech' | 'Vocational' | 'Education services' | 'Education real estate';

export interface Money {
  amount: number; // in millions of the original currency
  currency: string;
  usd: number; // USD millions equivalent (GEO-06)
  fxDate: string; // date of the exchange rate used for the USD equivalent (GEO-06)
}

/** Every stored entity carries a permanent internal ID that never changes, plus its slug history (FR-DATA-10). */
export interface Identity {
  id: string;
  slugHistory?: string[];
  /** Stage 4: records created from live web discovery sit in a separate, unverified layer. */
  layer?: 'live_pilot';
}

/** Stage 4 (brief §6): an external item is curated and linked, never reproduced. */
export interface ExternalRef {
  url: string;
  publisher: string;
  publisherDomain: string;
  originalHeadline: string;
  author?: string;
  publishedAt?: string;
  discoveredAt: string;
  label: 'External' | 'EduBI original' | 'Press release' | 'AI insight';
  permission: 'blocked' | 'link_only' | 'link_and_summary' | 'excerpt_allowed' | 'full_text_licensed';
  verification: 'unverified' | 'corroborated' | 'verified' | 'disputed';
  paywalled: boolean;
  imageRights: 'none' | 'licensed' | 'own_content';
  whyItMatters: string;
  score?: number;
  candidateId: string;
  cycleId: string;
}

/**
 * One version of one tracked field (ENT-FIELD-HISTORY, FR-DATA-01 to 04).
 * Values are never overwritten: a new version closes the previous one with validTo.
 */
export interface FieldVersion {
  entityId: string;
  field: string;
  value: string;
  validFrom: string; // effective date
  validTo?: string;
  sourceId: string;
  confidence: Confidence;
  verifiedAt: string;
  verifiedBy: string;
  acceptedBy: string;
}

export type EntityKind =
  | 'org' | 'institution' | 'project' | 'deal' | 'listing' | 'requirement' | 'tender' | 'country' | 'article';

export interface EntityRef { kind: EntityKind; id: string }

export interface Country {
  iso: CountryCode;
  name: string;
  region: 'GCC' | 'Africa';
  coverage: CoverageLevel;
  currency: string;
  summary: string;
  regulatorNote: string;
  curricula: string[];
  stats: { label: string; value: string; note?: string; asOf: string; source: string; confidence: Confidence }[];
}

export interface Source {
  id: string;
  name: string;
  type: 'Official register' | 'Regulator notice' | 'Company release' | 'Established media' | 'Procurement portal' | 'Submission';
  permission: 'Allowed' | 'Allowed (headlines only)' | 'Pending' | 'Blocked';
  reliability: 'High' | 'Medium' | 'Low';
  country: CountryCode | 'Multi';
  lastFetched: string;
  itemsThisMonth: number;
}

export type OrgType = 'Operator' | 'Investor' | 'Developer' | 'University' | 'EdTech' | 'Adviser' | 'Supplier' | 'Education services' | 'Government body';

export interface KeyFact {
  field: string;
  label: string;
  value: string;
  confidence: Confidence;
  sourceId?: string;
  effectiveDate?: string;
  verifiedAt?: string;
  verifiedBy?: string;
}

export interface Organisation extends Identity {
  slug: string;
  name: string;
  types: OrgType[];
  country: CountryCode;
  city: string;
  segments: Segment[];
  ownership: string;
  sizeBand: string;
  founded: number;
  description: string;
  keyFacts: KeyFact[];
  lastVerified: string;
  completeness: number;
  claimed: boolean;
  featured?: boolean;
}

export type RelationshipType =
  | 'owns' | 'operates' | 'invests in' | 'JV partner of' | 'subsidiary of' | 'developer of'
  | 'franchisee of' | 'branch campus of' | 'manages under contract';

export interface Relationship {
  from: EntityRef;
  to: EntityRef;
  type: RelationshipType;
  stake?: number;
  start: string;
  end?: string; // set when the relationship ended; history is kept
  sourceId: string;
  confidence: Confidence;
  layer?: 'live_pilot';
}

export interface ChangeEvent {
  id: string;
  layer?: 'live_pilot';
  entity: EntityRef;
  type: string;
  date: string;
  text: string;
  sourceId: string;
}

export interface Institution extends Identity {
  slug: string;
  name: string;
  operator: string; // org slug
  country: CountryCode;
  city: string;
  segment: Segment;
  curricula: string[];
  capacity: number;
  enrolment: number;
  feeBand: string;
  yearOpened: number;
  accreditation: string;
  projectSlug?: string;
  lastVerified: string;
  confidence: Confidence;
}

export type ProjectStatus =
  | 'Announced' | 'Planning approved' | 'Under construction' | 'Opening announced' | 'Opened' | 'Delayed' | 'Cancelled';

export interface Project extends Identity {
  slug: string;
  name: string;
  type: 'New school' | 'University' | 'Branch campus' | 'Expansion' | 'Refurbishment';
  developer?: string; // org slug
  operator?: string; // org slug
  country: CountryCode;
  city: string;
  segment: Segment;
  curricula: string[];
  capacity: number;
  openingYear: number;
  investment?: Money;
  status: ProjectStatus;
  history: { status: ProjectStatus; date: string; sourceId: string }[];
  confidence: Confidence;
  description: string;
  partnerSought?: string; // listing ref (FR-PRJ-05)
  institution?: string; // institution slug once opened (FR-PRJ-04)
}

export type DealType = 'Acquisition' | 'Minority investment' | 'Joint venture' | 'Funding round' | 'Merger';

export interface Deal extends Identity {
  slug: string;
  title: string;
  type: DealType;
  date: string;
  target: string; // org slug
  acquirers: string[]; // org slugs (acquirer or lead investor)
  value?: Money;
  stake?: number;
  status: 'Completed' | 'Announced' | 'Pending approval';
  segment: Segment;
  country: CountryCode;
  advisers?: string[];
  confidence: Confidence;
  sourceIds: string[];
  summary: string;
}

export type ListingCategory =
  | 'SALE' | 'STAKE' | 'LAND' | 'LEASE' | 'DEVOP' | 'INVSEEK' | 'BRANCH' | 'FRAN' | 'JV' | 'MGMT' | 'PROJ' | 'PPP' | 'EDTECH';
export type ListingOrigin = 'olmec_mandate' | 'authorised_third_party' | 'publicly_reported';

export interface Listing extends Identity {
  ref: string;
  title: string;
  category: ListingCategory;
  origin: ListingOrigin;
  country: CountryCode;
  location: string;
  segment: Segment;
  dealType: string;
  summary: string;
  fields: { label: string; value: string }[];
  posted: string;
  expires: string;
  status: 'Live' | 'Under offer' | 'Closed';
  sourceUrl?: string;
  related?: EntityRef[];
  featured?: boolean;
  /** Structured numeric and categorical fields used for filtering (USD millions, m², %). */
  metrics: ListingMetrics;
}

export interface ListingMetrics {
  dealSizeUsdMin?: number;
  dealSizeUsdMax?: number;
  revenueUsdMin?: number;
  revenueUsdMax?: number;
  ebitdaMarginMin?: number;
  stakeMinPct?: number;
  stakeMaxPct?: number;
  capacity?: number;
  enrolment?: number;
  plotSqm?: number;
  builtUpSqm?: number;
  targetYear?: number;
  tenure?: 'Freehold' | 'Leasehold' | 'Lease' | 'Not applicable';
  model?: string;
}

export interface Requirement extends Identity {
  ref: string;
  requirementType: 'Investor' | 'Operator' | 'Developer' | 'University';
  title: string;
  countries: CountryCode[];
  segments: Segment[];
  ticketBand: string;
  ticketUsdMin?: number;
  ticketUsdMax?: number;
  dealTypes: string[];
  summary: string;
  origin: ListingOrigin;
  posted: string;
  nameOptIn: boolean;
}

export interface Tender extends Identity {
  slug: string;
  title: string;
  issuer: string; // fictional issuing body
  country: CountryCode;
  category: string;
  summary: string;
  published: string;
  deadline: string;
  estValue?: string;
  status: 'Open' | 'Closing soon' | 'Closed' | 'Awarded';
  documents: string[];
  related?: EntityRef[];
}

export type ArticleType = 'news' | 'feature' | 'intelligence' | 'interview';

export interface Article extends Identity {
  slug: string;
  type: ArticleType;
  headline: string;
  standfirst: string;
  body: string[];
  author: string;
  date: string;
  countries: CountryCode[];
  segment: Segment;
  topic: string;
  mentions: EntityRef[];
  sourceIds: string[];
  aiAssisted: boolean;
  featured?: boolean;
  interviewee?: { name: string; role: string; org: string; quote: string };
  readMinutes: number;
  newsletterReady?: boolean;
  /** Set for curated external items: body stays empty and the page links to the publisher. */
  external?: ExternalRef;
}
