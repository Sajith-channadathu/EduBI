import type { ListingCategory, Listing, ListingOrigin, Requirement, Tender } from './types';

export const categoryLabels: Record<ListingCategory, string> = {
  SALE: 'School or university for sale',
  STAKE: 'Minority stake or growth capital',
  LAND: 'Education land',
  LEASE: 'School building for lease',
  DEVOP: 'Developer seeking operator',
  INVSEEK: 'Investor seeking opportunities',
  BRANCH: 'Branch campus partner',
  FRAN: 'Education franchise',
  JV: 'Joint venture',
  MGMT: 'Management contract',
  PROJ: 'New project seeking partners',
  PPP: 'Government PPP',
  EDTECH: 'EdTech investment or distribution',
};

export const originInfo: Record<ListingOrigin, { badge: string; explain: string }> = {
  olmec_mandate: {
    badge: 'Olmec mandate',
    explain: 'Olmec Consulting, the platform\'s promoter, acts for the owner. Enquiries go to the Olmec deal team. Ordering is the same for all origins.',
  },
  authorised_third_party: {
    badge: 'Authorised listing',
    explain: 'Submitted by the owner or an authorised adviser. EduBI recorded the authority confirmation before publishing.',
  },
  publicly_reported: {
    badge: 'Publicly reported',
    explain: 'Based on a public source such as a government notice or reported sale process. No confidential details.',
  },
};

export const listings: Listing[] = [
  {
    ref: 'EBI-OPP-1001', title: 'Premium British-curriculum K-12 school, Dubai', category: 'SALE', origin: 'olmec_mandate', country: 'AE', location: 'Dubai (established community)',
    segment: 'K-12', dealType: 'Majority or full sale', featured: true, posted: '2026-11-18', expires: '2027-05-18', status: 'Live',
    summary: 'Well-established through-school with a strong inspection record, high utilisation and a long lease. Owner seeking a full or majority sale.',
    fields: [
      { label: 'Curriculum', value: 'British' }, { label: 'Capacity band', value: '1,800–2,200' }, { label: 'Enrolment band', value: '1,500–2,000' },
      { label: 'Revenue band', value: 'AED 60–80m' }, { label: 'EBITDA margin band', value: '20–25%' }, { label: 'Asking range', value: 'USD 90–120m' }, { label: 'Tenure', value: 'Leasehold (24 years remaining)' },
    ],
  },
  {
    ref: 'EBI-OPP-1002', title: 'Growth capital for Saudi K-12 platform (four campuses)', category: 'STAKE', origin: 'authorised_third_party', country: 'SA', location: 'Riyadh and Eastern Province',
    segment: 'K-12', dealType: 'Minority stake', featured: true, posted: '2026-11-02', expires: '2027-05-02', status: 'Live',
    summary: 'Founder-led operator with four campuses seeking a minority partner to fund two new schools.',
    fields: [{ label: 'Amount sought', value: 'USD 30–50m' }, { label: 'Stake offered', value: '20–35%' }, { label: 'Use of funds', value: 'Two new campuses, 2028–2029' }],
  },
  {
    ref: 'EBI-OPP-1003', title: 'Developer seeking operator for 2,000-seat school plot, Dubai', category: 'DEVOP', origin: 'authorised_third_party', country: 'AE', location: 'Dubai, Rimal Crest Valley',
    segment: 'K-12', dealType: 'Build-to-suit lease or JV', posted: '2026-11-06', expires: '2027-05-06', status: 'Live',
    summary: 'School plot in a new 9,000-home community. Developer will build to suit for a selected operator.',
    fields: [{ label: 'Plot size', value: '22,000 m²' }, { label: 'Catchment', value: '9,000 homes, families with young children' }, { label: 'Preferred model', value: 'Lease or JV' }, { label: 'Target opening', value: 'September 2028' }],
    related: [{ kind: 'project', id: 'rimal-crest-valley-school-plot' }, { kind: 'org', id: 'rimal-crest-developments' }],
  },
  {
    ref: 'EBI-OPP-1004', title: 'Second school plot in Riyadh North community seeks K-12 operator', category: 'DEVOP', origin: 'authorised_third_party', country: 'SA', location: 'Riyadh North',
    segment: 'K-12', dealType: 'Lease or management contract', featured: true, posted: '2026-11-25', expires: '2027-05-25', status: 'Live',
    summary: 'The developer of Riyadh North, where a 2,400-seat British school is under construction, seeks a second operator with a different curriculum (American or IB preferred).',
    fields: [{ label: 'Plot size', value: '18,000 m²' }, { label: 'Curriculum sought', value: 'American or IB' }, { label: 'Preferred model', value: 'Build-to-suit lease, management contract' }, { label: 'Target opening', value: '2029' }],
    related: [{ kind: 'project', id: 'nakhla-british-school-riyadh-north' }, { kind: 'org', id: 'najd-gate-real-estate' }],
  },
  {
    ref: 'EBI-OPP-1005', title: 'Education-zoned plot, 18,500 m², north Jeddah', category: 'LAND', origin: 'authorised_third_party', country: 'SA', location: 'North Jeddah',
    segment: 'Education real estate', dealType: 'Sale or long lease', posted: '2026-10-20', expires: '2027-04-20', status: 'Live',
    summary: 'Serviced plot zoned for education next to a new residential district.',
    fields: [{ label: 'Plot size', value: '18,500 m²' }, { label: 'Permitted use', value: 'Education (K-12)' }, { label: 'Terms', value: 'Sale or 30-year lease' }],
  },
  {
    ref: 'EBI-OPP-1006', title: 'Purpose-built school building for lease, Sharjah', category: 'LEASE', origin: 'authorised_third_party', country: 'AE', location: 'Sharjah',
    segment: 'Education real estate', dealType: 'Lease', posted: '2026-09-29', expires: '2027-03-29', status: 'Under offer',
    summary: 'Vacant school building with sports hall and pool, ready for fit-out.',
    fields: [{ label: 'Built-up area', value: '14,200 m²' }, { label: 'Capacity it can house', value: '1,400 students' }, { label: 'Fit-out', value: 'Shell and core plus sports' }, { label: 'Lease terms band', value: '15–25 years' }],
  },
  {
    ref: 'EBI-OPP-1007', title: 'Overseas university seeks investor-developer for UAE branch campus', category: 'BRANCH', origin: 'authorised_third_party', country: 'AE', location: 'Dubai or Abu Dhabi',
    segment: 'Higher education', dealType: 'Partnership', posted: '2026-10-11', expires: '2027-04-11', status: 'Live',
    summary: 'Research university ranked in the global top 300 seeks a partner to fund and develop a campus for 1,500 students.',
    fields: [{ label: 'Home country', value: 'Australia' }, { label: 'Partner sought', value: 'Investor-developer' }, { label: 'Target year', value: '2029' }],
  },
  {
    ref: 'EBI-OPP-1008', title: 'Early-years franchise: territory rights for Saudi Arabia', category: 'FRAN', origin: 'authorised_third_party', country: 'SA', location: 'Saudi Arabia (national)',
    segment: 'Early years', dealType: 'Master franchise', posted: '2026-10-30', expires: '2027-04-30', status: 'Live',
    summary: 'International nursery brand with 60 sites offering a master franchise for the Kingdom.',
    fields: [{ label: 'Fee band', value: 'USD 250–500k upfront' }, { label: 'Territory', value: 'Saudi Arabia' }, { label: 'Support', value: 'Curriculum, training, brand, site selection' }],
  },
  {
    ref: 'EBI-OPP-1009', title: 'School operator seeks JV partner for East Africa expansion', category: 'JV', origin: 'authorised_third_party', country: 'KE', location: 'Kenya, Uganda, Tanzania',
    segment: 'K-12', dealType: 'Joint venture', posted: '2026-09-14', expires: '2027-03-14', status: 'Live',
    summary: 'Mid-fee British-curriculum operator seeks a capital partner for four new schools.',
    fields: [{ label: 'Contribution offered', value: 'Brand, academic model, management' }, { label: 'Contribution sought', value: 'Capital and land' }],
    related: [{ kind: 'org', id: 'savanna-bridge-education' }],
  },
  {
    ref: 'EBI-OPP-1010', title: 'Management contract sought for 1,200-seat school, Muscat', category: 'MGMT', origin: 'authorised_third_party', country: 'OM', location: 'Muscat',
    segment: 'K-12', dealType: 'Management contract', posted: '2026-11-12', expires: '2027-05-12', status: 'Live',
    summary: 'Owner of a new building seeks an experienced operator under a five-year management contract.',
    fields: [{ label: 'Scope', value: 'Full operation' }, { label: 'School size', value: '1,200 seats' }, { label: 'Term sought', value: '5 years, renewable' }],
  },
  {
    ref: 'EBI-OPP-1011', title: 'New university project in Rabat seeks academic partner', category: 'PROJ', origin: 'publicly_reported', country: 'MA', location: 'Rabat',
    segment: 'Higher education', dealType: 'Academic partnership', posted: '2026-10-03', expires: '2027-04-03', status: 'Live', sourceUrl: 'https://example.org/demo-source/rabat-university',
    summary: 'Sponsor of a planned private university reports it is seeking a European academic partner.',
    fields: [{ label: 'Stage', value: 'Land secured, design stage' }, { label: 'Capacity planned', value: '4,000 students' }, { label: 'Opening year', value: '2029' }],
  },
  {
    ref: 'EBI-OPP-1012', title: 'Saudi PPP: 30 schools design, build, finance and maintain (Phase 3)', category: 'PPP', origin: 'publicly_reported', country: 'SA', location: 'Several regions',
    segment: 'K-12', dealType: 'PPP (availability-based)', featured: true, posted: '2026-11-15', expires: '2027-01-28', status: 'Live', sourceUrl: 'https://example.org/demo-source/ksa-ppp-phase-3',
    summary: 'Third phase of a national school PPP programme. Consortia of developers, contractors, financiers and FM providers invited to pre-qualify.',
    fields: [{ label: 'Programme', value: 'Demo National School Infrastructure Programme' }, { label: 'Model', value: 'DBFM, availability-based, 25 years' }, { label: 'Deadline', value: '28 Jan 2027' }],
    related: [{ kind: 'tender', id: 'ksa-ppp-schools-phase-3' }],
  },
  {
    ref: 'EBI-OPP-1013', title: 'Arabic K-12 assessment platform seeks GCC distribution partner', category: 'EDTECH', origin: 'authorised_third_party', country: 'SA', location: 'GCC',
    segment: 'EdTech', dealType: 'Distribution partnership', posted: '2026-10-22', expires: '2027-04-22', status: 'Live',
    summary: 'Assessment platform used by 400 schools seeks distributors in Kuwait, Qatar and Oman.',
    fields: [{ label: 'Product category', value: 'Assessment and analytics' }, { label: 'Stage', value: 'Series B' }, { label: 'Markets', value: 'Kuwait, Qatar, Oman' }],
  },
  {
    ref: 'EBI-OPP-1014', title: 'Affordable private school group (3 campuses), Lagos', category: 'SALE', origin: 'authorised_third_party', country: 'NG', location: 'Lagos',
    segment: 'K-12', dealType: 'Majority sale', posted: '2026-08-08', expires: '2027-02-08', status: 'Live',
    summary: 'Profitable low-fee school group with 2,600 students seeking a majority buyer.',
    fields: [{ label: 'Enrolment band', value: '2,500–3,000' }, { label: 'Revenue band', value: 'USD 3–5m' }, { label: 'Asking range', value: 'USD 8–12m' }],
  },
  {
    ref: 'EBI-OPP-1015', title: 'Minority stake in private university, Greater Cairo', category: 'STAKE', origin: 'olmec_mandate', country: 'EG', location: 'Greater Cairo',
    segment: 'Higher education', dealType: 'Minority stake', posted: '2026-11-08', expires: '2027-05-08', status: 'Live',
    summary: 'Accredited private university with 6,000 students seeks a strategic minority investor.',
    fields: [{ label: 'Amount sought', value: 'USD 20–35m' }, { label: 'Stake offered', value: '20–30%' }, { label: 'Use of funds', value: 'New medical faculty' }],
  },
];

export const requirements: Requirement[] = [
  { ref: 'EBI-REQ-2001', requirementType: 'Investor', title: 'GCC family office seeks K-12 platform acquisitions', countries: ['AE', 'SA'], segments: ['K-12'], ticketBand: 'USD 50–150m', dealTypes: ['Acquisition', 'Majority stake'], summary: 'Seeks established operators with 3+ campuses and strong inspection outcomes. Open to founder rollover.', origin: 'olmec_mandate', posted: '2026-11-21' },
  { ref: 'EBI-REQ-2002', requirementType: 'Investor', title: 'Pan-African PE fund seeks affordable school groups', countries: ['NG', 'KE', 'EG', 'ZA'], segments: ['K-12'], ticketBand: 'USD 10–30m', dealTypes: ['Majority stake', 'Minority stake'], summary: 'Looking for groups with 2,000+ students and a track record of fee collection above 90%.', origin: 'authorised_third_party', posted: '2026-11-04' },
  { ref: 'EBI-REQ-2003', requirementType: 'Operator', title: 'UK school group seeks developers for new campuses in KSA', countries: ['SA'], segments: ['K-12'], ticketBand: 'Not applicable', dealTypes: ['Build-to-suit lease', 'Management contract'], summary: 'Seeks plots of 15,000 m² or more in Riyadh, Jeddah and Eastern Province communities.', origin: 'authorised_third_party', posted: '2026-10-28' },
  { ref: 'EBI-REQ-2004', requirementType: 'Operator', title: 'IB operator seeks school acquisitions in Dubai and Abu Dhabi', countries: ['AE'], segments: ['K-12'], ticketBand: 'USD 30–80m', dealTypes: ['Acquisition'], summary: 'Single schools or small groups rated good or better, 1,000+ students.', origin: 'authorised_third_party', posted: '2026-10-15' },
  { ref: 'EBI-REQ-2005', requirementType: 'Developer', title: 'Master developer seeks university operator for knowledge district', countries: ['SA'], segments: ['Higher education'], ticketBand: 'Not applicable', dealTypes: ['Lease', 'JV'], summary: 'Purpose-built campus available for a branch campus or private university, 2029 delivery.', origin: 'authorised_third_party', posted: '2026-11-11' },
  { ref: 'EBI-REQ-2006', requirementType: 'University', title: 'Asian university seeks branch campus partner in the UAE', countries: ['AE'], segments: ['Higher education'], ticketBand: 'Not applicable', dealTypes: ['Partnership'], summary: 'Engineering-focused university seeks a free-zone or developer partner.', origin: 'authorised_third_party', posted: '2026-09-30' },
  { ref: 'EBI-REQ-2007', requirementType: 'Investor', title: 'Real estate fund seeks school sale-and-leaseback deals in the GCC', countries: ['AE', 'SA', 'QA', 'KW'], segments: ['Education real estate'], ticketBand: 'USD 100–300m', dealTypes: ['Sale and leaseback'], summary: 'Portfolio or single assets with 15+ year leases to established operators.', origin: 'authorised_third_party', posted: '2026-11-17' },
  { ref: 'EBI-REQ-2008', requirementType: 'Operator', title: 'Early-years brand seeks master franchisees in Africa', countries: ['NG', 'KE', 'ZA', 'MA'], segments: ['Early years'], ticketBand: 'USD 0.5–2m', dealTypes: ['Franchise'], summary: 'Partners with real estate access and early-years experience preferred.', origin: 'authorised_third_party', posted: '2026-10-09' },
];

export const tenders: Tender[] = [
  { slug: 'ksa-ppp-schools-phase-3', title: 'PPP: design, build, finance and maintain 30 schools (Phase 3)', issuer: 'Demo National School Infrastructure Programme', country: 'SA', category: 'PPP', summary: 'Pre-qualification for consortia to deliver 30 K-12 schools under a 25-year availability-based contract.', published: '2026-11-15', deadline: '2027-01-28', estValue: 'SAR 2.1bn (estimate)', status: 'Open', documents: ['Request for qualification (demo)', 'Programme overview (demo)'], related: [{ kind: 'listing', id: 'EBI-OPP-1012' }] },
  { slug: 'ae-school-transport-north', title: 'Student transport services for 14 public schools', issuer: 'Northern Emirates Schools Authority (fictional)', country: 'AE', category: 'Services', summary: 'Three-year contract for bus transport, tracking and supervision.', published: '2026-11-10', deadline: '2026-12-09', estValue: 'AED 28m', status: 'Closing soon', documents: ['Tender notice (demo)'] },
  { slug: 'ae-lms-licences', title: 'Learning management system licences for 120 schools', issuer: 'Demo Federal Education Procurement Office', country: 'AE', category: 'EdTech', summary: 'Licences, integration and teacher training for a cloud LMS.', published: '2026-11-20', deadline: '2027-01-15', status: 'Open', documents: ['Scope of work (demo)', 'Technical requirements (demo)'] },
  { slug: 'sa-teacher-pd-framework', title: 'Teacher professional development framework', issuer: 'Demo National Teacher Academy', country: 'SA', category: 'Consulting', summary: 'Design of a national CPD framework and pilot in 200 schools.', published: '2026-11-05', deadline: '2027-01-06', estValue: 'SAR 15m', status: 'Open', documents: ['Terms of reference (demo)'] },
  { slug: 'sa-fm-eastern-cluster', title: 'Facilities maintenance for 85 schools, Eastern cluster', issuer: 'Demo Eastern Region Education Office', country: 'SA', category: 'Facilities', summary: 'Hard and soft FM for a cluster of public schools.', published: '2026-11-01', deadline: '2026-12-12', estValue: 'SAR 64m', status: 'Closing soon', documents: ['Tender notice (demo)', 'Asset list (demo)'] },
  { slug: 'om-muscat-ppp-schools', title: 'PPP: six schools in Muscat Governorate', issuer: 'Demo Oman Partnership Office', country: 'OM', category: 'PPP', summary: 'Expression of interest for a DBFM package of six schools.', published: '2026-09-15', deadline: '2027-02-20', estValue: 'OMR 48m (estimate)', status: 'Open', documents: ['EOI notice (demo)'], related: [{ kind: 'project', id: 'muscat-ppp-schools' }] },
  { slug: 'qa-stem-labs', title: 'STEM laboratory fit-out for 22 schools', issuer: 'Demo Qatar Schools Estates Office', country: 'QA', category: 'Fit-out', summary: 'Supply and installation of STEM labs.', published: '2026-08-02', deadline: '2026-10-01', status: 'Closed', documents: ['Tender notice (demo)'] },
  { slug: 'ke-digital-classrooms', title: 'Digital classrooms pilot in 300 schools', issuer: 'Demo Kenya Education Digital Office', country: 'KE', category: 'EdTech', summary: 'Devices, connectivity and content for a pilot. Awarded to a consortium (names withheld in demo).', published: '2026-05-20', deadline: '2026-07-15', status: 'Awarded', documents: ['Award notice (demo)'] },
];
