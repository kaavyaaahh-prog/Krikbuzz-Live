import React from 'react';
import { useMatch } from '../context/MatchContext.tsx';
import { TeamCrest } from '../components/TeamCrest.tsx';

export function ScorecardPage() {
  const { match } = useMatch();

  if (!match) {
    return (
      <div className="surface-card rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        Loading full scorecard...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <TeamCrest code={match.teamACode} size="lg" />
          <div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
              {match.battingTeam} Innings Scorecard
            </h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {match.series} · {match.tossNote}
            </p>
          </div>
        </div>
        <div className="font-mono-num text-2xl font-bold" style={{ color: 'var(--accent)' }}>
          {match.score.runs}/{match.score.wickets}{' '}
          <span className="text-sm font-normal" style={{ color: 'var(--text-secondary)' }}>
            ({match.score.overs} ov)
          </span>
        </div>
      </div>

      {/* Batting Table */}
      <section className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="font-heading font-semibold text-base">Batting</h2>
          <span className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
            Extras: {match.score.extras} ({match.score.wides} wd, {match.score.noballs} nb)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-xs border-b"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <th className="text-left px-5 py-3 font-medium">Batter</th>
                <th className="text-left px-3 py-3 font-medium">Dismissal</th>
                <th className="text-right px-3 py-3 font-medium">R</th>
                <th className="text-right px-3 py-3 font-medium">B</th>
                <th className="text-right px-3 py-3 font-medium">4s</th>
                <th className="text-right px-3 py-3 font-medium">6s</th>
                <th className="text-right px-5 py-3 font-medium">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {match.battingCard.map((b) => (
                <tr key={b.name} style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="px-5 py-3 font-medium whitespace-nowrap">
                    {b.name}
                    {b.onStrike && (
                      <span className="ml-1" style={{ color: 'var(--accent)' }}>*</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-xs whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                    {b.isOut ? b.dismissal : b.atCrease ? 'not out' : 'dnb'}
                  </td>
                  <td className="px-3 py-3 text-right font-mono-num font-bold">{b.runs}</td>
                  <td className="px-3 py-3 text-right font-mono-num">{b.balls}</td>
                  <td className="px-3 py-3 text-right font-mono-num">{b.fours}</td>
                  <td className="px-3 py-3 text-right font-mono-num">{b.sixes}</td>
                  <td className="px-5 py-3 text-right font-mono-num">{b.strikeRate.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bowling Table */}
      <section className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="font-heading font-semibold text-base">Bowling</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-xs border-b"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <th className="text-left px-5 py-3 font-medium">Bowler</th>
                <th className="text-right px-3 py-3 font-medium">O</th>
                <th className="text-right px-3 py-3 font-medium">R</th>
                <th className="text-right px-3 py-3 font-medium">W</th>
                <th className="text-right px-3 py-3 font-medium">Dots</th>
                <th className="text-right px-3 py-3 font-medium">WD</th>
                <th className="text-right px-3 py-3 font-medium">NB</th>
                <th className="text-right px-5 py-3 font-medium">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {match.bowlingCard.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                    No bowling figures recorded yet.
                  </td>
                </tr>
              ) : (
                match.bowlingCard.map((bw) => (
                  <tr key={bw.name} style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="px-5 py-3 font-medium whitespace-nowrap">
                      {bw.name}
                      {bw.isCurrent && (
                        <span className="ml-1.5 text-[11px]" style={{ color: 'var(--accent)' }}>
                          (bowling)
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-num">{bw.overs}</td>
                    <td className="px-3 py-3 text-right font-mono-num">{bw.runs}</td>
                    <td className="px-3 py-3 text-right font-mono-num font-bold">{bw.wickets}</td>
                    <td className="px-3 py-3 text-right font-mono-num">{bw.dots}</td>
                    <td className="px-3 py-3 text-right font-mono-num">{bw.wides}</td>
                    <td className="px-3 py-3 text-right font-mono-num">{bw.noballs}</td>
                    <td className="px-5 py-3 text-right font-mono-num">{bw.economy.toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Fall of Wickets */}
      <section className="surface-card rounded-2xl p-5">
        <h2 className="font-heading font-semibold text-base mb-3">Fall of Wickets</h2>
        {match.fallOfWickets.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            No wickets have fallen yet in this innings.
          </p>
        ) : (
          <div className="flex flex-wrap gap-3 text-xs">
            {match.fallOfWickets.map((fow) => (
              <div
                key={fow.wicketNumber}
                className="surface-card-alt rounded-lg px-3 py-2 font-mono-num"
              >
                <span className="font-bold" style={{ color: 'var(--danger)' }}>
                  {fow.wicketNumber}-{fow.score}
                </span>{' '}
                <span style={{ color: 'var(--text-primary)' }}>{fow.player}</span>{' '}
                <span style={{ color: 'var(--text-muted)' }}>({fow.over} ov)</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
