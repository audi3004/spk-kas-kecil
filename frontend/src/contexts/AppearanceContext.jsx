import { appearanceScales } from './appearanceScales';
import { createContext, useContext, useEffect, useState } from 'react';
import blueLight from 'primereact/resources/themes/lara-light-blue/theme.css?url';
import blueDark from 'primereact/resources/themes/lara-dark-blue/theme.css?url';
import greenLight from 'primereact/resources/themes/lara-light-teal/theme.css?url';
import greenDark from 'primereact/resources/themes/lara-dark-teal/theme.css?url';
const Context = createContext(null);
const defaults = { color: 'blue', mode: 'system', scale: 'normal' };
const themes = {
  blue: { light: blueLight, dark: blueDark },
  green: { light: greenLight, dark: greenDark },
};
function read() {
  try {
    const p = JSON.parse(localStorage.getItem('appearance'));
    return {
      color: ['blue', 'green'].includes(p?.color) ? p.color : defaults.color,
      mode: ['light', 'dark', 'system'].includes(p?.mode)
        ? p.mode
        : defaults.mode,
      scale: appearanceScales.some((option) => option.value === p?.scale)
        ? p.scale
        : defaults.scale,
    };
  } catch {
    return defaults;
  }
}
export function AppearanceProvider({ children }) {
  const [preferences, setPreferences] = useState(read),
    [systemDark, setSystemDark] = useState(
      () => matchMedia('(prefers-color-scheme: dark)').matches,
    ),
    [themeError, setThemeError] = useState(false);
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const fn = (e) => setSystemDark(e.matches);
    media.addEventListener('change', fn);
    return () => media.removeEventListener('change', fn);
  }, []);
  const mode =
    preferences.mode === 'system'
      ? systemDark
        ? 'dark'
        : 'light'
      : preferences.mode;
  useEffect(() => {
    try {
      localStorage.setItem('appearance', JSON.stringify(preferences));
    } catch {
      /* Penyimpanan dapat diblokir browser. */
    }
    const scale = appearanceScales.find(
      (option) => option.value === preferences.scale,
    );
    document.documentElement.style.fontSize = `${scale?.size || 14}px`;
  }, [preferences]);
  useEffect(() => {
    const old = document.getElementById('prime-theme');
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = themes[preferences.color][mode];
    link.onload = () => {
      old?.remove();
      link.id = 'prime-theme';
      document.documentElement.style.colorScheme = mode;
      setThemeError(false);
    };
    link.onerror = () => {
      link.remove();
      setThemeError(true);
    };
    document.head.appendChild(link);
    return () => {
      link.onload = null;
      link.onerror = null;
      if (link.id !== 'prime-theme') link.remove();
    };
  }, [preferences.color, mode]);
  return (
    <Context.Provider
      value={{
        preferences,
        update: (key, value) => setPreferences((p) => ({ ...p, [key]: value })),
        reset: () => setPreferences(defaults),
        themeError,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useAppearance = () => useContext(Context);
