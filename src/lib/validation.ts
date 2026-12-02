// Pure validation for enquiry forms (FR-ENQ-10). Shared by the UI and the automated tests.
export interface EnquiryInput {
  name: string;
  email: string;
  organisation: string;
  role: string;
  message: string;
  consent: boolean;
  honeypot?: string;
}

export type EnquiryErrors = Partial<Record<keyof EnquiryInput, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEnquiry(v: EnquiryInput): { ok: boolean; spam: boolean; errors: EnquiryErrors } {
  if (v.honeypot && v.honeypot.trim()) return { ok: false, spam: true, errors: {} };
  const errors: EnquiryErrors = {};
  if (!v.name.trim()) errors.name = 'Enter your full name.';
  if (!EMAIL.test(v.email.trim())) errors.email = 'Enter a valid work email address.';
  if (!v.organisation.trim()) errors.organisation = 'Enter your organisation.';
  if (!v.role.trim()) errors.role = 'Enter your role.';
  if (v.message.trim().length < 10) errors.message = 'Tell us a little more (at least 10 characters).';
  if (!v.consent) errors.consent = 'Please agree so we can store your details and respond.';
  return { ok: Object.keys(errors).length === 0, spam: false, errors };
}

/** Unique, sequential enquiry references: EBI-ENQ-<n>, never reused (FR-ENQ-11). */
export function nextEnquiryRef(existing: string[]): string {
  const max = Math.max(25000, ...existing.map((r) => Number(r.replace(/\D/g, '')) || 0));
  return `EBI-ENQ-${max + 1}`;
}

export const validateEmail = (e: string) => EMAIL.test(e.trim());

export interface NewsletterInput { email: string; consent: boolean; markets: string[] }

/** Newsletter sign-up (FR-NL-02): a valid email and explicit consent; markets are optional. */
export function validateNewsletter(v: NewsletterInput): { ok: boolean; errors: Partial<Record<'email' | 'consent', string>> } {
  const errors: Partial<Record<'email' | 'consent', string>> = {};
  if (!validateEmail(v.email)) errors.email = 'Enter a valid work email address.';
  if (!v.consent) errors.consent = 'Tick the box to agree to receive the newsletter.';
  return { ok: Object.keys(errors).length === 0, errors };
}
