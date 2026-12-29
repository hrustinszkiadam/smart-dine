import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alternatesOf, pageUrl } from './page-metadata';

beforeEach(() => vi.stubEnv('APP_URL', 'https://example.test'));
afterEach(() => vi.unstubAllEnvs());

describe('alternatesOf', () => {
  it('points each language to itself and to the other one', () => {
    const languages = {
      en: 'https://example.test/r/nonna-berta',
      hu: 'https://example.test/hu/r/nonna-berta',
      'x-default': 'https://example.test/r/nonna-berta',
    };
    expect(alternatesOf('/r/nonna-berta', 'en')).toEqual({
      canonical: languages.en,
      languages,
    });
    expect(alternatesOf('/r/nonna-berta', 'hu')).toEqual({
      canonical: languages.hu,
      languages,
    });
  });

  it('gives the home page an address in each language', () => {
    expect(pageUrl('/', 'en')).toBe('https://example.test/');
    expect(pageUrl('/', 'hu')).toBe('https://example.test/hu');
  });

  it('gives a preview its own address', () => {
    vi.stubEnv('APP_URL', '');
    vi.stubEnv('VERCEL_BRANCH_URL', 'preview.example.test');
    expect(pageUrl('/', 'hu')).toBe('https://preview.example.test/hu');
  });

  it('refuses to publish production pages without a known address', () => {
    vi.stubEnv('APP_URL', '');
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(() => pageUrl('/', 'en')).toThrow('APP_URL is not set');
  });
});
