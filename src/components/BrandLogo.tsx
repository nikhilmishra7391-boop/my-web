import { BRAND } from '../config/brand';

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = '' }: BrandLogoProps) {
  return (
    <a
      href="#top"
      aria-label={`${BRAND.name} home`}
      className={`inline-flex items-center gap-2.5 text-[#172554] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] focus-visible:ring-offset-2 rounded-md ${className}`}
    >
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="28" height="28" rx="7" fill="#172554" />
        <path
          d="M8.5 7.5H15.8L19.5 11.2V20.5H8.5V7.5Z"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M15.5 7.5V11.5H19.5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M11.5 15H16.5" stroke="#93C5FD" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M11.5 17.8H14.8" stroke="#93C5FD" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span className="font-display text-[19px] font-bold tracking-[-0.02em] leading-none">
        {BRAND.name}
      </span>
    </a>
  );
}
