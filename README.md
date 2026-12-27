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
| Match Commentary | Generates contextual delivery commentary | Factual fallback commentary |
| Ask the Match | Answers questions using the current match snapshot | Deterministic database-based answers |
| Chat Moderation | Evaluates messages before publication | Moderation fallback when AI is unavailable |

### AI Implementation Notes

- Gemini API calls are performed on the backend.
- API keys are stored in environment variables.
- Commentary generation runs asynchronously.
- Match events are persisted and broadcast without waiting for AI commentary.
- Match questions use structured database information.
- AI responses do not replace authoritative match records.

**AI SDK:** `@google/genai`

**Configured model:** `gemini-helium`

---

## ✅ Feature Status

| Feature | Status |
|---|---|
| React frontend | Implemented |
| Express REST API | Implemented |
| User authentication | Implemented |
| JWT authorization | Implemented |
| SQLite persistence | Implemented |
| Live match simulator | Implemented |
| WebSocket event streaming | Implemented |
| Ball-by-ball replay | Implemented |
| AI commentary | Implemented with fallback |
| Ask the Match AI | Implemented with fallback |
| Chat moderation | Implemented with fallback |
| Fan chat | Implemented |
| Match predictions | Implemented |
| Leaderboard | Implemented |
| Match analytics | Implemented |
| Admin controls | Implemented |

*Status describes the implementation in the repository. Live deployment and external service availability may depend on environment configuration.*

---

## 🔑 Test Login & Access

There are no hard-coded public demo credentials in the repository.

### Fan Account

1. Open the live application.
2. Use the Sign Up option.
3. Create an account with a valid email address and password.
4. Sign in using the newly created account.

**Password requirement:** Minimum 8 characters.

### Admin Account

Admin access is controlled by the backend.

- Configure `ADMIN_BOOTSTRAP_PASSCODE` when a bootstrap passcode is required.
- Use the admin-claim flow with an authenticated account.
- Admin permissions are verified on the server.

No private admin credentials or passcodes are included in this repository.

---

## ⚙️ Environment Configuration

The repository includes an `.env.example` file.

Copy it to create your local `.env` file.

```bash
cp .env.example .env
```

### Environment Variables

| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Google Gemini API key |
| `APP_URL` | Hosted application URL |
| `PORT` | Backend port (default: 3000) |
| `SQLITE_PATH` | SQLite database file location |
| `CORS_ORIGINS` | Allowed frontend origins |
| `VITE_API_BASE_URL` | Optional separate backend URL |
| `VITE_WS_BASE_URL` | Optional WebSocket backend URL |
| `ADMIN_BOOTSTRAP_PASSCODE` | Optional admin bootstrap passcode |

Example values and comments are maintained in `.env.example`.

**Security:**
- Never commit `.env`.
- Never expose Gemini API keys in frontend code.
- Never publish admin passcodes.
- Use persistent storage for the SQLite database in production.
- Configure the backend and frontend URLs correctly when deployed separately.

---

## 🚀 Getting Started

### Prerequisites

- Node.js
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/kaavyaaahh-prog/Krikbuzz-Live.git
```

### 2. Navigate to the Project

```bash
cd Krikbuzz-Live
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment

Create `.env` from `.env.example` and configure the required values.

### 5. Run Development Server

```bash
npm run dev
```

The Express server starts with Vite development middleware.

### 6. Build the Application

```bash
npm run build
```

### 7. Start Production Server

```bash
npm start
```

---

## 🧪 Testing & Validation

The project includes a server-side automated test suite.

### Run Tests

```bash
npm test
```

### TypeScript Validation

```bash
npm run lint
```

### Production Build

```bash
npm run build
```

### Test Coverage Areas

- Cricket over calculations.
- Legal ball accounting.
- Wides and no-ball handling.
- Wicket calculations.
- Prediction scoring.
- Prediction eligibility.
- Leaderboard calculations.
- Deterministic match-question fallback.

**Test execution log:** Run the commands above in the current checkout and record the actual results before competition submission. No unverified pass result is claimed here.

---

## 📦 Project Structure

```text
Krikbuzz-Live/
│
├── data/
├── dist-server/
├── server/
│   └── tests/
│
├── src/
│
├── .env.example
├── .gitignore
├── ARCHITECTURE.md
├── index.html
├── package.json
├── package-lock.json
├── server.ts
├── tsconfig.json
├── vercel.json
└── README.md
```

---

## 🌐 Live Deployment

**Live Application:**

https://krikbuzz-live-nine-ivory.vercel.app/

**GitHub Repository:**

https://github.com/kaavyaaahh-prog/Krikbuzz-Live

The frontend is deployed on Vercel. The Node.js backend requires a persistent hosting environment for WebSocket communication and SQLite persistence. When frontend and backend are hosted separately, configure `VITE_API_BASE_URL`, `VITE_WS_BASE_URL`, and `CORS_ORIGINS` accordingly.

---

## 📚 Learning Outcomes

Developing Krikbuzz Live provided practical experience in:

- Full-stack application architecture.
- React and TypeScript development.
- REST API development and integration.
- Real-time WebSocket communication.
- SQLite database design.
- AI integration using Google Gemini.
- Authentication and role-based access control.
- Automated testing.
- Real-time event synchronization.
- Application deployment and configuration.

---

## 👩‍💻 Developer

**Kavya M**

B.E. Computer and Communication Engineering

GitHub: https://github.com/kaavyaaahh-prog

LinkedIn: https://www.linkedin.com/in/kavya-m-4a60133aa/

---

<p align="center">
  <strong>🏏 KRIKBUZZ LIVE</strong>
  <br/>
  Beyond the Score. Experience Every Ball.
  <br/><br/>
  Built with passion for Cricket & Technology.
</p>
