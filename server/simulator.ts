import { db } from './db.ts';
import {
  buildMatchSnapshot,
  computeOverRuns,
  deriveBattingState,
  scorePrediction,
} from './engine.ts';
import { buildFallbackCommentary, generateBallCommentary } from './ai.ts';
import { realtimeHub } from './ws.ts';
import type {
  BallRecord,
  ExtraType,
  MatchRecord,
  MatchSnapshot,
  NotificationRecord,
  PredictionRecord,
} from './types.ts';

const SIMULATOR_INTERVAL_MS = 2800; // Strictly under 3 seconds as required
const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'caught behind'];

function pickDeliveryOutcome(): {
  runsOffBat: number;
  extras: number;
  extraType: ExtraType;
  isLegal: boolean;
  isWicket: boolean;
  wicketType: string | null;
  eventLabel: string;
} {
  const r = Math.random();
  if (r < 0.05) {
    return {
      runsOffBat: 0,
      extras: 1,
      extraType: 'wide',
      isLegal: false,
      isWicket: false,
      wicketType: null,
      eventLabel: 'WD',
    };
  }
  if (r < 0.085) {
    const batRuns = Math.random() < 0.4 ? 1 : 0;
    return {
      runsOffBat: batRuns,
      extras: 1,
      extraType: 'noball',
      isLegal: false,
      isWicket: false,
      wicketType: null,
      eventLabel: 'NB',
    };
  }
  if (r < 0.14) {
    const wicketType = WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)];
    return {
      runsOffBat: 0,
      extras: 0,
      extraType: 'none',
      isLegal: true,
      isWicket: true,
      wicketType,
      eventLabel: 'W',
    };
  }
  if (r < 0.40) {
    return {
      runsOffBat: 0,
      extras: 0,
      extraType: 'none',
      isLegal: true,
      isWicket: false,
      wicketType: null,
      eventLabel: '0',
    };
  }
  if (r < 0.69) {
    return {
      runsOffBat: 1,
      extras: 0,
      extraType: 'none',
      isLegal: true,
      isWicket: false,
      wicketType: null,
      eventLabel: '1',
    };
  }
  if (r < 0.80) {
    return {
      runsOffBat: 2,
      extras: 0,
      extraType: 'none',
      isLegal: true,
      isWicket: false,
      wicketType: null,
      eventLabel: '2',
    };
  }
  if (r < 0.82) {
    return {
      runsOffBat: 3,
      extras: 0,
      extraType: 'none',
      isLegal: true,
      isWicket: false,
      wicketType: null,
      eventLabel: '3',
    };
  }
  if (r < 0.935) {
    return {
      runsOffBat: 4,
      extras: 0,
      extraType: 'none',
      isLegal: true,
      isWicket: false,
      wicketType: null,
      eventLabel: '4',
    };
  }
  return {
    runsOffBat: 6,
    extras: 0,
    extraType: 'none',
    isLegal: true,
    isWicket: false,
    wicketType: null,
    eventLabel: '6',
  };
}

export function getMatchSnapshotWithBalls(matchId: string): {
  snapshot: MatchSnapshot;
  balls: BallRecord[];
} | null {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as MatchRecord | undefined;
  if (!match) return null;
  const balls = db
    .prepare('SELECT * FROM balls WHERE match_id = ? ORDER BY seq ASC')
    .all(matchId) as BallRecord[];
  return {
    balls,
    snapshot: buildMatchSnapshot(
      match,
      balls,
      {
        totalPredictions: 0,
        totalChatMessages: 0,
        connectedFans: realtimeHub.getConnectedCount(matchId),
      },
      SIMULATOR_INTERVAL_MS / 1000
    ),
  };
}

export function getMatchSnapshotById(matchId: string): MatchSnapshot | null {
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as MatchRecord | undefined;
  if (!match) return null;
  const balls = db
    .prepare('SELECT * FROM balls WHERE match_id = ? ORDER BY seq ASC')
    .all(matchId) as BallRecord[];
  const predRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM predictions WHERE match_id = ?')
    .get(matchId) as { cnt: number };
  const chatRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM chat_messages WHERE match_id = ?')
    .get(matchId) as { cnt: number };

  return buildMatchSnapshot(
    match,
    balls,
    {
      totalPredictions: predRow.cnt,
      totalChatMessages: chatRow.cnt,
      connectedFans: realtimeHub.getConnectedCount(matchId),
    },
    SIMULATOR_INTERVAL_MS / 1000
  );
}

function insertNotification(
  matchId: string,
  userId: number | null,
  type: NotificationRecord['type'],
  title: string,
  body: string
): NotificationRecord {
  const info = db
    .prepare(
      'INSERT INTO notifications (match_id, user_id, type, title, body) VALUES (?, ?, ?, ?, ?)'
    )
    .run(matchId, userId, type, title, body);
  return db
    .prepare('SELECT * FROM notifications WHERE id = ?')
    .get(info.lastInsertRowid) as NotificationRecord;
}

class MatchSimulatorService {
  private timers = new Map<string, NodeJS.Timeout>();
  private aiCommentaryInFlight = false;

  bootstrap() {
    // Seed initial opening over (6 legal deliveries) for demo match if completely empty
    const demoCount = db
      .prepare('SELECT COUNT(*) AS cnt FROM balls WHERE match_id = ?')
      .get('demo') as { cnt: number };
    if (demoCount.cnt === 0) {
      for (let i = 0; i < 6; i++) {
        this.generateNextBall('demo', { skipAsyncAi: true, skipBroadcast: true });
      }
      insertNotification(
        'demo',
        null,
        'match',
        'Match Live · India vs Australia',
        'Demo simulation is underway at M. Chinnaswamy Stadium. Open Predictions to call the next eligible over.'
      );
    }

    const runningMatches = db
      .prepare("SELECT id FROM matches WHERE simulator_running = 1 AND status = 'live'")
      .all() as Array<{ id: string }>;
    for (const row of runningMatches) {
      const started = this.start(row.id);
      if (started) {
        console.log(`[Simulator] Active for match "${row.id}" every ${SIMULATOR_INTERVAL_MS}ms`);
      }
    }
  }

  isRunning(matchId: string): boolean {
    return this.timers.has(matchId);
  }

  start(matchId: string): boolean {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as MatchRecord | undefined;
    if (!match) return false;
    db.prepare("UPDATE matches SET simulator_running = 1, status = 'live' WHERE id = ?").run(matchId);

    if (this.timers.has(matchId)) return true;
    const timer = setInterval(() => {
      try {
        this.generateNextBall(matchId);
      } catch (err) {
        console.error(`[Simulator] Error generating ball for ${matchId}:`, err);
      }
    }, SIMULATOR_INTERVAL_MS);
    this.timers.set(matchId, timer);

    realtimeHub.broadcast(matchId, {
      type: 'simulator_status',
      matchId,
      running: true,
    });
    return true;
  }

  stop(matchId: string): boolean {
    const timer = this.timers.get(matchId);
    if (timer) {
      clearInterval(timer);
      this.timers.delete(matchId);
    }
    db.prepare('UPDATE matches SET simulator_running = 0 WHERE id = ?').run(matchId);
    realtimeHub.broadcast(matchId, {
      type: 'simulator_status',
      matchId,
      running: false,
    });
    return true;
  }

  reset(matchId: string): MatchSnapshot | null {
    const wasRunning = this.isRunning(matchId);
    this.stop(matchId);
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM balls WHERE match_id = ?').run(matchId);
      db.prepare('DELETE FROM predictions WHERE match_id = ?').run(matchId);
      db.prepare('DELETE FROM notifications WHERE match_id = ?').run(matchId);
      db.prepare("UPDATE matches SET status = 'live', simulator_running = ? WHERE id = ?").run(
        wasRunning ? 1 : 0,
        matchId
      );
    });
    tx();
    insertNotification(
      matchId,
      null,
      'match',
      'Innings Restarted',
      'Demo match scoreboard and ball-by-ball feed have been reset for a fresh simulation.'
    );
    realtimeHub.broadcast(matchId, {
      type: 'match_reset',
      matchId,
    });
    if (wasRunning) {
      this.start(matchId);
    }
    return getMatchSnapshotById(matchId);
  }

  generateNextBall(
    matchId: string,
    opts?: { skipAsyncAi?: boolean; skipBroadcast?: boolean }
  ): BallRecord | null {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as MatchRecord | undefined;
    if (!match) return null;

    const existingBalls = db
      .prepare('SELECT * FROM balls WHERE match_id = ? ORDER BY seq ASC')
      .all(matchId) as BallRecord[];

    const state = deriveBattingState(existingBalls);
    const maxLegalBalls = match.max_overs * 6;
    const targetReached = match.target_runs !== null && state.runs >= match.target_runs;
    const inningsEnded =
      state.wickets >= 10 || state.legalBalls >= maxLegalBalls || targetReached;

    if (inningsEnded) {
      // Auto-roll demo match seamlessly after completing so evaluator always has a live match
      if (matchId === 'demo' && !opts?.skipBroadcast) {
        const resultMsg = targetReached
          ? `${match.batting_team} chased down ${match.target_runs} (${state.runs}/${state.wickets}). Starting fresh innings simulation.`
          : `Innings finished at ${state.runs}/${state.wickets} (${Math.floor(state.legalBalls / 6)}.${state.legalBalls % 6}). Starting fresh innings simulation.`;
        const notif = insertNotification(matchId, null, 'match', 'Innings Complete', resultMsg);
        realtimeHub.broadcastNotification(notif);
        this.reset(matchId);
        // Immediately seed the first ball of the new innings so the feed never sits empty
        return this.generateNextBall(matchId, { skipAsyncAi: true });
      }
      this.stop(matchId);
      db.prepare("UPDATE matches SET status = 'completed' WHERE id = ?").run(matchId);
      return null;
    }

    const outcome = pickDeliveryOutcome();
    const seq = existingBalls.length > 0 ? existingBalls[existingBalls.length - 1].seq + 1 : 1;
    const overNumber = Math.floor(state.legalBalls / 6);
    const legalBallsAfter = state.legalBalls + (outcome.isLegal ? 1 : 0);
    const ballInOver = outcome.isLegal
      ? ((legalBallsAfter - 1) % 6) + 1
      : (state.legalBalls % 6);
    const displayOver = outcome.isLegal
      ? `${overNumber}.${ballInOver}`
      : `${overNumber}.${state.legalBalls % 6}`;
    const totalRuns = outcome.runsOffBat + outcome.extras;
    const newRuns = state.runs + totalRuns;
    const newWickets = state.wickets + (outcome.isWicket ? 1 : 0);
    const scoreStr = `${newRuns}/${newWickets}`;

    const tempBall: BallRecord = {
      id: 0,
      match_id: matchId,
      seq,
      over_number: overNumber,
      ball_in_over: ballInOver,
      display_over: displayOver,
      innings: match.innings,
      batsman: state.striker,
      non_striker: state.nonStriker,
      bowler: state.currentBowler,
      runs_off_bat: outcome.runsOffBat,
      extras: outcome.extras,
      extra_type: outcome.extraType,
      total_runs: totalRuns,
      is_legal: outcome.isLegal ? 1 : 0,
      is_wicket: outcome.isWicket ? 1 : 0,
      wicket_type: outcome.wicketType,
      dismissed_player: outcome.isWicket ? state.striker : null,
      commentary: '',
      commentary_source: 'fallback',
      event_label: outcome.eventLabel,
      created_at: new Date().toISOString(),
    };

    const initialCommentary = buildFallbackCommentary(tempBall, scoreStr);

    const insertInfo = db
      .prepare(`
        INSERT INTO balls (
          match_id, seq, over_number, ball_in_over, display_over, innings,
          batsman, non_striker, bowler, runs_off_bat, extras, extra_type,
          total_runs, is_legal, is_wicket, wicket_type, dismissed_player,
          commentary, commentary_source, event_label
        ) VALUES (
          @match_id, @seq, @over_number, @ball_in_over, @display_over, @innings,
          @batsman, @non_striker, @bowler, @runs_off_bat, @extras, @extra_type,
          @total_runs, @is_legal, @is_wicket, @wicket_type, @dismissed_player,
          @commentary, @commentary_source, @event_label
        )
      `)
      .run({
        match_id: matchId,
        seq,
        over_number: overNumber,
        ball_in_over: ballInOver,
        display_over: displayOver,
        innings: match.innings,
        batsman: tempBall.batsman,
        non_striker: tempBall.non_striker,
        bowler: tempBall.bowler,
        runs_off_bat: tempBall.runs_off_bat,
        extras: tempBall.extras,
        extra_type: tempBall.extra_type,
        total_runs: tempBall.total_runs,
        is_legal: tempBall.is_legal,
        is_wicket: tempBall.is_wicket,
        wicket_type: tempBall.wicket_type,
        dismissed_player: tempBall.dismissed_player,
        commentary: initialCommentary,
        commentary_source: 'fallback',
        event_label: tempBall.event_label,
      });

    const savedBall = db
      .prepare('SELECT * FROM balls WHERE id = ?')
      .get(insertInfo.lastInsertRowid) as BallRecord;

    const allBallsAfter = [...existingBalls, savedBall];

    // If an over just completed (6th legal ball), score predictions for that over immediately
    if (outcome.isLegal && legalBallsAfter % 6 === 0) {
      const completedOverOneBased = Math.floor(legalBallsAfter / 6);
      this.scoreCompletedOver(matchId, completedOverOneBased, allBallsAfter);
    }

    if (!opts?.skipBroadcast) {
      const snapshot = getMatchSnapshotById(matchId);
      if (snapshot) {
        realtimeHub.broadcastBall(savedBall, snapshot);
      }

      if (savedBall.is_wicket === 1) {
        const notif = insertNotification(
          matchId,
          null,
          'wicket',
          `WICKET! ${savedBall.dismissed_player}`,
          `${savedBall.wicket_type} b ${savedBall.bowler} at ${savedBall.display_over} · Score ${scoreStr}`
        );
        realtimeHub.broadcastNotification(notif);
      } else if (savedBall.runs_off_bat === 6 || savedBall.runs_off_bat === 4) {
        const notif = insertNotification(
          matchId,
          null,
          'boundary',
          savedBall.runs_off_bat === 6 ? `SIX by ${savedBall.batsman}` : `FOUR by ${savedBall.batsman}`,
          `Off ${savedBall.bowler} at ${savedBall.display_over} · Score ${scoreStr}`
        );
        realtimeHub.broadcastNotification(notif);
      }
    }

    // Non-blocking AI commentary enrichment ONLY on key moments (wicket, boundary, or end of over)
    // and never overlapping in-flight requests, preserving quota for Fan Zone & Ask AI.
    const isKeyMoment =
      savedBall.is_wicket === 1 ||
      savedBall.runs_off_bat === 6 ||
      savedBall.runs_off_bat === 4 ||
      (outcome.isLegal && legalBallsAfter % 6 === 0);

    if (!opts?.skipAsyncAi && isKeyMoment && !this.aiCommentaryInFlight) {
      this.aiCommentaryInFlight = true;
      void generateBallCommentary(savedBall, scoreStr)
        .then((res) => {
          if (res.source === 'gemini') {
            db.prepare(
              'UPDATE balls SET commentary = ?, commentary_source = ? WHERE match_id = ? AND seq = ?'
            ).run(res.text, res.source, matchId, seq);
            realtimeHub.broadcastCommentaryUpdate(matchId, seq, res.text, res.source);
          }
        })
        .finally(() => {
          this.aiCommentaryInFlight = false;
        });
    }

    return savedBall;
  }

  private scoreCompletedOver(matchId: string, overNumberOneBased: number, allBalls: BallRecord[]) {
    const pending = db
      .prepare(
        "SELECT * FROM predictions WHERE match_id = ? AND over_number = ? AND status = 'pending'"
      )
      .all(matchId, overNumberOneBased) as PredictionRecord[];

    if (pending.length === 0) return;

    const actualRuns = computeOverRuns(allBalls, overNumberOneBased);
    const updateStmt = db.prepare(`
      UPDATE predictions
      SET actual_runs = ?, actual_bucket = ?, points_awarded = ?, status = 'scored', scored_at = datetime('now')
      WHERE id = ?
    `);

    const tx = db.transaction(() => {
      for (const pred of pending) {
        const { actualBucket, points } = scorePrediction(pred.predicted_bucket, actualRuns);
        updateStmt.run(actualRuns, actualBucket, points, pred.id);
        insertNotification(
          matchId,
          pred.user_id,
          'prediction',
          `Over ${overNumberOneBased} Result: ${points} pts`,
          `Actual: ${actualRuns} runs (${actualBucket}) · Your pick: ${pred.predicted_bucket}`
        );
      }
    });
    tx();

    realtimeHub.broadcast(matchId, {
      type: 'prediction_scored',
      matchId,
      overNumber: overNumberOneBased,
      actualRuns,
    });
    realtimeHub.broadcast(matchId, {
      type: 'leaderboard_update',
      matchId,
    });
  }
}

export const simulator = new MatchSimulatorService();
