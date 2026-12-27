import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Bot, MessageSquare, Target, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useMatch } from '../context/MatchContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { TeamCrest } from '../components/TeamCrest.tsx';
import { DeliveryBadge } from '../components/DeliveryBadge.tsx';

export function OverviewPage() {
  const { user, isAuthenticated } = useAuth();
  const { match, latestBall, scorePulseKey, predictionVersion, wsStatus } = useMatch();
  const [myPoints, setMyPoints] = useState<number>(0);

  useEffect(() => {
    if (!isAuthenticated || !match) {
      setMyPoints(0);
      return;
    }
    void apiFetch<{ stats: { totalPoints: number } }>(
      `/api/matches/${encodeURIComponent(match.id)}/predictions`
    )
      .then((res) => setMyPoints(res.stats.totalPoints))
      .catch(() => {});
  }, [isAuthenticated, match?.id, predictionVersion]);

  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  if (!match) {
    return (
      <div className="surface-card rounded-2xl p-8 text-center">
        <div className="font-heading font-semibold">Loading live match telemetry...</div>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          Connecting to KRIKBUZZ LIVE backend.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
            {today}
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
            {isAuthenticated && user ? `Welcome back, ${user.username}` : 'Live Match Overview'}
          </h1>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
            <span
              className={`h-2 w-2 rounded-full ${wsStatus === 'connected' ? 'animate-pulse' : ''}`}
              style={{ backgroundColor: wsStatus === 'connected' ? 'var(--accent)' : 'var(--warning)' }}
              aria-hidden="true"
            />
            {match.status === 'live' ? 'LIVE MATCH' : match.status.toUpperCase()}
          </span>
          <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
          <span style={{ color: 'var(--text-muted)' }}>{match.venue}</span>
        </div>
      </div>

      {/* Main Broadcast Match Card */}
      <section className="surface-card rounded-2xl p-6 lg:p-8 flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {match.series}
          </div>
          <div className="font-mono-num text-xs" style={{ color: 'var(--text-secondary)' }}>
            Target: {match.targetRuns ?? '—'} · Seq #{match.score.lastSeq}
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 flex items-center gap-5">
            <div className="flex items-center gap-3">
              <TeamCrest code={match.teamACode} size="lg" />
              <div>
                <div className="font-heading text-lg font-bold">{match.battingTeam}</div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Batting</div>
              </div>
            </div>
            <span className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>vs</span>
            <div className="flex items-center gap-3">
              <TeamCrest code={match.teamBCode} size="lg" />
              <div>
                <div className="font-heading text-lg font-bold">{match.bowlingTeam}</div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Bowling</div>
              </div>
            </div>
          </div>

          <div
            key={scorePulseKey}
            className="lg:col-span-6 flex flex-wrap lg:justify-end items-baseline gap-x-6 gap-y-2 animate-score-flash"
          >
            <div className="font-mono-num text-4xl sm:text-5xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              {match.score.runs}/{match.score.wickets}
            </div>
            <div className="flex flex-col">
              <span className="font-mono-num text-sm font-semibold" style={{ color: 'var(--accent)' }}>
                {match.score.overs} overs
              </span>
              <span className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
                CRR {match.score.runRate.toFixed(2)}
                {match.score.requiredRunRate !== null ? ` · RRR ${match.score.requiredRunRate.toFixed(2)}` : ''}
              </span>
            </div>
          </div>
        </div>

        <div className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
          {match.score.statusText}
        </div>

        {/* Crease & Current Over */}
        <div
          className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-5 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <div className="text-xs mb-2.5" style={{ color: 'var(--text-muted)' }}>
              Current Batters
            </div>
            <div className="flex flex-col gap-2">
              {match.currentBatters.slice(0, 2).map((b) => (
                <div key={b.name} className="flex items-center justify-between text-sm">
                  <span className="truncate font-medium">
                    {b.name} {b.onStrike ? '*' : ''}
                  </span>
                  <span className="font-mono-num shrink-0">
                    {b.runs} <span className="text-xs" style={{ color: 'var(--text-muted)' }}>({b.balls})</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs mb-2.5" style={{ color: 'var(--text-muted)' }}>
              Current Bowler & Partnership
            </div>
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="font-medium truncate">{match.currentBowler?.name || '—'}</span>
              <span className="font-mono-num shrink-0">
                {match.currentBowler
                  ? `${match.currentBowler.wickets}/${match.currentBowler.runs} (${match.currentBowler.overs})`
                  : '0/0 (0.0)'}
              </span>
            </div>
            <div className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
              Partnership: {match.score.partnershipRuns} runs ({match.score.partnershipBalls} balls)
            </div>
          </div>

          <div>
            <div className="text-xs mb-2.5" style={{ color: 'var(--text-muted)' }}>
              Recent Deliveries
            </div>
            <div className="flex flex-wrap gap-1.5">
              {match.score.recentBalls.slice(-8).map((ev, idx) => (
                <DeliveryBadge key={idx} label={ev} size="sm" />
              ))}
            </div>
          </div>
        </div>

        {latestBall && (
          <div
            className="rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            style={{
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div className="flex items-start gap-3">
              <DeliveryBadge label={latestBall.eventLabel} size="sm" />
              <div>
                <span className="font-mono-num font-semibold mr-2">{latestBall.displayOver}</span>
                <span style={{ color: 'var(--text-primary)' }}>{latestBall.commentary}</span>
              </div>
            </div>
            <span className="whitespace-nowrap shrink-0" style={{ color: 'var(--text-muted)' }}>
              {latestBall.commentarySource === 'gemini' ? 'Gemini AI' : 'Fallback'}
            </span>
          </div>
        )}
      </section>

      {/* 6 KPI Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { label: 'Total Runs', value: String(match.score.runs) },
          { label: 'Wickets', value: `${match.score.wickets}/10` },
          { label: 'Current Run Rate', value: match.score.runRate.toFixed(2) },
          { label: 'Total Overs', value: `${match.score.overs}/${match.maxOvers}` },
          { label: 'Fan Predictions', value: String(match.counts.totalPredictions) },
          { label: 'My Prediction Pts', value: isAuthenticated ? String(myPoints) : 'Sign in' },
        ].map((kpi) => (
          <div key={kpi.label} className="surface-card rounded-xl p-4">
            <div className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
              {kpi.label}
            </div>
            <div className="font-mono-num text-2xl font-bold truncate">{kpi.value}</div>
          </div>
        ))}
      </section>

      {/* Quick Action Modules */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            to: '/app/ball-by-ball',
            title: 'Ball-by-Ball Centre',
            desc: 'Real-time feed with sequence replay & commentary.',
            icon: Activity,
          },
          {
            to: '/app/predictions',
            title:
              match.predictionWindow.isOpen && match.predictionWindow.targetOver !== null
                ? `Predict Over ${match.predictionWindow.targetOver}`
                : 'Predictions Arena',
            desc: '10 pts exact · 3 pts adjacent bucket.',
            icon: Target,
          },
          {
            to: '/app/fan-zone',
            title: 'Fan Zone Chat',
            desc: 'Rate-limited, moderated live stadium banter.',
            icon: MessageSquare,
          },
          {
            to: '/app/ask-ai',
            title: 'Ask the Match AI',
            desc: 'Grounded answers straight from match records.',
            icon: Bot,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.to}
              to={card.to}
              className="surface-card rounded-xl p-5 flex flex-col justify-between gap-3 hover:border-[var(--accent)] transition-colors"
            >
              <div>
                <Icon className="h-5 w-5 mb-2.5" style={{ color: 'var(--accent)' }} />
                <h3 className="font-heading font-semibold text-base">{card.title}</h3>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {card.desc}
                </p>
              </div>
              <span
                className="text-xs font-medium inline-flex items-center gap-1"
                style={{ color: 'var(--accent)' }}
              >
                Open <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
