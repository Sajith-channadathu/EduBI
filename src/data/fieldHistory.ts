import type { FieldVersion } from './types';

// ENT-FIELD-HISTORY seed (FR-DATA-01 to 04). Each tracked field keeps every value it has had,
// with the effective date, the source, the confidence, and who verified and accepted it.
// Entity references use permanent IDs (ORG-…, INS-…), never slugs.
const R = 'R. Editor (demo)';
const S = 'S. Admin (demo)';
const AG = 'Directory enrichment agent → ' + R;

export const fieldHistory: FieldVersion[] = [
  // Nakhla Education Group (ORG-000001)
  { entityId: 'ORG-000001', field: 'enrolment', value: '2,940', validFrom: '2024-09-01', validTo: '2025-09-01', sourceId: 'src-sa-reg', confidence: 'B', verifiedAt: '2024-10-02', verifiedBy: R, acceptedBy: R },
  { entityId: 'ORG-000001', field: 'enrolment', value: '3,250', validFrom: '2025-09-01', validTo: '2026-09-01', sourceId: 'src-nakhla-ir', confidence: 'A', verifiedAt: '2025-09-20', verifiedBy: S, acceptedBy: R },
  { entityId: 'ORG-000001', field: 'enrolment', value: '3,490', validFrom: '2026-09-01', sourceId: 'src-sa-reg', confidence: 'B', verifiedAt: '2026-11-25', verifiedBy: R, acceptedBy: R },
  { entityId: 'ORG-000001', field: 'total_capacity', value: '3,800 seats', validFrom: '2018-09-01', validTo: '2026-08-30', sourceId: 'src-sa-reg', confidence: 'A', verifiedAt: '2025-09-20', verifiedBy: S, acceptedBy: R },
  { entityId: 'ORG-000001', field: 'total_capacity', value: '4,000 seats', validFrom: '2026-08-30', sourceId: 'src-sa-reg', confidence: 'A', verifiedAt: '2026-11-25', verifiedBy: R, acceptedBy: R },
  { entityId: 'ORG-000001', field: 'ownership', value: 'Private (founder-owned)', validFrom: '2009-01-01', validTo: '2026-09-18', sourceId: 'src-nakhla-ir', confidence: 'A', verifiedAt: '2025-09-20', verifiedBy: S, acceptedBy: R },
  { entityId: 'ORG-000001', field: 'ownership', value: 'Private (founder-led, PE minority)', validFrom: '2026-09-18', sourceId: 'src-saqr-ir', confidence: 'A', verifiedAt: '2026-09-19', verifiedBy: R, acceptedBy: R },
  { entityId: 'ORG-000001', field: 'campuses', value: '2 open, 1 in pipeline', validFrom: '2025-11-12', validTo: '2026-10-07', sourceId: 'src-nakhla-ir', confidence: 'A', verifiedAt: '2025-11-13', verifiedBy: R, acceptedBy: R },
  { entityId: 'ORG-000001', field: 'campuses', value: '2 open, 2 in pipeline', validFrom: '2026-10-07', sourceId: 'src-nakhla-ir', confidence: 'A', verifiedAt: '2026-11-25', verifiedBy: R, acceptedBy: R },
  { entityId: 'ORG-000001', field: 'fee_range', value: 'SAR 30,000–55,000', validFrom: '2024-09-01', validTo: '2026-09-01', sourceId: 'src-sa-reg', confidence: 'B', verifiedAt: '2025-09-20', verifiedBy: S, acceptedBy: R },
  { entityId: 'ORG-000001', field: 'fee_range', value: 'SAR 32,000–58,000', validFrom: '2026-09-01', sourceId: 'src-sa-reg', confidence: 'B', verifiedAt: '2026-11-25', verifiedBy: R, acceptedBy: R },
  // Sandline Schools (ORG-000002)
  { entityId: 'ORG-000002', field: 'campuses', value: '2 open, 1 under construction', validFrom: '2023-03-15', validTo: '2025-08-25', sourceId: 'src-sandline-ir', confidence: 'A', verifiedAt: '2024-11-01', verifiedBy: R, acceptedBy: R },
  { entityId: 'ORG-000002', field: 'campuses', value: '3 open, 1 under construction', validFrom: '2025-08-25', sourceId: 'src-ae-reg', confidence: 'A', verifiedAt: '2026-11-21', verifiedBy: R, acceptedBy: R },
  { entityId: 'ORG-000002', field: 'enrolment', value: '3,560', validFrom: '2024-09-01', validTo: '2025-09-01', sourceId: 'src-ae-reg', confidence: 'B', verifiedAt: '2024-10-15', verifiedBy: AG, acceptedBy: R },
  { entityId: 'ORG-000002', field: 'enrolment', value: '4,300', validFrom: '2025-09-01', sourceId: 'src-ae-reg', confidence: 'B', verifiedAt: '2026-11-21', verifiedBy: AG, acceptedBy: R },
  // Sandline School, Creek Harbour (INS-000005): versioned enrolment
  { entityId: 'INS-000005', field: 'enrolment', value: '610', validFrom: '2025-08-25', validTo: '2026-08-31', sourceId: 'src-ae-reg', confidence: 'A', verifiedAt: '2025-10-01', verifiedBy: R, acceptedBy: R },
  { entityId: 'INS-000005', field: 'enrolment', value: '740', validFrom: '2026-08-31', sourceId: 'src-ae-reg', confidence: 'B', verifiedAt: '2026-11-21', verifiedBy: R, acceptedBy: R },
  // Wadi Noor Schools (ORG-000009)
  { entityId: 'ORG-000009', field: 'ownership', value: 'Private (family-owned)', validFrom: '2003-01-01', validTo: '2026-06-30', sourceId: 'src-arab-markets', confidence: 'B', verifiedAt: '2025-03-02', verifiedBy: S, acceptedBy: R },
  { entityId: 'ORG-000009', field: 'ownership', value: 'Majority owned by Azure Dune Holdings', validFrom: '2026-06-30', sourceId: 'src-arab-markets', confidence: 'B', verifiedAt: '2026-09-14', verifiedBy: S, acceptedBy: R },
];
