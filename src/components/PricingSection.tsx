import { Check } from 'lucide-react';
import { SUBSCRIPTION_PLANS, type SubscriptionPlan } from '../data/content';

interface PricingSectionProps {
  onSelectPlan: (plan: SubscriptionPlan) => void;
}

export function PricingSection({ onSelectPlan }: PricingSectionProps) {
  return (
    <section id="plans" className="bg-white border-b border-[#E2E8F0] py-20 sm:py-24">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        <div className="max-w-2xl">
          <h2
            className="font-display text-[28px] sm:text-[36px] font-bold tracking-[-0.025em] leading-[1.18] text-[#172554]"
            style={{ textWrap: 'balance' }}
          >
            Subscription plans
          </h2>
          <p className="mt-3 text-[15px] sm:text-[16px] leading-[1.6] text-[#475569]">
            Simple validity-based download packs with version-safe counting. Editing and saving are always free—only the first successful download of a newly edited version uses 1 download. Re-downloads of unchanged versions and failed downloads never deduct quota.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {SUBSCRIPTION_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-2xl p-8 flex flex-col h-full transition-shadow duration-150 ${
                plan.recommended
                  ? 'bg-[#F8FAFC] border-2 border-[#1E40AF] shadow-soft-hover'
                  : 'bg-white border border-[#E2E8F0] shadow-soft'
              }`}
            >
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-display text-[21px] font-bold tracking-[-0.015em] text-[#172554]">
                  {plan.name}
                </h3>
                {plan.recommended ? (
                  <span className="text-[12px] font-semibold text-[#1E40AF]">
                    Most selected
                  </span>
                ) : null}
              </div>

              <p className="mt-2.5 text-[14px] leading-[1.55] text-[#475569] min-h-[44px]">
                {plan.summary}
              </p>

              <div className="mt-7 pb-6 border-b border-[#E2E8F0]">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-[40px] font-bold tracking-[-0.03em] text-[#172554] tabular-nums leading-none">
                    {plan.priceLabel}
                  </span>
                  <span className="text-[14px] text-[#64748B]">
                    / {plan.validityDays} days
                  </span>
                </div>
                <p className="mt-2 text-[13px] font-medium text-[#172554] tabular-nums">
                  Includes {plan.downloadLimit} unique version downloads
                </p>
                <p className="mt-1 text-[12px] text-[#64748B]">
                  Expires when either {plan.validityDays} days or {plan.downloadLimit} downloads are reached
                </p>
              </div>

              <ul className="mt-6 space-y-3.5 flex-1">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-[14px] text-[#475569]">
                    <Check
                      className="w-4 h-4 text-[#1E40AF] mt-0.5 shrink-0"
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => onSelectPlan(plan)}
                className={`mt-8 w-full py-3 px-5 rounded-xl text-[14px] font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] focus-visible:ring-offset-2 ${
                  plan.recommended
                    ? 'bg-[#172554] text-white hover:bg-[#1E40AF]'
                    : 'bg-white text-[#172554] border border-[#E2E8F0] hover:bg-[#F8FAFC]'
                }`}
              >
                {plan.ctaLabel}
              </button>
            </div>
          ))}
        </div>

        <p className="mt-6 text-[13px] text-[#64748B] text-center">
          Online payment checkout is pending gateway setup. No payment information is collected on this page.
        </p>
      </div>
    </section>
  );
}
