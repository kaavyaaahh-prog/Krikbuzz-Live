import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Loader2, Lock, Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useMatch } from '../context/MatchContext.tsx';
import { ApiError, apiFetch } from '../lib/api.ts';
import type { PredictionBucket, PredictionEligibility, PredictionItem } from '../types.ts';

const OPTIONS: Array<{ bucket: PredictionBucket; title: string; subtitle: string }> = [
  { bucket: '0-5', title: '0 – 5 Runs', subtitle: 'Tight over, dots or a wicket' },
  { bucket: '6-10', title: '6 – 10 Runs', subtitle: 'Steady rotation with a boundary' },
  { bucket: '11+', title: '11+ Runs', subtitle: 'Big hitting over with extras or sixes' },
];

export function PredictionsPage() {
  const { isAuthenticated } = useAuth();
  const { activeMatchId, match, lastSeq, predictionVersion } = useMatch();
  const [eligibility, setEligibility] = useState<PredictionEligibility | null>(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(true);
  const [eligibilityError, setEligibilityError] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<PredictionItem[]>([]);
  const [stats, setStats] = useState({
    totalPoints: 0,
    totalPredictions: 0,
    scoredPredictions: 0,
    exactPredictions: 0,
    adjacentPredictions: 0,
    accuracy: 0,
  });
  const [selected, setSelected] = useState<PredictionBucket>('6-10');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [countdown, setCountdown] = useState<number>(0);

  const matchId = activeMatchId || match?.id || 'demo';
  const requestSeqRef = useRef(0);

  const applyEligibility = useCallback((next: PredictionEligibility | null | undefined) => {
    if (!next) return;
    setEligibility(next);
    setCountdown(next.secondsUntilLock);
    setEligibilityError(null);
  }, []);

  const fetchEligibilityAndPredictions = useCallback(async (opts?: { showLoading?: boolean }) => {
    const reqId = ++requestSeqRef.current;
    if (opts?.showLoading) {
      setEligibilityLoading(true);
    }

    try {
      if (isAuthenticated) {
        const res = await apiFetch<{
          eligibility?: PredictionEligibility;
          predictionWindow?: PredictionEligibility;
          predictions: PredictionItem[];
          stats: typeof stats;
        }>(`/api/matches/${encodeURIComponent(matchId)}/predictions`);
        if (reqId !== requestSeqRef.current) return;
        applyEligibility(res.eligibility ?? res.predictionWindow);
        setPredictions(res.predictions);
        setStats(res.stats);
      } else {
        const res = await apiFetch<{
          eligibility?: PredictionEligibility;
          predictionWindow?: PredictionEligibility;
        }>(`/api/matches/${encodeURIComponent(matchId)}/predictions/eligibility`);
        if (reqId !== requestSeqRef.current) return;
        applyEligibility(res.eligibility ?? res.predictionWindow);
        setPredictions([]);
        setStats({
          totalPoints: 0,
          totalPredictions: 0,
          scoredPredictions: 0,
          exactPredictions: 0,
          adjacentPredictions: 0,
          accuracy: 0,
        });
      }
    } catch (err) {
      if (reqId !== requestSeqRef.current) return;
      setEligibilityError(
        err instanceof Error ? err.message : 'Unable to fetch current prediction eligibility.'
      );
    } finally {
      if (reqId === requestSeqRef.current) {
        setEligibilityLoading(false);
      }
    }
  }, [isAuthenticated, matchId, applyEligibility]);

  // Reset state immediately when switching matches, then fetch authoritative eligibility
  useEffect(() => {
    setEligibility(null);
    setFeedback(null);
    void fetchEligibilityAndPredictions({ showLoading: true });
  }, [matchId, isAuthenticated, fetchEligibilityAndPredictions]);

  // Refresh eligibility from backend after every ball delivery or scoring/reset event
  useEffect(() => {
    if (lastSeq === 0 && predictionVersion === 0) return;
    void fetchEligibilityAndPredictions();
  }, [lastSeq, predictionVersion, fetchEligibilityAndPredictions]);

  // Smooth countdown between backend snapshots
  useEffect(() => {
    if (!eligibility?.isOpen) {
      setCountdown(0);
      return;
    }
    const timer = window.setInterval(() => {
      setCountdown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [eligibility?.isOpen, eligibility?.targetOver, eligibility?.lastSeq]);

  const targetOver = eligibility?.isOpen ? eligibility.targetOver : null;
  const alreadyPredictedThisOver =
    targetOver !== null && predictions.some((p) => p.overNumber === targetOver);

  const handleSubmit = async () => {
    if (!eligibility || !eligibility.isOpen || targetOver === null || submitting) return;
    const submittedOver = targetOver;
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        prediction: PredictionItem;
        eligibility?: PredictionEligibility;
      }>(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
        method: 'POST',
        body: JSON.stringify({
          overNumber: submittedOver,
          bucket: selected,
        }),
      });
      if (res.eligibility) {
        applyEligibility(res.eligibility);
      }
      setFeedback({
        type: 'ok',
        text: `Locked in "${selected}" for Over ${submittedOver}. Results score automatically when the over finishes.`,
      });
      await fetchEligibilityAndPredictions();
    } catch (err) {
      if (err instanceof ApiError) {
        const latestEligibility = err.data?.eligibility as PredictionEligibility | undefined;
        if (latestEligibility) {
          applyEligibility(latestEligibility);
        }
        setFeedback({
          type: 'err',
          text: err.message,
        });
      } else {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Unable to submit prediction.',
        });
      }
      await fetchEligibilityAndPredictions();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Predictions Arena
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Predict total runs (including extras) for the next over. 10 pts exact · 3 pts adjacent bucket.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono-num" style={{ color: 'var(--accent)' }}>
          <Clock className="h-4 w-4" />
          <span>
            {eligibilityLoading && !eligibility
              ? 'Checking eligible over...'
              : eligibility?.isOpen && targetOver !== null
              ? `Over ${targetOver} locks in ~${countdown}s`
              : 'Waiting for next eligible over'}
          </span>
        </div>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Points', value: stats.totalPoints },
          { label: 'Predictions Made', value: stats.totalPredictions },
          { label: 'Exact Hits (10 pts)', value: stats.exactPredictions },
          { label: 'Accuracy', value: `${stats.accuracy.toFixed(1)}%` },
        ].map((item) => (
          <div key={item.label} className="surface-card rounded-xl p-4">
            <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
              {item.label}
            </div>
            <div className="font-mono-num text-2xl font-bold">{item.value}</div>
          </div>
        ))}
      </div>

      {/* Active Over Predictor */}
      <section className="surface-card rounded-2xl p-6">
        {eligibilityLoading && !eligibility ? (
          <div className="py-8 flex flex-col items-center justify-center gap-2 text-sm" style={{ color: 'var(--text-muted)' }}>
            <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'var(--accent)' }} />
            <span>Syncing eligible prediction over with live match backend...</span>
          </div>
        ) : eligibilityError && !eligibility ? (
          <div className="surface-card-alt rounded-xl p-6 text-center">
            <div className="font-heading font-semibold text-sm" style={{ color: 'var(--danger)' }}>
              Unable to verify eligible prediction over
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              {eligibilityError}
            </p>
            <button
              type="button"
              onClick={() => void fetchEligibilityAndPredictions({ showLoading: true })}
              className="btn-primary mt-4 px-4 py-2 rounded-lg text-xs cursor-pointer"
            >
              Retry Sync
            </button>
          </div>
        ) : !eligibility || !eligibility.isOpen || targetOver === null ? (
          <div className="surface-card-alt rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="font-heading font-semibold text-sm flex items-center gap-2">
                <Clock className="h-4 w-4" style={{ color: 'var(--warning)' }} />
                No eligible over open right now
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                {eligibility?.reason ||
                  'Waiting for the backend to open the next prediction over.'}
              </p>
              {eligibility && (
                <p className="text-[11px] font-mono-num mt-2" style={{ color: 'var(--text-muted)' }}>
                  Innings {eligibility.innings} · Current Over {eligibility.currentOverNumber} · Ball{' '}
                  {eligibility.ballsInCurrentOver}/6 ({eligibility.overs} ov)
                </p>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5" style={{ color: 'var(--accent)' }} />
                <h2 className="font-heading text-lg font-semibold">
                  Predict Over {targetOver} Runs
                </h2>
              </div>
              <span className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                Innings {eligibility.innings} · Current Over {eligibility.currentOverNumber} · Ball{' '}
                {eligibility.ballsInCurrentOver}/6
              </span>
            </div>

            {!isAuthenticated ? (
              <div className="surface-card-alt rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="font-heading font-semibold text-sm flex items-center gap-2">
                    <Lock className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    Sign in to lock your prediction for Over {targetOver}
                  </div>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    Your predictions are persisted to SQLite and scored live onto the leaderboard.
                  </p>
                </div>
                <Link to="/login" className="btn-primary px-5 py-2.5 rounded-lg text-xs whitespace-nowrap">
                  Sign In / Create Account
                </Link>
              </div>
            ) : (
              <>
                <div className="grid sm:grid-cols-3 gap-4 mb-5">
                  {OPTIONS.map((opt) => {
                    const isSelected = selected === opt.bucket;
                    return (
                      <button
                        key={opt.bucket}
                        type="button"
                        disabled={alreadyPredictedThisOver}
                        onClick={() => setSelected(opt.bucket)}
                        className="text-left rounded-xl p-5 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                          border: `1px solid ${isSelected ? 'var(--accent)' : 'var(--border-subtle)'}`,
                        }}
                      >
                        <div className="font-mono-num text-xl font-bold">{opt.title}</div>
                        <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                          {opt.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    disabled={submitting || alreadyPredictedThisOver}
                    onClick={() => void handleSubmit()}
                    className="btn-primary px-6 py-2.5 rounded-lg text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {alreadyPredictedThisOver ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Prediction Locked for Over {targetOver}
                      </>
                    ) : (
                      `Submit "${selected}" for Over ${targetOver}`
                    )}
                  </button>

                  {feedback && (
                    <div
                      className="text-xs px-3 py-2 rounded-lg"
                      style={{
                        backgroundColor:
                          feedback.type === 'ok' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(244, 63, 94, 0.14)',
                        color: feedback.type === 'ok' ? '#6ee7b7' : '#fda4af',
                      }}
                    >
                      {feedback.text}
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </section>

      {/* Prediction History */}
      <section className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="font-heading font-semibold text-base">My Prediction History</h2>
        </div>
        {predictions.length === 0 ? (
          <div className="p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            {isAuthenticated
              ? 'No predictions submitted yet. Pick your bucket for the next eligible over above.'
              : 'Sign in to view and track your prediction history.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th className="text-left px-5 py-3 font-medium">Over</th>
                  <th className="text-left px-3 py-3 font-medium">Your Pick</th>
                  <th className="text-left px-3 py-3 font-medium">Actual Runs</th>
                  <th className="text-left px-3 py-3 font-medium">Actual Bucket</th>
                  <th className="text-right px-5 py-3 font-medium">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {predictions.map((p) => (
                  <tr key={p.id} style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="px-5 py-3 font-mono-num font-semibold">Over {p.overNumber}</td>
                    <td className="px-3 py-3 font-mono-num">{p.predictedBucket}</td>
                    <td className="px-3 py-3 font-mono-num">{p.actualRuns ?? 'Pending'}</td>
                    <td className="px-3 py-3 font-mono-num">{p.actualBucket ?? '—'}</td>
                    <td
                      className="px-5 py-3 text-right font-mono-num font-bold"
                      style={{
                        color:
                          p.status === 'pending'
                            ? 'var(--text-muted)'
                            : p.pointsAwarded === 10
                            ? 'var(--accent)'
                            : p.pointsAwarded === 3
                            ? 'var(--warning)'
                            : 'var(--danger)',
                      }}
                    >
                      {p.status === 'pending' ? 'Awaiting over' : `+${p.pointsAwarded ?? 0} pts`}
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
