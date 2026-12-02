// Configurable taxonomies (ENT-TAXONOMY, ADM-08). Pages, filters and the admin read these
// lists instead of hardcoding them, so adding a sector or type needs only data, not code.
import type { ListingCategory, OrgType, ProjectStatus, RelationshipType, Segment } from './types';

export interface Sector {
  slug: string;
  segment: Segment;
  label: string;
  description: string;
  includes: string[];
  active: boolean;
}

export const sectors: Sector[] = [
  { slug: 'k-12', segment: 'K-12', label: 'K-12 schools', description: 'Private, international and PPP schools from kindergarten to grade 12.', includes: ['International schools', 'National-curriculum private schools', 'PPP schools'], active: true },
  { slug: 'higher-education', segment: 'Higher education', label: 'Higher education', description: 'Universities, branch campuses and private colleges.', includes: ['Private universities', 'International branch campuses', 'Colleges'], active: true },
  { slug: 'early-years', segment: 'Early years', label: 'Early years', description: 'Nurseries and early learning centres.', includes: ['Nurseries', 'Early learning centres'], active: true },
  { slug: 'sen-specialist', segment: 'SEN and specialist', label: 'SEN and specialist education', description: 'Special educational needs schools, inclusion centres and therapy providers.', includes: ['SEN schools', 'Inclusion and learning support centres', 'Therapy services'], active: true },
  { slug: 'vocational', segment: 'Vocational', label: 'Vocational and skills', description: 'Technical institutes, training centres and workforce skills.', includes: ['Technical institutes', 'Corporate training'], active: true },
  { slug: 'edtech', segment: 'EdTech', label: 'EdTech', description: 'Learning platforms, assessment and school software.', includes: ['Assessment', 'Learning platforms', 'School management systems'], active: true },
  { slug: 'education-services', segment: 'Education services', label: 'Education services and suppliers', description: 'Companies that serve schools and universities: transport, catering, FM, furniture, staffing, consulting.', includes: ['Transport', 'Catering', 'Facilities management', 'Furniture and fit-out', 'Recruitment', 'Consulting'], active: true },
  { slug: 'education-real-estate', segment: 'Education real estate', label: 'Education real estate', description: 'School land, buildings, developers and education-focused real estate capital.', includes: ['School plots', 'Buildings for lease', 'Sale and leaseback'], active: true },
];

export const sectorBySegment = (s: Segment) => sectors.find((x) => x.segment === s);
export const segments: Segment[] = sectors.map((s) => s.segment);

export const orgTypes: OrgType[] = ['Operator', 'Investor', 'Developer', 'University', 'EdTech', 'Education services', 'Supplier', 'Adviser', 'Government body'];

export const projectStatuses: ProjectStatus[] = ['Announced', 'Planning approved', 'Under construction', 'Opening announced', 'Opened', 'Delayed', 'Cancelled'];
export const pipelineStatuses: ProjectStatus[] = ['Announced', 'Planning approved', 'Under construction', 'Opening announced', 'Delayed'];

export const dealTypes = ['Acquisition', 'Minority investment', 'Joint venture', 'Funding round', 'Merger'] as const;

export const relationshipTypes: RelationshipType[] = ['owns', 'operates', 'invests in', 'JV partner of', 'subsidiary of', 'developer of', 'franchisee of', 'branch campus of', 'manages under contract'];

export const changeEventTypes = ['Ownership change', 'New campus announced', 'Campus opened', 'Campus closed', 'Capacity change', 'Leadership change', 'Fee change', 'Expansion plan announced', 'Investment received', 'Project status change', 'Market entry'];

export const listingCategoryOrder: ListingCategory[] = ['SALE', 'STAKE', 'LAND', 'LEASE', 'DEVOP', 'INVSEEK', 'BRANCH', 'FRAN', 'JV', 'MGMT', 'PROJ', 'PPP', 'EDTECH'];

export const dealSizeBands = [
  { id: 'lt5', label: 'Under USD 5m', min: 0, max: 5 },
  { id: '5-25', label: 'USD 5–25m', min: 5, max: 25 },
  { id: '25-100', label: 'USD 25–100m', min: 25, max: 100 },
  { id: 'gt100', label: 'Over USD 100m', min: 100, max: Infinity },
];
