import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Play, RotateCcw, Shield, Square, StepForward } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useMatch } from '../context/MatchContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { BallEvent } from '../types.ts';

interface AdminOverview {
  simulatorRunning: boolean;
  aiConfigured: boolean;
  connectedFans: number;
  uptimeSeconds: number;
  memoryMb: number;
  users: Array<{
    id: number;
    username: string;
    email: string;
    role: string;
    createdAt: string;
  }>;
  recentBalls: BallEvent[];
  moderationLogs: Array<{
    id: number;
    username: string;
    message: string;
    reason: string;
    provider: string;
    action: string;
    created_at: string;
  }>;
}

export function AdminPage() {
  const { isAuthenticated, isAdmin, claimAdmin } = useAuth();
  const { meta, refreshMatch } = useMatch();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadOverview = async () => {
    if (!isAdmin) return;
    try {
      const res = await apiFetch<AdminOverview>('/api/admin/overview');
      setOverview(res);
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load admin overview.',
      });
    }
  };

  useEffect(() => {
    void loadOverview();
  }, [isAdmin]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await claimAdmin(passcode);
      setMessage({ type: 'ok', text: 'Admin privileges activated for your session.' });
      setPasscode('');
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to claim admin role.',
      });
    } finally {
      setBusy(false);
    }
  };

  const controlSimulator = async (action: 'start' | 'stop' | 'step' | 'reset') => {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch('/api/matches/demo/simulate', {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      setMessage({ type: 'ok', text: `Simulator action "${action}" completed.` });
      await Promise.all([loadOverview(), refreshMatch()]);
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Action failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="surface-card rounded-2xl p-10 text-center max-w-lg mx-auto flex flex-col items-center gap-4">
        <Shield className="h-10 w-10" style={{ color: 'var(--accent)' }} />
        <h1 className="font-heading text-2xl font-bold">Admin Control Room</h1>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Admin endpoints are protected by server-side JWT role verification. Sign in first.
        </p>
        <Link to="/login" className="btn-primary px-6 py-2.5 rounded-lg text-sm">
          Sign In
        </Link>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="surface-card rounded-2xl p-8 max-w-lg mx-auto flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <Shield className="h-6 w-6" style={{ color: 'var(--accent)' }} />
          <div>
            <h1 className="font-heading text-xl font-bold">Admin Access Required</h1>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Protected by server-side role verification.
            </p>
          </div>
        </div>

        {meta?.adminClaimAvailable ? (
          <form onSubmit={handleClaim} className="flex flex-col gap-3">
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              No admin account exists on this instance yet. Claim the first admin seat below to
              unlock match simulator controls and moderation logs. This claim locks automatically
              once activated.
            </p>
            <button
              type="submit"
              disabled={busy}
              className="btn-primary py-2.5 px-4 rounded-lg text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Claim First Admin Account
            </button>
          </form>
        ) : (
          <form onSubmit={handleClaim} className="flex flex-col gap-3">
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Enter the configured server admin passcode to elevate your account for simulator
              management.
            </p>
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Server admin passcode"
              className="rounded-lg px-4 py-2.5 text-sm"
              style={{
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="submit"
              disabled={busy || !passcode}
              className="btn-primary py-2.5 px-4 rounded-lg text-sm cursor-pointer disabled:opacity-50"
            >
              Verify Admin Access
            </button>
          </form>
        )}

        {message && (
          <div
            className="text-xs px-3 py-2 rounded-lg"
            style={{
              backgroundColor:
                message.type === 'ok' ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)',
              color: message.type === 'ok' ? '#6ee7b7' : '#fda4af',
            }}
          >
            {message.text}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Admin Panel
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Control the live demo match simulator, inspect moderation logs, and monitor server state.
          </p>
        </div>

        <span
          className="text-xs font-medium"
          style={{ color: overview?.simulatorRunning ? 'var(--accent)' : 'var(--warning)' }}
        >
          Simulator: {overview?.simulatorRunning ? 'Running (2.8s / ball)' : 'Paused'}
        </span>
      </div>

      {/* Simulator Controls */}
      <section className="surface-card rounded-2xl p-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => void controlSimulator('start')}
          className="btn-primary px-4 py-2 rounded-lg text-xs inline-flex items-center gap-2 cursor-pointer"
        >
          <Play className="h-3.5 w-3.5" /> Start Simulator
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void controlSimulator('stop')}
          className="px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <Square className="h-3.5 w-3.5" /> Stop Simulator
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void controlSimulator('step')}
          className="px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <StepForward className="h-3.5 w-3.5" /> Bowl 1 Ball
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void controlSimulator('reset')}
          className="px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
          style={{
            backgroundColor: 'rgba(244, 63, 94, 0.14)',
            border: '1px solid rgba(244, 63, 94, 0.35)',
            color: '#fda4af',
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset Match
        </button>

        {message && (
          <span className="text-xs ml-auto" style={{ color: message.type === 'ok' ? 'var(--accent)' : '#fda4af' }}>
            {message.text}
          </span>
        )}
      </section>

      {/* System Health Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Connected Fans', value: overview?.connectedFans ?? 0 },
          { label: 'Registered Users', value: overview?.users.length ?? 0 },
          { label: 'AI Provider', value: overview?.aiConfigured ? 'Gemini' : 'Fallback' },
          { label: 'Server Memory', value: `${overview?.memoryMb ?? 0} MB` },
        ].map((kpi) => (
          <div key={kpi.label} className="surface-card rounded-xl p-4">
            <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{kpi.label}</div>
            <div className="font-mono-num text-2xl font-bold">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Users & Moderation Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <h2 className="font-heading font-semibold text-base">Registered Users</h2>
          </div>
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-xs">
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {(overview?.users ?? []).map((u) => (
                  <tr key={u.id} style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="px-5 py-3 font-medium">{u.username}</td>
                    <td className="px-3 py-3" style={{ color: 'var(--text-muted)' }}>{u.email}</td>
                    <td className="px-5 py-3 text-right capitalize font-mono-num" style={{ color: u.role === 'admin' ? 'var(--accent)' : 'var(--text-secondary)' }}>
                      {u.role}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <h2 className="font-heading font-semibold text-base">Chat Moderation Log</h2>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {(overview?.moderationLogs ?? []).length === 0 ? (
              <div className="p-6 text-xs text-center" style={{ color: 'var(--text-muted)' }}>
                No moderation events recorded yet.
              </div>
            ) : (
              (overview?.moderationLogs ?? []).map((log) => (
                <div key={log.id} className="px-5 py-3 text-xs flex flex-col gap-1" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{log.username}</span>
                    <span
                      className="font-medium uppercase"
                      style={{ color: log.action === 'rejected' ? 'var(--danger)' : 'var(--success)' }}
                    >
                      {log.action} ({log.provider})
                    </span>
                  </div>
                  <div style={{ color: 'var(--text-secondary)' }}>{log.message}</div>
                  {log.action === 'rejected' && (
                    <div style={{ color: 'var(--text-muted)' }}>Reason: {log.reason}</div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
