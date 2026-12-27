export type UserRole = 'fan' | 'admin';

export interface UserRecord {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  role: UserRole;
  avatar_color: string;
  created_at: string;
}

export interface PublicUser {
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

export interface MatchRecord {
  id: string;
  title: string;
  series: string;
  venue: string;
  format: string;
  team_a: string;
  team_a_code: string;
  team_b: string;
  team_b_code: string;
  batting_team: string;
  bowling_team: string;
  max_overs: number;
  target_runs: number | null;
  innings: number;
  status: 'live' | 'upcoming' | 'completed';
  simulator_running: number;
  toss_note: string;
  created_at: string;
}

export interface BallRecord {
  id: number;
  match_id: string;
  seq: number;
  over_number: number; // 0-indexed completed overs before this ball (0 = 1st over)
  ball_in_over: number; // legal ball number 1..6 (0-based display uses over_number.ball_in_over)
  display_over: string; // e.g. "12.4"
  innings: number;
  batsman: string;
  non_striker: string;
  bowler: string;
  runs_off_bat: number;
  extras: number;
  extra_type: ExtraType;
  total_runs: number;
  is_legal: number; // 1 legal, 0 illegal (wide/noball)
  is_wicket: number;
  wicket_type: string | null;
  dismissed_player: string | null;
  commentary: string;
  commentary_source: CommentarySource;
  event_label: string; // "0" | "1" | "2" | "3" | "4" | "6" | "W" | "WD" | "NB"
  created_at: string;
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
  overNumber: number; // 1-based for display (Over 1, Over 2...)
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
    currentOverNumber: number; // 1-based active over
    ballsInCurrentOver: number; // 0..5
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
  predictionWindow: {
    matchId: string;
    innings: number;
    currentOverNumber: number; // 1-based active over
    ballsInCurrentOver: number; // 0..5 legal balls in active over
    overs: string;
    maxOvers: number;
    lastSeq: number;
    targetOver: number | null; // 1-based next eligible over, or null when closed
    isOpen: boolean;
    secondsUntilLock: number;
    reason: string | null;
  };
  counts: {
    totalDeliveries: number;
    totalPredictions: number;
    totalChatMessages: number;
    connectedFans: number;
  };
}

export interface PredictionRecord {
  id: number;
  match_id: string;
  user_id: number;
  username?: string;
  over_number: number; // 1-based target over
  predicted_bucket: PredictionBucket;
  actual_runs: number | null;
  actual_bucket: PredictionBucket | null;
  points_awarded: number | null;
  status: 'pending' | 'scored';
  created_at: string;
  scored_at: string | null;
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

export interface ChatMessageRecord {
  id: number;
  match_id: string;
  user_id: number;
  username: string;
  avatar_color: string;
  role: UserRole;
  message: string;
  created_at: string;
}

export interface NotificationRecord {
  id: number;
  match_id: string;
  user_id: number | null;
  type: 'wicket' | 'boundary' | 'prediction' | 'leaderboard' | 'match';
  title: string;
  body: string;
  created_at: string;
}
