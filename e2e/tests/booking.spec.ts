import { randomInt } from 'node:crypto';
import { AxeBuilder } from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import {
  askForTable,
  chooseAnyTable,
  chooseQuietTime,
  continueToDetails,
  deleteGuest,
  detailsForm,
  expect,
  fillDetails,
  guest,
  takenNotice,
  test,
} from './booking.js';
import { choosePreference } from './preferences.js';

test.slow();

const bookingPage = '/r/fustos-kanal/book';
const booked = { name: 'Your table is reserved' };

test('finds a restaurant, books a table and cancels it', async ({ page }) => {
  await page.goto('/restaurants');
  await page.getByRole('link', { name: 'Füstös Kanál' }).click();
  await page.getByRole('link', { name: 'Reserve a table' }).click();
  await chooseQuietTime(page);
  await chooseAnyTable(page);
  await continueToDetails(page);

  const reserve = page.getByRole('button', { name: /^Reserve table/ });
  await reserve.click();
  await expect(page.getByRole('textbox', { name: 'Name' })).toBeFocused();
  await fillDetails(page);
  await reserve.click();
  await expect(page.getByRole('heading', booked)).toBeFocused();
  await expect(page.getByText(guest.name)).toBeVisible();

  await page
    .getByRole('link', { name: 'See my reservations' })
    .filter({ visible: true })
    .click();
  await page.getByRole('button', { name: /^Cancel: Füstös Kanál/ }).click();
  await page.getByRole('button', { name: 'Cancel the reservation' }).click();
  await expect(
    page.getByText('You have no upcoming reservations.'),
  ).toBeVisible();
  await expect(page.getByText('Canceled', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Upcoming' })).toBeFocused();
});

test('gives a table to one of two guests and offers the other one more', async ({
  page,
  browser,
  extraHTTPHeaders,
}) => {
  await page.goto('/r/nonna-berta/book');
  await chooseQuietTime(page);
  await chooseAnyTable(page);

  const second = await browser.newContext({
    extraHTTPHeaders,
    locale: 'en-US',
  });
  const other = await second.newPage();
  await other.goto(page.url());
  await other.getByRole('button', { name: 'Continue to time' }).click();
  await other.getByRole('button', { name: 'Continue to tables' }).click();
  await expect(
    other.getByRole('button', { name: 'Continue to your details' }),
  ).toBeEnabled();

  await askForTable(page);
  await askForTable(other);
  await expect(takenNotice(page)).toBeHidden();
  await expect(takenNotice(other).getByText('Someone else')).toBeFocused();
  await takenNotice(other).getByRole('button').first().click();

  for (const guestPage of [page, other]) {
    await fillDetails(guestPage);
    await guestPage.getByRole('button', { name: /^Reserve table/ }).click();
    await expect(guestPage.getByRole('heading', booked)).toBeVisible();
  }
  await deleteGuest(other);
  await second.close();
});

test('asks for a table only once, however fast the clicks are', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (request.method() === 'POST' && pathname.startsWith('/api/')) {
      requests.push(pathname);
    }
  });
  await page.goto(bookingPage);
  await chooseQuietTime(page);
  await chooseAnyTable(page);
  await page
    .getByRole('button', { name: 'Continue to your details' })
    .evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
  await expect(detailsForm(page).or(takenNotice(page))).toBeVisible();
  expect(requests).toEqual([
    '/api/auth/sign-in/anonymous',
    expect.stringMatching(/\/reservations$/),
  ]);
});

test('drops a hold when the guest changes the party meanwhile', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Phones show the earlier steps in another place');
  const { promise: isChanged, resolve: answer } = Promise.withResolvers<void>();
  await page.route(/\/reservations$/, async (route) => {
    await isChanged;
    await route.continue();
  });
  await page.goto(bookingPage);
  await chooseQuietTime(page);
  await chooseAnyTable(page);
  await page.getByRole('button', { name: 'Continue to your details' }).click();
  await page.getByRole('button', { name: 'Change: Guests and day' }).click();
  await page.getByRole('button', { name: 'One guest more' }).click();
  const answered = page.waitForResponse(/\/reservations$/);
  answer();
  await answered;
  await expect(
    page.getByRole('button', { name: 'Continue to time' }),
  ).toBeEnabled();
  await expect(detailsForm(page)).toBeHidden();
  await expect(page.getByRole('status', { name: '' })).toContainText([
    '3 people',
  ]);
});

test('books with only the keyboard', async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(isMobile, 'Phones have no Tab key');
  const tabTo = async (target: Locator) => {
    await expect(target).toBeVisible();
    await expect(async () => {
      // Safari reaches buttons and links only with Option held
      await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
      await expect(target).toBeFocused({ timeout: 50 });
    }).toPass({ intervals: [0], timeout: 20_000 });
  };
  const press = async (name: string | RegExp) => {
    await tabTo(page.getByRole('button', { name }));
    await page.keyboard.press('Enter');
  };

  const pressRight = async (times: number) => {
    for (let time = 0; time < times; time += 1) {
      // The focus follows a moment after the key, which no person can outrun
      await page.keyboard.press('ArrowRight', { delay: 30 });
    }
  };

  await page.goto('/r/nonna-berta/book');
  await press('One guest more');
  await tabTo(page.getByRole('radio', { checked: true }));
  await pressRight(randomInt(1, 8));
  await press('Continue to time');
  await press('Continue to tables');

  await tabTo(page.getByRole('option').and(page.locator('[tabindex="0"]')));
  await pressRight(randomInt(1, 8));
  await page.keyboard.press('Enter');
  await press('Continue to your details');
  await expect(detailsForm(page).or(takenNotice(page))).toBeVisible();
  if (await takenNotice(page).isVisible()) await press(/^Table .+ at /);

  for (const [name, value] of [
    ['Name', guest.name],
    ['Email', guest.email],
    ['Phone', guest.phone],
  ] as const) {
    await tabTo(page.getByRole('textbox', { name }));
    await page.keyboard.type(value);
  }
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', booked)).toBeFocused();
});

test('keeps what was typed when the language and the theme change', async ({
  page,
  browser,
  browserName,
  baseURL,
  extraHTTPHeaders,
}) => {
  await page.goto(bookingPage);
  await chooseQuietTime(page);
  await chooseAnyTable(page);
  await continueToDetails(page);
  await fillDetails(page);
  await page.getByRole('textbox', { name: 'Note' }).fill('Csendes asztalt!');

  await choosePreference(page, 'Dark');
  await choosePreference(page, 'Magyar');

  const html = page.locator('html');
  await expect(html).toHaveAttribute('lang', 'hu');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Adataid' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Név' })).toHaveValue(
    guest.name,
  );
  await expect(page.getByRole('textbox', { name: 'E-mail-cím' })).toHaveValue(
    guest.email,
  );
  await expect(page.getByRole('textbox', { name: 'Telefonszám' })).toHaveValue(
    guest.phone,
  );
  await expect(page.getByRole('textbox', { name: 'Megjegyzés' })).toHaveValue(
    'Csendes asztalt!',
  );
  await page.getByRole('button', { name: /^Lefoglalom/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Megvan a foglalásod' }),
  ).toBeVisible();

  if (browserName === 'webkit' && baseURL!.startsWith('http:')) return;
  // Closing the browser leaves only the cookies that have an end date
  const { cookies } = await page.context().storageState();
  const reopened = await browser.newContext({
    extraHTTPHeaders,
    locale: 'en-US',
    storageState: {
      cookies: cookies.filter(({ expires }) => expires > 0),
      origins: [],
    },
  });
  const later = await reopened.newPage();
  await later.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.dataset.themeAtParse =
        document.documentElement.dataset.theme;
    });
  });
  await later.goto('/');
  await expect(later.locator('html')).toHaveAttribute('lang', 'hu');
  await expect(later.locator('html')).toHaveAttribute(
    'data-theme-at-parse',
    'dark',
  );
  await later.goto('/hu/me/reservations');
  await expect(later.getByRole('link', { name: 'Füstös Kanál' })).toBeVisible();
  await reopened.close();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every step is accessible in the ${colorScheme} theme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto(bookingPage);
    await chooseQuietTime(page);
    await expectAccessible(page);
    await chooseAnyTable(page);
    await expectAccessible(page);
    await continueToDetails(page);
    await page.getByRole('button', { name: /^Reserve table/ }).click();
    await expectAccessible(page);
    await fillDetails(page);
    await page.getByRole('button', { name: /^Reserve table/ }).click();
    await expect(page.getByRole('heading', booked)).toBeVisible();
    await expectAccessible(page);

    await page
      .getByRole('link', { name: 'See my reservations' })
      .filter({ visible: true })
      .click();
    const cancel = page.getByRole('button', { name: /^Cancel: / });
    await expect(cancel).toBeVisible();
    await expect(page).toHaveTitle(/My reservations/);
    await expectAccessible(page);
    await cancel.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectAccessible(page);
  });
}

async function expectAccessible(page: Page) {
  // A button that is still fading in has less contrast than it ends up with
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((animation) => !(animation instanceof CSSTransition)),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}
