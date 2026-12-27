// Deployment-safe API and WebSocket URL resolver (never hardcodes localhost in production)
const rawApiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';
const rawWsBase = (import.meta.env.VITE_WS_BASE_URL as string | undefined)?.trim() || '';

export const API_BASE_URL = rawApiBase.replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

export function buildWsUrl(matchId: string, since: number): string {
  const query = `matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(String(since))}`;
  if (rawWsBase) {
    return `${rawWsBase.replace(/\/+$/, '')}/ws?${query}`;
  }
  if (API_BASE_URL) {
    const wsFromApi = API_BASE_URL.replace(/^http/i, 'ws');
    return `${wsFromApi}/ws?${query}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws?${query}`;
}

export const ASSETS = {
  heroStadium: '/src/assets/images/hero_stadium_night_1798386383476.jpg',
  pitchBall: '/src/assets/images/pitch_ball_macro_1798386382126.jpg',
  fanCrowd: '/src/assets/images/fan_arena_crowd_1798386382110.jpg',
  analyticsPitch: '/src/assets/images/match_analytics_banner_1798386385401.jpg',
  bowlerAction: '/src/assets/images/bowler_fast_action_1798387430389.jpg',
  batBallCloseup: '/src/assets/images/bat_ball_closeup_1798387430609.jpg',
  stadiumFloodlights: '/src/assets/images/stadium_floodlights_cta_1798387429633.jpg',
} as const;
