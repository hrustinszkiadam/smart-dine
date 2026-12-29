import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import proxy, { config } from '../proxy';

function visit(path: string, language: string, cookie?: string) {
  const headers = new Headers({ 'accept-language': language });
  if (cookie) headers.set('cookie', `locale=${cookie}`);
  const response = proxy(
    new NextRequest(`http://localhost:3000${path}`, { headers }),
  );
  return {
    redirect: response.headers.get('location'),
    rewrite: response.headers.get('x-middleware-rewrite'),
    cookie:
      response.headers.get('set-cookie') ??
      response.headers.get('x-middleware-set-cookie'),
  };
}

const hungarianHome = 'http://localhost:3000/hu';
const englishPage = 'http://localhost:3000/en';

describe('locale detection', () => {
  it('sends a first visit in Hungarian to /hu', () => {
    expect(visit('/', 'hu-HU,hu;q=0.9').redirect).toBe(hungarianHome);
  });

  it('shows English for a language that is neither', () => {
    const result = visit('/', 'de-DE');
    expect(result.redirect).toBeNull();
    expect(result.rewrite).toBe(englishPage);
    expect(result.cookie).toBeNull();
  });

  it('prefers the cookie over the browser language', () => {
    expect(visit('/', 'hu', 'en').rewrite).toBe(englishPage);
    expect(visit('/', 'en', 'hu').redirect).toBe(hungarianHome);
  });

  it('always shows Hungarian under /hu', () => {
    const result = visit('/hu', 'en', 'en');
    expect(result.redirect).toBeNull();
    expect(result.rewrite).toBeNull();
  });

  it.each(['/', '/hu', '/hu/nope'])(
    'sets no cookie for a visit to %s',
    (path) => {
      expect(visit(path, 'en').cookie).toBeNull();
      expect(visit(path, 'hu', 'en').cookie).toBeNull();
    },
  );

  it('keeps the other headers of the response', () => {
    const response = proxy(new NextRequest('http://localhost:3000/hu'));
    expect(response.headers.get('link')).toContain('hreflang="hu"');
  });

  it('handles unknown files under /hu, but not elsewhere', () => {
    expect(unstable_doesMiddlewareMatch({ config, url: '/hu/x.txt' })).toBe(
      true,
    );
    expect(unstable_doesMiddlewareMatch({ config, url: '/x.txt' })).toBe(false);
  });
});
