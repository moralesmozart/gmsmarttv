import { expect, test, type Page } from '@playwright/test';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

const press = async (p: Page, ...keys: string[]) => { for (const k of keys) { await p.keyboard.press(k); await p.waitForTimeout(60); } };
const room = async (p: Page, n: number, hour = 11) => { await p.clock.install({ time: new Date(2027, 2, 9, hour, 0) }); await p.goto('#room-' + n); };
const turnOn = (p: Page) => p.getByRole('button', { name: 'Turn on the TV' }).click();
const stage = (p: Page) => p.locator('.telly .stage');

test('a guest turns on the TV, asks for towels, and reception answers', async ({ page, context }) => {
  await page.goto('#room-1'); await turnOn(page);
  await expect(stage(page)).toHaveClass(/open/); await expect(page.locator('.telly .name h2')).toHaveAttribute('aria-label', 'Sofia Almeida');
  await page.waitForTimeout(400);
  const admin = await context.newPage(); await admin.goto('#admin');
  await press(page, 'ArrowRight', 'ArrowRight', 'Enter', 'Enter');
  await expect(page.locator('.telly .track')).toHaveClass(/go/);
  await admin.getByRole('button', { name: /Front desk/ }).click();
  await expect(admin.locator('.req')).toContainText('Fresh towels'); await expect(admin.locator('.req')).toContainText('Sofia Almeida');
  await admin.getByRole('button', { name: 'On its way' }).click();
  await expect(page.locator('.telly .locked')).toHaveClass(/in/); await expect(page.locator('.telly .locked')).toContainText('On its way');
  await admin.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.telly .row.on .mark')).toHaveClass(/done/);
  // and the other way round: a message for the room
  await admin.getByRole('button', { name: 'Room 1' }).last().click();
  await admin.locator('#notetext').fill('Your taxi is here.'); await admin.getByRole('button', { name: 'Send now' }).click();
  await expect(page.locator('.telly .note')).toContainText('Your taxi is here.');
  await press(page, 'Enter'); await expect(page.locator('.telly .note')).toHaveCount(0);
  await expect(admin.getByText(/^Read /)).toBeVisible();
});

test('the hotel edits, publishes, and only then the TV changes', async ({ page, context }) => {
  await page.goto('#room-1'); await turnOn(page);
  const admin = await context.newPage(); await admin.goto('#admin');
  await admin.locator('#message').fill('Breakfast is on us tomorrow.');
  await expect(admin.locator('.preview .msg')).toContainText('on us tomorrow'); await expect(page.locator('.telly .msg')).not.toContainText('on us');
  await admin.reload(); await expect(admin.locator('.pub')).toBeVisible();
  await admin.getByRole('button', { name: 'Publish', exact: true }).click(); await expect(page.locator('.telly .msg')).toContainText('on us tomorrow');
  await admin.getByRole('button', { name: 'Español' }).click(); await admin.locator('#message').fill('Mañana invitamos al desayuno.');
  await admin.getByRole('button', { name: 'Publish', exact: true }).click(); await expect(page.locator('.telly .msg')).toContainText('on us tomorrow');
  await page.waitForTimeout(200); await press(page, 'ArrowUp', 'ArrowRight', 'Enter', 'ArrowDown');
  await expect(page.locator('.telly .msg')).toContainText('invitamos'); await expect(page.locator('.telly .greet')).toContainText(/Buen/);
});

test('a new TV is set up with its code', async ({ page, context }) => {
  await page.goto('#room-3'); await press(page, 'Enter', 'ArrowDown', 'Enter'); await expect(page.locator('.telly .code b')).toHaveCount(6);
  const admin = await context.newPage(); await admin.goto('#admin'); await admin.getByRole('button', { name: 'Set up' }).click();
  await admin.locator('#paircode').fill('AAA111'); await admin.getByRole('button', { name: 'Pair TV' }).click(); await expect(admin.locator('.err')).toContainText('isn’t the code');
  await admin.locator('#paircode').fill('h7k 4qx'); await admin.getByRole('button', { name: 'Pair TV' }).click(); await expect(admin.locator('.dlg h2')).toContainText('is paired');
  await expect(stage(page)).toHaveClass(/at-home/, { timeout: 9000 }); await expect(stage(page)).toHaveClass(/open/); await expect(page.locator('.telly .name h2')).toHaveAttribute('aria-label', 'Mateo García');
});

test('guests cannot leave the hotel screen', async ({ page }) => {
  await page.goto('#room-1'); await turnOn(page); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Source' }).click(); await expect(page.locator('.telly .locked')).toContainText('This TV stays with');
  await press(page, 'Enter', 'Enter'); await expect(stage(page)).toHaveClass(/at-app/); await press(page, 'h'); await expect(stage(page)).toHaveClass(/at-home/);
  await press(page, 'Enter', 'p'); await expect(stage(page)).toHaveClass(/shut/); await press(page, 'p'); await expect(stage(page)).toHaveClass(/at-home/);
});

test('the TV rests when nobody uses it, and any key wakes it', async ({ page }) => {
  await room(page, 1); await turnOn(page); await page.clock.runFor(2000); await expect(stage(page)).not.toHaveClass(/resting/);
  await page.clock.fastForward(181000); await expect(stage(page)).toHaveClass(/resting/);
  await page.keyboard.press('ArrowRight'); await expect(stage(page)).not.toHaveClass(/resting/); await expect(page.locator('.telly .home .opt.on')).toContainText('Watch');
});

test('quiet hours dim the screen and silence it', async ({ page }) => {
  await page.addInitScript(() => { const s = AudioScheduledSourceNode.prototype.start; (window as any).played = 0; OscillatorNode.prototype.start = function (this: any, ...a: any) { (window as any).played++; return s.apply(this, a); }; });
  await room(page, 1, 23); await turnOn(page); await page.clock.runFor(1500); await expect(stage(page)).toHaveClass(/nightly/);
  for (const k of ['ArrowRight', 'ArrowRight', 'Enter', 'Backspace']) { await page.keyboard.press(k); await page.clock.runFor(100); }
  expect(await page.evaluate(() => (window as any).played)).toBe(0);
  await page.locator('#roomtime').fill('720'); await expect(stage(page)).not.toHaveClass(/nightly/);
  await page.locator('#roomtime').blur(); await page.keyboard.press('ArrowRight'); await page.clock.runFor(100);
  expect(await page.evaluate(() => (window as any).played)).toBeGreaterThan(0);
});

test('check-out erases the guest at once', async ({ page }) => {
  await page.goto('#room-1'); await turnOn(page); await page.waitForTimeout(300); await press(page, 'm');
  await page.goto('#admin'); await page.getByRole('button', { name: 'Rooms', exact: true }).click(); await page.locator('#guest1').fill('Sofia A.');
  await page.getByRole('button', { name: 'Check out this room' }).click(); await page.getByRole('button', { name: 'Check out', exact: true }).click();
  await expect(page.locator('#guest1')).toHaveValue(''); expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Sofia');
  await page.goto('#room-1'); await expect(page.locator('.telly .name h2')).toHaveAttribute('aria-label', 'Hotel Marévola');
});

test('the Wi-Fi code can be scanned', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); await page.goto('#tv-1');
  await press(page, 'p'); await page.waitForTimeout(500); await press(page, 'ArrowRight', 'ArrowRight', 'ArrowRight', 'Enter'); 
  await expect.poll(async () => { const img = PNG.sync.read(await page.screenshot()); return jsQR(new Uint8ClampedArray(img.data), img.width, img.height)?.data; }, { timeout: 15000 }).toBe('WIFI:T:WPA;S:Marevola Guest;P:sal-e-mar;;');
});

test('a setup file carries the design but not the guests', async ({ page }) => {
  await page.goto('#admin'); await page.locator('#hotel').fill('Casa Lume'); await page.getByRole('button', { name: 'Look & sound' }).click();
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save to a file' }).click()]);
  const path = await d.path(), text = (await import('node:fs')).readFileSync(path, 'utf8'); expect(text).toContain('Casa Lume'); expect(text).not.toContain('Sofia');
  await page.getByRole('button', { name: 'Undo' }).click(); await expect(page.locator('.preview .brand')).toContainText('Marévola');
  await page.locator('#loadfile').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await expect(page.locator('.toast')).toContainText('isn’t a setup file');
  await page.locator('#loadfile').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await expect(page.locator('.preview .brand')).toContainText('Casa Lume'); await expect(page.locator('.preview .name h2')).toHaveAttribute('aria-label', 'Sofia Almeida');
});

test('a photo of the hotel becomes the background', async ({ page }) => {
  await page.goto('#admin'); await page.locator('#up-hotel').setInputFiles('public/scenes/warm-dunes.jpg');
  await expect(page.locator('.preview .pic img').last()).toHaveAttribute('src', /^data:image\/jpeg/); await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await page.reload(); await expect(page.locator('.preview .pic img').last()).toHaveAttribute('src', /^data:image\/jpeg/);
});

for (const [w, h] of [[390, 844], [320, 640], [768, 1024], [1280, 860]]) test(`nothing spills sideways at ${w}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  const errs: string[] = []; page.on('pageerror', e => errs.push(String(e)));
  for (const v of ['#room-1', '#room-3', '#admin']) { await page.goto(v); await page.waitForTimeout(150); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), v).toBeLessThanOrEqual(0); }
  for (const t of ['Look & sound', 'Pages', 'Rooms', 'Front desk']) { await page.locator('.tabs').getByRole('button', { name: t }).click(); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), t).toBeLessThanOrEqual(0); }
  expect(errs).toEqual([]);
});

for (const [w, h] of [[390, 664], [320, 568]]) test(`the admin is ready to edit on a ${w} px phone`, async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, locale: 'en-GB' }), page = await c.newPage(); // the space left under a phone browser's bars
  await page.goto('http://localhost:4173/#admin');
  await expect(page.locator('.tabs button').first()).toBeInViewport({ ratio: 1 }); await expect(page.locator('.preview')).toBeInViewport({ ratio: .98 }); await expect(page.locator('.pane h2').first()).toBeInViewport({ ratio: 1 });
  await page.locator('.tabs').getByRole('button', { name: 'Rooms' }).tap(); await page.locator('#guest1').fill('Ana Lima');
  await expect(page.locator('.preview .name h2')).toHaveAttribute('aria-label', 'Ana Lima');
  await page.getByRole('button', { name: 'Publish', exact: true }).tap(); await expect(page.locator('.toast')).toContainText('Published');
  await page.locator('.tabs').getByRole('button', { name: 'Front desk' }).tap(); await expect(page.getByText('Requests from guests')).toBeInViewport({ ratio: 1 });
  await c.close();
});
