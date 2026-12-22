import { useCallback, useEffect, useState } from 'react';

/**
 * Zentrale Farbschema-Steuerung für das Kickbase Ligasystem:
 *  - 'dark':  Standard-Dark-Mode (#000000 Canvas, Liquid Glass)
 *  - 'light': Editorial-Hell-Modus angelehnt an die hellen Wrapped-Folien
 *             ("Deine Elf" & "Manager-DNA": #f2efe9 Warm Off-White, #07080d Ink, #ff5c3e Akzent)
 */
export const COLOR_THEME_STORAGE_KEY = 'kb_color_theme_v1';
export const DEFAULT_COLOR_THEME = 'dark';

const THEME_META_COLORS = {
  dark: '#000000',
  light: '#f2efe9',
};

const listeners = new Set();

function normalizeTheme(value) {
  return value === 'light' ? 'light' : 'dark';
}

export function getColorTheme() {
  if (typeof window === 'undefined') return DEFAULT_COLOR_THEME;
  try {
    const stored = window.localStorage.getItem(COLOR_THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // ignore storage errors
  }
  const attr = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') : null;
  if (attr === 'light' || attr === 'dark') return attr;
  return DEFAULT_COLOR_THEME;
}

export function applyColorTheme(theme = getColorTheme()) {
  const resolved = normalizeTheme(theme);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.style.colorScheme = resolved;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', THEME_META_COLORS[resolved] || THEME_META_COLORS.dark);
    }
  }
  return resolved;
}

export function setColorTheme(theme) {
  const resolved = normalizeTheme(theme);
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(COLOR_THEME_STORAGE_KEY, resolved);
    }
  } catch {
    // ignore storage errors
  }
  applyColorTheme(resolved);
  listeners.forEach((fn) => {
    try {
      fn(resolved);
    } catch {
      // ignore listener errors
    }
  });
  return resolved;
}

export function toggleColorTheme() {
  return setColorTheme(getColorTheme() === 'light' ? 'dark' : 'light');
}

export function subscribeColorTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useColorTheme() {
  const [theme, setThemeState] = useState(() => getColorTheme());

  useEffect(() => {
    const unsub = subscribeColorTheme((next) => setThemeState(next));
    const onStorage = (e) => {
      if (e.key === COLOR_THEME_STORAGE_KEY) {
        const next = normalizeTheme(e.newValue);
        applyColorTheme(next);
        setThemeState(next);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsub();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setTheme = useCallback((next) => setColorTheme(next), []);
  const toggleTheme = useCallback(() => toggleColorTheme(), []);

  return {
    theme,
    isLight: theme === 'light',
    isDark: theme !== 'light',
    setTheme,
    toggleTheme,
  };
}
