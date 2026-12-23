# Paperline — Full-Stack PDF Editor & Tools SaaS

> **Checkpoint Date:** December 23, 2026  
> **Brand Config:** Configurable placeholder brand stored in `src/config/brand.ts` (update this single file to rename the app, domain, support email, and legal entity across the site).

A full-stack React + TypeScript + Vite + Node.js/Express PDF Editor and document tools web application with Firebase Authentication, hardened Firestore security rules, Owner/Admin dual-factor access control, 60-day auto-expiring Admin work history, and backend-enforced version-based download counting.

---

## Table of Contents

1. [Implemented Features](#implemented-features)
2. [Owner/Admin, History & Subscription Rules](#owneradmin-history--subscription-rules)
3. [Project Structure](#project-structure)
4. [Prerequisites & Dependencies](#prerequisites--dependencies)
5. [Setup & Scripts](#setup--scripts)
6. [Environment Variables](#environment-variables)
7. [Firebase Configuration & Security Rules](#firebase-configuration--security-rules)
8. [Pending External Integrations & Work](#pending-external-integrations--work)
9. [Backup & Restore Verification](#backup--restore-verification)

---

## Implemented Features

### 1. SaaS Homepage & Navigation
- Responsive white and light-slate SaaS layout (`#F8FAFC` surfaces, `#172554` navy headings, `#475569` slate body copy, `#E2E8F0` borders, `#1E40AF` cobalt accents).
- Sticky header with configurable brand logo, section links (`Tools`, `How It Works`, `Plans`, `FAQ`, `Contact`), real Firebase `Login` / `Get Started` controls, signed-in Account button, and `Admin` dashboard shortcut visible strictly to the verified Owner/Admin account.
- Hero drag-and-drop PDF upload with local metadata inspection (PDF version, estimated page count, file size, format validation) and sample editable PDF launcher.
- 12-tool catalog grid, How It Works, Why Choose Us, exact Subscription Plans section, FAQ, validated Contact form (`POST /api/contact`), and Footer.

### 2. Real Browser-Side PDF Editor (`pdfjs-dist` + `pdf-lib`)
- Multi-page PDF rendering with lazy thumbnail generation, page jump, zoom in/out, fit to width, fit to page (auto-fit runs strictly once per opened file; clicking pages or objects never zooms).
- 6 isolated tool modes: `Select`, `Edit Text`, `Add Text`, `Move`, `Add Image`, and `Hand` (pan).
- In-place existing text editing linked via `sourceItemId` with canvas pixel sampling for true foreground/background colors, approximate font matching, and honest warning for unsupported font encodings.
- Rich text formatting: font family, font size, bold, italic, underline, alignment, and visible hex color picker.
- Image insertion and proportional corner resizing (`nw`, `ne`, `sw`, `se`).
- Visible contextual object toolbar (`Edit`, `Move`, `Copy`, `Duplicate`, `Delete`), selection border, keyboard shortcuts (`Delete`, `Ctrl+C`, `Ctrl+V`, `Ctrl+Z`, `Ctrl+Y`), and Undo/Redo history.
- Page management: rotate pages, delete single or multiple pages, drag-and-drop thumbnail reorder, and import selected pages from another PDF.
- Watermark-free export preserving exact original filename and page dimensions, with immediate reopen verification and side-by-side inspection.

### 3. Real PDF Tools Suite (`src/components/tools/RealToolSuiteModal.tsx`)
- **PDF Editor** & **Edit Any Text** (launches full-screen editor in appropriate mode)
- **Merge PDF** (multi-file ordering and lossless merge)
- **Split PDF** (extract custom page ranges or split all pages into a ZIP archive via `jszip`)
- **Compress PDF** / **Small PDF** (structural optimization & image re-encoding profiles)
- **Rotate PDF** (per-page or document-wide permanent rotation)
- **Image to PDF** (JPG/PNG/WebP with page size, orientation, margins, and rotation)
- **Scan Document** (image-to-PDF with scan filter controls)
- **PDF to Image** (PNG/JPEG page rendering and ZIP export)
- **AI PDF Filler** (local AcroForm field detection, smart profile auto-fill, and optional flatten — zero external paid API calls)
- **Protect PDF** (honest notice explaining server-side PDF encryption is not enabled yet; never fakes password protection)

### 4. Backend API (`server.ts` & `server/backendCore.ts`)
- Express server running Vite middleware in development (`"dev": "tsx server.ts"`) and serving `dist/` in production (`"start": "node server.ts"`).
- Uses `firebase-admin/app` + `firebase-admin/auth` solely to verify Firebase ID tokens (`verifyIdToken`) via `Authorization: Bearer <token>` headers (ID tokens are kept in React memory only, never `localStorage` or `sessionStorage`).
- Endpoints:
  - `GET /api/health` — service status and integration flags
  - `GET /api/tools` — 12-tool catalog
  - `GET /api/plans` — exact INR subscription plans
  - `POST /api/contact` — validated inquiry intake (in-memory session log)
  - `GET /api/account/status` — auth-verified role, validity, and remaining download quota
  - `POST /api/documents/version` — save version metadata (0 downloads deducted)
  - `POST /api/downloads/authorize` — idempotent reservation & quota/expiry check
  - `POST /api/downloads/confirm` — idempotent completion (deducts 1 only on first successful download of a new version)
  - `POST /api/downloads/fail` — rollback reservation (0 downloads deducted)
  - `GET /api/admin/status` — Owner/Admin email & mobile OTP verification status
  - `POST /api/admin/otp/send` & `POST /api/admin/otp/verify` — real Twilio Verify SMS OTP (returns honest `503` when credentials are not configured)
  - `POST /api/admin/otp/logout` — clears active Admin mobile verification session
  - `GET/POST/DELETE /api/admin/activity` & `DELETE /api/admin/activity/:id` — Admin-only metadata history (requires both verified email and mobile OTP)
  - `POST /api/admin/subscriptions/grant` — Admin-only plan activation (no fake self-serve payment)

---

## Owner/Admin, History & Subscription Rules

### Permanent Owner / Admin Account
- **Only Owner/Admin Email:** `nikhilmishra7391@gmail.com`
- **Registered Admin Mobile:** `7304200891` (`+917304200891`)
- Requires **both** verified email ownership (via Firebase ID token `email_verified === true`) and real SMS OTP verification before viewing/modifying Admin Work History or assigning subscriptions.
- Gets lifetime unlimited access to all tools and downloads without any subscription or payment.
- Normal users cannot become Admin by altering frontend code, request bodies, or Firestore fields — enforced in both `server/backendCore.ts` and `firestore.rules`.

### Admin Work History (60-Day Auto-Expiry)
- Records lightweight metadata only: activity date, operation type, document reference, status, short note, and `expiresAt` (`createdAt + 60 days`).
- **Never stores PDF binary files or document text contents.**
- Automatically purges records after 60 days on both server reads/writes and Firestore queries.
- Supports search, operation/status filtering, individual record deletion, and delete-all confirmation.
- Completely inaccessible to normal users.

### Version-Based Download Counting
1. Editing and saving a document **does not** deduct a download.
2. First successful download of a newly edited version deducts **1 download**.
3. Re-downloading the same unchanged version deducts **0 downloads**.
4. Editing saved work to create a new version deducts **1 download** on its first successful download.
5. Failed downloads **never** deduct quota.
6. Refreshing or repeating a download confirmation for the same version deducts **0 downloads**.
7. Enforced on the backend using deterministic SHA-256 `(documentId, versionId)` identifiers.

### Exact Subscription Plans (`shared/plansAndRoles.ts`)
| Plan ID | Name | Price | Validity | Download Quota |
| --- | --- | --- | --- | --- |
| `starter-15` | 15-Day Plan | `₹600` | 15 days | 30 unique version downloads |
| `standard-30` | 30-Day Plan | `₹1,100` | 30 days | 65 unique version downloads |
| `pro-50` | 50-Day Plan | `₹2,000` | 50 days | 100 unique version downloads |

Subscriptions expire when **either** validity days **or** download quota is exhausted.

---

## Project Structure

```text
.
├── .env.example                    # Environment variable placeholders (no secrets)
├── .gitignore                      # Git ignore rules (excludes node_modules, dist, .env*)
├── README.md                       # This checkpoint documentation
├── bun.lock                        # Dependency lockfile
├── eslint.config.mjs               # ESLint config for Firestore security rules
├── firebase-applet-config.json     # Public Firebase client identifiers
├── firebase-blueprint.json         # Strict Firestore JSON entity blueprint
├── firestore.rules                 # Hardened deployed Firestore security rules
├── index.html                      # HTML entry point
├── metadata.json                   # AI Studio app metadata
├── package.json                    # Scripts and dependencies
├── security_spec.md                # Security invariants & test scenarios
├── server.ts                       # Express + Vite server & authenticated API routes
├── tsconfig.json                   # TypeScript configuration
├── vite.config.ts                  # Vite bundler configuration
├── server/
│   └── backendCore.ts              # Role checks, Twilio OTP, 60-day history, version quota engine
├── shared/
│   ├── plansAndRoles.ts            # Single source of truth for Admin identity, plans, types
│   └── toolsCatalog.ts             # Shared catalog of all 12 PDF tools
└── src/
    ├── App.tsx                     # Main SPA shell & modal orchestration
    ├── index.css                   # Tailwind CSS v4 styles and theme tokens
    ├── main.tsx                    # React entry wrapped in AuthProvider
    ├── assets/images/              # Editorial section images
    ├── components/
    │   ├── AccountAuthModal.tsx    # Real Firebase Sign-In / Sign-Up / Account view
    │   ├── AccountNoticeModal.tsx  # Legacy notice component (retained intact)
    │   ├── AdminDashboardModal.tsx # Dual-factor Admin dashboard & 60-day activity UI
    │   ├── BrandLogo.tsx
    │   ├── ContactSection.tsx
    │   ├── FaqSection.tsx
    │   ├── FilePreviewModal.tsx
    │   ├── Footer.tsx
    │   ├── Header.tsx
    │   ├── HeroUpload.tsx
    │   ├── HowItWorksSection.tsx
    │   ├── PricingSection.tsx      # Exact ₹600 / ₹1,100 / ₹2,000 plans
    │   ├── SafeImage.tsx
    │   ├── ToolIcon.tsx
    │   ├── ToolPickerModal.tsx
    │   ├── ToolsSection.tsx
    │   ├── WhyChooseUsSection.tsx
    │   ├── editor/
    │   │   ├── EditorInspector.tsx
    │   │   ├── ImportPagesModal.tsx
    │   │   ├── PdfEditorWorkspace.tsx
    │   │   └── PdfPageThumbnail.tsx
    │   └── tools/
    │       └── RealToolSuiteModal.tsx
    ├── config/
    │   └── brand.ts                # Configurable brand settings
    ├── context/
    │   └── AuthContext.tsx         # Auth state, in-memory ID tokens, quota/admin calls
    ├── data/
    │   └── content.ts              # Homepage copy, steps, FAQ, plans mapping
    ├── hooks/
    │   └── useTrackedDownload.ts   # Shared version-based quota hook for PDF tools
    ├── lib/
    │   └── firebase.ts             # Firebase client SDK init + structured error handler
    ├── services/
    │   ├── authService.ts          # Google & Email/Password Firebase Auth helpers
    │   ├── contactService.ts       # Contact form client adapter
    │   ├── documentService.ts      # File validation & local PDF metadata reader
    │   ├── storageService.ts       # Firestore profile, version ledger, admin history sync
    │   └── pdf/
    │       ├── pdfjsClient.ts      # PDF.js v6 wrapper, text extraction, color sampling
    │       └── pdfOperations.ts    # pdf-lib & jszip PDF editing/conversion engine
    ├── types/
    │   ├── documents.ts
    │   └── editor.ts
    └── utils/
        └── versionHash.ts          # Web Crypto SHA-256 document/version ID helpers
```

---

## Prerequisites & Dependencies

- **Node.js** `20+` (or **Bun** `1.x`, lockfile uses `bun.lock`)
- **Runtime Dependencies (`package.json`):**
  - `react` `^19.0.1`, `react-dom` `^19.0.1`
  - `express` `^4.21.2`, `dotenv` `^17.2.3`
  - `firebase` `^13.5.1`, `firebase-admin` `^14.7.0`
  - `pdf-lib` `^1.17.1`, `pdfjs-dist` `^6.5.438`, `jszip` `^3.10.2`
  - `lucide-react` `^0.546.0`, `@google/genai` `^2.4.0`
  - `vite` `^8.3.0`, `@vitejs/plugin-react` `^6.1.1`, `@tailwindcss/vite` `^4.3.3`
- **Dev Dependencies:**
  - `typescript` `^7.0.2`, `tsx` `^4.21.0`, `esbuild` `^0.25.0`, `tailwindcss` `^4.3.3`, `autoprefixer` `^10.4.21`
  - `@firebase/eslint-plugin-security-rules` `^0.0.2`
  - `@types/express`, `@types/node`, `@types/react`, `@types/react-dom`

---

## Setup & Scripts

```bash
# 1. Install dependencies
bun install
# (or: npm install)

# 2. Configure local environment variables
cp .env.example .env
# Fill in required server-side secrets in .env (never commit .env)

# 3. Start full-stack dev server (Express + Vite on port 3000)
npm run dev

# 4. Type-check TypeScript
npm run lint

# 5. Lint Firestore security rules
npx eslint firestore.rules

# 6. Build production frontend bundle
npm run build

# 7. Run production server
npm run start
```

---

## Environment Variables

Defined in `.env.example` (never store real secrets in client code or `VITE_` variables):

| Variable | Scope | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Server | Optional Gemini API key injected by AI Studio secrets |
| `APP_URL` | Server | Public hosted URL of the application |
| `TWILIO_ACCOUNT_SID` | Server | Required for real SMS OTP delivery to Admin mobile (`7304200891`) |
| `TWILIO_AUTH_TOKEN` | Server | Twilio Verify API authentication token |
| `TWILIO_VERIFY_SERVICE_SID` | Server | Twilio Verify Service SID for sending/checking OTP codes |

---

## Firebase Configuration & Security Rules

- Client configuration is stored in `firebase-applet-config.json` (project ID `coherent-forcaster-ptpdm`, named Firestore database ID `ai-studio-paperline-9793c80c-0086-4188-9c10-26f3d3cea8f5`).
- The client SDK initializes Firestore with the explicit database ID in `src/lib/firebase.ts`.
- Deployed security rules live in `firestore.rules` (synchronized with `firebase-blueprint.json`), enforcing:
  - Default-deny catch-all at root.
  - Strict owner isolation on `/users/{userId}` and `/users/{userId}/documentVersions/{versionKey}`.
  - Read-only subscriptions for normal users; write restricted exclusively to verified Owner/Admin (`nikhilmishra7391@gmail.com` with `email_verified == true`).
  - Owner/Admin-only read/write/delete access on `/adminActivity/{logId}` with 60-day `expiresAt` bounds.
- Google Sign-In works out of the box.

---

## Pending External Integrations & Work

These items are intentionally left honest and unsimulated until real credentials/accounts are connected:

1. **Real SMS OTP Verification (Twilio Verify):** Server endpoints (`POST /api/admin/otp/send` and `POST /api/admin/otp/verify`) return HTTP `503` until `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID` are configured. No fake OTP or bypass is used.
2. **Payment Gateway Integration:** The `₹600`, `₹1,100`, and `₹2,000` plans are displayed and enforced server-side, but online checkout (e.g., Razorpay webhook + server-verified activation) is not integrated yet.
3. **Firebase Email/Password Provider Toggle:** Google Sign-In is active by default; enable **Email/Password** in Firebase Console → Authentication → Sign-in method to use email/password registration and login.
4. **Server-Side Persistent Quota Store (Beyond Starter Tier):** Because Google-hosted Starter Tier Firebase projects restrict `firebase-admin` Firestore IAM writes, Express currently stores live quota/reservation state in memory while the authenticated client syncs metadata to Firestore. Moving to a dedicated service account or Cloud SQL backend will persist backend quota across server restarts.
5. **Server-Side PDF Password Encryption (`Protect PDF`):** Currently returns an honest `501` notice instead of faking encryption.
6. **Persistent Contact Inquiry Delivery:** `POST /api/contact` validates and logs inquiries in server memory; SMTP/email delivery and database persistence are pending.
7. **GitHub Version Control:** This workspace is not yet initialized as a Git repository with a remote. Use the GitHub workspace action in AI Studio to connect and push to a private repository.

---

## Backup & Restore Verification

A verified checkpoint archive is saved at:
- `backups/paperline-checkpoint-2026-12-23.tar.gz`
- `backups/MANIFEST.txt` (complete list of archived project files)
- `backups/SHA256SUMS.txt` (archive integrity checksum)

To restore this checkpoint on another machine:

```bash
tar -xzf paperline-checkpoint-2026-12-23.tar.gz
cp .env.example .env
bun install
npm run lint
npm run build
npm run dev
```

*(Note: `node_modules/` and `dist/` are excluded from the archive because they are regenerated cleanly from `bun.lock` and `package.json`.)*
