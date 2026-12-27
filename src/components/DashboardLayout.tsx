import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Palette,
  Radio,
  Settings,
  Shield,
  Target,
  Trophy,
  User as UserIcon,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useMatch } from '../context/MatchContext.tsx';
import { ThemeDrawer } from './ThemeSwitcherPanel.tsx';

const NAV_ITEMS = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/matches', label: 'Live Matches', icon: Radio },
  { to: '/app/scorecard', label: 'Scorecard', icon: ClipboardList },
  { to: '/app/ball-by-ball', label: 'Ball-by-Ball', icon: Activity },
  { to: '/app/predictions', label: 'Predictions', icon: Target },
  { to: '/app/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/app/fan-zone', label: 'Fan Zone', icon: MessageSquare },
  { to: '/app/ask-ai', label: 'Ask AI', icon: Bot },
  { to: '/app/analytics', label: 'Match Analytics', icon: BarChart3 },
  { to: '/app/profile', label: 'My Profile', icon: UserIcon },
  { to: '/app/settings', label: 'Settings', icon: Settings },
  { to: '/app/admin', label: 'Admin Panel', icon: Shield },
];

export function DashboardLayout() {
  const { user, isAuthenticated, logout } = useAuth();
  const { match, wsStatus, notifications, connectedFans } = useMatch();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div
      className="min-h-screen flex"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 flex flex-col border-r transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="h-16 px-5 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Link to="/" className="font-display text-base font-extrabold tracking-tight whitespace-nowrap">
            KRIKBUZZ <span style={{ color: 'var(--accent)' }}>LIVE</span>
          </Link>
          <button
            type="button"
            className="lg:hidden h-8 w-8 inline-flex items-center justify-center rounded-md cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-0.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
              style={({ isActive }) => ({
                backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
              })}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div
          className="p-4 border-t flex flex-col gap-3 shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span className="inline-flex items-center gap-1.5">
              {wsStatus === 'connected' ? (
                <Wifi className="h-3.5 w-3.5" style={{ color: 'var(--success)' }} />
              ) : (
                <WifiOff className="h-3.5 w-3.5" style={{ color: 'var(--warning)' }} />
              )}
              {wsStatus === 'connected' ? 'Stream Connected' : 'Reconnecting'}
            </span>
            <span className="font-mono-num">{connectedFans} live</span>
          </div>

          {isAuthenticated && user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-8 w-8 rounded-full inline-flex items-center justify-center text-xs font-bold text-slate-950 shrink-0"
                  style={{ backgroundColor: user.avatarColor }}
                >
                  {user.username.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{user.username}</div>
                  <div className="text-[11px] capitalize" style={{ color: 'var(--text-muted)' }}>
                    {user.role}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="h-8 w-8 inline-flex items-center justify-center rounded-md cursor-pointer transition-colors hover:opacity-80"
                style={{ color: 'var(--text-muted)' }}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="btn-primary py-2 px-3 rounded-lg text-xs text-center whitespace-nowrap"
            >
              Sign In / Join
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header
          className="sticky top-0 z-30 h-16 px-4 lg:px-8 flex items-center justify-between gap-4 border-b shrink-0"
          style={{
            backgroundColor: 'var(--header-bg)',
            borderColor: 'var(--border-subtle)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
              }}
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex items-center gap-3">
              <span className="font-heading font-semibold text-sm truncate">
                {match?.title || 'India vs Australia'}
              </span>
              <span
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono-num whitespace-nowrap shrink-0"
                style={{ color: 'var(--accent)' }}
              >
                {match ? `${match.score.runs}/${match.score.wickets} (${match.score.overs})` : '--/--'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => setThemeOpen(true)}
              className="h-9 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              aria-label="Switch theme"
            >
              <Palette className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span className="hidden sm:inline">Theme</span>
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="h-9 w-9 rounded-lg inline-flex items-center justify-center relative cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {notifications.length > 0 && (
                <span
                  className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                  aria-hidden="true"
                />
              )}
            </button>

            {/* Notifications Popover */}
            {notifOpen && (
              <div
                className="absolute right-0 top-12 w-80 max-w-[90vw] rounded-xl shadow-2xl overflow-hidden z-50"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                }}
              >
                <div
                  className="px-4 py-3 flex items-center justify-between border-b"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <span className="font-heading font-semibold text-xs">Match Alerts</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Close
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {notifications.length === 0 ? (
                    <div className="p-4 text-xs" style={{ color: 'var(--text-muted)' }}>
                      No match notifications yet.
                    </div>
                  ) : (
                    notifications.slice(0, 12).map((n) => (
                      <div key={n.id} className="px-4 py-3 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                        <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {n.title}
                        </div>
                        <div className="mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                          {n.body}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-4 lg:p-8 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ThemeDrawer open={themeOpen} onClose={() => setThemeOpen(false)} />
    </div>
  );
}
