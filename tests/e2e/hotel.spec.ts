import { expect, test, type Page } from '@playwright/test';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

const press = async (p: Page, ...keys: string[]) => { for (const k of keys) { await p.keyboard.press(k); await p.waitForTimeout(60); } };
const room = async (p: Page, n: number, hour = 11) => { await p.clock.install({ time: new Date(2027, 2, 9, hour, 0) }); await p.goto('#room-' + n); };
const turnOn = (p: Page) => p.getByRole('button', { name: 'Turn on the TV' }).click();
const stage = (p: Page) => p.locator('.telly .stage');
const tab = (p: Page, name: string | RegExp) => p.locator('.tabs').getByRole('button', { name }).click();
const fold = (p: Page, id: string) => p.locator('#row-' + id + ' .fhead').click();

test('a guest turns on the TV, asks for towels, and reception answers', async ({ page, context }) => {
  await page.goto('#room-1'); await turnOn(page);
  await expect(stage(page)).toHaveClass(/open/); await expect(page.locator('.telly .name h2')).toHaveAttribute('aria-label', 'Sofia Almeida');
  await page.waitForTimeout(400);
  const admin = await context.newPage(); await admin.goto('#admin');
  await press(page, 'ArrowRight', 'ArrowRight', 'Enter', 'Enter');
  await expect(page.locator('.telly .track')).toHaveClass(/go/);
  await expect(admin.locator('.req')).toContainText('Fresh towels'); await expect(admin.locator('.req')).toContainText('Sofia Almeida');
  await admin.getByRole('button', { name: 'On its way' }).click();
  await expect(page.locator('.telly .locked')).toHaveClass(/in/); await expect(page.locator('.telly .locked')).toContainText('On its way');
  await admin.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.telly .row.on .mark')).toHaveClass(/done/);
  // and the other way round: a message for the room
  await admin.locator('.pane form').getByRole('button', { name: 'Room 1' }).click();
  await admin.locator('#notetext').fill('Your taxi is here.'); await admin.getByRole('button', { name: 'Send now' }).click();
  await expect(page.locator('.telly .note')).toContainText('Your taxi is here.');
  await press(page, 'Enter'); await expect(page.locator('.telly .note')).toHaveCount(0);
  await expect(admin.getByText(/^Read /)).toBeVisible();
});

test('the hotel edits, publishes, and only then the TV changes', async ({ page, context }) => {
  await page.goto('#room-1'); await turnOn(page);
  const admin = await context.newPage(); await admin.goto('#admin'); await tab(admin, 'Welcome');
  await admin.locator('#message').fill('Breakfast is on us tomorrow.');
  await expect(admin.locator('.preview .msg')).toContainText('on us tomorrow'); await expect(page.locator('.telly .msg')).not.toContainText('on us');
  await admin.reload(); await expect(admin.locator('.pub')).toBeVisible(); await tab(admin, 'Welcome');
  await admin.getByRole('button', { name: 'Publish', exact: true }).click(); await expect(page.locator('.telly .msg')).toContainText('on us tomorrow');
  await admin.getByRole('button', { name: 'Español' }).click(); await admin.locator('#message').fill('Mañana invitamos al desayuno.');
  await admin.getByRole('button', { name: 'Publish', exact: true }).click(); await expect(page.locator('.telly .msg')).toContainText('on us tomorrow');
  await page.waitForTimeout(200); await press(page, 'ArrowUp', 'ArrowRight', 'Enter', 'ArrowDown');
  await expect(page.locator('.telly .msg')).toContainText('invitamos'); await expect(page.locator('.telly .greet')).toContainText(/Buen/);
});

test('a new TV is set up with its code', async ({ page, context }) => {
  await page.goto('#room-3'); await expect(page.locator('.telly .sbody h2')).toHaveText('Set up this TV'); await page.waitForTimeout(300); // the keys work a moment after the screen shows
  await press(page, 'Enter'); await expect(page.locator('.telly .sbody h2')).toHaveText('Choose a network');
  await press(page, 'ArrowDown', 'Enter'); await expect(page.locator('.telly .code b')).toHaveCount(6);
  const admin = await context.newPage(); await admin.goto('#admin'); await admin.getByRole('button', { name: 'Set up', exact: true }).click();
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
  await page.goto('#admin'); await fold(page, 'room1'); await page.locator('#guest1').fill('Sofia A.');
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
  await page.goto('#admin'); await tab(page, 'Hotel'); await page.locator('#hotel').fill('Casa Lume');
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save to a file' }).click()]);
  const path = await d.path(), text = (await import('node:fs')).readFileSync(path, 'utf8'); expect(text).toContain('Casa Lume'); expect(text).not.toContain('Sofia');
  await page.getByRole('button', { name: 'Undo' }).click(); await expect(page.locator('.preview .brand')).toContainText('Marévola');
  await page.locator('#loadfile').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await expect(page.locator('.toast')).toContainText('isn’t a setup file');
  await page.locator('#loadfile').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await expect(page.locator('.preview .brand')).toContainText('Casa Lume'); await expect(page.locator('.preview .name h2')).toHaveAttribute('aria-label', 'Sofia Almeida');
});

test('a photo of the hotel becomes the background', async ({ page }) => {
  await page.goto('#admin'); await tab(page, /Look/); await page.locator('#up-hotel').setInputFiles('public/scenes/warm-dunes.jpg');
  await expect(page.locator('.preview .pic img').last()).toHaveAttribute('src', /^data:image\/jpeg/); await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await page.reload(); await expect(page.locator('.preview .pic img').last()).toHaveAttribute('src', /^data:image\/jpeg/);
});

for (const [w, h] of [[390, 844], [320, 640], [768, 1024], [1280, 860]]) test(`nothing spills sideways at ${w}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  const errs: string[] = []; page.on('pageerror', e => errs.push(String(e)));
  for (const v of ['#room-1', '#room-3', '#admin', '#admin-setup']) { await page.goto(v); await page.waitForTimeout(150); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), v).toBeLessThanOrEqual(0); }
  await page.goto('#admin'); for (const t of [/Look/, /Pages/, /Hotel/, /Welcome/, /Front desk/]) { await tab(page, t); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), String(t)).toBeLessThanOrEqual(0); }
  expect(errs).toEqual([]);
});

for (const [w, h] of [[390, 664], [320, 568]]) test(`the admin is ready to edit on a ${w} px phone`, async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, locale: 'en-GB' }), page = await c.newPage(); // the space left under a phone browser's bars
  await page.goto('http://localhost:4173/#admin');
  // the front desk comes first, and every section is under the thumb
  await expect(page.getByText('Requests from guests')).toBeInViewport({ ratio: 1 }); for (const b of await page.locator('.tabs button').all()) await expect(b).toBeInViewport({ ratio: 1 });
  await page.locator('#row-room1 .fhead').tap(); await page.locator('#guest1').fill('Ana Lima'); await expect(page.locator('#row-room1 .name h2')).toHaveAttribute('aria-label', 'Ana Lima');
  await page.getByRole('button', { name: 'Show on the TV' }).tap(); await expect(page.locator('.toast')).toContainText('Room 1 shows it when the TV turns on'); await expect(page.locator('.pub')).toHaveCount(0);
  await page.locator('.tabs').getByRole('button', { name: 'Welcome' }).tap(); await expect(page.locator('.preview')).toBeInViewport({ ratio: .98 }); await expect(page.locator('.preview .name h2')).toHaveAttribute('aria-label', 'Ana Lima');
  await c.close();
});

test('a page with pictures says what is open, and a booking reaches the front desk', async ({ page, context }) => {
  await room(page, 1, 20); await turnOn(page); await page.clock.runFor(2000); const k = async (...x: string[]) => { for (const y of x) { await page.keyboard.press(y); await page.clock.runFor(400); } };
  await k('ArrowRight', 'Enter'); await expect(page.locator('.telly .place')).toContainText('Opens tomorrow at 07:00');
  await k('ArrowRight'); await expect(page.locator('.telly .place')).toContainText('Open now, until 23:00'); await expect(page.locator('.telly .shot img').last()).toHaveAttribute('src', /dinner/);
  await k('Enter'); await expect(page.locator('.telly .place')).toContainText('Request sent');
  const admin = await context.newPage(); await admin.goto('#admin'); await expect(admin.locator('.req')).toContainText('Restaurant Sal'); await expect(admin.locator('.req')).toContainText('Call the room');
  await admin.getByRole('button', { name: 'Confirm' }).click(); await page.clock.runFor(1000); await expect(page.locator('.telly .locked')).toHaveClass(/in/);
  await k('Backspace', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'Enter'); await expect(page.locator('.telly .place')).toContainText('8 min on foot');
});

test('a missing picture leaves the hotel’s own view, never a hole', async ({ page }) => {
  await page.route('**/places/*.jpg', r => r.abort()); const errs: string[] = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto('#room-1'); await turnOn(page); await page.waitForTimeout(400); await press(page, 'ArrowRight', 'Enter', 'ArrowRight'); await expect(page.locator('.telly .place')).toContainText('Restaurant Sal');
  await expect(page.locator('.telly .shots')).not.toHaveClass(/in/); expect(errs).toEqual([]);
});

for (const [w, h] of [[1440, 900], [320, 568]]) test(`the guided setup leads from the name to the front desk at ${w}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await page.goto('#admin-setup'); const next = () => page.locator('.gfoot .main').click();
  await page.locator('#hotel').fill('Casa Lume'); await expect(page.locator('.gsee .brand')).toContainText('Casa Lume'); await next();
  await page.getByRole('button', { name: 'Mountain lodge' }).click(); await expect(page.locator('.gsee .pic img').last()).toHaveAttribute('src', /high-valley/); await next();
  await page.locator('#guidemsg').fill('Come in, the fire is lit.'); await expect(page.locator('.gsee .msg')).toContainText('the fire is lit'); await next();
  await page.locator('#guidessid').fill('Lume'); await page.locator('#guidepass').fill('fogo-2027'); await expect(page.locator('.gsee')).toContainText('fogo-2027'); await next();
  await page.getByLabel('Hours or distance of Breakfast').fill('08:00 to 11:00'); await page.getByRole('button', { name: 'Remove Lobby bar' }).click(); await page.getByRole('switch', { name: 'Around you' }).click(); await next();
  await expect(page.getByText('Casa Lume is ready')).toBeVisible(); await next(); await expect(page.getByText('Requests from guests')).toBeVisible(); await expect(page.locator('.pub')).toHaveCount(0);
  await page.goto('#room-1'); await turnOn(page); await expect(page.locator('.telly .msg')).toContainText('the fire is lit'); await expect(page.locator('.telly .home')).not.toContainText('Around you');
});

test('adding a page brings its button too', async ({ page }) => {
  await page.goto('#admin'); await tab(page, 'Pages'); await page.getByRole('button', { name: 'Add page' }).click(); await page.getByRole('button', { name: /Restaurant and bar/ }).click();
  await expect(page.locator('.preview .place')).toContainText('Breakfast'); await fold(page, 'item-i2'); await expect(page.locator('#row-item-i2')).toContainText('19:00 to 23:00');
  await tab(page, 'Welcome'); await expect(page.locator('.folds .fold').filter({ hasText: 'Food & drink' })).toHaveCount(2);
});

test('a hotel’s older setup, with plain pages, still works word for word', async ({ page }) => {
  await page.goto('#admin'); await tab(page, 'Hotel'); const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save to a file' }).click()]);
  const f = JSON.parse((await import('node:fs')).readFileSync(await d.path(), 'utf8')), old = f.content, pg = old.pages.find((p: any) => p.id === 'p2');
  pg.kind = 'info'; pg.items = [{ id: 'i1', title: { en: 'Breakfast' }, value: { en: '07:00 to 10:30' }, text: { en: 'On the old terrace.' } }];
  await page.locator('#loadfile').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(f)) }); await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await page.goto('#room-1'); await turnOn(page); await page.waitForTimeout(400); await press(page, 'ArrowRight', 'Enter');
  await expect(stage(page)).toHaveClass(/at-page/); await expect(page.locator('.telly .stage')).toContainText('On the old terrace.'); await expect(page.locator('.telly .stage')).toContainText('07:00 to 10:30');
});

test('a TV from 2020 can run it all', async ({ page }) => {
  // what Chrome 68 doesn't have, among the things this app or its libraries might use
  await page.addInitScript(() => { const w = window as any; delete w.queueMicrotask; delete w.structuredClone; delete w.globalThis; delete w.Object.fromEntries; delete w.Promise.allSettled; for (const k of ['flat', 'flatMap', 'at', 'findLast']) delete w.Array.prototype[k]; for (const k of ['matchAll', 'replaceAll', 'at']) delete w.String.prototype[k]; });
  const errs: string[] = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto('#tv-1'); await press(page, 'p'); await expect(page.locator('.stage')).toHaveClass(/open/); await page.waitForTimeout(500);
  await press(page, 'ArrowRight', 'Enter', 'ArrowRight', 'Enter'); await expect(page.locator('.stage .place')).toContainText('Request sent'); expect(errs).toEqual([]);
});
