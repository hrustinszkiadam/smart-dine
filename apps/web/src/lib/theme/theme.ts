import { setPreferenceCookie } from '@/lib/preference-cookie';

export const themes = ['light', 'dark', 'system'] as const;
export type Theme = (typeof themes)[number];

const changeEvent = 'themechange';

export function readTheme(cookies: string): Theme {
  const value = /(?:^|; )theme=([^;]*)/.exec(cookies)?.[1];
  return themes.find((theme) => theme === value) ?? 'system';
}

export function applyTheme() {
  dispatchEvent(new Event(changeEvent));
}

export function chooseTheme(theme: Theme) {
  setPreferenceCookie('theme', theme);
  applyTheme();
}

export function subscribeToTheme(onChange: () => void) {
  addEventListener(changeEvent, onChange);
  return () => removeEventListener(changeEvent, onChange);
}

/** Runs in the head before the first paint, so the wrong theme never flashes. */
export const themeScript = `(()=>{const d=matchMedia('(prefers-color-scheme: dark)');const a=()=>{const t=/(?:^|; )theme=(light|dark)(?:;|$)/.exec(document.cookie);document.documentElement.dataset.theme=t?t[1]:d.matches?'dark':'light'};a();d.addEventListener('change',a);addEventListener('${changeEvent}',a)})()`;
