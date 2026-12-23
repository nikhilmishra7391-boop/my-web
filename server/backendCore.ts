import crypto from 'crypto';
import {
  ADMIN_RETENTION_MS,
  OWNER_ADMIN_EMAIL,
  OWNER_ADMIN_MOBILE,
  OWNER_ADMIN_MOBILE_E164,
  SUBSCRIPTION_PLAN_SPECS,
  VALIDATION_LIMITS,
  isExactOwnerAdminEmail,
  type AdminActivityEntry,
  type AdminActivityStatus,
  type AdminOperationType,
  type SubscriptionPlanId,
  type UserSubscriptionStatus,
} from '../shared/plansAndRoles.ts';

export interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export interface StoredSubscription {
  uid: string;
  planId: SubscriptionPlanId;
  downloadsLimit: number;
  downloadsUsed: number;
  startedAtMs: number;
  expiresAtMs: number;
  updatedAtMs: number;
}

interface VersionLedgerRecord {
  ownerId: string;
  documentId: string;
  versionId: string;
  fileName: string;
  toolId: string;
  status: 'saved' | 'reserved' | 'completed';
  reservationId?: string;
  reservationExpiresAtMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

interface MobileOtpSession {
  verifiedAtMs: number;
  expiresAtMs: number;
}

const VALID_OPERATIONS = new Set<AdminOperationType>([
  'pdf_open',
  'pdf_edit_save',
  'pdf_export',
  'pdf_merge',
  'pdf_split',
  'pdf_compress',
  'pdf_rotate',
  'image_to_pdf',
  'pdf_to_image',
  'scan_document',
  'form_fill',
  'admin_auth',
]);

const VALID_STATUSES = new Set<AdminActivityStatus>([
  'completed',
  'failed',
  'verified',
  'pending',
]);

const RESERVATION_TTL_MS = 10 * 60 * 1000;
const MOBILE_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_ADMIN_LOGS = 500;
const ID_SAFE_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function sanitizeId(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, VALIDATION_LIMITS.ID_MAX);
  return ID_SAFE_REGEX.test(trimmed) ? trimmed : fallback;
}

export function sanitizeShortText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

export function isOwnerAdminEmailVerified(user: VerifiedUser | null | undefined): boolean {
  if (!user) return false;
  return isExactOwnerAdminEmail(user.email) && user.emailVerified === true;
}

export function isSmsProviderConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(
    env.TWILIO_ACCOUNT_SID?.trim() &&
      env.TWILIO_AUTH_TOKEN?.trim() &&
      env.TWILIO_VERIFY_SERVICE_SID?.trim()
  );
}

export class BackendCoreStore {
  private readonly subscriptions = new Map<string, StoredSubscription>();
  private readonly versionLedger = new Map<string, VersionLedgerRecord>();
  private readonly reservations = new Map<string, string>(); // reservationId -> ledgerKey
  private readonly adminActivity: AdminActivityEntry[] = [];
  private readonly adminMobileSessions = new Map<string, MobileOtpSession>();

  private ledgerKey(uid: string, documentId: string, versionId: string): string {
    return `${uid}:${documentId}:${versionId}`;
  }

  private getPlanSpec(planId: string) {
    return SUBSCRIPTION_PLAN_SPECS.find((p) => p.id === planId) ?? null;
  }

  private purgeExpiredReservations(nowMs: number): void {
    for (const [key, rec] of this.versionLedger.entries()) {
      if (
        rec.status === 'reserved' &&
        rec.reservationExpiresAtMs !== undefined &&
        rec.reservationExpiresAtMs <= nowMs
      ) {
        if (rec.reservationId) this.reservations.delete(rec.reservationId);
        rec.status = 'saved';
        rec.reservationId = undefined;
        rec.reservationExpiresAtMs = undefined;
        rec.updatedAtMs = nowMs;
        this.versionLedger.set(key, rec);
      }
    }
  }

  private countActiveReservationsForUser(uid: string, nowMs: number): number {
    this.purgeExpiredReservations(nowMs);
    let count = 0;
    for (const rec of this.versionLedger.values()) {
      if (rec.ownerId === uid && rec.status === 'reserved') {
        count += 1;
      }
    }
    return count;
  }

  public isAdminMobileVerified(user: VerifiedUser, nowMs = Date.now()): boolean {
    if (!isOwnerAdminEmailVerified(user)) return false;
    const session = this.adminMobileSessions.get(user.uid);
    if (!session) return false;
    if (session.expiresAtMs <= nowMs) {
      this.adminMobileSessions.delete(user.uid);
      return false;
    }
    return true;
  }

  public isFullOwnerAdminAuthorized(user: VerifiedUser, nowMs = Date.now()): boolean {
    return isOwnerAdminEmailVerified(user) && this.isAdminMobileVerified(user, nowMs);
  }

  public markAdminMobileVerifiedForSession(user: VerifiedUser, nowMs = Date.now()): void {
    if (!isOwnerAdminEmailVerified(user)) {
      throw new Error('Only the verified permanent Owner/Admin account can verify the admin mobile number.');
    }
    this.adminMobileSessions.set(user.uid, {
      verifiedAtMs: nowMs,
      expiresAtMs: nowMs + MOBILE_SESSION_TTL_MS,
    });
  }

  public clearAdminMobileSession(uid: string): void {
    this.adminMobileSessions.delete(uid);
  }

  public purgeExpiredAdminActivity(nowMs = Date.now()): number {
    let removed = 0;
    for (let i = this.adminActivity.length - 1; i >= 0; i -= 1) {
      if (this.adminActivity[i].expiresAtMs <= nowMs) {
        this.adminActivity.splice(i, 1);
        removed += 1;
      }
    }
    return removed;
  }

  public getAccountStatus(
    user: VerifiedUser,
    nowMs = Date.now(),
    env: NodeJS.ProcessEnv = process.env
  ): UserSubscriptionStatus {
    const emailVerifiedAdmin = isOwnerAdminEmailVerified(user);
    const smsConfigured = isSmsProviderConfigured(env);

    if (emailVerifiedAdmin) {
      const mobileVerified = this.isAdminMobileVerified(user, nowMs);
      return {
        uid: user.uid,
        isAdmin: true,
        adminEmailVerified: true,
        adminMobileVerified: mobileVerified,
        smsProviderConfigured: smsConfigured,
        planId: 'lifetime-admin',
        planName: 'Owner / Admin (Lifetime Unlimited)',
        active: true,
        downloadsUsed: 0,
        downloadsLimit: null,
        downloadsRemaining: null,
        startedAtIso: null,
        expiresAtIso: null,
        validityDaysRemaining: null,
      };
    }

    const sub = this.subscriptions.get(user.uid);
    if (!sub) {
      return {
        uid: user.uid,
        isAdmin: false,
        adminEmailVerified: false,
        adminMobileVerified: false,
        smsProviderConfigured: smsConfigured,
        planId: null,
        planName: 'No Active Plan',
        active: false,
        reason: 'No active subscription found. Choose a plan to unlock document downloads.',
        downloadsUsed: 0,
        downloadsLimit: 0,
        downloadsRemaining: 0,
        startedAtIso: null,
        expiresAtIso: null,
        validityDaysRemaining: 0,
      };
    }

    const plan = this.getPlanSpec(sub.planId);
    const remainingMs = sub.expiresAtMs - nowMs;
    const daysRemaining = remainingMs > 0 ? Math.ceil(remainingMs / (24 * 60 * 60 * 1000)) : 0;
    const downloadsRemaining = Math.max(0, sub.downloadsLimit - sub.downloadsUsed);

    let active = true;
    let reason: string | undefined;
    if (remainingMs <= 0) {
      active = false;
      reason = 'Your subscription validity period has expired. Please renew your plan to continue downloading.';
    } else if (downloadsRemaining <= 0) {
      active = false;
      reason = 'Your subscription download quota has been exhausted. Please renew your plan to continue downloading.';
    }

    return {
      uid: user.uid,
      isAdmin: false,
      adminEmailVerified: false,
      adminMobileVerified: false,
      smsProviderConfigured: smsConfigured,
      planId: sub.planId,
      planName: plan?.name ?? sub.planId,
      active,
      reason,
      downloadsUsed: sub.downloadsUsed,
      downloadsLimit: sub.downloadsLimit,
      downloadsRemaining,
      startedAtIso: new Date(sub.startedAtMs).toISOString(),
      expiresAtIso: new Date(sub.expiresAtMs).toISOString(),
      validityDaysRemaining: daysRemaining,
    };
  }

  public grantSubscription(
    actor: VerifiedUser,
    targetUidRaw: unknown,
    planIdRaw: unknown,
    nowMs = Date.now(),
    options?: { skipMobileGateForTest?: boolean }
  ): { ok: true; subscription: StoredSubscription } | { ok: false; statusCode: number; error: string; code?: string } {
    if (!isOwnerAdminEmailVerified(actor)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'Only the verified permanent Owner/Admin account can manage subscriptions.',
      };
    }
    if (!options?.skipMobileGateForTest && !this.isAdminMobileVerified(actor, nowMs)) {
      return {
        ok: false,
        statusCode: 403,
        code: 'ADMIN_MOBILE_OTP_REQUIRED',
        error: `Admin mobile OTP verification (${OWNER_ADMIN_MOBILE}) is required before managing subscriptions.`,
      };
    }
    const targetUid = sanitizeId(targetUidRaw);
    if (!targetUid) {
      return { ok: false, statusCode: 400, error: 'A valid target user UID is required.' };
    }
    const plan = this.getPlanSpec(String(planIdRaw || ''));
    if (!plan) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Invalid plan ID. Allowed plans: starter-15, standard-30, pro-50.',
      };
    }
    const record: StoredSubscription = {
      uid: targetUid,
      planId: plan.id,
      downloadsLimit: plan.downloadLimit,
      downloadsUsed: 0,
      startedAtMs: nowMs,
      expiresAtMs: nowMs + plan.validityDays * 24 * 60 * 60 * 1000,
      updatedAtMs: nowMs,
    };
    this.subscriptions.set(targetUid, record);
    return { ok: true, subscription: record };
  }

  public saveDocumentVersion(
    user: VerifiedUser,
    input: { documentId: unknown; versionId: unknown; fileName: unknown; toolId: unknown },
    nowMs = Date.now()
  ): { ok: true; status: UserSubscriptionStatus; record: VersionLedgerRecord } | { ok: false; statusCode: number; error: string } {
    const documentId = sanitizeId(input.documentId);
    const versionId = sanitizeId(input.versionId);
    if (!documentId || !versionId) {
      return { ok: false, statusCode: 400, error: 'Valid documentId and versionId are required.' };
    }
    const fileName = sanitizeShortText(input.fileName, VALIDATION_LIMITS.DOC_REF_MAX) || 'document.pdf';
    const toolId = sanitizeShortText(input.toolId, VALIDATION_LIMITS.OPERATION_MAX) || 'pdf-editor';
    const key = this.ledgerKey(user.uid, documentId, versionId);
    const existing = this.versionLedger.get(key);

    if (existing) {
      existing.fileName = fileName;
      existing.toolId = toolId;
      existing.updatedAtMs = nowMs;
      this.versionLedger.set(key, existing);
      return { ok: true, status: this.getAccountStatus(user, nowMs), record: existing };
    }

    const record: VersionLedgerRecord = {
      ownerId: user.uid,
      documentId,
      versionId,
      fileName,
      toolId,
      status: 'saved',
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };
    this.versionLedger.set(key, record);

    if (isOwnerAdminEmailVerified(user)) {
      this.appendAdminActivityInternal(
        {
          operationType: 'pdf_edit_save',
          documentRef: fileName,
          status: 'completed',
          note: `Saved version ${versionId.slice(0, 12)} (no download deducted)`,
        },
        nowMs
      );
    }

    return { ok: true, status: this.getAccountStatus(user, nowMs), record };
  }

  public authorizeDownload(
    user: VerifiedUser,
    input: { documentId: unknown; versionId: unknown; fileName: unknown; toolId: unknown },
    nowMs = Date.now()
  ):
    | {
        ok: true;
        allowed: true;
        alreadyCounted: boolean;
        deductsOnConfirm: boolean;
        reservationId: string;
        status: UserSubscriptionStatus;
      }
    | { ok: false; allowed: false; statusCode: number; error: string; status: UserSubscriptionStatus } {
    this.purgeExpiredReservations(nowMs);

    const status = this.getAccountStatus(user, nowMs);
    const documentId = sanitizeId(input.documentId);
    const versionId = sanitizeId(input.versionId);
    if (!documentId || !versionId) {
      return {
        ok: false,
        allowed: false,
        statusCode: 400,
        error: 'Valid documentId and versionId are required.',
        status,
      };
    }

    const fileName = sanitizeShortText(input.fileName, VALIDATION_LIMITS.DOC_REF_MAX) || 'document.pdf';
    const toolId = sanitizeShortText(input.toolId, VALIDATION_LIMITS.OPERATION_MAX) || 'pdf-editor';
    const key = this.ledgerKey(user.uid, documentId, versionId);
    const existing = this.versionLedger.get(key);

    // Owner/Admin always gets unlimited downloads without subscription or deduction
    if (isOwnerAdminEmailVerified(user)) {
      const reservationId = `res_${crypto.randomBytes(12).toString('hex')}`;
      this.versionLedger.set(key, {
        ownerId: user.uid,
        documentId,
        versionId,
        fileName,
        toolId,
        status: existing?.status === 'completed' ? 'completed' : 'reserved',
        reservationId,
        reservationExpiresAtMs: nowMs + RESERVATION_TTL_MS,
        createdAtMs: existing?.createdAtMs ?? nowMs,
        updatedAtMs: nowMs,
      });
      this.reservations.set(reservationId, key);
      return {
        ok: true,
        allowed: true,
        alreadyCounted: existing?.status === 'completed',
        deductsOnConfirm: false,
        reservationId,
        status,
      };
    }

    // Rule 3 & 6: Re-downloading the same unchanged completed version never deducts again
    if (existing?.status === 'completed') {
      const reservationId = `res_${crypto.randomBytes(12).toString('hex')}`;
      this.reservations.set(reservationId, key);
      return {
        ok: true,
        allowed: true,
        alreadyCounted: true,
        deductsOnConfirm: false,
        reservationId,
        status,
      };
    }

    // Check active subscription + validity days + remaining quota
    if (!status.active) {
      return {
        ok: false,
        allowed: false,
        statusCode: 403,
        error: status.reason || 'An active subscription is required to download this document.',
        status,
      };
    }

    const sub = this.subscriptions.get(user.uid)!;
    const activeReservations = this.countActiveReservationsForUser(user.uid, nowMs);
    const isAlreadyReservedHere = existing?.status === 'reserved';
    const effectiveReserved = isAlreadyReservedHere ? Math.max(0, activeReservations - 1) : activeReservations;

    if (sub.downloadsUsed + effectiveReserved >= sub.downloadsLimit) {
      return {
        ok: false,
        allowed: false,
        statusCode: 403,
        error: 'Your remaining download quota is currently reserved by another active download or exhausted.',
        status,
      };
    }

    if (existing?.reservationId) {
      this.reservations.delete(existing.reservationId);
    }

    const reservationId = `res_${crypto.randomBytes(12).toString('hex')}`;
    this.versionLedger.set(key, {
      ownerId: user.uid,
      documentId,
      versionId,
      fileName,
      toolId,
      status: 'reserved',
      reservationId,
      reservationExpiresAtMs: nowMs + RESERVATION_TTL_MS,
      createdAtMs: existing?.createdAtMs ?? nowMs,
      updatedAtMs: nowMs,
    });
    this.reservations.set(reservationId, key);

    return {
      ok: true,
      allowed: true,
      alreadyCounted: false,
      deductsOnConfirm: true,
      reservationId,
      status: this.getAccountStatus(user, nowMs),
    };
  }

  public confirmDownload(
    user: VerifiedUser,
    input: { reservationId?: unknown; documentId: unknown; versionId: unknown; fileName?: unknown; toolId?: unknown },
    nowMs = Date.now()
  ):
    | { ok: true; deducted: boolean; alreadyCounted: boolean; status: UserSubscriptionStatus }
    | { ok: false; statusCode: number; error: string; status: UserSubscriptionStatus } {
    this.purgeExpiredReservations(nowMs);

    const documentId = sanitizeId(input.documentId);
    const versionId = sanitizeId(input.versionId);
    const reservationId = sanitizeId(input.reservationId);
    const key =
      (reservationId ? this.reservations.get(reservationId) : undefined) ??
      (documentId && versionId ? this.ledgerKey(user.uid, documentId, versionId) : undefined);

    if (!key) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Download reservation not found or expired.',
        status: this.getAccountStatus(user, nowMs),
      };
    }

    const rec = this.versionLedger.get(key);
    if (!rec || rec.ownerId !== user.uid) {
      return {
        ok: false,
        statusCode: 403,
        error: 'Reservation does not belong to the authenticated user.',
        status: this.getAccountStatus(user, nowMs),
      };
    }

    if (reservationId) {
      this.reservations.delete(reservationId);
    }

    const safeFileName = sanitizeShortText(input.fileName, VALIDATION_LIMITS.DOC_REF_MAX) || rec.fileName;

    // Idempotent: already completed version never deducts again
    if (rec.status === 'completed') {
      return {
        ok: true,
        deducted: false,
        alreadyCounted: true,
        status: this.getAccountStatus(user, nowMs),
      };
    }

    // Owner/Admin unlimited access
    if (isOwnerAdminEmailVerified(user)) {
      rec.status = 'completed';
      rec.reservationId = undefined;
      rec.reservationExpiresAtMs = undefined;
      rec.fileName = safeFileName;
      rec.updatedAtMs = nowMs;
      this.versionLedger.set(key, rec);
      this.appendAdminActivityInternal(
        {
          operationType: 'pdf_export',
          documentRef: safeFileName,
          status: 'completed',
          note: `Exported via ${rec.toolId} (Admin unlimited)`,
        },
        nowMs
      );
      return {
        ok: true,
        deducted: false,
        alreadyCounted: false,
        status: this.getAccountStatus(user, nowMs),
      };
    }

    const sub = this.subscriptions.get(user.uid);
    if (!sub || nowMs >= sub.expiresAtMs || sub.downloadsUsed >= sub.downloadsLimit) {
      rec.status = 'saved';
      rec.reservationId = undefined;
      rec.reservationExpiresAtMs = undefined;
      rec.updatedAtMs = nowMs;
      this.versionLedger.set(key, rec);
      return {
        ok: false,
        statusCode: 403,
        error: 'Subscription is expired or download quota is exhausted.',
        status: this.getAccountStatus(user, nowMs),
      };
    }

    // Rule 2 & 4: First successful download of a new version deducts exactly 1
    sub.downloadsUsed += 1;
    sub.updatedAtMs = nowMs;
    this.subscriptions.set(user.uid, sub);

    rec.status = 'completed';
    rec.reservationId = undefined;
    rec.reservationExpiresAtMs = undefined;
    rec.fileName = safeFileName;
    rec.updatedAtMs = nowMs;
    this.versionLedger.set(key, rec);

    return {
      ok: true,
      deducted: true,
      alreadyCounted: false,
      status: this.getAccountStatus(user, nowMs),
    };
  }

  public failDownload(
    user: VerifiedUser,
    input: { reservationId?: unknown; documentId?: unknown; versionId?: unknown },
    nowMs = Date.now()
  ): { ok: true; deducted: false; status: UserSubscriptionStatus } {
    const reservationId = sanitizeId(input.reservationId);
    const documentId = sanitizeId(input.documentId);
    const versionId = sanitizeId(input.versionId);

    const key =
      (reservationId ? this.reservations.get(reservationId) : undefined) ??
      (documentId && versionId ? this.ledgerKey(user.uid, documentId, versionId) : undefined);

    if (reservationId) this.reservations.delete(reservationId);
    if (key) {
      const rec = this.versionLedger.get(key);
      if (rec && rec.ownerId === user.uid && rec.status === 'reserved') {
        rec.status = 'saved';
        rec.reservationId = undefined;
        rec.reservationExpiresAtMs = undefined;
        rec.updatedAtMs = nowMs;
        this.versionLedger.set(key, rec);
      }
    }

    // Rule 5: Failed downloads NEVER deduct quota
    return { ok: true, deducted: false, status: this.getAccountStatus(user, nowMs) };
  }

  private appendAdminActivityInternal(
    input: {
      operationType: AdminOperationType;
      documentRef: string;
      status: AdminActivityStatus;
      note: string;
      createdAtMs?: number;
    },
    nowMs = Date.now()
  ): AdminActivityEntry {
    this.purgeExpiredAdminActivity(nowMs);
    const createdAtMs = input.createdAtMs ?? nowMs;
    const expiresAtMs = createdAtMs + ADMIN_RETENTION_MS;
    const entry: AdminActivityEntry = {
      id: `act_${crypto.randomBytes(6).toString('hex')}`,
      ownerEmail: OWNER_ADMIN_EMAIL,
      operationType: VALID_OPERATIONS.has(input.operationType) ? input.operationType : 'pdf_open',
      documentRef: sanitizeShortText(input.documentRef, VALIDATION_LIMITS.DOC_REF_MAX) || 'document.pdf',
      status: VALID_STATUSES.has(input.status) ? input.status : 'completed',
      note: sanitizeShortText(input.note, VALIDATION_LIMITS.NOTE_MAX),
      createdAtMs,
      createdAtIso: new Date(createdAtMs).toISOString(),
      expiresAtMs,
      expiresAtIso: new Date(expiresAtMs).toISOString(),
    };

    if (entry.expiresAtMs > nowMs) {
      this.adminActivity.unshift(entry);
      if (this.adminActivity.length > MAX_ADMIN_LOGS) {
        this.adminActivity.pop();
      }
    }
    return entry;
  }

  public recordAdminActivity(
    user: VerifiedUser,
    input: {
      operationType: unknown;
      documentRef: unknown;
      status: unknown;
      note: unknown;
      createdAtMs?: number;
    },
    nowMs = Date.now(),
    options?: { skipMobileGateForTest?: boolean }
  ):
    | { ok: true; entry: AdminActivityEntry }
    | { ok: false; statusCode: number; error: string; code?: string } {
    if (!isOwnerAdminEmailVerified(user)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'Access denied. Only the verified Owner/Admin account can record admin history.',
      };
    }
    if (!options?.skipMobileGateForTest && !this.isAdminMobileVerified(user, nowMs)) {
      return {
        ok: false,
        statusCode: 403,
        code: 'ADMIN_MOBILE_OTP_REQUIRED',
        error: `Admin mobile OTP verification (${OWNER_ADMIN_MOBILE}) is required.`,
      };
    }

    const op = String(input.operationType || 'pdf_open') as AdminOperationType;
    const st = String(input.status || 'completed') as AdminActivityStatus;
    const entry = this.appendAdminActivityInternal(
      {
        operationType: op,
        documentRef: sanitizeShortText(input.documentRef, VALIDATION_LIMITS.DOC_REF_MAX) || 'document.pdf',
        status: st,
        note: sanitizeShortText(input.note, VALIDATION_LIMITS.NOTE_MAX),
        createdAtMs: input.createdAtMs,
      },
      nowMs
    );
    return { ok: true, entry };
  }

  public listAdminActivity(
    user: VerifiedUser,
    filters: { search?: string; operation?: string; status?: string },
    nowMs = Date.now(),
    options?: { skipMobileGateForTest?: boolean }
  ):
    | { ok: true; entries: AdminActivityEntry[]; purgedExpiredCount: number }
    | { ok: false; statusCode: number; error: string; code?: string } {
    if (!isOwnerAdminEmailVerified(user)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'Access denied. Admin work history is restricted to the verified Owner/Admin.',
      };
    }
    if (!options?.skipMobileGateForTest && !this.isAdminMobileVerified(user, nowMs)) {
      return {
        ok: false,
        statusCode: 403,
        code: 'ADMIN_MOBILE_OTP_REQUIRED',
        error: `Admin mobile OTP verification (${OWNER_ADMIN_MOBILE}) is required to view admin work history.`,
      };
    }

    const purgedExpiredCount = this.purgeExpiredAdminActivity(nowMs);
    const search = (filters.search || '').trim().toLowerCase();
    const operation = (filters.operation || '').trim().toLowerCase();
    const status = (filters.status || '').trim().toLowerCase();

    const entries = this.adminActivity.filter((item) => {
      if (operation && operation !== 'all' && item.operationType.toLowerCase() !== operation) {
        return false;
      }
      if (status && status !== 'all' && item.status.toLowerCase() !== status) {
        return false;
      }
      if (search) {
        const haystack = `${item.documentRef} ${item.operationType} ${item.note} ${item.status}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    return { ok: true, entries, purgedExpiredCount };
  }

  public deleteAdminActivity(
    user: VerifiedUser,
    idRaw: string,
    nowMs = Date.now(),
    options?: { skipMobileGateForTest?: boolean }
  ): { ok: true; deleted: boolean } | { ok: false; statusCode: number; error: string; code?: string } {
    if (!isOwnerAdminEmailVerified(user)) {
      return { ok: false, statusCode: 403, error: 'Access denied.' };
    }
    if (!options?.skipMobileGateForTest && !this.isAdminMobileVerified(user, nowMs)) {
      return {
        ok: false,
        statusCode: 403,
        code: 'ADMIN_MOBILE_OTP_REQUIRED',
        error: `Admin mobile OTP verification (${OWNER_ADMIN_MOBILE}) is required.`,
      };
    }
    const id = sanitizeId(idRaw);
    const idx = this.adminActivity.findIndex((item) => item.id === id);
    if (idx === -1) return { ok: true, deleted: false };
    this.adminActivity.splice(idx, 1);
    return { ok: true, deleted: true };
  }

  public clearAdminActivity(
    user: VerifiedUser,
    nowMs = Date.now(),
    options?: { skipMobileGateForTest?: boolean }
  ): { ok: true; deletedCount: number } | { ok: false; statusCode: number; error: string; code?: string } {
    if (!isOwnerAdminEmailVerified(user)) {
      return { ok: false, statusCode: 403, error: 'Access denied.' };
    }
    if (!options?.skipMobileGateForTest && !this.isAdminMobileVerified(user, nowMs)) {
      return {
        ok: false,
        statusCode: 403,
        code: 'ADMIN_MOBILE_OTP_REQUIRED',
        error: `Admin mobile OTP verification (${OWNER_ADMIN_MOBILE}) is required.`,
      };
    }
    const deletedCount = this.adminActivity.length;
    this.adminActivity.length = 0;
    return { ok: true, deletedCount };
  }
}

export async function sendRealTwilioVerifyOtp(
  env: NodeJS.ProcessEnv = process.env
): Promise<{ ok: true; status: string; destination: string } | { ok: false; statusCode: number; error: string }> {
  if (!isSmsProviderConfigured(env)) {
    return {
      ok: false,
      statusCode: 503,
      error:
        'SMS OTP provider credentials (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID) are not configured on the server yet. Real OTP verification is pending setup.',
    };
  }

  const accountSid = env.TWILIO_ACCOUNT_SID!.trim();
  const authToken = env.TWILIO_AUTH_TOKEN!.trim();
  const serviceSid = env.TWILIO_VERIFY_SERVICE_SID!.trim();
  const basicAuth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

  const body = new URLSearchParams({
    To: OWNER_ADMIN_MOBILE_E164,
    Channel: 'sms',
  });

  const resp = await fetch(`https://verify.twilio.com/v2/Services/${encodeURIComponent(serviceSid)}/Verifications`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  const data = (await resp.json().catch(() => ({}))) as { status?: string; message?: string };
  if (!resp.ok) {
    return {
      ok: false,
      statusCode: resp.status >= 400 && resp.status < 600 ? resp.status : 502,
      error: data.message || 'Unable to send OTP via Twilio Verify.',
    };
  }

  return {
    ok: true,
    status: data.status || 'pending',
    destination: OWNER_ADMIN_MOBILE_E164,
  };
}

export async function checkRealTwilioVerifyOtp(
  codeRaw: unknown,
  env: NodeJS.ProcessEnv = process.env
): Promise<{ ok: true; approved: boolean; status: string } | { ok: false; statusCode: number; error: string }> {
  if (!isSmsProviderConfigured(env)) {
    return {
      ok: false,
      statusCode: 503,
      error:
        'SMS OTP provider credentials (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID) are not configured on the server yet. Real OTP verification is pending setup.',
    };
  }

  const code = typeof codeRaw === 'string' ? codeRaw.trim() : '';
  if (!/^\d{4,8}$/.test(code)) {
    return { ok: false, statusCode: 400, error: 'Please enter a valid numeric OTP code (4 to 8 digits).' };
  }

  const accountSid = env.TWILIO_ACCOUNT_SID!.trim();
  const authToken = env.TWILIO_AUTH_TOKEN!.trim();
  const serviceSid = env.TWILIO_VERIFY_SERVICE_SID!.trim();
  const basicAuth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

  const body = new URLSearchParams({
    To: OWNER_ADMIN_MOBILE_E164,
    Code: code,
  });

  const resp = await fetch(`https://verify.twilio.com/v2/Services/${encodeURIComponent(serviceSid)}/VerificationCheck`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  const data = (await resp.json().catch(() => ({}))) as { status?: string; message?: string };
  if (!resp.ok) {
    return {
      ok: false,
      statusCode: resp.status >= 400 && resp.status < 600 ? resp.status : 502,
      error: data.message || 'Unable to verify OTP via Twilio Verify.',
    };
  }

  return {
    ok: true,
    approved: data.status === 'approved',
    status: data.status || 'pending',
  };
}
