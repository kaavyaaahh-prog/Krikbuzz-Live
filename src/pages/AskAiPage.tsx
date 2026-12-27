import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Loader2, RotateCcw, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useMatch } from '../context/MatchContext.tsx';
import { ApiError, apiFetch } from '../lib/api.ts';

interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  source?: string;
  notice?: string | null;
  asOfScore?: string;
  latencyMs?: number;
  failedQuestion?: string;
}

const SUGGESTIONS = [
  'Who is the top scorer?',
  'How many wickets have fallen?',
  'What is the current run rate?',
  'How many runs were scored in the last over?',
  "What is India's current score?",
  'Summarize the innings.',
];

export function AskAiPage() {
  const { isAuthenticated } = useAuth();
  const { match, meta } = useMatch();
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const inFlightRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  useEffect(() => {
    if (!loading) {
      setElapsedMs(0);
      return;
    }
    const start = performance.now();
    const timer = window.setInterval(() => {
      setElapsedMs(Math.round(performance.now() - start));
    }, 100);
    return () => window.clearInterval(timer);
  }, [loading]);

  const ask = async (questionText: string, options?: { skipAppendUser?: boolean }) => {
    const q = questionText.trim();
    if (!q || !match || !isAuthenticated || inFlightRef.current) return;

    inFlightRef.current = true;
    if (!options?.skipAppendUser) {
      setMessages((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'user',
          content: q,
        },
      ]);
      setInput('');
    }
    setLoading(true);

    try {
      const res = await apiFetch<{
        answer: string;
        source: string;
        model: string | null;
        notice?: string | null;
        asOfScore: string;
        latencyMs?: number;
      }>(`/api/matches/${encodeURIComponent(match.id)}/ask`, {
        method: 'POST',
        timeoutMs: 10000,
        body: JSON.stringify({ question: q }),
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: res.answer,
          source:
            res.source === 'gemini'
              ? `Gemini (${res.model || 'gemini-helium'}) · Grounded in SQLite`
              : 'SQLite Match Data Fallback',
          notice: res.notice ?? null,
          asOfScore: res.asOfScore,
          latencyMs: res.latencyMs,
        },
      ]);
    } catch (err) {
      const friendly =
        err instanceof ApiError && err.status === 408
          ? 'The assistant took too long to respond. Please try again.'
          : err instanceof Error
          ? err.message
          : 'Unable to answer right now. Please try again.';

      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: friendly,
          source: 'Request Error',
          failedQuestion: q,
        },
      ]);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const statusLabel = !meta?.aiConfigured
    ? 'DB fallback active'
    : meta.aiCooldownActive
    ? 'Fast DB fallback (AI quota cooldown)'
    : 'Gemini API active';

  return (
    <div className="flex flex-col gap-5 h-[calc(100vh-8rem)] min-h-[540px]">
      <div className="flex flex-wrap items-end justify-between gap-3 shrink-0">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Ask the Match — AI Assistant
          </h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Strictly grounded in live SQLite match records · Never invents missing statistics.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {statusLabel}
          </span>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              className="px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Chat
            </button>
          )}
        </div>
      </div>

      {/* Suggested Questions */}
      <div className="flex flex-wrap gap-2 shrink-0">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={!isAuthenticated || loading}
            onClick={() => void ask(s)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Chat Viewport */}
      <section className="surface-card rounded-2xl flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {messages.length === 0 ? (
            <div className="m-auto max-w-md text-center flex flex-col items-center gap-3">
              <Bot className="h-10 w-10" style={{ color: 'var(--accent)' }} />
              <div className="font-heading font-semibold text-base">
                Query {match?.title || 'the live match'}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Select a suggested question above or ask anything about batters, bowlers, fall of
                wickets, extras, partnerships, or recent overs.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user' ? 'self-end' : 'self-start'
                }`}
                style={{
                  backgroundColor: m.role === 'user' ? 'var(--accent)' : 'var(--bg-surface-2)',
                  color: m.role === 'user' ? 'var(--accent-fg)' : 'var(--text-primary)',
                  border: m.role === 'user' ? 'none' : '1px solid var(--border-subtle)',
                }}
              >
                <div>{m.content}</div>
                {m.notice && (
                  <div className="mt-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {m.notice}
                  </div>
                )}
                {m.failedQuestion && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void ask(m.failedQuestion!, { skipAppendUser: true })}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
                    style={{ color: 'var(--accent)' }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry question
                  </button>
                )}
                {m.source && (
                  <div
                    className="mt-2 pt-2 border-t text-[11px] flex flex-wrap items-center gap-2"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    <span>{m.source}</span>
                    {m.asOfScore && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">Snapshot: {m.asOfScore}</span>
                      </>
                    )}
                    {typeof m.latencyMs === 'number' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{m.latencyMs}ms</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div
              className="self-start rounded-2xl px-4 py-3 text-xs flex items-center gap-2"
              style={{
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: 'var(--accent)' }} />
              <span>Analyzing live match records...</span>
              <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                {(elapsedMs / 1000).toFixed(1)}s
              </span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div
          className="p-4 border-t shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface-2)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {!isAuthenticated ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Sign in to ask grounded questions against the live match database.
              </span>
              <Link to="/login" className="btn-primary px-4 py-2 rounded-lg text-xs">
                Sign In
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void ask(input);
                  }
                }}
                maxLength={400}
                placeholder="Ask about top scorer, wickets, run rate, or last over..."
                className="flex-1 rounded-lg px-4 py-2.5 text-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="button"
                disabled={loading || !input.trim()}
                onClick={() => void ask(input)}
                className="btn-primary px-4 py-2.5 rounded-lg text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Ask</span>
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
