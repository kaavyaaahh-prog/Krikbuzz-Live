// server.ts
import "dotenv/config";
import http from "node:http";
import fs2 from "node:fs";
import path2 from "node:path";
import express from "express";
import cors from "cors";

// server/routes.ts
import { Router } from "express";

// server/db.ts
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
var configuredPath = process.env.SQLITE_PATH?.trim() || "./data/krikbuzz.db";
var resolvedDbPath = path.resolve(configuredPath);
function ensureParentDir(filePath) {
  if (filePath === ":memory:") return;
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}
function createDatabase(filePath = resolvedDbPath) {
  ensureParentDir(filePath);
  const db2 = new Database(filePath);
  db2.pragma("journal_mode = WAL");
  db2.pragma("foreign_keys = ON");
  initSchema(db2);
  seedMatches(db2);
  return db2;
}
function initSchema(db2) {
  db2.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('fan', 'admin')) DEFAULT 'fan',
      avatar_color TEXT NOT NULL DEFAULT '#84cc16',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      series TEXT NOT NULL,
      venue TEXT NOT NULL,
      format TEXT NOT NULL,
      team_a TEXT NOT NULL,
      team_a_code TEXT NOT NULL,
      team_b TEXT NOT NULL,
      team_b_code TEXT NOT NULL,
      batting_team TEXT NOT NULL,
      bowling_team TEXT NOT NULL,
      max_overs INTEGER NOT NULL DEFAULT 20,
      target_runs INTEGER,
      innings INTEGER NOT NULL DEFAULT 2,
      status TEXT NOT NULL CHECK(status IN ('live', 'upcoming', 'completed')) DEFAULT 'live',
      simulator_running INTEGER NOT NULL DEFAULT 1,
      toss_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS balls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id TEXT NOT NULL,
      seq INTEGER NOT NULL,
      over_number INTEGER NOT NULL,
      ball_in_over INTEGER NOT NULL,
      display_over TEXT NOT NULL,
      innings INTEGER NOT NULL DEFAULT 2,
      batsman TEXT NOT NULL,
      non_striker TEXT NOT NULL,
      bowler TEXT NOT NULL,
      runs_off_bat INTEGER NOT NULL DEFAULT 0,
      extras INTEGER NOT NULL DEFAULT 0,
      extra_type TEXT NOT NULL CHECK(extra_type IN ('none', 'wide', 'noball')) DEFAULT 'none',
      total_runs INTEGER NOT NULL DEFAULT 0,
      is_legal INTEGER NOT NULL CHECK(is_legal IN (0, 1)) DEFAULT 1,
      is_wicket INTEGER NOT NULL CHECK(is_wicket IN (0, 1)) DEFAULT 0,
      wicket_type TEXT,
      dismissed_player TEXT,
      commentary TEXT NOT NULL DEFAULT '',
      commentary_source TEXT NOT NULL CHECK(commentary_source IN ('gemini', 'fallback', 'pending')) DEFAULT 'pending',
      event_label TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(match_id, seq),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls(match_id, seq);

    CREATE TABLE IF NOT EXISTS predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      over_number INTEGER NOT NULL,
      predicted_bucket TEXT NOT NULL CHECK(predicted_bucket IN ('0-5', '6-10', '11+')),
      actual_runs INTEGER,
      actual_bucket TEXT CHECK(actual_bucket IN ('0-5', '6-10', '11+')),
      points_awarded INTEGER,
      status TEXT NOT NULL CHECK(status IN ('pending', 'scored')) DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      scored_at TEXT,
      UNIQUE(match_id, user_id, over_number),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_predictions_match_over ON predictions(match_id, over_number);

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_chat_match_created ON chat_messages(match_id, id DESC);

    CREATE TABLE IF NOT EXISTS moderation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      username TEXT NOT NULL,
      message TEXT NOT NULL,
      reason TEXT NOT NULL,
      provider TEXT NOT NULL,
      action TEXT NOT NULL CHECK(action IN ('rejected', 'allowed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id TEXT NOT NULL,
      user_id INTEGER,
      type TEXT NOT NULL CHECK(type IN ('wicket', 'boundary', 'prediction', 'leaderboard', 'match')),
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(id DESC);

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}
function seedMatches(db2) {
  const upsertMatch = db2.prepare(`
    INSERT OR IGNORE INTO matches (
      id, title, series, venue, format,
      team_a, team_a_code, team_b, team_b_code,
      batting_team, bowling_team, max_overs, target_runs,
      innings, status, simulator_running, toss_note
    ) VALUES (
      @id, @title, @series, @venue, @format,
      @team_a, @team_a_code, @team_b, @team_b_code,
      @batting_team, @bowling_team, @max_overs, @target_runs,
      @innings, @status, @simulator_running, @toss_note
    )
  `);
  const matches = [
    {
      id: "demo",
      title: "India vs Australia",
      series: "Border-Gavaskar T20 Series \xB7 3rd T20I (Demo Simulation)",
      venue: "M. Chinnaswamy Stadium, Bengaluru",
      format: "T20I",
      team_a: "India",
      team_a_code: "IND",
      team_b: "Australia",
      team_b_code: "AUS",
      batting_team: "India",
      bowling_team: "Australia",
      max_overs: 20,
      target_runs: 189,
      innings: 2,
      status: "live",
      simulator_running: 1,
      toss_note: "Australia posted 188/6 in 20 overs \xB7 India need 189 to win"
    },
    {
      id: "eng-sa-demo",
      title: "England vs South Africa",
      series: "Champions Trophy Warm-Up \xB7 Demo Fixture",
      venue: "Lord's Cricket Ground, London",
      format: "ODI",
      team_a: "England",
      team_a_code: "ENG",
      team_b: "South Africa",
      team_b_code: "RSA",
      batting_team: "England",
      bowling_team: "South Africa",
      max_overs: 50,
      target_runs: null,
      innings: 1,
      status: "upcoming",
      simulator_running: 0,
      toss_note: "Scheduled demo fixture \xB7 Starts after toss"
    },
    {
      id: "nz-pak-demo",
      title: "New Zealand vs Pakistan",
      series: "Tri-Series Night Match \xB7 Demo Fixture",
      venue: "Eden Park, Auckland",
      format: "T20I",
      team_a: "New Zealand",
      team_a_code: "NZ",
      team_b: "Pakistan",
      team_b_code: "PAK",
      batting_team: "New Zealand",
      bowling_team: "Pakistan",
      max_overs: 20,
      target_runs: 174,
      innings: 2,
      status: "upcoming",
      simulator_running: 0,
      toss_note: "Scheduled demo fixture \xB7 Floodlight chase"
    }
  ];
  const tx = db2.transaction(() => {
    for (const m of matches) {
      upsertMatch.run(m);
    }
  });
  tx();
}
var db = createDatabase();

// server/auth.ts
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
var JWT_SECRET = process.env.JWT_SECRET?.trim() || crypto.randomBytes(32).toString("hex");
var TOKEN_TTL = "12h";
var AVATAR_PALETTE = [
  "#84cc16",
  "#10b981",
  "#38bdf8",
  "#f59e0b",
  "#f97316",
  "#a78bfa",
  "#ec4899",
  "#14b8a6"
];
function pickAvatarColor(seed) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = hash * 31 + seed.charCodeAt(i) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}
async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}
async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}
function signToken(user) {
  const payload = {
    sub: user.id,
    username: user.username,
    email: user.email,
    role: user.role
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_TTL });
}
function verifyToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (typeof decoded !== "object" || decoded === null) return null;
    const sub = Number(decoded.sub);
    if (!Number.isInteger(sub) || sub <= 0) return null;
    if (decoded.role !== "fan" && decoded.role !== "admin") return null;
    return {
      sub,
      username: String(decoded.username ?? ""),
      email: String(decoded.email ?? ""),
      role: decoded.role
    };
  } catch {
    return null;
  }
}
function toPublicUser(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    avatarColor: row.avatar_color,
    createdAt: row.created_at
  };
}
function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}
function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: "Session expired or invalid token. Please sign in again." });
    return;
  }
  req.user = payload;
  next();
}
function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user?.role !== "admin") {
      res.status(403).json({ error: "Admin privileges are required for this action." });
      return;
    }
    next();
  });
}
function safeComparePasscode(input, expected) {
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// server/engine.ts
var INDIA_BATTING_LINEUP = [
  "Rohit Sharma",
  "Yashasvi Jaiswal",
  "Virat Kohli",
  "Suryakumar Yadav",
  "Rishabh Pant",
  "Hardik Pandya",
  "Ravindra Jadeja",
  "Axar Patel",
  "Jasprit Bumrah",
  "Arshdeep Singh",
  "Kuldeep Yadav"
];
var AUSTRALIA_BOWLERS = [
  "Mitchell Starc",
  "Pat Cummins",
  "Josh Hazlewood",
  "Adam Zampa",
  "Glenn Maxwell",
  "Marcus Stoinis"
];
function formatOvers(legalBalls) {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
}
function bucketForRuns(runs) {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}
function scorePrediction(predicted, actualRuns) {
  const actualBucket = bucketForRuns(actualRuns);
  if (predicted === actualBucket) {
    return { actualBucket, points: 10 };
  }
  const order = ["0-5", "6-10", "11+"];
  const distance = Math.abs(order.indexOf(predicted) - order.indexOf(actualBucket));
  return {
    actualBucket,
    points: distance === 1 ? 3 : 0
  };
}
function deriveBattingState(balls) {
  let striker = INDIA_BATTING_LINEUP[0];
  let nonStriker = INDIA_BATTING_LINEUP[1];
  let nextBatterIndex = 2;
  let legalBalls = 0;
  let runs = 0;
  let wickets = 0;
  let lastBowler = "";
  for (const ball of balls) {
    runs += ball.total_runs;
    lastBowler = ball.bowler;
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
    currentBowler
  };
}
function computePredictionEligibility(params) {
  const { match, legalBalls, totalWickets, totalRuns, lastSeq, estimatedBallIntervalSec = 2.8 } = params;
  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInCurrentOver = legalBalls % 6;
  const currentOverNumber = Math.min(match.max_overs, completedOvers + 1);
  const nextOver = completedOvers + 2;
  const ballsLeftInCurrentOver = 6 - ballsInCurrentOver;
  let reason = null;
  if (match.status !== "live") {
    reason = match.status === "upcoming" ? "This match has not started yet. Predictions open once play begins." : "This innings has finished. Waiting for the next live innings.";
  } else if (totalWickets >= 10) {
    reason = "All out \u2014 no further overs remain in this innings.";
  } else if (match.target_runs !== null && totalRuns >= match.target_runs) {
    reason = "Target reached \u2014 innings complete.";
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
    secondsUntilLock: isOpen ? Math.max(2, Math.round(ballsLeftInCurrentOver * estimatedBallIntervalSec)) : 0,
    reason
  };
}
function buildMatchSnapshot(match, balls, counts, estimatedBallIntervalSec = 2.8) {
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
  const batters = /* @__PURE__ */ new Map();
  const ensureBatter = (name) => {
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
        atCrease: false
      };
      batters.set(name, b);
    }
    return b;
  };
  if (balls.length === 0) {
    ensureBatter(INDIA_BATTING_LINEUP[0]);
    ensureBatter(INDIA_BATTING_LINEUP[1]);
  }
  const bowlers = /* @__PURE__ */ new Map();
  const ensureBowler = (name) => {
    let bw = bowlers.get(name);
    if (!bw) {
      bw = {
        name,
        legalBalls: 0,
        runs: 0,
        wickets: 0,
        wides: 0,
        noballs: 0,
        dots: 0
      };
      bowlers.set(name, bw);
    }
    return bw;
  };
  const fallOfWickets = [];
  const overMap = /* @__PURE__ */ new Map();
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
        bowler: ball.bowler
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
    if (ball.extra_type === "wide") wides += ball.extras;
    if (ball.extra_type === "noball") noballs += ball.extras;
    const bat = ensureBatter(ball.batsman);
    ensureBatter(ball.non_striker);
    bat.runs += ball.runs_off_bat;
    if (ball.extra_type !== "wide") {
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
    if (ball.extra_type === "wide") bw.wides += 1;
    if (ball.extra_type === "noball") bw.noballs += 1;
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
      if (ball.wicket_type !== "run out") {
        bw.wickets += 1;
      }
      const dismissedName = ball.dismissed_player || ball.batsman;
      const dismissedBatter = ensureBatter(dismissedName);
      dismissedBatter.isOut = true;
      dismissedBatter.dismissal = `${ball.wicket_type || "out"} b ${ball.bowler}`;
      fallOfWickets.push({
        wicketNumber: totalWickets,
        score: totalRuns,
        over: ball.display_over,
        player: dismissedName,
        dismissal: dismissedBatter.dismissal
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
  const runRate = legalBalls > 0 ? Number((totalRuns / legalBalls * 6).toFixed(2)) : 0;
  let runsNeeded = null;
  let requiredRunRate = null;
  let statusText = `${match.batting_team} batting`;
  if (match.target_runs !== null) {
    runsNeeded = Math.max(0, match.target_runs - totalRuns);
    if (runsNeeded === 0) {
      statusText = `${match.batting_team} won by ${10 - totalWickets} wickets`;
    } else if (totalWickets >= 10 || legalBalls >= maxLegalBalls) {
      statusText = `${match.bowling_team} won by ${Math.max(1, runsNeeded - 1)} runs`;
    } else {
      requiredRunRate = ballsRemaining > 0 ? Number((runsNeeded / ballsRemaining * 6).toFixed(2)) : null;
      statusText = `${match.batting_team} need ${runsNeeded} runs in ${ballsRemaining} balls`;
    }
  } else if (match.status === "upcoming") {
    statusText = match.toss_note || "Upcoming demo fixture";
  }
  const battingCard = Array.from(batters.values()).map((b) => ({
    ...b,
    strikeRate: b.balls > 0 ? Number((b.runs / b.balls * 100).toFixed(1)) : 0,
    onStrike: !b.isOut && b.name === battingState.striker,
    atCrease: !b.isOut && (b.name === battingState.striker || b.name === battingState.nonStriker)
  }));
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
        atCrease: true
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
        atCrease: true
      });
    }
  }
  const currentBatters = battingCard.filter((b) => b.atCrease).sort((a, b) => Number(b.onStrike) - Number(a.onStrike));
  const bowlingCard = Array.from(bowlers.values()).map((bw) => ({
    name: bw.name,
    overs: formatOvers(bw.legalBalls),
    legalBalls: bw.legalBalls,
    runs: bw.runs,
    wickets: bw.wickets,
    wides: bw.wides,
    noballs: bw.noballs,
    dots: bw.dots,
    economy: bw.legalBalls > 0 ? Number((bw.runs / bw.legalBalls * 6).toFixed(2)) : 0,
    isCurrent: bw.name === battingState.currentBowler
  }));
  const currentBowler = bowlingCard.find((bw) => bw.isCurrent) ?? {
    name: battingState.currentBowler,
    overs: "0.0",
    legalBalls: 0,
    runs: 0,
    wickets: 0,
    wides: 0,
    noballs: 0,
    dots: 0,
    economy: 0,
    isCurrent: true
  };
  const overSummaries = Array.from(overMap.values()).sort((a, b) => a.overNumber - b.overNumber).map((ov) => ({
    overNumber: ov.overNumber,
    runs: ov.runs,
    wickets: ov.wickets,
    boundaries: ov.boundaries,
    extras: ov.extras,
    cumulativeRuns: ov.cumulativeRuns,
    runRate: ov.legalBallsAtEnd > 0 ? Number((ov.cumulativeRuns / ov.legalBallsAtEnd * 6).toFixed(2)) : 0,
    balls: ov.balls,
    bowler: ov.bowler
  }));
  const lastSeq = balls.length > 0 ? balls[balls.length - 1].seq : 0;
  const currentOverNumber = Math.min(match.max_overs, completedOvers + 1);
  const activeOverObj = overMap.get(completedOvers + 1);
  const prevOverObj = completedOvers > 0 ? overMap.get(completedOvers) : void 0;
  const predictionWindow = computePredictionEligibility({
    match,
    legalBalls,
    totalWickets,
    totalRuns,
    lastSeq,
    estimatedBallIntervalSec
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
      statusText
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
      connectedFans: counts.connectedFans
    }
  };
}
function buildLeaderboardEntries(rows) {
  return rows.map((row, idx) => {
    const accuracy = row.total_predictions > 0 ? Number((row.exact_predictions / row.total_predictions * 100).toFixed(1)) : 0;
    return {
      rank: idx + 1,
      userId: row.user_id,
      username: row.username,
      avatarColor: row.avatar_color,
      totalPoints: Number(row.total_points || 0),
      totalPredictions: Number(row.total_predictions || 0),
      exactPredictions: Number(row.exact_predictions || 0),
      adjacentPredictions: Number(row.adjacent_predictions || 0),
      accuracy
    };
  });
}
function computeOverRuns(balls, overNumberOneBased) {
  return balls.filter((b) => b.over_number + 1 === overNumberOneBased).reduce((sum, b) => sum + b.total_runs, 0);
}
function buildDeterministicAskAnswer(question, snapshot) {
  const q = question.toLowerCase();
  if (snapshot.counts.totalDeliveries === 0) {
    return "No deliveries have been recorded for this match yet, so this statistic cannot be determined from available match data.";
  }
  if (q.includes("top scorer") || q.includes("highest run") || q.includes("most runs") || q.includes("leading batter")) {
    const sorted = [...snapshot.battingCard].sort((a, b) => b.runs - a.runs || a.balls - b.balls);
    const top = sorted[0];
    if (!top) return "No batter statistics are recorded in the available match data.";
    return `${top.name} is the top scorer with ${top.runs} runs off ${top.balls} balls (SR ${top.strikeRate}, ${top.fours} fours, ${top.sixes} sixes)${top.isOut ? ` \u2014 ${top.dismissal}` : " (not out)"}.`;
  }
  if (q.includes("wicket")) {
    const fow = snapshot.fallOfWickets.map((w) => `${w.wicketNumber}-${w.score} (${w.player}, ${w.over})`).join(", ");
    return `${snapshot.score.wickets} wicket${snapshot.score.wickets === 1 ? "" : "s"} have fallen so far in ${snapshot.score.overs} overs.${fow ? ` Fall of wickets: ${fow}.` : ""}`;
  }
  if (q.includes("required run rate") || q.includes("rrr")) {
    if (snapshot.score.requiredRunRate === null) {
      return "Required run rate cannot be determined from available match data because there is no active chase target.";
    }
    return `The required run rate is ${snapshot.score.requiredRunRate.toFixed(2)} runs per over (${snapshot.score.runsNeeded} needed from ${snapshot.score.ballsRemaining} balls).`;
  }
  if (q.includes("run rate") || q.includes("crr")) {
    return `The current run rate is ${snapshot.score.runRate.toFixed(2)} runs per over after ${snapshot.score.overs} overs (${snapshot.score.runs}/${snapshot.score.wickets}).`;
  }
  if (q.includes("last over") || q.includes("previous over")) {
    const latest = snapshot.overSummaries.length >= 2 ? snapshot.overSummaries[snapshot.overSummaries.length - 2] : snapshot.overSummaries[snapshot.overSummaries.length - 1];
    if (!latest) return "No completed over data is available yet.";
    return `Over ${latest.overNumber} (bowled by ${latest.bowler}) produced ${latest.runs} runs and ${latest.wickets} wicket${latest.wickets === 1 ? "" : "s"} (${latest.balls.join(" ")}).`;
  }
  if (q.includes("score") || q.includes("how many runs")) {
    return `${snapshot.battingTeam} are ${snapshot.score.runs}/${snapshot.score.wickets} in ${snapshot.score.overs} overs (CRR ${snapshot.score.runRate.toFixed(2)}). ${snapshot.score.statusText}.`;
  }
  if (q.includes("bowler") || q.includes("bowling")) {
    const sorted = [...snapshot.bowlingCard].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy);
    const best = sorted[0];
    if (!best) return "No bowling figures are available yet.";
    return `${best.name} leads the bowling with ${best.wickets}/${best.runs} in ${best.overs} overs (Econ ${best.economy}).`;
  }
  if (q.includes("summarize") || q.includes("summary") || q.includes("innings")) {
    const top = [...snapshot.battingCard].sort((a, b) => b.runs - a.runs)[0];
    const bestBowler = [...snapshot.bowlingCard].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0];
    return `${snapshot.battingTeam} stand at ${snapshot.score.runs}/${snapshot.score.wickets} after ${snapshot.score.overs} overs (CRR ${snapshot.score.runRate.toFixed(2)}). Extras: ${snapshot.score.extras} (${snapshot.score.wides} wd, ${snapshot.score.noballs} nb). Boundaries: ${snapshot.score.fours} fours, ${snapshot.score.sixes} sixes.${top ? ` Top batter: ${top.name} (${top.runs}* off ${top.balls}).` : ""}${bestBowler ? ` Leading bowler: ${bestBowler.name} (${bestBowler.wickets}/${bestBowler.runs}).` : ""} ${snapshot.score.statusText}.`;
  }
  if (q.includes("partnership")) {
    return `The current partnership is worth ${snapshot.score.partnershipRuns} runs off ${snapshot.score.partnershipBalls} balls.`;
  }
  if (q.includes("extra") || q.includes("wide") || q.includes("no ball") || q.includes("no-ball")) {
    return `Extras so far: ${snapshot.score.extras} total (${snapshot.score.wides} wides, ${snapshot.score.noballs} no-balls).`;
  }
  if (q.includes("boundar") || q.includes("four") || q.includes("six")) {
    return `${snapshot.battingTeam} have hit ${snapshot.score.fours} fours and ${snapshot.score.sixes} sixes so far.`;
  }
  return `I cannot determine that specific detail from the available match data. Current match snapshot: ${snapshot.battingTeam} ${snapshot.score.runs}/${snapshot.score.wickets} in ${snapshot.score.overs} overs (CRR ${snapshot.score.runRate.toFixed(2)}). Try asking about top scorer, wickets, run rate, last over, bowlers, boundaries, or an innings summary.`;
}
function formatPredictionSummary(p) {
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
    scoredAt: p.scored_at
  };
}

// server/ai.ts
import { GoogleGenAI } from "@google/genai";
var GEMINI_MODEL = "gemini-helium";
var MODERATION_TIMEOUT_MS = 2500;
var ASK_AI_TIMEOUT_MS = 6e3;
var COMMENTARY_TIMEOUT_MS = 4e3;
var QUOTA_COOLDOWN_MS = 5 * 60 * 1e3;
var AUTH_COOLDOWN_MS = 10 * 60 * 1e3;
function hasConfiguredGeminiKey() {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "MY_GEMINI_API_KEY" && key.length > 10);
}
var cachedClient = null;
var cachedKey = null;
var aiCooldownUntil = 0;
var aiCooldownReason = null;
function getGeminiClient() {
  if (!hasConfiguredGeminiKey()) return null;
  const key = process.env.GEMINI_API_KEY.trim();
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    cachedKey = key;
    aiCooldownUntil = 0;
    aiCooldownReason = null;
  }
  return cachedClient;
}
function isAiInCooldown() {
  if (aiCooldownUntil <= Date.now()) {
    aiCooldownUntil = 0;
    aiCooldownReason = null;
    return false;
  }
  return true;
}
function recordAiError(err) {
  const anyErr = err;
  const status = anyErr?.status;
  const msg = String(anyErr?.message ?? "");
  if (status === 429 || /rate limit|quota|resource_exhausted/i.test(msg)) {
    aiCooldownUntil = Date.now() + QUOTA_COOLDOWN_MS;
    aiCooldownReason = "quota";
    console.warn(`[AI] Rate limit/quota hit (429). Fast fallback active for ${QUOTA_COOLDOWN_MS / 1e3}s.`);
  } else if (status === 401 || status === 403 || /api_key_invalid|permission_denied/i.test(msg)) {
    aiCooldownUntil = Date.now() + AUTH_COOLDOWN_MS;
    aiCooldownReason = "auth";
    console.warn(`[AI] Auth error (${status ?? "unknown"}). Fast fallback active for ${AUTH_COOLDOWN_MS / 1e3}s.`);
  }
}
var TimeoutError = class extends Error {
  constructor(ms) {
    super(`AI request timed out after ${ms}ms`);
    this.name = "TimeoutError";
  }
};
function withTimeout(promise, timeoutMs) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(timeoutMs)), timeoutMs);
  });
  promise.catch((err) => {
    recordAiError(err);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}
function isGeminiConfigured() {
  return hasConfiguredGeminiKey();
}
function getAiRuntimeStatus() {
  const configured = hasConfiguredGeminiKey();
  const cooldownActive = isAiInCooldown();
  return {
    configured,
    cooldownActive,
    reason: cooldownActive ? aiCooldownReason : null,
    retryAfterSec: cooldownActive ? Math.max(1, Math.ceil((aiCooldownUntil - Date.now()) / 1e3)) : 0
  };
}
function buildFallbackCommentary(ball, scoreStr) {
  if (ball.is_wicket === 1) {
    return `[Fallback commentary] OUT! ${ball.dismissed_player || ball.batsman} is ${ball.wicket_type || "dismissed"} off ${ball.bowler} at ${ball.display_over} (${scoreStr}).`;
  }
  if (ball.extra_type === "wide") {
    return `[Fallback commentary] Wide ball from ${ball.bowler}, extra run conceded (${scoreStr}).`;
  }
  if (ball.extra_type === "noball") {
    return `[Fallback commentary] No-ball! ${ball.bowler} oversteps, ${ball.total_runs} run${ball.total_runs === 1 ? "" : "s"} added (${scoreStr}).`;
  }
  if (ball.runs_off_bat === 6) {
    return `[Fallback commentary] SIX! ${ball.batsman} launches ${ball.bowler} over the ropes at ${ball.display_over} (${scoreStr}).`;
  }
  if (ball.runs_off_bat === 4) {
    return `[Fallback commentary] FOUR! ${ball.batsman} finds the boundary off ${ball.bowler} (${scoreStr}).`;
  }
  if (ball.runs_off_bat === 0) {
    return `[Fallback commentary] Dot ball. Good tight delivery from ${ball.bowler} to ${ball.batsman} (${scoreStr}).`;
  }
  return `[Fallback commentary] ${ball.batsman} works ${ball.bowler} for ${ball.runs_off_bat} run${ball.runs_off_bat === 1 ? "" : "s"} at ${ball.display_over} (${scoreStr}).`;
}
async function generateBallCommentary(ball, scoreStr) {
  const client = getGeminiClient();
  if (!client || isAiInCooldown()) {
    return {
      text: buildFallbackCommentary(ball, scoreStr),
      source: "fallback"
    };
  }
  try {
    const facts = JSON.stringify({
      over: ball.display_over,
      batter: ball.batsman,
      bowler: ball.bowler,
      runs_off_bat: ball.runs_off_bat,
      extras: ball.extras,
      extra_type: ball.extra_type,
      is_wicket: ball.is_wicket === 1,
      wicket_type: ball.wicket_type,
      dismissed_player: ball.dismissed_player,
      score_after_ball: scoreStr
    });
    const interaction = await withTimeout(
      client.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: "You are a crisp, energetic international cricket broadcaster. Write exactly one short commentary sentence (max 18 words) using ONLY the factual JSON ball data provided. Do not invent shot locations, fielders, speeds, or player history not in the JSON.",
        input: `Ball facts: ${facts}`,
        generation_config: {
          thinking_level: "minimal"
        },
        store: false
      }),
      COMMENTARY_TIMEOUT_MS
    );
    const text = interaction.output_text?.trim();
    if (!text) {
      return {
        text: buildFallbackCommentary(ball, scoreStr),
        source: "fallback"
      };
    }
    return {
      text: text.replace(/^["']|["']$/g, "").slice(0, 220),
      source: "gemini"
    };
  } catch (err) {
    recordAiError(err);
    return {
      text: buildFallbackCommentary(ball, scoreStr),
      source: "fallback"
    };
  }
}
async function answerMatchQuestion(question, snapshot, recentBalls) {
  const client = getGeminiClient();
  if (!client) {
    return {
      answer: buildDeterministicAskAnswer(question, snapshot),
      source: "db-query-fallback",
      model: null,
      notice: "Live AI model is not configured on the server; computed directly from stored SQLite match records."
    };
  }
  if (isAiInCooldown()) {
    return {
      answer: buildDeterministicAskAnswer(question, snapshot),
      source: "db-query-fallback",
      model: null,
      notice: aiCooldownReason === "quota" ? "Gemini API quota is currently exhausted (429); answered instantly from stored SQLite match data." : "Gemini API key authentication failed; answered instantly from stored SQLite match data."
    };
  }
  try {
    const context = {
      match: `${snapshot.title} (${snapshot.format}, ${snapshot.venue}, status=${snapshot.status}, target=${snapshot.targetRuns ?? "none"})`,
      battingTeam: snapshot.battingTeam,
      bowlingTeam: snapshot.bowlingTeam,
      score: {
        runs: snapshot.score.runs,
        wickets: snapshot.score.wickets,
        overs: snapshot.score.overs,
        runRate: snapshot.score.runRate,
        requiredRunRate: snapshot.score.requiredRunRate,
        runsNeeded: snapshot.score.runsNeeded,
        ballsRemaining: snapshot.score.ballsRemaining,
        extras: snapshot.score.extras,
        wides: snapshot.score.wides,
        noballs: snapshot.score.noballs,
        fours: snapshot.score.fours,
        sixes: snapshot.score.sixes,
        partnershipRuns: snapshot.score.partnershipRuns,
        partnershipBalls: snapshot.score.partnershipBalls,
        lastOverRuns: snapshot.score.lastOverRuns,
        statusText: snapshot.score.statusText
      },
      battingCard: snapshot.battingCard.map((b) => ({
        name: b.name,
        r: b.runs,
        b: b.balls,
        f4: b.fours,
        s6: b.sixes,
        sr: b.strikeRate,
        out: b.isOut ? b.dismissal : false
      })),
      bowlingCard: snapshot.bowlingCard.map((bw) => ({
        name: bw.name,
        o: bw.overs,
        r: bw.runs,
        w: bw.wickets,
        econ: bw.economy
      })),
      fow: snapshot.fallOfWickets.map((w) => `${w.wicketNumber}-${w.score} (${w.player}, ${w.over})`),
      recentOvers: snapshot.overSummaries.slice(-4).map((ov) => ({
        ov: ov.overNumber,
        runs: ov.runs,
        wkts: ov.wickets,
        balls: ov.balls.join(" "),
        bowler: ov.bowler
      })),
      lastBalls: recentBalls.slice(-8).map((b) => `${b.display_over} ${b.bowler}->${b.batsman}: ${b.event_label}`)
    };
    const interaction = await withTimeout(
      client.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: `You are "Ask the Match", KRIKBUZZ LIVE's grounded cricket analyst. Answer concisely in 1-3 short sentences using ONLY the provided SQLite match JSON. Never invent stats, players, or events absent from the JSON. If the fact is missing, state: "That cannot be determined from the available match data."`,
        input: `DATA:
${JSON.stringify(context)}
QUESTION: ${question}`,
        generation_config: {
          thinking_level: "minimal"
        },
        store: false
      }),
      ASK_AI_TIMEOUT_MS
    );
    const text = interaction.output_text?.trim();
    if (!text) {
      return {
        answer: buildDeterministicAskAnswer(question, snapshot),
        source: "db-query-fallback",
        model: null,
        notice: "Answered from stored SQLite match data because the AI response was empty."
      };
    }
    return {
      answer: text,
      source: "gemini",
      model: GEMINI_MODEL
    };
  } catch (err) {
    recordAiError(err);
    const timedOut = err instanceof TimeoutError;
    return {
      answer: buildDeterministicAskAnswer(question, snapshot),
      source: "db-query-fallback",
      model: null,
      notice: timedOut ? "AI response timed out; answered instantly from stored SQLite match data." : aiCooldownReason === "quota" ? "Gemini API quota is currently exhausted (429); answered instantly from stored SQLite match data." : "Answered from stored SQLite match data due to a temporary AI service error."
    };
  }
}
var ABUSIVE_PATTERNS = [
  /\b(fuck|fucking|fucked|fucker|shit|shitty|bitch|asshole|bastard|idiot|moron|retard|slut|whore|cunt|dick|prick|motherfucker)\b/i,
  /\b(kill yourself|kys|die in a fire|hate you all|go die)\b/i,
  /\b(nigger|faggot|chink|spic|kike)\b/i
];
function deterministicModeration(message) {
  for (const pattern of ABUSIVE_PATTERNS) {
    if (pattern.test(message)) {
      return {
        allowed: false,
        reason: "Message contains abusive, hateful, or harassing language."
      };
    }
  }
  const letters = message.replace(/[^A-Za-z]/g, "").length;
  const upperRatio = message.length > 12 && letters > 0 ? message.replace(/[^A-Z]/g, "").length / letters : 0;
  if (/(.)\1{9,}/.test(message) || upperRatio > 0.92 && message.length > 24) {
    return {
      allowed: false,
      reason: "Message flagged as excessive spam or shouting."
    };
  }
  return { allowed: true, reason: "clean" };
}
async function moderateChatMessage(message) {
  const quick = deterministicModeration(message);
  if (!quick.allowed) {
    return { ...quick, provider: "rule-based-fallback" };
  }
  const client = getGeminiClient();
  if (!client || isAiInCooldown()) {
    return { allowed: true, reason: "clean", provider: "rule-based-fallback" };
  }
  try {
    const interaction = await withTimeout(
      client.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: "You moderate a live sports fan chat room. Friendly rivalry, excitement, and banter are allowed. Reject profanity, slurs, harassment, threats, hate speech, or spam links. Respond strictly with the requested JSON schema.",
        input: `Evaluate this fan chat message: ${JSON.stringify(message)}`,
        generation_config: {
          thinking_level: "minimal"
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              allowed: { type: "boolean" },
              reason: { type: "string" }
            },
            required: ["allowed", "reason"]
          }
        },
        store: false
      }),
      MODERATION_TIMEOUT_MS
    );
    const raw = interaction.output_text?.trim();
    if (!raw) {
      return { allowed: true, reason: "clean", provider: "rule-based-fallback" };
    }
    const parsed = JSON.parse(raw);
    return {
      allowed: Boolean(parsed.allowed),
      reason: typeof parsed.reason === "string" && parsed.reason.trim() ? parsed.reason.trim() : "Flagged by moderation",
      provider: "gemini"
    };
  } catch (err) {
    recordAiError(err);
    return { allowed: true, reason: "clean", provider: "rule-based-fallback" };
  }
}

// server/ws.ts
import { WebSocket, WebSocketServer } from "ws";
function serializeBall(ball) {
  return {
    id: ball.id,
    matchId: ball.match_id,
    seq: ball.seq,
    overNumber: ball.over_number,
    ballInOver: ball.ball_in_over,
    displayOver: ball.display_over,
    innings: ball.innings,
    batsman: ball.batsman,
    nonStriker: ball.non_striker,
    bowler: ball.bowler,
    runsOffBat: ball.runs_off_bat,
    extras: ball.extras,
    extraType: ball.extra_type,
    totalRuns: ball.total_runs,
    isLegal: ball.is_legal === 1,
    isWicket: ball.is_wicket === 1,
    wicketType: ball.wicket_type,
    dismissedPlayer: ball.dismissed_player,
    commentary: ball.commentary,
    commentarySource: ball.commentary_source,
    eventLabel: ball.event_label,
    createdAt: ball.created_at
  };
}
var MatchRealtimeHub = class {
  constructor() {
    this.wss = null;
    this.clients = /* @__PURE__ */ new Map();
  }
  attach(server) {
    this.wss = new WebSocketServer({ noServer: true });
    server.on("upgrade", (req, socket, head) => {
      try {
        const reqUrl = new URL(req.url || "/", "http://localhost");
        if (reqUrl.pathname !== "/ws") {
          socket.destroy();
          return;
        }
        const matchId = reqUrl.searchParams.get("matchId")?.trim() || "demo";
        const sinceRaw = Number(reqUrl.searchParams.get("since") ?? "0");
        const since = Number.isFinite(sinceRaw) && sinceRaw >= 0 ? Math.floor(sinceRaw) : 0;
        this.wss.handleUpgrade(req, socket, head, (ws) => {
          this.handleConnection(ws, matchId, since);
        });
      } catch {
        socket.destroy();
      }
    });
  }
  handleConnection(ws, matchId, since) {
    const matchRow = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId);
    if (!matchRow) {
      ws.send(JSON.stringify({ type: "error", error: `Match "${matchId}" not found.` }));
      ws.close(1008, "Match not found");
      return;
    }
    const entry = {
      ws,
      matchId,
      replaying: true,
      highestSentSeq: since,
      buffer: []
    };
    if (!this.clients.has(matchId)) {
      this.clients.set(matchId, /* @__PURE__ */ new Set());
    }
    this.clients.get(matchId).add(entry);
    const missedBalls = db.prepare("SELECT * FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC").all(matchId, since);
    this.safeSend(
      ws,
      JSON.stringify({
        type: "connected",
        matchId,
        since,
        missedCount: missedBalls.length,
        connectedFans: this.getConnectedCount(matchId)
      })
    );
    for (const ball of missedBalls) {
      const payload = JSON.stringify({
        type: "ball",
        matchId,
        seq: ball.seq,
        ball: serializeBall(ball),
        commentary: ball.commentary,
        commentarySource: ball.commentary_source,
        replayed: true
      });
      this.safeSend(ws, payload);
      if (ball.seq > entry.highestSentSeq) {
        entry.highestSentSeq = ball.seq;
      }
    }
    const allBallsForSnapshot = db.prepare("SELECT * FROM balls WHERE match_id = ? ORDER BY seq ASC").all(matchId);
    const snapshot = buildMatchSnapshot(matchRow, allBallsForSnapshot, {
      totalPredictions: 0,
      totalChatMessages: 0,
      connectedFans: this.getConnectedCount(matchId)
    });
    this.safeSend(
      ws,
      JSON.stringify({
        type: "replay_complete",
        matchId,
        lastSeq: entry.highestSentSeq,
        status: snapshot.status,
        score: snapshot.score,
        currentBatters: snapshot.currentBatters,
        currentBowler: snapshot.currentBowler,
        predictionWindow: snapshot.predictionWindow
      })
    );
    const buffered = entry.buffer;
    entry.buffer = [];
    for (const item of buffered) {
      if (typeof item.seq === "number" && item.seq <= entry.highestSentSeq) {
        continue;
      }
      this.safeSend(ws, item.payload);
      if (typeof item.seq === "number" && item.seq > entry.highestSentSeq) {
        entry.highestSentSeq = item.seq;
      }
    }
    entry.replaying = false;
    this.broadcastPresence(matchId);
    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (msg?.type === "ping") {
          this.safeSend(ws, JSON.stringify({ type: "pong", ts: Date.now() }));
        }
      } catch {
      }
    });
    ws.on("close", () => {
      const set = this.clients.get(matchId);
      if (set) {
        set.delete(entry);
        if (set.size === 0) this.clients.delete(matchId);
      }
      this.broadcastPresence(matchId);
    });
    ws.on("error", () => {
      const set = this.clients.get(matchId);
      if (set) {
        set.delete(entry);
        if (set.size === 0) this.clients.delete(matchId);
      }
    });
  }
  safeSend(ws, payload) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
  getConnectedCount(matchId) {
    return this.clients.get(matchId)?.size ?? 0;
  }
  getTotalConnected() {
    let total = 0;
    for (const set of this.clients.values()) {
      total += set.size;
    }
    return total;
  }
  broadcastPresence(matchId) {
    this.broadcast(matchId, {
      type: "presence",
      matchId,
      connectedFans: this.getConnectedCount(matchId)
    });
  }
  broadcast(matchId, data, seq) {
    const set = this.clients.get(matchId);
    if (!set || set.size === 0) return;
    const payload = JSON.stringify(data);
    for (const entry of set) {
      if (entry.replaying) {
        entry.buffer.push({ seq, payload });
      } else {
        if (typeof seq === "number" && seq <= entry.highestSentSeq) {
          continue;
        }
        this.safeSend(entry.ws, payload);
        if (typeof seq === "number" && seq > entry.highestSentSeq) {
          entry.highestSentSeq = seq;
        }
      }
    }
  }
  broadcastBall(ball, snapshot) {
    this.broadcast(
      ball.match_id,
      {
        type: "ball",
        matchId: ball.match_id,
        seq: ball.seq,
        ball: serializeBall(ball),
        commentary: ball.commentary,
        commentarySource: ball.commentary_source,
        replayed: false,
        score: snapshot.score,
        currentBatters: snapshot.currentBatters,
        currentBowler: snapshot.currentBowler,
        predictionWindow: snapshot.predictionWindow,
        status: snapshot.status
      },
      ball.seq
    );
  }
  broadcastCommentaryUpdate(matchId, seq, commentary, commentarySource) {
    this.broadcast(matchId, {
      type: "commentary_update",
      matchId,
      seq,
      commentary,
      commentarySource
    });
  }
  broadcastNotification(notification) {
    this.broadcast(notification.match_id, {
      type: "notification",
      matchId: notification.match_id,
      notification
    });
  }
};
var realtimeHub = new MatchRealtimeHub();

// server/simulator.ts
var SIMULATOR_INTERVAL_MS = 2800;
var WICKET_TYPES = ["caught", "bowled", "lbw", "caught behind"];
function pickDeliveryOutcome() {
  const r = Math.random();
  if (r < 0.05) {
    return {
      runsOffBat: 0,
      extras: 1,
      extraType: "wide",
      isLegal: false,
      isWicket: false,
      wicketType: null,
      eventLabel: "WD"
    };
  }
  if (r < 0.085) {
    const batRuns = Math.random() < 0.4 ? 1 : 0;
    return {
      runsOffBat: batRuns,
      extras: 1,
      extraType: "noball",
      isLegal: false,
      isWicket: false,
      wicketType: null,
      eventLabel: "NB"
    };
  }
  if (r < 0.14) {
    const wicketType = WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)];
    return {
      runsOffBat: 0,
      extras: 0,
      extraType: "none",
      isLegal: true,
      isWicket: true,
      wicketType,
      eventLabel: "W"
    };
  }
  if (r < 0.4) {
    return {
      runsOffBat: 0,
      extras: 0,
      extraType: "none",
      isLegal: true,
      isWicket: false,
      wicketType: null,
      eventLabel: "0"
    };
  }
  if (r < 0.69) {
    return {
      runsOffBat: 1,
      extras: 0,
      extraType: "none",
      isLegal: true,
      isWicket: false,
      wicketType: null,
      eventLabel: "1"
    };
  }
  if (r < 0.8) {
    return {
      runsOffBat: 2,
      extras: 0,
      extraType: "none",
      isLegal: true,
      isWicket: false,
      wicketType: null,
      eventLabel: "2"
    };
  }
  if (r < 0.82) {
    return {
      runsOffBat: 3,
      extras: 0,
      extraType: "none",
      isLegal: true,
      isWicket: false,
      wicketType: null,
      eventLabel: "3"
    };
  }
  if (r < 0.935) {
    return {
      runsOffBat: 4,
      extras: 0,
      extraType: "none",
      isLegal: true,
      isWicket: false,
      wicketType: null,
      eventLabel: "4"
    };
  }
  return {
    runsOffBat: 6,
    extras: 0,
    extraType: "none",
    isLegal: true,
    isWicket: false,
    wicketType: null,
    eventLabel: "6"
  };
}
function getMatchSnapshotWithBalls(matchId) {
  const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId);
  if (!match) return null;
  const balls = db.prepare("SELECT * FROM balls WHERE match_id = ? ORDER BY seq ASC").all(matchId);
  return {
    balls,
    snapshot: buildMatchSnapshot(
      match,
      balls,
      {
        totalPredictions: 0,
        totalChatMessages: 0,
        connectedFans: realtimeHub.getConnectedCount(matchId)
      },
      SIMULATOR_INTERVAL_MS / 1e3
    )
  };
}
function getMatchSnapshotById(matchId) {
  const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId);
  if (!match) return null;
  const balls = db.prepare("SELECT * FROM balls WHERE match_id = ? ORDER BY seq ASC").all(matchId);
  const predRow = db.prepare("SELECT COUNT(*) AS cnt FROM predictions WHERE match_id = ?").get(matchId);
  const chatRow = db.prepare("SELECT COUNT(*) AS cnt FROM chat_messages WHERE match_id = ?").get(matchId);
  return buildMatchSnapshot(
    match,
    balls,
    {
      totalPredictions: predRow.cnt,
      totalChatMessages: chatRow.cnt,
      connectedFans: realtimeHub.getConnectedCount(matchId)
    },
    SIMULATOR_INTERVAL_MS / 1e3
  );
}
function insertNotification(matchId, userId, type, title, body) {
  const info = db.prepare(
    "INSERT INTO notifications (match_id, user_id, type, title, body) VALUES (?, ?, ?, ?, ?)"
  ).run(matchId, userId, type, title, body);
  return db.prepare("SELECT * FROM notifications WHERE id = ?").get(info.lastInsertRowid);
}
var MatchSimulatorService = class {
  constructor() {
    this.timers = /* @__PURE__ */ new Map();
    this.aiCommentaryInFlight = false;
  }
  bootstrap() {
    const demoCount = db.prepare("SELECT COUNT(*) AS cnt FROM balls WHERE match_id = ?").get("demo");
    if (demoCount.cnt === 0) {
      for (let i = 0; i < 6; i++) {
        this.generateNextBall("demo", { skipAsyncAi: true, skipBroadcast: true });
      }
      insertNotification(
        "demo",
        null,
        "match",
        "Match Live \xB7 India vs Australia",
        "Demo simulation is underway at M. Chinnaswamy Stadium. Open Predictions to call the next eligible over."
      );
    }
    const runningMatches = db.prepare("SELECT id FROM matches WHERE simulator_running = 1 AND status = 'live'").all();
    for (const row of runningMatches) {
      const started = this.start(row.id);
      if (started) {
        console.log(`[Simulator] Active for match "${row.id}" every ${SIMULATOR_INTERVAL_MS}ms`);
      }
    }
  }
  isRunning(matchId) {
    return this.timers.has(matchId);
  }
  start(matchId) {
    const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId);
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
      type: "simulator_status",
      matchId,
      running: true
    });
    return true;
  }
  stop(matchId) {
    const timer = this.timers.get(matchId);
    if (timer) {
      clearInterval(timer);
      this.timers.delete(matchId);
    }
    db.prepare("UPDATE matches SET simulator_running = 0 WHERE id = ?").run(matchId);
    realtimeHub.broadcast(matchId, {
      type: "simulator_status",
      matchId,
      running: false
    });
    return true;
  }
  reset(matchId) {
    const wasRunning = this.isRunning(matchId);
    this.stop(matchId);
    const tx = db.transaction(() => {
      db.prepare("DELETE FROM balls WHERE match_id = ?").run(matchId);
      db.prepare("DELETE FROM predictions WHERE match_id = ?").run(matchId);
      db.prepare("DELETE FROM notifications WHERE match_id = ?").run(matchId);
      db.prepare("UPDATE matches SET status = 'live', simulator_running = ? WHERE id = ?").run(
        wasRunning ? 1 : 0,
        matchId
      );
    });
    tx();
    insertNotification(
      matchId,
      null,
      "match",
      "Innings Restarted",
      "Demo match scoreboard and ball-by-ball feed have been reset for a fresh simulation."
    );
    realtimeHub.broadcast(matchId, {
      type: "match_reset",
      matchId
    });
    if (wasRunning) {
      this.start(matchId);
    }
    return getMatchSnapshotById(matchId);
  }
  generateNextBall(matchId, opts) {
    const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId);
    if (!match) return null;
    const existingBalls = db.prepare("SELECT * FROM balls WHERE match_id = ? ORDER BY seq ASC").all(matchId);
    const state = deriveBattingState(existingBalls);
    const maxLegalBalls = match.max_overs * 6;
    const targetReached = match.target_runs !== null && state.runs >= match.target_runs;
    const inningsEnded = state.wickets >= 10 || state.legalBalls >= maxLegalBalls || targetReached;
    if (inningsEnded) {
      if (matchId === "demo" && !opts?.skipBroadcast) {
        const resultMsg = targetReached ? `${match.batting_team} chased down ${match.target_runs} (${state.runs}/${state.wickets}). Starting fresh innings simulation.` : `Innings finished at ${state.runs}/${state.wickets} (${Math.floor(state.legalBalls / 6)}.${state.legalBalls % 6}). Starting fresh innings simulation.`;
        const notif = insertNotification(matchId, null, "match", "Innings Complete", resultMsg);
        realtimeHub.broadcastNotification(notif);
        this.reset(matchId);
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
    const ballInOver = outcome.isLegal ? (legalBallsAfter - 1) % 6 + 1 : state.legalBalls % 6;
    const displayOver = outcome.isLegal ? `${overNumber}.${ballInOver}` : `${overNumber}.${state.legalBalls % 6}`;
    const totalRuns = outcome.runsOffBat + outcome.extras;
    const newRuns = state.runs + totalRuns;
    const newWickets = state.wickets + (outcome.isWicket ? 1 : 0);
    const scoreStr = `${newRuns}/${newWickets}`;
    const tempBall = {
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
      commentary: "",
      commentary_source: "fallback",
      event_label: outcome.eventLabel,
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    const initialCommentary = buildFallbackCommentary(tempBall, scoreStr);
    const insertInfo = db.prepare(`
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
      `).run({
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
      commentary_source: "fallback",
      event_label: tempBall.event_label
    });
    const savedBall = db.prepare("SELECT * FROM balls WHERE id = ?").get(insertInfo.lastInsertRowid);
    const allBallsAfter = [...existingBalls, savedBall];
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
          "wicket",
          `WICKET! ${savedBall.dismissed_player}`,
          `${savedBall.wicket_type} b ${savedBall.bowler} at ${savedBall.display_over} \xB7 Score ${scoreStr}`
        );
        realtimeHub.broadcastNotification(notif);
      } else if (savedBall.runs_off_bat === 6 || savedBall.runs_off_bat === 4) {
        const notif = insertNotification(
          matchId,
          null,
          "boundary",
          savedBall.runs_off_bat === 6 ? `SIX by ${savedBall.batsman}` : `FOUR by ${savedBall.batsman}`,
          `Off ${savedBall.bowler} at ${savedBall.display_over} \xB7 Score ${scoreStr}`
        );
        realtimeHub.broadcastNotification(notif);
      }
    }
    const isKeyMoment = savedBall.is_wicket === 1 || savedBall.runs_off_bat === 6 || savedBall.runs_off_bat === 4 || outcome.isLegal && legalBallsAfter % 6 === 0;
    if (!opts?.skipAsyncAi && isKeyMoment && !this.aiCommentaryInFlight) {
      this.aiCommentaryInFlight = true;
      void generateBallCommentary(savedBall, scoreStr).then((res) => {
        if (res.source === "gemini") {
          db.prepare(
            "UPDATE balls SET commentary = ?, commentary_source = ? WHERE match_id = ? AND seq = ?"
          ).run(res.text, res.source, matchId, seq);
          realtimeHub.broadcastCommentaryUpdate(matchId, seq, res.text, res.source);
        }
      }).finally(() => {
        this.aiCommentaryInFlight = false;
      });
    }
    return savedBall;
  }
  scoreCompletedOver(matchId, overNumberOneBased, allBalls) {
    const pending = db.prepare(
      "SELECT * FROM predictions WHERE match_id = ? AND over_number = ? AND status = 'pending'"
    ).all(matchId, overNumberOneBased);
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
          "prediction",
          `Over ${overNumberOneBased} Result: ${points} pts`,
          `Actual: ${actualRuns} runs (${actualBucket}) \xB7 Your pick: ${pred.predicted_bucket}`
        );
      }
    });
    tx();
    realtimeHub.broadcast(matchId, {
      type: "prediction_scored",
      matchId,
      overNumber: overNumberOneBased,
      actualRuns
    });
    realtimeHub.broadcast(matchId, {
      type: "leaderboard_update",
      matchId
    });
  }
};
var simulator = new MatchSimulatorService();

// server/routes.ts
var apiRouter = Router();
var CHAT_LIMIT_COUNT = 5;
var CHAT_LIMIT_WINDOW_MS = 1e4;
var chatTimestamps = /* @__PURE__ */ new Map();
function checkChatRateLimit(userId) {
  const now = Date.now();
  const prev = chatTimestamps.get(userId) ?? [];
  const active = prev.filter((ts) => now - ts < CHAT_LIMIT_WINDOW_MS);
  if (active.length >= CHAT_LIMIT_COUNT) {
    const oldest = active[0];
    const retryAfterSec = Math.max(1, Math.ceil((CHAT_LIMIT_WINDOW_MS - (now - oldest)) / 1e3));
    chatTimestamps.set(userId, active);
    return { allowed: false, retryAfterSec };
  }
  active.push(now);
  chatTimestamps.set(userId, active);
  return { allowed: true, retryAfterSec: 0 };
}
function getLeaderboardForMatch(matchId) {
  const rows = db.prepare(`
      SELECT
        u.id AS user_id,
        u.username,
        u.avatar_color,
        COALESCE(SUM(CASE WHEN p.status = 'scored' THEN p.points_awarded ELSE 0 END), 0) AS total_points,
        SUM(CASE WHEN p.status = 'scored' THEN 1 ELSE 0 END) AS total_predictions,
        SUM(CASE WHEN p.status = 'scored' AND p.points_awarded = 10 THEN 1 ELSE 0 END) AS exact_predictions,
        SUM(CASE WHEN p.status = 'scored' AND p.points_awarded = 3 THEN 1 ELSE 0 END) AS adjacent_predictions
      FROM users u
      INNER JOIN predictions p ON p.user_id = u.id AND p.match_id = ?
      GROUP BY u.id
      HAVING total_predictions > 0 OR COUNT(p.id) > 0
      ORDER BY total_points DESC, exact_predictions DESC, u.username ASC
      LIMIT 50
    `).all(matchId);
  return buildLeaderboardEntries(rows);
}
apiRouter.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});
apiRouter.get("/meta", (_req, res) => {
  const adminCount = db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'").get();
  const aiStatus = getAiRuntimeStatus();
  res.json({
    aiConfigured: aiStatus.configured,
    aiCooldownActive: aiStatus.cooldownActive,
    aiCooldownReason: aiStatus.reason,
    adminClaimAvailable: !process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim() && adminCount.cnt === 0,
    adminPasscodeConfigured: Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim()),
    simulatorIntervalMs: 2800,
    connectedFans: realtimeHub.getTotalConnected()
  });
});
apiRouter.post("/auth/signup", async (req, res) => {
  try {
    const username = String(req.body?.username ?? "").trim();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    if (username.length < 2 || username.length > 24 || !/^[a-zA-Z0-9_.-]+$/.test(username)) {
      res.status(400).json({
        error: "Username must be 2\u201324 characters using letters, numbers, dot, dash, or underscore."
      });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Please provide a valid email address." });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: "Password must be at least 8 characters long." });
      return;
    }
    const existing = db.prepare("SELECT id FROM users WHERE email = ? OR username = ?").get(email, username);
    if (existing) {
      res.status(409).json({ error: "An account with that email or username already exists." });
      return;
    }
    const passwordHash = await hashPassword(password);
    const avatarColor = pickAvatarColor(username);
    const info = db.prepare(
      "INSERT INTO users (username, email, password_hash, role, avatar_color) VALUES (?, ?, ?, 'fan', ?)"
    ).run(username, email, passwordHash, avatarColor);
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(info.lastInsertRowid);
    const token = signToken(user);
    res.status(201).json({
      token,
      user: toPublicUser(user)
    });
  } catch (err) {
    console.error("[Auth Signup Error]", err);
    res.status(500).json({ error: "Unable to create account right now." });
  }
});
apiRouter.post("/auth/login", async (req, res) => {
  try {
    const emailOrUser = String(req.body?.email ?? req.body?.identifier ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    if (!emailOrUser || !password) {
      res.status(400).json({ error: "Email/username and password are required." });
      return;
    }
    const user = db.prepare("SELECT * FROM users WHERE lower(email) = ? OR lower(username) = ?").get(emailOrUser, emailOrUser);
    if (!user) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }
    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }
    const token = signToken(user);
    res.json({
      token,
      user: toPublicUser(user)
    });
  } catch (err) {
    console.error("[Auth Login Error]", err);
    res.status(500).json({ error: "Unable to sign in right now." });
  }
});
apiRouter.get("/auth/me", requireAuth, (req, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.sub);
  if (!user) {
    res.status(401).json({ error: "User account not found." });
    return;
  }
  res.json({ user: toPublicUser(user) });
});
apiRouter.post("/auth/admin-claim", requireAuth, (req, res) => {
  const envPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
  const suppliedPasscode = String(req.body?.passcode ?? "");
  if (envPasscode) {
    if (!suppliedPasscode || !safeComparePasscode(suppliedPasscode, envPasscode)) {
      res.status(403).json({ error: "Invalid admin passcode." });
      return;
    }
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(req.user.sub);
    const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.sub);
    res.json({ token: signToken(updated), user: toPublicUser(updated) });
    return;
  }
  const claimTx = db.transaction(() => {
    const adminRow = db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'").get();
    if (adminRow.cnt > 0) {
      return null;
    }
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(req.user.sub);
    return db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.sub);
  });
  const claimed = claimTx();
  if (!claimed) {
    res.status(403).json({ error: "An admin account has already been claimed for this instance." });
    return;
  }
  res.json({ token: signToken(claimed), user: toPublicUser(claimed) });
});
apiRouter.get("/matches", (_req, res) => {
  const rows = db.prepare("SELECT * FROM matches ORDER BY CASE status WHEN 'live' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END, id ASC").all();
  const snapshots = rows.map((r) => getMatchSnapshotById(r.id)).filter((s) => s !== null);
  res.json({ matches: snapshots });
});
apiRouter.get("/matches/:id", (req, res) => {
  const snapshot = getMatchSnapshotById(req.params.id);
  if (!snapshot) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  res.json({ match: snapshot });
});
apiRouter.get("/matches/:id/balls", (req, res) => {
  const match = db.prepare("SELECT id FROM matches WHERE id = ?").get(req.params.id);
  if (!match) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  const sinceRaw = Number(req.query.since ?? "0");
  const since = Number.isFinite(sinceRaw) && sinceRaw >= 0 ? Math.floor(sinceRaw) : 0;
  const balls = db.prepare("SELECT * FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC").all(req.params.id, since);
  const latestSeq = balls.length > 0 ? balls[balls.length - 1].seq : since;
  res.json({
    matchId: req.params.id,
    since,
    lastSeq: latestSeq,
    count: balls.length,
    balls: balls.map(serializeBall)
  });
});
apiRouter.get("/matches/:id/predictions/eligibility", (req, res) => {
  const data = getMatchSnapshotWithBalls(req.params.id);
  if (!data) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  res.json({
    matchId: req.params.id,
    eligibility: data.snapshot.predictionWindow,
    predictionWindow: data.snapshot.predictionWindow
  });
});
apiRouter.get("/matches/:id/predictions", requireAuth, (req, res) => {
  const data = getMatchSnapshotWithBalls(req.params.id);
  if (!data) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  const { snapshot } = data;
  const mine = db.prepare("SELECT * FROM predictions WHERE match_id = ? AND user_id = ? ORDER BY over_number DESC").all(req.params.id, req.user.sub);
  const totalPoints = mine.reduce((sum, p) => sum + (p.points_awarded ?? 0), 0);
  const scored = mine.filter((p) => p.status === "scored");
  const exact = scored.filter((p) => p.points_awarded === 10).length;
  const adjacent = scored.filter((p) => p.points_awarded === 3).length;
  const accuracy = scored.length > 0 ? Number((exact / scored.length * 100).toFixed(1)) : 0;
  res.json({
    matchId: req.params.id,
    eligibility: snapshot.predictionWindow,
    predictionWindow: snapshot.predictionWindow,
    predictions: mine.map(formatPredictionSummary),
    stats: {
      totalPoints,
      totalPredictions: mine.length,
      scoredPredictions: scored.length,
      exactPredictions: exact,
      adjacentPredictions: adjacent,
      accuracy
    }
  });
});
apiRouter.post("/matches/:id/predictions", requireAuth, (req, res) => {
  const matchId = req.params.id;
  const data = getMatchSnapshotWithBalls(matchId);
  if (!data) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  const { snapshot } = data;
  const eligibility = snapshot.predictionWindow;
  const bucket = String(req.body?.bucket ?? req.body?.predictedBucket ?? "").trim();
  const rawOver = req.body?.overNumber;
  const requestedOver = Number(rawOver);
  if (bucket !== "0-5" && bucket !== "6-10" && bucket !== "11+") {
    res.status(400).json({
      error: 'Prediction bucket must be one of "0-5", "6-10", or "11+".',
      eligibility
    });
    return;
  }
  if (!eligibility.isOpen || eligibility.targetOver === null) {
    res.status(409).json({
      error: eligibility.reason || "No eligible over is currently open for predictions.",
      eligibility
    });
    return;
  }
  if (!Number.isInteger(requestedOver) || requestedOver <= 0 || requestedOver > snapshot.maxOvers) {
    res.status(400).json({
      error: `Invalid over number. Eligible over is Over ${eligibility.targetOver}.`,
      eligibility
    });
    return;
  }
  if (requestedOver <= eligibility.currentOverNumber) {
    res.status(409).json({
      error: `Over ${requestedOver} has already started and is locked. Predict Over ${eligibility.targetOver}.`,
      eligibility
    });
    return;
  }
  if (requestedOver !== eligibility.targetOver) {
    res.status(409).json({
      error: `Predictions are open for Over ${eligibility.targetOver} only.`,
      eligibility
    });
    return;
  }
  const existing = db.prepare("SELECT id FROM predictions WHERE match_id = ? AND user_id = ? AND over_number = ?").get(matchId, req.user.sub, requestedOver);
  if (existing) {
    res.status(409).json({
      error: `You have already submitted a prediction for Over ${requestedOver}.`,
      eligibility
    });
    return;
  }
  const info = db.prepare(
    "INSERT INTO predictions (match_id, user_id, over_number, predicted_bucket) VALUES (?, ?, ?, ?)"
  ).run(matchId, req.user.sub, requestedOver, bucket);
  const saved = db.prepare("SELECT * FROM predictions WHERE id = ?").get(info.lastInsertRowid);
  res.status(201).json({
    prediction: formatPredictionSummary(saved),
    eligibility
  });
});
apiRouter.get("/matches/:id/leaderboard", (req, res) => {
  const match = db.prepare("SELECT id FROM matches WHERE id = ?").get(req.params.id);
  if (!match) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  const leaderboard = getLeaderboardForMatch(req.params.id);
  const token = extractBearerToken(req);
  const user = token ? verifyToken(token) : null;
  const myEntry = user ? leaderboard.find((e) => e.userId === user.sub) ?? null : null;
  res.json({
    matchId: req.params.id,
    leaderboard,
    myEntry
  });
});
apiRouter.get("/matches/:id/chat", (req, res) => {
  const match = db.prepare("SELECT id FROM matches WHERE id = ?").get(req.params.id);
  if (!match) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  const rows = db.prepare(`
      SELECT c.id, c.match_id, c.user_id, c.message, c.created_at,
             u.username, u.avatar_color, u.role
      FROM chat_messages c
      INNER JOIN users u ON u.id = c.user_id
      WHERE c.match_id = ?
      ORDER BY c.id DESC
      LIMIT 80
    `).all(req.params.id);
  res.json({
    matchId: req.params.id,
    messages: rows.reverse().map((m) => ({
      id: m.id,
      matchId: m.match_id,
      userId: m.user_id,
      username: m.username,
      avatarColor: m.avatar_color,
      role: m.role,
      message: m.message,
      createdAt: m.created_at
    }))
  });
});
apiRouter.post("/matches/:id/chat", requireAuth, async (req, res) => {
  const startedAt = performance.now();
  const matchId = req.params.id;
  const match = db.prepare("SELECT id FROM matches WHERE id = ?").get(matchId);
  if (!match) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  const message = String(req.body?.message ?? "").trim();
  const clientTempId = typeof req.body?.clientTempId === "string" && req.body.clientTempId.length <= 64 ? req.body.clientTempId : void 0;
  if (!message) {
    res.status(400).json({ error: "Message cannot be empty." });
    return;
  }
  if (message.length > 280) {
    res.status(400).json({ error: "Message must be 280 characters or fewer." });
    return;
  }
  const rate = checkChatRateLimit(req.user.sub);
  if (!rate.allowed) {
    res.setHeader("Retry-After", String(rate.retryAfterSec));
    res.status(429).json({
      error: `Rate limit exceeded (max 5 messages per 10 seconds). Try again in ${rate.retryAfterSec}s.`,
      retryAfterSec: rate.retryAfterSec
    });
    return;
  }
  const mod = await moderateChatMessage(message);
  if (!mod.allowed) {
    db.prepare(
      "INSERT INTO moderation_logs (match_id, user_id, username, message, reason, provider, action) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(matchId, req.user.sub, req.user.username, message, mod.reason, mod.provider, "rejected");
    res.status(422).json({
      error: `Message rejected by moderation: ${mod.reason}`,
      provider: mod.provider,
      latencyMs: Math.round(performance.now() - startedAt)
    });
    return;
  }
  const persistTx = db.transaction(() => {
    db.prepare(
      "INSERT INTO moderation_logs (match_id, user_id, username, message, reason, provider, action) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(matchId, req.user.sub, req.user.username, message, mod.reason, mod.provider, "allowed");
    const info = db.prepare("INSERT INTO chat_messages (match_id, user_id, message) VALUES (?, ?, ?)").run(matchId, req.user.sub, message);
    const row2 = db.prepare("SELECT id, created_at FROM chat_messages WHERE id = ?").get(info.lastInsertRowid);
    const userRow2 = db.prepare("SELECT username, avatar_color, role FROM users WHERE id = ?").get(req.user.sub);
    return { row: row2, userRow: userRow2 };
  });
  const { row, userRow } = persistTx();
  const formatted = {
    id: row.id,
    matchId,
    userId: req.user.sub,
    username: userRow.username,
    avatarColor: userRow.avatar_color,
    role: userRow.role,
    message,
    createdAt: row.created_at,
    ...clientTempId ? { clientTempId } : {}
  };
  realtimeHub.broadcast(matchId, {
    type: "chat",
    matchId,
    message: formatted
  });
  res.status(201).json({
    message: formatted,
    moderationProvider: mod.provider,
    latencyMs: Math.round(performance.now() - startedAt)
  });
});
apiRouter.post("/matches/:id/ask", requireAuth, async (req, res) => {
  const startedAt = performance.now();
  const matchId = req.params.id;
  const question = String(req.body?.question ?? "").trim();
  if (!question) {
    res.status(400).json({ error: "Please enter a question about the match." });
    return;
  }
  if (question.length > 400) {
    res.status(400).json({ error: "Question must be 400 characters or fewer." });
    return;
  }
  const data = getMatchSnapshotWithBalls(matchId);
  if (!data) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  const { snapshot, balls } = data;
  const recentBalls = balls.slice(-12);
  const result = await answerMatchQuestion(question, snapshot, recentBalls);
  res.json({
    matchId,
    question,
    answer: result.answer,
    source: result.source,
    model: result.model,
    notice: result.notice ?? null,
    asOfSeq: snapshot.score.lastSeq,
    asOfScore: `${snapshot.score.runs}/${snapshot.score.wickets} (${snapshot.score.overs})`,
    latencyMs: Math.round(performance.now() - startedAt)
  });
});
apiRouter.get("/matches/:id/analytics", (req, res) => {
  const snapshot = getMatchSnapshotById(req.params.id);
  if (!snapshot) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  res.json({
    matchId: snapshot.id,
    overSummaries: snapshot.overSummaries,
    fallOfWickets: snapshot.fallOfWickets,
    battingCard: snapshot.battingCard,
    bowlingCard: snapshot.bowlingCard,
    boundaries: {
      fours: snapshot.score.fours,
      sixes: snapshot.score.sixes,
      dots: snapshot.score.dots,
      extras: snapshot.score.extras,
      wides: snapshot.score.wides,
      noballs: snapshot.score.noballs
    },
    inningsComparison: [
      {
        label: snapshot.teamBCode,
        runs: snapshot.targetRuns ? snapshot.targetRuns - 1 : 0,
        overs: snapshot.maxOvers,
        runRate: snapshot.targetRuns ? Number(((snapshot.targetRuns - 1) / snapshot.maxOvers).toFixed(2)) : 0
      },
      {
        label: snapshot.teamACode,
        runs: snapshot.score.runs,
        overs: Number(snapshot.score.overs),
        runRate: snapshot.score.runRate
      }
    ]
  });
});
apiRouter.get("/notifications", (req, res) => {
  const token = extractBearerToken(req);
  const user = token ? verifyToken(token) : null;
  const rows = user ? db.prepare(
    "SELECT * FROM notifications WHERE user_id IS NULL OR user_id = ? ORDER BY id DESC LIMIT 40"
  ).all(user.sub) : db.prepare("SELECT * FROM notifications WHERE user_id IS NULL ORDER BY id DESC LIMIT 30").all();
  res.json({
    notifications: rows.map((n) => ({
      id: n.id,
      matchId: n.match_id,
      type: n.type,
      title: n.title,
      body: n.body,
      createdAt: n.created_at
    }))
  });
});
apiRouter.get("/profile", requireAuth, (req, res) => {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.sub);
  if (!user) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  const predictions = db.prepare("SELECT * FROM predictions WHERE user_id = ? ORDER BY id DESC LIMIT 50").all(user.id);
  const chatCount = db.prepare("SELECT COUNT(*) AS cnt FROM chat_messages WHERE user_id = ?").get(user.id);
  const matchesPlayed = db.prepare("SELECT COUNT(DISTINCT match_id) AS cnt FROM predictions WHERE user_id = ?").get(user.id);
  const scored = predictions.filter((p) => p.status === "scored");
  const exact = scored.filter((p) => p.points_awarded === 10).length;
  const totalPoints = scored.reduce((s, p) => s + (p.points_awarded ?? 0), 0);
  res.json({
    user: toPublicUser(user),
    stats: {
      totalPoints,
      totalPredictions: predictions.length,
      scoredPredictions: scored.length,
      exactPredictions: exact,
      accuracy: scored.length > 0 ? Number((exact / scored.length * 100).toFixed(1)) : 0,
      chatMessages: chatCount.cnt,
      matchesParticipated: matchesPlayed.cnt
    },
    predictionHistory: predictions.map(formatPredictionSummary)
  });
});
apiRouter.get("/admin/overview", requireAdmin, (_req, res) => {
  const users = db.prepare("SELECT id, username, email, role, avatar_color, created_at FROM users ORDER BY id DESC LIMIT 50").all();
  const recentBalls = db.prepare("SELECT * FROM balls WHERE match_id = ? ORDER BY seq DESC LIMIT 25").all("demo");
  const modLogs = db.prepare("SELECT * FROM moderation_logs ORDER BY id DESC LIMIT 40").all();
  const snapshot = getMatchSnapshotById("demo");
  res.json({
    simulatorRunning: simulator.isRunning("demo"),
    aiConfigured: isGeminiConfigured(),
    connectedFans: realtimeHub.getTotalConnected(),
    uptimeSeconds: Math.round(process.uptime()),
    memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    match: snapshot,
    users: users.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
      role: u.role,
      avatarColor: u.avatar_color,
      createdAt: u.created_at
    })),
    recentBalls: recentBalls.map(serializeBall),
    moderationLogs: modLogs
  });
});
apiRouter.post("/matches/:id/simulate", requireAdmin, (req, res) => {
  const matchId = req.params.id;
  const match = db.prepare("SELECT id FROM matches WHERE id = ?").get(matchId);
  if (!match) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  const action = String(req.body?.action ?? "status").toLowerCase();
  if (action === "start") {
    simulator.start(matchId);
    res.json({
      matchId,
      action: "start",
      running: true,
      match: getMatchSnapshotById(matchId)
    });
    return;
  }
  if (action === "stop") {
    simulator.stop(matchId);
    res.json({
      matchId,
      action: "stop",
      running: false,
      match: getMatchSnapshotById(matchId)
    });
    return;
  }
  if (action === "step") {
    const ball = simulator.generateNextBall(matchId);
    res.json({
      matchId,
      action: "step",
      running: simulator.isRunning(matchId),
      ball: ball ? serializeBall(ball) : null,
      match: getMatchSnapshotById(matchId)
    });
    return;
  }
  if (action === "reset") {
    const snapshot = simulator.reset(matchId);
    res.json({
      matchId,
      action: "reset",
      running: simulator.isRunning(matchId),
      match: snapshot
    });
    return;
  }
  res.status(400).json({ error: 'Invalid simulator action. Use "start", "stop", "step", or "reset".' });
});

// server.ts
var PORT = Number(process.env.PORT || 3e3);
var IS_PROD = process.env.NODE_ENV === "production";
async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  const allowedOrigins = (process.env.CORS_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.length === 0) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error("Origin not allowed by CORS"));
      },
      credentials: true
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use("/api", apiRouter);
  app.use("/api/*", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });
  const server = http.createServer(app);
  realtimeHub.attach(server);
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path2.resolve(process.cwd(), "dist");
    const srcAssetsDir = path2.resolve(distDir, "src/assets");
    if (fs2.existsSync(srcAssetsDir)) {
      app.use("/src/assets", express.static(srcAssetsDir, { maxAge: "1y", immutable: true }));
    }
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path2.join(distDir, "index.html"));
    });
  }
  simulator.bootstrap();
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`[KRIKBUZZ LIVE] Server listening on port ${PORT} (${IS_PROD ? "production" : "development"})`);
  });
  const shutdown = () => {
    simulator.stop("demo");
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
startServer().catch((err) => {
  console.error("[KRIKBUZZ LIVE] Failed to start server:", err);
  process.exit(1);
});
