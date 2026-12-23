import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  ADMIN_RETENTION_MS,
  OWNER_ADMIN_EMAIL,
  isExactOwnerAdminEmail,
  type AdminActivityEntry,
  type AdminActivityStatus,
  type AdminOperationType,
} from '../../shared/plansAndRoles';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

function sanitizeId(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned.length > 0 ? cleaned : fallback;
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.emailVerified || !user.email) return;
  const uid = sanitizeId(user.uid, '');
  if (!uid) return;
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    const displayName = (user.displayName || user.email.split('@')[0] || 'User').slice(0, 120);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        email: user.email.toLowerCase(),
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data();
      if (existing?.displayName !== displayName) {
        await updateDoc(ref, {
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncDocumentVersionToFirestore(
  user: User,
  documentId: string,
  versionId: string,
  fileName: string,
  toolId: string,
  status: 'saved' | 'downloaded'
): Promise<void> {
  if (!user.emailVerified) return;
  const uid = sanitizeId(user.uid, '');
  const safeDocId = sanitizeId(documentId, 'doc');
  const safeVersionId = sanitizeId(versionId, 'v1');
  const versionKey = sanitizeId(`${safeDocId.slice(0, 48)}_${safeVersionId.slice(0, 48)}`, 'dv');
  const path = `users/${uid}/documentVersions/${versionKey}`;
  const ref = doc(db, 'users', uid, 'documentVersions', versionKey);

  try {
    await ensureUserProfile(user);
    const snap = await getDoc(ref);
    const safeFileName = (fileName || 'document.pdf').slice(0, 180);
    const safeToolId = (toolId || 'pdf-editor').slice(0, 64);

    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        documentId: safeDocId,
        versionId: safeVersionId,
        fileName: safeFileName,
        toolId: safeToolId,
        status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.status === 'saved' && status === 'downloaded') {
      await updateDoc(ref, {
        fileName: safeFileName,
        status: 'downloaded',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAdminActivityToFirestore(
  user: User,
  params: {
    id: string;
    operationType: AdminOperationType;
    documentRef: string;
    status: AdminActivityStatus;
    note: string;
    expiresAtMs?: number;
  }
): Promise<void> {
  if (!user.emailVerified || !isExactOwnerAdminEmail(user.email)) return;
  const logId = sanitizeId(params.id, `act_${Date.now()}`);
  const path = `adminActivity/${logId}`;
  const ref = doc(db, 'adminActivity', logId);
  const expiresMs = params.expiresAtMs ?? Date.now() + ADMIN_RETENTION_MS;

  try {
    await setDoc(ref, {
      ownerEmail: OWNER_ADMIN_EMAIL,
      operationType: params.operationType.slice(0, 64),
      documentRef: (params.documentRef || 'document.pdf').slice(0, 180),
      status: params.status,
      note: (params.note || '').slice(0, 240),
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(expiresMs),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listAdminActivityFromFirestore(user: User): Promise<AdminActivityEntry[]> {
  if (!user.emailVerified || !isExactOwnerAdminEmail(user.email)) return [];
  const path = 'adminActivity';
  try {
    const q = query(
      collection(db, path),
      where('ownerEmail', '==', OWNER_ADMIN_EMAIL),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    const now = Date.now();
    const validEntries: AdminActivityEntry[] = [];
    const expiredIds: string[] = [];

    for (const d of snap.docs) {
      const data = d.data();
      const createdAtMs =
        data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : now;
      const expiresAtMs =
        data.expiresAt instanceof Timestamp
          ? data.expiresAt.toMillis()
          : createdAtMs + ADMIN_RETENTION_MS;

      if (expiresAtMs <= now) {
        expiredIds.push(d.id);
        continue;
      }

      validEntries.push({
        id: d.id,
        ownerEmail: OWNER_ADMIN_EMAIL,
        operationType: (data.operationType || 'pdf_open') as AdminOperationType,
        documentRef: String(data.documentRef || ''),
        status: (data.status || 'completed') as AdminActivityStatus,
        note: String(data.note || ''),
        createdAtMs,
        createdAtIso: new Date(createdAtMs).toISOString(),
        expiresAtMs,
        expiresAtIso: new Date(expiresAtMs).toISOString(),
      });
    }

    // Automatically clean up expired records from Firestore on read
    if (expiredIds.length > 0) {
      const batch = writeBatch(db);
      for (const id of expiredIds.slice(0, 100)) {
        batch.delete(doc(db, path, id));
      }
      await batch.commit().catch(() => {});
    }

    return validEntries;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteAdminActivityFromFirestore(user: User, id: string): Promise<void> {
  if (!user.emailVerified || !isExactOwnerAdminEmail(user.email)) return;
  const safeId = sanitizeId(id, '');
  if (!safeId) return;
  const path = `adminActivity/${safeId}`;
  try {
    await deleteDoc(doc(db, 'adminActivity', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllAdminActivityFromFirestore(user: User): Promise<void> {
  if (!user.emailVerified || !isExactOwnerAdminEmail(user.email)) return;
  const path = 'adminActivity';
  try {
    const q = query(
      collection(db, path),
      where('ownerEmail', '==', OWNER_ADMIN_EMAIL),
      limit(400)
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
