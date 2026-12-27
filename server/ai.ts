import { GoogleGenAI } from '@google/genai';
import type { BallRecord, CommentarySource, MatchSnapshot } from './types.ts';
import { buildDeterministicAskAnswer } from './engine.ts';

const GEMINI_MODEL = 'gemini-helium';
const MODERATION_TIMEOUT_MS = 2500;
const ASK_AI_TIMEOUT_MS = 6000;
const COMMENTARY_TIMEOUT_MS = 4000;
const QUOTA_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes before probing API again after 429
const AUTH_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes after invalid/forbidden key

function hasConfiguredGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.length > 10);
}

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | null = null;
let aiCooldownUntil = 0;
let aiCooldownReason: 'quota' | 'auth' | null = null;

function getGeminiClient(): GoogleGenAI | null {
  if (!hasConfiguredGeminiKey()) return null;
  const key = process.env.GEMINI_API_KEY!.trim();
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = key;
    // Reset circuit breaker if the API key changes
    aiCooldownUntil = 0;
    aiCooldownReason = null;
  }
  return cachedClient;
}

function isAiInCooldown(): boolean {
  if (aiCooldownUntil <= Date.now()) {
    aiCooldownUntil = 0;
    aiCooldownReason = null;
    return false;
  }
  return true;
}

function recordAiError(err: unknown) {
  const anyErr = err as { status?: number; message?: string; name?: string } | null;
  const status = anyErr?.status;
  const msg = String(anyErr?.message ?? '');
  if (status === 429 || /rate limit|quota|resource_exhausted/i.test(msg)) {
    aiCooldownUntil = Date.now() + QUOTA_COOLDOWN_MS;
    aiCooldownReason = 'quota';
    console.warn(`[AI] Rate limit/quota hit (429). Fast fallback active for ${QUOTA_COOLDOWN_MS / 1000}s.`);
  } else if (status === 401 || status === 403 || /api_key_invalid|permission_denied/i.test(msg)) {
    aiCooldownUntil = Date.now() + AUTH_COOLDOWN_MS;
    aiCooldownReason = 'auth';
    console.warn(`[AI] Auth error (${status ?? 'unknown'}). Fast fallback active for ${AUTH_COOLDOWN_MS / 1000}s.`);
  }
}

class TimeoutError extends Error {
  constructor(ms: number) {
    super(`AI request timed out after ${ms}ms`);
    this.name = 'TimeoutError';
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(timeoutMs)), timeoutMs);
  });

  // Always inspect late rejections so SDK 429s still trip the circuit breaker without unhandled rejections
  promise.catch((err) => {
    recordAiError(err);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export function isGeminiConfigured(): boolean {
  return hasConfiguredGeminiKey();
}

export function getAiRuntimeStatus(): {
  configured: boolean;
  cooldownActive: boolean;
  reason: 'quota' | 'auth' | null;
  retryAfterSec: number;
} {
  const configured = hasConfiguredGeminiKey();
  const cooldownActive = isAiInCooldown();
  return {
    configured,
    cooldownActive,
    reason: cooldownActive ? aiCooldownReason : null,
    retryAfterSec: cooldownActive ? Math.max(1, Math.ceil((aiCooldownUntil - Date.now()) / 1000)) : 0,
  };
}

export function buildFallbackCommentary(ball: BallRecord, scoreStr: string): string {
  if (ball.is_wicket === 1) {
    return `[Fallback commentary] OUT! ${ball.dismissed_player || ball.batsman} is ${ball.wicket_type || 'dismissed'} off ${ball.bowler} at ${ball.display_over} (${scoreStr}).`;
  }
  if (ball.extra_type === 'wide') {
    return `[Fallback commentary] Wide ball from ${ball.bowler}, extra run conceded (${scoreStr}).`;
  }
  if (ball.extra_type === 'noball') {
    return `[Fallback commentary] No-ball! ${ball.bowler} oversteps, ${ball.total_runs} run${ball.total_runs === 1 ? '' : 's'} added (${scoreStr}).`;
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
  return `[Fallback commentary] ${ball.batsman} works ${ball.bowler} for ${ball.runs_off_bat} run${ball.runs_off_bat === 1 ? '' : 's'} at ${ball.display_over} (${scoreStr}).`;
}

export async function generateBallCommentary(
  ball: BallRecord,
  scoreStr: string
): Promise<{ text: string; source: CommentarySource }> {
  const client = getGeminiClient();
  if (!client || isAiInCooldown()) {
    return {
      text: buildFallbackCommentary(ball, scoreStr),
      source: 'fallback',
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
      score_after_ball: scoreStr,
    });

    const interaction = await withTimeout(
      client.interactions.create({
        model: GEMINI_MODEL,
        system_instruction:
          'You are a crisp, energetic international cricket broadcaster. Write exactly one short commentary sentence (max 18 words) using ONLY the factual JSON ball data provided. Do not invent shot locations, fielders, speeds, or player history not in the JSON.',
        input: `Ball facts: ${facts}`,
        generation_config: {
          thinking_level: 'minimal',
        },
        store: false,
      }),
      COMMENTARY_TIMEOUT_MS
    );

    const text = interaction.output_text?.trim();
    if (!text) {
      return {
        text: buildFallbackCommentary(ball, scoreStr),
        source: 'fallback',
      };
    }

    return {
      text: text.replace(/^["']|["']$/g, '').slice(0, 220),
      source: 'gemini',
    };
  } catch (err) {
    recordAiError(err);
    return {
      text: buildFallbackCommentary(ball, scoreStr),
      source: 'fallback',
    };
  }
}

export async function answerMatchQuestion(
  question: string,
  snapshot: MatchSnapshot,
  recentBalls: BallRecord[]
): Promise<{
  answer: string;
  source: 'gemini' | 'db-query-fallback';
  model: string | null;
  notice?: string;
}> {
  const client = getGeminiClient();
  if (!client) {
    return {
      answer: buildDeterministicAskAnswer(question, snapshot),
      source: 'db-query-fallback',
      model: null,
      notice: 'Live AI model is not configured on the server; computed directly from stored SQLite match records.',
    };
  }

  if (isAiInCooldown()) {
    return {
      answer: buildDeterministicAskAnswer(question, snapshot),
      source: 'db-query-fallback',
      model: null,
      notice:
        aiCooldownReason === 'quota'
          ? 'Gemini API quota is currently exhausted (429); answered instantly from stored SQLite match data.'
          : 'Gemini API key authentication failed; answered instantly from stored SQLite match data.',
    };
  }

  try {
    // Compact payload minimizes prompt tokens and speeds up inference
    const context = {
      match: `${snapshot.title} (${snapshot.format}, ${snapshot.venue}, status=${snapshot.status}, target=${snapshot.targetRuns ?? 'none'})`,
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
        statusText: snapshot.score.statusText,
      },
      battingCard: snapshot.battingCard.map((b) => ({
        name: b.name,
        r: b.runs,
        b: b.balls,
        f4: b.fours,
        s6: b.sixes,
        sr: b.strikeRate,
        out: b.isOut ? b.dismissal : false,
      })),
      bowlingCard: snapshot.bowlingCard.map((bw) => ({
        name: bw.name,
        o: bw.overs,
        r: bw.runs,
        w: bw.wickets,
        econ: bw.economy,
      })),
      fow: snapshot.fallOfWickets.map((w) => `${w.wicketNumber}-${w.score} (${w.player}, ${w.over})`),
      recentOvers: snapshot.overSummaries.slice(-4).map((ov) => ({
        ov: ov.overNumber,
        runs: ov.runs,
        wkts: ov.wickets,
        balls: ov.balls.join(' '),
        bowler: ov.bowler,
      })),
      lastBalls: recentBalls.slice(-8).map((b) => `${b.display_over} ${b.bowler}->${b.batsman}: ${b.event_label}`),
    };

    const interaction = await withTimeout(
      client.interactions.create({
        model: GEMINI_MODEL,
        system_instruction:
          'You are "Ask the Match", KRIKBUZZ LIVE\'s grounded cricket analyst. Answer concisely in 1-3 short sentences using ONLY the provided SQLite match JSON. Never invent stats, players, or events absent from the JSON. If the fact is missing, state: "That cannot be determined from the available match data."',
        input: `DATA:\n${JSON.stringify(context)}\nQUESTION: ${question}`,
        generation_config: {
          thinking_level: 'minimal',
        },
        store: false,
      }),
      ASK_AI_TIMEOUT_MS
    );

    const text = interaction.output_text?.trim();
    if (!text) {
      return {
        answer: buildDeterministicAskAnswer(question, snapshot),
        source: 'db-query-fallback',
        model: null,
        notice: 'Answered from stored SQLite match data because the AI response was empty.',
      };
    }

    return {
      answer: text,
      source: 'gemini',
      model: GEMINI_MODEL,
    };
  } catch (err) {
    recordAiError(err);
    const timedOut = err instanceof TimeoutError;
    return {
      answer: buildDeterministicAskAnswer(question, snapshot),
      source: 'db-query-fallback',
      model: null,
      notice: timedOut
        ? 'AI response timed out; answered instantly from stored SQLite match data.'
        : aiCooldownReason === 'quota'
        ? 'Gemini API quota is currently exhausted (429); answered instantly from stored SQLite match data.'
        : 'Answered from stored SQLite match data due to a temporary AI service error.',
    };
  }
}

const ABUSIVE_PATTERNS = [
  /\b(fuck|fucking|fucked|fucker|shit|shitty|bitch|asshole|bastard|idiot|moron|retard|slut|whore|cunt|dick|prick|motherfucker)\b/i,
  /\b(kill yourself|kys|die in a fire|hate you all|go die)\b/i,
  /\b(nigger|faggot|chink|spic|kike)\b/i,
];

function deterministicModeration(message: string): { allowed: boolean; reason: string } {
  for (const pattern of ABUSIVE_PATTERNS) {
    if (pattern.test(message)) {
      return {
        allowed: false,
        reason: 'Message contains abusive, hateful, or harassing language.',
      };
    }
  }
  const letters = message.replace(/[^A-Za-z]/g, '').length;
  const upperRatio = message.length > 12 && letters > 0 ? message.replace(/[^A-Z]/g, '').length / letters : 0;
  if (/(.)\1{9,}/.test(message) || (upperRatio > 0.92 && message.length > 24)) {
    return {
      allowed: false,
      reason: 'Message flagged as excessive spam or shouting.',
    };
  }
  return { allowed: true, reason: 'clean' };
}

export async function moderateChatMessage(message: string): Promise<{
  allowed: boolean;
  reason: string;
  provider: 'gemini' | 'rule-based-fallback';
}> {
  // Always apply deterministic fast check first (<1ms)
  const quick = deterministicModeration(message);
  if (!quick.allowed) {
    return { ...quick, provider: 'rule-based-fallback' };
  }

  const client = getGeminiClient();
  if (!client || isAiInCooldown()) {
    return { allowed: true, reason: 'clean', provider: 'rule-based-fallback' };
  }

  try {
    const interaction = await withTimeout(
      client.interactions.create({
        model: GEMINI_MODEL,
        system_instruction:
          'You moderate a live sports fan chat room. Friendly rivalry, excitement, and banter are allowed. Reject profanity, slurs, harassment, threats, hate speech, or spam links. Respond strictly with the requested JSON schema.',
        input: `Evaluate this fan chat message: ${JSON.stringify(message)}`,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              allowed: { type: 'boolean' },
              reason: { type: 'string' },
            },
            required: ['allowed', 'reason'],
          },
        },
        store: false,
      }),
      MODERATION_TIMEOUT_MS
    );

    const raw = interaction.output_text?.trim();
    if (!raw) {
      return { allowed: true, reason: 'clean', provider: 'rule-based-fallback' };
    }
    const parsed = JSON.parse(raw) as { allowed?: boolean; reason?: string };
    return {
      allowed: Boolean(parsed.allowed),
      reason:
        typeof parsed.reason === 'string' && parsed.reason.trim()
          ? parsed.reason.trim()
          : 'Flagged by moderation',
      provider: 'gemini',
    };
  } catch (err) {
    recordAiError(err);
    return { allowed: true, reason: 'clean', provider: 'rule-based-fallback' };
  }
}

