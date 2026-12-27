import React from 'react';
import { Check, Palette, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.tsx';

export function ThemeGrid() {
  const { themeId, themes, setTheme } = useTheme();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
      {themes.map((item) => {
        const active = item.id === themeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setTheme(item.id)}
            className="group text-left rounded-xl p-3 transition-all cursor-pointer flex flex-col gap-3"
            style={{
              backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
              border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
              boxShadow: active ? '0 0 0 1px var(--accent-glow)' : 'none',
            }}
            aria-pressed={active}
          >
            {/* Gradient Preview Banner */}
            <div
              className="h-14 w-full rounded-lg relative overflow-hidden flex items-end justify-between p-2"
              style={{
                background: item.gradient,
                border: '1px solid rgba(255,255,255,0.14)',
              }}
            >
              <div className="flex items-center gap-1">
                {item.swatches.map((color, idx) => (
                  <span
                    key={idx}
                    className="h-3.5 w-3.5 rounded-full shadow-sm"
                    style={{
                      backgroundColor: color,
                      border: '1px solid rgba(255,255,255,0.35)',
                    }}
                  />
                ))}
              </div>
              <span
                className="text-[10px] font-medium px-1.5 py-0.5 rounded uppercase tracking-wide"
                style={{
                  backgroundColor: 'rgba(0,0,0,0.45)',
                  color: '#ffffff',
                }}
              >
                {item.mode}
              </span>
            </div>

            <div className="flex items-start justify-between gap-2 px-0.5">
              <div className="min-w-0">
                <div
                  className="text-sm font-heading font-semibold truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {item.name}
                </div>
                <div
                  className="text-xs mt-0.5 leading-snug"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {item.subtitle}
                </div>
              </div>
              {active && (
                <span
                  className="h-5 w-5 rounded-full inline-flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  <Check className="h-3 w-3" />
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}

interface ThemeDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function ThemeDrawer({ open, onClose }: ThemeDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.72)', backdropFilter: 'blur(8px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Theme selection"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-2xl p-6 max-h-[90vh] overflow-y-auto shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          border: '1px solid var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-2.5">
            <Palette className="h-5 w-5" style={{ color: 'var(--accent)' }} />
            <div>
              <h2
                className="text-lg font-heading font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                Choose Your Stadium Theme
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                12 distinct broadcast themes · Instant switching · Saved automatically
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            aria-label="Close theme selector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ThemeGrid />
      </div>
    </div>
  );
}
