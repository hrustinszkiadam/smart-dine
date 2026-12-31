import { setPreferenceCookie } from '@/lib/preference-cookie';

export const themes = ['light', 'dark', 'system'] as const;
export type Theme = (typeof themes)[number];

const changeEvent = 'themechange';
const channel = 'theme';
export const darkDevice = '(prefers-color-scheme: dark)';

export function readTheme(cookies: string): Theme {
  const value = /(?:^|; )theme=([^;]*)/.exec(cookies)?.[1];
  return themes.find((theme) => theme === value) ?? 'system';
}

/** The first tag wins. The page's own ones are replaced at every navigation. */
function themeColorTag() {
  const own = document.querySelector<HTMLMetaElement>('#theme-color');
  if (own) return own;
  const tag = document.createElement('meta');
  tag.id = 'theme-color';
  tag.name = 'theme-color';
  document.head.prepend(tag);
  return tag;
}

export function applyTheme() {
  const chosen = readTheme(document.cookie);
  const device = matchMedia(darkDevice).matches ? 'dark' : 'light';
  document.documentElement.dataset.theme =
    chosen === 'system' ? device : chosen;
  const { backgroundColor } = getComputedStyle(document.documentElement);
  themeColorTag().content = backgroundColor;
  dispatchEvent(new Event(changeEvent));
}

export function chooseTheme(theme: Theme) {
  setPreferenceCookie('theme', theme);
  applyTheme();
  const others = new BroadcastChannel(channel);
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- only windows have one
  others.postMessage(theme);
  others.close();
}

/** The site's other tabs. */
export function followOtherPages() {
  const others = new BroadcastChannel(channel);
  others.addEventListener('message', applyTheme);
  return () => others.close();
}

export function subscribeToTheme(onChange: () => void) {
  addEventListener(changeEvent, onChange);
  return () => removeEventListener(changeEvent, onChange);
}

/** Runs in the head before the first paint, so the wrong theme never flashes. */
export const themeScript = `(()=>{const t=/(?:^|; )theme=(light|dark)(?:;|$)/.exec(document.cookie);document.documentElement.dataset.theme=t?t[1]:matchMedia('${darkDevice}').matches?'dark':'light'})()`;
