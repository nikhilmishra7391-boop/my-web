import { EDITORIAL_IMAGES, WHY_CHOOSE_ITEMS } from '../data/content';
import { SafeImage } from './SafeImage';

export function WhyChooseUsSection() {
  return (
    <section className="bg-[#F8FAFC] border-b border-[#E2E8F0] py-20 sm:py-24">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-6">
            <h2
              className="font-display text-[28px] sm:text-[36px] font-bold tracking-[-0.025em] leading-[1.18] text-[#172554]"
              style={{ textWrap: 'balance' }}
            >
              Why teams choose a calmer PDF workspace
            </h2>
            <p className="mt-3 text-[15px] sm:text-[16px] leading-[1.6] text-[#475569] max-w-xl">
              Built as a dependable foundation first—prioritizing clarity, responsive speed, and strict honesty about what runs in your browser versus on the server.
            </p>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-8">
              {WHY_CHOOSE_ITEMS.map((item) => (
                <div key={item.index} className="pt-5 border-t border-[#CBD5E1]">
                  <p className="font-mono text-[12px] font-medium text-[#64748B] tabular-nums">
                    {item.index}
                  </p>
                  <h3 className="mt-2 font-display text-[17px] font-semibold tracking-[-0.015em] text-[#172554]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-[1.6] text-[#475569]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <SafeImage
              src={EDITORIAL_IMAGES.securityDesk}
              alt="Stack of crisp white A4 documents beside a dark navy linen folder and brushed aluminum laptop"
              fallbackTitle="Organized document handling"
              containerClassName="aspect-[4/3] sm:aspect-auto sm:h-80 lg:h-96 rounded-2xl overflow-hidden border border-[#E2E8F0] bg-white shadow-soft"
              className="w-full h-full object-cover"
            />
            <SafeImage
              src={EDITORIAL_IMAGES.mobileWorkspace}
              alt="Minimalist silver tablet resting next to crisp bound paper documents on a pale desk"
              fallbackTitle="Desktop, tablet, and mobile ready"
              containerClassName="aspect-[4/3] sm:aspect-auto sm:h-80 lg:h-96 sm:mt-10 rounded-2xl overflow-hidden border border-[#E2E8F0] bg-white shadow-soft"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
