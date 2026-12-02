// Admin-side demonstration data (enquiry inbox, review queue, agents). Fictional.

export type EnquiryType =
  | 'General enquiry' | 'Listing enquiry' | 'Submit an opportunity' | 'Post a requirement' | 'Advisory request'
  | 'Advertising' | 'Submit news or project' | 'Interview request' | 'Correction or takedown';

export type EnquiryStatus = 'New' | 'Qualified' | 'Forwarded' | 'In discussion' | 'Closed' | 'Spam';

/** Structured consent record (FR-ENQ-10): what was agreed, when, and under which wording. */
export interface ConsentRecord {
  dataProcessing: boolean;
  newsletter: boolean;
  thirdPartyReferral: boolean; // e.g. referral to Olmec advisory or to a lister
  recordedAt: string;
  wordingVersion: string;
}

export interface Enquiry {
  ref: string;
  consents: ConsentRecord;
  /** Additional form-specific fields stored as structured data, keyed by field name. */
  fields: Record<string, string>;
  type: EnquiryType;
  name: string;
  organisation: string;
  role: string;
  email: string;
  country: string;
  message: string;
  related?: string; // e.g. listing ref or page
  received: string;
  status: EnquiryStatus;
  owner: string;
  routedTo?: string;
}

export const seedEnquiries: Enquiry[] = [
  { ref: 'EBI-ENQ-25871', consents: { dataProcessing: true, newsletter: true, thirdPartyReferral: true, recordedAt: '2026-12-02T09:14', wordingVersion: 'consent-v1' }, fields: { investorType: 'Family office', ticket: 'Over USD 100m' }, type: 'Listing enquiry', name: 'Demo Investor A', organisation: 'Fictional Family Office', role: 'Investment Director', email: 'demo-a@example.com', country: 'Saudi Arabia', message: 'Interested in the Dubai British school. Ticket USD 100m+. Please share next steps.', related: 'EBI-OPP-1001', received: '2 Dec, 09:14', status: 'New', owner: 'Unassigned' },
  { ref: 'EBI-ENQ-25866', consents: { dataProcessing: true, newsletter: false, thirdPartyReferral: true, recordedAt: '2026-11-24', wordingVersion: 'consent-v1' }, fields: {}, type: 'Advisory request', name: 'Demo Operator B', organisation: 'Fictional Schools Co.', role: 'CEO', email: 'demo-b@example.com', country: 'UAE', message: 'Need a feasibility study for a 1,500-seat school in Abu Dhabi.', related: '/enquire/advisory', received: '1 Dec, 16:40', status: 'Qualified', owner: 'R. Editor (demo)', routedTo: 'Olmec advisory (with consent)' },
  { ref: 'EBI-ENQ-25860', consents: { dataProcessing: true, newsletter: false, thirdPartyReferral: false, recordedAt: '2026-11-24', wordingVersion: 'consent-v1' }, fields: {}, type: 'Listing enquiry', name: 'Demo Developer C', organisation: 'Fictional Estates', role: 'Head of Community Assets', email: 'demo-c@example.com', country: 'Saudi Arabia', message: 'We operate in Riyadh North adjacent communities; interested in the second plot.', related: 'EBI-OPP-1004', received: '1 Dec, 11:02', status: 'Forwarded', owner: 'S. Admin (demo)', routedTo: 'Lister' },
  { ref: 'EBI-ENQ-25851', consents: { dataProcessing: true, newsletter: false, thirdPartyReferral: false, recordedAt: '2026-11-24', wordingVersion: 'consent-v1' }, fields: {}, type: 'Post a requirement', name: 'Demo Fund D', organisation: 'Fictional Capital Partners', role: 'Partner', email: 'demo-d@example.com', country: 'Kenya', message: 'Seeking school groups in East Africa, USD 5–15m.', received: '29 Nov, 13:25', status: 'In discussion', owner: 'S. Admin (demo)' },
  { ref: 'EBI-ENQ-25839', consents: { dataProcessing: true, newsletter: false, thirdPartyReferral: false, recordedAt: '2026-11-24', wordingVersion: 'consent-v1' }, fields: {}, type: 'Correction or takedown', name: 'Demo Reader E', organisation: 'Wadi Noor Schools', role: 'Communications', email: 'demo-e@example.com', country: 'Saudi Arabia', message: 'Opening year on the Makkah Road project should read 2027.', related: '/projects/wadi-noor-makkah-road', received: '27 Nov, 10:05', status: 'Closed', owner: 'R. Editor (demo)' },
  { ref: 'EBI-ENQ-25822', consents: { dataProcessing: true, newsletter: false, thirdPartyReferral: false, recordedAt: '2026-11-24', wordingVersion: 'consent-v1' }, fields: {}, type: 'Interview request', name: 'Demo Executive F', organisation: 'Fictional University', role: 'Provost', email: 'demo-f@example.com', country: 'Egypt', message: 'Would like to discuss our new campus.', received: '25 Nov, 08:50', status: 'New', owner: 'Unassigned' },
  { ref: 'EBI-ENQ-25810', consents: { dataProcessing: true, newsletter: false, thirdPartyReferral: false, recordedAt: '2026-11-24', wordingVersion: 'consent-v1' }, fields: {}, type: 'General enquiry', name: 'Demo Sender G', organisation: '—', role: '—', email: 'spam@example.com', country: '—', message: 'Buy followers now!!!', received: '24 Nov, 03:12', status: 'Spam', owner: 'Auto (honeypot)' },
];

// ---- Review queue (ADM-05): agent drafts and candidate records awaiting a human decision ----
export type ReviewKind = 'News draft' | 'Project candidate' | 'Project status change' | 'Transaction candidate' | 'Tender candidate' | 'Directory enrichment' | 'Listing draft' | 'Interview draft';

export interface ReviewTask {
  id: string;
  kind: ReviewKind;
  title: string;
  agent: string;
  promptVersion: string;
  confidence: number; // 0-1 model confidence
  country: string;
  sourceName: string;
  sourceExcerpt: string;
  draft: string;
  fields: { field: string; value: string; span?: string; current?: string }[];
  created: string;
  priority: 'High' | 'Normal';
  flags?: string[];
}

export const reviewTasks: ReviewTask[] = [
  {
    id: 'RT-4021', kind: 'News draft', title: 'Najd Gate opens operator process for Riyadh North second school plot', agent: 'News sourcing agent', promptVersion: 'news-v3.2', confidence: 0.91, country: 'Saudi Arabia',
    sourceName: 'Gulf Business Wire (fictional)', created: '2 Dec, 07:12', priority: 'High',
    sourceExcerpt: '…Najd Gate Real Estate said it had appointed advisers to select an operator for the second education plot in its Riyadh North community, with a preference for American or IB curricula…',
    draft: 'Najd Gate Real Estate has begun looking for an operator for the second school plot in its Riyadh North community, where Nakhla Education Group started building a 2,400-seat British school last week. The developer prefers an American or IB curriculum.',
    fields: [{ field: 'Mentions', value: 'Najd Gate Real Estate; Nakhla Education Group; Riyadh North project' }, { field: 'Country', value: 'Saudi Arabia' }, { field: 'Topic', value: 'New schools' }],
  },
  {
    id: 'RT-4020', kind: 'Project status change', title: 'Sandline Academy, Al Reem Island: Under construction → Opening announced', agent: 'News sourcing agent', promptVersion: 'extract-v2.4', confidence: 0.78, country: 'UAE',
    sourceName: 'Sandline Schools investor news', created: '2 Dec, 06:40', priority: 'High',
    sourceExcerpt: '…admissions for Sandline Academy Al Reem will open in January ahead of a September 2027 opening…',
    draft: 'Proposed status change with dated source.',
    fields: [{ field: 'Status', value: 'Opening announced', current: 'Under construction', span: 'ahead of a September 2027 opening' }, { field: 'Opening year', value: '2027', current: '2027', span: 'September 2027' }],
    flags: ['Status changes always need human approval (FR-SRC-07)'],
  },
  {
    id: 'RT-4019', kind: 'Transaction candidate', title: 'Possible acquisition: Oryx Gate in talks for Bahrain school', agent: 'News sourcing agent', promptVersion: 'extract-v2.4', confidence: 0.52, country: 'Bahrain',
    sourceName: 'Arabian Markets Daily (fictional)', created: '2 Dec, 05:58', priority: 'Normal',
    sourceExcerpt: '…people familiar with the matter said Oryx Gate was in early talks about a school in Manama…',
    draft: 'Candidate transaction from an unconfirmed report.',
    fields: [{ field: 'Type', value: 'Acquisition' }, { field: 'Acquirer', value: 'Oryx Gate Investments' }, { field: 'Target', value: 'Unnamed school, Manama' }, { field: 'Value', value: '(empty: not stated by source)' }],
    flags: ['Single anonymous-source report', 'Secondary market: needs a reliable source (FR-SRC-10)'],
  },
  {
    id: 'RT-4018', kind: 'Directory enrichment', title: 'Nakhla Education Group: enrolment 3,490 → 3,620', agent: 'Directory enrichment agent', promptVersion: 'enrich-v1.7', confidence: 0.84, country: 'Saudi Arabia',
    sourceName: 'Nakhla Education Group press room', created: '1 Dec, 22:15', priority: 'Normal',
    sourceExcerpt: '…welcomed 3,620 students across its two campuses this academic year…',
    draft: 'Field update with versioned history (old value kept).',
    fields: [{ field: 'Enrolment', value: '3,620', current: '3,490', span: 'welcomed 3,620 students' }, { field: 'Confidence', value: 'A (company statement)', current: 'B' }],
  },
  {
    id: 'RT-4017', kind: 'Tender candidate', title: 'Demo ministry: school canteen services, 40 schools', agent: 'Tender extraction', promptVersion: 'tender-v1.3', confidence: 0.88, country: 'UAE',
    sourceName: 'Demo UAE government procurement portal', created: '1 Dec, 19:30', priority: 'Normal',
    sourceExcerpt: '…Tender No. DEMO-2026-118: Provision of catering services for 40 schools. Closing date 05/01/2027…',
    draft: 'Selected tender candidate.',
    fields: [{ field: 'Title', value: 'School catering services, 40 schools' }, { field: 'Deadline', value: '5 Jan 2027', span: 'Closing date 05/01/2027' }, { field: 'Category', value: 'Services' }],
  },
  {
    id: 'RT-4016', kind: 'Project candidate', title: 'New project: Falaj Learning school in Sohar', agent: 'News sourcing agent', promptVersion: 'extract-v2.4', confidence: 0.69, country: 'Oman',
    sourceName: 'Gulf Business Wire (fictional)', created: '1 Dec, 16:02', priority: 'Normal',
    sourceExcerpt: '…Falaj Learning plans a 900-student school in Sohar, opening in 2028…',
    draft: 'Candidate project record.',
    fields: [{ field: 'Operator', value: 'Falaj Learning Company' }, { field: 'City', value: 'Sohar' }, { field: 'Capacity', value: '900', span: '900-student school' }, { field: 'Opening year', value: '2028' }],
  },
  {
    id: 'RT-4015', kind: 'Listing draft', title: 'EBI-OPP-1017 draft: Nursery group for sale, Abu Dhabi', agent: 'Listing screening (admin aid)', promptVersion: 'screen-v1.1', confidence: 0.8, country: 'UAE',
    sourceName: 'EduBI submission form', created: '1 Dec, 11:44', priority: 'High',
    sourceExcerpt: 'Submission EBI-ENQ-25840 from an authorised adviser.',
    draft: 'Established group of three nurseries in Abu Dhabi with strong occupancy, seeking a full sale.',
    fields: [{ field: 'Category', value: 'SALE' }, { field: 'Origin', value: 'authorised_third_party' }, { field: 'Authority record', value: 'Call with adviser, 30 Nov (S. Admin)' }],
    flags: ['Identifying detail removed: nursery brand name in original text', 'Second approver required (FR-MKT-05)'],
  },
];

// ---- AI agents (ADM-06) ----
export interface Agent {
  id: string; name: string; purpose: string; status: 'Running' | 'Paused' | 'Error'; promptVersion: string; model: string;
  runsToday: number; itemsProposed: number; approvalRate: number; errors: number; lastRun: string;
}
export const agents: Agent[] = [
  { id: 'news', name: 'News sourcing agent', purpose: 'Reads allowlisted sources, drafts briefs and extracts projects, deals and ownership changes.', status: 'Running', promptVersion: 'news-v3.2 / extract-v2.4', model: 'LLM (configurable)', runsToday: 18, itemsProposed: 41, approvalRate: 0.73, errors: 1, lastRun: '2 Dec, 07:15' },
  { id: 'tender', name: 'Tender extraction', purpose: 'Reads procurement portals for UAE and KSA and proposes education-relevant tenders.', status: 'Running', promptVersion: 'tender-v1.3', model: 'LLM (configurable)', runsToday: 6, itemsProposed: 9, approvalRate: 0.56, errors: 0, lastRun: '2 Dec, 05:45' },
  { id: 'enrich', name: 'Directory enrichment agent', purpose: 'Checks official websites and registers to propose field updates with source spans.', status: 'Running', promptVersion: 'enrich-v1.7', model: 'LLM (configurable)', runsToday: 4, itemsProposed: 22, approvalRate: 0.86, errors: 0, lastRun: '1 Dec, 22:15' },
  { id: 'screen', name: 'Listing screening (admin aid)', purpose: 'Flags identifying details in listing drafts, checks completeness, suggests a teaser. Never publishes.', status: 'Paused', promptVersion: 'screen-v1.1', model: 'LLM (configurable)', runsToday: 0, itemsProposed: 3, approvalRate: 1, errors: 0, lastRun: '1 Dec, 11:44' },
];

export const agentLog: { time: string; agent: string; event: string; level: 'info' | 'warn' | 'error' }[] = [
  { time: '07:15', agent: 'News sourcing agent', event: 'Run complete: 23 items fetched, 4 duplicates merged, 3 drafts proposed', level: 'info' },
  { time: '07:12', agent: 'News sourcing agent', event: 'Drafted RT-4021 (confidence 0.91), linked 3 entities', level: 'info' },
  { time: '06:58', agent: 'News sourcing agent', event: 'Skipped source "Lagos Startup Notes": permission Blocked', level: 'warn' },
  { time: '06:40', agent: 'News sourcing agent', event: 'Extracted project status change RT-4020 from company release', level: 'info' },
  { time: '05:58', agent: 'News sourcing agent', event: 'Low-confidence transaction candidate RT-4019 flagged for secondary market rule', level: 'warn' },
  { time: '05:45', agent: 'Tender extraction', event: 'Run complete: 31 notices scanned, 1 education-relevant', level: 'info' },
  { time: '04:10', agent: 'News sourcing agent', event: 'Timeout fetching demo Egypt gazette (permission Pending, not retried)', level: 'error' },
];
