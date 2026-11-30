import React from 'react';

interface BaayanLogoProps {
  variant?: 'primary' | 'reverse' | 'mono';
  showWordmark?: boolean;
  className?: string;
}

const PALETTES = {
  primary: { bg: '#1B1464', bubble: '#FFD23F', dot: '#1B1464', text: '#1B1464' },
  reverse: { bg: '#FFD23F', bubble: '#1B1464', dot: '#FFD23F', text: '#FFFFFF' },
  mono: { bg: '#0E0B2B', bubble: '#F6F5FF', dot: '#0E0B2B', text: '#0E0B2B' }
} as const;

export const BaayanLogo: React.FC<BaayanLogoProps> = ({
  variant = 'reverse',
  showWordmark = true,
  className = 'h-9 w-auto'
}) => {
  const palette = PALETTES[variant];
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={showWordmark ? '0 0 272 100' : '0 0 100 100'}
      className={className}
      role="img"
      aria-label="BAAYAN বয়ান"
    >
      <rect width="100" height="100" rx="26" fill={palette.bg} />
      <path
        d="M26 28H74a8 8 0 0 1 8 8V58a8 8 0 0 1-8 8H52L36 80V66H26a8 8 0 0 1-8-8V36a8 8 0 0 1 8-8Z"
        fill={palette.bubble}
      />
      <circle cx="50" cy="47" r="8" fill={palette.dot} />
      {showWordmark && (
        <text
          x="120"
          y="73"
          fontFamily="Anek Bangla, Hind Siliguri, sans-serif"
          fontWeight="800"
          fontSize="70"
          fill={palette.text}
        >
          বয়ান
        </text>
      )}
    </svg>
  );
};
