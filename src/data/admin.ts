// Admin-side demonstration data (enquiry inbox, review queue, agents). Fictional.

export type EnquiryType =
  | 'General enquiry' | 'Listing enquiry' | 'Submit an opportunity' | 'Post a requirement' | 'Advisory request'
  | 'Advertising' | 'Submit news or project' | 'Interview request' | 'Correction or takedown';

export type EnquiryStatus = 'New' | 'Qualified' | 'Forwarded' | 'In discussion' | 'Closed' | 'Spam';

export interface Enquiry {
  ref: string;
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
  { ref: 'EBI-ENQ-25871', type: 'Listing enquiry', name: 'Demo Investor A', organisation: 'Fictional Family Office', role: 'Investment Director', email: 'demo-a@example.com', country: 'Saudi Arabia', message: 'Interested in the Dubai British school. Ticket USD 100m+. Please share next steps.', related: 'EBI-OPP-1001', received: '2 Dec, 09:14', status: 'New', owner: 'Unassigned' },
  { ref: 'EBI-ENQ-25866', type: 'Advisory request', name: 'Demo Operator B', organisation: 'Fictional Schools Co.', role: 'CEO', email: 'demo-b@example.com', country: 'UAE', message: 'Need a feasibility study for a 1,500-seat school in Abu Dhabi.', related: '/enquire/advisory', received: '1 Dec, 16:40', status: 'Qualified', owner: 'R. Editor (demo)', routedTo: 'Olmec advisory (with consent)' },
  { ref: 'EBI-ENQ-25860', type: 'Listing enquiry', name: 'Demo Developer C', organisation: 'Fictional Estates', role: 'Head of Community Assets', email: 'demo-c@example.com', country: 'Saudi Arabia', message: 'We operate in Riyadh North adjacent communities; interested in the second plot.', related: 'EBI-OPP-1004', received: '1 Dec, 11:02', status: 'Forwarded', owner: 'S. Admin (demo)', routedTo: 'Lister' },
  { ref: 'EBI-ENQ-25851', type: 'Post a requirement', name: 'Demo Fund D', organisation: 'Fictional Capital Partners', role: 'Partner', email: 'demo-d@example.com', country: 'Kenya', message: 'Seeking school groups in East Africa, USD 5–15m.', received: '29 Nov, 13:25', status: 'In discussion', owner: 'S. Admin (demo)' },
  { ref: 'EBI-ENQ-25839', type: 'Correction or takedown', name: 'Demo Reader E', organisation: 'Wadi Noor Schools', role: 'Communications', email: 'demo-e@example.com', country: 'Saudi Arabia', message: 'Opening year on the Makkah Road project should read 2027.', related: '/projects/wadi-noor-makkah-road', received: '27 Nov, 10:05', status: 'Closed', owner: 'R. Editor (demo)' },
  { ref: 'EBI-ENQ-25822', type: 'Interview request', name: 'Demo Executive F', organisation: 'Fictional University', role: 'Provost', email: 'demo-f@example.com', country: 'Egypt', message: 'Would like to discuss our new campus.', received: '25 Nov, 08:50', status: 'New', owner: 'Unassigned' },
  { ref: 'EBI-ENQ-25810', type: 'General enquiry', name: 'Demo Sender G', organisation: '—', role: '—', email: 'spam@example.com', country: '—', message: 'Buy followers now!!!', received: '24 Nov, 03:12', status: 'Spam', owner: 'Auto (honeypot)' },
];
