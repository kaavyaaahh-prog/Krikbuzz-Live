import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { db } from './db.ts';
import { buildMatchSnapshot } from './engine.ts';
import type { BallRecord, MatchRecord, MatchSnapshot, NotificationRecord } from './types.ts';

interface ClientEntry {
  ws: WebSocket;
  matchId: string;
  replaying: boolean;
  highestSentSeq: number;
  buffer: Array<{ seq?: number; payload: string }>;
}

export function serializeBall(ball: BallRecord) {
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
    createdAt: ball.created_at,
  };
}

class MatchRealtimeHub {
  private wss: WebSocketServer | null = null;
  private clients = new Map<string, Set<ClientEntry>>();

  attach(server: HttpServer) {
    this.wss = new WebSocketServer({ noServer: true });

    server.on('upgrade', (req, socket, head) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://localhost');
        if (reqUrl.pathname !== '/ws') {
          socket.destroy();
          return;
        }
        const matchId = reqUrl.searchParams.get('matchId')?.trim() || 'demo';
        const sinceRaw = Number(reqUrl.searchParams.get('since') ?? '0');
        const since = Number.isFinite(sinceRaw) && sinceRaw >= 0 ? Math.floor(sinceRaw) : 0;

        this.wss!.handleUpgrade(req, socket, head, (ws) => {
          this.handleConnection(ws, matchId, since);
        });
      } catch {
        socket.destroy();
      }
    });
  }

  private handleConnection(ws: WebSocket, matchId: string, since: number) {
    const matchRow = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as MatchRecord | undefined;
    if (!matchRow) {
      ws.send(JSON.stringify({ type: 'error', error: `Match "${matchId}" not found.` }));
      ws.close(1008, 'Match not found');
      return;
    }

    const entry: ClientEntry = {
      ws,
      matchId,
      replaying: true,
      highestSentSeq: since,
      buffer: [],
    };

    if (!this.clients.has(matchId)) {
      this.clients.set(matchId, new Set());
    }
    this.clients.get(matchId)!.add(entry);

    // Synchronous SQLite replay so no ball is ever dropped between replay and live stream
    const missedBalls = db
      .prepare('SELECT * FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC')
      .all(matchId, since) as BallRecord[];

    this.safeSend(
      ws,
      JSON.stringify({
        type: 'connected',
        matchId,
        since,
        missedCount: missedBalls.length,
        connectedFans: this.getConnectedCount(matchId),
      })
    );

    for (const ball of missedBalls) {
      const payload = JSON.stringify({
        type: 'ball',
        matchId,
        seq: ball.seq,
        ball: serializeBall(ball),
        commentary: ball.commentary,
        commentarySource: ball.commentary_source,
        replayed: true,
      });
      this.safeSend(ws, payload);
      if (ball.seq > entry.highestSentSeq) {
        entry.highestSentSeq = ball.seq;
      }
    }

    const allBallsForSnapshot = db
      .prepare('SELECT * FROM balls WHERE match_id = ? ORDER BY seq ASC')
      .all(matchId) as BallRecord[];
    const snapshot = buildMatchSnapshot(matchRow, allBallsForSnapshot, {
      totalPredictions: 0,
      totalChatMessages: 0,
      connectedFans: this.getConnectedCount(matchId),
    });

    this.safeSend(
      ws,
      JSON.stringify({
        type: 'replay_complete',
        matchId,
        lastSeq: entry.highestSentSeq,
        status: snapshot.status,
        score: snapshot.score,
        currentBatters: snapshot.currentBatters,
        currentBowler: snapshot.currentBowler,
        predictionWindow: snapshot.predictionWindow,
      })
    );

    // Flush any live events buffered during replay, deduplicating by seq
    const buffered = entry.buffer;
    entry.buffer = [];
    for (const item of buffered) {
      if (typeof item.seq === 'number' && item.seq <= entry.highestSentSeq) {
        continue;
      }
      this.safeSend(ws, item.payload);
      if (typeof item.seq === 'number' && item.seq > entry.highestSentSeq) {
        entry.highestSentSeq = item.seq;
      }
    }
    entry.replaying = false;

    // Broadcast updated presence count
    this.broadcastPresence(matchId);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (msg?.type === 'ping') {
          this.safeSend(ws, JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
      } catch {
        // Ignore malformed client pings
      }
    });

    ws.on('close', () => {
      const set = this.clients.get(matchId);
      if (set) {
        set.delete(entry);
        if (set.size === 0) this.clients.delete(matchId);
      }
      this.broadcastPresence(matchId);
    });

    ws.on('error', () => {
      const set = this.clients.get(matchId);
      if (set) {
        set.delete(entry);
        if (set.size === 0) this.clients.delete(matchId);
      }
    });
  }

  private safeSend(ws: WebSocket, payload: string) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }

  getConnectedCount(matchId: string): number {
    return this.clients.get(matchId)?.size ?? 0;
  }

  getTotalConnected(): number {
    let total = 0;
    for (const set of this.clients.values()) {
      total += set.size;
    }
    return total;
  }

  private broadcastPresence(matchId: string) {
    this.broadcast(matchId, {
      type: 'presence',
      matchId,
      connectedFans: this.getConnectedCount(matchId),
    });
  }

  broadcast(matchId: string, data: Record<string, unknown>, seq?: number) {
    const set = this.clients.get(matchId);
    if (!set || set.size === 0) return;
    const payload = JSON.stringify(data);

    for (const entry of set) {
      if (entry.replaying) {
        entry.buffer.push({ seq, payload });
      } else {
        if (typeof seq === 'number' && seq <= entry.highestSentSeq) {
          continue;
        }
        this.safeSend(entry.ws, payload);
        if (typeof seq === 'number' && seq > entry.highestSentSeq) {
          entry.highestSentSeq = seq;
        }
      }
    }
  }

  broadcastBall(ball: BallRecord, snapshot: MatchSnapshot) {
    this.broadcast(
      ball.match_id,
      {
        type: 'ball',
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
        status: snapshot.status,
      },
      ball.seq
    );
  }

  broadcastCommentaryUpdate(
    matchId: string,
    seq: number,
    commentary: string,
    commentarySource: string
  ) {
    this.broadcast(matchId, {
      type: 'commentary_update',
      matchId,
      seq,
      commentary,
      commentarySource,
    });
  }

  broadcastNotification(notification: NotificationRecord) {
    this.broadcast(notification.match_id, {
      type: 'notification',
      matchId: notification.match_id,
      notification,
    });
  }
}

export const realtimeHub = new MatchRealtimeHub();
