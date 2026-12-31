import { renderToStaticMarkup } from 'react-dom/server';
import { createTranslator } from 'next-intl';
import { expect, it, vi } from 'vitest';
import en from '../../messages/en.json';
import hu from '../../messages/hu.json';
import GlobalNotFound from './global-not-found';

const request = vi.hoisted(() => ({ headers: new Headers() }));

vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(request.headers),
}));
vi.mock('./fonts', () => ({ archivo: { variable: 'font' } }));
vi.mock('next-intl/server', () => ({
  getMessages: ({ locale }: { locale: 'en' | 'hu' }) =>
    Promise.resolve({ en, hu }[locale]),
  getTranslations: ({ locale }: { locale: 'en' | 'hu' }) =>
    createTranslator({
      locale,
      messages: { en, hu }[locale],
      namespace: 'NotFound',
    }),
}));

async function render(locale?: string) {
  request.headers = new Headers(
    locale ? { 'x-next-intl-locale': locale } : undefined,
  );
  return renderToStaticMarkup(await GlobalNotFound());
}

it('renders a Hungarian document with a link to the Hungarian home', async () => {
  const html = await render('hu');
  expect(html).toContain('<html lang="hu" ');
  expect(html).toContain(hu.NotFound.title);
  expect(html).toContain('href="/hu"');
  expect(html).toContain(hu.Site.reservations);
});

it('falls back to English when the proxy did not run', async () => {
  const html = await render();
  expect(html).toContain('<html lang="en" ');
  expect(html).toContain(en.NotFound.title);
});
