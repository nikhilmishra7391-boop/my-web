import { EDITORIAL_IMAGES, HOW_IT_WORKS_STEPS } from '../data/content';
import { SafeImage } from './SafeImage';

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="bg-white border-b border-[#E2E8F0] py-20 sm:py-24">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        <div className="max-w-2xl">
          <h2
            className="font-display text-[28px] sm:text-[36px] font-bold tracking-[-0.025em] leading-[1.18] text-[#172554]"
            style={{ textWrap: 'balance' }}
          >
            How it works
          </h2>
          <p className="mt-3 text-[15px] sm:text-[16px] leading-[1.6] text-[#475569]">
            A straightforward three-step workflow designed to keep document handling clear and uncluttered.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <div key={step.number} className="py-7 first:pt-6 last:pb-6 flex items-start gap-5">
                <span className="font-mono text-[13px] font-medium text-[#1E40AF] tabular-nums pt-1 shrink-0">
                  {step.number}.
                </span>
                <div>
                  <h3 className="font-display text-[19px] font-semibold tracking-[-0.015em] text-[#172554]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-[15px] leading-[1.6] text-[#475569]">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-7">
            <SafeImage
              src={EDITORIAL_IMAGES.workflowReview}
              alt="Clean overhead layout of neatly aligned white document pages with a dark navy pen and ruler"
              fallbackTitle="Structured document workflow"
              containerClassName="relative h-full min-h-[280px] sm:min-h-[340px] rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC] shadow-soft"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
