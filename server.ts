import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  OWNER_ADMIN_EMAIL,
  OWNER_ADMIN_MOBILE,
  SUBSCRIPTION_PLAN_SPECS,
} from './shared/plansAndRoles.ts';
import { PDF_TOOLS_CATALOG } from './shared/toolsCatalog.ts';
import {
  BackendCoreStore,
  checkRealTwilioVerifyOtp,
  isOwnerAdminEmailVerified,
  isSmsProviderConfigured,
  sanitizeShortText,
  sendRealTwilioVerifyOtp,
  type VerifiedUser,
} from './server/backendCore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Load Firebase projectId solely for verifying client Firebase ID tokens (no IAM required).
let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
    firebaseProjectId = parsed.projectId || '';
  }
} catch {
  firebaseProjectId = '';
}

if (firebaseProjectId) {
  if (!getApps().length) {
    initializeApp({ projectId: firebaseProjectId });
  } else {
    getApp();
  }
}

interface AuthedRequest extends Request {
  verifiedUser?: VerifiedUser;
}

interface StoredInquiry {
  referenceId: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  receivedAtIso: string;
}

const MAX_STORED_INQUIRIES = 200;
const inquiries: StoredInquiry[] = [];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const store = new BackendCoreStore();

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ ok: false, error: 'Missing authentication token.' });
    return;
  }

  try {
    const decoded = await getAuth().verifyIdToken(token);
    if (!decoded.uid || !decoded.email) {
      res.status(401).json({ ok: false, error: 'Invalid authentication token claims.' });
      return;
    }
    req.verifiedUser = {
      uid: decoded.uid,
      email: decoded.email.toLowerCase(),
      emailVerified: decoded.email_verified === true,
    };
    next();
  } catch {
    res.status(401).json({ ok: false, error: 'Session expired or invalid. Please sign in again.' });
  }
}

function requireOwnerAdminEmail(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = req.verifiedUser;
  if (!isOwnerAdminEmailVerified(user)) {
    res.status(403).json({
      ok: false,
      error: 'Access denied. This endpoint is restricted strictly to the verified Owner/Admin account.',
    });
    return;
  }
  next();
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'pdf-workspace-api',
      milestone: 'accounts-admin-quota',
      integrations: {
        firebaseAuth: Boolean(firebaseProjectId),
        firestore: Boolean(firebaseProjectId),
        smsOtpProvider: isSmsProviderConfigured(),
        pdfEngine: true,
        payments: false,
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/tools', (_req: Request, res: Response) => {
    res.json({
      count: PDF_TOOLS_CATALOG.length,
      tools: PDF_TOOLS_CATALOG,
    });
  });

  app.get('/api/plans', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      currency: 'INR',
      paymentsActive: false,
      plans: SUBSCRIPTION_PLAN_SPECS,
    });
  });

  app.post('/api/contact', (req: Request, res: Response) => {
    const name = sanitizeShortText(req.body?.name, 120);
    const email = sanitizeShortText(req.body?.email, 180).toLowerCase();
    const topic = sanitizeShortText(req.body?.topic, 80) || 'General Inquiry';
    const message = sanitizeShortText(req.body?.message, 2500);

    if (name.length < 2) {
      res.status(400).json({ ok: false, error: 'Please enter your full name (at least 2 characters).' });
      return;
    }

    if (!EMAIL_PATTERN.test(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
      return;
    }

    if (message.length < 10) {
      res.status(400).json({ ok: false, error: 'Please include a short message (at least 10 characters).' });
      return;
    }

    const referenceId = `INQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    inquiries.unshift({
      referenceId,
      name,
      email,
      topic,
      message,
      receivedAtIso: new Date().toISOString(),
    });
    if (inquiries.length > MAX_STORED_INQUIRIES) {
      inquiries.pop();
    }

    res.status(201).json({
      ok: true,
      referenceId,
      message:
        'Your inquiry has been validated and recorded by the server for this session. Email delivery will be connected in a future update.',
    });
  });

  // ------------------------------------------------------------------
  // Account & Version-Based Download Quota APIs (Backend-Enforced)
  // ------------------------------------------------------------------
  app.get('/api/account/status', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.verifiedUser!;
    res.json({ ok: true, status: store.getAccountStatus(user) });
  });

  app.post('/api/documents/version', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const result = store.saveDocumentVersion(user, {
      documentId: req.body?.documentId,
      versionId: req.body?.versionId,
      fileName: req.body?.fileName,
      toolId: req.body?.toolId,
    });
    if (!result.ok) {
      res.status(result.statusCode).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, deducted: false, status: result.status });
  });

  app.post('/api/downloads/authorize', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const result = store.authorizeDownload(user, {
      documentId: req.body?.documentId,
      versionId: req.body?.versionId,
      fileName: req.body?.fileName,
      toolId: req.body?.toolId,
    });
    if (!result.ok) {
      res.status(result.statusCode).json({
        ok: false,
        allowed: false,
        error: result.error,
        status: result.status,
      });
      return;
    }
    res.json(result);
  });

  app.post('/api/downloads/confirm', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const result = store.confirmDownload(user, {
      reservationId: req.body?.reservationId,
      documentId: req.body?.documentId,
      versionId: req.body?.versionId,
      fileName: req.body?.fileName,
      toolId: req.body?.toolId,
    });
    if (!result.ok) {
      res.status(result.statusCode).json({
        ok: false,
        error: result.error,
        status: result.status,
      });
      return;
    }
    res.json(result);
  });

  app.post('/api/downloads/fail', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const result = store.failDownload(user, {
      reservationId: req.body?.reservationId,
      documentId: req.body?.documentId,
      versionId: req.body?.versionId,
    });
    res.json(result);
  });

  // ------------------------------------------------------------------
  // Owner / Admin Security & Real Mobile OTP Verification APIs
  // ------------------------------------------------------------------
  app.get('/api/admin/status', requireAuth, requireOwnerAdminEmail, (req: AuthedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const mobileVerified = store.isAdminMobileVerified(user);
    const smsConfigured = isSmsProviderConfigured();
    res.json({
      ok: true,
      adminEmail: OWNER_ADMIN_EMAIL,
      adminMobileMasked: `******${OWNER_ADMIN_MOBILE.slice(-4)}`,
      adminEmailVerified: true,
      adminMobileVerified: mobileVerified,
      smsProviderConfigured: smsConfigured,
      fullAdminAccessGranted: mobileVerified,
      retentionDays: 60,
    });
  });

  app.post('/api/admin/otp/send', requireAuth, requireOwnerAdminEmail, async (_req: AuthedRequest, res: Response) => {
    try {
      const result = await sendRealTwilioVerifyOtp();
      if (!result.ok) {
        res.status(result.statusCode).json({ ok: false, error: result.error });
        return;
      }
      res.json({
        ok: true,
        status: result.status,
        message: `Real verification OTP sent to the registered Admin mobile ending in ${OWNER_ADMIN_MOBILE.slice(-4)}.`,
      });
    } catch {
      res.status(502).json({ ok: false, error: 'Failed to communicate with SMS OTP provider.' });
    }
  });

  app.post('/api/admin/otp/verify', requireAuth, requireOwnerAdminEmail, async (req: AuthedRequest, res: Response) => {
    const user = req.verifiedUser!;
    try {
      const result = await checkRealTwilioVerifyOtp(req.body?.code);
      if (!result.ok) {
        res.status(result.statusCode).json({ ok: false, error: result.error });
        return;
      }
      if (!result.approved) {
        res.status(401).json({ ok: false, error: 'Invalid or expired OTP code. Verification failed.' });
        return;
      }
      store.markAdminMobileVerifiedForSession(user);
      store.recordAdminActivity(user, {
        operationType: 'admin_auth',
        documentRef: 'owner-admin-session',
        status: 'verified',
        note: 'Verified Admin mobile OTP session',
      });
      res.json({
        ok: true,
        adminMobileVerified: true,
        fullAdminAccessGranted: true,
      });
    } catch {
      res.status(502).json({ ok: false, error: 'Failed to verify OTP with SMS provider.' });
    }
  });

  app.post('/api/admin/otp/logout', requireAuth, requireOwnerAdminEmail, (req: AuthedRequest, res: Response) => {
    store.clearAdminMobileSession(req.verifiedUser!.uid);
    res.json({ ok: true, adminMobileVerified: false });
  });

  // ------------------------------------------------------------------
  // Owner / Admin Work History APIs (60-day expiry, metadata only)
  // ------------------------------------------------------------------
  app.get('/api/admin/activity', requireAuth, requireOwnerAdminEmail, (req: AuthedRequest, res: Response) => {
    const result = store.listAdminActivity(req.verifiedUser!, {
      search: typeof req.query.search === 'string' ? req.query.search : '',
      operation: typeof req.query.operation === 'string' ? req.query.operation : '',
      status: typeof req.query.status === 'string' ? req.query.status : '',
    });
    if (!result.ok) {
      res.status(result.statusCode).json({ ok: false, code: result.code, error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/admin/activity', requireAuth, requireOwnerAdminEmail, (req: AuthedRequest, res: Response) => {
    const result = store.recordAdminActivity(req.verifiedUser!, {
      operationType: req.body?.operationType,
      documentRef: req.body?.documentRef,
      status: req.body?.status,
      note: req.body?.note,
    });
    if (!result.ok) {
      res.status(result.statusCode).json({ ok: false, code: result.code, error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.delete('/api/admin/activity/:id', requireAuth, requireOwnerAdminEmail, (req: AuthedRequest, res: Response) => {
    const result = store.deleteAdminActivity(req.verifiedUser!, String(req.params.id || ''));
    if (!result.ok) {
      res.status(result.statusCode).json({ ok: false, code: result.code, error: result.error });
      return;
    }
    res.json(result);
  });

  app.delete('/api/admin/activity', requireAuth, requireOwnerAdminEmail, (req: AuthedRequest, res: Response) => {
    const result = store.clearAdminActivity(req.verifiedUser!);
    if (!result.ok) {
      res.status(result.statusCode).json({ ok: false, code: result.code, error: result.error });
      return;
    }
    res.json(result);
  });

  // ------------------------------------------------------------------
  // Owner / Admin Subscription Grant API (no fake self-serve payments)
  // ------------------------------------------------------------------
  app.post('/api/admin/subscriptions/grant', requireAuth, requireOwnerAdminEmail, (req: AuthedRequest, res: Response) => {
    const result = store.grantSubscription(
      req.verifiedUser!,
      req.body?.targetUid,
      req.body?.planId
    );
    if (!result.ok) {
      res.status(result.statusCode).json({ ok: false, code: result.code, error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  // Honest 501 responses for server-side PDF encryption (browser handles editing/merge/split/compress/rotate/image/scan/forms)
  app.all('/api/pdf/*', (_req: Request, res: Response) => {
    res.status(501).json({
      ok: false,
      error: 'Server-side PDF encryption is not yet enabled. Client-side editing tools run locally in your browser.',
    });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
