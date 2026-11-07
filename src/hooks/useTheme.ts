import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { normalizeTheme } from '@/config/appConfig';
import type { AppThemeMode } from '@/types/settings';

function getSystemPrefersDark(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

export function resolveDarkClass(theme: AppThemeMode, systemDark: boolean): boolean {
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return systemDark;
}

/** Applique la classe `dark` sur <html> selon la préférence utilisateur. */
export function useTheme() {
  const { state } = useAppStore();
  const theme = normalizeTheme(state.config.theme);
  const [systemDark, setSystemDark] = useState(getSystemPrefersDark);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    setSystemDark(mq.matches);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isDark = useMemo(
    () => resolveDarkClass(theme, systemDark),
    [theme, systemDark]
  );

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = isDark ? 'dark' : 'light';
  }, [isDark]);

  return { theme, isDark, systemDark };
}
