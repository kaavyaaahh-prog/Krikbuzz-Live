import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { PredictionItem } from '../types.ts';

interface ProfileData {
  stats: {
    totalPoints: number;
    totalPredictions: number;
    scoredPredictions: number;
    exactPredictions: number;
    accuracy: number;
    chatMessages: number;
    matchesParticipated: number;
  };
  predictionHistory: PredictionItem[];
}

export function ProfilePage() {
  const { user, isAuthenticated } = useAuth();
  const [data, setData] = useState<ProfileData | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    void apiFetch<ProfileData>('/api/profile')
      .then(setData)
      .catch(() => {});
  }, [isAuthenticated]);

  if (!isAuthenticated || !user) {
    return (
      <div className="surface-card rounded-2xl p-10 text-center max-w-lg mx-auto flex flex-col items-center gap-4">
        <h1 className="font-heading text-2xl font-bold">My Profile</h1>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Sign in to inspect your prediction accuracy, earned points, and match participation.
        </p>
        <Link to="/login" className="btn-primary px-6 py-2.5 rounded-lg text-sm">
          Sign In / Create Account
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="surface-card rounded-2xl p-6 flex flex-wrap items-center gap-5">
        <span
          className="h-16 w-16 rounded-full inline-flex items-center justify-center text-xl font-bold text-slate-950 shrink-0"
          style={{ backgroundColor: user.avatarColor }}
        >
          {user.username.slice(0, 2).toUpperCase()}
        </span>
        <div>
          <h1 className="font-heading text-2xl font-bold">{user.username}</h1>
          <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {user.email} · <span className="capitalize">{user.role}</span>
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Joined {new Date(user.createdAt + (user.createdAt.endsWith('Z') ? '' : 'Z')).toLocaleDateString()}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Points', value: data?.stats.totalPoints ?? 0 },
          { label: 'Accuracy', value: `${(data?.stats.accuracy ?? 0).toFixed(1)}%` },
          { label: 'Predictions Made', value: data?.stats.totalPredictions ?? 0 },
          { label: 'Chat Messages', value: data?.stats.chatMessages ?? 0 },
        ].map((s) => (
          <div key={s.label} className="surface-card rounded-xl p-4">
            <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{s.label}</div>
            <div className="font-mono-num text-2xl font-bold">{s.value}</div>
          </div>
        ))}
      </div>

      <section className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="font-heading font-semibold text-base">Prediction History</h2>
        </div>
        {!data || data.predictionHistory.length === 0 ? (
          <div className="p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            No predictions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th className="text-left px-5 py-3 font-medium">Match</th>
                  <th className="text-left px-3 py-3 font-medium">Over</th>
                  <th className="text-left px-3 py-3 font-medium">Pick</th>
                  <th className="text-left px-3 py-3 font-medium">Result</th>
                  <th className="text-right px-5 py-3 font-medium">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {data.predictionHistory.map((p) => (
                  <tr key={p.id} style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="px-5 py-3 font-mono-num text-xs">{p.matchId}</td>
                    <td className="px-3 py-3 font-mono-num">Over {p.overNumber}</td>
                    <td className="px-3 py-3 font-mono-num">{p.predictedBucket}</td>
                    <td className="px-3 py-3 font-mono-num">
                      {p.status === 'scored' ? `${p.actualRuns} (${p.actualBucket})` : 'Pending'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono-num font-bold" style={{ color: 'var(--accent)' }}>
                      {p.status === 'scored' ? `+${p.pointsAwarded ?? 0}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
