interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
}

export function BrandLogo({ size = 'md', onClick }: BrandLogoProps) {
  const sizeClasses = {
    sm: 'text-xl',
    md: 'text-2xl',
    lg: 'text-4xl sm:text-[42px]',
  }[size];

  const switchWidth = {
    sm: 'w-5 h-3',
    md: 'w-6 h-3.5',
    lg: 'w-8 h-4.5',
  }[size];

  const thumbSize = {
    sm: 'w-2 h-2',
    md: 'w-2.5 h-2.5',
    lg: 'w-3 h-3',
  }[size];

  const content = (
    <span className={`inline-flex items-center gap-2 font-display font-extrabold tracking-tight whitespace-nowrap shrink-0 select-none ${sizeClasses}`}>
      <span className="text-zinc-900 dark:text-zinc-50">
        B<span className="text-[#65A30D] dark:text-[#B8FF2A]">:</span>ON
      </span>
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-end rounded-full p-0.5 bg-[#B8FF2A] border border-[#84CC16]/50 dark:border-[#B8FF2A]/40 transition-transform duration-200 ${switchWidth}`}
      >
        <span className={`rounded-full bg-[#141518] ${thumbSize}`} />
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16] rounded-lg whitespace-nowrap shrink-0"
        aria-label="B:ON 홈으로 이동"
      >
        {content}
      </button>
    );
  }

  return content;
}
