import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ADMIN_RETENTION_DAYS,
  OWNER_ADMIN_EMAIL,
  OWNER_ADMIN_MOBILE,
  SUBSCRIPTION_PLAN_SPECS,
  type AdminActivityEntry,
  type SubscriptionPlanId,
} from '../../shared/plansAndRoles';
import { useAuth } from '../context/AuthContext';
import {
  clearAllAdminActivityFromFirestore,
  deleteAdminActivityFromFirestore,
  listAdminActivityFromFirestore,
} from '../services/storageService';

interface AdminDashboardModalProps {
  open: boolean;
  onClose: () => void;
}

export function AdminDashboardModal({ open, onClose }: AdminDashboardModalProps) {
  const {
    user,
    isVerifiedAdminEmail,
    adminStatus,
    refreshAdminStatus,
    apiFetch,
    grantSubscription,
  } = useAuth();

  const [otpCode, setOtpCode] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);

  const [activities, setActivities] = useState<AdminActivityEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [operationFilter, setOperationFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const [grantUid, setGrantUid] = useState('');
  const [grantPlanId, setGrantPlanId] = useState<SubscriptionPlanId>('starter-15');
  const [granting, setGranting] = useState(false);
  const [grantResult, setGrantResult] = useState<{ ok: boolean; text: string } | null>(null);

  const loadActivity = useCallback(async () => {
    if (!user || !isVerifiedAdminEmail) return;
    setLoadingLogs(true);
    setLogsError(null);

    try {
      // Load directly from verified Firestore adminActivity collection when mobile OTP isn't unlocked yet,
      // or strictly from server API once dual-factor mobile OTP is verified.
      if (adminStatus?.fullAdminAccessGranted) {
        const params = new URLSearchParams();
        if (searchTerm.trim()) params.set('search', searchTerm.trim());
        if (operationFilter !== 'all') params.set('operation', operationFilter);
        if (statusFilter !== 'all') params.set('status', statusFilter);
        const res = await apiFetch(`/api/admin/activity?${params.toString()}`);
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          entries?: AdminActivityEntry[];
          error?: string;
        };
        if (res.ok && data.ok && Array.isArray(data.entries)) {
          setActivities(data.entries);
          return;
        }
        setLogsError(data.error || 'Unable to load admin work history.');
      } else {
        const firestoreEntries = await listAdminActivityFromFirestore(user);
        setActivities(firestoreEntries);
      }
    } catch (err) {
      setLogsError(err instanceof Error ? err.message : 'Unable to load admin work history.');
    } finally {
      setLoadingLogs(false);
    }
  }, [adminStatus?.fullAdminAccessGranted, apiFetch, isVerifiedAdminEmail, operationFilter, searchTerm, statusFilter, user]);

  useEffect(() => {
    if (!open || !isVerifiedAdminEmail) return;
    void refreshAdminStatus();
  }, [open, isVerifiedAdminEmail, refreshAdminStatus]);

  useEffect(() => {
    if (!open || !isVerifiedAdminEmail || !adminStatus?.fullAdminAccessGranted) return;
    void loadActivity();
  }, [open, isVerifiedAdminEmail, adminStatus?.fullAdminAccessGranted, loadActivity]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredActivities = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return activities.filter((item) => {
      if (operationFilter !== 'all' && item.operationType !== operationFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return `${item.documentRef} ${item.operationType} ${item.note} ${item.status}`
        .toLowerCase()
        .includes(q);
    });
  }, [activities, operationFilter, searchTerm, statusFilter]);

  if (!open) return null;

  if (!isVerifiedAdminEmail) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172554]/30 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        onClick={onClose}
      >
        <div
          className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-elevated p-6 space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2.5 text-red-700">
            <Lock className="w-5 h-5" />
            <h3 className="font-display text-[17px] font-bold">Access Denied</h3>
          </div>
          <p className="text-[14px] text-[#475569]">
            The Owner / Admin dashboard is strictly restricted to the verified permanent Owner/Admin account.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#172554] text-white text-[14px] font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const handleSendOtp = async () => {
    setOtpError(null);
    setOtpMessage(null);
    setOtpSending(true);
    try {
      const res = await apiFetch('/api/admin/otp/send', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setOtpError(data.error || 'Unable to send OTP.');
      } else {
        setOtpMessage(data.message || 'Verification OTP sent.');
      }
    } catch {
      setOtpError('Network error communicating with OTP service.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError(null);
    setOtpMessage(null);
    setOtpVerifying(true);
    try {
      const res = await apiFetch('/api/admin/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ code: otpCode.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setOtpError(data.error || 'OTP verification failed.');
      } else {
        setOtpMessage('Admin mobile OTP verified! Full Admin dashboard unlocked for this session.');
        setOtpCode('');
        await refreshAdminStatus();
        await loadActivity();
      }
    } catch {
      setOtpError('Network error verifying OTP.');
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleDeleteOne = async (id: string) => {
    if (!user || !adminStatus?.fullAdminAccessGranted) return;
    setLogsError(null);
    try {
      await apiFetch(`/api/admin/activity/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await deleteAdminActivityFromFirestore(user, id).catch(() => {});
      setActivities((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setLogsError('Unable to delete activity record.');
    }
  };

  const handleClearAll = async () => {
    if (!user || !adminStatus?.fullAdminAccessGranted) return;
    setLogsError(null);
    try {
      await apiFetch('/api/admin/activity', { method: 'DELETE' });
      await clearAllAdminActivityFromFirestore(user).catch(() => {});
      setActivities([]);
      setConfirmClearAll(false);
    } catch {
      setLogsError('Unable to delete all records.');
    }
  };

  const handleGrantPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setGrantResult(null);
    if (!grantUid.trim()) {
      setGrantResult({ ok: false, text: 'Enter the user UID to assign a plan.' });
      return;
    }
    setGranting(true);
    try {
      const res = await grantSubscription(grantUid.trim(), grantPlanId);
      if (res.ok) {
        setGrantResult({ ok: true, text: `Assigned ${grantPlanId} plan to ${grantUid.trim()}.` });
        setGrantUid('');
      } else {
        setGrantResult({ ok: false, text: res.error || 'Failed to assign plan.' });
      }
    } finally {
      setGranting(false);
    }
  };

  const mobileUnlocked = Boolean(adminStatus?.fullAdminAccessGranted);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172554]/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-dashboard-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white rounded-2xl border border-[#E2E8F0] shadow-elevated overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#1E40AF]/10 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#1E40AF]" />
            </div>
            <div className="min-w-0">
              <h2
                id="admin-dashboard-title"
                className="font-display text-[18px] font-bold text-[#172554] truncate"
              >
                Owner / Admin Dashboard
              </h2>
              <p className="text-[12px] text-[#64748B] truncate">
                {OWNER_ADMIN_EMAIL} • Lifetime Unlimited Access • {ADMIN_RETENTION_DAYS}-Day Metadata Retention
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin dashboard"
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:text-[#172554] hover:bg-white border border-transparent hover:border-[#E2E8F0] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Dual-factor verification status */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-[13px]">
                <p className="font-semibold text-[#172554]">Step 1: Email Ownership Verified</p>
                <p className="text-[#475569] mt-0.5">
                  Authenticated via Firebase ID token as <span className="font-medium">{OWNER_ADMIN_EMAIL}</span>.
                </p>
              </div>
            </div>

            <div
              className={`rounded-xl border p-4 flex items-start gap-3 ${
                mobileUnlocked
                  ? 'border-emerald-200 bg-emerald-50/60'
                  : 'border-amber-200 bg-amber-50/70'
              }`}
            >
              <Smartphone
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  mobileUnlocked ? 'text-emerald-700' : 'text-amber-700'
                }`}
              />
              <div className="text-[13px]">
                <p className="font-semibold text-[#172554]">
                  Step 2: Mobile OTP ({OWNER_ADMIN_MOBILE.replace(/(\d{2})\d{4}(\d{4})/, '$1****$2')})
                </p>
                <p className="text-[#475569] mt-0.5">
                  {mobileUnlocked
                    ? 'Verified via real SMS OTP for this session.'
                    : adminStatus?.smsProviderConfigured
                      ? 'SMS provider is ready. Send and verify an OTP below to unlock Admin records.'
                      : 'Pending setup — Twilio Verify SMS credentials are not configured on the server yet.'}
                </p>
              </div>
            </div>
          </div>

          {/* Mobile OTP Verification Card */}
          {!mobileUnlocked ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-bold text-[#172554]">
                    Verify Admin Mobile Number via Real OTP
                  </h3>
                  <p className="text-[13px] text-[#475569] mt-0.5">
                    Both verified email and verified mobile OTP are required before viewing or deleting Admin Work History or assigning subscriptions. No simulated OTP is ever used.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={otpSending}
                  onClick={() => void handleSendOtp()}
                  className="shrink-0 px-4 py-2 rounded-xl bg-[#172554] hover:bg-[#1E40AF] text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {otpSending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Send Real OTP
                </button>
              </div>

              <form onSubmit={(e) => void handleVerifyOtp(e)} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter SMS OTP code"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[14px] text-[#172554] tracking-widest focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                />
                <button
                  type="submit"
                  disabled={otpVerifying || otpCode.length < 4}
                  className="px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#172554] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {otpVerifying ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Verify OTP
                </button>
              </form>

              {otpError ? (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-amber-900">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{otpError}</span>
                </div>
              ) : null}

              {otpMessage ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-[13px] text-emerald-800">
                  {otpMessage}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Admin Work History (60-day retention, metadata only) */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-bold text-[#172554]">
                  Admin Work History ({ADMIN_RETENTION_DAYS}-Day Auto-Expiry)
                </h3>
                <p className="text-[12px] text-[#64748B] mt-0.5">
                  Stores operation metadata only (date, tool, document reference, status). PDF file contents are never logged.
                </p>
              </div>
              {mobileUnlocked ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={loadingLogs}
                    onClick={() => void loadActivity()}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[12px] font-semibold text-[#172554] hover:bg-[#F8FAFC] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  {confirmClearAll ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleClearAll()}
                        className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-[12px] font-semibold hover:bg-red-700 cursor-pointer"
                      >
                        Confirm Delete All
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[12px] text-[#475569] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={activities.length === 0}
                      onClick={() => setConfirmClearAll(true)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-[12px] font-semibold text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete All
                    </button>
                  )}
                </div>
              ) : null}
            </div>

            {!mobileUnlocked ? (
              <div className="p-8 text-center space-y-2">
                <Lock className="w-6 h-6 text-[#94A3B8] mx-auto" />
                <p className="text-[14px] font-semibold text-[#172554]">
                  Locked until Admin Mobile OTP is verified
                </p>
                <p className="text-[13px] text-[#64748B] max-w-md mx-auto">
                  Configure Twilio Verify credentials on the server and complete Step 2 above to unlock Admin work history search, filtering, and deletion.
                </p>
              </div>
            ) : (
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search document or note..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] text-[13px] text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                    />
                  </div>
                  <select
                    value={operationFilter}
                    onChange={(e) => setOperationFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-[13px] text-[#172554] bg-white focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                  >
                    <option value="all">All operations</option>
                    <option value="pdf_open">PDF Open</option>
                    <option value="pdf_edit_save">PDF Edit Save</option>
                    <option value="pdf_export">PDF Export</option>
                    <option value="pdf_merge">Merge PDF</option>
                    <option value="pdf_split">Split PDF</option>
                    <option value="pdf_compress">Compress PDF</option>
                    <option value="pdf_rotate">Rotate PDF</option>
                    <option value="image_to_pdf">Image to PDF</option>
                    <option value="pdf_to_image">PDF to Image</option>
                    <option value="scan_document">Scan Document</option>
                    <option value="form_fill">AI PDF Filler</option>
                    <option value="admin_auth">Admin Auth</option>
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-[13px] text-[#172554] bg-white focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                  >
                    <option value="all">All statuses</option>
                    <option value="completed">Completed</option>
                    <option value="verified">Verified</option>
                    <option value="pending">Pending</option>
                    <option value="failed">Failed</option>
                  </select>
                </div>

                {logsError ? (
                  <p className="text-[13px] text-red-700">{logsError}</p>
                ) : null}

                {loadingLogs ? (
                  <div className="py-8 flex items-center justify-center gap-2 text-[13px] text-[#64748B]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading activity history...
                  </div>
                ) : filteredActivities.length === 0 ? (
                  <p className="py-8 text-center text-[13px] text-[#64748B]">
                    No admin activity records match your current filter.
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
                    <table className="w-full text-left text-[13px]">
                      <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                        <tr>
                          <th className="px-3.5 py-2.5 font-semibold">Date</th>
                          <th className="px-3.5 py-2.5 font-semibold">Operation</th>
                          <th className="px-3.5 py-2.5 font-semibold">Document Ref</th>
                          <th className="px-3.5 py-2.5 font-semibold">Status</th>
                          <th className="px-3.5 py-2.5 font-semibold">Expires</th>
                          <th className="px-3.5 py-2.5 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {filteredActivities.map((item) => {
                          const daysLeft = Math.max(
                            0,
                            Math.ceil((item.expiresAtMs - Date.now()) / (24 * 60 * 60 * 1000))
                          );
                          return (
                            <tr key={item.id} className="hover:bg-[#F8FAFC]">
                              <td className="px-3.5 py-2.5 whitespace-nowrap text-[#475569] tabular-nums">
                                {new Date(item.createdAtMs).toLocaleDateString()}
                              </td>
                              <td className="px-3.5 py-2.5 font-medium text-[#172554] whitespace-nowrap">
                                {item.operationType}
                              </td>
                              <td className="px-3.5 py-2.5 text-[#475569] max-w-[220px] truncate">
                                {item.documentRef}
                              </td>
                              <td className="px-3.5 py-2.5 whitespace-nowrap">
                                <span
                                  className={`font-semibold capitalize ${
                                    item.status === 'failed'
                                      ? 'text-red-700'
                                      : item.status === 'pending'
                                        ? 'text-amber-700'
                                        : 'text-emerald-700'
                                  }`}
                                >
                                  {item.status}
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 whitespace-nowrap text-[#64748B] tabular-nums">
                                {daysLeft}d left
                              </td>
                              <td className="px-3.5 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteOne(item.id)}
                                  aria-label={`Delete record ${item.documentRef}`}
                                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#64748B] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Admin Subscription Assignment (No fake self-serve checkout) */}
          {mobileUnlocked ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#1E40AF]" />
                <h3 className="text-[15px] font-bold text-[#172554]">
                  Assign Subscription Plan to Normal User
                </h3>
              </div>
              <p className="text-[12px] text-[#64748B]">
                Until a live payment gateway is connected, only the verified Owner/Admin can activate subscriptions on the server.
              </p>
              <form
                onSubmit={(e) => void handleGrantPlan(e)}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                <input
                  type="text"
                  value={grantUid}
                  onChange={(e) => setGrantUid(e.target.value)}
                  placeholder="User Firebase UID"
                  className="px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[13px] text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                />
                <select
                  value={grantPlanId}
                  onChange={(e) => setGrantPlanId(e.target.value as SubscriptionPlanId)}
                  className="px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[13px] text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]"
                >
                  {SUBSCRIPTION_PLAN_SPECS.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.priceFormatted} — {plan.validityDays} days — {plan.downloadLimit} downloads
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={granting}
                  className="px-4 py-2 rounded-xl bg-[#172554] hover:bg-[#1E40AF] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {granting ? 'Assigning...' : 'Activate Plan'}
                </button>
              </form>
              {grantResult ? (
                <p
                  className={`text-[13px] font-medium ${
                    grantResult.ok ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {grantResult.text}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
