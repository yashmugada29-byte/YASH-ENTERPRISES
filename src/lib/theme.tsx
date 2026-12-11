import React, { createContext, useContext, useEffect, useState } from 'react';

export type ColorMode = 'light' | 'dark';
export type BrandThemeId = 'emerald' | 'cobalt' | 'indigo' | 'teal';

export interface BrandThemeOption {
  id: BrandThemeId;
  label: string;
  swatch: string;
  chartPrimary: string;
  chartSecondary: string;
}

export const BRAND_THEMES: BrandThemeOption[] = [
  {
    id: 'emerald',
    label: 'Pine Emerald',
    swatch: '#0F766E',
    chartPrimary: '#0F766E',
    chartSecondary: '#0B4F8A',
  },
  {
    id: 'cobalt',
    label: 'Cobalt Clean',
    swatch: '#0B4F8A',
    chartPrimary: '#0B4F8A',
    chartSecondary: '#0F766E',
  },
  {
    id: 'indigo',
    label: 'Royal Indigo',
    swatch: '#3730A3',
    chartPrimary: '#4338CA',
    chartSecondary: '#0F766E',
  },
  {
    id: 'teal',
    label: 'Ocean Clinical',
    swatch: '#0369A1',
    chartPrimary: '#0369A1',
    chartSecondary: '#0D9488',
  },
];

interface ThemeContextValue {
  mode: ColorMode;
  brandTheme: BrandThemeId;
  activeThemeMeta: BrandThemeOption;
  setMode: (mode: ColorMode) => void;
  toggleMode: () => void;
  setBrandTheme: (theme: BrandThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_MODE_KEY = 'yash_enterprises_color_mode';
const STORAGE_ACCENT_KEY = 'yash_enterprises_brand_theme';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ColorMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_MODE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'light';
  });

  const [brandTheme, setBrandThemeState] = useState<BrandThemeId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ACCENT_KEY);
      if (saved === 'emerald' || saved === 'cobalt' || saved === 'indigo' || saved === 'teal') {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'emerald';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_MODE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  }, [mode]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', brandTheme);
    try {
      localStorage.setItem(STORAGE_ACCENT_KEY, brandTheme);
    } catch {
      // Ignore storage errors
    }
  }, [brandTheme]);

  const setMode = (next: ColorMode) => setModeState(next);
  const toggleMode = () => setModeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  const setBrandTheme = (next: BrandThemeId) => setBrandThemeState(next);

  const activeThemeMeta =
    BRAND_THEMES.find((t) => t.id === brandTheme) || BRAND_THEMES[0];

  return (
    <ThemeContext.Provider
      value={{ mode, brandTheme, activeThemeMeta, setMode, toggleMode, setBrandTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
