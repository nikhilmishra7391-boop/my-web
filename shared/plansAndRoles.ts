export const OWNER_ADMIN_EMAIL = 'nikhilmishra7391@gmail.com';
export const OWNER_ADMIN_MOBILE = '7304200891';
export const OWNER_ADMIN_MOBILE_E164 = '+917304200891';

export const ADMIN_RETENTION_DAYS = 60;
export const ADMIN_RETENTION_MS = ADMIN_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export const VALIDATION_PATTERNS = {
  ID: '^[a-zA-Z0-9_\\-]+$',
  HEX_SHA256: '^[a-f0-9]{16,64}$',
  EMAIL: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$',
} as const;

export const VALIDATION_LIMITS = {
  ID_MAX: 128,
  NAME_MAX: 120,
  EMAIL_MAX: 180,
  DOC_REF_MAX: 180,
  OPERATION_MAX: 64,
  NOTE_MAX: 240,
} as const;

export type SubscriptionPlanId = 'starter-15' | 'standard-30' | 'pro-50';

export interface SubscriptionPlanSpec {
  id: SubscriptionPlanId;
  name: string;
  priceInr: number;
  priceFormatted: string;
  validityDays: number;
  downloadLimit: number;
  summary: string;
  recommended: boolean;
  features: string[];
}

export const SUBSCRIPTION_PLAN_SPECS: SubscriptionPlanSpec[] = [
  {
    id: 'starter-15',
    name: '15-Day Plan',
    priceInr: 600,
    priceFormatted: '₹600',
    validityDays: 15,
    downloadLimit: 30,
    summary: 'Ideal for short-term document work, applications, and quick edits.',
    recommended: false,
    features: [
      '30 unique document-version downloads',
      '15 days validity from activation',
      'Unlimited free re-downloads of unchanged versions',
      'Access to PDF Editor and all browser tools',
    ],
  },
  {
    id: 'standard-30',
    name: '30-Day Plan',
    priceInr: 1100,
    priceFormatted: '₹1,100',
    validityDays: 30,
    downloadLimit: 65,
    summary: 'Balanced monthly quota for regular editing, forms, and office PDFs.',
    recommended: true,
    features: [
      '65 unique document-version downloads',
      '30 days validity from activation',
      'Free re-downloads of already-downloaded versions',
      'Version-safe quota enforced on the backend',
    ],
  },
  {
    id: 'pro-50',
    name: '50-Day Plan',
    priceInr: 2000,
    priceFormatted: '₹2,000',
    validityDays: 50,
    downloadLimit: 100,
    summary: 'Extended validity and larger quota for heavy document workflows.',
    recommended: false,
    features: [
      '100 unique document-version downloads',
      '50 days validity from activation',
      'Free re-downloads without extra deductions',
      'Priority support via contact desk',
    ],
  },
];

export type AdminOperationType =
  | 'pdf_open'
  | 'pdf_edit_save'
  | 'pdf_export'
  | 'pdf_merge'
  | 'pdf_split'
  | 'pdf_compress'
  | 'pdf_rotate'
  | 'image_to_pdf'
  | 'pdf_to_image'
  | 'scan_document'
  | 'form_fill'
  | 'admin_auth';

export type AdminActivityStatus = 'completed' | 'failed' | 'verified' | 'pending';

export interface AdminActivityEntry {
  id: string;
  ownerEmail: string;
  operationType: AdminOperationType;
  documentRef: string;
  status: AdminActivityStatus;
  note: string;
  createdAtIso: string;
  createdAtMs: number;
  expiresAtIso: string;
  expiresAtMs: number;
}

export interface UserSubscriptionStatus {
  uid: string;
  isAdmin: boolean;
  adminEmailVerified: boolean;
  adminMobileVerified: boolean;
  smsProviderConfigured: boolean;
  planId: SubscriptionPlanId | 'lifetime-admin' | null;
  planName: string;
  active: boolean;
  reason?: string;
  downloadsUsed: number;
  downloadsLimit: number | null; // null = unlimited (Admin)
  downloadsRemaining: number | null; // null = unlimited (Admin)
  startedAtIso: string | null;
  expiresAtIso: string | null;
  validityDaysRemaining: number | null;
}

export function isExactOwnerAdminEmail(email: string | null | undefined): boolean {
  return typeof email === 'string' && email.trim().toLowerCase() === OWNER_ADMIN_EMAIL;
}
