// The old address, once the site has a new home. Both are local here: port 4175 plays the old one, and 4173 the new one.
import { expect, test } from '@playwright/test';
import { sampleContent } from '../../src/data/sample';
const NEW = 'http://localhost:4173/', OLD = 'http://localhost:4175/', SECRET = 'ab'.repeat(32);

test('the old address sends people to the same place on the new one', async ({ page }) => {
  await page.goto(OLD + '#join-00ff'); await expect(page).toHaveURL(NEW + '#join-00ff'); await page.goto(OLD); await expect(page).toHaveURL(NEW);
});
test('a TV waits at the old address until the new one answers, then takes its pairing along', async ({ page }) => {
  await page.route('**/rpc/tv_*', r => r.abort()); await page.addInitScript(([o, s, c]) => { if (location.origin + '/' === o) localStorage.setItem('hotel-tv/server/tv', JSON.stringify({ secret: s, n: 1, content: c })); }, [OLD, SECRET, sampleContent()] as const);
  await page.route(NEW + 'icon.svg', r => r.abort()); await page.goto(OLD + '#tv'); await expect(page.locator('.real .stage')).toBeVisible(); await page.waitForTimeout(800); expect(page.url()).toBe(OLD + '#tv');
  await page.unroute(NEW + 'icon.svg'); await page.reload(); await expect(page).toHaveURL(NEW + '#tv'); expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hotel-tv/server/tv')!).secret)).toBe(SECRET);
});
test('inside the Android app, the app itself is told where to go', async ({ page }) => {
  await page.route('**/rpc/tv_*', r => r.abort()); await page.addInitScript(() => { const w = window as any; w.GMTV = { moveTo: (p: string) => { w.told = p; }, open: () => false, stay() {}, keep() {}, kept: () => '' }; });
  await page.goto(OLD + '#tv'); await expect.poll(() => page.evaluate(() => (window as any).told)).toBe(NEW + '#tv'); expect(page.url()).toBe(OLD + '#tv');
});
