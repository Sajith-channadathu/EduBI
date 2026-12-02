import type { Article, EntityRef } from './types';

const org = (id: string): EntityRef => ({ kind: 'org', id });
const prj = (id: string): EntityRef => ({ kind: 'project', id });
const deal = (id: string): EntityRef => ({ kind: 'deal', id });
const lst = (id: string): EntityRef => ({ kind: 'listing', id });
const ins = (id: string): EntityRef => ({ kind: 'institution', id });
const tnd = (id: string): EntityRef => ({ kind: 'tender', id });

export const articles: Article[] = [
  // ---- News ----
  {
    id: 'ART-000001', slug: 'nakhla-starts-construction-riyadh-north', type: 'news', featured: true,
    headline: 'Nakhla Education Group starts construction of 2,400-seat British school in Riyadh North',
    standfirst: 'The school is the first of two education plots in the Riyadh North community. Its developer is now looking for a second operator.',
    body: [
      'Nakhla Education Group has started construction of a 2,400-seat British-curriculum through-school in the Riyadh North community, the operator said on 24 November. The school is due to open in September 2028.',
      'The campus is being built to suit by the community\'s developer, Najd Gate Real Estate, and will be leased to Nakhla on a long-term lease. The project has an estimated value of SAR 260 million, according to the company.',
      'The expansion follows Saqr Ridge Capital\'s acquisition of a 35% stake in Nakhla in September, which the operator said would fund this school and a planned American-curriculum school in Al Khobar.',
      'Najd Gate has separately begun marketing the community\'s second school plot to operators offering a different curriculum, with American or IB preferred.',
      'Nakhla currently runs two schools, in Olaya (Riyadh) and Jeddah, with about 3,500 students.',
    ],
    author: 'EduBI newsroom', date: '2026-11-25', countries: ['SA'], segment: 'K-12', topic: 'New schools',
    mentions: [org('nakhla-education'), org('najd-gate-real-estate'), prj('nakhla-british-school-riyadh-north'), deal('saqr-ridge-nakhla-35pc'), org('saqr-ridge-capital'), lst('EBI-OPP-1004'), ins('nakhla-international-school-olaya'), prj('nakhla-american-academy-khobar')],
    sourceIds: ['src-nakhla-ir', 'src-sa-reg'], aiAssisted: true, readMinutes: 3,
  },
  {
    id: 'ART-000002', slug: 'sandline-to-acquire-corniche-learning', type: 'news', featured: true,
    headline: 'Sandline Schools agrees to buy Abu Dhabi nursery operator Corniche Learning for AED 310m',
    standfirst: 'The deal gives the Dubai K-12 operator an early-years platform with four nurseries under construction.',
    body: [
      'Sandline Schools has agreed to acquire 100% of Corniche Learning Partners, an Abu Dhabi early-years operator, for AED 310 million, the company announced on 20 November.',
      'Corniche runs one nursery in Khalifa City and is building four more, which together will take capacity from 320 to about 920 places by 2027.',
      'The transaction is subject to regulatory approval and is expected to complete in the first quarter of 2027. Dhow Point Advisory advised Sandline.',
      'Sandline is also building its first Abu Dhabi school on Al Reem Island, due to open in 2027.',
    ],
    author: 'EduBI newsroom', date: '2026-11-21', countries: ['AE'], segment: 'Early years', topic: 'M&A',
    mentions: [org('sandline-schools'), org('corniche-learning'), deal('sandline-acquires-corniche'), ins('corniche-early-learning-khalifa'), prj('corniche-early-years-expansion'), prj('sandline-academy-al-reem'), org('dhow-point-advisory')],
    sourceIds: ['src-sandline-ir'], aiAssisted: true, readMinutes: 2,
  },
  {
    id: 'ART-000003', slug: 'calderbrook-riyadh-planning-approval', type: 'news', featured: true,
    headline: 'Calderbrook University wins planning approval for 2,500-student Riyadh campus',
    standfirst: 'The UK university\'s second regional campus will focus on engineering, computing and business.',
    body: [
      'Calderbrook University has received planning approval for a branch campus in Riyadh, according to a licensing notice published on 28 October.',
      'The campus will have capacity for 2,500 students and is scheduled to open in 2028. Calderbrook already operates a campus in Dubai with about 2,150 students.',
      'The university has not disclosed the cost of the project or its development partner.',
    ],
    author: 'EduBI newsroom', date: '2026-10-29', countries: ['SA', 'AE'], segment: 'Higher education', topic: 'Branch campuses',
    mentions: [org('calderbrook-university'), prj('calderbrook-riyadh-campus'), ins('calderbrook-university-dubai')],
    sourceIds: ['src-sa-reg'], aiAssisted: false, readMinutes: 2,
  },
  {
    id: 'ART-000004', slug: 'ksa-ppp-phase-3-launched', type: 'news',
    headline: 'Saudi Arabia opens pre-qualification for third school PPP package of 30 schools',
    standfirst: 'Consortia have until 28 January to pre-qualify for the availability-based programme.',
    body: [
      'A third package of 30 schools under the demo national school PPP programme is open for pre-qualification, according to a notice published on 15 November.',
      'The contracts cover design, construction, financing and maintenance over 25 years, with payments based on availability.',
      'EduBI has listed the opportunity in its marketplace as a publicly reported PPP, with a link to the public notice.',
    ],
    author: 'EduBI newsroom', date: '2026-11-16', countries: ['SA'], segment: 'K-12', topic: 'PPP and tenders',
    mentions: [tnd('ksa-ppp-schools-phase-3'), lst('EBI-OPP-1012')], sourceIds: ['src-sa-ppp'], aiAssisted: true, readMinutes: 2,
  },
  {
    id: 'ART-000005', slug: 'rimal-crest-seeks-operator-valley', type: 'news',
    headline: 'Rimal Crest reserves school plot in new Dubai community and seeks operator',
    standfirst: 'The 22,000 m² plot could house a 2,000-seat school by 2028.',
    body: [
      'Rimal Crest Developments has reserved a school plot in its new Rimal Crest Valley community and is seeking an operator, the developer said on 5 November.',
      'The developer, which built Sandline School\'s Creek Harbour campus, prefers a build-to-suit lease or joint venture.',
    ],
    author: 'EduBI newsroom', date: '2026-11-06', countries: ['AE'], segment: 'K-12', topic: 'New schools',
    mentions: [org('rimal-crest-developments'), prj('rimal-crest-valley-school-plot'), lst('EBI-OPP-1003'), prj('sandline-creek-harbour')],
    sourceIds: ['src-gulf-biz'], aiAssisted: true, readMinutes: 1,
  },
  {
    id: 'ART-000006', slug: 'wadi-noor-makkah-road-delayed', type: 'news',
    headline: 'Wadi Noor delays opening of Makkah Road campus to 2027',
    standfirst: 'The operator, majority owned by Azure Dune Holdings since June, changed its main contractor.',
    body: [
      'Wadi Noor Schools has pushed back the opening of its 1,800-seat Makkah Road campus in Jeddah by one year to 2027.',
      'The delay follows a change of main contractor. Azure Dune Holdings acquired 60% of the operator in June.',
    ],
    author: 'EduBI newsroom', date: '2026-11-04', countries: ['SA'], segment: 'K-12', topic: 'New schools',
    mentions: [org('wadi-noor-schools'), prj('wadi-noor-makkah-road'), org('azure-dune-holdings'), deal('azure-dune-wadi-noor')],
    sourceIds: ['src-arab-markets'], aiAssisted: true, readMinutes: 1,
  },
  {
    id: 'ART-000007', slug: 'oryx-harbourview-qatar-jv', type: 'news',
    headline: 'Oryx Gate and Harbourview Academies form JV to open American schools in Qatar',
    standfirst: 'The first school, in Doha West, is planned for 2028.',
    body: [
      'Qatari family office Oryx Gate Investments and Kuwaiti operator Harbourview Academies have formed a 50:50 joint venture to develop American-curriculum schools in Qatar.',
      'The first school will have 1,500 seats. The partners did not disclose the investment.',
    ],
    author: 'EduBI newsroom', date: '2026-10-03', countries: ['QA', 'KW'], segment: 'K-12', topic: 'M&A',
    mentions: [org('oryx-gate-investments'), org('harbourview-academies'), deal('oryx-harbourview-jv'), prj('harbourview-doha-west')],
    sourceIds: ['src-gulf-biz'], aiAssisted: true, readMinutes: 1,
  },
  {
    id: 'ART-000008', slug: 'qalam-labs-series-b', type: 'news',
    headline: 'Riyadh EdTech Qalam Labs raises USD 22m to expand into the UAE and Egypt',
    standfirst: 'Mirqab Ventures led the Series B round.',
    body: [
      'Qalam Labs, which makes an Arabic-first assessment platform for schools, has raised USD 22 million in a Series B round led by Mirqab Ventures.',
      'The company says its platform is used by about 410 schools. EduBI could not independently confirm the figure, so it is shown as an estimate.',
    ],
    author: 'EduBI newsroom', date: '2026-08-15', countries: ['SA'], segment: 'EdTech', topic: 'Funding',
    mentions: [org('qalam-labs'), org('mirqab-ventures'), deal('qalam-series-b'), lst('EBI-OPP-1013')], sourceIds: ['src-arab-markets'], aiAssisted: true, readMinutes: 1,
  },
  {
    id: 'ART-000009', slug: 'cape-meridian-completes-lagoon', type: 'news',
    headline: 'Cape Meridian completes acquisition of 51% of Lagos school group',
    standfirst: 'The South African group\'s first deal outside southern Africa.',
    body: ['Cape Meridian Education has completed the purchase of 51% of Lagoon Learning Group, which runs three affordable private schools in Lagos, for NGN 18 billion (about USD 12 million).'],
    author: 'EduBI newsroom', date: '2026-03-04', countries: ['NG', 'ZA'], segment: 'K-12', topic: 'M&A',
    mentions: [org('cape-meridian-education'), org('lagoon-learning-group'), deal('cape-meridian-lagoon')], sourceIds: ['src-afr-edu'], aiAssisted: true, readMinutes: 1,
  },
  {
    id: 'ART-000010', slug: 'atlas-horizon-rabat-works', type: 'news',
    headline: 'Atlas Horizon starts work on second Moroccan campus in Rabat',
    standfirst: 'The 1,100-seat school is part-funded by Baobab Crest Partners.',
    body: ['Atlas Horizon Schools has started construction of its Rabat campus, due to open in 2027. Baobab Crest Partners took a 30% stake in the group in February.'],
    author: 'EduBI newsroom', date: '2026-07-02', countries: ['MA'], segment: 'K-12', topic: 'New schools',
    mentions: [org('atlas-horizon-schools'), prj('atlas-horizon-rabat'), org('baobab-crest-partners'), deal('baobab-atlas-horizon')], sourceIds: ['src-afr-edu'], aiAssisted: true, readMinutes: 1,
  },
  {
    id: 'ART-000011', slug: 'nile-crescent-azure-dune-stake', type: 'news',
    headline: 'Azure Dune Holdings takes 25% of Cairo\'s Nile Crescent University',
    standfirst: 'The Saudi holding company\'s second education investment this year.',
    body: ['Azure Dune Holdings has acquired a 25% stake in Nile Crescent University for EGP 1.9 billion. The funds will go to a new health sciences faculty.'],
    author: 'EduBI newsroom', date: '2026-07-23', countries: ['EG', 'SA'], segment: 'Higher education', topic: 'M&A',
    mentions: [org('azure-dune-holdings'), org('nile-crescent-university'), deal('azure-dune-nile-crescent')], sourceIds: ['src-afr-edu'], aiAssisted: true, readMinutes: 1,
  },
  {
    id: 'ART-000012', slug: 'savanna-bridge-raises-8m', type: 'news',
    headline: 'Savanna Bridge Education raises USD 8.5m for Nairobi and Kampala schools',
    standfirst: 'Baobab Crest Partners led the round.',
    body: ['Kenyan school operator Savanna Bridge Education has raised USD 8.5 million to open two schools. The company is also seeking a joint-venture partner for further expansion.'],
    author: 'EduBI newsroom', date: '2026-05-13', countries: ['KE'], segment: 'K-12', topic: 'Funding',
    mentions: [org('savanna-bridge-education'), org('baobab-crest-partners'), deal('savanna-bridge-funding'), lst('EBI-OPP-1009')], sourceIds: ['src-afr-edu'], aiAssisted: true, readMinutes: 1,
  },
  {
    id: 'ART-000013', slug: 'oman-muscat-ppp-eoi', type: 'news',
    headline: 'Oman invites expressions of interest for six-school PPP in Muscat',
    standfirst: 'The package would add about 7,200 public school places by 2029.',
    body: ['A demo Omani partnership office has invited expressions of interest for a PPP to design, build, finance and maintain six schools in Muscat Governorate. The deadline is 20 February 2027.'],
    author: 'EduBI newsroom', date: '2026-09-16', countries: ['OM'], segment: 'K-12', topic: 'PPP and tenders',
    mentions: [prj('muscat-ppp-schools'), tnd('om-muscat-ppp-schools'), org('falaj-learning')], sourceIds: ['src-gulf-biz'], aiAssisted: true, readMinutes: 1,
  },
  {
    id: 'ART-000014', slug: 'cape-meridian-stellenbosch-opening', type: 'news',
    headline: 'Cape Meridian sets 2027 opening for Stellenbosch teaching block',
    standfirst: 'The expansion adds 800 student places.',
    body: ['Cape Meridian Education says its new Stellenbosch teaching block will open for the 2027 academic year.'],
    author: 'EduBI newsroom', date: '2026-11-11', countries: ['ZA'], segment: 'Higher education', topic: 'New schools',
    mentions: [org('cape-meridian-education'), prj('cape-meridian-stellenbosch')], sourceIds: ['src-afr-edu'], aiAssisted: true, readMinutes: 1,
  },
  {
    id: 'ART-000015', slug: 'sandline-creek-harbour-first-year', type: 'feature',
    headline: 'One year on: how a new Dubai school filled 740 seats',
    standfirst: 'Sandline\'s Creek Harbour campus shows how community schools ramp up, and what investors should expect in years one to three.',
    body: [
      'Sandline School, Creek Harbour opened in August 2025 with 610 students and now has 740, or 37% of its 2,000-seat capacity.',
      'Ramp-up curves for new premium schools in Dubai typically reach 60 to 70% utilisation by year four, according to EduBI\'s projects data (demonstration figures).',
      'The school was developed by Rimal Crest under a build-to-suit lease, a model the developer is now offering again in Rimal Crest Valley.',
    ],
    author: 'EduBI research desk', date: '2026-10-14', countries: ['AE'], segment: 'K-12', topic: 'Operators',
    mentions: [org('sandline-schools'), ins('sandline-school-creek-harbour'), prj('sandline-creek-harbour'), org('rimal-crest-developments'), lst('EBI-OPP-1003')],
    sourceIds: ['src-ae-reg', 'src-sandline-ir'], aiAssisted: false, readMinutes: 5,
  },

  // ---- Market intelligence (FR-INT-14) ----
  {
    id: 'ART-000016', slug: 'uae-k12-consolidation-2026', type: 'intelligence', featured: true,
    headline: 'UAE K-12 consolidation: what 2026\'s deals tell us',
    standfirst: 'Operators are buying into early years and developers are offering build-to-suit leases. A data story from the EduBI transactions database.',
    body: [
      'EduBI recorded nine education transactions involving UAE targets in the last 12 months (demonstration data). Two themes stand out.',
      'First, K-12 operators are moving into early years to build feeder pipelines, as Sandline\'s agreed purchase of Corniche Learning shows.',
      'Second, master developers increasingly fund school buildings themselves and lease them to operators, lowering the capital needed for new schools.',
      'For investors, this shifts value towards operating capability and brand, and creates sale-and-leaseback opportunities for real estate capital.',
    ],
    author: 'EduBI research desk', date: '2026-11-27', countries: ['AE'], segment: 'K-12', topic: 'Market analysis',
    mentions: [deal('sandline-acquires-corniche'), org('sandline-schools'), org('rimal-crest-developments'), lst('EBI-OPP-1003')], sourceIds: ['src-ae-reg'], aiAssisted: true, readMinutes: 6,
  },
  {
    id: 'ART-000017', slug: 'ksa-private-schools-primer', type: 'intelligence',
    headline: 'Saudi Arabia private schools: a country primer for investors',
    standfirst: 'Licensing, curricula, fee levels and where the new seats are being built.',
    body: [
      'Saudi Arabia is the largest school market in the GCC, and private provision is a stated policy priority.',
      'EduBI tracks six projects in the Saudi pipeline (demo data), concentrated in Riyadh\'s new communities and the Eastern Province.',
      'Operators entering the market typically partner with community developers or bid for PPP packages.',
    ],
    author: 'EduBI research desk', date: '2026-11-12', countries: ['SA'], segment: 'K-12', topic: 'Country primers',
    mentions: [prj('nakhla-british-school-riyadh-north'), tnd('ksa-ppp-schools-phase-3'), org('nakhla-education'), org('wadi-noor-schools')], sourceIds: ['src-sa-reg'], aiAssisted: true, readMinutes: 8,
  },
  {
    id: 'ART-000018', slug: 'gcc-school-pipeline-2027-2029', type: 'intelligence',
    headline: 'The GCC school pipeline, 2027 to 2029',
    standfirst: 'About 25,000 seats are announced or under construction across the projects EduBI tracks.',
    body: [
      'The projects tracker counts only projects with status announced or later and at least one source (AC-INT-15.1).',
      'Saudi Arabia accounts for the largest share of planned seats, followed by the UAE and Oman\'s PPP package.',
    ],
    author: 'EduBI research desk', date: '2026-10-20', countries: ['AE', 'SA', 'QA', 'OM', 'BH'], segment: 'K-12', topic: 'Market analysis',
    mentions: [prj('nakhla-british-school-riyadh-north'), prj('sandline-academy-al-reem'), prj('muscat-ppp-schools'), prj('harbourview-doha-west')], sourceIds: [], aiAssisted: true, readMinutes: 4,
  },
  {
    id: 'ART-000019', slug: 'africa-affordable-schools-capital', type: 'intelligence',
    headline: 'Affordable private schools in Africa: where the capital is going',
    standfirst: 'Four 2026 deals point to growth capital for mid-fee groups in Nigeria, Kenya and Morocco.',
    body: ['EduBI\'s selected coverage of Africa recorded four transactions in 2026 (demo data), led by regional rather than international investors.'],
    author: 'EduBI research desk', date: '2026-09-25', countries: ['NG', 'KE', 'MA', 'ZA'], segment: 'K-12', topic: 'Market analysis',
    mentions: [deal('cape-meridian-lagoon'), deal('savanna-bridge-funding'), deal('baobab-atlas-horizon'), org('baobab-crest-partners')], sourceIds: ['src-afr-edu'], aiAssisted: true, readMinutes: 5,
  },

  // ---- Executive interviews (FR-INS-01) ----
  {
    id: 'ART-000020', slug: 'interview-nakhla-chief-executive', type: 'interview', featured: true,
    headline: '"New communities need schools before they need malls"',
    standfirst: 'Nakhla Education Group\'s chief executive on building in Riyadh North, partnering with developers and bringing in private equity.',
    interviewee: { name: 'Faisal Al-Harbi (fictional)', role: 'Group Chief Executive', org: 'nakhla-education', quote: 'New communities need schools before they need malls. Developers now understand that.' },
    body: [
      'Why Riyadh North? The community will have 11,000 homes and no school today. We signed with the developer before the first homes were handed over.',
      'Why bring in private equity? We wanted a partner for the next decade, not just capital. Saqr Ridge brings governance and a network across the GCC.',
      'What comes next? Al Khobar in 2029, and we are looking at early years as a feeder model.',
    ],
    author: 'EduBI interviews desk', date: '2026-11-28', countries: ['SA'], segment: 'K-12', topic: 'Interviews',
    mentions: [org('nakhla-education'), prj('nakhla-british-school-riyadh-north'), deal('saqr-ridge-nakhla-35pc'), prj('nakhla-american-academy-khobar')], sourceIds: [], aiAssisted: false, readMinutes: 7,
  },
  {
    id: 'ART-000021', slug: 'interview-saqr-ridge-partner', type: 'interview',
    headline: '"We look for operators who can open a school on time"',
    standfirst: 'A partner at Saqr Ridge Capital on what makes a K-12 platform investable.',
    interviewee: { name: 'Layla Haddad (fictional)', role: 'Partner, Education', org: 'saqr-ridge-capital', quote: 'Delivery risk is the main risk. We look for operators who can open a school on time and fill it.' },
    body: ['Delivery risk is the main risk in growth platforms. We spend more time on the projects pipeline than on the existing schools.', 'Valuations have normalised since 2024. Good assets still trade at a premium.'],
    author: 'EduBI interviews desk', date: '2026-10-08', countries: ['AE', 'SA'], segment: 'K-12', topic: 'Interviews',
    mentions: [org('saqr-ridge-capital'), deal('saqr-ridge-nakhla-35pc')], sourceIds: [], aiAssisted: false, readMinutes: 6,
  },
  {
    id: 'ART-000022', slug: 'interview-calderbrook-provost', type: 'interview',
    headline: '"Riyadh is where demand for engineering degrees is growing fastest"',
    standfirst: 'Calderbrook University\'s regional provost on the second campus.',
    interviewee: { name: 'Prof. Helen Marsh (fictional)', role: 'Regional Provost', org: 'calderbrook-university', quote: 'Riyadh is where demand for engineering degrees is growing fastest.' },
    body: ['Our Dubai campus taught us that employers want work-ready graduates. Riyadh will be built around industry partnerships from day one.'],
    author: 'EduBI interviews desk', date: '2026-11-03', countries: ['SA', 'AE'], segment: 'Higher education', topic: 'Interviews',
    mentions: [org('calderbrook-university'), prj('calderbrook-riyadh-campus')], sourceIds: [], aiAssisted: false, readMinutes: 5,
  },
  {
    id: 'ART-000023', slug: 'interview-savanna-bridge-founder', type: 'interview',
    headline: '"Mid-fee is the most underserved part of East African schooling"',
    standfirst: 'Savanna Bridge Education\'s founder on growth and finding the right partners.',
    interviewee: { name: 'Grace Wanjiru (fictional)', role: 'Founder and CEO', org: 'savanna-bridge-education', quote: 'Mid-fee is the most underserved part of East African schooling.' },
    body: ['Families want international standards at fees they can afford. We are looking for partners who bring land and patient capital.'],
    author: 'EduBI interviews desk', date: '2026-06-18', countries: ['KE'], segment: 'K-12', topic: 'Interviews',
    mentions: [org('savanna-bridge-education'), lst('EBI-OPP-1009'), deal('savanna-bridge-funding')], sourceIds: [], aiAssisted: false, readMinutes: 5,
  },
];
