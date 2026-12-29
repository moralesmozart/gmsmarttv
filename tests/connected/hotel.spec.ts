import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';

const DB = process.env.SERVER_DB || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qtAc', q]).toString().trim();
/** The owner's link, without cancelling the one another test may be using. */
const first = () => { const s = randomUUID().replace(/-/g, ''); sql(`insert into tvapp.invites (hash, role) values (tvapp.hash('${s}'), 'owner')`); return '#join-' + s; };
const key = async (p: Page, ...k: string[]) => { for (const x of k) { await p.keyboard.press(x); await p.waitForTimeout(80); } };
const stage = (p: Page) => p.locator('.real .stage');
const device = async (b: Browser, size = { width: 1440, height: 900 }) => (await b.newContext({ viewport: size, locale: 'en-GB' })).newPage();
const mail = (n: string) => `${n}-${randomUUID().slice(0, 8)}@example.com`;
async function account(p: Page, link: string, name: string, email = mail(name)) {
  await p.goto(link); await p.locator('#name').fill(name); await p.locator('#email').fill(email); await p.locator('#password').fill('correct horse 9'); await p.getByRole('button', { name: 'Create my account' }).click(); return email;
}
async function newHotel(p: Page, hotel: string) {
  await account(p, first(), 'owner'); await p.locator('#group').fill('Group ' + hotel); await p.locator('#newhotel').fill(hotel); await p.getByRole('button', { name: 'Create it' }).click();
  await expect(p.locator('.preview .brand')).toContainText(hotel);
}
const tab = (p: Page, name: string) => p.locator('.tabs').getByRole('button', { name }).click();
/** The bar leaves only when the server has saved everything. The short message on top can come and go while a busy test computer isn't looking. */
const publish = async (p: Page) => { await p.getByRole('button', { name: 'Publish', exact: true }).click(); await expect(p.locator('.pub')).toHaveCount(0, { timeout: 10000 }); };
async function pair(admin: Page, tv: Page, n = 1) {
  await tv.goto('#tv'); await expect(stage(tv)).toHaveClass(/open/); /* lit up, so the remote works */ await key(tv, 'Enter'); await expect(tv.locator('.code b').first()).not.toHaveText('·'); const code = (await tv.locator('.code b').allTextContents()).join('');
  await tab(admin, 'Rooms'); if (n === 1) await admin.getByRole('button', { name: 'Set up this TV' }).click();
  await admin.locator('#paircode').fill('AAAAA9'); await admin.getByRole('button', { name: 'Pair TV' }).click(); await expect(admin.locator('.err')).toContainText('No TV is showing');
  await admin.locator('#paircode').fill(code); await admin.getByRole('button', { name: 'Pair TV' }).click(); await expect(admin.locator('.dlg h2')).toContainText('is paired'); await admin.getByRole('button', { name: 'Done' }).click();
  await expect(stage(tv)).toHaveClass(/at-home/, { timeout: 12000 }); await expect(stage(tv)).toHaveClass(/open/);
}
const invite = async (p: Page, name: string, role: string) => { await tab(p, 'People'); await p.locator('#invname').fill(name); await p.getByRole('group', { name: 'What they do' }).getByRole('button', { name: role }).click(); await p.getByRole('button', { name: 'Make the invitation link' }).click(); const l = await p.locator('#invlink').inputValue(); await p.getByRole('button', { name: 'Invite someone else' }).click(); return l.slice(l.indexOf('#')); };

test('a change on a phone reaches the TV on another device, and check-out erases the guest', async ({ browser }) => {
  const admin = await device(browser), tv = await device(browser, { width: 1920, height: 1080 }), phone = await device(browser, { width: 390, height: 844 });
  await newHotel(admin, 'Casa Lume'); await pair(admin, tv); await expect(tv.locator('.real .name h2')).toHaveAttribute('aria-label', 'Casa Lume');
  await account(phone, await invite(admin, 'Rita', 'Front desk'), 'Rita');
  // the front desk, on a phone: only guests and requests
  await expect(phone.locator('.tabs button')).toHaveText(['Rooms', 'Front desk']); await tab(phone, 'Rooms'); await expect(phone.locator('#label1')).toHaveCount(0);
  await phone.locator('#guest1').fill('Ana Lima'); await phone.locator('#rmsg1').fill('So good to see you.'); await publish(phone);
  await expect(tv.locator('.real .name h2')).toHaveAttribute('aria-label', 'Ana Lima', { timeout: 5000 });
  // a request goes the other way
  await key(tv, 'ArrowRight', 'ArrowRight', 'Enter', 'Enter'); await tab(phone, 'Front desk'); await expect(phone.locator('.req')).toContainText('Fresh towels', { timeout: 5000 }); await expect(phone.locator('.req')).toContainText('Ana Lima');
  await phone.getByRole('button', { name: 'On its way' }).click(); await expect(tv.locator('.real .row.on .mark')).toHaveClass(/accepted/, { timeout: 5000 });
  await phone.locator('#notetext').fill('Your taxi is here.'); await phone.getByRole('button', { name: 'Send now' }).click(); await expect(tv.locator('.real .note')).toContainText('Your taxi is here.', { timeout: 5000 }); await key(tv, 'Enter'); await expect(phone.getByText(/^Read /)).toBeVisible({ timeout: 5000 });
  // the TV's own storage never holds the guest
  expect(await tv.evaluate(() => JSON.stringify(localStorage))).not.toContain('Ana');
  // a manager with an old draft can't bring the guest back
  await tab(admin, 'Rooms'); await expect(admin.locator('#guest1')).toHaveValue('Ana Lima'); await admin.locator('#rmsg1').fill('Old draft'); await expect(admin.locator('.pub')).toBeVisible();
  await tab(phone, 'Rooms'); await phone.getByRole('button', { name: 'Check out this room' }).click(); await phone.getByRole('button', { name: 'Check out', exact: true }).click();
  await expect(tv.locator('.real .name h2')).toHaveAttribute('aria-label', 'Casa Lume', { timeout: 5000 }); await expect(admin.locator('#guest1')).toHaveValue('', { timeout: 5000 }); await expect(admin.locator('#rmsg1')).toHaveValue('');
});

test('a TV without internet keeps the hotel’s screen but forgets the guest, and comes back by itself', async ({ browser }) => {
  const admin = await device(browser), tv = await device(browser, { width: 1920, height: 1080 }); await newHotel(admin, 'Sal e Mar'); await pair(admin, tv);
  await tab(admin, 'Rooms'); await admin.locator('#guest1').fill('Ana Lima'); await publish(admin); await expect(tv.locator('.real .name h2')).toHaveAttribute('aria-label', 'Ana Lima', { timeout: 5000 });
  await expect.poll(() => tv.evaluate(async () => (await (await caches.open('hotel-tv-app-1')).keys()).length)).toBeGreaterThan(14); await tv.context().setOffline(true);
  await key(tv, 'ArrowRight', 'ArrowRight', 'Enter', 'Enter'); await expect(tv.locator('.real .locked')).toContainText('couldn’t reach reception'); await expect(tv.locator('.real .track')).not.toHaveClass(/go/);
  await tv.evaluate(() => { const now = Date.now; Date.now = () => now() + 6 * 60000; }); await expect(tv.locator('.real .name h2')).toHaveAttribute('aria-label', 'Sal e Mar', { timeout: 8000 });
  await tv.reload(); await expect(stage(tv)).toHaveClass(/at-home/); await expect(tv.locator('.real .name h2')).toHaveAttribute('aria-label', 'Sal e Mar'); await tv.waitForTimeout(1500); await tv.screenshot({ path: 'test-results/offline.png' });
  await tv.context().setOffline(false); await expect(tv.locator('.real .name h2')).toHaveAttribute('aria-label', 'Ana Lima', { timeout: 30000 });
  // unpairing leaves nothing of the hotel on it
  await admin.getByRole('button', { name: 'Unpair this TV' }).click(); await admin.getByRole('button', { name: 'Unpair TV' }).click(); await expect(stage(tv)).toHaveClass(/in-setup/, { timeout: 5000 }); expect(await tv.evaluate(() => JSON.stringify(localStorage))).not.toContain('Sal e Mar');
});

test('two people editing don’t lose each other’s work', async ({ browser }) => {
  const a = await device(browser), b = await device(browser); await newHotel(a, 'Hotel Dois'); await account(b, await invite(a, 'Mia', 'Hotel manager'), 'Mia'); await expect(b.locator('#message')).toBeVisible();
  await tab(a, 'Welcome'); await a.locator('#message').fill('From the owner'); await b.locator('#hotel').fill('Hotel Dos'); await publish(b);
  await expect(a.locator('#hotel')).toHaveValue('Hotel Dos', { timeout: 5000 }); await expect(a.locator('#message')).toHaveValue('From the owner'); await a.reload(); await expect(a.locator('#message')).toHaveValue('From the owner'); await publish(a);
  await expect(b.locator('#message')).toHaveValue('From the owner', { timeout: 5000 });
  await a.locator('#message').fill('One'); await b.locator('#message').fill('Two'); await publish(b); await a.waitForTimeout(1500); await a.getByRole('button', { name: 'Publish', exact: true }).click(); await expect(a.locator('.dlg')).toContainText('Somebody else changed this too'); await a.getByRole('button', { name: 'Publish mine' }).click(); await expect(b.locator('#message')).toHaveValue('One', { timeout: 5000 });
  // removing a person closes the hotel on their screen
  await tab(a, 'People'); await a.getByRole('button', { name: 'Remove Mia' }).click(); await a.getByRole('button', { name: 'Remove', exact: true }).click(); await expect(b.getByText('No hotel has added you yet')).toBeVisible({ timeout: 5000 });
});

test('sign in, sign out, wrong password, used invitation', async ({ browser }) => {
  const p = await device(browser), link = first(), email = await account(p, link, 'Leo'); await expect(p.getByText('Name your first hotel')).toBeVisible(); await p.locator('#group').fill('G'); await p.locator('#newhotel').fill('Hotel Um'); await p.getByRole('button', { name: 'Create it' }).click(); await expect(p.locator('.preview')).toBeVisible();
  await p.getByRole('button', { name: 'Your account' }).click(); await p.getByRole('button', { name: 'Sign out' }).click(); await expect(p.locator('#password')).toBeVisible();
  await p.locator('#email').fill(email); await p.locator('#password').fill('wrong horse 9'); await p.getByRole('button', { name: 'Sign in' }).click(); await expect(p.locator('.err')).toContainText('don’t match');
  await p.locator('#password').fill('correct horse 9'); await p.getByRole('button', { name: 'Sign in' }).click(); await expect(p.getByRole('heading', { name: 'Your hotels' })).toBeVisible(); await p.getByRole('link', { name: /Hotel Um/ }).click(); await expect(p.locator('.preview')).toBeVisible();
  await p.goto(link); await expect(p.getByText('This invitation has ended')).toBeVisible();
});

test('a big hotel, on every screen size', async ({ browser }) => {
  const p = await device(browser); await newHotel(p, 'Grande Hotel'); await tab(p, 'Rooms'); await p.locator('#addrooms').fill('101-140, Suite Mar'); await expect(p.getByText('41 rooms, from Room 101')).toBeVisible(); await p.getByRole('button', { name: 'Add 41 rooms' }).click(); await expect(p.locator('.pane .roompick option')).toHaveCount(42);
  const errs: string[] = []; p.on('pageerror', e => errs.push(String(e)));
  for (const [w, h] of [[390, 844], [320, 640], [768, 1024], [1280, 860]]) { await p.setViewportSize({ width: w, height: h });
    for (const t of ['Welcome', 'Look & sound', 'Pages', 'Rooms', 'Front desk', 'People']) { await tab(p, t); await p.waitForTimeout(500); expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), t + w).toBeLessThanOrEqual(0); if (t === 'Rooms' || t === 'People') await p.screenshot({ path: `test-results/${t}-${w}.png` }); }
    await p.goto('#hotel'); await expect(p.getByRole('heading', { name: 'Your hotels' })).toBeVisible(); await p.waitForTimeout(300); expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); await p.screenshot({ path: `test-results/hotels-${w}.png` }); await p.goBack(); await expect(p.locator('.tabs')).toBeVisible(); }
  expect(errs).toEqual([]);
});

test('the doors look right', async ({ browser }) => {
  for (const [w, h] of [[390, 844], [320, 640], [1280, 860]]) { const p = await device(browser, { width: w, height: h }); for (const [n, u] of [['signin', '#hotel'], ['join', first()], ['ended', '#join-00']]) { await p.goto(u); await expect(p.locator('.doorcard h1')).toBeVisible(); await p.waitForTimeout(700); expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); await p.screenshot({ path: `test-results/${n}-${w}.png` }); } }
});
