export const BUSINESS_CONTACT = {
  brandName: 'Yash Enterprises',
  tagline: 'Cleaning & Hygiene Solutions',
  logoUrl: '/assets/aistudio/YASH_Cleaning_Hygiene_Logo_f277c0f0.png',
  phoneRaw: '9505244584',
  phoneInternational: '919505244584',
  phoneDisplay: '+91 95052 44584',
  email: 'pivotglobal29@gmail.com',
} as const;

export const OWNER_PHONE_E164 = `+${BUSINESS_CONTACT.phoneInternational}` as const;

export const OWNER_EMAILS: readonly string[] = [
  'yashmugada29@gmail.com',
  'pivotglobal29@gmail.com',
];

export const FIREBASE_PHONE_AUTH_CONSOLE_URL =
  'https://console.firebase.google.com/project/ultimate-incentive-b6t0w/authentication/providers';

export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return OWNER_EMAILS.includes(email.trim().toLowerCase());
}

export function normalizeIndianPhoneToE164(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `+91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  return null;
}

export function isOwnerPhone(phoneNumber: string | null | undefined): boolean {
  const normalized = normalizeIndianPhoneToE164(phoneNumber);
  return normalized === OWNER_PHONE_E164;
}

export function getPhoneUrl(): string {
  return `tel:+${BUSINESS_CONTACT.phoneInternational}`;
}

export function getMailtoUrl(subject?: string, body?: string): string {
  const defaultSubject = 'Wholesale / Retail Inquiry — Yash Enterprises';
  const defaultBody =
    'Hello Yash Enterprises,\n\nI would like to inquire about pricing and supply for Phenyl and Toilet Cleaner.\n\nName:\nShop / Organization:\nCity:\nEstimated Quantity:';
  const params = new URLSearchParams({
    subject: subject || defaultSubject,
    body: body || defaultBody,
  });
  return `mailto:${BUSINESS_CONTACT.email}?${params.toString().replace(/\+/g, '%20')}`;
}

export function getWhatsAppUrl(message?: string): string {
  const defaultMsg =
    'Hello Yash Enterprises, I would like to inquire about wholesale/retail pricing for Phenyl and Toilet Cleaner.';
  const encoded = encodeURIComponent(message || defaultMsg);
  return `https://wa.me/${BUSINESS_CONTACT.phoneInternational}?text=${encoded}`;
}
