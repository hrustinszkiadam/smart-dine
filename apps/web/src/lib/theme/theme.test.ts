// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTheme, readTheme, themeScript } from './theme';
import { ThemeSync } from './theme-sync';

describe('readTheme', () => {
  it.each([
    ['', 'system'],
    ['locale=hu; theme=dark', 'dark'],
    ['theme=light; locale=hu', 'light'],
    ['theme=pink', 'system'],
    ['other-theme=dark', 'system'],
  ])('reads %j as %s', (cookies, theme) => {
    expect(readTheme(cookies)).toBe(theme);
  });
});

// oxlint-disable-next-line no-eval -- the script is a string that browsers run as is
const runScript = () => (0, eval)(themeScript);

const color = () =>
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

describe('the theme on the page', () => {
  const { dataset } = document.documentElement;
  const device = Object.assign(new EventTarget(), { matches: false });
  let cookies: string;

  beforeEach(() => {
    cookies = '';
    device.matches = false;
    delete dataset.theme;
    vi.stubGlobal('matchMedia', () => device);
    vi.spyOn(document, 'cookie', 'get').mockImplementation(() => cookies);
  });

  it.each([
    { cookies: '', matches: false, theme: 'light' },
    { cookies: '', matches: true, theme: 'dark' },
    { cookies: 'theme=system', matches: true, theme: 'dark' },
    { cookies: 'locale=hu; theme=light', matches: true, theme: 'light' },
    { cookies: 'theme=dark', matches: false, theme: 'dark' },
  ])(
    'is $theme for "$cookies" on a device where dark is $matches',
    ({ theme, ...visitor }) => {
      cookies = visitor.cookies;
      device.matches = visitor.matches;

      runScript();
      expect(dataset.theme).toBe(theme);

      delete dataset.theme;
      applyTheme();
      expect(dataset.theme).toBe(theme);
    },
  );

  it('colors the browser bar before the tags that the page brings along', () => {
    applyTheme();
    const own = color();
    document.head.append(
      Object.assign(document.createElement('meta'), { name: 'theme-color' }),
    );
    applyTheme();
    expect(color()).toBe(own);
    expect(document.querySelectorAll('#theme-color')).toHaveLength(1);
  });

  it('follows the device until the visitor chooses a theme', () => {
    // Also without the script, which React doesn't run on a page that only the browser renders
    render(createElement(ThemeSync));
    expect(dataset.theme).toBe('light');

    device.matches = true;
    device.dispatchEvent(new Event('change'));
    expect(dataset.theme).toBe('dark');

    cookies = 'theme=light';
    applyTheme();
    expect(dataset.theme).toBe('light');
  });
});
