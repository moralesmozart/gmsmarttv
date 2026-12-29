import { expect, test } from '@playwright/test';

// The Android app puts window.GMTV in the page. Here it is a stand-in that knows only Netflix.
test('inside the Android app, a guest opens Netflix and is told when an app is missing', async ({ page }) => {
  await page.addInitScript(() => { const w = window as any; w.opened = []; w.GMTV = { open: (a: string) => { w.opened.push(a); return a === 'Netflix'; }, stay() {}, keep() {}, kept: () => '' }; });
  await page.goto('#tv-1'); await page.keyboard.press('p'); await page.waitForTimeout(500);
  const press = async (...k: string[]) => { for (const x of k) { await page.keyboard.press(x); await page.waitForTimeout(80); } };
  await press('Enter'); await expect(page.locator('.real .stage')).toHaveClass(/at-page/); await press('Enter');
  expect(await page.evaluate(() => (window as any).opened)).toEqual(['Netflix']); await expect(page.locator('.real .stage')).toHaveClass(/at-page/);
  await press('ArrowDown', 'Enter'); await expect(page.locator('.real .locked')).toHaveClass(/in/); await expect(page.locator('.real .locked')).toContainText('YouTube isn’t on this TV');
});
