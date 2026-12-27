export type UserRole = 'fan' | 'admin';

export interface User {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  avatarColor: string;
  createdAt: string;
}

export type ExtraType = 'none' | 'wide' | 'noball';
export type PredictionBucket = '0-5' | '6-10' | '11+';
export type CommentarySource = 'gemini' | 'fallback' | 'pending';

export interface BallEvent {
  id: number;
  matchId: string;
  seq: number;
  overNumber: number;
  ballInOver: number;
  displayOver: string;
  innings: number;
  batsman: string;
  nonStriker: string;
  bowler: string;
  runsOffBat: number;
  extras: number;
  extraType: ExtraType;
  totalRuns: number;
  isLegal: boolean;
  isWicket: boolean;
  wicketType: string | null;
  dismissedPlayer: string | null;
  commentary: string;
  commentarySource: CommentarySource;
  eventLabel: string;
  createdAt: string;
  replayed?: boolean;
}

export interface BatterStat {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissal: string | null;
  onStrike: boolean;
  atCrease: boolean;
}

export interface BowlerStat {
  name: string;
  overs: string;
  legalBalls: number;
  runs: number;
  wickets: number;
  wides: number;
  noballs: number;
  dots: number;
  economy: number;
  isCurrent: boolean;
}

export interface OverSummary {
  overNumber: number;
  runs: number;
  wickets: number;
  boundaries: number;
  extras: number;
  cumulativeRuns: number;
  runRate: number;
  balls: string[];
  bowler: string;
}

export interface MatchSnapshot {
  id: string;
  title: string;
  series: string;
  venue: string;
  format: string;
  teamA: string;
  teamACode: string;
  teamB: string;
  teamBCode: string;
  battingTeam: string;
  bowlingTeam: string;
  tossNote: string;
  maxOvers: number;
  innings: number;
  status: 'live' | 'upcoming' | 'completed';
  simulatorRunning: boolean;
  targetRuns: number | null;
  score: {
    runs: number;
    wickets: number;
    legalBalls: number;
    overs: string;
    currentOverNumber: number;
    ballsInCurrentOver: number;
    completedOvers: number;
    runRate: number;
    requiredRunRate: number | null;
    runsNeeded: number | null;
    ballsRemaining: number;
    extras: number;
    wides: number;
    noballs: number;
    fours: number;
    sixes: number;
    dots: number;
    lastSeq: number;
    partnershipRuns: number;
    partnershipBalls: number;
    lastOverRuns: number;
    currentOverBalls: string[];
    recentBalls: string[];
    statusText: string;
  };
  currentBatters: BatterStat[];
  currentBowler: BowlerStat | null;
  battingCard: BatterStat[];
  bowlingCard: BowlerStat[];
  fallOfWickets: Array<{
    wicketNumber: number;
    score: number;
    over: string;
    player: string;
    dismissal: string;
  }>;
  overSummaries: OverSummary[];
  predictionWindow: PredictionEligibility;
  counts: {
    totalDeliveries: number;
    totalPredictions: number;
    totalChatMessages: number;
    connectedFans: number;
  };
}

export interface PredictionEligibility {
  matchId: string;
  innings: number;
  currentOverNumber: number;
  ballsInCurrentOver: number;
  overs: string;
  maxOvers: number;
  lastSeq: number;
  targetOver: number | null;
  isOpen: boolean;
  secondsUntilLock: number;
  reason: string | null;
}

export interface PredictionItem {
  id: number;
  matchId: string;
  userId: number;
  overNumber: number;
  predictedBucket: PredictionBucket;
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  pointsAwarded: number | null;
  status: 'pending' | 'scored';
  createdAt: string;
  scoredAt: string | null;
}

export interface LeaderboardEntry {
  rank: number;
  userId: number;
  username: string;
  avatarColor: string;
  totalPoints: number;
  totalPredictions: number;
  exactPredictions: number;
  adjacentPredictions: number;
  accuracy: number;
}

export interface ChatMessage {
  id: number;
  matchId: string;
  userId: number;
  username: string;
  avatarColor: string;
  role: UserRole;
  message: string;
  createdAt: string;
  clientTempId?: string;
}

export interface AppNotification {
  id: number;
  matchId: string;
  type: 'wicket' | 'boundary' | 'prediction' | 'leaderboard' | 'match';
  title: string;
  body: string;
  createdAt: string;
}

export interface ServerMeta {
  aiConfigured: boolean;
  aiCooldownActive?: boolean;
  aiCooldownReason?: 'quota' | 'auth' | null;
  adminClaimAvailable: boolean;
  adminPasscodeConfigured: boolean;
  simulatorIntervalMs: number;
  connectedFans: number;
}
