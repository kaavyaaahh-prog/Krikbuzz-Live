import React, { createContext, useContext, useEffect, useState } from 'react';
import { THEMES, THEME_MAP, type ThemeDefinition, type ThemeId } from '../theme/themes.ts';

const STORAGE_KEY = 'krikbuzz-theme';
const DEFAULT_THEME: ThemeId = 'stadium-neon';

interface ThemeContextValue {
  themeId: ThemeId;
  theme: ThemeDefinition;
  themes: ThemeDefinition[];
  setTheme: (id: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readInitialTheme(): ThemeId {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY) as ThemeId | null;
    if (saved && saved in THEME_MAP) return saved;
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_THEME;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeId] = useState<ThemeId>(readInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = themeId;
    const def = THEME_MAP[themeId];
    if (def.mode === 'light') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, themeId);
    } catch {
      // Ignore storage errors
    }
  }, [themeId]);

  const setTheme = (id: ThemeId) => {
    if (id in THEME_MAP) {
      setThemeId(id);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        themeId,
        theme: THEME_MAP[themeId],
        themes: THEMES,
        setTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
