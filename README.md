# KRIKBUZZ LIVE

> **Every Ball. Every Moment. Every Fan.**

A full-stack real-time cricket intelligence platform built for the **INDIA AI OPEN** challenge on Unstop. Features live WebSocket ball-by-ball streaming with zero-loss reconnection replay, asynchronous Gemini AI commentary, a strictly grounded "Ask the Match" assistant, interactive over predictions, a live fan podium leaderboard, rate-limited & moderated fan chat, rich Recharts analytics, an RBAC-protected admin simulator panel, and **10 genuinely distinct broadcast themes**.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, React Router v7, Tailwind CSS v4, Recharts, Lucide Icons
- **Backend:** Node.js 22, Express 4, Native WebSocket (`ws`), SQLite (`better-sqlite3`, WAL mode), JWT (`jsonwebtoken`), `bcryptjs`
- **AI Integration:** `@google/genai` Interactions API (`gemini-helium`) — server-side only, with transparent fallbacks when `GEMINI_API_KEY` is unconfigured

---

## Local Installation & Run

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional: set GEMINI_API_KEY for live Gemini AI)
cp .env.example .env

# 3. Start full-stack dev server (Express + WebSocket + Vite middleware on port 3000)
npm run dev

# 4. Run backend unit tests
npm test

# 5. Build for production (frontend -> dist/, backend -> dist-server/server.mjs)
npm run build

# 6. Run production build
npm start
```

---

## Environment Variables

| Variable | Side | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Backend | Optional Gemini API key for live commentary, Ask the Match AI, and chat moderation. Falls back transparently when unset. |
| `PORT` | Backend | HTTP & WebSocket server port (defaults to `3000`). |
| `SQLITE_PATH` | Backend | File path for persistent SQLite storage (defaults to `./data/krikbuzz.db`). |
| `CORS_ORIGINS` | Backend | Comma-separated allowed frontend origins when deployed separately (e.g. `https://krikbuzz.vercel.app`). |
| `ADMIN_BOOTSTRAP_PASSCODE` | Backend | Optional passcode required to elevate an account to `admin`. If unset and no admin exists yet, the first signed-in user may claim the admin role once via `/app/admin`. |
| `VITE_API_BASE_URL` | Frontend | Optional backend origin for separate Vercel deployment (leave empty for same-origin). |
| `VITE_WS_BASE_URL` | Frontend | Optional WebSocket origin (e.g. `wss://api.yourdomain.com`). |

---

## Required API Contract

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{"status":"ok"}` |
| `POST` | `/api/auth/signup` | Public | Create a fan account (`username`, `email`, `password`), returns JWT + user |
| `POST` | `/api/auth/login` | Public | Authenticate with email/username + password, returns JWT + user |
| `GET` | `/api/matches` | Public | List seeded demo matches with live computed snapshots |
| `GET` | `/api/matches/:id/balls?since=:seq` | Public | Replay all recorded balls strictly after sequence number `seq` |
| `POST` | `/api/matches/:id/predictions` | Bearer JWT | Submit next-over prediction (`0-5`, `6-10`, `11+`) before over locks |
| `GET` | `/api/matches/:id/leaderboard` | Public | Ranked fan leaderboard (includes `myEntry` if Bearer token sent) |
| `POST` | `/api/matches/:id/chat` | Bearer JWT | Send live chat message (5 msgs / 10s limit; HTTP 422 on abusive content) |
| `POST` | `/api/matches/:id/ask` | Bearer JWT | Grounded "Ask the Match" Q&A strictly from SQLite match data |
| `POST` | `/api/matches/:id/simulate` | Admin JWT | Control simulator: `{ action: "start" | "stop" | "step" | "reset" }` |

### WebSocket Stream

```
/ws?matchId=demo&since=0
```

- On connect, the hub synchronously replays every missed delivery with `seq > since` in strict ascending order while buffering any concurrent live broadcasts.
- Buffered events with `seq <= highestSentSeq` are deduplicated before flushing, guaranteeing **zero lost balls and zero duplicates** between replay and live subscription.
- Every ball message includes `type: "ball"`, increasing `seq`, `ball` payload, `commentary`, and `commentarySource` (`"gemini"` or `"fallback"`).

---

## Deployment Guide

### Frontend on Vercel

1. Connect this repository to Vercel.
2. Build command: `npm run build` · Output directory: `dist`.
3. `vercel.json` is preconfigured with SPA rewrites so refreshing nested routes like `/app/ball-by-ball` or `/app/predictions` resolves cleanly to `index.html`.
4. Set environment variables in Vercel:
   - `VITE_API_BASE_URL=https://your-persistent-backend-url`
   - `VITE_WS_BASE_URL=wss://your-persistent-backend-url`

### Backend on a Persistent Node.js Host (Railway / Render / Fly.io / Cloud Run with Persistent Disk)

> **Important:** Do **not** deploy the backend simulator or WebSocket hub onto Vercel serverless functions. Use a long-running Node.js service with persistent disk storage mounted for `SQLITE_PATH`.

1. Mount a persistent volume (e.g. `/data`).
2. Set `SQLITE_PATH=/data/krikbuzz.db`.
3. Set `CORS_ORIGINS=https://your-vercel-app.vercel.app`.
4. Optionally set `GEMINI_API_KEY` and `ADMIN_BOOTSTRAP_PASSCODE`.
5. Build command: `npm run build:server` · Start command: `npm start` (`node dist-server/server.mjs`).

---

## Admin Access

- In development/fresh deployments without `ADMIN_BOOTSTRAP_PASSCODE`, sign up normally, visit `/app/admin`, and click **Claim First Admin Account**. The one-time claim locks atomically once an admin exists.
- In production, set `ADMIN_BOOTSTRAP_PASSCODE` in the backend environment to guard admin elevation via constant-time comparison.
