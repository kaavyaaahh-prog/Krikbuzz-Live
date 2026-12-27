import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { MatchProvider } from './context/MatchContext.tsx';
import { DashboardLayout } from './components/DashboardLayout.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { OverviewPage } from './pages/OverviewPage.tsx';
import { LiveMatchesPage } from './pages/LiveMatchesPage.tsx';
import { ScorecardPage } from './pages/ScorecardPage.tsx';
import { BallByBallPage } from './pages/BallByBallPage.tsx';
import { PredictionsPage } from './pages/PredictionsPage.tsx';
import { LeaderboardPage } from './pages/LeaderboardPage.tsx';
import { FanZonePage } from './pages/FanZonePage.tsx';
import { AskAiPage } from './pages/AskAiPage.tsx';
import { AnalyticsPage } from './pages/AnalyticsPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

function ProtectedRoute({ children }: { children: React.ReactElement }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MatchProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<AuthPage initialMode="login" />} />
              <Route path="/signup" element={<AuthPage initialMode="signup" />} />

              <Route
                path="/app"
                element={
                  <ProtectedRoute>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<OverviewPage />} />
                <Route path="matches" element={<LiveMatchesPage />} />
                <Route path="scorecard" element={<ScorecardPage />} />
                <Route path="ball-by-ball" element={<BallByBallPage />} />
                <Route path="predictions" element={<PredictionsPage />} />
                <Route path="leaderboard" element={<LeaderboardPage />} />
                <Route path="fan-zone" element={<FanZonePage />} />
                <Route path="ask-ai" element={<AskAiPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="admin" element={<AdminPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </MatchProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
