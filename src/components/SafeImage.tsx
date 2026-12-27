import React, { useState } from 'react';
import { Trophy } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 ${className}`}
        style={{
          background:
            'radial-gradient(circle at 25% 25%, var(--accent-soft), var(--bg-surface-2) 65%)',
        }}
        role="img"
        aria-label={alt}
      >
        <Trophy className="h-8 w-8 opacity-50" style={{ color: 'var(--accent)' }} />
        {fallbackLabel && (
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            {fallbackLabel}
          </span>
        )}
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
}
