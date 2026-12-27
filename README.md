# 🏏 KRIKBUZZ LIVE

### Beyond the Score. Experience Every Ball.

<p align="center">
  <strong>An AI-Powered Live Cricket Match Centre</strong>
</p>

<p align="center">
  Follow the match. Explore the insights. Experience the game.
</p>

<p align="center">
  <a href="https://krikbuzz-live-nine-ivory.vercel.app/"><strong>🌐 LIVE DEMO</strong></a>
  &nbsp; • &nbsp;
  <a href="https://github.com/kaavyaaahh-prog/Krikbuzz-Live"><strong>💻 SOURCE CODE</strong></a>
</p>

---

## 🏆 About The Project

**Krikbuzz Live** is an interactive, AI-powered cricket platform built to bring match information, intelligent insights, and fan engagement together in one digital experience.

More than a traditional scoreboard, the platform combines live-style match updates, ball-by-ball commentary, AI-powered match assistance, prediction activities, and interactive fan features.

The application is designed with a modern React frontend, a Node.js backend, real-time WebSocket communication, and persistent SQLite storage.

> **Every delivery has a story. Krikbuzz Live brings that story closer to every fan.**

---

## ✨ Key Features

### 🏏 Live Match Centre
- Interactive cricket scoreboard.
- Match and innings information.
- Ball-by-ball score updates.
- Delivery-level commentary.
- Match situation tracking.

### 🤖 AI Match Assistant
- Ask questions about match situations.
- AI-powered match explanations.
- Context-aware cricket insights.
- Match information grounded in available database records.
- Fallback responses when AI is unavailable.

### 🎯 Match Predictions
- Predict upcoming-over run categories.
- Track prediction history.
- Points-based prediction performance.
- Prediction accuracy tracking.

### 💬 Fan Zone
- Interactive fan discussions.
- Match-related conversations.
- Real-time chat experience.
- Content moderation support.

### 🏆 Leaderboard
- Prediction points tracking.
- Player rankings.
- Performance comparison.
- User activity statistics.

### 👤 User Profile
- User registration and login.
- Personal profile information.
- Prediction statistics.
- Chat activity tracking.

---

## 🖥️ Platform Modules

| Module | Description |
|---|---|
| Dashboard | Match overview and navigation |
| Live Score | Scoreboard and innings details |
| Ball-by-Ball | Delivery updates and commentary |
| AI Assistant | AI-powered match insights |
| Predictions | Upcoming-over prediction activities |
| Fan Zone | Interactive fan discussions |
| Leaderboard | Points and performance rankings |
| My Profile | User information and activity |

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript |
| Build Tool | Vite |
| Styling | Tailwind CSS 4, CSS Variables |
| UI Icons | Lucide React |
| Routing | React Router |
| Charts | Recharts |
| Backend | Node.js, Express.js |
| Real-Time Communication | WebSocket (`ws`) |
| Database | SQLite, better-sqlite3 |
| AI Integration | Google Gemini API (`@google/genai`) |
| Authentication | JWT, bcryptjs |
| Deployment | Vercel frontend |
| Version Control | Git, GitHub |

---

## 🏗️ System Architecture

```text
                 KRIKBUZZ LIVE
                       |
             +---------+---------+
             |                   |
         FRONTEND              BACKEND
             |                   |
       React + Vite         Node.js + Express
             |                   |
       React Router        REST API + WebSocket
             |                   |
             |          +--------+--------+
             |          |        |        |
             |        SQLite   Gemini   Auth
             |          |        AI       |
             +----------+--------+--------+
                       |
                MATCH EXPERIENCE
```

### Architecture Highlights

- React frontend for interactive user experiences.
- Express backend for API operations.
- WebSocket communication for real-time match events.
- SQLite database for persistent application data.
- Gemini integration for AI-powered commentary and match assistance.
- JWT-based authentication and role-based access control.

---

## ⚡ Real-Time & AI Capabilities

### WebSocket Communication
The application uses WebSocket connections to deliver match events to connected clients.

- Match-specific subscriptions.
- Ball event broadcasting.
- Replay-then-live event synchronization.
- Duplicate event protection.
- Live commentary updates.

### AI Integration
Google Gemini integration supports:

- Match commentary generation.
- Ask the Match assistant.
- Match context explanations.
- Chat moderation support.

AI-generated commentary is processed separately from the core match event flow, allowing match updates to remain responsive.

---

## 🔐 Security & Reliability

- Password hashing with bcryptjs.
- JWT-based authentication.
- Role-based admin authorization.
- Parameterized SQLite queries.
- Server-side API key handling.
- Chat rate limiting.
- Chat moderation and audit logging.
- Environment-based configuration.

**Security Note:** API keys, passwords, and private environment variables must never be committed to the repository.

---

## 🚀 Getting Started

Follow these steps to run Krikbuzz Live locally.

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

### 4. Configure Environment Variables

Create a `.env` file using `.env.example` as the reference.

Important variables:

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Gemini AI integration |
| `APP_URL` | Application URL |
| `PORT` | Server port |
| `SQLITE_PATH` | SQLite database location |
| `CORS_ORIGINS` | Allowed frontend origins |
| `VITE_API_BASE_URL` | Optional API base URL |
| `VITE_WS_BASE_URL` | Optional WebSocket URL |
| `ADMIN_BOOTSTRAP_PASSCODE` | Optional admin setup passcode |

Use your own private configuration values. Do not publish secrets.

### 5. Start Development Server

```bash
npm run dev
```

### 6. Build for Production

```bash
npm run build
```

### 7. Start Production Server

```bash
npm start
```

---

## 🧪 Testing

The project includes a server-side test script.

Run:

```bash
npm test
```

TypeScript validation:

```bash
npm run lint
```

---

## 🌐 Live Deployment

**Live Application:**

https://krikbuzz-live-nine-ivory.vercel.app/

**GitHub Repository:**

https://github.com/kaavyaaahh-prog/Krikbuzz-Live

The frontend is deployed on Vercel. The backend requires a persistent Node.js hosting environment for WebSocket communication and persistent SQLite storage. Configure the corresponding API and WebSocket environment variables when deploying the frontend separately.

---

## 📚 What I Learned

Building Krikbuzz Live provided hands-on experience with:

- Modern React application development.
- TypeScript-based frontend architecture.
- Node.js and Express backend development.
- REST API integration.
- Real-time WebSocket communication.
- SQLite database management.
- AI integration using Google Gemini.
- Authentication and authorization.
- Real-time event synchronization.
- Application architecture and deployment.

---

## 👩‍💻 Developer

**Kavya M**

B.E. Computer and Communication Engineering

- **GitHub:** https://github.com/kaavyaaahh-prog
- **LinkedIn:** https://www.linkedin.com/in/kavya-m-4a60133aa/

---

<p align="center">
  <strong>🏏 KRIKBUZZ LIVE</strong>
  <br/>
  Beyond the Score. Experience Every Ball.
  <br/><br/>
  Built with passion for cricket and technology.
</p>
