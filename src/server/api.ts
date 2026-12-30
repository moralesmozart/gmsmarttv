// The only file that talks to the server. Small on purpose: real TVs run it too, on browsers from 2018.
import { keepTicket, ticket } from '../arrive';
import { KEY, URL_ } from './config';

export class ApiError extends Error { constructor(public code: string) { super(code); } }
export interface Session { access: string; refresh: string; until: number; email: string }

const SPOT = 'hotel-tv/server/session';
const read = (): Session | null => { try { return JSON.parse(localStorage.getItem(SPOT) || 'null'); } catch { return null; } };
let mine = read();
const gone = new Set<() => void>();
/** Runs when the person is signed out, here or in another tab. */
export const onSignedOut = (f: () => void) => { gone.add(f); };
const keep = (s: Session | null) => {
  mine = s;
  try { s ? localStorage.setItem(SPOT, JSON.stringify(s)) : localStorage.removeItem(SPOT); } catch {}
  if (!s) gone.forEach(f => f());
};
if (typeof addEventListener === 'function') addEventListener('storage', e => { if (e.key === SPOT || e.key === null) { const had = mine; mine = read(); if (had && mine?.email !== had.email) gone.forEach(f => f()); } });
export const session = () => mine;

async function post(path: string, body: unknown, token?: string, method = 'POST'): Promise<any> {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
  let r: Response, text = '';
  try {
    r = await fetch(URL_ + path, { method, signal: stop.signal, body: JSON.stringify(body), headers: { 'content-type': 'application/json', apikey: KEY, ...(token ? { authorization: 'Bearer ' + token } : {}) } });
    text = await r.text();
  } catch { throw new ApiError('offline'); } finally { clearTimeout(t); }
  let data: any = null; try { data = text ? JSON.parse(text) : null; } catch {}
  if (r.ok) return data;
  if (data?.error_code === 'over_email_send_rate_limit') throw new ApiError('mail_limit');
  if (r.status === 429) throw new ApiError('slow_down');
  if (r.status >= 500) throw new ApiError(data?.error_code === 'unexpected_failure' ? 'unexpected_failure' : 'offline');
  if (r.status === 401) throw new ApiError('signed_out');
  throw new ApiError(data?.error_code || data?.message || data?.msg || 'unknown');
}

const toSession = (d: any): Session => ({ access: d.access_token, refresh: d.refresh_token, until: Date.now() + d.expires_in * 1000, email: d.user?.email || '' });
let renewing: Promise<string> | null = null;
/** Only one tab renews at a time, because each renewal key works once. */
function token(): Promise<string> {
  if (!mine) return Promise.reject(new ApiError('signed_out'));
  if (mine.until - Date.now() > 60000) return Promise.resolve(mine.access);
  const renew = async () => {
    mine = read() || mine; if (!mine) throw new ApiError('signed_out');
    if (mine.until - Date.now() > 60000) return mine.access;
    try { keep(toSession(await post('/auth/v1/token?grant_type=refresh_token', { refresh_token: mine.refresh }))); return mine!.access; }
    catch (e) { const c = (e as ApiError).code; if (c === 'offline' || c === 'slow_down') throw e; keep(null); throw new ApiError('signed_out'); }
  };
  const locks = (navigator as any).locks;
  return renewing ||= (locks ? locks.request(SPOT, renew) as Promise<string> : renew()).finally(() => { renewing = null; });
}

export async function signIn(email: string, password: string) { keep(toSession(await post('/auth/v1/token?grant_type=password', { email: email.trim(), password }))); }
/** False when the server wants the e-mail confirmed first. */
export async function signUp(name: string, email: string, password: string) {
  const d = await post('/auth/v1/signup', { email: email.trim(), password, data: { name: name.trim() } });
  if (!d?.access_token) return false; keep(toSession(d)); return true;
}
export async function signOut() { const t = mine?.access; keep(null); if (t) await post('/auth/v1/logout?scope=local', {}, t).catch(() => {}); }

/** Sends a link for a new password. The answer is the same whether or not the e-mail has an account. */
export async function forgot(email: string) {
  try { await post('/auth/v1/recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { email: email.trim() }); }
  catch (e) { throw (e as ApiError).code === 'unexpected_failure' ? new ApiError('mail_failed') : e; }
}
/** Saves the new password and signs in. The server signs out every other device. `code` comes from the link in our own e-mail. */
export async function reset(password: string, code?: string) {
  const ended = (e: unknown) => { const c = (e as ApiError).code; if (['otp_expired', 'signed_out', 'bad_jwt', 'session_not_found', 'user_not_found'].includes(c)) { keepTicket(null); return new ApiError('link_ended'); } return e; };
  try {
    if (code && !ticket()) keepTicket(toSession(await post('/auth/v1/verify', { type: 'recovery', token_hash: code }))); // only now, so an e-mail scanner that opens the link can't use it up
    const t = ticket(); if (!t) throw new ApiError('otp_expired');
    await post('/auth/v1/user', { password }, t.access, 'PUT'); keepTicket(null); keep(null); keep(t);
  } catch (e) { throw ended(e); }
}

/** Calls a server function as the signed-in person. */
export async function ask<T = any>(fn: string, args: object = {}): Promise<T> {
  try { return await post('/rest/v1/rpc/' + fn, args, await token()); }
  catch (e) { if ((e as ApiError).code === 'signed_out' && mine) keep(null); throw e; }
}
/** Calls a server function without a person: a TV, or somebody opening an invitation. */
export const askOpenly = <T = any>(fn: string, args: object = {}): Promise<T> => post('/rest/v1/rpc/' + fn, args);

/** Listens for "something changed" signals. They carry no content: whoever hears one asks the server again. */
export class Signals {
  up = false;
  private ws: WebSocket | null = null; private beat = 0; private retry = 0; private tries = 0; private closed = false; private topics: string[] = []; private heard = true;
  constructor(private onSignal: () => void) {}
  listen(topics: string[]) {
    const t = topics.filter(Boolean); if (t.join() === this.topics.join()) return;
    this.topics = t; this.drop(); this.tries = 0; if (t.length) this.connect();
  }
  close() { this.closed = true; this.drop(); }
  private drop() { clearInterval(this.beat); clearTimeout(this.retry); const w = this.ws; this.ws = null; this.up = false; if (w) { w.onclose = w.onmessage = w.onopen = null; w.close(); } }
  private connect() {
    if (this.closed) return;
    const ws = this.ws = new WebSocket(URL_.replace(/^http/, 'ws') + '/realtime/v1/websocket?vsn=1.0.0&apikey=' + encodeURIComponent(KEY));
    let ref = 0; const send = (topic: string, event: string, payload: object) => { const r = String(++ref); ws.send(JSON.stringify({ topic, event, payload, ref: r, join_ref: event === 'phx_join' ? r : undefined })); };
    ws.onopen = () => {
      this.heard = true;
      this.topics.forEach(t => send('realtime:' + t, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, private: false } }));
      this.beat = window.setInterval(() => { if (!this.heard) return this.again(); this.heard = false; send('phoenix', 'heartbeat', {}); }, 25000);
    };
    ws.onmessage = e => {
      this.heard = true; let m: any; try { m = JSON.parse(e.data); } catch { return; }
      if (m.event === 'phx_reply' && String(m.topic).startsWith('realtime:')) { if (m.payload?.status === 'ok') { this.tries = 0; this.up = true; this.onSignal(); /* catches what changed while away */ } else this.again(); }
      if (m.event === 'broadcast') this.onSignal();
      if (m.event === 'phx_error' || m.event === 'phx_close') this.again();
    };
    ws.onclose = () => this.again();
  }
  private again() { this.drop(); this.retry = window.setTimeout(() => this.connect(), Math.min(60000, 1000 * 2 ** this.tries++) * (.6 + Math.random() * .8)); }
}
