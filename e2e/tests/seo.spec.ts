import { expect, test, type Page } from '@playwright/test';
import { inBothLanguages, inHungarian, publicPages } from './pages.js';

// What a crawler that runs no scripts gets
test.use({ javaScriptEnabled: false });

const pathOf = (address: string) => new URL(address).pathname;

const meta = (page: Page, name: string) =>
  page
    .locator(`meta[property="${name}"], meta[name="${name}"]`)
    .getAttribute('content');

async function linksOf(page: Page) {
  const canonical = await page
    .locator('link[rel="canonical"]')
    .getAttribute('href');
  const alternates = await page
    .locator('link[rel="alternate"][hreflang]')
    .evaluateAll((links) =>
      links.map((link) => [
        link.getAttribute('hreflang')!,
        link.getAttribute('href')!,
      ]),
    );
  return {
    canonical: pathOf(canonical!),
    alternates: Object.fromEntries(
      alternates.map(([language, address]) => [language!, pathOf(address!)]),
    ),
  };
}

async function structuredData(page: Page) {
  const texts = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();
  return texts.map((text) => JSON.parse(text) as Record<string, unknown>);
}

for (const path of publicPages) {
  test(`${path} and its Hungarian version point to each other`, async ({
    page,
  }) => {
    const alternates = {
      en: path,
      hu: inHungarian(path),
      'x-default': path,
    };
    for (const address of [alternates.en, alternates.hu]) {
      await page.goto(address);
      expect(await linksOf(page)).toEqual({ canonical: address, alternates });
    }
  });
}

test('a filtered list names the plain one as the original', async ({
  page,
}) => {
  await page.goto('/hu/restaurants?city=szeged');
  expect((await linksOf(page)).canonical).toBe('/hu/restaurants');
});

test('every public page has its own title and description', async ({
  page,
}) => {
  const seen = { titles: new Set(), descriptions: new Set() };
  for (const path of inBothLanguages) {
    await page.goto(path);
    seen.titles.add(await page.title());
    seen.descriptions.add(await meta(page, 'description'));
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  }
  expect(seen.titles.size).toBe(inBothLanguages.length);
  expect(seen.descriptions.size).toBe(inBothLanguages.length);
});

test('the HTML from the server holds the content', async ({ request }) => {
  const contents = {
    '/': ['Choose the exact table you’ll sit at', 'Füstös Kanál'],
    '/hu/restaurants': ['Éttermek', 'Kormos Wok'],
    '/restaurants/in/budapest': ['Restaurants in Budapest', 'Hat Pálcika'],
    '/hu/r/fustos-kanal': ['Füstös Kanál', 'Nyitvatartás', 'Étlap'],
  };
  for (const [path, texts] of Object.entries(contents)) {
    const response = await request.get(path, {
      headers: {
        'user-agent':
          'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      },
    });
    const html = await response.text();
    for (const text of texts) expect(html, path).toContain(text);
  }
});

const expectedTypes: Record<string, string[]> = {
  '/': ['WebSite', 'Organization'],
  '/restaurants': ['BreadcrumbList', 'ItemList'],
  '/restaurants/in/budapest': ['BreadcrumbList', 'ItemList'],
  '/restaurants/cuisine/italian': ['BreadcrumbList', 'ItemList'],
  '/r/fustos-kanal': ['BreadcrumbList', 'Restaurant'],
  '/demo': [],
  '/about': ['BreadcrumbList'],
  '/privacy': ['BreadcrumbList'],
};

for (const path of publicPages) {
  test(`${path} has valid structured data in both languages`, async ({
    page,
  }) => {
    for (const address of [path, inHungarian(path)]) {
      await page.goto(address);
      const data = await structuredData(page);
      expect(data.map((item) => item['@type']).toSorted()).toEqual(
        expectedTypes[path]!.toSorted(),
      );
      for (const item of data) {
        expect(item['@context']).toBe('https://schema.org');
        expect(item).not.toHaveProperty('aggregateRating');
      }
    }
  });
}

test('the structured menu holds the dishes that the page shows', async ({
  page,
}) => {
  await page.goto('/hu/r/fustos-kanal');
  const restaurant = (await structuredData(page)).find(
    (item) => item['@type'] === 'Restaurant',
  ) as {
    hasMenu: { hasMenuSection: { hasMenuItem: { name: string }[] }[] };
  };
  const dishes = restaurant.hasMenu.hasMenuSection.flatMap((section) =>
    section.hasMenuItem.map(({ name }) => name),
  );
  expect(dishes.length).toBeGreaterThan(5);
  await expect(
    page.getByRole('main').getByRole('heading', { level: 4 }),
  ).toHaveText(dishes);
});

for (const path of ['/', '/hu', '/r/fustos-kanal', '/hu/r/fustos-kanal']) {
  test(`${path} has a share image`, async ({ page, request }) => {
    await page.goto(path);
    expect(await meta(page, 'twitter:card')).toBe('summary_large_image');
    expect(await meta(page, 'og:image:alt')).toBeTruthy();

    const image = await request.get(pathOf((await meta(page, 'og:image'))!));
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toBe('image/png');
  });
}

for (const path of [
  '/no-such-page',
  '/hu/no-such-page',
  '/r/no-such-restaurant',
  '/hu/r/no-such-restaurant',
  '/restaurants/in/atlantis',
  '/restaurants/cuisine/martian',
  '/r/no-such-restaurant/share-image',
]) {
  test(`${path} answers with a real 404`, async ({ request }) => {
    expect((await request.get(path)).status()).toBe(404);
  });
}

test('every page in the sitemap exists', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const paths = [...sitemap.matchAll(/<loc>(.+?)<\/loc>/g)].map(([, address]) =>
    pathOf(address!),
  );
  expect(paths).toEqual(expect.arrayContaining(inBothLanguages));
  for (const path of paths) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
  }
});
