import type { Page } from '@playwright/test';

/** On a phone the preferences are part of the menu. */
export async function choosePreference(page: Page, name: string) {
  const option = page.getByRole('radio', { name });
  if (!(await option.isVisible())) {
    await page
      .getByRole('button', {
        name: /^(Account and preferences|Preferences|Fiók és beállítások|Beállítások|Menu|Menü)$/,
      })
      .click();
  }
  await option.click();
}
