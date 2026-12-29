import type { NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

const handleLocale = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const response = handleLocale(request);
  // Only a language the visitor chooses is stored, which next-intl's navigation does in the browser
  response.headers.delete('set-cookie');
  response.headers.delete('x-middleware-set-cookie');
  return response;
}

export const config = {
  // Unknown files under /hu pass through too, so that their 404 page is Hungarian
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)', '/hu/:path*'],
};
