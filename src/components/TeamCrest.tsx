import React from 'react';

interface TeamCrestProps {
  code: string;
  size?: 'sm' | 'md' | 'lg';
}

const TEAM_COLORS: Record<string, { bg: string; stripe: string; text: string }> = {
  IND: { bg: '#0b4da2', stripe: '#f97316', text: '#ffffff' },
  AUS: { bg: '#006a4e', stripe: '#facc15', text: '#fef08a' },
  ENG: { bg: '#1e3a8a', stripe: '#dc2626', text: '#ffffff' },
  RSA: { bg: '#065f46', stripe: '#fbbf24', text: '#ffffff' },
  NZ: { bg: '#111827', stripe: '#e5e7eb', text: '#ffffff' },
  PAK: { bg: '#14532d', stripe: '#f8fafc', text: '#ffffff' },
};

export function TeamCrest({ code, size = 'md' }: TeamCrestProps) {
  const palette = TEAM_COLORS[code.toUpperCase()] ?? {
    bg: '#1e293b',
    stripe: '#84cc16',
    text: '#f8fafc',
  };

  const dims =
    size === 'lg'
      ? 'h-12 w-12 text-xs'
      : size === 'sm'
      ? 'h-7 w-7 text-[10px]'
      : 'h-9 w-9 text-[11px]';

  return (
    <div
      className={`${dims} inline-flex shrink-0 items-center justify-center rounded-lg font-heading font-bold tracking-wide select-none relative overflow-hidden`}
      style={{
        backgroundColor: palette.bg,
        color: palette.text,
        border: '1px solid rgba(255,255,255,0.16)',
      }}
      aria-label={`${code} team crest`}
    >
      <span
        className="absolute inset-x-0 bottom-0 h-1"
        style={{ backgroundColor: palette.stripe }}
        aria-hidden="true"
      />
      <span>{code}</span>
    </div>
  );
}
