import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Palette } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { ThemeGrid } from '../components/ThemeSwitcherPanel.tsx';

export function SettingsPage() {
  const { isAuthenticated, user, logout } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();

  const [prefs, setPrefs] = useState({
    wickets: true,
    boundaries: true,
    predictions: true,
  });

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Customize your broadcast theme, notification preferences, and account session.
        </p>
      </div>

      {/* Theme Selection */}
      <section className="surface-card rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-1">
          <Palette className="h-5 w-5" style={{ color: 'var(--accent)' }} />
          <h2 className="font-heading font-semibold text-lg">Broadcast Theme</h2>
        </div>
        <p className="text-xs mb-5" style={{ color: 'var(--text-muted)' }}>
          Active theme: <span style={{ color: 'var(--text-primary)' }}>{theme.name}</span> · Saved automatically in localStorage.
        </p>
        <ThemeGrid />
      </section>

      {/* Notification Preferences */}
      <section className="surface-card rounded-2xl p-6 flex flex-col gap-4">
        <h2 className="font-heading font-semibold text-lg">Notification Preferences</h2>
        {[
          { key: 'wickets' as const, label: 'Wicket alerts', desc: 'Highlight dismissals in the alert centre' },
          { key: 'boundaries' as const, label: 'Boundary alerts', desc: 'Notify on fours and sixes' },
          { key: 'predictions' as const, label: 'Prediction results', desc: 'Notify when over predictions are scored' },
        ].map((item) => (
          <label
            key={item.key}
            className="flex items-center justify-between gap-4 py-2 border-b last:border-b-0 cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <div className="text-sm font-medium">{item.label}</div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.desc}</div>
            </div>
            <input
              type="checkbox"
              checked={prefs[item.key]}
              onChange={(e) => setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
          </label>
        ))}
      </section>

      {/* Account Session */}
      {isAuthenticated && user && (
        <section className="surface-card rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-heading font-semibold text-base">Account Session</h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              Signed in as {user.username} ({user.email}) · Role: {user.role}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            style={{
              backgroundColor: 'rgba(244, 63, 94, 0.14)',
              border: '1px solid rgba(244, 63, 94, 0.35)',
              color: '#fda4af',
            }}
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </section>
      )}
    </div>
  );
}
