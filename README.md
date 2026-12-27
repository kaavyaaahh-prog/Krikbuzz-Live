# 🏏 KRIKBUZZ LIVE

### Beyond the Score. Experience Every Ball.

**An AI-Powered Real-Time Cricket Match Centre**

<p align="center">
  <a href="https://krikbuzz-live-nine-ivory.vercel.app/">
    🌐 LIVE DEMO
  </a>
  &nbsp; | &nbsp;
  <a href="https://github.com/kaavyaaahh-prog/Krikbuzz-Live">
    💻 GITHUB REPOSITORY
  </a>
</p>

---

## 🚀 Project Overview

Krikbuzz Live is an interactive, AI-powered cricket match platform that brings live-style cricket updates, ball-by-ball commentary, match analytics, fan engagement, and intelligent match assistance together in one application.

The platform combines a React-based frontend with a Node.js and Express backend, WebSocket-based real-time communication, SQLite persistence, and Google Gemini AI integration.

It is designed to provide an engaging cricket experience while demonstrating real-world full-stack development, real-time event processing, database management, and AI integration.

## ✨ Key Features

### 🏏 Live Match Centre
- Interactive cricket scoreboard.
- Match and innings information.
- Ball-by-ball score updates.
- Delivery-level commentary.
- Match situation tracking.

### 🤖 AI Match Assistant
- Ask questions about match situations.
- AI-generated match explanations.
- Context-aware cricket insights.
- Database-grounded answers.
- Deterministic fallback when AI is unavailable.

### 🎯 Match Predictions
- Predict upcoming-over run categories.
- Track prediction history.
- Points-based scoring system.
- Prediction accuracy statistics.
- Leaderboard integration.

*Predictions are a non-monetary, points-based fan activity.*

### 💬 Fan Zone
- Interactive fan discussions.
- Match-related conversations.
- Real-time chat updates.
- AI-assisted chat moderation.
- Message history.

### 🏆 Leaderboard
- User rankings.
- Prediction points.
- Accuracy statistics.
- Performance tracking.

### 👤 User Profiles
- User registration and login.
- Personal profile information.
- Prediction history.
- Chat activity statistics.

### 🔐 Admin & Security
- Admin access management.
- Server-side role verification.
- Match simulator controls.
- Moderation logs.
- Protected API endpoints.

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React 19, TypeScript |
| Build Tool | Vite |
| Routing | React Router |
| Styling | Tailwind CSS 4, CSS Variables |
| Charts | Recharts |
| Icons | Lucide React |
| Backend | Node.js, Express.js |
| Real-Time | WebSocket (`ws`) |
| Database | SQLite, better-sqlite3 |
| AI Integration | Google Gemini (`@google/genai`) |
| Authentication | JWT, bcryptjs |
| Testing | Node.js Test Runner, TypeScript |
| Deployment | Vercel (frontend) |
| Version Control | Git, GitHub |

---

## 🏗️ System Architecture

```text
                 KRIKBUZZ LIVE
                       |
             +---------+---------+
             |                   |
        React 19 SPA        Express Server
          (Vite)                  |
             |            +------+------+
             |            |      |      |
          REST API      Auth   WebSocket AI
             |            |      |      |
             +------------+------+------+
                          |
                    SQLite Database
                          |
       +------------------+------------------+
       |          |          |       |        |
      Users     Matches     Balls  Chat   Predictions
                                      |
                                Notifications
```

**Architecture documentation:** [ARCHITECTURE.md](ARCHITECTURE.md)

---

## 📡 API Reference

Base path: `/api`

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| GET | `/health` | Health check | Public |
| GET | `/meta` | Runtime metadata | Public |
| POST | `/auth/signup` | Register user | Public |
| POST | `/auth/login` | User login | Public |
| GET | `/auth/me` | Current user | Authenticated |
| POST | `/auth/admin-claim` | Claim admin access | Authenticated |
| GET | `/matches` | List matches | Public |
| GET | `/matches/:id` | Match snapshot | Public |
| GET | `/matches/:id/balls?since=:seq` | Ball replay | Public |
| GET | `/matches/:id/predictions/eligibility` | Prediction eligibility | Public |
| GET | `/matches/:id/predictions` | User predictions | Authenticated |
| POST | `/matches/:id/predictions` | Submit prediction | Authenticated |
| GET | `/matches/:id/leaderboard` | Match leaderboard | Public |
| GET | `/matches/:id/chat` | Chat history | Public |
| POST | `/matches/:id/chat` | Submit chat message | Authenticated |
| POST | `/matches/:id/ask` | Ask the Match AI | Authenticated |
| GET | `/matches/:id/analytics` | Match analytics | Public |
| GET | `/notifications` | Notifications feed | Public / Optional Auth |
| GET | `/profile` | User profile summary | Authenticated |
| GET | `/admin/overview` | Admin overview | Admin |
| POST | `/matches/:id/simulate` | Simulator control | Admin |

### WebSocket

```text
/ws?matchId=demo&since=N
```

The WebSocket connection supports match-specific subscriptions and replay-then-live synchronization.

---

## 🧠 AI Usage Log

Krikbuzz Live uses Google Gemini through the `@google/genai` SDK.

| AI Component | Usage | Fallback |
|---|---|---|
| Match Commentary |
