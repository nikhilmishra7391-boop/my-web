import { useState } from 'react';
import { FileText } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  fallbackTitle?: string;
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = 'relative overflow-hidden bg-[#F8FAFC]',
  fallbackTitle,
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-3 p-8 text-center border border-[#E2E8F0] bg-gradient-to-br from-[#F8FAFC] to-[#EEF2FF] ${containerClassName}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-11 h-11 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#172554]">
          <FileText className="w-5 h-5" strokeWidth={1.75} />
        </div>
        {fallbackTitle ? (
          <p className="text-sm font-medium text-[#172554]">{fallbackTitle}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className={containerClassName}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setHasError(true)}
        className={className}
      />
    </div>
  );
}
