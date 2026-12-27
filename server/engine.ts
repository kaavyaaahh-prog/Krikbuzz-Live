import type {
  BallRecord,
  BatterStat,
  BowlerStat,
  LeaderboardEntry,
  MatchRecord,
  MatchSnapshot,
  OverSummary,
  PredictionBucket,
  PredictionRecord,
} from './types.ts';

export const INDIA_BATTING_LINEUP = [
  'Rohit Sharma',
  'Yashasvi Jaiswal',
  'Virat Kohli',
  'Suryakumar Yadav',
  'Rishabh Pant',
  'Hardik Pandya',
  'Ravindra Jadeja',
  'Axar Patel',
  'Jasprit Bumrah',
  'Arshdeep Singh',
  'Kuldeep Yadav',
];

export const AUSTRALIA_BOWLERS = [
  'Mitchell Starc',
  'Pat Cummins',
  'Josh Hazlewood',
  'Adam Zampa',
  'Glenn Maxwell',
  'Marcus Stoinis',
];

export function formatOvers(legalBalls: number): string {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
}

export function bucketForRuns(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function scorePrediction(predicted: PredictionBucket, actualRuns: number): {
  actualBucket: PredictionBucket;
  points: number;
} {
  const actualBucket = bucketForRuns(actualRuns);
  if (predicted === actualBucket) {
    return { actualBucket, points: 10 };
  }
  const order: PredictionBucket[] = ['0-5', '6-10', '11+'];
  const distance = Math.abs(order.indexOf(predicted) - order.indexOf(actualBucket));
  return {
    actualBucket,
    points: distance === 1 ? 3 : 0,
  };
}

export interface BattingState {
  striker: string;
  nonStriker: string;
  nextBatterIndex: number;
  legalBalls: number;
  runs: number;
  wickets: number;
  lastBowler: string;
  currentBowler: string;
}

export function deriveBattingState(balls: BallRecord[]): BattingState {
  let striker = INDIA_BATTING_LINEUP[0];
  let nonStriker = INDIA_BATTING_LINEUP[1];
  let nextBatterIndex = 2;
  let legalBalls = 0;
  let runs = 0;
  let wickets = 0;
  let lastBowler = '';

  for (const ball of balls) {
    runs += ball.total_runs;
    lastBowler = ball.bowler;

    // Track crease rotation faithfully from recorded ball
    if (ball.is_wicket === 1) {
      wickets += 1;
      if (nextBatterIndex < INDIA_BATTING_LINEUP.length) {
        if (ball.dismissed_player === nonStriker) {
          nonStriker = INDIA_BATTING_LINEUP[nextBatterIndex++];
        } else {
          striker = INDIA_BATTING_LINEUP[nextBatterIndex++];
        }
      }
    } else if (ball.runs_off_bat % 2 === 1) {
      [striker, nonStriker] = [nonStriker, striker];
    }

    if (ball.is_legal === 1) {
      legalBalls += 1;
      if (legalBalls % 6 === 0) {
        [striker, nonStriker] = [nonStriker, striker];
      }
    }
  }

  const currentOverIdx = Math.floor(legalBalls / 6);
  const currentBowler = AUSTRALIA_BOWLERS[currentOverIdx % AUSTRALIA_BOWLERS.length];

  return {
    striker,
    nonStriker,
    nextBatterIndex,
    legalBalls,
    runs,
    wickets,
    lastBowler,
    currentBowler,
  };
}

export function computePredictionEligibility(params: {
  match: MatchRecord;
  legalBalls: number;
  totalWickets: number;
  totalRuns: number;
  lastSeq: number;
  estimatedBallIntervalSec?: number;
}): MatchSnapshot['predictionWindow'] {
  const { match, legalBalls, totalWickets, totalRuns, lastSeq, estimatedBallIntervalSec = 2.8 } = params;
  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInCurrentOver = legalBalls % 6;
  const currentOverNumber = Math.min(match.max_overs, completedOvers + 1);
  const nextOver = completedOvers + 2;
  const ballsLeftInCurrentOver = 6 - ballsInCurrentOver;

  let reason: string | null = null;
  if (match.status !== 'live') {
    reason = match.status === 'upcoming'
      ? 'This match has not started yet. Predictions open once play begins.'
      : 'This innings has finished. Waiting for the next live innings.';
  } else if (totalWickets >= 10) {
    reason = 'All out — no further overs remain in this innings.';
  } else if (match.target_runs !== null && totalRuns >= match.target_runs) {
    reason = 'Target reached — innings complete.';
  } else if (nextOver > match.max_overs) {
    reason = `Final over (Over ${match.max_overs}) is underway. No further overs are open for prediction.`;
  }

  const isOpen = reason === null;
  return {
    matchId: match.id,
    innings: match.innings,
    currentOverNumber,
    ballsInCurrentOver,
    overs: formatOvers(legalBalls),
    maxOvers: match.max_overs,
    lastSeq,
    targetOver: isOpen ? nextOver : null,
    isOpen,
    secondsUntilLock: isOpen
      ? Math.max(2, Math.round(ballsLeftInCurrentOver * estimatedBallIntervalSec))
      : 0,
    reason,
  };
}

export function buildMatchSnapshot(
  match: MatchRecord,
  balls: BallRecord[],
  counts: {
    totalPredictions: number;
    totalChatMessages: number;
    connectedFans: number;
  },
  estimatedBallIntervalSec = 2.8
): MatchSnapshot {
  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;
  let totalExtras = 0;
  let wides = 0;
  let noballs = 0;
  let fours = 0;
  let sixes = 0;
  let dots = 0;
  let partnershipRuns = 0;
  let partnershipBalls = 0;

  const batters = new Map<string, BatterStat>();
  const ensureBatter = (name: string): BatterStat => {
    let b = batters.get(name);
    if (!b) {
      b = {
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissal: null,
        onStrike: false,
        atCrease: false,
      };
      batters.set(name, b);
    }
    return b;
  };

  // Seed openers when match starts
  if (balls.length === 0) {
    ensureBatter(INDIA_BATTING_LINEUP[0]);
    ensureBatter(INDIA_BATTING_LINEUP[1]);
  }

  const bowlers = new Map<string, {
    name: string;
    legalBalls: number;
    runs: number;
    wickets: number;
    wides: number;
    noballs: number;
    dots: number;
  }>();

  const ensureBowler = (name: string) => {
    let bw = bowlers.get(name);
    if (!bw) {
      bw = {
        name,
        legalBalls: 0,
        runs: 0,
        wickets: 0,
        wides: 0,
        noballs: 0,
        dots: 0,
      };
      bowlers.set(name, bw);
    }
    return bw;
  };

  const fallOfWickets: MatchSnapshot['fallOfWickets'] = [];
  const overMap = new Map<number, {
    overNumber: number;
    runs: number;
    wickets: number;
    boundaries: number;
    extras: number;
    cumulativeRuns: number;
    legalBallsAtEnd: number;
    balls: string[];
    bowler: string;
  }>();

  for (const ball of balls) {
    const overNum = ball.over_number + 1;
    let ov = overMap.get(overNum);
    if (!ov) {
      ov = {
        overNumber: overNum,
        runs: 0,
        wickets: 0,
        boundaries: 0,
        extras: 0,
        cumulativeRuns: 0,
        legalBallsAtEnd: 0,
        balls: [],
        bowler: ball.bowler,
      };
      overMap.set(overNum, ov);
    }

    totalRuns += ball.total_runs;
    totalExtras += ball.extras;
    partnershipRuns += ball.total_runs;
    ov.runs += ball.total_runs;
    ov.extras += ball.extras;
    ov.balls.push(ball.event_label);
    ov.bowler = ball.bowler;

    if (ball.extra_type === 'wide') wides += ball.extras;
    if (ball.extra_type === 'noball') noballs += ball.extras;

    const bat = ensureBatter(ball.batsman);
    ensureBatter(ball.non_striker);
    bat.runs += ball.runs_off_bat;
    if (ball.extra_type !== 'wide') {
      bat.balls += 1;
      partnershipBalls += 1;
    }
    if (ball.runs_off_bat === 4) {
      bat.fours += 1;
      fours += 1;
      ov.boundaries += 1;
    }
    if (ball.runs_off_bat === 6) {
      bat.sixes += 1;
      sixes += 1;
      ov.boundaries += 1;
    }

    const bw = ensureBowler(ball.bowler);
    bw.runs += ball.total_runs;
    if (ball.extra_type === 'wide') bw.wides += 1;
    if (ball.extra_type === 'noball') bw.noballs += 1;
    if (ball.is_legal === 1) {
      bw.legalBalls += 1;
      legalBalls += 1;
      if (ball.total_runs === 0 && ball.is_wicket === 0) {
        dots += 1;
        bw.dots += 1;
      }
    }

    if (ball.is_wicket === 1) {
      totalWickets += 1;
      ov.wickets += 1;
      if (ball.wicket_type !== 'run out') {
        bw.wickets += 1;
      }
      const dismissedName = ball.dismissed_player || ball.batsman;
      const dismissedBatter = ensureBatter(dismissedName);
      dismissedBatter.isOut = true;
      dismissedBatter.dismissal = `${ball.wicket_type || 'out'} b ${ball.bowler}`;
      fallOfWickets.push({
        wicketNumber: totalWickets,
        score: totalRuns,
        over: ball.display_over,
        player: dismissedName,
        dismissal: dismissedBatter.dismissal,
      });
      partnershipRuns = 0;
      partnershipBalls = 0;
    }

    ov.cumulativeRuns = totalRuns;
    ov.legalBallsAtEnd = legalBalls;
  }

  const battingState = deriveBattingState(balls);
  const maxLegalBalls = match.max_overs * 6;
  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInCurrentOver = legalBalls % 6;
  const ballsRemaining = Math.max(0, maxLegalBalls - legalBalls);
  const runRate = legalBalls > 0 ? Number(((totalRuns / legalBalls) * 6).toFixed(2)) : 0;

  let runsNeeded: number | null = null;
  let requiredRunRate: number | null = null;
  let statusText = `${match.batting_team} batting`;

  if (match.target_runs !== null) {
    runsNeeded = Math.max(0, match.target_runs - totalRuns);
    if (runsNeeded === 0) {
      statusText = `${match.batting_team} won by ${10 - totalWickets} wickets`;
    } else if (totalWickets >= 10 || legalBalls >= maxLegalBalls) {
      statusText = `${match.bowling_team} won by ${Math.max(1, runsNeeded - 1)} runs`;
    } else {
      requiredRunRate =
        ballsRemaining > 0 ? Number(((runsNeeded / ballsRemaining) * 6).toFixed(2)) : null;
      statusText = `${match.batting_team} need ${runsNeeded} runs in ${ballsRemaining} balls`;
    }
  } else if (match.status === 'upcoming') {
    statusText = match.toss_note || 'Upcoming demo fixture';
  }

  const battingCard: BatterStat[] = Array.from(batters.values()).map((b) => ({
    ...b,
    strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
    onStrike: !b.isOut && b.name === battingState.striker,
    atCrease:
      !b.isOut &&
      (b.name === battingState.striker || b.name === battingState.nonStriker),
  }));

  // Ensure current pair exists on card even at 0 balls after wicket
  if (totalWickets < 10 && legalBalls < maxLegalBalls) {
    if (!battingCard.some((b) => b.name === battingState.striker)) {
      battingCard.push({
        name: battingState.striker,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissal: null,
        onStrike: true,
        atCrease: true,
      });
    }
    if (!battingCard.some((b) => b.name === battingState.nonStriker)) {
      battingCard.push({
        name: battingState.nonStriker,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissal: null,
        onStrike: false,
        atCrease: true,
      });
    }
  }

  const currentBatters = battingCard
    .filter((b) => b.atCrease)
    .sort((a, b) => Number(b.onStrike) - Number(a.onStrike));

  const bowlingCard: BowlerStat[] = Array.from(bowlers.values()).map((bw) => ({
    name: bw.name,
    overs: formatOvers(bw.legalBalls),
    legalBalls: bw.legalBalls,
    runs: bw.runs,
    wickets: bw.wickets,
    wides: bw.wides,
    noballs: bw.noballs,
    dots: bw.dots,
    economy: bw.legalBalls > 0 ? Number(((bw.runs / bw.legalBalls) * 6).toFixed(2)) : 0,
    isCurrent: bw.name === battingState.currentBowler,
  }));

  const currentBowler =
    bowlingCard.find((bw) => bw.isCurrent) ??
    {
      name: battingState.currentBowler,
      overs: '0.0',
      legalBalls: 0,
      runs: 0,
      wickets: 0,
      wides: 0,
      noballs: 0,
      dots: 0,
      economy: 0,
      isCurrent: true,
    };

  const overSummaries: OverSummary[] = Array.from(overMap.values())
    .sort((a, b) => a.overNumber - b.overNumber)
    .map((ov) => ({
      overNumber: ov.overNumber,
      runs: ov.runs,
      wickets: ov.wickets,
      boundaries: ov.boundaries,
      extras: ov.extras,
      cumulativeRuns: ov.cumulativeRuns,
      runRate:
        ov.legalBallsAtEnd > 0
          ? Number(((ov.cumulativeRuns / ov.legalBallsAtEnd) * 6).toFixed(2))
          : 0,
      balls: ov.balls,
      bowler: ov.bowler,
    }));

  const lastSeq = balls.length > 0 ? balls[balls.length - 1].seq : 0;
  const currentOverNumber = Math.min(match.max_overs, completedOvers + 1);
  const activeOverObj = overMap.get(completedOvers + 1);
  const prevOverObj = completedOvers > 0 ? overMap.get(completedOvers) : undefined;
  const predictionWindow = computePredictionEligibility({
    match,
    legalBalls,
    totalWickets,
    totalRuns,
    lastSeq,
    estimatedBallIntervalSec,
  });

  return {
    id: match.id,
    title: match.title,
    series: match.series,
    venue: match.venue,
    format: match.format,
    teamA: match.team_a,
    teamACode: match.team_a_code,
    teamB: match.team_b,
    teamBCode: match.team_b_code,
    battingTeam: match.batting_team,
    bowlingTeam: match.bowling_team,
    tossNote: match.toss_note,
    maxOvers: match.max_overs,
    innings: match.innings,
    status: match.status,
    simulatorRunning: match.simulator_running === 1,
    targetRuns: match.target_runs,
    score: {
      runs: totalRuns,
      wickets: totalWickets,
      legalBalls,
      overs: formatOvers(legalBalls),
      currentOverNumber,
      ballsInCurrentOver,
      completedOvers,
      runRate,
      requiredRunRate,
      runsNeeded,
      ballsRemaining,
      extras: totalExtras,
      wides,
      noballs,
      fours,
      sixes,
      dots,
      lastSeq,
      partnershipRuns,
      partnershipBalls,
      lastOverRuns: prevOverObj?.runs ?? activeOverObj?.runs ?? 0,
      currentOverBalls: activeOverObj?.balls ?? [],
      recentBalls: balls.slice(-12).map((b) => b.event_label),
      statusText,
    },
    currentBatters,
    currentBowler,
    battingCard,
    bowlingCard,
    fallOfWickets,
    overSummaries,
    predictionWindow,
    counts: {
      totalDeliveries: balls.length,
      totalPredictions: counts.totalPredictions,
      totalChatMessages: counts.totalChatMessages,
      connectedFans: counts.connectedFans,
    },
  };
}

export function buildLeaderboardEntries(
  rows: Array<{
    user_id: number;
    username: string;
    avatar_color: string;
    total_points: number;
    total_predictions: number;
    exact_predictions: number;
    adjacent_predictions: number;
  }>
): LeaderboardEntry[] {
  return rows.map((row, idx) => {
    const accuracy =
      row.total_predictions > 0
        ? Number(((row.exact_predictions / row.total_predictions) * 100).toFixed(1))
        : 0;
    return {
      rank: idx + 1,
      userId: row.user_id,
      username: row.username,
      avatarColor: row.avatar_color,
      totalPoints: Number(row.total_points || 0),
      totalPredictions: Number(row.total_predictions || 0),
      exactPredictions: Number(row.exact_predictions || 0),
      adjacentPredictions: Number(row.adjacent_predictions || 0),
      accuracy,
    };
  });
}

export function computeOverRuns(balls: BallRecord[], overNumberOneBased: number): number {
  return balls
    .filter((b) => b.over_number + 1 === overNumberOneBased)
    .reduce((sum, b) => sum + b.total_runs, 0);
}

export function buildDeterministicAskAnswer(
  question: string,
  snapshot: MatchSnapshot
): string {
  const q = question.toLowerCase();
  if (snapshot.counts.totalDeliveries === 0) {
    return 'No deliveries have been recorded for this match yet, so this statistic cannot be determined from available match data.';
  }

  if (q.includes('top scorer') || q.includes('highest run') || q.includes('most runs') || q.includes('leading batter')) {
    const sorted = [...snapshot.battingCard].sort((a, b) => b.runs - a.runs || a.balls - b.balls);
    const top = sorted[0];
    if (!top) return 'No batter statistics are recorded in the available match data.';
    return `${top.name} is the top scorer with ${top.runs} runs off ${top.balls} balls (SR ${top.strikeRate}, ${top.fours} fours, ${top.sixes} sixes)${top.isOut ? ` — ${top.dismissal}` : ' (not out)'}.`;
  }

  if (q.includes('wicket')) {
    const fow = snapshot.fallOfWickets
      .map((w) => `${w.wicketNumber}-${w.score} (${w.player}, ${w.over})`)
      .join(', ');
    return `${snapshot.score.wickets} wicket${snapshot.score.wickets === 1 ? '' : 's'} have fallen so far in ${snapshot.score.overs} overs.${fow ? ` Fall of wickets: ${fow}.` : ''}`;
  }

  if (q.includes('required run rate') || q.includes('rrr')) {
    if (snapshot.score.requiredRunRate === null) {
      return 'Required run rate cannot be determined from available match data because there is no active chase target.';
    }
    return `The required run rate is ${snapshot.score.requiredRunRate.toFixed(2)} runs per over (${snapshot.score.runsNeeded} needed from ${snapshot.score.ballsRemaining} balls).`;
  }

  if (q.includes('run rate') || q.includes('crr')) {
    return `The current run rate is ${snapshot.score.runRate.toFixed(2)} runs per over after ${snapshot.score.overs} overs (${snapshot.score.runs}/${snapshot.score.wickets}).`;
  }

  if (q.includes('last over') || q.includes('previous over')) {
    const latest =
      snapshot.overSummaries.length >= 2
        ? snapshot.overSummaries[snapshot.overSummaries.length - 2]
        : snapshot.overSummaries[snapshot.overSummaries.length - 1];
    if (!latest) return 'No completed over data is available yet.';
    return `Over ${latest.overNumber} (bowled by ${latest.bowler}) produced ${latest.runs} runs and ${latest.wickets} wicket${latest.wickets === 1 ? '' : 's'} (${latest.balls.join(' ')}).`;
  }

  if (q.includes('score') || q.includes('how many runs')) {
    return `${snapshot.battingTeam} are ${snapshot.score.runs}/${snapshot.score.wickets} in ${snapshot.score.overs} overs (CRR ${snapshot.score.runRate.toFixed(2)}). ${snapshot.score.statusText}.`;
  }

  if (q.includes('bowler') || q.includes('bowling')) {
    const sorted = [...snapshot.bowlingCard].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy);
    const best = sorted[0];
    if (!best) return 'No bowling figures are available yet.';
    return `${best.name} leads the bowling with ${best.wickets}/${best.runs} in ${best.overs} overs (Econ ${best.economy}).`;
  }

  if (q.includes('summarize') || q.includes('summary') || q.includes('innings')) {
    const top = [...snapshot.battingCard].sort((a, b) => b.runs - a.runs)[0];
    const bestBowler = [...snapshot.bowlingCard].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0];
    return `${snapshot.battingTeam} stand at ${snapshot.score.runs}/${snapshot.score.wickets} after ${snapshot.score.overs} overs (CRR ${snapshot.score.runRate.toFixed(2)}). Extras: ${snapshot.score.extras} (${snapshot.score.wides} wd, ${snapshot.score.noballs} nb). Boundaries: ${snapshot.score.fours} fours, ${snapshot.score.sixes} sixes.${top ? ` Top batter: ${top.name} (${top.runs}* off ${top.balls}).` : ''}${bestBowler ? ` Leading bowler: ${bestBowler.name} (${bestBowler.wickets}/${bestBowler.runs}).` : ''} ${snapshot.score.statusText}.`;
  }

  if (q.includes('partnership')) {
    return `The current partnership is worth ${snapshot.score.partnershipRuns} runs off ${snapshot.score.partnershipBalls} balls.`;
  }

  if (q.includes('extra') || q.includes('wide') || q.includes('no ball') || q.includes('no-ball')) {
    return `Extras so far: ${snapshot.score.extras} total (${snapshot.score.wides} wides, ${snapshot.score.noballs} no-balls).`;
  }

  if (q.includes('boundar') || q.includes('four') || q.includes('six')) {
    return `${snapshot.battingTeam} have hit ${snapshot.score.fours} fours and ${snapshot.score.sixes} sixes so far.`;
  }

  return `I cannot determine that specific detail from the available match data. Current match snapshot: ${snapshot.battingTeam} ${snapshot.score.runs}/${snapshot.score.wickets} in ${snapshot.score.overs} overs (CRR ${snapshot.score.runRate.toFixed(2)}). Try asking about top scorer, wickets, run rate, last over, bowlers, boundaries, or an innings summary.`;
}

export function formatPredictionSummary(p: PredictionRecord) {
  return {
    id: p.id,
    matchId: p.match_id,
    userId: p.user_id,
    username: p.username,
    overNumber: p.over_number,
    predictedBucket: p.predicted_bucket,
    actualRuns: p.actual_runs,
    actualBucket: p.actual_bucket,
    pointsAwarded: p.points_awarded,
    status: p.status,
    createdAt: p.created_at,
    scoredAt: p.scored_at,
  };
}
