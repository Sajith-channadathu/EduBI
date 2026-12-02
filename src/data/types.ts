// Shared data model for the EduBI prototype.
// Mirrors the PRD v1.1 entities (section 16.5). All records are fictional demonstration data.

export type CountryCode = 'AE' | 'SA' | 'QA' | 'KW' | 'BH' | 'OM' | 'EG' | 'MA' | 'NG' | 'KE' | 'ZA';
export type Region = 'ALL' | 'AE' | 'SA' | 'GCC' | 'AFRICA';
export type CoverageLevel = 'primary' | 'secondary' | 'watch' | 'future';
/** FR-DATA-04: A = confirmed/official, B = reliable source, C = single secondary source or estimate. */
export type Confidence = 'A' | 'B' | 'C';
export type Segment = 'K-12' | 'Higher education' | 'Early years' | 'EdTech' | 'Vocational' | 'Education real estate';

export interface Money {
  amount: number; // in millions of the original currency
  currency: string;
  usd: number; // USD millions equivalent (GEO-06)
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

export type OrgType = 'Operator' | 'Investor' | 'Developer' | 'University' | 'EdTech' | 'Adviser' | 'Government body';

export interface Organisation {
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
  keyFacts: { label: string; value: string; confidence: Confidence }[];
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
  sourceId: string;
  confidence: Confidence;
}

export interface ChangeEvent {
  entity: EntityRef;
  type: string;
  date: string;
  text: string;
  sourceId: string;
}

export interface Institution {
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

export interface Project {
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

export interface Deal {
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

export interface Listing {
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
}

export interface Requirement {
  ref: string;
  requirementType: 'Investor' | 'Operator' | 'Developer' | 'University';
  title: string;
  countries: CountryCode[];
  segments: Segment[];
  ticketBand: string;
  dealTypes: string[];
  summary: string;
  origin: ListingOrigin;
  posted: string;
}

export interface Tender {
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

export interface Article {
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
}
