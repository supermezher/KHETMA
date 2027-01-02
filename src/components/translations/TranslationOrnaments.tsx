import React from 'react';

/** Andalusian stepped corner L-bracket + diamond rosette echoing Bayan's canvas geometry */
export const BayanCornerOrnament: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 32 32"
    fill="none"
    className={`w-6 h-6 sm:w-7 sm:h-7 pointer-events-none select-none ${className}`}
  >
    <path
      d="M2 24V2H24"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M7.5 18V7.5H18"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.7"
    />
    <polygon points="4.75,3.25 6.25,4.75 4.75,6.25 3.25,4.75" fill="currentColor" opacity="0.85" />
  </svg>
);

export const BayanCornerFrame: React.FC<{ className?: string }> = ({
  className = 'text-[#8A6418]/40 dark:text-[#D9B45A]/40',
}) => (
  <>
    <BayanCornerOrnament className={`absolute top-2.5 right-2.5 ${className}`} />
    <BayanCornerOrnament className={`absolute top-2.5 left-2.5 -scale-x-100 ${className}`} />
    <BayanCornerOrnament className={`absolute bottom-2.5 right-2.5 -scale-y-100 ${className}`} />
    <BayanCornerOrnament className={`absolute bottom-2.5 left-2.5 -scale-x-100 -scale-y-100 ${className}`} />
  </>
);

/** 8-pointed Islamic geometric Rub-el-Hizb star badge for Surah/Ayah numerals */
export const BayanRubElHizbBadge: React.FC<{
  label: string;
  active?: boolean;
  sizeClass?: string;
}> = ({ label, active = false, sizeClass = 'w-9 h-9' }) => (
  <span
    className={`relative inline-flex items-center justify-center shrink-0 tabular-nums font-bold text-xs ${sizeClass} ${
      active
        ? 'text-[#1B1A17]'
        : 'text-[#8A6418] dark:text-[#D9B45A]'
    }`}
  >
    <svg
      aria-hidden="true"
      viewBox="0 0 36 36"
      className="absolute inset-0 w-full h-full pointer-events-none"
    >
      <rect
        x="7"
        y="7"
        width="22"
        height="22"
        rx="2"
        fill={active ? '#D9B45A' : 'currentColor'}
        fillOpacity={active ? '0.96' : '0.1'}
        stroke={active ? '#F6EFDD' : 'currentColor'}
        strokeOpacity={active ? '0.65' : '0.42'}
        strokeWidth="1.2"
      />
      <rect
        x="7"
        y="7"
        width="22"
        height="22"
        rx="2"
        transform="rotate(45 18 18)"
        fill={active ? '#D9B45A' : 'currentColor'}
        fillOpacity={active ? '0.96' : '0.1'}
        stroke={active ? '#F6EFDD' : 'currentColor'}
        strokeOpacity={active ? '0.65' : '0.42'}
        strokeWidth="1.2"
      />
    </svg>
    <span className="relative z-10 leading-none">{label}</span>
  </span>
);

/** Fine ornamental Islamic star & brass hairline divider */
export const BayanCalligraphicDivider: React.FC = () => (
  <div aria-hidden="true" className="flex items-center justify-center gap-3 my-1">
    <div className="h-px flex-1 max-w-[110px] bg-gradient-to-l from-[#8A6418]/45 dark:from-[#D9B45A]/45 to-transparent" />
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4 text-[#8A6418] dark:text-[#D9B45A] shrink-0"
      fill="none"
    >
      <rect x="6" y="6" width="12" height="12" stroke="currentColor" strokeWidth="1.3" />
      <rect
        x="6"
        y="6"
        width="12"
        height="12"
        transform="rotate(45 12 12)"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
    <div className="h-px flex-1 max-w-[110px] bg-gradient-to-r from-[#8A6418]/45 dark:from-[#D9B45A]/45 to-transparent" />
  </div>
);
