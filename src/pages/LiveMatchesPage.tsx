import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Radio } from 'lucide-react';
import { useMatch } from '../context/MatchContext.tsx';
import { TeamCrest } from '../components/TeamCrest.tsx';

export function LiveMatchesPage() {
  const { matches, activeMatchId, setActiveMatchId } = useMatch();
  const navigate = useNavigate();

  const openMatch = (id: string) => {
    setActiveMatchId(id);
    navigate('/app/ball-by-ball');
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">Live Matches</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Featured international fixtures backed by the KRIKBUZZ LIVE match database.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {matches.map((m) => {
          const isSelected = m.id === activeMatchId;
          return (
            <div
              key={m.id}
              className="surface-card rounded-2xl p-6 flex flex-col justify-between gap-5"
              style={{
                borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: m.status === 'live' ? 'var(--accent)' : 'var(--text-muted)' }}>
                  <Radio className="h-3.5 w-3.5" />
                  {m.status === 'live' ? 'LIVE NOW' : m.status.toUpperCase()}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>{m.format} · {m.venue}</span>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <TeamCrest code={m.teamACode} />
                    <span className="font-heading font-semibold text-base">{m.teamA}</span>
                  </div>
                  <span className="font-mono-num text-xl font-bold">
                    {m.score.runs}/{m.score.wickets}
                    <span className="text-xs font-normal ml-1.5" style={{ color: 'var(--text-muted)' }}>
                      ({m.score.overs})
                    </span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <TeamCrest code={m.teamBCode} />
                    <span className="font-heading font-semibold text-base">{m.teamB}</span>
                  </div>
                  <span className="font-mono-num text-sm" style={{ color: 'var(--text-muted)' }}>
                    {m.targetRuns ? `${m.targetRuns - 1}/6 (${m.maxOvers}.0)` : 'Yet to bat'}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                  {m.score.statusText}
                </span>
                <button
                  type="button"
                  onClick={() => openMatch(m.id)}
                  className="btn-primary px-4 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Open Centre <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
