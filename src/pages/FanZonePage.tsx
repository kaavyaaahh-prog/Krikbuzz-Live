import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Clock,
  RotateCcw,
  Send,
  ShieldAlert,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useMatch } from '../context/MatchContext.tsx';
import { ApiError, apiFetch } from '../lib/api.ts';
import type { ChatMessage } from '../types.ts';

interface PendingChatItem {
  clientTempId: string;
  matchId: string;
  userId: number;
  username: string;
  avatarColor: string;
  role: 'fan' | 'admin';
  message: string;
  createdAt: string;
  status: 'sending' | 'failed';
  errorText?: string;
  canRetry?: boolean;
}

export function FanZonePage() {
  const { isAuthenticated, user } = useAuth();
  const { match, chatMessages, wsStatus, connectedFans, upsertChatMessage } = useMatch();
  const [text, setText] = useState('');
  const [pendingItems, setPendingItems] = useState<PendingChatItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [recentlyConfirmedIds, setRecentlyConfirmedIds] = useState<Set<number>>(new Set());
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Merge confirmed server messages with unconfirmed optimistic/failed bubbles (zero duplicates)
  const displayMessages = useMemo(() => {
    const confirmedTempIds = new Set(
      chatMessages.map((m) => m.clientTempId).filter((v): v is string => Boolean(v))
    );
    const activePending = pendingItems.filter(
      (p) => p.matchId === (match?.id ?? 'demo') && !confirmedTempIds.has(p.clientTempId)
    );
    return { confirmed: chatMessages, pending: activePending };
  }, [chatMessages, pendingItems, match?.id]);

  // Clean up pending entries once WebSocket/REST confirms them
  useEffect(() => {
    const confirmedTempIds = new Set(
      chatMessages.map((m) => m.clientTempId).filter((v): v is string => Boolean(v))
    );
    if (confirmedTempIds.size === 0) return;
    setPendingItems((prev) => prev.filter((p) => !confirmedTempIds.has(p.clientTempId)));
  }, [chatMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayMessages.confirmed.length, displayMessages.pending.length]);

  const dispatchMessage = async (messageText: string, existingTempId?: string) => {
    if (!match || !user) return;
    const clientTempId =
      existingTempId || `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    setError(null);
    setPendingItems((prev) => {
      const nextItem: PendingChatItem = {
        clientTempId,
        matchId: match.id,
        userId: user.id,
        username: user.username,
        avatarColor: user.avatarColor,
        role: user.role,
        message: messageText,
        createdAt: new Date().toISOString(),
        status: 'sending',
      };
      if (existingTempId) {
        return prev.map((item) => (item.clientTempId === existingTempId ? nextItem : item));
      }
      return [...prev, nextItem];
    });

    try {
      const res = await apiFetch<{ message: ChatMessage; moderationProvider: string }>(
        `/api/matches/${encodeURIComponent(match.id)}/chat`,
        {
          method: 'POST',
          timeoutMs: 8000,
          body: JSON.stringify({ message: messageText, clientTempId }),
        }
      );

      // Reconcile immediately into shared context (deduplicated against WS broadcast)
      upsertChatMessage({ ...res.message, clientTempId });
      setRecentlyConfirmedIds((prev) => {
        const next = new Set(prev);
        next.add(res.message.id);
        return next;
      });
      setPendingItems((prev) => prev.filter((p) => p.clientTempId !== clientTempId));
    } catch (err) {
      let friendly = err instanceof Error ? err.message : 'Unable to send message.';
      let canRetry = true;
      if (err instanceof ApiError && err.status === 422) {
        friendly = `Moderation rejected (HTTP 422): ${err.message}`;
        canRetry = false;
      } else if (err instanceof ApiError && err.status === 429) {
        friendly = `Rate limited (HTTP 429): ${err.message}`;
        canRetry = true;
      } else if (err instanceof ApiError && err.status === 408) {
        friendly = 'Send timed out. Please retry.';
        canRetry = true;
      }
      setError(friendly);
      setPendingItems((prev) =>
        prev.map((item) =>
          item.clientTempId === clientTempId
            ? { ...item, status: 'failed', errorText: friendly, canRetry }
            : item
        )
      );
    }
  };

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || !match || !user) return;
    setText('');
    void dispatchMessage(trimmed);
  };

  const dismissPending = (clientTempId: string) => {
    setPendingItems((prev) => prev.filter((p) => p.clientTempId !== clientTempId));
  };

  return (
    <div className="flex flex-col gap-5 h-[calc(100vh-8rem)] min-h-[520px]">
      <div className="flex flex-wrap items-end justify-between gap-3 shrink-0">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Fan Zone — Live Match Chat
          </h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Rate limit: 5 messages per 10 seconds · Automated moderation blocks abusive messages (HTTP 422).
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span
            className="inline-flex items-center gap-1.5 font-medium"
            style={{ color: wsStatus === 'connected' ? 'var(--success)' : 'var(--warning)' }}
          >
            {wsStatus === 'connected' ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {wsStatus === 'connected' ? 'Connected' : 'Reconnecting'}
          </span>
          <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
          <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
            {connectedFans} fans watching
          </span>
        </div>
      </div>

      <section className="surface-card rounded-2xl flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {displayMessages.confirmed.length === 0 && displayMessages.pending.length === 0 ? (
            <div className="m-auto text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              The stands are quiet. Drop the first message for {match?.title || 'this match'}.
            </div>
          ) : (
            <>
              {displayMessages.confirmed.map((msg) => {
                const isMine = user?.id === msg.userId;
                const showSent = isMine && (recentlyConfirmedIds.has(msg.id) || Boolean(msg.clientTempId));
                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-3 max-w-[85%] ${isMine ? 'self-end flex-row-reverse' : 'self-start'}`}
                  >
                    <span
                      className="h-8 w-8 rounded-full inline-flex items-center justify-center text-xs font-bold text-slate-950 shrink-0"
                      style={{ backgroundColor: msg.avatarColor }}
                    >
                      {msg.username.slice(0, 2).toUpperCase()}
                    </span>
                    <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                      <div className="flex items-center gap-2 text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>
                        <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {msg.username}
                        </span>
                        {msg.role === 'admin' && (
                          <span style={{ color: 'var(--accent)' }}>Admin</span>
                        )}
                        <span className="font-mono-num">
                          {new Date(msg.createdAt + (msg.createdAt.endsWith('Z') ? '' : 'Z')).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {showSent && (
                          <span className="inline-flex items-center gap-0.5" style={{ color: 'var(--success)' }}>
                            <Check className="h-3 w-3" />
                            Sent
                          </span>
                        )}
                      </div>
                      <div
                        className="rounded-xl px-4 py-2.5 text-sm leading-relaxed"
                        style={{
                          backgroundColor: isMine ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                          border: `1px solid ${isMine ? 'var(--accent)' : 'var(--border-subtle)'}`,
                          color: 'var(--text-primary)',
                        }}
                      >
                        {msg.message}
                      </div>
                    </div>
                  </div>
                );
              })}

              {displayMessages.pending.map((item) => (
                <div
                  key={item.clientTempId}
                  className="flex items-start gap-3 max-w-[85%] self-end flex-row-reverse"
                >
                  <span
                    className="h-8 w-8 rounded-full inline-flex items-center justify-center text-xs font-bold text-slate-950 shrink-0 opacity-85"
                    style={{ backgroundColor: item.avatarColor }}
                  >
                    {item.username.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="flex flex-col items-end">
                    <div className="flex items-center gap-2 text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>
                      <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {item.username}
                      </span>
                      {item.status === 'sending' ? (
                        <span className="inline-flex items-center gap-1" style={{ color: 'var(--warning)' }}>
                          <Clock className="h-3 w-3" />
                          Sending...
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1" style={{ color: 'var(--danger)' }}>
                          <AlertCircle className="h-3 w-3" />
                          Failed
                        </span>
                      )}
                    </div>
                    <div
                      className="rounded-xl px-4 py-2.5 text-sm leading-relaxed transition-opacity"
                      style={{
                        backgroundColor:
                          item.status === 'failed' ? 'rgba(244, 63, 94, 0.12)' : 'var(--accent-soft)',
                        border: `1px dashed ${item.status === 'failed' ? 'var(--danger)' : 'var(--accent)'}`,
                        color: 'var(--text-primary)',
                        opacity: item.status === 'sending' ? 0.78 : 1,
                      }}
                    >
                      {item.message}
                    </div>
                    {item.status === 'failed' && (
                      <div className="mt-1.5 flex items-center gap-3 text-[11px]">
                        {item.canRetry && (
                          <button
                            type="button"
                            onClick={() => void dispatchMessage(item.message, item.clientTempId)}
                            className="inline-flex items-center gap-1 font-medium cursor-pointer"
                            style={{ color: 'var(--accent)' }}
                          >
                            <RotateCcw className="h-3 w-3" />
                            Retry
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => dismissPending(item.clientTempId)}
                          className="inline-flex items-center gap-1 cursor-pointer"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <X className="h-3 w-3" />
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Footer */}
        <div
          className="p-4 border-t shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface-2)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {error && (
            <div
              role="alert"
              className="mb-3 rounded-lg px-3.5 py-2 text-xs flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'rgba(244, 63, 94, 0.14)',
                border: '1px solid rgba(244, 63, 94, 0.35)',
                color: '#fda4af',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span className="truncate">{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="shrink-0 opacity-80 hover:opacity-100 cursor-pointer"
                aria-label="Dismiss error"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {!isAuthenticated ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Sign in to join the live match conversation.
              </span>
              <Link to="/login" className="btn-primary px-4 py-2 rounded-lg text-xs">
                Sign In to Chat
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                maxLength={280}
                placeholder="React to the latest ball... (Enter to send)"
                className="flex-1 rounded-lg px-4 py-2.5 text-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="button"
                onClick={handleSend}
                disabled={!text.trim()}
                className="btn-primary px-4 py-2.5 rounded-lg text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
