import { expect, test, type Page } from '@playwright/test';

const restaurantNames = (page: Page) =>
  page.getByRole('main').getByRole('listitem').getByRole('heading', {
    level: 2,
  });

const journeys = [
  {
    language: 'English',
    home: '/',
    list: /\/restaurants\?/,
    page: /^https?:\/\/[^/]+\/r\/teglagyar$/,
    city: 'City',
    cuisine: 'Cuisine',
    submit: 'Find a restaurant',
    menu: 'Menu',
    hours: 'Opening hours',
  },
  {
    language: 'Hungarian',
    home: '/hu',
    list: /\/hu\/restaurants\?/,
    page: /\/hu\/r\/teglagyar$/,
    city: 'Város',
    cuisine: 'Konyha',
    submit: 'Éttermet keresek',
    menu: 'Étlap',
    hours: 'Nyitvatartás',
  },
];

for (const journey of journeys) {
  test(`finds a restaurant from the home page in ${journey.language}`, async ({
    page,
  }) => {
    await page.goto(journey.home);
    await page
      .getByRole('combobox', { name: journey.city })
      .selectOption('szeged');
    await page
      .getByRole('combobox', { name: journey.cuisine })
      .selectOption('bistro');
    await page.getByRole('button', { name: journey.submit }).click();

    await expect(page).toHaveURL(journey.list);
    await expect(restaurantNames(page)).toHaveText(['Téglagyár Bisztró']);

    await page.getByRole('link', { name: 'Téglagyár Bisztró' }).click();
    await expect(page).toHaveURL(journey.page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Téglagyár Bisztró',
    );
    await expect(
      page.getByRole('heading', { name: journey.menu, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: journey.hours }),
    ).toBeVisible();
  });
}

test('filters the list, and clears the filters', async ({ page }) => {
  await page.goto('/restaurants');
  await expect(page.getByText('15 restaurants')).toBeVisible();

  await page.getByRole('combobox', { name: 'City' }).selectOption('vienna');
  await page.getByRole('button', { name: 'Find a restaurant' }).click();
  await expect(page).toHaveURL(/city=vienna/);
  await expect(restaurantNames(page)).toHaveText([
    'Kleine Gabel',
    'Krumme Tasse',
    'Nebelkranich',
  ]);
  await expect(page.getByRole('combobox', { name: 'City' })).toHaveValue(
    'vienna',
  );

  await page.getByRole('link', { name: 'Clear the search' }).click();
  await expect(page).toHaveURL(/\/restaurants$/);
  await expect(page.getByText('15 restaurants')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'City' })).toHaveValue('');
});

test('finds a name typed without accents', async ({ page }) => {
  await page.goto('/restaurants');
  await page.getByLabel('Name or keyword').fill('fustos kanal');
  await page.getByLabel('Name or keyword').press('Enter');
  await expect(restaurantNames(page)).toHaveText(['Füstös Kanál']);
});

test('offers a way on when nothing matches', async ({ page }) => {
  await page.goto('/restaurants?q=nothing-matches-this');
  await expect(
    page.getByRole('heading', { name: 'No restaurant matches this' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Show all restaurants' }).click();
  await expect(page.getByText('15 restaurants')).toBeVisible();
});

test('breadcrumbs lead back to the city and the list', async ({ page }) => {
  await page.goto('/r/fustos-kanal');
  const breadcrumbs = page.getByRole('navigation', { name: 'You are here' });
  await expect(breadcrumbs.getByRole('listitem')).toContainText([
    'Home',
    'Restaurants',
    'Budapest',
    'Füstös Kanál',
  ]);
  await breadcrumbs.getByRole('link', { name: 'Budapest' }).click();
  await expect(page).toHaveURL(/\/restaurants\/in\/budapest$/);
  await breadcrumbs.getByRole('link', { name: 'Restaurants' }).click();
  await expect(page).toHaveURL(/\/restaurants$/);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('searches, pages through the list and opens a restaurant', async ({
    page,
  }) => {
    await page.goto('/restaurants');
    await expect(restaurantNames(page)).toHaveCount(12);
    await page.getByRole('link', { name: 'More restaurants' }).click();
    await expect(restaurantNames(page)).toHaveCount(3);

    await page
      .getByRole('combobox', { name: 'Cuisine' })
      .selectOption('italian');
    await page.getByRole('button', { name: 'Find a restaurant' }).click();
    await expect(restaurantNames(page)).toHaveText([
      'Nonna Berta',
      'Sétatér 9',
      'Trattoria Pettirosso',
    ]);

    await page.getByRole('link', { name: 'Nonna Berta' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Nonna Berta',
    );
  });
});

test('opens the maps app that belongs to the device', async ({ page }) => {
  await page.goto('/r/fustos-kanal');
  const isApple = /iPhone|Macintosh/.test(
    await page.evaluate(() => navigator.userAgent),
  );
  await expect(
    page.getByRole('link', { name: 'Open in maps' }),
  ).toHaveAttribute(
    'href',
    isApple
      ? /^https:\/\/maps\.apple\.com\/\?ll=/
      : /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/,
  );
});
