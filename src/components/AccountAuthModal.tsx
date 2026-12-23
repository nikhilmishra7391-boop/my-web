import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export interface AccountModalPayload {
  kind: 'login' | 'signup' | 'account' | 'plan';
  planName?: string;
}

interface AccountAuthModalProps {
  payload: AccountModalPayload | null;
  onClose: () => void;
  onOpenAdminDashboard: () => void;
}

export function AccountAuthModal({
  payload,
  onClose,
  onOpenAdminDashboard,
}: AccountAuthModalProps) {
  const {
    user,
    isAdminEmail,
    isVerifiedAdminEmail,
    subscriptionStatus,
    adminStatus,
    loadingStatus,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resendVerification,
    reloadUser,
    refreshAccountStatus,
    signOut,
  } = useAuth();

  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!payload) return;
    setError(null);
    setNotice(null);
    if (payload.kind === 'signup') setTab('signup');
    if (payload.kind === 'login') setTab('login');
  }, [payload]);

  useEffect(() => {
    if (!payload) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [payload, onClose]);

  if (!payload) return null;

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      setNotice('Signed in successfully with Google.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'signup') {
        if (displayName.trim().length < 2) {
          setError('Please enter your full name (at least 2 characters).');
          setSubmitting(false);
          return;
        }
        await registerWithEmail(email, password, displayName);
        setNotice(
          'Account created! Please check your inbox and verify your email address before accessing protected features.'
        );
      } else {
        await signInWithEmail(email, password);
        setNotice('Signed in successfully.');
      }
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await resendVerification();
      setNotice('Verification email sent. Check your inbox and spam folder, then click Refresh Status.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send verification email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReloadAndRefresh = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await reloadUser();
      await refreshAccountStatus();
      setNotice('Account status refreshed.');
    } catch {
      setError('Unable to refresh account status.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172554]/30 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-elevated overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {user ? (
              isAdminEmail ? (
                <ShieldCheck className="w-5 h-5 text-[#1E40AF]" />
              ) : (
                <UserCheck className="w-5 h-5 text-[#1E40AF]" />
              )
            ) : null}
            <h3
              id="account-modal-title"
              className="font-display text-[17px] font-bold text-[#172554]"
            >
              {user
                ? 'Your Account'
                : payload.kind === 'plan'
                  ? payload.planName || 'Subscription Plan'
                  : tab === 'signup'
                    ? 'Create Account'
                    : 'Sign In'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:text-[#172554] hover:bg-white border border-transparent hover:border-[#E2E8F0] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {payload.kind === 'plan' ? (
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 text-[13px] leading-[1.55] text-[#475569]">
              <p className="font-semibold text-[#172554]">
                {payload.planName || 'Subscription Plan'} — Payment Gateway Pending
              </p>
              <p className="mt-1">
                Online checkout is not active yet, and no payment details are collected here. Sign in to view your active quota or contact support for plan activation.
              </p>
            </div>
          ) : null}

          {error ? (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : null}

          {notice ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          ) : null}

          {user ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2.5 text-[13px]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#64748B]">Signed in as</span>
                  <span className="font-semibold text-[#172554] truncate max-w-[220px]">
                    {user.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#64748B]">Email verified</span>
                  <span
                    className={`font-semibold ${
                      user.emailVerified ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {user.emailVerified ? 'Verified' : 'Pending verification'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#64748B]">User ID</span>
                  <span className="font-mono text-[11px] text-[#475569] truncate max-w-[180px]">
                    {user.uid}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between gap-3">
                  <span className="text-[#64748B]">Access plan</span>
                  <span className="font-semibold text-[#172554]">
                    {loadingStatus
                      ? 'Checking...'
                      : subscriptionStatus?.planName || 'No Active Plan'}
                  </span>
                </div>

                {subscriptionStatus?.isAdmin ? (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#64748B]">Download quota</span>
                      <span className="font-semibold text-emerald-700">
                        Lifetime Unlimited
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#64748B]">Mobile OTP status</span>
                      <span
                        className={`font-semibold ${
                          adminStatus?.adminMobileVerified
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {adminStatus?.adminMobileVerified
                          ? 'Verified'
                          : 'Pending'}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#64748B]">Downloads remaining</span>
                      <span className="font-semibold text-[#172554] tabular-nums">
                        {subscriptionStatus
                          ? `${subscriptionStatus.downloadsRemaining ?? 0} / ${subscriptionStatus.downloadsLimit ?? 0}`
                          : '0 / 0'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#64748B]">Validity remaining</span>
                      <span className="font-semibold text-[#172554] tabular-nums">
                        {subscriptionStatus?.validityDaysRemaining
                          ? `${subscriptionStatus.validityDaysRemaining} days`
                          : 'Inactive / Expired'}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {!user.emailVerified ? (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-[13px] text-amber-900 space-y-2">
                  <p>
                    Please verify your email address to activate full account protections and Firestore sync.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleResendVerification()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-[12px] font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer disabled:opacity-50"
                    >
                      <MailCheck className="w-3.5 h-3.5" />
                      Resend Email
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleReloadAndRefresh()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-[12px] font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Refresh Status
                    </button>
                  </div>
                </div>
              ) : null}

              {isVerifiedAdminEmail ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdminDashboard();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl text-[14px] font-semibold text-white bg-[#1E40AF] hover:bg-[#172554] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Open Owner / Admin Dashboard
                </button>
              ) : null}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleReloadAndRefresh()}
                  className="flex-1 py-2.5 px-4 rounded-xl text-[13px] font-semibold text-[#172554] bg-[#F8FAFC] border border-[#E2E8F0] hover:bg-white transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh Quota
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    void signOut();
                    onClose();
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl text-[13px] font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`py-2 text-[13px] font-semibold rounded-lg transition-colors cursor-pointer ${
                    tab === 'login'
                      ? 'bg-white text-[#172554] shadow-soft'
                      : 'text-[#64748B] hover:text-[#172554]'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('signup');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`py-2 text-[13px] font-semibold rounded-lg transition-colors cursor-pointer ${
                    tab === 'signup'
                      ? 'bg-white text-[#172554] shadow-soft'
                      : 'text-[#64748B] hover:text-[#172554]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleSignIn()}
                className="w-full py-2.5 px-4 rounded-xl text-[14px] font-semibold text-[#172554] bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                Continue with Google
              </button>

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-[#E2E8F0]" />
                <span className="shrink-0 mx-3 text-[12px] text-[#94A3B8]">
                  or with email
                </span>
                <div className="flex-grow border-t border-[#E2E8F0]" />
              </div>

              <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3">
                {tab === 'signup' ? (
                  <div>
                    <label
                      htmlFor="auth-display-name"
                      className="block text-[12px] font-semibold text-[#172554] mb-1"
                    >
                      Full Name
                    </label>
                    <input
                      id="auth-display-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your full name"
                      autoComplete="name"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-[14px] text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                    />
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-[12px] font-semibold text-[#172554] mb-1"
                  >
                    Email Address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-[14px] text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-[12px] font-semibold text-[#172554] mb-1"
                  >
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tab === 'signup' ? 'At least 6 characters' : 'Enter password'}
                    autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-[14px] text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-xl text-[14px] font-semibold text-white bg-[#172554] hover:bg-[#1E40AF] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {tab === 'signup' ? 'Create Account' : 'Sign In'}
                </button>
              </form>

              <p className="text-[11px] leading-[1.5] text-[#64748B] text-center">
                Google Sign-In is enabled by default. Email/Password login requires enabling the Email/Password provider in Firebase Authentication.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
