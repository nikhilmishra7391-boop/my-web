import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { FAQ_ITEMS } from '../data/content';

export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);

  const toggleItem = (id: string) => {
    setOpenId((current) => (current === id ? null : id));
  };

  return (
    <section id="faq" className="bg-[#F8FAFC] border-b border-[#E2E8F0] py-20 sm:py-24">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
          <div className="lg:col-span-4">
            <h2
              className="font-display text-[28px] sm:text-[36px] font-bold tracking-[-0.025em] leading-[1.18] text-[#172554]"
              style={{ textWrap: 'balance' }}
            >
              Frequently asked questions
            </h2>
            <p className="mt-3 text-[15px] leading-[1.6] text-[#475569]">
              Straight answers about current capabilities, local file privacy, and upcoming milestones.
            </p>
          </div>

          <div className="lg:col-span-8 divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] bg-white shadow-soft overflow-hidden">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleItem(item.id)}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E40AF]"
                  >
                    <span className="font-display text-[16px] font-semibold text-[#172554]">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#64748B] shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180 text-[#1E40AF]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen ? (
                    <div className="px-6 pb-6 text-[15px] leading-[1.65] text-[#475569]">
                      {item.answer}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
