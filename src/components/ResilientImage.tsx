import React, { useState } from 'react';
import { BaayanLogo } from './BaayanLogo';

interface ResilientImageProps {
  src?: string;
  alt: string;
  accent?: string;
  className?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  accent = '#FFD23F',
  className = 'w-full h-full object-cover'
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center p-6 text-white relative overflow-hidden"
        style={{
          background: `radial-gradient(circle at 80% 20%, ${accent}33, #1B1464 65%)`
        }}
      >
        <BaayanLogo variant="reverse" showWordmark={false} className="w-12 h-12 mb-2 opacity-90" />
        <span className="text-xs text-[#CFCBFF] text-center line-clamp-2 max-w-[22ch]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
