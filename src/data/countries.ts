import type { Country, Source } from './types';

// Countries are configuration, not code (GEO-03). All statistics are fictional demonstration values.
const AS_OF = 'Oct 2026';

export const countries: Country[] = [
  {
    iso: 'AE', name: 'United Arab Emirates', region: 'GCC', coverage: 'primary', currency: 'AED',
    summary: 'The most active private K-12 market in the region, with steady new-school approvals, operator consolidation and growing branch-campus activity in higher education.',
    regulatorNote: 'Federal ministry plus emirate-level regulators in the larger emirates. Inspection ratings and fee frameworks differ by emirate.',
    curricula: ['British', 'American', 'IB', 'Indian (CBSE)', 'UAE national', 'French'],
    stats: [
      { label: 'Private K-12 schools', value: '642', asOf: AS_OF, source: 'EduBI directory (demo)', confidence: 'B' },
      { label: 'Private K-12 enrolment', value: '812,000', asOf: AS_OF, source: 'Demo regulator dataset', confidence: 'B' },
      { label: 'Projects in pipeline', value: '7', note: 'Announced or later, with a source', asOf: AS_OF, source: 'EduBI projects tracker', confidence: 'A' },
      { label: 'Deals, last 12 months', value: '9', asOf: AS_OF, source: 'EduBI transactions database', confidence: 'A' },
      { label: 'Median annual fee (K-12)', value: 'AED 38,500', asOf: AS_OF, source: 'Demo fee survey', confidence: 'C' },
      { label: 'Seats added 2026', value: '14,200', asOf: AS_OF, source: 'EduBI projects tracker', confidence: 'B' },
    ],
  },
  {
    iso: 'SA', name: 'Saudi Arabia', region: 'GCC', coverage: 'primary', currency: 'SAR',
    summary: 'The largest addressable market in the GCC. Private-sector participation targets, PPP school programmes and new giga-project communities are driving operator entry.',
    regulatorNote: 'National ministry with licensing for private and international schools; PPP programmes run through national privatisation channels.',
    curricula: ['Saudi national', 'American', 'British', 'IB', 'Indian (CBSE)', 'Pakistani'],
    stats: [
      { label: 'Private and international schools', value: '2,180', asOf: AS_OF, source: 'EduBI directory (demo)', confidence: 'B' },
      { label: 'Private-sector share of enrolment', value: '13.4%', asOf: AS_OF, source: 'Demo regulator dataset', confidence: 'B' },
      { label: 'Projects in pipeline', value: '6', note: 'Announced or later, with a source', asOf: AS_OF, source: 'EduBI projects tracker', confidence: 'A' },
      { label: 'Deals, last 12 months', value: '7', asOf: AS_OF, source: 'EduBI transactions database', confidence: 'A' },
      { label: 'Median annual fee (international)', value: 'SAR 41,000', asOf: AS_OF, source: 'Demo fee survey', confidence: 'C' },
      { label: 'Open PPP and tender items', value: '4', asOf: AS_OF, source: 'EduBI tenders', confidence: 'A' },
    ],
  },
  { iso: 'QA', name: 'Qatar', region: 'GCC', coverage: 'secondary', currency: 'QAR', summary: 'Selected coverage of new private schools and higher-education partnerships.', regulatorNote: 'National ministry licenses private schools.', curricula: ['British', 'American', 'IB', 'Qatari national'], stats: [{ label: 'Projects in pipeline', value: '2', asOf: AS_OF, source: 'EduBI projects tracker', confidence: 'A' }, { label: 'Deals, last 12 months', value: '1', asOf: AS_OF, source: 'EduBI transactions database', confidence: 'A' }] },
  { iso: 'KW', name: 'Kuwait', region: 'GCC', coverage: 'secondary', currency: 'KWD', summary: 'Selected coverage of private school transactions and expansions.', regulatorNote: 'National ministry licenses private schools.', curricula: ['American', 'British', 'Kuwaiti national'], stats: [{ label: 'Deals, last 12 months', value: '1', asOf: AS_OF, source: 'EduBI transactions database', confidence: 'A' }] },
  { iso: 'BH', name: 'Bahrain', region: 'GCC', coverage: 'secondary', currency: 'BHD', summary: 'Selected coverage, mainly higher education and EdTech.', regulatorNote: 'Separate quality authority for schools and universities.', curricula: ['British', 'American', 'Bahraini national'], stats: [{ label: 'Projects in pipeline', value: '1', asOf: AS_OF, source: 'EduBI projects tracker', confidence: 'A' }] },
  { iso: 'OM', name: 'Oman', region: 'GCC', coverage: 'secondary', currency: 'OMR', summary: 'Selected coverage of PPP school programmes and private universities.', regulatorNote: 'National ministry; higher education under a separate ministry.', curricula: ['Omani national', 'British', 'Indian (CBSE)'], stats: [{ label: 'Open PPP and tender items', value: '1', asOf: AS_OF, source: 'EduBI tenders', confidence: 'A' }] },
  { iso: 'EG', name: 'Egypt', region: 'Africa', coverage: 'secondary', currency: 'EGP', summary: 'Selected coverage of private universities and K-12 platform deals.', regulatorNote: 'National ministries for pre-university and higher education.', curricula: ['Egyptian national', 'British (IGCSE)', 'American'], stats: [{ label: 'Deals, last 12 months', value: '2', asOf: AS_OF, source: 'EduBI transactions database', confidence: 'A' }] },
  { iso: 'MA', name: 'Morocco', region: 'Africa', coverage: 'secondary', currency: 'MAD', summary: 'Selected coverage of private higher education and French-curriculum schools.', regulatorNote: 'National ministry; private higher education accreditation.', curricula: ['Moroccan national', 'French'], stats: [{ label: 'Projects in pipeline', value: '1', asOf: AS_OF, source: 'EduBI projects tracker', confidence: 'A' }] },
  { iso: 'NG', name: 'Nigeria', region: 'Africa', coverage: 'secondary', currency: 'NGN', summary: 'Selected coverage of private school groups and EdTech funding.', regulatorNote: 'Federal and state-level oversight.', curricula: ['Nigerian national', 'British'], stats: [{ label: 'Deals, last 12 months', value: '1', asOf: AS_OF, source: 'EduBI transactions database', confidence: 'A' }] },
  { iso: 'KE', name: 'Kenya', region: 'Africa', coverage: 'secondary', currency: 'KES', summary: 'Selected coverage of affordable private schools and EdTech.', regulatorNote: 'National ministry; competency-based curriculum transition.', curricula: ['Kenyan CBC', 'British'], stats: [{ label: 'Deals, last 12 months', value: '1', asOf: AS_OF, source: 'EduBI transactions database', confidence: 'A' }] },
  { iso: 'ZA', name: 'South Africa', region: 'Africa', coverage: 'secondary', currency: 'ZAR', summary: 'Selected coverage of listed and private school groups and private higher education.', regulatorNote: 'National basic and higher education departments.', curricula: ['South African CAPS', 'IEB', 'British'], stats: [{ label: 'Projects in pipeline', value: '1', asOf: AS_OF, source: 'EduBI projects tracker', confidence: 'A' }] },
];

export const sources: Source[] = [
  { id: 'src-ae-reg', name: 'Demo UAE school approvals register', type: 'Official register', permission: 'Allowed', reliability: 'High', country: 'AE', lastFetched: '2 Dec 2026, 06:10', itemsThisMonth: 4 },
  { id: 'src-sa-reg', name: 'Demo KSA private school licensing notices', type: 'Regulator notice', permission: 'Allowed', reliability: 'High', country: 'SA', lastFetched: '2 Dec 2026, 06:12', itemsThisMonth: 6 },
  { id: 'src-sa-ppp', name: 'Demo KSA PPP programme notices', type: 'Procurement portal', permission: 'Allowed', reliability: 'High', country: 'SA', lastFetched: '2 Dec 2026, 05:40', itemsThisMonth: 2 },
  { id: 'src-ae-proc', name: 'Demo UAE government procurement portal', type: 'Procurement portal', permission: 'Allowed', reliability: 'High', country: 'AE', lastFetched: '2 Dec 2026, 05:45', itemsThisMonth: 3 },
  { id: 'src-gulf-biz', name: 'Gulf Business Wire (fictional)', type: 'Established media', permission: 'Allowed (headlines only)', reliability: 'Medium', country: 'Multi', lastFetched: '2 Dec 2026, 07:00', itemsThisMonth: 38 },
  { id: 'src-arab-markets', name: 'Arabian Markets Daily (fictional)', type: 'Established media', permission: 'Allowed (headlines only)', reliability: 'Medium', country: 'Multi', lastFetched: '2 Dec 2026, 06:55', itemsThisMonth: 27 },
  { id: 'src-afr-edu', name: 'Africa Education Ledger (fictional)', type: 'Established media', permission: 'Allowed', reliability: 'Medium', country: 'Multi', lastFetched: '1 Dec 2026, 22:30', itemsThisMonth: 11 },
  { id: 'src-nakhla-ir', name: 'Nakhla Education Group press room', type: 'Company release', permission: 'Allowed', reliability: 'High', country: 'SA', lastFetched: '2 Dec 2026, 04:00', itemsThisMonth: 2 },
  { id: 'src-sandline-ir', name: 'Sandline Schools investor news', type: 'Company release', permission: 'Allowed', reliability: 'High', country: 'AE', lastFetched: '2 Dec 2026, 04:05', itemsThisMonth: 1 },
  { id: 'src-saqr-ir', name: 'Saqr Ridge Capital news', type: 'Company release', permission: 'Allowed', reliability: 'High', country: 'AE', lastFetched: '1 Dec 2026, 18:20', itemsThisMonth: 1 },
  { id: 'src-eg-gazette', name: 'Demo Egypt official gazette extracts', type: 'Official register', permission: 'Pending', reliability: 'High', country: 'EG', lastFetched: 'Not fetched', itemsThisMonth: 0 },
  { id: 'src-ng-blog', name: 'Lagos Startup Notes (fictional blog)', type: 'Established media', permission: 'Blocked', reliability: 'Low', country: 'NG', lastFetched: 'Blocked', itemsThisMonth: 0 },
  { id: 'src-submission', name: 'EduBI submission form', type: 'Submission', permission: 'Allowed', reliability: 'Medium', country: 'Multi', lastFetched: 'Continuous', itemsThisMonth: 9 },
];
