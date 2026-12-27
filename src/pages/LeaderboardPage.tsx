import React, { useEffect, useState } from 'react';
import { Award, Medal, Trophy } from 'lucide-react';
import { useMatch } from '../context/MatchContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { LeaderboardEntry } from '../types.ts';

export function LeaderboardPage() {
  const { match, leaderboardVersion } = useMatch();
  const { user } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [myEntry, setMyEntry] = useState<LeaderboardEntry | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!match) return;
    let cancelled = false;
    async function load() {
      try {
        const res = await apiFetch<{
          leaderboard: LeaderboardEntry[];
          myEntry: LeaderboardEntry | null;
        }>(`/api/matches/${encodeURIComponent(match!.id)}/leaderboard`);
        if (cancelled) return;
        setEntries(res.leaderboard);
        setMyEntry(res.myEntry);
      } catch {
        // Keep previous state
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [match?.id, leaderboardVersion, user?.id]);

  const topThree = entries.slice(0, 3);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
          Live Leaderboard
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Real-time fan standings updated after every completed over.
        </p>
      </div>

      {/* Personal Rank Summary */}
      {myEntry && (
        <div
          className="rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
          style={{
            backgroundColor: 'var(--accent-soft)',
            border: '1px solid var(--accent)',
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="h-10 w-10 rounded-full inline-flex items-center justify-center font-bold text-slate-950"
              style={{ backgroundColor: myEntry.avatarColor }}
            >
              {myEntry.username.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <div className="font-heading font-semibold text-sm">Your Standing · {myEntry.username}</div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {myEntry.exactPredictions} exact hits · {myEntry.adjacentPredictions} adjacent
              </div>
            </div>
          </div>
          <div className="flex items-center gap-6 font-mono-num">
            <div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Rank</div>
              <div className="text-xl font-bold">#{myEntry.rank}</div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Points</div>
              <div className="text-xl font-bold" style={{ color: 'var(--accent)' }}>{myEntry.totalPoints}</div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Accuracy</div>
              <div className="text-xl font-bold">{myEntry.accuracy.toFixed(1)}%</div>
            </div>
          </div>
        </div>
      )}

      {/* Top 3 Podium */}
      {topThree.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          {[topThree[1], topThree[0], topThree[2]].filter(Boolean).map((entry) => {
            const isFirst = entry.rank === 1;
            return (
              <div
                key={entry.userId}
                className="surface-card rounded-2xl p-6 text-center flex flex-col items-center gap-3"
                style={{
                  borderColor: isFirst ? 'var(--accent)' : 'var(--border-subtle)',
                  paddingTop: isFirst ? '2.25rem' : '1.5rem',
                  paddingBottom: isFirst ? '2.25rem' : '1.5rem',
                }}
              >
                {entry.rank === 1 ? (
                  <Trophy className="h-6 w-6" style={{ color: 'var(--accent)' }} />
                ) : entry.rank === 2 ? (
                  <Medal className="h-6 w-6" style={{ color: 'var(--text-secondary)' }} />
                ) : (
                  <Award className="h-6 w-6" style={{ color: 'var(--warning)' }} />
                )}
                <span
                  className="h-12 w-12 rounded-full inline-flex items-center justify-center font-bold text-sm text-slate-950"
                  style={{ backgroundColor: entry.avatarColor }}
                >
                  {entry.username.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <div className="font-heading font-bold text-base">
                    #{entry.rank} {entry.username}
                  </div>
                  <div className="font-mono-num text-2xl font-bold mt-1" style={{ color: isFirst ? 'var(--accent)' : 'var(--text-primary)' }}>
                    {entry.totalPoints} pts
                  </div>
                  <div className="text-xs font-mono-num mt-1" style={{ color: 'var(--text-muted)' }}>
                    {entry.exactPredictions} exact · {entry.accuracy.toFixed(1)}% accuracy
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Table */}
      <section className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="font-heading font-semibold text-base">All Ranked Fans</h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            Loading leaderboard...
          </div>
        ) : entries.length === 0 ? (
          <div className="p-10 text-center">
            <Trophy className="h-8 w-8 mx-auto mb-3 opacity-40" style={{ color: 'var(--accent)' }} />
            <div className="font-heading font-semibold text-base">No ranked predictions yet</div>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              Be the first fan to predict the next over and claim #1 on the live podium.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th className="text-left px-5 py-3 font-medium">Rank</th>
                  <th className="text-left px-3 py-3 font-medium">Fan</th>
                  <th className="text-right px-3 py-3 font-medium">Points</th>
                  <th className="text-right px-3 py-3 font-medium">Exact</th>
                  <th className="text-right px-3 py-3 font-medium">Scored</th>
                  <th className="text-right px-5 py-3 font-medium">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {entries.map((e) => (
                  <tr
                    key={e.userId}
                    style={{
                      backgroundColor: user?.id === e.userId ? 'var(--accent-soft)' : 'transparent',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <td className="px-5 py-3 font-mono-num font-bold">#{e.rank}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-7 w-7 rounded-full inline-flex items-center justify-center text-[11px] font-bold text-slate-950 shrink-0"
                          style={{ backgroundColor: e.avatarColor }}
                        >
                          {e.username.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="font-medium">{e.username}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono-num font-bold" style={{ color: 'var(--accent)' }}>
                      {e.totalPoints}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-num">{e.exactPredictions}</td>
                    <td className="px-3 py-3 text-right font-mono-num">{e.totalPredictions}</td>
                    <td className="px-5 py-3 text-right font-mono-num">{e.accuracy.toFixed(1)}%</td>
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
