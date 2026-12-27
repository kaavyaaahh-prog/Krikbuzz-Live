import { Router } from 'express';
import { db } from './db.ts';
import {
  extractBearerToken,
  hashPassword,
  pickAvatarColor,
  requireAdmin,
  requireAuth,
  safeComparePasscode,
  signToken,
  toPublicUser,
  verifyPassword,
  verifyToken,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  buildLeaderboardEntries,
  formatPredictionSummary,
} from './engine.ts';
import {
  answerMatchQuestion,
  getAiRuntimeStatus,
  isGeminiConfigured,
  moderateChatMessage,
} from './ai.ts';
import { getMatchSnapshotById, getMatchSnapshotWithBalls, simulator } from './simulator.ts';
import { realtimeHub, serializeBall } from './ws.ts';
import type {
  BallRecord,
  ChatMessageRecord,
  MatchRecord,
  NotificationRecord,
  PredictionBucket,
  PredictionRecord,
  UserRecord,
} from './types.ts';

export const apiRouter = Router();

// Sliding-window rate limit: 5 chat messages per 10 seconds per user
const CHAT_LIMIT_COUNT = 5;
const CHAT_LIMIT_WINDOW_MS = 10_000;
const chatTimestamps = new Map<number, number[]>();

function checkChatRateLimit(userId: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const prev = chatTimestamps.get(userId) ?? [];
  const active = prev.filter((ts) => now - ts < CHAT_LIMIT_WINDOW_MS);
  if (active.length >= CHAT_LIMIT_COUNT) {
    const oldest = active[0];
    const retryAfterSec = Math.max(1, Math.ceil((CHAT_LIMIT_WINDOW_MS - (now - oldest)) / 1000));
    chatTimestamps.set(userId, active);
    return { allowed: false, retryAfterSec };
  }
  active.push(now);
  chatTimestamps.set(userId, active);
  return { allowed: true, retryAfterSec: 0 };
}

function getLeaderboardForMatch(matchId: string) {
  const rows = db
    .prepare(`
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
    `)
    .all(matchId) as Array<{
    user_id: number;
    username: string;
    avatar_color: string;
    total_points: number;
    total_predictions: number;
    exact_predictions: number;
    adjacent_predictions: number;
  }>;

  return buildLeaderboardEntries(rows);
}

// 1. Health check (exact contract)
apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Status metadata for frontend banners (no secrets leaked)
apiRouter.get('/meta', (_req, res) => {
  const adminCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")
    .get() as { cnt: number };
  const aiStatus = getAiRuntimeStatus();
  res.json({
    aiConfigured: aiStatus.configured,
    aiCooldownActive: aiStatus.cooldownActive,
    aiCooldownReason: aiStatus.reason,
    adminClaimAvailable:
      !process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim() && adminCount.cnt === 0,
    adminPasscodeConfigured: Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim()),
    simulatorIntervalMs: 2800,
    connectedFans: realtimeHub.getTotalConnected(),
  });
});

// 2. Auth: Signup
apiRouter.post('/auth/signup', async (req, res) => {
  try {
    const username = String(req.body?.username ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (username.length < 2 || username.length > 24 || !/^[a-zA-Z0-9_.-]+$/.test(username)) {
      res.status(400).json({
        error: 'Username must be 2–24 characters using letters, numbers, dot, dash, or underscore.',
      });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE email = ? OR username = ?')
      .get(email, username);
    if (existing) {
      res.status(409).json({ error: 'An account with that email or username already exists.' });
      return;
    }

    const passwordHash = await hashPassword(password);
    const avatarColor = pickAvatarColor(username);
    const info = db
      .prepare(
        "INSERT INTO users (username, email, password_hash, role, avatar_color) VALUES (?, ?, ?, 'fan', ?)"
      )
      .run(username, email, passwordHash, avatarColor);

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid) as UserRecord;
    const token = signToken(user);
    res.status(201).json({
      token,
      user: toPublicUser(user),
    });
  } catch (err) {
    console.error('[Auth Signup Error]', err);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

// 3. Auth: Login
apiRouter.post('/auth/login', async (req, res) => {
  try {
    const emailOrUser = String(req.body?.email ?? req.body?.identifier ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!emailOrUser || !password) {
      res.status(400).json({ error: 'Email/username and password are required.' });
      return;
    }

    const user = db
      .prepare('SELECT * FROM users WHERE lower(email) = ? OR lower(username) = ?')
      .get(emailOrUser, emailOrUser) as UserRecord | undefined;

    if (!user) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const token = signToken(user);
    res.json({
      token,
      user: toPublicUser(user),
    });
  } catch (err) {
    console.error('[Auth Login Error]', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

// Current authenticated user
apiRouter.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as UserRecord | undefined;
  if (!user) {
    res.status(401).json({ error: 'User account not found.' });
    return;
  }
  res.json({ user: toPublicUser(user) });
});

// First-run Admin Claim (locks automatically once claimed or when ADMIN_BOOTSTRAP_PASSCODE is set)
apiRouter.post('/auth/admin-claim', requireAuth, (req: AuthenticatedRequest, res) => {
  const envPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
  const suppliedPasscode = String(req.body?.passcode ?? '');

  if (envPasscode) {
    if (!suppliedPasscode || !safeComparePasscode(suppliedPasscode, envPasscode)) {
      res.status(403).json({ error: 'Invalid admin passcode.' });
      return;
    }
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(req.user!.sub);
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as UserRecord;
    res.json({ token: signToken(updated), user: toPublicUser(updated) });
    return;
  }

  // Atomic check-and-promote when no env passcode is configured and no admin exists yet
  const claimTx = db.transaction(() => {
    const adminRow = db
      .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")
      .get() as { cnt: number };
    if (adminRow.cnt > 0) {
      return null;
    }
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(req.user!.sub);
    return db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as UserRecord;
  });

  const claimed = claimTx();
  if (!claimed) {
    res.status(403).json({ error: 'An admin account has already been claimed for this instance.' });
    return;
  }
  res.json({ token: signToken(claimed), user: toPublicUser(claimed) });
});

// 4. Matches list
apiRouter.get('/matches', (_req, res) => {
  const rows = db.prepare('SELECT * FROM matches ORDER BY CASE status WHEN \'live\' THEN 0 WHEN \'upcoming\' THEN 1 ELSE 2 END, id ASC').all() as MatchRecord[];
  const snapshots = rows
    .map((r) => getMatchSnapshotById(r.id))
    .filter((s): s is NonNullable<typeof s> => s !== null);
  res.json({ matches: snapshots });
});

// Single match snapshot
apiRouter.get('/matches/:id', (req, res) => {
  const snapshot = getMatchSnapshotById(req.params.id);
  if (!snapshot) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  res.json({ match: snapshot });
});

// 5. Balls replay endpoint (exact contract: GET /api/matches/:id/balls?since=:seq)
apiRouter.get('/matches/:id/balls', (req, res) => {
  const match = db.prepare('SELECT id FROM matches WHERE id = ?').get(req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }

  const sinceRaw = Number(req.query.since ?? '0');
  const since = Number.isFinite(sinceRaw) && sinceRaw >= 0 ? Math.floor(sinceRaw) : 0;

  const balls = db
    .prepare('SELECT * FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC')
    .all(req.params.id, since) as BallRecord[];

  const latestSeq = balls.length > 0 ? balls[balls.length - 1].seq : since;
  res.json({
    matchId: req.params.id,
    since,
    lastSeq: latestSeq,
    count: balls.length,
    balls: balls.map(serializeBall),
  });
});

// Public canonical prediction eligibility endpoint (single source of truth)
apiRouter.get('/matches/:id/predictions/eligibility', (req, res) => {
  const data = getMatchSnapshotWithBalls(req.params.id);
  if (!data) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  res.json({
    matchId: req.params.id,
    eligibility: data.snapshot.predictionWindow,
    predictionWindow: data.snapshot.predictionWindow,
  });
});

// Predictions list for current user + authoritative eligibility
apiRouter.get('/matches/:id/predictions', requireAuth, (req: AuthenticatedRequest, res) => {
  const data = getMatchSnapshotWithBalls(req.params.id);
  if (!data) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  const { snapshot } = data;

  const mine = db
    .prepare('SELECT * FROM predictions WHERE match_id = ? AND user_id = ? ORDER BY over_number DESC')
    .all(req.params.id, req.user!.sub) as PredictionRecord[];

  const totalPoints = mine.reduce((sum, p) => sum + (p.points_awarded ?? 0), 0);
  const scored = mine.filter((p) => p.status === 'scored');
  const exact = scored.filter((p) => p.points_awarded === 10).length;
  const adjacent = scored.filter((p) => p.points_awarded === 3).length;
  const accuracy = scored.length > 0 ? Number(((exact / scored.length) * 100).toFixed(1)) : 0;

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
      accuracy,
    },
  });
});

// 6. Submit prediction (exact contract: POST /api/matches/:id/predictions)
apiRouter.post('/matches/:id/predictions', requireAuth, (req: AuthenticatedRequest, res) => {
  const matchId = req.params.id;
  const data = getMatchSnapshotWithBalls(matchId);
  if (!data) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  const { snapshot } = data;
  const eligibility = snapshot.predictionWindow;

  const bucket = String(req.body?.bucket ?? req.body?.predictedBucket ?? '').trim() as PredictionBucket;
  const rawOver = req.body?.overNumber;
  const requestedOver = Number(rawOver);

  if (bucket !== '0-5' && bucket !== '6-10' && bucket !== '11+') {
    res.status(400).json({
      error: 'Prediction bucket must be one of "0-5", "6-10", or "11+".',
      eligibility,
    });
    return;
  }
  if (!eligibility.isOpen || eligibility.targetOver === null) {
    res.status(409).json({
      error: eligibility.reason || 'No eligible over is currently open for predictions.',
      eligibility,
    });
    return;
  }
  if (!Number.isInteger(requestedOver) || requestedOver <= 0 || requestedOver > snapshot.maxOvers) {
    res.status(400).json({
      error: `Invalid over number. Eligible over is Over ${eligibility.targetOver}.`,
      eligibility,
    });
    return;
  }
  // Lock predictions once the target over starts (only strictly upcoming over allowed)
  if (requestedOver <= eligibility.currentOverNumber) {
    res.status(409).json({
      error: `Over ${requestedOver} has already started and is locked. Predict Over ${eligibility.targetOver}.`,
      eligibility,
    });
    return;
  }
  if (requestedOver !== eligibility.targetOver) {
    res.status(409).json({
      error: `Predictions are open for Over ${eligibility.targetOver} only.`,
      eligibility,
    });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM predictions WHERE match_id = ? AND user_id = ? AND over_number = ?')
    .get(matchId, req.user!.sub, requestedOver);
  if (existing) {
    res.status(409).json({
      error: `You have already submitted a prediction for Over ${requestedOver}.`,
      eligibility,
    });
    return;
  }

  const info = db
    .prepare(
      'INSERT INTO predictions (match_id, user_id, over_number, predicted_bucket) VALUES (?, ?, ?, ?)'
    )
    .run(matchId, req.user!.sub, requestedOver, bucket);

  const saved = db.prepare('SELECT * FROM predictions WHERE id = ?').get(info.lastInsertRowid) as PredictionRecord;
  res.status(201).json({
    prediction: formatPredictionSummary(saved),
    eligibility,
  });
});

// 7. Leaderboard (exact contract: GET /api/matches/:id/leaderboard)
apiRouter.get('/matches/:id/leaderboard', (req, res) => {
  const match = db.prepare('SELECT id FROM matches WHERE id = ?').get(req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  const leaderboard = getLeaderboardForMatch(req.params.id);
  const token = extractBearerToken(req);
  const user = token ? verifyToken(token) : null;
  const myEntry = user ? leaderboard.find((e) => e.userId === user.sub) ?? null : null;

  res.json({
    matchId: req.params.id,
    leaderboard,
    myEntry,
  });
});

// Chat history
apiRouter.get('/matches/:id/chat', (req, res) => {
  const match = db.prepare('SELECT id FROM matches WHERE id = ?').get(req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }

  const rows = db
    .prepare(`
      SELECT c.id, c.match_id, c.user_id, c.message, c.created_at,
             u.username, u.avatar_color, u.role
      FROM chat_messages c
      INNER JOIN users u ON u.id = c.user_id
      WHERE c.match_id = ?
      ORDER BY c.id DESC
      LIMIT 80
    `)
    .all(req.params.id) as ChatMessageRecord[];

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
      createdAt: m.created_at,
    })),
  });
});

// 8. Chat message submission (exact contract: POST /api/matches/:id/chat)
apiRouter.post('/matches/:id/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  const startedAt = performance.now();
  const matchId = req.params.id;
  const match = db.prepare('SELECT id FROM matches WHERE id = ?').get(matchId);
  if (!match) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }

  const message = String(req.body?.message ?? '').trim();
  const clientTempId =
    typeof req.body?.clientTempId === 'string' && req.body.clientTempId.length <= 64
      ? req.body.clientTempId
      : undefined;

  if (!message) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }
  if (message.length > 280) {
    res.status(400).json({ error: 'Message must be 280 characters or fewer.' });
    return;
  }

  const rate = checkChatRateLimit(req.user!.sub);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    res.status(429).json({
      error: `Rate limit exceeded (max 5 messages per 10 seconds). Try again in ${rate.retryAfterSec}s.`,
      retryAfterSec: rate.retryAfterSec,
    });
    return;
  }

  const mod = await moderateChatMessage(message);

  if (!mod.allowed) {
    db.prepare(
      'INSERT INTO moderation_logs (match_id, user_id, username, message, reason, provider, action) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(matchId, req.user!.sub, req.user!.username, message, mod.reason, mod.provider, 'rejected');

    res.status(422).json({
      error: `Message rejected by moderation: ${mod.reason}`,
      provider: mod.provider,
      latencyMs: Math.round(performance.now() - startedAt),
    });
    return;
  }

  // Atomic SQLite write for moderation log + chat message without extra JOIN query
  const persistTx = db.transaction(() => {
    db.prepare(
      'INSERT INTO moderation_logs (match_id, user_id, username, message, reason, provider, action) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(matchId, req.user!.sub, req.user!.username, message, mod.reason, mod.provider, 'allowed');

    const info = db
      .prepare('INSERT INTO chat_messages (match_id, user_id, message) VALUES (?, ?, ?)')
      .run(matchId, req.user!.sub, message);

    const row = db
      .prepare('SELECT id, created_at FROM chat_messages WHERE id = ?')
      .get(info.lastInsertRowid) as { id: number; created_at: string };

    const userRow = db
      .prepare('SELECT username, avatar_color, role FROM users WHERE id = ?')
      .get(req.user!.sub) as { username: string; avatar_color: string; role: 'fan' | 'admin' };

    return { row, userRow };
  });

  const { row, userRow } = persistTx();

  const formatted = {
    id: row.id,
    matchId,
    userId: req.user!.sub,
    username: userRow.username,
    avatarColor: userRow.avatar_color,
    role: userRow.role,
    message,
    createdAt: row.created_at,
    ...(clientTempId ? { clientTempId } : {}),
  };

  realtimeHub.broadcast(matchId, {
    type: 'chat',
    matchId,
    message: formatted,
  });

  res.status(201).json({
    message: formatted,
    moderationProvider: mod.provider,
    latencyMs: Math.round(performance.now() - startedAt),
  });
});

// 9. Ask the Match AI (exact contract: POST /api/matches/:id/ask)
apiRouter.post('/matches/:id/ask', requireAuth, async (req: AuthenticatedRequest, res) => {
  const startedAt = performance.now();
  const matchId = req.params.id;
  const question = String(req.body?.question ?? '').trim();
  if (!question) {
    res.status(400).json({ error: 'Please enter a question about the match.' });
    return;
  }
  if (question.length > 400) {
    res.status(400).json({ error: 'Question must be 400 characters or fewer.' });
    return;
  }

  // Single SQLite pass: avoids redundant balls query and skips unused prediction/chat count queries
  const data = getMatchSnapshotWithBalls(matchId);
  if (!data) {
    res.status(404).json({ error: 'Match not found.' });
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
    latencyMs: Math.round(performance.now() - startedAt),
  });
});

// Match analytics summary
apiRouter.get('/matches/:id/analytics', (req, res) => {
  const snapshot = getMatchSnapshotById(req.params.id);
  if (!snapshot) {
    res.status(404).json({ error: 'Match not found.' });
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
      noballs: snapshot.score.noballs,
    },
    inningsComparison: [
      {
        label: snapshot.teamBCode,
        runs: snapshot.targetRuns ? snapshot.targetRuns - 1 : 0,
        overs: snapshot.maxOvers,
        runRate: snapshot.targetRuns
          ? Number((((snapshot.targetRuns - 1) / snapshot.maxOvers)).toFixed(2))
          : 0,
      },
      {
        label: snapshot.teamACode,
        runs: snapshot.score.runs,
        overs: Number(snapshot.score.overs),
        runRate: snapshot.score.runRate,
      },
    ],
  });
});

// Notifications feed
apiRouter.get('/notifications', (req, res) => {
  const token = extractBearerToken(req);
  const user = token ? verifyToken(token) : null;
  const rows = user
    ? (db
        .prepare(
          'SELECT * FROM notifications WHERE user_id IS NULL OR user_id = ? ORDER BY id DESC LIMIT 40'
        )
        .all(user.sub) as NotificationRecord[])
    : (db
        .prepare('SELECT * FROM notifications WHERE user_id IS NULL ORDER BY id DESC LIMIT 30')
        .all() as NotificationRecord[]);

  res.json({
    notifications: rows.map((n) => ({
      id: n.id,
      matchId: n.match_id,
      type: n.type,
      title: n.title,
      body: n.body,
      createdAt: n.created_at,
    })),
  });
});

// User profile summary
apiRouter.get('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as UserRecord | undefined;
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const predictions = db
    .prepare('SELECT * FROM predictions WHERE user_id = ? ORDER BY id DESC LIMIT 50')
    .all(user.id) as PredictionRecord[];
  const chatCount = db
    .prepare('SELECT COUNT(*) AS cnt FROM chat_messages WHERE user_id = ?')
    .get(user.id) as { cnt: number };
  const matchesPlayed = db
    .prepare('SELECT COUNT(DISTINCT match_id) AS cnt FROM predictions WHERE user_id = ?')
    .get(user.id) as { cnt: number };

  const scored = predictions.filter((p) => p.status === 'scored');
  const exact = scored.filter((p) => p.points_awarded === 10).length;
  const totalPoints = scored.reduce((s, p) => s + (p.points_awarded ?? 0), 0);

  res.json({
    user: toPublicUser(user),
    stats: {
      totalPoints,
      totalPredictions: predictions.length,
      scoredPredictions: scored.length,
      exactPredictions: exact,
      accuracy: scored.length > 0 ? Number(((exact / scored.length) * 100).toFixed(1)) : 0,
      chatMessages: chatCount.cnt,
      matchesParticipated: matchesPlayed.cnt,
    },
    predictionHistory: predictions.map(formatPredictionSummary),
  });
});

// Admin overview (RBAC protected)
apiRouter.get('/admin/overview', requireAdmin, (_req, res) => {
  const users = db
    .prepare('SELECT id, username, email, role, avatar_color, created_at FROM users ORDER BY id DESC LIMIT 50')
    .all() as Array<Omit<UserRecord, 'password_hash'>>;
  const recentBalls = db
    .prepare('SELECT * FROM balls WHERE match_id = ? ORDER BY seq DESC LIMIT 25')
    .all('demo') as BallRecord[];
  const modLogs = db
    .prepare('SELECT * FROM moderation_logs ORDER BY id DESC LIMIT 40')
    .all();
  const snapshot = getMatchSnapshotById('demo');

  res.json({
    simulatorRunning: simulator.isRunning('demo'),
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
      createdAt: u.created_at,
    })),
    recentBalls: recentBalls.map(serializeBall),
    moderationLogs: modLogs,
  });
});

// 10. Admin simulator control (exact contract: POST /api/matches/:id/simulate — Admin only)
apiRouter.post('/matches/:id/simulate', requireAdmin, (req: AuthenticatedRequest, res) => {
  const matchId = req.params.id;
  const match = db.prepare('SELECT id FROM matches WHERE id = ?').get(matchId);
  if (!match) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }

  const action = String(req.body?.action ?? 'status').toLowerCase();

  if (action === 'start') {
    simulator.start(matchId);
    res.json({
      matchId,
      action: 'start',
      running: true,
      match: getMatchSnapshotById(matchId),
    });
    return;
  }
  if (action === 'stop') {
    simulator.stop(matchId);
    res.json({
      matchId,
      action: 'stop',
      running: false,
      match: getMatchSnapshotById(matchId),
    });
    return;
  }
  if (action === 'step') {
    const ball = simulator.generateNextBall(matchId);
    res.json({
      matchId,
      action: 'step',
      running: simulator.isRunning(matchId),
      ball: ball ? serializeBall(ball) : null,
      match: getMatchSnapshotById(matchId),
    });
    return;
  }
  if (action === 'reset') {
    const snapshot = simulator.reset(matchId);
    res.json({
      matchId,
      action: 'reset',
      running: simulator.isRunning(matchId),
      match: snapshot,
    });
    return;
  }

  res.status(400).json({ error: 'Invalid simulator action. Use "start", "stop", "step", or "reset".' });
});
