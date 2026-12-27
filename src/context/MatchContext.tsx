import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import { buildWsUrl } from '../lib/config.ts';
import type {
  AppNotification,
  BallEvent,
  ChatMessage,
  MatchSnapshot,
  ServerMeta,
} from '../types.ts';

export type WsConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

interface MatchContextValue {
  activeMatchId: string;
  setActiveMatchId: (id: string) => void;
  matches: MatchSnapshot[];
  match: MatchSnapshot | null;
  balls: BallEvent[];
  latestBall: BallEvent | null;
  scorePulseKey: number;
  chatMessages: ChatMessage[];
  notifications: AppNotification[];
  meta: ServerMeta | null;
  wsStatus: WsConnectionStatus;
  connectedFans: number;
  lastSeq: number;
  loading: boolean;
  error: string | null;
  leaderboardVersion: number;
  predictionVersion: number;
  refreshMatches: () => Promise<void>;
  refreshMatch: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  upsertChatMessage: (message: ChatMessage) => void;
  reconnectNow: () => void;
}

const MatchContext = createContext<MatchContextValue | null>(null);

export function MatchProvider({ children }: { children: React.ReactNode }) {
  const [activeMatchId, setActiveMatchId] = useState<string>('demo');
  const [matches, setMatches] = useState<MatchSnapshot[]>([]);
  const [match, setMatch] = useState<MatchSnapshot | null>(null);
  const [balls, setBalls] = useState<BallEvent[]>([]);
  const [scorePulseKey, setScorePulseKey] = useState<number>(0);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [meta, setMeta] = useState<ServerMeta | null>(null);
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('connecting');
  const [connectedFans, setConnectedFans] = useState<number>(0);
  const [lastSeq, setLastSeq] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [leaderboardVersion, setLeaderboardVersion] = useState<number>(0);
  const [predictionVersion, setPredictionVersion] = useState<number>(0);

  const activeMatchIdRef = useRef<string>(activeMatchId);
  const lastSeqRef = useRef<number>(0);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef<number>(0);
  const [wsEpoch, setWsEpoch] = useState<number>(0);

  activeMatchIdRef.current = activeMatchId;

  const advanceLastSeq = useCallback((seq: number) => {
    if (seq > lastSeqRef.current) {
      lastSeqRef.current = seq;
      setLastSeq(seq);
    }
  }, []);

  const resetLastSeq = useCallback(() => {
    lastSeqRef.current = 0;
    setLastSeq(0);
  }, []);

  const mergeIncomingBalls = useCallback(
    (incomingList: BallEvent[]) => {
      if (incomingList.length === 0) return;
      let maxSeq = lastSeqRef.current;
      for (const b of incomingList) {
        if (b.seq > maxSeq) maxSeq = b.seq;
      }
      if (maxSeq > lastSeqRef.current) {
        lastSeqRef.current = maxSeq;
        setLastSeq(maxSeq);
      }
      setBalls((prev) => {
        const seen = new Set(prev.map((b) => b.seq));
        let changed = false;
        const next = [...prev];
        for (const item of incomingList) {
          if (!seen.has(item.seq)) {
            seen.add(item.seq);
            next.push(item);
            changed = true;
          }
        }
        if (!changed) return prev;
        next.sort((a, b) => a.seq - b.seq);
        return next;
      });
    },
    []
  );

  const refreshMatches = useCallback(async () => {
    try {
      const res = await apiFetch<{ matches: MatchSnapshot[] }>('/api/matches');
      setMatches(res.matches);
    } catch {
      // Quietly keep previous list
    }
  }, []);

  const refreshMatch = useCallback(async () => {
    const targetId = activeMatchIdRef.current;
    try {
      const [matchRes, metaRes] = await Promise.all([
        apiFetch<{ match: MatchSnapshot }>(`/api/matches/${encodeURIComponent(targetId)}`),
        apiFetch<ServerMeta>('/api/meta'),
      ]);
      if (activeMatchIdRef.current !== targetId) return;
      setMatch((prev) => {
        if (prev && prev.id === matchRes.match.id && matchRes.match.score.lastSeq < prev.score.lastSeq) {
          return prev;
        }
        return matchRes.match;
      });
      setMeta(metaRes);
      setError(null);
    } catch (err) {
      if (activeMatchIdRef.current !== targetId) return;
      setError(err instanceof Error ? err.message : 'Unable to load match data.');
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await apiFetch<{ notifications: AppNotification[] }>('/api/notifications');
      setNotifications(res.notifications);
    } catch {
      // Ignore transient errors
    }
  }, []);

  // Bootstrap REST data (including stored balls via ?since=0) when active match changes
  useEffect(() => {
    let cancelled = false;
    const targetId = activeMatchId;
    setLoading(true);
    setBalls([]);
    resetLastSeq();

    async function bootstrap() {
      try {
        const [matchesRes, matchRes, ballsRes, chatRes, notifRes, metaRes] = await Promise.all([
          apiFetch<{ matches: MatchSnapshot[] }>('/api/matches'),
          apiFetch<{ match: MatchSnapshot }>(`/api/matches/${encodeURIComponent(targetId)}`),
          apiFetch<{ balls: BallEvent[]; lastSeq: number }>(
            `/api/matches/${encodeURIComponent(targetId)}/balls?since=0`
          ),
          apiFetch<{ messages: ChatMessage[] }>(`/api/matches/${encodeURIComponent(targetId)}/chat`),
          apiFetch<{ notifications: AppNotification[] }>('/api/notifications'),
          apiFetch<ServerMeta>('/api/meta'),
        ]);
        if (cancelled || activeMatchIdRef.current !== targetId) return;
        setMatches(matchesRes.matches);
        setMatch((prev) => {
          if (prev && prev.id === matchRes.match.id && matchRes.match.score.lastSeq < prev.score.lastSeq) {
            return prev;
          }
          return matchRes.match;
        });
        mergeIncomingBalls(ballsRes.balls);
        if (typeof ballsRes.lastSeq === 'number') {
          advanceLastSeq(ballsRes.lastSeq);
        }
        setChatMessages(chatRes.messages);
        setNotifications(notifRes.notifications);
        setMeta(metaRes);
        setConnectedFans(matchRes.match.counts.connectedFans);
        setError(null);
      } catch (err) {
        if (!cancelled && activeMatchIdRef.current === targetId) {
          setError(err instanceof Error ? err.message : 'Failed to connect to KRIKBUZZ LIVE backend.');
        }
      } finally {
        if (!cancelled && activeMatchIdRef.current === targetId) setLoading(false);
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [activeMatchId, advanceLastSeq, mergeIncomingBalls, resetLastSeq]);

  // Persistent native WebSocket with zero-loss replay via ?since=lastSeq
  useEffect(() => {
    let disposed = false;
    const targetId = activeMatchId;

    function connect() {
      if (disposed) return;
      const since = lastSeqRef.current;
      setWsStatus(reconnectAttemptRef.current > 0 ? 'reconnecting' : 'connecting');

      const ws = new WebSocket(buildWsUrl(targetId, since));
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) return;
        reconnectAttemptRef.current = 0;
        setWsStatus('connected');
      };

      ws.onmessage = (event) => {
        if (disposed || activeMatchIdRef.current !== targetId) return;
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'connected') {
            if (typeof msg.connectedFans === 'number') {
              setConnectedFans(msg.connectedFans);
            }
          } else if (msg.type === 'replay_complete') {
            if (typeof msg.lastSeq === 'number') {
              advanceLastSeq(msg.lastSeq);
            }
            if (msg.score) {
              setMatch((prev) => {
                if (!prev) return prev;
                if (typeof msg.score.lastSeq === 'number' && msg.score.lastSeq < prev.score.lastSeq) {
                  return prev;
                }
                return {
                  ...prev,
                  status: msg.status ?? prev.status,
                  score: msg.score,
                  currentBatters: msg.currentBatters ?? prev.currentBatters,
                  currentBowler: msg.currentBowler ?? prev.currentBowler,
                  predictionWindow: msg.predictionWindow ?? prev.predictionWindow,
                  counts: {
                    ...prev.counts,
                    totalDeliveries: Math.max(prev.counts.totalDeliveries, msg.score.lastSeq ?? 0),
                  },
                };
              });
            }
          } else if (msg.type === 'presence') {
            if (typeof msg.connectedFans === 'number') {
              setConnectedFans(msg.connectedFans);
            }
          } else if (msg.type === 'ball' && msg.ball) {
            const incoming: BallEvent = {
              ...msg.ball,
              commentary: msg.commentary ?? msg.ball.commentary,
              commentarySource: msg.commentarySource ?? msg.ball.commentarySource,
              replayed: Boolean(msg.replayed),
            };
            mergeIncomingBalls([incoming]);

            if (!msg.replayed) {
              setScorePulseKey((k) => k + 1);
            }

            if (msg.score) {
              setMatch((prev) => {
                if (!prev) return prev;
                if (typeof msg.score.lastSeq === 'number' && msg.score.lastSeq < prev.score.lastSeq) {
                  return prev;
                }
                return {
                  ...prev,
                  status: msg.status ?? prev.status,
                  score: msg.score,
                  currentBatters: msg.currentBatters ?? prev.currentBatters,
                  currentBowler: msg.currentBowler ?? prev.currentBowler,
                  predictionWindow: msg.predictionWindow ?? prev.predictionWindow,
                  counts: {
                    ...prev.counts,
                    totalDeliveries: Math.max(prev.counts.totalDeliveries, incoming.seq),
                  },
                };
              });
              // Refresh full scorecard tables quietly on live balls so analytics/scorecard stay exact
              if (!msg.replayed && (incoming.isWicket || incoming.ballInOver === 6 || incoming.seq % 3 === 0)) {
                void refreshMatch();
              }
            }
          } else if (msg.type === 'commentary_update') {
            setBalls((prev) =>
              prev.map((b) =>
                b.seq === msg.seq
                  ? {
                      ...b,
                      commentary: msg.commentary,
                      commentarySource: msg.commentarySource,
                    }
                  : b
              )
            );
          } else if (msg.type === 'chat' && msg.message) {
            const incomingChat = msg.message as ChatMessage;
            setChatMessages((prev) => {
              if (
                prev.some(
                  (c) =>
                    c.id === incomingChat.id ||
                    (incomingChat.clientTempId && c.clientTempId === incomingChat.clientTempId)
                )
              ) {
                return prev.map((c) =>
                  c.id === incomingChat.id ||
                  (incomingChat.clientTempId && c.clientTempId === incomingChat.clientTempId)
                    ? { ...c, ...incomingChat }
                    : c
                );
              }
              return [...prev, incomingChat].slice(-120);
            });
          } else if (msg.type === 'notification' && msg.notification) {
            const n = msg.notification as AppNotification;
            setNotifications((prev) => {
              if (prev.some((x) => x.id === n.id)) return prev;
              return [n, ...prev].slice(0, 40);
            });
          } else if (msg.type === 'prediction_scored') {
            setPredictionVersion((v) => v + 1);
            void refreshNotifications();
          } else if (msg.type === 'leaderboard_update') {
            setLeaderboardVersion((v) => v + 1);
          } else if (msg.type === 'simulator_status') {
            setMatch((prev) =>
              prev ? { ...prev, simulatorRunning: Boolean(msg.running) } : prev
            );
          } else if (msg.type === 'match_reset') {
            resetLastSeq();
            setBalls([]);
            setPredictionVersion((v) => v + 1);
            setLeaderboardVersion((v) => v + 1);
            void refreshMatch();
            void refreshNotifications();
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setWsStatus('reconnecting');
        const delay = Math.min(8000, 1000 * Math.pow(1.6, reconnectAttemptRef.current));
        reconnectAttemptRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        if (!disposed) {
          setWsStatus('offline');
        }
      };
    }

    connect();

    // Heartbeat keepalive
    const pingTimer = window.setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping' }));
      }
    }, 25000);

    return () => {
      disposed = true;
      window.clearInterval(pingTimer);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [activeMatchId, wsEpoch, advanceLastSeq, mergeIncomingBalls, resetLastSeq, refreshMatch, refreshNotifications]);

  // Honest HTTP catch-up polling strictly while WebSocket is NOT connected
  useEffect(() => {
    if (wsStatus === 'connected') return;
    let cancelled = false;
    const targetId = activeMatchId;

    const poll = async () => {
      try {
        const since = lastSeqRef.current;
        const [matchRes, ballsRes] = await Promise.all([
          apiFetch<{ match: MatchSnapshot }>(`/api/matches/${encodeURIComponent(targetId)}`),
          apiFetch<{ balls: BallEvent[]; lastSeq: number }>(
            `/api/matches/${encodeURIComponent(targetId)}/balls?since=${since}`
          ),
        ]);
        if (cancelled || activeMatchIdRef.current !== targetId) return;

        // If backend innings reset occurred, align cleanly
        if (matchRes.match.score.lastSeq < lastSeqRef.current) {
          resetLastSeq();
          const fresh = await apiFetch<{ balls: BallEvent[]; lastSeq: number }>(
            `/api/matches/${encodeURIComponent(targetId)}/balls?since=0`
          );
          if (cancelled || activeMatchIdRef.current !== targetId) return;
          setBalls(fresh.balls);
          advanceLastSeq(fresh.lastSeq);
          setMatch(matchRes.match);
          return;
        }

        const hadNewBalls = ballsRes.balls.length > 0;
        if (hadNewBalls) {
          mergeIncomingBalls(ballsRes.balls);
          setScorePulseKey((k) => k + 1);
        }
        setMatch(matchRes.match);
        setError(null);
      } catch {
        // Keep honest status without throwing unhandled rejections
      }
    };

    const timer = window.setInterval(() => {
      void poll();
    }, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [wsStatus, activeMatchId, advanceLastSeq, mergeIncomingBalls, resetLastSeq]);

  const upsertChatMessage = useCallback((incomingChat: ChatMessage) => {
    setChatMessages((prev) => {
      if (
        prev.some(
          (c) =>
            c.id === incomingChat.id ||
            (incomingChat.clientTempId && c.clientTempId === incomingChat.clientTempId)
        )
      ) {
        return prev.map((c) =>
          c.id === incomingChat.id ||
          (incomingChat.clientTempId && c.clientTempId === incomingChat.clientTempId)
            ? { ...c, ...incomingChat }
            : c
        );
      }
      return [...prev, incomingChat].slice(-120);
    });
  }, []);

  const reconnectNow = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
    }
    setWsEpoch((e) => e + 1);
  }, []);

  const latestBall = balls.length > 0 ? balls[balls.length - 1] : null;

  return (
    <MatchContext.Provider
      value={{
        activeMatchId,
        setActiveMatchId,
        matches,
        match,
        balls,
        latestBall,
        scorePulseKey,
        chatMessages,
        notifications,
        meta,
        wsStatus,
        connectedFans,
        lastSeq,
        loading,
        error,
        leaderboardVersion,
        predictionVersion,
        refreshMatches,
        refreshMatch,
        refreshNotifications,
        upsertChatMessage,
        reconnectNow,
      }}
    >
      {children}
    </MatchContext.Provider>
  );
}

export function useMatch(): MatchContextValue {
  const ctx = useContext(MatchContext);
  if (!ctx) throw new Error('useMatch must be used inside MatchProvider');
  return ctx;
}
