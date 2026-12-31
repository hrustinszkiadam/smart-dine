import type { Viewport } from 'next';

/** `--bg` of each theme, until the page knows which one is chosen. */
export const themeColor: Viewport['themeColor'] = [
  { media: '(prefers-color-scheme: light)', color: '#f3f6fc' },
  { media: '(prefers-color-scheme: dark)', color: '#0d1530' },
];
