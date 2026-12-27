import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  ChevronRight,
  Flame,
  Menu,
  MessageSquare,
  Mic,
  Palette,
  Radio,
  Sparkles,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import { useMatch } from '../context/MatchContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { ASSETS } from '../lib/config.ts';
import { SafeImage } from '../components/SafeImage.tsx';
import { TeamCrest } from '../components/TeamCrest.tsx';
import { DeliveryBadge } from '../components/DeliveryBadge.tsx';
import { ThemeDrawer, ThemeGrid } from '../components/ThemeSwitcherPanel.tsx';

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Enter the Cricket Arena',
    desc: 'Create your free fan account, pick your favorite broadcast theme, and step straight into the live stadium dashboard.',
    icon: Flame,
  },
  {
    num: '02',
    title: 'Follow Every Ball Live',
    desc: 'Watch every delivery arrive in real time over WebSockets with accurate over math and automatic reconnection replay.',
    icon: Radio,
  },
  {
    num: '03',
    title: 'Make Smart Predictions',
    desc: 'Call 0–5, 6–10, or 11+ runs for the next over before lock. Earn 10 points for exact picks and 3 for adjacent calls.',
    icon: Target,
  },
  {
    num: '04',
    title: 'Challenge the Leaderboard',
    desc: 'Climb the live podium after every completed over while chatting with fellow fans inside a moderated Fan Zone.',
    icon: Trophy,
  },
  {
    num: '05',
    title: 'Ask AI Anything About the Match',
    desc: 'Query top scorers, fall of wickets, run rates, and innings summaries grounded directly in stored match data.',
    icon: Bot,
  },
];

export function LandingPage() {
  const { match, latestBall, wsStatus, connectedFans, scorePulseKey } = useMatch();
  const { isAuthenticated } = useAuth();
  const { theme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [themeDrawerOpen, setThemeDrawerOpen] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [activePrompt, setActivePrompt] = useState(0);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isLiveConnected = wsStatus === 'connected';
  const topBatter = match?.battingCard
    ? [...match.battingCard].sort((a, b) => b.runs - a.runs)[0]
    : null;

  const aiSamplePrompts = [
    {
      q: "What is India's current score and run rate?",
      a: match
        ? `${match.battingTeam} are ${match.score.runs}/${match.score.wickets} after ${match.score.overs} overs with a current run rate of ${match.score.runRate.toFixed(2)}. ${match.score.statusText}.`
        : 'Loading live match snapshot from SQLite...',
    },
    {
      q: 'Who is the current top scorer?',
      a: topBatter
        ? `${topBatter.name} leads with ${topBatter.runs} runs off ${topBatter.balls} balls (SR ${topBatter.strikeRate.toFixed(1)}, ${topBatter.fours} fours, ${topBatter.sixes} sixes).`
        : 'Batter statistics will appear as deliveries are recorded.',
    },
    {
      q: 'How many wickets have fallen so far?',
      a: match
        ? `${match.score.wickets} wicket${match.score.wickets === 1 ? '' : 's'} have fallen in ${match.score.overs} overs. Current partnership: ${match.score.partnershipRuns} runs (${match.score.partnershipBalls} balls).`
        : 'Loading wicket ledger...',
    },
  ];

  const experienceCards = [
    {
      title: 'Live Match Centre',
      desc: 'Broadcast-grade scorecard, crease rotation, target chase equation, and instant live status updates.',
      img: ASSETS.heroStadium,
      icon: Radio,
      to: '/app',
      span: 'md:col-span-6 lg:col-span-7',
    },
    {
      title: 'Ball-by-Ball Commentary',
      desc: 'Every legal and illegal delivery streamed in order with sequence numbers and zero-loss replay.',
      img: ASSETS.bowlerAction,
      icon: Activity,
      to: '/app/ball-by-ball',
      span: 'md:col-span-6 lg:col-span-5',
    },
    {
      title: 'AI Match Commentary',
      desc: 'Short, energetic commentary lines generated asynchronously from factual ball events without delaying scores.',
      img: ASSETS.batBallCloseup,
      icon: Mic,
      to: '/app/ball-by-ball',
      span: 'md:col-span-6 lg:col-span-4',
    },
    {
      title: 'Smart Predictions',
      desc: 'Call the next over before lock with live countdowns and automated 10 / 3 / 0 bucket scoring.',
      img: ASSETS.pitchBall,
      icon: Target,
      to: '/app/predictions',
      span: 'md:col-span-6 lg:col-span-4',
    },
    {
      title: 'Live Leaderboards',
      desc: 'Top-3 podium and real-time rank updates as every over concludes.',
      img: ASSETS.stadiumFloodlights,
      icon: Trophy,
      to: '/app/leaderboard',
      span: 'md:col-span-6 lg:col-span-4',
    },
    {
      title: 'Fan Community',
      desc: 'Moderated live stadium chat with 5 messages per 10 seconds rate limiting and automated abuse rejection.',
      img: ASSETS.fanCrowd,
      icon: MessageSquare,
      to: '/app/fan-zone',
      span: 'md:col-span-6 lg:col-span-4',
    },
    {
      title: 'Ask the Match AI',
      desc: 'Conversational cricket analyst grounded strictly in stored SQLite match data with zero invented stats.',
      img: null,
      icon: Bot,
      to: '/app/ask-ai',
      span: 'md:col-span-6 lg:col-span-4',
    },
    {
      title: 'Match Analytics',
      desc: 'Interactive Recharts graphs for runs per over, run rate progression, boundaries, and bowling economy.',
      img: ASSETS.analyticsPitch,
      icon: BarChart3,
      to: '/app/analytics',
      span: 'md:col-span-12 lg:col-span-4',
    },
  ];

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ color: 'var(--text-primary)' }}
    >
      {/* Premium Scroll-Reactive Navbar */}
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          scrolled ? 'h-16 border-b shadow-lg' : 'h-20 border-b border-transparent'
        }`}
        style={{
          backgroundColor: scrolled ? 'var(--header-bg)' : 'rgba(6, 10, 13, 0.25)',
          borderColor: scrolled ? 'var(--border-subtle)' : 'transparent',
          backdropFilter: scrolled ? 'blur(16px)' : 'blur(4px)',
        }}
      >
        <div className="max-w-7xl mx-auto h-full px-5 lg:px-8 flex items-center justify-between gap-6">
          <a
            href="#home"
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            KRIKBUZZ <span style={{ color: 'var(--accent)' }}>LIVE</span>
          </a>

          <nav className="hidden xl:flex items-center gap-6 text-[13px] font-medium text-white/85">
            <a href="#home" className="hover:text-white transition-colors whitespace-nowrap">
              Home
            </a>
            <a href="#live-matches" className="hover:text-white transition-colors whitespace-nowrap">
              Live Matches
            </a>
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap">
              Features
            </a>
            <a href="#ai-experience" className="hover:text-white transition-colors whitespace-nowrap">
              AI Experience
            </a>
            <a href="#themes" className="hover:text-white transition-colors whitespace-nowrap">
              Themes
            </a>
            <a href="#about" className="hover:text-white transition-colors whitespace-nowrap">
              About
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setThemeDrawerOpen(true)}
              className="h-9 w-9 rounded-lg inline-flex items-center justify-center text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Open theme selector"
              title={`Theme: ${theme.name}`}
            >
              <Palette className="h-4 w-4" />
            </button>

            {isAuthenticated ? (
              <Link
                to="/app"
                className="btn-primary px-4 py-2 rounded-lg text-xs whitespace-nowrap shrink-0"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 text-xs font-semibold text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="btn-primary px-4 py-2 rounded-lg text-xs whitespace-nowrap shrink-0"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="md:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg text-white cursor-pointer"
            style={{
              backgroundColor: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.2)',
            }}
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div
            className="md:hidden px-5 py-5 border-b flex flex-col gap-3.5 text-sm font-medium text-white shadow-2xl"
            style={{
              backgroundColor: 'rgba(8, 12, 18, 0.96)',
              borderColor: 'var(--border-subtle)',
              backdropFilter: 'blur(16px)',
            }}
          >
            <a href="#home" onClick={() => setMobileMenuOpen(false)}>Home</a>
            <a href="#live-matches" onClick={() => setMobileMenuOpen(false)}>Live Matches</a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)}>Features</a>
            <a href="#ai-experience" onClick={() => setMobileMenuOpen(false)}>AI Experience</a>
            <a href="#themes" onClick={() => setMobileMenuOpen(false)}>Themes</a>
            <a href="#about" onClick={() => setMobileMenuOpen(false)}>About</a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setThemeDrawerOpen(true);
              }}
              className="text-left inline-flex items-center gap-2 py-1 text-white/85"
            >
              <Palette className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              Themes ({theme.name})
            </button>
            <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-3">
              {isAuthenticated ? (
                <Link
                  to="/app"
                  className="col-span-2 btn-primary text-center py-2.5 rounded-lg text-sm"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Open Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="text-center py-2.5 rounded-lg text-sm border border-white/20"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Login
                  </Link>
                  <Link
                    to="/signup"
                    className="btn-primary text-center py-2.5 rounded-lg text-sm"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* 1. CINEMATIC HERO SECTION */}
      <section
        id="home"
        className="relative min-h-screen flex items-center overflow-hidden pt-20"
      >
        <div className="absolute inset-0 overflow-hidden">
          <SafeImage
            src={ASSETS.heroStadium}
            alt="Floodlit international cricket stadium packed with fans at night"
            className="w-full h-full object-cover animate-slow-zoom"
            fallbackLabel="KRIKBUZZ LIVE Stadium"
          />
        </div>
        <div
          className="absolute inset-0"
          style={{ background: 'var(--hero-scrim)' }}
          aria-hidden="true"
        />
        {/* Dynamic Stadium Lighting Glow */}
        <div
          className="absolute -top-32 -left-24 w-[520px] h-[520px] rounded-full blur-3xl opacity-25 pointer-events-none"
          style={{ background: 'var(--accent)' }}
          aria-hidden="true"
        />
        <div
          className="absolute bottom-0 right-0 w-[620px] h-[380px] rounded-full blur-3xl opacity-15 pointer-events-none"
          style={{ background: 'var(--accent-secondary)' }}
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-5 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-white/85 animate-hero-rise">
              <span className="inline-flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${isLiveConnected ? 'animate-pulse' : ''}`}
                  style={{ backgroundColor: isLiveConnected ? 'var(--accent)' : '#f59e0b' }}
                  aria-hidden="true"
                />
                {isLiveConnected ? 'Live Stream Connected' : 'Connecting Live Feed'}
              </span>
              <span className="text-white/40" aria-hidden="true">·</span>
              <span>AI-Powered Cricket Experience</span>
              <span className="text-white/40" aria-hidden="true">·</span>
              <span>India AI Open</span>
            </div>

            <h1
              className="font-poster uppercase tracking-wide text-white leading-[0.93] animate-hero-rise-delay"
              style={{ fontSize: 'clamp(3.6rem, 7.6vw, 6.75rem)' }}
            >
              Cricket is more than a game.
              <span className="block mt-1" style={{ color: 'var(--accent)' }}>
                It&apos;s an experience.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-white/80 max-w-xl leading-relaxed animate-hero-rise-delay-2">
              Experience every delivery, every boundary and every game-changing moment with
              intelligent live cricket insights.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2 animate-hero-rise-delay-2">
              <a
                href="#live-matches"
                className="px-6 py-3.5 rounded-xl text-xs sm:text-sm font-bold tracking-wide uppercase inline-flex items-center gap-2 text-white whitespace-nowrap shrink-0 transition-all hover:bg-white/20"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.1)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  backdropFilter: 'blur(8px)',
                }}
              >
                Explore the Experience
                <ChevronRight className="h-4 w-4" />
              </a>
              <Link
                to={isAuthenticated ? '/app' : '/signup'}
                className="btn-primary px-7 py-3.5 rounded-xl text-xs sm:text-sm uppercase tracking-wide inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                {isAuthenticated ? 'Enter Dashboard' : 'Get Started'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Right Hero: Live Match Preview Card + Action Photo Accent */}
          <div className="lg:col-span-5 flex flex-col gap-4 animate-hero-rise-delay-2">
            <div
              className="rounded-2xl p-6 shadow-2xl relative overflow-hidden"
              style={{
                backgroundColor: 'rgba(9, 14, 22, 0.84)',
                border: '1px solid rgba(255,255,255,0.18)',
                backdropFilter: 'blur(18px)',
              }}
            >
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                  <span
                    className="h-2 w-2 rounded-full animate-pulse"
                    style={{ backgroundColor: 'var(--accent)' }}
                    aria-hidden="true"
                  />
                  LIVE · {match?.format || 'T20I'} Demo Match
                </span>
                <span className="text-[11px] font-mono-num text-white/60">
                  Seq #{match?.score.lastSeq ?? 0}
                </span>
              </div>

              <div className="mt-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <TeamCrest code={match?.teamACode || 'IND'} size="lg" />
                  <div>
                    <div className="font-heading font-bold text-white text-base">
                      {match?.battingTeam || 'India'}
                    </div>
                    <div className="text-xs text-white/60">
                      vs {match?.bowlingTeam || 'Australia'}
                    </div>
                  </div>
                </div>
                <div key={scorePulseKey} className="text-right animate-score-flash">
                  <div className="font-mono-num text-4xl font-bold text-white leading-none">
                    {match ? `${match.score.runs}/${match.score.wickets}` : '--/--'}
                  </div>
                  <div className="font-mono-num text-xs mt-1.5" style={{ color: 'var(--accent)' }}>
                    {match ? `${match.score.overs} ov · CRR ${match.score.runRate.toFixed(2)}` : 'Syncing'}
                  </div>
                </div>
              </div>

              <div className="mt-4 text-xs text-white/75">
                {match?.score.statusText || 'Connecting to live ball-by-ball simulation...'}
              </div>

              <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(match?.score.currentOverBalls ?? []).slice(-6).map((ev, idx) => (
                    <DeliveryBadge key={idx} label={ev} size="sm" />
                  ))}
                </div>
                <Link
                  to={isAuthenticated ? '/app/ball-by-ball' : '/login'}
                  className="text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  style={{ color: 'var(--accent)' }}
                >
                  View Match <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Bowler Action Preview Strip */}
            <div className="hidden sm:grid grid-cols-12 rounded-2xl overflow-hidden border border-white/15 bg-black/55 backdrop-blur-md">
              <div className="col-span-5 relative h-28 overflow-hidden">
                <SafeImage
                  src={ASSETS.bowlerAction}
                  alt="Fast bowler mid-delivery stride under stadium lights"
                  className="w-full h-full object-cover object-top"
                  fallbackLabel="Live Ball"
                />
              </div>
              <div className="col-span-7 p-4 flex flex-col justify-center gap-1">
                <div className="text-[11px] font-mono-num text-white/55">
                  {latestBall ? `Ball ${latestBall.displayOver} · ${latestBall.bowler}` : 'Latest Commentary'}
                </div>
                <p className="text-xs text-white/90 line-clamp-2 leading-relaxed">
                  {latestBall?.commentary || 'Waiting for next delivery from the live simulator.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. LIVE MATCH SHOWCASE */}
      <section
        id="live-matches"
        className="border-y"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-7xl mx-auto px-5 lg:px-8 py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: 'var(--accent)' }}>
                Live Match Showcase
              </div>
              <h2 className="font-poster text-4xl sm:text-5xl tracking-wide uppercase">
                Right Now in the Arena
              </h2>
            </div>
            <p className="text-sm max-w-md" style={{ color: 'var(--text-secondary)' }}>
              Real match state streamed directly from our persistent Node.js simulator and SQLite
              database — never hardcoded static figures.
            </p>
          </div>

          <div
            className="rounded-3xl overflow-hidden grid lg:grid-cols-12 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px solid var(--border-strong)',
            }}
          >
            {/* Photographic Left Banner */}
            <div className="lg:col-span-5 relative min-h-[260px] overflow-hidden group">
              <SafeImage
                src={ASSETS.pitchBall}
                alt="Crimson cricket ball resting on pitch crease"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                fallbackLabel="India vs Australia"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex flex-col justify-end p-6"
              >
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-white mb-1.5">
                  <span
                    className="h-2 w-2 rounded-full animate-pulse"
                    style={{ backgroundColor: 'var(--accent)' }}
                    aria-hidden="true"
                  />
                  LIVE · {match?.format || 'T20I'} Demo Simulation
                </div>
                <div className="font-heading font-bold text-white text-xl">
                  {match?.title || 'India vs Australia'}
                </div>
                <div className="text-xs text-white/75 mt-1">
                  {match?.venue || 'M. Chinnaswamy Stadium, Bengaluru'}
                </div>
              </div>
            </div>

            {/* Live Stats Right Panel */}
            <div className="lg:col-span-7 p-6 lg:p-9 flex flex-col justify-between gap-6">
              <div className="flex flex-wrap items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <TeamCrest code={match?.teamACode || 'IND'} size="lg" />
                  <div>
                    <div className="font-heading text-xl font-bold">{match?.teamA || 'India'}</div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Chasing {match?.targetRuns ?? 189}</div>
                  </div>
                </div>

                <span className="font-poster text-2xl tracking-wider opacity-50">VS</span>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="font-heading text-xl font-bold">{match?.teamB || 'Australia'}</div>
                    <div className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                      {match?.targetRuns ? `${match.targetRuns - 1}/6 (20.0)` : '1st Innings'}
                    </div>
                  </div>
                  <TeamCrest code={match?.teamBCode || 'AUS'} size="lg" />
                </div>
              </div>

              <div
                className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-y"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Live Score</div>
                  <div className="font-mono-num text-2xl sm:text-3xl font-bold" style={{ color: 'var(--accent)' }}>
                    {match ? `${match.score.runs}/${match.score.wickets}` : '--/--'}
                  </div>
                </div>
                <div>
                  <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Overs</div>
                  <div className="font-mono-num text-2xl sm:text-3xl font-bold">
                    {match?.score.overs ?? '0.0'}
                  </div>
                </div>
                <div>
                  <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Run Rate</div>
                  <div className="font-mono-num text-2xl sm:text-3xl font-bold">
                    {match ? match.score.runRate.toFixed(2) : '0.00'}
                  </div>
                </div>
                <div>
                  <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>Wickets</div>
                  <div className="font-mono-num text-2xl sm:text-3xl font-bold">
                    {match ? `${match.score.wickets}/10` : '0/10'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs mr-1" style={{ color: 'var(--text-muted)' }}>Last Balls:</span>
                  {(match?.score.recentBalls ?? []).slice(-6).map((ev, idx) => (
                    <DeliveryBadge key={idx} label={ev} size="sm" />
                  ))}
                </div>
                <Link
                  to={isAuthenticated ? '/app/ball-by-ball' : '/login'}
                  state={{ from: '/app/ball-by-ball' }}
                  className="btn-primary px-6 py-2.5 rounded-xl text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  View Match
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. CRICKET EXPERIENCE SECTION */}
      <section id="features" className="max-w-7xl mx-auto w-full px-5 lg:px-8 py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: 'var(--accent)' }}>
              The Complete Platform
            </div>
            <h2 className="font-poster text-4xl sm:text-6xl tracking-wide uppercase leading-none">
              Every Ball Has a Story.
            </h2>
          </div>
          <p className="text-sm max-w-md" style={{ color: 'var(--text-secondary)' }}>
            Eight integrated cricket experiences powered by real-time streams, persistent storage,
            and intelligent match analysis.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {experienceCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                to={isAuthenticated ? card.to : '/login'}
                state={{ from: card.to }}
                className={`${card.span} group relative rounded-2xl overflow-hidden min-h-[270px] flex flex-col justify-end p-6 transition-all`}
                style={{ border: '1px solid var(--border-subtle)' }}
              >
                {card.img ? (
                  <>
                    <SafeImage
                      src={card.img}
                      alt={card.title}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      fallbackLabel={card.title}
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/52 to-black/15 transition-opacity group-hover:opacity-95"
                      aria-hidden="true"
                    />
                  </>
                ) : (
                  <div
                    className="absolute inset-0 flex flex-col justify-start p-6"
                    style={{
                      background:
                        'radial-gradient(circle at 80% 20%, var(--accent-soft), var(--bg-surface-2) 65%)',
                    }}
                  >
                    <div
                      className="rounded-xl p-3 max-w-[260px] text-[11px] font-mono-num"
                      style={{
                        backgroundColor: 'rgba(0,0,0,0.4)',
                        border: '1px solid var(--border-strong)',
                        color: 'var(--accent)',
                      }}
                    >
                      &ldquo;Who is the top scorer right now?&rdquo;
                    </div>
                  </div>
                )}

                <div className="relative z-10 flex flex-col gap-2">
                  <div
                    className="h-9 w-9 rounded-lg inline-flex items-center justify-center mb-1"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      border: '1px solid var(--accent)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3
                    className="font-heading text-xl font-bold"
                    style={{ color: card.img ? '#ffffff' : 'var(--text-primary)' }}
                  >
                    {card.title}
                  </h3>
                  <p
                    className="text-sm leading-relaxed"
                    style={{ color: card.img ? 'rgba(255,255,255,0.8)' : 'var(--text-secondary)' }}
                  >
                    {card.desc}
                  </p>
                  <span
                    className="mt-1 text-xs font-semibold inline-flex items-center gap-1 transition-transform group-hover:translate-x-1"
                    style={{ color: 'var(--accent)' }}
                  >
                    Launch Module <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. HOW IT WORKS */}
      <section
        className="border-y"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-7xl mx-auto px-5 lg:px-8 py-24">
          <div className="max-w-xl mb-12">
            <div className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: 'var(--accent)' }}>
              How It Works
            </div>
            <h2 className="font-poster text-4xl sm:text-5xl tracking-wide uppercase">
              Five Steps Into the Match
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {HOW_IT_WORKS_STEPS.map((step, idx) => {
              const Icon = step.icon;
              const active = idx === activeStep;
              return (
                <button
                  key={step.num}
                  type="button"
                  onMouseEnter={() => setActiveStep(idx)}
                  onClick={() => setActiveStep(idx)}
                  className="text-left rounded-2xl p-5 flex flex-col justify-between gap-5 cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-poster text-3xl tracking-wider" style={{ color: 'var(--accent)' }}>
                      {step.num}
                    </span>
                    <Icon className="h-4 w-4" style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }} />
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-base leading-snug">{step.title}</h3>
                    <p className="text-xs mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {step.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. AI CRICKET EXPERIENCE */}
      <section id="ai-experience" className="max-w-7xl mx-auto w-full px-5 lg:px-8 py-24">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
              <Sparkles className="h-4 w-4" />
              <span>AI Cricket Intelligence</span>
            </div>
            <h2 className="font-poster text-4xl sm:text-6xl tracking-wide uppercase leading-[0.96]">
              Meet Your AI Cricket Companion.
            </h2>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Every answer, commentary line, and insight is grounded directly in stored SQLite match
              records so you get crisp, honest cricket intelligence without hallucinated stats.
            </p>

            <div className="grid sm:grid-cols-2 gap-3.5 text-sm">
              {[
                'AI-powered match insights',
                'Match-based question answering',
                'Non-blocking ball-by-ball commentary',
                'Intelligent prediction tracking',
                'Real-time statistics & charts',
                'Honest fallback mode disclosure',
              ].map((feat) => (
                <div
                  key={feat}
                  className="flex items-center gap-2.5 text-xs sm:text-sm"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--accent)' }}
                    aria-hidden="true"
                  />
                  {feat}
                </div>
              ))}
            </div>

            <div className="pt-2">
              <Link
                to={isAuthenticated ? '/app/ask-ai' : '/signup'}
                state={{ from: '/app/ask-ai' }}
                className="btn-primary px-6 py-3 rounded-xl text-sm inline-flex items-center gap-2"
              >
                Ask the Match AI
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Interactive AI Companion Preview */}
          <div className="lg:col-span-6">
            <div
              className="rounded-3xl p-6 sm:p-7 shadow-2xl flex flex-col gap-5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                boxShadow: '0 24px 60px -18px var(--accent-glow)',
              }}
            >
              <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center gap-2.5">
                  <div
                    className="h-9 w-9 rounded-lg inline-flex items-center justify-center"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    <Bot className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-heading font-semibold text-sm">Ask the Match</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Live Preview · {match?.title || 'India vs Australia'}
                    </div>
                  </div>
                </div>
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--accent)' }}>
                  {match ? `${match.score.runs}/${match.score.wickets}` : '--/--'}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {aiSamplePrompts.map((p, idx) => (
                  <button
                    key={p.q}
                    type="button"
                    onClick={() => setActivePrompt(idx)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: activePrompt === idx ? 'var(--accent)' : 'var(--bg-surface-2)',
                      color: activePrompt === idx ? 'var(--accent-fg)' : 'var(--text-secondary)',
                      border: `1px solid ${activePrompt === idx ? 'var(--accent)' : 'var(--border-subtle)'}`,
                    }}
                  >
                    {p.q}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-3">
                <div
                  className="self-end rounded-2xl px-4 py-2.5 text-xs sm:text-sm max-w-[85%]"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                    fontWeight: 600,
                  }}
                >
                  {aiSamplePrompts[activePrompt].q}
                </div>
                <div
                  className="self-start rounded-2xl px-4 py-3 text-xs sm:text-sm max-w-[92%] leading-relaxed"
                  style={{
                    backgroundColor: 'var(--bg-surface-2)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {aiSamplePrompts[activePrompt].a}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. 12 DISTINCT THEMES */}
      <section
        id="themes"
        className="border-y"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-7xl mx-auto px-5 lg:px-8 py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: 'var(--accent)' }}>
                Theme Customization System
              </div>
              <h2 className="font-poster text-4xl sm:text-5xl tracking-wide uppercase">
                12 Broadcast Stadium Themes
              </h2>
            </div>
            <p className="text-sm max-w-md" style={{ color: 'var(--text-secondary)' }}>
              Switch instantly across every page, chart, modal, and button — saved automatically in
              your browser.
            </p>
          </div>
          <ThemeGrid />
        </div>
      </section>

      {/* 7. ABOUT / LIVE DEMO METRICS */}
      <section id="about" className="max-w-7xl mx-auto w-full px-5 lg:px-8 py-24">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 rounded-3xl overflow-hidden aspect-[16/10] relative group" style={{ border: '1px solid var(--border-subtle)' }}>
            <SafeImage
              src={ASSETS.analyticsPitch}
              alt="Aerial view looking straight down a cricket pitch under night stadium lights"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              fallbackLabel="About KRIKBUZZ LIVE"
            />
          </div>

          <div className="lg:col-span-6 flex flex-col gap-5">
            <div className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
              About Krikbuzz Live
            </div>
            <h2 className="font-poster text-4xl sm:text-5xl tracking-wide uppercase leading-none">
              Built for the Final Over
            </h2>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Developed for the India AI Open challenge, KRIKBUZZ LIVE combines an expressive React
              frontend with a persistent Node.js Express + WebSocket engine, SQLite WAL persistence,
              JWT + bcrypt authentication, and grounded Gemini AI services.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {[
                { label: 'Fans Live', value: connectedFans },
                { label: 'Deliveries', value: match?.counts.totalDeliveries ?? 0 },
                { label: 'Predictions', value: match?.counts.totalPredictions ?? 0 },
                { label: 'Chats', value: match?.counts.totalChatMessages ?? 0 },
              ].map((m) => (
                <div key={m.label} className="surface-card rounded-xl p-3.5">
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{m.label}</div>
                  <div className="font-mono-num text-2xl font-bold mt-0.5" style={{ color: 'var(--accent)' }}>
                    {m.value}
                  </div>
                </div>
              ))}
            </div>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Live counts read directly from the running demo backend.
            </span>
          </div>
        </div>
      </section>

      {/* 8. FINAL CALL TO ACTION */}
      <section className="relative overflow-hidden py-28">
        <SafeImage
          src={ASSETS.stadiumFloodlights}
          alt="Towering cricket stadium floodlights glowing above packed grandstands"
          className="absolute inset-0 w-full h-full object-cover"
          fallbackLabel="Join KRIKBUZZ LIVE"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(6,10,13,0.82) 0%, rgba(6,10,13,0.72) 50%, rgba(6,10,13,0.92) 100%)',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-4xl mx-auto px-5 text-center flex flex-col items-center gap-5">
          <h2
            className="font-poster uppercase tracking-wide text-white leading-[0.95]"
            style={{ fontSize: 'clamp(3rem, 6.5vw, 5.5rem)' }}
          >
            The Next Big Moment <span style={{ color: 'var(--accent)' }}>Is Live.</span>
          </h2>
          <p className="text-base sm:text-lg text-white/85 max-w-lg">
            Don&apos;t just watch cricket. Experience every moment.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
            <Link
              to={isAuthenticated ? '/app' : '/signup'}
              className="btn-primary px-8 py-4 rounded-xl text-sm uppercase tracking-wide inline-flex items-center gap-2"
            >
              Join Krikbuzz Live
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 9. FOOTER */}
      <footer
        className="border-t px-5 lg:px-8 py-12"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5">
            <div className="font-display font-extrabold text-lg tracking-tight">
              KRIKBUZZ <span style={{ color: 'var(--accent)' }}>LIVE</span>
            </div>
            <p className="text-xs mt-2 max-w-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              AI-powered real-time cricket experience built with live WebSocket ball replay,
              predictions, leaderboards, moderated community chat, and grounded match analytics.
            </p>
          </div>

          <div className="md:col-span-4 flex flex-wrap gap-x-6 gap-y-2.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            <a href="#about" className="hover:underline">About</a>
            <a href="#features" className="hover:underline">Features</a>
            <a href="#live-matches" className="hover:underline">Live Matches</a>
            <a href="#ai-experience" className="hover:underline">AI Experience</a>
            <a href="#themes" className="hover:underline">Themes</a>
          </div>

          <div className="md:col-span-3 flex md:justify-end items-center gap-4 text-xs font-medium">
            <Link to="/login" className="hover:underline" style={{ color: 'var(--text-secondary)' }}>
              Login
            </Link>
            <Link to="/signup" className="btn-primary px-4 py-2 rounded-lg text-xs">
              Signup
            </Link>
          </div>
        </div>

        <div
          className="max-w-7xl mx-auto mt-8 pt-6 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          <span>© {new Date().getFullYear()} KRIKBUZZ LIVE. All rights reserved.</span>
          <span>Every Ball. Every Moment. Every Fan.</span>
        </div>
      </footer>

      <ThemeDrawer open={themeDrawerOpen} onClose={() => setThemeDrawerOpen(false)} />
    </div>
  );
}
