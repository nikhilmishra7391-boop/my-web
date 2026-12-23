import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  isExactOwnerAdminEmail,
  type AdminActivityStatus,
  type AdminOperationType,
  type SubscriptionPlanId,
  type UserSubscriptionStatus,
} from '../../shared/plansAndRoles';
import { auth } from '../lib/firebase';
import {
  formatFirebaseAuthError,
  getFreshIdToken,
  registerWithEmail as svcRegisterWithEmail,
  resendVerificationEmail,
  signInWithEmail as svcSignInWithEmail,
  signInWithGoogle as svcSignInWithGoogle,
  signOutAccount,
} from '../services/authService';
import {
  ensureUserProfile,
  saveAdminActivityToFirestore,
  syncDocumentVersionToFirestore,
} from '../services/storageService';

export interface AdminSecurityStatus {
  adminEmail: string;
  adminMobileMasked: string;
  adminEmailVerified: boolean;
  adminMobileVerified: boolean;
  smsProviderConfigured: boolean;
  fullAdminAccessGranted: boolean;
  retentionDays: number;
}

export interface AuthorizeDownloadResult {
  allowed: boolean;
  alreadyCounted?: boolean;
  deductsOnConfirm?: boolean;
  reservationId?: string;
  error?: string;
  status?: UserSubscriptionStatus;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdminEmail: boolean;
  isVerifiedAdminEmail: boolean;
  subscriptionStatus: UserSubscriptionStatus | null;
  adminStatus: AdminSecurityStatus | null;
  loadingStatus: boolean;
  refreshAccountStatus: () => Promise<UserSubscriptionStatus | null>;
  refreshAdminStatus: () => Promise<AdminSecurityStatus | null>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  reloadUser: () => Promise<void>;
  signOut: () => Promise<void>;
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
  saveDocumentVersion: (input: {
    documentId: string;
    versionId: string;
    fileName: string;
    toolId: string;
  }) => Promise<void>;
  authorizeDownload: (input: {
    documentId: string;
    versionId: string;
    fileName: string;
    toolId: string;
  }) => Promise<AuthorizeDownloadResult>;
  confirmDownload: (input: {
    reservationId?: string;
    documentId: string;
    versionId: string;
    fileName: string;
    toolId: string;
  }) => Promise<{ ok: boolean; deducted: boolean; error?: string; status?: UserSubscriptionStatus }>;
  failDownload: (input: {
    reservationId?: string;
    documentId: string;
    versionId: string;
  }) => Promise<void>;
  recordAdminActivity: (input: {
    operationType: AdminOperationType;
    documentRef: string;
    status: AdminActivityStatus;
    note: string;
  }) => Promise<void>;
  grantSubscription: (
    targetUid: string,
    planId: SubscriptionPlanId
  ) => Promise<{ ok: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState<UserSubscriptionStatus | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminSecurityStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  // Keep ID token strictly in memory only (never localStorage/sessionStorage).
  const userRef = useRef<User | null>(null);
  userRef.current = user;

  const isAdminEmail = isExactOwnerAdminEmail(user?.email);
  const isVerifiedAdminEmail = Boolean(user && isAdminEmail && user.emailVerified);

  const apiFetch = useCallback(async (path: string, init: RequestInit = {}): Promise<Response> => {
    const activeUser = userRef.current ?? auth.currentUser;
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && init.body && typeof init.body === 'string') {
      headers.set('Content-Type', 'application/json');
    }
    if (activeUser) {
      const token = await getFreshIdToken(activeUser);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }
    return fetch(path, { ...init, headers });
  }, []);

  const refreshAccountStatus = useCallback(async (): Promise<UserSubscriptionStatus | null> => {
    const activeUser = userRef.current ?? auth.currentUser;
    if (!activeUser) {
      setSubscriptionStatus(null);
      return null;
    }
    setLoadingStatus(true);
    try {
      const res = await apiFetch('/api/account/status');
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        status?: UserSubscriptionStatus;
      } | null;
      if (res.ok && data?.ok && data.status) {
        setSubscriptionStatus(data.status);
        return data.status;
      }
      return null;
    } catch {
      return null;
    } finally {
      setLoadingStatus(false);
    }
  }, [apiFetch]);

  const refreshAdminStatus = useCallback(async (): Promise<AdminSecurityStatus | null> => {
    const activeUser = userRef.current ?? auth.currentUser;
    if (!activeUser || !isExactOwnerAdminEmail(activeUser.email) || !activeUser.emailVerified) {
      setAdminStatus(null);
      return null;
    }
    try {
      const res = await apiFetch('/api/admin/status');
      const data = (await res.json().catch(() => null)) as
        | (AdminSecurityStatus & { ok?: boolean })
        | null;
      if (res.ok && data?.ok) {
        setAdminStatus({
          adminEmail: data.adminEmail,
          adminMobileMasked: data.adminMobileMasked,
          adminEmailVerified: data.adminEmailVerified,
          adminMobileVerified: data.adminMobileVerified,
          smsProviderConfigured: data.smsProviderConfigured,
          fullAdminAccessGranted: data.fullAdminAccessGranted,
          retentionDays: data.retentionDays,
        });
        return data;
      }
      setAdminStatus(null);
      return null;
    } catch {
      setAdminStatus(null);
      return null;
    }
  }, [apiFetch]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      userRef.current = nextUser;
      setAuthReady(true);

      if (nextUser) {
        if (nextUser.emailVerified) {
          void ensureUserProfile(nextUser).catch(() => {});
        }
        await refreshAccountStatus();
        if (isExactOwnerAdminEmail(nextUser.email) && nextUser.emailVerified) {
          await refreshAdminStatus();
        } else {
          setAdminStatus(null);
        }
      } else {
        setSubscriptionStatus(null);
        setAdminStatus(null);
      }
    });
    return unsubscribe;
  }, [refreshAccountStatus, refreshAdminStatus]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await svcSignInWithGoogle();
    } catch (error) {
      throw new Error(formatFirebaseAuthError(error));
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    try {
      await svcSignInWithEmail(email, password);
    } catch (error) {
      throw new Error(formatFirebaseAuthError(error));
    }
  }, []);

  const registerWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      try {
        await svcRegisterWithEmail(email, password, displayName);
      } catch (error) {
        throw new Error(formatFirebaseAuthError(error));
      }
    },
    []
  );

  const resendVerification = useCallback(async () => {
    const activeUser = userRef.current ?? auth.currentUser;
    if (!activeUser) return;
    try {
      await resendVerificationEmail(activeUser);
    } catch (error) {
      throw new Error(formatFirebaseAuthError(error));
    }
  }, []);

  const reloadUser = useCallback(async () => {
    const activeUser = userRef.current ?? auth.currentUser;
    if (!activeUser) return;
    await activeUser.reload();
    await getFreshIdToken(activeUser, true);
    setUser(auth.currentUser);
    userRef.current = auth.currentUser;
    await refreshAccountStatus();
    if (isExactOwnerAdminEmail(auth.currentUser?.email) && auth.currentUser?.emailVerified) {
      await refreshAdminStatus();
    }
  }, [refreshAccountStatus, refreshAdminStatus]);

  const signOut = useCallback(async () => {
    try {
      if (isVerifiedAdminEmail) {
        await apiFetch('/api/admin/otp/logout', { method: 'POST' }).catch(() => {});
      }
    } finally {
      await signOutAccount();
      setSubscriptionStatus(null);
      setAdminStatus(null);
    }
  }, [apiFetch, isVerifiedAdminEmail]);

  const saveDocumentVersion = useCallback(
    async (input: { documentId: string; versionId: string; fileName: string; toolId: string }) => {
      const activeUser = userRef.current ?? auth.currentUser;
      if (!activeUser) return;

      try {
        const res = await apiFetch('/api/documents/version', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          status?: UserSubscriptionStatus;
        } | null;
        if (res.ok && data?.status) {
          setSubscriptionStatus(data.status);
        }
      } catch {
        // Non-fatal background save sync
      }

      if (activeUser.emailVerified) {
        void syncDocumentVersionToFirestore(
          activeUser,
          input.documentId,
          input.versionId,
          input.fileName,
          input.toolId,
          'saved'
        ).catch(() => {});
      }
    },
    [apiFetch]
  );

  const authorizeDownload = useCallback(
    async (input: {
      documentId: string;
      versionId: string;
      fileName: string;
      toolId: string;
    }): Promise<AuthorizeDownloadResult> => {
      const activeUser = userRef.current ?? auth.currentUser;
      if (!activeUser) {
        return {
          allowed: false,
          error: 'Please sign in to download documents. Normal accounts require an active subscription plan.',
        };
      }

      try {
        const res = await apiFetch('/api/downloads/authorize', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        const data = (await res.json().catch(() => ({}))) as {
          allowed?: boolean;
          alreadyCounted?: boolean;
          deductsOnConfirm?: boolean;
          reservationId?: string;
          error?: string;
          status?: UserSubscriptionStatus;
        };
        if (data.status) {
          setSubscriptionStatus(data.status);
        }
        if (!res.ok || !data.allowed) {
          return {
            allowed: false,
            error: data.error || 'Download is not permitted for this account right now.',
            status: data.status,
          };
        }
        return {
          allowed: true,
          alreadyCounted: data.alreadyCounted,
          deductsOnConfirm: data.deductsOnConfirm,
          reservationId: data.reservationId,
          status: data.status,
        };
      } catch {
        return {
          allowed: false,
          error: 'Unable to verify download quota with the server. Please try again.',
        };
      }
    },
    [apiFetch]
  );

  const confirmDownload = useCallback(
    async (input: {
      reservationId?: string;
      documentId: string;
      versionId: string;
      fileName: string;
      toolId: string;
    }) => {
      const activeUser = userRef.current ?? auth.currentUser;
      if (!activeUser) return { ok: false, deducted: false, error: 'Not signed in.' };

      try {
        const res = await apiFetch('/api/downloads/confirm', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          deducted?: boolean;
          error?: string;
          status?: UserSubscriptionStatus;
        };
        if (data.status) {
          setSubscriptionStatus(data.status);
        }
        if (res.ok && data.ok && activeUser.emailVerified) {
          void syncDocumentVersionToFirestore(
            activeUser,
            input.documentId,
            input.versionId,
            input.fileName,
            input.toolId,
            'downloaded'
          ).catch(() => {});
        }
        return {
          ok: Boolean(res.ok && data.ok),
          deducted: Boolean(data.deducted),
          error: data.error,
          status: data.status,
        };
      } catch {
        return { ok: false, deducted: false, error: 'Network error confirming download.' };
      }
    },
    [apiFetch]
  );

  const failDownload = useCallback(
    async (input: { reservationId?: string; documentId: string; versionId: string }) => {
      const activeUser = userRef.current ?? auth.currentUser;
      if (!activeUser) return;
      try {
        const res = await apiFetch('/api/downloads/fail', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        const data = (await res.json().catch(() => null)) as {
          status?: UserSubscriptionStatus;
        } | null;
        if (res.ok && data?.status) {
          setSubscriptionStatus(data.status);
        }
      } catch {
        // Reservation automatically expires server-side without deducting quota
      }
    },
    [apiFetch]
  );

  const recordAdminActivity = useCallback(
    async (input: {
      operationType: AdminOperationType;
      documentRef: string;
      status: AdminActivityStatus;
      note: string;
    }) => {
      const activeUser = userRef.current ?? auth.currentUser;
      if (!activeUser || !activeUser.emailVerified || !isExactOwnerAdminEmail(activeUser.email)) {
        return;
      }

      // Sync metadata-only record to Firestore for verified Owner/Admin persistence (60-day expiry)
      const clientLogId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      void saveAdminActivityToFirestore(activeUser, {
        id: clientLogId,
        ...input,
      }).catch(() => {});

      // Also notify server API when mobile OTP session is active
      if (adminStatus?.fullAdminAccessGranted) {
        await apiFetch('/api/admin/activity', {
          method: 'POST',
          body: JSON.stringify(input),
        }).catch(() => {});
      }
    },
    [adminStatus?.fullAdminAccessGranted, apiFetch]
  );

  const grantSubscription = useCallback(
    async (targetUid: string, planId: SubscriptionPlanId) => {
      try {
        const res = await apiFetch('/api/admin/subscriptions/grant', {
          method: 'POST',
          body: JSON.stringify({ targetUid, planId }),
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Unable to grant subscription.' };
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while assigning subscription.' };
      }
    },
    [apiFetch]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      isAdminEmail,
      isVerifiedAdminEmail,
      subscriptionStatus,
      adminStatus,
      loadingStatus,
      refreshAccountStatus,
      refreshAdminStatus,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      resendVerification,
      reloadUser,
      signOut,
      apiFetch,
      saveDocumentVersion,
      authorizeDownload,
      confirmDownload,
      failDownload,
      recordAdminActivity,
      grantSubscription,
    }),
    [
      user,
      authReady,
      isAdminEmail,
      isVerifiedAdminEmail,
      subscriptionStatus,
      adminStatus,
      loadingStatus,
      refreshAccountStatus,
      refreshAdminStatus,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      resendVerification,
      reloadUser,
      signOut,
      apiFetch,
      saveDocumentVersion,
      authorizeDownload,
      confirmDownload,
      failDownload,
      recordAdminActivity,
      grantSubscription,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
