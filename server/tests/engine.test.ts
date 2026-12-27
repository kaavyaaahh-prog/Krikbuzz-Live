import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bucketForRuns,
  buildDeterministicAskAnswer,
  buildLeaderboardEntries,
  buildMatchSnapshot,
  computeOverRuns,
  computePredictionEligibility,
  formatOvers,
  scorePrediction,
} from '../engine.ts';
import type { BallRecord, MatchRecord } from '../types.ts';

const baseMatch: MatchRecord = {
  id: 'demo',
  title: 'India vs Australia',
  series: 'Demo Series',
  venue: 'Bengaluru',
  format: 'T20I',
  team_a: 'India',
  team_a_code: 'IND',
  team_b: 'Australia',
  team_b_code: 'AUS',
  batting_team: 'India',
  bowling_team: 'Australia',
  max_overs: 20,
  target_runs: 189,
  innings: 2,
  status: 'live',
  simulator_running: 1,
  toss_note: 'Target 189',
  created_at: '2026-01-01T00:00:00Z',
};

function makeBall(overrides: Partial<BallRecord> & { seq: number }): BallRecord {
  return {
    id: overrides.seq,
    match_id: 'demo',
    over_number: 0,
    ball_in_over: overrides.seq,
    display_over: `0.${overrides.seq}`,
    innings: 2,
    batsman: 'Rohit Sharma',
    non_striker: 'Yashasvi Jaiswal',
    bowler: 'Mitchell Starc',
    runs_off_bat: 0,
    extras: 0,
    extra_type: 'none',
    total_runs: 0,
    is_legal: 1,
    is_wicket: 0,
    wicket_type: null,
    dismissed_player: null,
    commentary: 'Test ball',
    commentary_source: 'fallback',
    event_label: '0',
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('Cricket scoring engine', () => {
  it('formats overs correctly from legal ball counts', () => {
    assert.equal(formatOvers(0), '0.0');
    assert.equal(formatOvers(5), '0.5');
    assert.equal(formatOvers(6), '1.0');
    assert.equal(formatOvers(13), '2.1');
  });

  it('does not advance legal ball count on wides and no-balls', () => {
    const balls: BallRecord[] = [
      makeBall({ seq: 1, runs_off_bat: 4, total_runs: 4, event_label: '4', ball_in_over: 1, display_over: '0.1' }),
      makeBall({ seq: 2, runs_off_bat: 0, extras: 1, extra_type: 'wide', total_runs: 1, is_legal: 0, event_label: 'WD', ball_in_over: 1, display_over: '0.1' }),
      makeBall({ seq: 3, runs_off_bat: 1, extras: 1, extra_type: 'noball', total_runs: 2, is_legal: 0, event_label: 'NB', ball_in_over: 1, display_over: '0.1' }),
      makeBall({ seq: 4, runs_off_bat: 6, total_runs: 6, event_label: '6', ball_in_over: 2, display_over: '0.2' }),
    ];

    const snap = buildMatchSnapshot(baseMatch, balls, {
      totalPredictions: 0,
      totalChatMessages: 0,
      connectedFans: 1,
    });

    assert.equal(snap.score.runs, 13);
    assert.equal(snap.score.legalBalls, 2);
    assert.equal(snap.score.overs, '0.2');
    assert.equal(snap.score.extras, 2);
    assert.equal(snap.score.wides, 1);
    assert.equal(snap.score.noballs, 1);
    assert.equal(snap.score.fours, 1);
    assert.equal(snap.score.sixes, 1);
  });

  it('tracks wickets accurately and computes over totals', () => {
    const balls: BallRecord[] = [
      makeBall({ seq: 1, runs_off_bat: 2, total_runs: 2, event_label: '2', ball_in_over: 1, display_over: '0.1' }),
      makeBall({ seq: 2, is_wicket: 1, wicket_type: 'bowled', dismissed_player: 'Rohit Sharma', event_label: 'W', ball_in_over: 2, display_over: '0.2' }),
      makeBall({ seq: 3, batsman: 'Virat Kohli', runs_off_bat: 4, total_runs: 4, event_label: '4', ball_in_over: 3, display_over: '0.3' }),
    ];

    const snap = buildMatchSnapshot(baseMatch, balls, {
      totalPredictions: 0,
      totalChatMessages: 0,
      connectedFans: 0,
    });

    assert.equal(snap.score.wickets, 1);
    assert.equal(snap.fallOfWickets.length, 1);
    assert.equal(snap.fallOfWickets[0].player, 'Rohit Sharma');
    assert.equal(computeOverRuns(balls, 1), 6);
  });
});

describe('Prediction scoring', () => {
  it('assigns run buckets accurately', () => {
    assert.equal(bucketForRuns(0), '0-5');
    assert.equal(bucketForRuns(5), '0-5');
    assert.equal(bucketForRuns(6), '6-10');
    assert.equal(bucketForRuns(10), '6-10');
    assert.equal(bucketForRuns(11), '11+');
  });

  it('awards 10 for exact, 3 for adjacent, 0 for opposite', () => {
    assert.deepEqual(scorePrediction('0-5', 4), { actualBucket: '0-5', points: 10 });
    assert.deepEqual(scorePrediction('6-10', 8), { actualBucket: '6-10', points: 10 });
    assert.deepEqual(scorePrediction('0-5', 7), { actualBucket: '6-10', points: 3 });
    assert.deepEqual(scorePrediction('11+', 9), { actualBucket: '6-10', points: 3 });
    assert.deepEqual(scorePrediction('0-5', 14), { actualBucket: '11+', points: 0 });
    assert.deepEqual(scorePrediction('11+', 2), { actualBucket: '0-5', points: 0 });
  });
});

describe('Leaderboard and grounded fallback Q&A', () => {
  it('computes accuracy percentages accurately', () => {
    const entries = buildLeaderboardEntries([
      {
        user_id: 1,
        username: 'alpha',
        avatar_color: '#84cc16',
        total_points: 23,
        total_predictions: 4,
        exact_predictions: 2,
        adjacent_predictions: 1,
      },
    ]);
    assert.equal(entries[0].rank, 1);
    assert.equal(entries[0].accuracy, 50);
  });

  it('explicitly refuses to invent unavailable facts', () => {
    const snap = buildMatchSnapshot(baseMatch, [], {
      totalPredictions: 0,
      totalChatMessages: 0,
      connectedFans: 0,
    });
    const ans = buildDeterministicAskAnswer('Who is the top scorer?', snap);
    assert.match(ans, /cannot be determined/i);
  });
});

describe('Prediction eligibility single source of truth', () => {
  it('advances eligible over strictly after every 6 legal balls and never overlaps current over', () => {
    const start = computePredictionEligibility({ match: baseMatch, legalBalls: 0, totalWickets: 0, totalRuns: 0, lastSeq: 0 });
    assert.equal(start.currentOverNumber, 1);
    assert.equal(start.ballsInCurrentOver, 0);
    assert.equal(start.targetOver, 2);
    assert.equal(start.isOpen, true);

    const ball5 = computePredictionEligibility({ match: baseMatch, legalBalls: 5, totalWickets: 0, totalRuns: 8, lastSeq: 7 });
    assert.equal(ball5.currentOverNumber, 1);
    assert.equal(ball5.ballsInCurrentOver, 5);
    assert.equal(ball5.targetOver, 2);
    assert.equal(ball5.isOpen, true);

    const over2Start = computePredictionEligibility({ match: baseMatch, legalBalls: 6, totalWickets: 0, totalRuns: 9, lastSeq: 8 });
    assert.equal(over2Start.currentOverNumber, 2);
    assert.equal(over2Start.ballsInCurrentOver, 0);
    assert.equal(over2Start.targetOver, 3);
    assert.equal(over2Start.isOpen, true);

    const over6Ball2 = computePredictionEligibility({ match: baseMatch, legalBalls: 32, totalWickets: 2, totalRuns: 48, lastSeq: 35 });
    assert.equal(over6Ball2.currentOverNumber, 6);
    assert.equal(over6Ball2.ballsInCurrentOver, 2);
    assert.equal(over6Ball2.targetOver, 7);
    assert.equal(over6Ball2.isOpen, true);
  });

  it('closes predictions and returns targetOver null on final over, all out, or target reached', () => {
    const finalOver = computePredictionEligibility({ match: baseMatch, legalBalls: 114, totalWickets: 4, totalRuns: 170, lastSeq: 120 });
    assert.equal(finalOver.currentOverNumber, 20);
    assert.equal(finalOver.isOpen, false);
    assert.equal(finalOver.targetOver, null);
    assert.ok(finalOver.reason);

    const allOut = computePredictionEligibility({ match: baseMatch, legalBalls: 50, totalWickets: 10, totalRuns: 90, lastSeq: 55 });
    assert.equal(allOut.isOpen, false);
    assert.equal(allOut.targetOver, null);

    const chased = computePredictionEligibility({ match: baseMatch, legalBalls: 96, totalWickets: 3, totalRuns: 189, lastSeq: 102 });
    assert.equal(chased.isOpen, false);
    assert.equal(chased.targetOver, null);
  });
});
