'use client';

import { useEffect } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';

const ALL_PALETTES = [
  'default',
  'monokai',
  'obsidian',
  'nightowl',
  'dracula',
  'nord',
  'solarized',
  'cyberpunk',
  'emerald',
  'sunset',
  'synthwave',
  'catppuccin',
  'tokyonight',
  'rosepine',
  'coffee',
  'midnight',
];

export function ThemeHandler() {
  const theme = useBookmarkStore((s) => s.settings.theme);
  const palette = useBookmarkStore((s) => s.settings.palette) || 'default';

  // Apply dark / light class
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = (isDark: boolean) => {
      if (isDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };

    if (theme === 'dark') {
      applyTheme(true);
    } else if (theme === 'light') {
      applyTheme(false);
    } else {
      // System
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      applyTheme(mediaQuery.matches);

      const listener = (e: MediaQueryListEvent) => applyTheme(e.matches);
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    }
  }, [theme]);

  // Apply palette theme class
  useEffect(() => {
    const root = document.documentElement;
    ALL_PALETTES.forEach((p) => root.classList.remove(`theme-${p}`));
    root.classList.add(`theme-${palette}`);
  }, [palette]);

  return null;
}
