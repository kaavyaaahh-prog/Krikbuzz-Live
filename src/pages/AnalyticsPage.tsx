import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMatch } from '../context/MatchContext.tsx';

export function AnalyticsPage() {
  const { match } = useMatch();

  if (!match) {
    return (
      <div className="surface-card rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        Loading match analytics...
      </div>
    );
  }

  const overData = match.overSummaries.map((o) => ({
    name: `Ov ${o.overNumber}`,
    runs: o.runs,
    wickets: o.wickets,
    runRate: o.runRate,
    cumulative: o.cumulativeRuns,
  }));

  const boundaryData = [
    { name: 'Fours (4s)', value: match.score.fours, color: 'var(--chart-2)' },
    { name: 'Sixes (6s)', value: match.score.sixes, color: 'var(--chart-1)' },
    { name: 'Dot Balls', value: match.score.dots, color: 'var(--chart-3)' },
    { name: 'Extras', value: match.score.extras, color: '#f59e0b' },
  ].filter((d) => d.value > 0);

  const batterChart = match.battingCard
    .filter((b) => b.balls > 0)
    .sort((a, b) => b.runs - a.runs)
    .slice(0, 6)
    .map((b) => ({
      name: b.name.split(' ').slice(-1)[0],
      runs: b.runs,
      strikeRate: b.strikeRate,
    }));

  const bowlerChart = match.bowlingCard
    .filter((bw) => bw.legalBalls > 0)
    .map((bw) => ({
      name: bw.name.split(' ').slice(-1)[0],
      runs: bw.runs,
      economy: bw.economy,
      wickets: bw.wickets,
    }));

  const comparisonData = [
    {
      team: match.teamBCode,
      runs: match.targetRuns ? match.targetRuns - 1 : 0,
      runRate: match.targetRuns ? Number(((match.targetRuns - 1) / match.maxOvers).toFixed(2)) : 0,
    },
    {
      team: match.teamACode,
      runs: match.score.runs,
      runRate: match.score.runRate,
    },
  ];

  const tooltipStyle = {
    backgroundColor: 'var(--bg-elevated)',
    border: '1px solid var(--border-strong)',
    borderRadius: '10px',
    color: 'var(--text-primary)',
    fontSize: '12px',
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
          Match Analytics
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Interactive charts computed live from stored ball-by-ball records for {match.title}.
        </p>
      </div>

      {/* Top Row: Runs per Over & Run Rate Progression */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="surface-card rounded-2xl p-5">
          <h2 className="font-heading font-semibold text-base mb-4">Runs per Over</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="runs" name="Runs" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="wickets" name="Wickets" fill="#e11d48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="surface-card rounded-2xl p-5">
          <h2 className="font-heading font-semibold text-base mb-4">Run Rate Progression</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={overData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="runRate"
                  name="Current Run Rate"
                  stroke="var(--chart-2)"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Second Row: Boundaries + Batter Performance + Bowling Economy */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="surface-card rounded-2xl p-5">
          <h2 className="font-heading font-semibold text-base mb-4">Ball Outcome Mix</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={boundaryData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={3}
                >
                  {boundaryData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="surface-card rounded-2xl p-5">
          <h2 className="font-heading font-semibold text-base mb-4">Top Batter Runs</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={batterChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="runs" name="Runs" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="surface-card rounded-2xl p-5">
          <h2 className="font-heading font-semibold text-base mb-4">Bowler Economy</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bowlerChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="economy" name="Economy" fill="var(--chart-3)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Bottom Row: Innings Comparison & Wicket Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="surface-card rounded-2xl p-5">
          <h2 className="font-heading font-semibold text-base mb-4">Innings Run-Rate Comparison</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <YAxis dataKey="team" type="category" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="runRate" name="Run Rate" fill="var(--chart-2)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="surface-card rounded-2xl p-5 flex flex-col gap-3">
          <h2 className="font-heading font-semibold text-base">Wicket Timeline & Partnership</h2>
          <div className="surface-card-alt rounded-xl p-4 flex items-center justify-between text-sm">
            <span style={{ color: 'var(--text-secondary)' }}>Active Partnership</span>
            <span className="font-mono-num font-bold" style={{ color: 'var(--accent)' }}>
              {match.score.partnershipRuns} runs ({match.score.partnershipBalls} balls)
            </span>
          </div>
          {match.fallOfWickets.length === 0 ? (
            <p className="text-xs py-4" style={{ color: 'var(--text-muted)' }}>
              No wickets have fallen yet in the current innings.
            </p>
          ) : (
            <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
              {match.fallOfWickets.map((w) => (
                <div
                  key={w.wicketNumber}
                  className="flex items-center justify-between text-xs py-2 border-b last:border-b-0"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <span className="font-mono-num font-bold mr-2" style={{ color: 'var(--danger)' }}>
                      {w.wicketNumber}-{w.score}
                    </span>
                    <span className="font-medium">{w.player}</span>
                    <span className="ml-2" style={{ color: 'var(--text-muted)' }}>{w.dismissal}</span>
                  </div>
                  <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                    {w.over} ov
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
