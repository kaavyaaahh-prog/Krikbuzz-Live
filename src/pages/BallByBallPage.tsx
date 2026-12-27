import React, { useMemo, useState } from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useMatch } from '../context/MatchContext.tsx';
import { DeliveryBadge } from '../components/DeliveryBadge.tsx';

type FeedFilter = 'all' | 'boundaries' | 'wickets' | 'extras';

export function BallByBallPage() {
  const { match, balls, wsStatus, lastSeq, reconnectNow, scorePulseKey } = useMatch();
  const [filter, setFilter] = useState<FeedFilter>('all');

  const orderedBalls = useMemo(() => {
    const filtered = balls.filter((b) => {
      if (filter === 'boundaries') return b.runsOffBat === 4 || b.runsOffBat === 6;
      if (filter === 'wickets') return b.isWicket;
      if (filter === 'extras') return !b.isLegal;
      return true;
    });
    return [...filtered].reverse();
  }, [balls, filter]);

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Live Scoreboard Bar */}
      <div className="surface-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
            <span
              className="inline-flex items-center gap-1.5"
              style={{ color: wsStatus === 'connected' ? 'var(--success)' : 'var(--warning)' }}
            >
              {wsStatus === 'connected' ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {wsStatus === 'connected'
                ? 'WebSocket Live'
                : wsStatus === 'connecting'
                ? 'Connecting · HTTP Sync'
                : wsStatus === 'offline'
                ? 'HTTP Sync Fallback'
                : 'Reconnecting · HTTP Sync'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">Last Seq #{lastSeq}</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Ball-by-Ball Match Centre
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {match?.title || 'India vs Australia'} · Legal balls advance overs; wides and no-balls add extras only.
          </p>
        </div>

        <div className="flex items-center gap-5 shrink-0">
          <div key={scorePulseKey} className="text-right animate-score-flash">
            <div className="font-mono-num text-3xl sm:text-4xl font-bold" style={{ color: 'var(--accent)' }}>
              {match ? `${match.score.runs}/${match.score.wickets}` : '--/--'}
            </div>
            <div className="font-mono-num text-xs" style={{ color: 'var(--text-muted)' }}>
              {match ? `${match.score.overs} ov · CRR ${match.score.runRate.toFixed(2)}` : '—'}
            </div>
          </div>

          <button
            type="button"
            onClick={reconnectNow}
            className="px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            title="Test WebSocket reconnect and replay"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Replay
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          {(
            [
              { id: 'all', label: `All (${balls.length})` },
              { id: 'boundaries', label: 'Boundaries' },
              { id: 'wickets', label: 'Wickets' },
              { id: 'extras', label: 'Extras (WD/NB)' },
            ] as Array<{ id: FeedFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
              style={{
                backgroundColor: filter === tab.id ? 'var(--accent)' : 'transparent',
                color: filter === tab.id ? 'var(--accent-fg)' : 'var(--text-secondary)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Showing newest deliveries first · Commentary updates asynchronously
        </span>
      </div>

      {/* Delivery Feed */}
      <div className="surface-card rounded-2xl divide-y overflow-hidden" style={{ borderColor: 'var(--border-subtle)' }}>
        {orderedBalls.length === 0 ? (
          <div className="p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            No deliveries match this filter yet.
          </div>
        ) : (
          orderedBalls.map((ball, idx) => {
            const isLatest = ball.seq === lastSeq && idx === 0 && filter === 'all';
            return (
              <div
                key={ball.seq}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-start gap-4 transition-colors"
                style={{
                  backgroundColor: isLatest ? 'var(--accent-soft)' : 'transparent',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-3 shrink-0 sm:w-44">
                  <DeliveryBadge label={ball.eventLabel} size="md" animate={isLatest} />
                  <div className="font-mono-num">
                    <div className="text-sm font-bold">{ball.displayOver}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Seq #{ball.seq} · {ball.isLegal ? 'Legal' : ball.extraType.toUpperCase()}
                    </div>
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {ball.bowler} to {ball.batsman}
                    </span>
                    <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
                    <span className="font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                      +{ball.totalRuns} run{ball.totalRuns === 1 ? '' : 's'}
                      {ball.extras > 0 ? ` (${ball.extras} extra)` : ''}
                    </span>
                    {ball.isWicket && (
                      <span className="font-semibold" style={{ color: 'var(--danger)' }}>
                        WICKET ({ball.wicketType || 'out'})
                      </span>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {ball.commentary}
                  </p>
                </div>

                <div className="text-[11px] shrink-0 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                  {ball.commentarySource === 'gemini' ? 'Gemini AI' : 'Fallback'}
                  {ball.replayed ? ' · Replayed' : ''}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
