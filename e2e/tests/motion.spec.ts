import type { Locator, Page } from '@playwright/test';
import { chooseQuietTime, expect, test } from './booking.js';

const bookingPage = '/r/kajla-villa/book';

/** Where the element is on each of the next frames. */
function trace(element: Locator, axis: 'x' | 'y', frames = 12) {
  return element.evaluate(
    async (node, [side, count]) => {
      const places: number[] = [];
      for (let frame = 0; frame < count; frame++) {
        await new Promise(requestAnimationFrame);
        places.push(node.getBoundingClientRect()[side]);
      }
      return places;
    },
    [axis, frames] as const,
  );
}

async function centerOf(element: Locator) {
  const box = (await element.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function drag(
  page: Page,
  from: { x: number; y: number },
  by: { x: number; y: number },
) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 6 });
}

const spread = (places: number[]) => Math.max(...places) - Math.min(...places);

test("a restaurant's photo grows into its page", async ({ page }) => {
  await page.goto('/restaurants');
  await page.evaluate(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    const look = () => {
      for (const { effect } of document.getAnimations()) {
        const part = (effect as KeyframeEffect).pseudoElement;
        if (part) seen.add(part);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  const link = page
    .getByRole('main')
    .getByRole('heading', { level: 2 })
    .getByRole('link')
    .first();
  await link.hover();
  await link.click();
  await expect(page).toHaveURL(/\/r\//);
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...(window as unknown as { seen: Set<string> }).seen].some((part) =>
          part.startsWith('::view-transition-group(photo-'),
        ),
      ),
    )
    .toBe(true);
});

test('the plan keeps moving when it is let go, and stops under a finger', async ({
  page,
}) => {
  await page.goto(bookingPage);
  const plan = page.getByRole('option').first();
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  await zoomIn.click();
  await zoomIn.click();
  await expect.poll(async () => spread(await trace(plan, 'x'))).toBe(0);

  const { x, y } = await centerOf(page.getByRole('listbox'));
  await drag(page, { x, y }, { x: -60, y: 0 });
  await page.mouse.up();
  expect(spread(await trace(plan, 'x', 4))).toBeGreaterThan(1);
  await page.mouse.down();
  expect(spread(await trace(plan, 'x', 6))).toBeLessThan(1);
  await page.mouse.up();
  await expect.poll(async () => spread(await trace(plan, 'x'))).toBe(0);
});

test('the booking sheet can be pulled down, caught and opened again', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Only a phone has the sheet');
  await page.goto(bookingPage);
  const handle = page.getByRole('button', { name: 'Show the choices' });
  const open = (await centerOf(handle)).y;

  await drag(page, await centerOf(handle), { x: 0, y: 40 });
  // It follows the finger exactly
  expect((await centerOf(handle)).y).toBeCloseTo(open + 40, 0);
  await page.mouse.up();
  const falling = await trace(handle, 'y', 4);
  expect(spread(falling)).toBeGreaterThan(1);
  await expect(handle).toHaveAttribute('aria-expanded', 'false');
  // Out of reach for the keyboard and screen readers as well
  await expect(page.locator('[inert]').getByLabel('Day')).toHaveCount(1);

  // With the keyboard, and turned around on its way
  await handle.press('Enter');
  await handle.press('Enter');
  await handle.press('Enter');
  await expect(handle).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(async () => (await centerOf(handle)).y).toBe(open);
  await chooseQuietTime(page);
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('nothing slides', async ({ page, isMobile }) => {
    await page.goto(bookingPage);
    const plan = page.getByRole('option').first();
    await page.getByRole('button', { name: 'Zoom in' }).click();
    // The jump itself may fall into the trace, but no place in between
    expect(new Set(await trace(plan, 'x')).size).toBeLessThanOrEqual(2);

    if (!isMobile) return;
    const handle = page.getByRole('button', { name: 'Show the choices' });
    await handle.press('Enter');
    await expect(handle).toHaveAttribute('aria-expanded', 'false');
    expect(new Set(await trace(handle, 'y')).size).toBeLessThanOrEqual(2);
  });
});
