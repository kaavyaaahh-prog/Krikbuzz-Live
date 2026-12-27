import React, { createContext, useCallback, useContext, useState } from 'react';
import { apiFetch, setAuthToken } from '../lib/api.ts';
import type { User } from '../types.ts';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  signup: (username: string, email: string, password: string) => Promise<User>;
  claimAdmin: (passcode?: string) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Token kept strictly in React state memory (never localStorage)
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const applySession = useCallback((nextToken: string | null, nextUser: User | null) => {
    setAuthToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      applySession(res.token, res.user);
      return res.user;
    },
    [applySession]
  );

  const signup = useCallback(
    async (username: string, email: string, password: string) => {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ username, email, password }),
      });
      applySession(res.token, res.user);
      return res.user;
    },
    [applySession]
  );

  const claimAdmin = useCallback(
    async (passcode?: string) => {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/admin-claim', {
        method: 'POST',
        body: JSON.stringify({ passcode: passcode || '' }),
      });
      applySession(res.token, res.user);
      return res.user;
    },
    [applySession]
  );

  const logout = useCallback(() => {
    applySession(null, null);
  }, [applySession]);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiFetch<{ user: User }>('/api/auth/me');
      setUser(res.user);
    } catch {
      applySession(null, null);
    }
  }, [token, applySession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isAdmin: user?.role === 'admin',
        login,
        signup,
        claimAdmin,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
