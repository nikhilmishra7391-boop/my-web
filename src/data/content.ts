import { SUBSCRIPTION_PLAN_SPECS, type SubscriptionPlanId } from '../../shared/plansAndRoles';
import { BRAND } from '../config/brand';

export interface HowItWorksStep {
  number: string;
  title: string;
  description: string;
}

export interface WhyChooseItem {
  index: string;
  title: string;
  description: string;
}

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  summary: string;
  priceLabel: string;
  validityDays: number;
  downloadLimit: number;
  recommended: boolean;
  ctaLabel: string;
  features: string[];
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const EDITORIAL_IMAGES = {
  workflowReview: '/src/assets/images/workflow_document_review_1798034196841.jpg',
  securityDesk: '/src/assets/images/why_choose_security_desk_1798034196302.jpg',
  mobileWorkspace: '/src/assets/images/workspace_mobile_tablet_1798034195724.jpg',
} as const;

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    number: '01',
    title: 'Upload your document',
    description:
      'Drag and drop a PDF or image directly into the workspace, or choose a file from your computer or mobile device.',
  },
  {
    number: '02',
    title: 'Select the right tool',
    description:
      'Open the editor, filler, converter, or page organizer you need. Inspect document metadata and preview pages immediately.',
  },
  {
    number: '03',
    title: 'Review and export',
    description:
      'Verify every change before downloading. Only the first successful download of a newly edited version uses your plan quota—re-downloads and failed exports never deduct.',
  },
];

export const WHY_CHOOSE_ITEMS: WhyChooseItem[] = [
  {
    index: '01',
    title: 'Privacy-first architecture',
    description:
      'Your PDF files are processed locally inside your browser—activity logs only store lightweight metadata (date, operation type, document reference, and status), never PDF file contents.',
  },
  {
    index: '02',
    title: 'Version-safe download counting',
    description:
      'Editing and saving never deduct a download. Each unique edited version only counts once on its first successful download, enforced on the backend.',
  },
  {
    index: '03',
    title: 'Built for desktop, tablet, and mobile',
    description:
      'Review contracts on a laptop, queue scans from a phone, or organize reports on a tablet with clean spacing and readable touch controls.',
  },
  {
    index: '04',
    title: 'No watermarks, original filenames',
    description:
      'Exported PDFs preserve your original filename and page dimensions with zero watermarks or added branding suffixes.',
  },
];

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = SUBSCRIPTION_PLAN_SPECS.map((spec) => ({
  id: spec.id,
  name: spec.name,
  summary: spec.summary,
  priceLabel: spec.priceFormatted,
  validityDays: spec.validityDays,
  downloadLimit: spec.downloadLimit,
  recommended: spec.recommended,
  ctaLabel: spec.recommended ? 'View 30-Day Plan' : `View ${spec.validityDays}-Day Plan`,
  features: spec.features,
}));

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'what-works-now',
    question: 'What works right now in this version of the application?',
    answer:
      'The full browser PDF Editor, page organizer, Merge, Split, Compress, Rotate, Image to PDF, Scan Document, PDF to Image, AI PDF Filler (AcroForm detection), Firebase Authentication, hardened Firestore security rules, and backend-enforced version-based download counting are active. Live payment checkout and SMS OTP provider credentials are pending external setup.',
  },
  {
    id: 'files-uploaded',
    question: 'Are my PDF files uploaded to a remote server when I edit them?',
    answer:
      'No. PDF rendering, editing, merging, splitting, compression, rotation, and image conversions run locally inside your browser. Only lightweight document-version metadata is tracked for quota enforcement and Admin work history.',
  },
  {
    id: 'download-counting',
    question: 'How does version-based download counting work?',
    answer:
      'Editing and saving a document never uses a download. The first successful download of a newly edited version deducts 1 download. Re-downloading the exact same unchanged version, refreshing the page, or experiencing a failed download never deducts another download.',
  },
  {
    id: 'accounts-payments',
    question: 'Can I sign in and activate a subscription online yet?',
    answer:
      `You can sign in now with Google Sign-In (and Email/Password once enabled in the Firebase Console). Online payment checkout for the ₹600, ₹1,100, and ₹2,000 plans is pending payment gateway integration, so no payment details are collected here.`,
  },
  {
    id: 'supported-formats',
    question: 'Which document and image formats are supported?',
    answer:
      'The main dropzone accepts standard PDF files (.pdf) up to ' +
      BRAND.uploadLimitMB +
      ' MB. Image-based tools such as Image to PDF and Scan Document accept JPG, PNG, and WebP files.',
  },
  {
    id: 'brand-configurable',
    question: 'Can the product name and contact details be changed later?',
    answer:
      'Yes. All brand text—including the name, tagline, support email, domain, and legal entity—lives in one configuration file so updating it updates the entire site immediately.',
  },
];
