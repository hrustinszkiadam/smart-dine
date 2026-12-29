'use client';

import { useLayoutEffect } from 'react';
import { applyTheme } from './theme';

/** React clears the attributes of <html> when the language changes, so the theme is applied again. */
export function ThemeSync() {
  useLayoutEffect(applyTheme, []);
  return null;
}
