import { useEffect } from 'react';
import { ArrowRight, Lock, X } from 'lucide-react';
import { BRAND } from '../config/brand';

export interface AccountNoticePayload {
  kind: 'login' | 'signup' | 'plan';
  planName?: string;
}

interface AccountNoticeModalProps {
  notice: AccountNoticePayload | null;
  onClose: () => void;
}

export function AccountNoticeModal({ notice, onClose }: AccountNoticeModalProps) {
  useEffect(() => {
    if (!notice) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [notice, onClose]);

  if (!notice) return null;

  const title =
    notice.kind === 'login'
      ? `Login to ${BRAND.name}`
      : notice.kind === 'signup'
      ? `Get started with ${BRAND.name}`
      : `${notice.planName ?? 'Subscription'} plan overview`;

  const body =
    notice.kind === 'plan'
      ? `Subscriptions and payment checkout are intentionally disabled in this base milestone. No billing information is collected yet. Once Firebase Authentication and the PDF Engine are complete, ${notice.planName ?? 'this'} plan will be connected to a real payment gateway.`
      : `Real user authentication is scheduled for the Firebase Authentication milestone. No fake login forms or mock accounts are active here—you can test the upload UI, document preview, all 12 tool workflows, and the contact endpoint right away.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172554]/30 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-notice-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-[#E2E8F0] shadow-panel p-6 sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#1E40AF]">
            <Lock className="w-5 h-5" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notice"
            className="w-8 h-8 rounded-lg text-[#64748B] hover:text-[#172554] hover:bg-[#F8FAFC] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h2
          id="account-notice-title"
          className="mt-5 font-display text-[20px] font-bold tracking-[-0.015em] text-[#172554]"
        >
          {title}
        </h2>
        <p className="mt-2.5 text-[14px] leading-[1.65] text-[#475569]">{body}</p>

        <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-[14px] font-medium text-[#172554] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg transition-colors cursor-pointer"
          >
            Back to homepage
          </button>
          <a
            href="#contact"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-[14px] font-semibold text-white bg-[#172554] hover:bg-[#1E40AF] rounded-lg transition-colors"
          >
            Contact us
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
