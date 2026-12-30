// Forgotten passwords, with the real e-mails that the local server sends. And a TV that moves to the site's new address.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';

const DB = process.env.SERVER_DB || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres', MAIL = process.env.SERVER_MAIL || 'http://127.0.0.1:54324', SITE = 'http://localhost:4174/';
const sql = (q: string) => execFileSync('psql', [DB, '-qtAc', q]).toString().trim();
const device = async (b: Browser, size = { width: 390, height: 844 }) => (await b.newContext({ viewport: size, locale: 'en-GB' })).newPage();
const OLD = 'correct horse 9', NEW = 'another horse 9';
async function owner(p: Page) {
  const s = randomUUID().replace(/-/g, ''), email = `lost-${s.slice(0, 8)}@example.com`; sql(`insert into tvapp.invites (hash, role) values (tvapp.hash('${s}'), 'owner')`);
  await p.goto('#join-' + s); await p.locator('#name').fill('Leo'); await p.locator('#email').fill(email); await p.locator('#password').fill(OLD); await p.getByRole('button', { name: 'Create my account' }).click();
  await p.locator('#group').fill('G'); await p.locator('#newhotel').fill('Casa Lume'); await p.getByRole('button', { name: 'Create it' }).click(); await p.getByRole('button', { name: 'Finish later' }).click(); await expect(p.locator('.tabs')).toBeVisible(); return email;
}
async function askFor(p: Page, email: string) {
  await p.goto('#hotel'); await p.locator('#email').fill(email); await p.getByRole('link', { name: 'Forgot your password?' }).click(); await expect(p.locator('#email')).toHaveValue(email);
  await p.getByRole('button', { name: 'Send me the link' }).click(); await expect(p.getByRole('heading', { name: 'Check your e-mail' })).toBeVisible();
}
async function link(email: string) {
  let id = ''; await expect.poll(async () => id = (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent('to:' + email)}`)).json()).messages[0]?.ID || '').not.toBe('');
  const { Text } = await (await fetch(`${MAIL}/api/v1/message/${id}`)).json(); return /http[^\s)]+verify\?[^\s)]+/.exec(Text)![0];
}
const save = async (p: Page, pass: string) => { await p.locator('#password').fill(pass); await p.getByRole('button', { name: 'Save and sign in' }).click(); };
const fits = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('a forgotten password is replaced by e-mail, and every other device is signed out', async ({ browser }) => {
  const laptop = await device(browser, { width: 1280, height: 860 }), phone = await device(browser), email = await owner(laptop);
  await askFor(phone, email); await phone.waitForTimeout(600); await fits(phone); await phone.screenshot({ path: 'test-results/reset-sent.png' });
  const url = await link(email); await phone.goto(url); await expect(phone.getByRole('heading', { name: 'Choose a new password' })).toBeVisible(); await expect(phone.locator('.lead')).toContainText(email);
  expect(phone.url()).toBe(SITE + '#reset'); await phone.waitForTimeout(600); await fits(phone); await phone.screenshot({ path: 'test-results/reset-new.png' });
  await phone.reload(); await save(phone, OLD); await expect(phone.locator('.err')).toContainText('already your password');
  await save(phone, NEW); await expect(phone.getByRole('link', { name: /Casa Lume/ })).toBeVisible(); expect(await phone.evaluate(() => sessionStorage.getItem('hotel-tv/server/ticket'))).toBeNull();
  // the laptop's session can't be renewed any more
  await laptop.evaluate(() => { const k = 'hotel-tv/server/session', s = JSON.parse(localStorage.getItem(k)!); s.until = 0; localStorage.setItem(k, JSON.stringify(s)); }); await laptop.reload(); await expect(laptop.locator('#password')).toBeVisible();
  await laptop.locator('#email').fill(email); await laptop.locator('#password').fill(OLD); await laptop.getByRole('button', { name: 'Sign in' }).click(); await expect(laptop.locator('.err')).toContainText('don’t match');
  await laptop.locator('#password').fill(NEW); await laptop.getByRole('button', { name: 'Sign in' }).click(); await expect(laptop.getByRole('heading', { name: 'Your hotels' }).or(laptop.locator('.preview')).first()).toBeVisible();
  // the link works once
  await laptop.goto(url); await expect(laptop.getByRole('heading', { name: 'This link has ended' })).toBeVisible(); await laptop.waitForTimeout(600); await fits(laptop); await laptop.screenshot({ path: 'test-results/reset-ended.png' });
  await laptop.getByRole('link', { name: 'Send a new link' }).click(); await expect(laptop.getByRole('heading', { name: 'Forgot your password?' })).toBeVisible();
});

test('the link in our own e-mail survives being opened by a scanner first', async ({ browser }) => {
  const p = await device(browser), other = await device(browser), email = await owner(p); await askFor(other, email);
  const code = new URL(await link(email)).searchParams.get('token')!; expect(readFileSync('supabase/templates/recovery.html', 'utf8')).toContain('{{ .SiteURL }}#reset-{{ .TokenHash }}');
  const scanner = await device(browser); await scanner.goto('#reset-' + code); await expect(scanner.locator('#password')).toBeVisible();
  const q = await device(browser); await q.goto('#reset-' + code); await save(q, OLD); await expect(q.locator('.err')).toContainText('already your password'); await save(q, NEW); await expect(q.getByRole('link', { name: /Casa Lume/ })).toBeVisible();
  await save(scanner, 'a third horse 9'); await expect(scanner.getByRole('heading', { name: 'This link has ended' })).toBeVisible();
});

test('the page never tells who has an account, and a link alone signs nobody in', async ({ browser }) => {
  const p = await device(browser); await askFor(p, `nobody-${randomUUID().slice(0, 8)}@example.com`);
  await p.goto('about:blank'); await p.goto('#access_token=a.b.c&refresh_token=x&type=signup&expires_in=3600'); await expect(p.getByRole('heading', { name: 'Welcome back' })).toBeVisible(); expect(await p.evaluate(() => localStorage.getItem('hotel-tv/server/session'))).toBeNull();
  await p.goto('about:blank'); await p.goto('#reset'); await expect(p.getByRole('heading', { name: 'This link has ended' })).toBeVisible();
});

test('a paired TV that moves to the new address stays paired', async ({ browser }) => {
  const admin = await device(browser, { width: 1280, height: 860 }), tv = await device(browser, { width: 1920, height: 1080 }); await owner(admin);
  await tv.goto('#tv'); await expect(tv.locator('.real .stage')).toHaveClass(/open/); await tv.keyboard.press('Enter'); await expect(tv.locator('.code b').first()).not.toHaveText('·'); const code = (await tv.locator('.code b').allTextContents()).join('');
  await admin.locator('.tabs').getByRole('button', { name: 'Hotel' }).click(); const row = admin.locator('#row-tv1 .fhead'); await expect(row).toBeVisible(); if (await row.getAttribute('aria-expanded') === 'false') await row.click(); await admin.getByRole('button', { name: 'Set up this TV' }).click(); await admin.locator('#paircode').fill(code); await admin.getByRole('button', { name: 'Pair TV' }).click(); await expect(admin.locator('.dlg h2')).toContainText('is paired');
  await expect(tv.locator('.real .stage')).toHaveClass(/at-home/, { timeout: 12000 }); const { secret } = JSON.parse(await tv.evaluate(() => localStorage.getItem('hotel-tv/server/tv')!));
  // the same TV at an address it has never been to
  const moved = await device(browser, { width: 1920, height: 1080 }); await moved.goto('#tv-from-' + secret); await expect(moved.locator('.real .stage')).toHaveClass(/at-home/, { timeout: 12000 }); await expect(moved.locator('.real .name h2')).toHaveAttribute('aria-label', 'Casa Lume');
  expect(moved.url()).toBe(SITE + '#tv'); await moved.reload(); await expect(moved.locator('.real .stage')).toHaveClass(/at-home/);
});
