import React from 'react';

interface DeliveryBadgeProps {
  label: string;
  size?: 'sm' | 'md' | 'lg';
  animate?: boolean;
}

export function DeliveryBadge({ label, size = 'md', animate = false }: DeliveryBadgeProps) {
  const normalized = label.toUpperCase();

  let bg = 'var(--bg-surface-2)';
  let fg = 'var(--text-primary)';
  let border = 'var(--border-subtle)';

  if (normalized === 'W') {
    bg = '#e11d48';
    fg = '#ffffff';
    border = '#fb7185';
  } else if (normalized === '6') {
    bg = 'var(--accent)';
    fg = 'var(--accent-fg)';
    border = 'var(--accent)';
  } else if (normalized === '4') {
    bg = 'var(--accent-secondary)';
    fg = '#04120e';
    border = 'var(--accent-secondary)';
  } else if (normalized === 'WD' || normalized === 'NB') {
    bg = 'rgba(245, 158, 11, 0.16)';
    fg = '#fbbf24';
    border = 'rgba(245, 158, 11, 0.42)';
  } else if (normalized === '0') {
    bg = 'var(--bg-surface-2)';
    fg = 'var(--text-muted)';
    border = 'var(--border-subtle)';
  } else {
    bg = 'var(--bg-elevated)';
    fg = 'var(--text-primary)';
    border = 'var(--border-strong)';
  }

  const sizeClass =
    size === 'lg'
      ? 'h-11 min-w-11 px-2 text-sm'
      : size === 'sm'
      ? 'h-7 min-w-7 px-1.5 text-[11px]'
      : 'h-9 min-w-9 px-2 text-xs';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-md font-mono-num font-bold shrink-0 ${sizeClass} ${animate ? 'animate-ball-pop' : ''}`}
      style={{
        backgroundColor: bg,
        color: fg,
        border: `1px solid ${border}`,
      }}
      title={
        normalized === 'W'
          ? 'Wicket'
          : normalized === 'WD'
          ? 'Wide ball (illegal delivery)'
          : normalized === 'NB'
          ? 'No-ball (illegal delivery)'
          : `${normalized} run${normalized === '1' ? '' : 's'}`
      }
    >
      {normalized}
    </span>
  );
}
