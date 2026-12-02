import type { Deal, Project } from './types';

export const projects: Project[] = [
  {
    id: 'PRJ-000001', slug: 'nakhla-british-school-riyadh-north', name: 'Nakhla British School, Riyadh North', type: 'New school',
    developer: 'najd-gate-real-estate', operator: 'nakhla-education', country: 'SA', city: 'Riyadh', segment: 'K-12',
    curricula: ['British'], capacity: 2400, openingYear: 2028, investment: { amount: 260, currency: 'SAR', usd: 69.3, fxDate: '2025-11-12' },
    status: 'Under construction', confidence: 'A', partnerSought: 'EBI-OPP-1004',
    description: 'A through-school (FS1 to Year 13) on the first of two school plots in the Riyadh North community. The developer is building to suit and will lease the campus to Nakhla on a long-term lease. The second plot is being offered to another operator.',
    history: [
      { status: 'Announced', date: '2025-11-12', sourceId: 'src-nakhla-ir' },
      { status: 'Planning approved', date: '2026-04-03', sourceId: 'src-sa-reg' },
      { status: 'Under construction', date: '2026-11-24', sourceId: 'src-nakhla-ir' },
    ],
  },
  {
    id: 'PRJ-000002', slug: 'nakhla-american-academy-khobar', name: 'Nakhla American Academy, Al Khobar', type: 'New school',
    operator: 'nakhla-education', country: 'SA', city: 'Al Khobar', segment: 'K-12', curricula: ['American'], capacity: 1600, openingYear: 2029,
    status: 'Announced', confidence: 'B', description: 'Third Nakhla campus, the group\'s first in the Eastern Province. Developer and site not yet disclosed.',
    history: [{ status: 'Announced', date: '2026-10-07', sourceId: 'src-nakhla-ir' }],
  },
  {
    id: 'PRJ-000003', slug: 'sandline-creek-harbour', name: 'Sandline School, Creek Harbour', type: 'New school',
    developer: 'rimal-crest-developments', operator: 'sandline-schools', country: 'AE', city: 'Dubai', segment: 'K-12', curricula: ['British'], capacity: 2000, openingYear: 2025,
    investment: { amount: 210, currency: 'AED', usd: 57.2, fxDate: '2022-05-10' }, status: 'Opened', confidence: 'A', institution: 'sandline-school-creek-harbour',
    description: 'Opened in August 2025 and converted to an institution record (FR-PRJ-04). The project history is kept on the institution profile.',
    history: [
      { status: 'Announced', date: '2022-05-10', sourceId: 'src-sandline-ir' },
      { status: 'Planning approved', date: '2022-11-01', sourceId: 'src-ae-reg' },
      { status: 'Under construction', date: '2023-03-15', sourceId: 'src-gulf-biz' },
      { status: 'Opening announced', date: '2025-01-20', sourceId: 'src-sandline-ir' },
      { status: 'Opened', date: '2025-08-25', sourceId: 'src-ae-reg' },
    ],
  },
  {
    id: 'PRJ-000004', slug: 'sandline-academy-al-reem', name: 'Sandline Academy, Al Reem Island', type: 'New school',
    developer: 'rimal-crest-developments', operator: 'sandline-schools', country: 'AE', city: 'Abu Dhabi', segment: 'K-12', curricula: ['British', 'IB'], capacity: 1800, openingYear: 2027,
    investment: { amount: 185, currency: 'AED', usd: 50.4, fxDate: '2025-06-01' }, status: 'Under construction', confidence: 'B',
    description: 'Sandline\'s first Abu Dhabi school, on a build-to-suit basis with Rimal Crest.',
    history: [
      { status: 'Announced', date: '2025-06-01', sourceId: 'src-gulf-biz' },
      { status: 'Planning approved', date: '2025-12-09', sourceId: 'src-ae-reg' },
      { status: 'Under construction', date: '2026-03-22', sourceId: 'src-sandline-ir' },
    ],
  },
  {
    id: 'PRJ-000005', slug: 'rimal-crest-valley-school-plot', name: 'Rimal Crest Valley school plot', type: 'New school',
    developer: 'rimal-crest-developments', country: 'AE', city: 'Dubai', segment: 'K-12', curricula: ['To be decided by operator'], capacity: 2000, openingYear: 2028,
    status: 'Announced', confidence: 'B', partnerSought: 'EBI-OPP-1003',
    description: 'School plot reserved in a new 9,000-home community. The developer is seeking an operator (see linked opportunity).',
    history: [{ status: 'Announced', date: '2026-11-05', sourceId: 'src-gulf-biz' }],
  },
  {
    id: 'PRJ-000006', slug: 'calderbrook-riyadh-campus', name: 'Calderbrook University, Riyadh campus', type: 'Branch campus',
    operator: 'calderbrook-university', country: 'SA', city: 'Riyadh', segment: 'Higher education', curricula: ['UK degrees'], capacity: 2500, openingYear: 2028,
    status: 'Planning approved', confidence: 'A', description: 'Second regional campus, focused on engineering, computing and business programmes.',
    history: [
      { status: 'Announced', date: '2026-02-14', sourceId: 'src-arab-markets' },
      { status: 'Planning approved', date: '2026-10-28', sourceId: 'src-sa-reg' },
    ],
  },
  {
    id: 'PRJ-000007', slug: 'corniche-early-years-expansion', name: 'Corniche Early Learning, four new nurseries', type: 'Expansion',
    operator: 'corniche-learning', country: 'AE', city: 'Abu Dhabi', segment: 'Early years', curricula: ['EYFS'], capacity: 600, openingYear: 2027,
    status: 'Under construction', confidence: 'B', description: 'Four nurseries of about 150 places each, part of the business Sandline Schools has agreed to acquire.',
    history: [
      { status: 'Announced', date: '2025-09-30', sourceId: 'src-gulf-biz' },
      { status: 'Under construction', date: '2026-05-18', sourceId: 'src-ae-reg' },
    ],
  },
  {
    id: 'PRJ-000008', slug: 'wadi-noor-makkah-road', name: 'Wadi Noor School, Makkah Road', type: 'New school',
    operator: 'wadi-noor-schools', country: 'SA', city: 'Jeddah', segment: 'K-12', curricula: ['Saudi national', 'American'], capacity: 1800, openingYear: 2027,
    status: 'Delayed', confidence: 'B', description: 'Second Wadi Noor campus. Opening moved back one year after a contractor change.',
    history: [
      { status: 'Announced', date: '2024-03-11', sourceId: 'src-arab-markets' },
      { status: 'Under construction', date: '2025-01-26', sourceId: 'src-sa-reg' },
      { status: 'Delayed', date: '2026-11-03', sourceId: 'src-arab-markets' },
    ],
  },
  {
    id: 'PRJ-000009', slug: 'kawkab-dammam-campus', name: 'Kawkab Technical Institute, Dammam campus', type: 'New school',
    developer: 'najd-gate-real-estate', operator: 'kawkab-technical', country: 'SA', city: 'Dammam', segment: 'Vocational', curricula: ['Technical diplomas'], capacity: 1200, openingYear: 2027,
    status: 'Planning approved', confidence: 'C', description: 'Vocational campus developed under a joint venture between Kawkab and Najd Gate.',
    history: [
      { status: 'Announced', date: '2026-04-18', sourceId: 'src-arab-markets' },
      { status: 'Planning approved', date: '2026-09-02', sourceId: 'src-sa-reg' },
    ],
  },
  {
    id: 'PRJ-000010', slug: 'harbourview-doha-west', name: 'Harbourview American School, Doha West', type: 'New school',
    operator: 'harbourview-academies', developer: 'oryx-gate-investments', country: 'QA', city: 'Doha', segment: 'K-12', curricula: ['American'], capacity: 1500, openingYear: 2028,
    status: 'Announced', confidence: 'B', description: 'First school of the Oryx Gate and Harbourview joint venture.',
    history: [{ status: 'Announced', date: '2026-10-02', sourceId: 'src-gulf-biz' }],
  },
  {
    id: 'PRJ-000011', slug: 'muscat-ppp-schools', name: 'Muscat PPP school package (6 schools)', type: 'New school',
    country: 'OM', city: 'Muscat', segment: 'K-12', curricula: ['Omani national'], capacity: 7200, openingYear: 2029,
    status: 'Announced', confidence: 'A', description: 'Government PPP to design, build, finance and maintain six public schools. Bidders being shortlisted.',
    history: [{ status: 'Announced', date: '2026-09-15', sourceId: 'src-gulf-biz' }],
  },
  {
    id: 'PRJ-000012', slug: 'atlas-horizon-rabat', name: 'Atlas Horizon School, Rabat', type: 'New school',
    operator: 'atlas-horizon-schools', country: 'MA', city: 'Rabat', segment: 'K-12', curricula: ['French', 'Moroccan national'], capacity: 1100, openingYear: 2027,
    investment: { amount: 140, currency: 'MAD', usd: 14.2, fxDate: '2026-02-10' }, status: 'Under construction', confidence: 'B', description: 'Second campus, partly funded by the 2026 Baobab Crest investment.',
    history: [
      { status: 'Announced', date: '2026-02-10', sourceId: 'src-afr-edu' },
      { status: 'Under construction', date: '2026-07-01', sourceId: 'src-afr-edu' },
    ],
  },
  {
    id: 'PRJ-000013', slug: 'cape-meridian-stellenbosch', name: 'Cape Meridian College, Stellenbosch expansion', type: 'Expansion',
    operator: 'cape-meridian-education', country: 'ZA', city: 'Stellenbosch', segment: 'Higher education', curricula: ['Private higher certificates'], capacity: 800, openingYear: 2027,
    status: 'Opening announced', confidence: 'B', description: 'New teaching block adding 800 student places.',
    history: [
      { status: 'Announced', date: '2025-07-14', sourceId: 'src-afr-edu' },
      { status: 'Under construction', date: '2025-10-01', sourceId: 'src-afr-edu' },
      { status: 'Opening announced', date: '2026-11-10', sourceId: 'src-afr-edu' },
    ],
  },
  {
    id: 'PRJ-000014', slug: 'pearl-coast-manama-campus', name: 'Pearl Coast School, Manama campus', type: 'New school',
    operator: 'pearl-coast-education', country: 'BH', city: 'Manama', segment: 'K-12', curricula: ['British'], capacity: 1200, openingYear: 2028,
    status: 'Announced', confidence: 'C', description: 'First purpose-built campus for Pearl Coast. Single secondary source so far, shown as an estimate.',
    history: [{ status: 'Announced', date: '2026-08-19', sourceId: 'src-gulf-biz' }],
  },
  {
    id: 'PRJ-000015', slug: 'bayt-al-amal-khalifa-centre', name: 'Bayt Al Amal specialist centre, Khalifa City', type: 'Expansion',
    operator: 'bayt-al-amal-learning', country: 'AE', city: 'Abu Dhabi', segment: 'SEN and specialist', curricula: ['Individualised (SEN)'], capacity: 240, openingYear: 2027,
    status: 'Under construction', confidence: 'A', description: 'Purpose-built specialist centre with therapy suites and a vocational pathway for students aged 14 to 21.',
    history: [
      { status: 'Announced', date: '2026-04-12', sourceId: 'src-ae-reg' },
      { status: 'Under construction', date: '2026-09-28', sourceId: 'src-ae-reg' },
    ],
  },
];

export const deals: Deal[] = [
  {
    id: 'DEA-000001', slug: 'saqr-ridge-nakhla-35pc', title: 'Saqr Ridge Capital acquires 35% of Nakhla Education Group', type: 'Minority investment', date: '2026-09-18',
    target: 'nakhla-education', acquirers: ['saqr-ridge-capital'], value: { amount: 450, currency: 'SAR', usd: 120, fxDate: '2026-09-18' }, stake: 35, status: 'Completed',
    segment: 'K-12', country: 'SA', advisers: ['dhow-point-advisory'], confidence: 'A', sourceIds: ['src-saqr-ir', 'src-arab-markets'],
    summary: 'Primary and secondary capital to fund Nakhla\'s Riyadh North and Al Khobar schools. Saqr Ridge takes two board seats.',
  },
  {
    id: 'DEA-000002', slug: 'sandline-acquires-corniche', title: 'Sandline Schools to acquire Corniche Learning Partners', type: 'Acquisition', date: '2026-11-20',
    target: 'corniche-learning', acquirers: ['sandline-schools'], value: { amount: 310, currency: 'AED', usd: 84.4, fxDate: '2026-11-20' }, stake: 100, status: 'Pending approval',
    segment: 'Early years', country: 'AE', advisers: ['dhow-point-advisory'], confidence: 'B', sourceIds: ['src-sandline-ir'],
    summary: 'Sandline enters early years with one operating nursery and four under construction. Completion expected in Q1 2027 subject to approvals.',
  },
  {
    id: 'DEA-000003', slug: 'oryx-harbourview-jv', title: 'Oryx Gate and Harbourview Academies form Qatar schools JV', type: 'Joint venture', date: '2026-10-02',
    target: 'harbourview-academies', acquirers: ['oryx-gate-investments'], stake: 50, status: 'Completed', segment: 'K-12', country: 'QA', confidence: 'B',
    sourceIds: ['src-gulf-biz'], summary: '50:50 JV to develop and operate American-curriculum schools in Qatar, starting with a 1,500-seat school in Doha West.',
  },
  {
    id: 'DEA-000004', slug: 'qalam-series-b', title: 'Qalam Labs raises USD 22m Series B', type: 'Funding round', date: '2026-08-14',
    target: 'qalam-labs', acquirers: ['mirqab-ventures'], value: { amount: 22, currency: 'USD', usd: 22, fxDate: '2026-08-14' }, status: 'Completed', segment: 'EdTech', country: 'SA',
    confidence: 'B', sourceIds: ['src-arab-markets'], summary: 'Round led by Mirqab Ventures to expand Qalam\'s assessment platform into the UAE and Egypt.',
  },
  {
    id: 'DEA-000005', slug: 'azure-dune-wadi-noor', title: 'Azure Dune Holdings acquires 60% of Wadi Noor Schools', type: 'Acquisition', date: '2026-06-30',
    target: 'wadi-noor-schools', acquirers: ['azure-dune-holdings'], stake: 60, status: 'Completed', segment: 'K-12', country: 'SA', confidence: 'B',
    sourceIds: ['src-arab-markets'], summary: 'Value not disclosed. The founding family keeps 40% and management control.',
  },
  {
    id: 'DEA-000006', slug: 'azure-dune-nile-crescent', title: 'Azure Dune Holdings takes 25% of Nile Crescent University', type: 'Minority investment', date: '2026-07-22',
    target: 'nile-crescent-university', acquirers: ['azure-dune-holdings'], value: { amount: 1900, currency: 'EGP', usd: 39, fxDate: '2026-07-22' }, stake: 25, status: 'Completed',
    segment: 'Higher education', country: 'EG', confidence: 'B', sourceIds: ['src-afr-edu'], summary: 'Capital to build a new health sciences faculty.',
  },
  {
    id: 'DEA-000007', slug: 'savanna-bridge-funding', title: 'Savanna Bridge Education raises USD 8.5m', type: 'Funding round', date: '2026-05-12',
    target: 'savanna-bridge-education', acquirers: ['baobab-crest-partners'], value: { amount: 8.5, currency: 'USD', usd: 8.5, fxDate: '2026-05-12' }, status: 'Completed',
    segment: 'K-12', country: 'KE', confidence: 'B', sourceIds: ['src-afr-edu'], summary: 'Growth round to open two schools in Nairobi and Kampala.',
  },
  {
    id: 'DEA-000008', slug: 'cape-meridian-lagoon', title: 'Cape Meridian Education acquires 51% of Lagoon Learning Group', type: 'Acquisition', date: '2026-03-03',
    target: 'lagoon-learning-group', acquirers: ['cape-meridian-education'], value: { amount: 18000, currency: 'NGN', usd: 12, fxDate: '2026-03-03' }, stake: 51, status: 'Completed',
    segment: 'K-12', country: 'NG', confidence: 'B', sourceIds: ['src-afr-edu'], summary: 'Cape Meridian\'s first acquisition outside southern Africa.',
  },
  {
    id: 'DEA-000009', slug: 'kawkab-najd-jv', title: 'Kawkab Technical Institutes and Najd Gate form vocational campus JV', type: 'Joint venture', date: '2026-04-18',
    target: 'kawkab-technical', acquirers: ['najd-gate-real-estate'], stake: 50, status: 'Completed', segment: 'Vocational', country: 'SA', confidence: 'C',
    sourceIds: ['src-arab-markets'], summary: 'JV to develop a 1,200-trainee campus in Dammam. Single source; shown as an estimate.',
  },
  {
    id: 'DEA-000010', slug: 'baobab-atlas-horizon', title: 'Baobab Crest Partners invests in Atlas Horizon Schools', type: 'Minority investment', date: '2026-02-10',
    target: 'atlas-horizon-schools', acquirers: ['baobab-crest-partners'], value: { amount: 120, currency: 'MAD', usd: 12.2, fxDate: '2026-02-10' }, stake: 30, status: 'Completed',
    segment: 'K-12', country: 'MA', confidence: 'B', sourceIds: ['src-afr-edu'], summary: 'Funds the second campus in Rabat.',
  },
  {
    id: 'DEA-000011', slug: 'mosaic-inclusion-funding', title: 'Mosaic Inclusion Services raises USD 6m', type: 'Funding round', date: '2026-10-20',
    target: 'mosaic-inclusion-services', acquirers: ['mirqab-ventures'], value: { amount: 6, currency: 'USD', usd: 6, fxDate: '2026-10-20' }, status: 'Completed',
    segment: 'SEN and specialist', country: 'SA', confidence: 'B', sourceIds: ['src-arab-markets'], summary: 'Funds expansion of learning-support and therapy services to schools in Jeddah and the Eastern Province.',
  },
];
