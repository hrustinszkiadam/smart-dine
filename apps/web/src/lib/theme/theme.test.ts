// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTheme, readTheme, themeScript } from './theme';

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

describe('themeScript', () => {
  const device = {
    matches: false,
    onChange: () => {},
    addEventListener(_: string, listener: () => void) {
      this.onChange = listener;
    },
  };
  let cookies = '';

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => device);
    vi.spyOn(document, 'cookie', 'get').mockImplementation(() => cookies);
  });

  it('follows the device until the visitor chooses a theme', () => {
    const { dataset } = document.documentElement;
    // oxlint-disable-next-line no-eval -- the script is a string that browsers run as is
    (0, eval)(themeScript);
    expect(dataset.theme).toBe('light');

    device.matches = true;
    device.onChange();
    expect(dataset.theme).toBe('dark');

    cookies = 'theme=light';
    applyTheme();
    expect(dataset.theme).toBe('light');
  });
});
