'use client';

import { useLayoutEffect } from 'react';
import { applyTheme, darkDevice, followOtherPages } from './theme';

/**
 * Applies the theme where the script in the head can't: after a language change, which clears the
 * attributes of <html>, on a page that only the browser renders, and when the device or another tab changes.
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    applyTheme();
    const device = matchMedia(darkDevice);
    device.addEventListener('change', applyTheme);
    const stopFollowing = followOtherPages();
    return () => {
      device.removeEventListener('change', applyTheme);
      stopFollowing();
    };
  }, []);
  return null;
}
