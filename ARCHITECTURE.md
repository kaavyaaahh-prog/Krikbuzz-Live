# KRIKBUZZ LIVE — Architecture

## System Overview

KRIKBUZZ LIVE separates presentation (React SPA deployable on Vercel) from authoritative real-time state, authentication, persistence, and AI orchestration (long-running Node.js Express + WebSocket server backed by SQLite).

```
┌─────────────────────────────────┐
│ React 19 + Vite + Recharts SPA  │
│ (Vercel / Static CDN)           │
│ - 10 CSS-variable Themes        │
│ - React Router nested routes    │
│ - JWT held strictly in memory   │
└───────────────┬─────────────────┘
                │ HTTPS REST (VITE_API_BASE_URL)
                │ WSS /ws?matchId=demo&since=N
                ▼
┌─────────────────────────────────┐
│ Node.js Express + ws Server     │
│ (Persistent Host / Port 3000)   │
│ - JWT + bcrypt auth & RBAC      │
│ - Rate limit (5 msgs / 10s)     │
│ - Continuous Ball Simulator     │
│ - Zero-loss Replay-then-Live    │
└───────────┬───────────┬─────────┘
            │           │
            ▼           ▼
┌──────────────────┐  ┌───────────────────────────┐
│ SQLite (WAL)     │  │ Gemini API (@google/genai)│
│ Persistent disk  │  │ Server-side only          │
│ - users          │  │ - Non-blocking commentary │
│ - matches        │  │ - Grounded Ask the Match  │
│ - balls          │  │ - Chat moderation (422)   │
│ - predictions    │  └───────────────────────────┘
│ - chat_messages  │
│ - moderation_logs│
│ - notifications  │
└──────────────────┘
```

## Database Schema (SQLite WAL)

1. **`users`**: `id`, `username` (unique nocase), `email` (unique nocase), `password_hash`, `role` (`fan` | `admin`), `avatar_color`, `created_at`
2. **`matches`**: `id` (`demo`, etc.), `title`, `series`, `venue`, `format`, teams, `max_overs`, `target_runs`, `innings`, `status`, `simulator_running`, `toss_note`
3. **`balls`**: `id`, `match_id`, `seq` (unique per match), `over_number`, `ball_in_over`, `display_over`, `batsman`, `non_striker`, `bowler`, `runs_off_bat`, `extras`, `extra_type`, `total_runs`, `is_legal` (`0`/`1`), `is_wicket`, `wicket_type`, `dismissed_player`, `commentary`, `commentary_source` (`gemini` | `fallback` | `pending`), `event_label`, `created_at`
4. **`predictions`**: `id`, `match_id`, `user_id`, `over_number`, `predicted_bucket` (`0-5` | `6-10` | `11+`), `actual_runs`, `actual_bucket`, `points_awarded`, `status` (`pending` | `scored`), unique constraint `(match_id, user_id, over_number)`
5. **`chat_messages`**: `id`, `match_id`, `user_id`, `message`, `created_at`
6. **`moderation_logs`**: `id`, `match_id`, `user_id`, `username`, `message`, `reason`, `provider`, `action` (`allowed` | `rejected`), `created_at`
7. **`notifications`**: `id`, `match_id`, `user_id` (nullable for match-wide alerts), `type`, `title`, `body`, `created_at`

## Key Engineering Guarantees

### 1. Accurate Cricket Over Accounting
- `is_legal = 1` deliveries advance `legalBalls`, bowler overs, and over boundaries (`Math.floor(legalBalls / 6)`).
- Wides (`extra_type = 'wide'`) and no-balls (`extra_type = 'noball'`) record `is_legal = 0`, contribute runs/extras to the team total and bowler runs conceded, and **never** increment the legal ball count.

### 2. Zero-Loss WebSocket Replay-then-Live Handshake
When a client connects to `/ws?matchId=demo&since=S`:
1. The socket is registered into the match subscriber set with `replaying = true` and an empty live buffer.
2. SQLite synchronously queries `balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC`.
3. Every missed ball is emitted in order while live events arriving concurrently enter the socket's buffer.
4. Once replay finishes, buffered live events with `seq > highestSentSeq` are flushed and `replaying` becomes `false`.
5. Client state deduplicates by `seq` as a second layer of defense.

### 3. Non-Blocking AI Commentary Pipeline
1. Every simulated ball is written to SQLite and broadcast immediately over WebSocket with factual fallback commentary.
2. A fire-and-forget async task invokes Gemini (`gemini-helium`) using strictly the structured ball facts JSON.
3. On completion, the SQLite row updates to `commentary_source = 'gemini'` and a `commentary_update` frame patches connected clients live.

### 4. Grounded Ask the Match Assistant
- Every Q&A call reads the authoritative SQLite snapshot (score, batters, bowlers, fall of wickets, over summaries, last 24 deliveries).
- System instructions forbid hallucinating stats and instruct explicit refusal when requested information is absent.
- When no AI key is configured, a transparent deterministic database query fallback answers strictly from the snapshot and explicitly labels its source.

### 5. Security Safeguards
- Passwords hashed with `bcryptjs` (salt rounds: 10).
- JWT session tokens held strictly in JS memory (`Authorization: Bearer`), signed with an environment secret or ephemeral `crypto.randomBytes(32)` fallback.
- All SQLite queries use parameterized prepared statements.
- Chat endpoints enforce a sliding-window rate limit (5 messages / 10s per user) and reject abusive content with HTTP 422 while recording audit entries in `moderation_logs`.
- Admin simulator controls require verified `role === 'admin'` on the server.
- `GEMINI_API_KEY` never leaves the backend server process.
