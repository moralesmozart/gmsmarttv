// Runs before everything else. It looks at how this page was opened: from an e-mail, or at an address the site has left.
import { HOME, OLD_HOME } from './server/config';

const TV = 'hotel-tv/server/tv', TICKET = 'hotel-tv/server/ticket';
const here = location.hash;
/** Changes the address without leaving a trace of the old one in the browser's history. */
const become = (hash: string) => history.replaceState(null, '', location.pathname + hash);

// ---- a new password

/** What an e-mail link gives: the right to choose one new password. It stays in this tab only. */
export interface Ticket { access: string; refresh: string; until: number; email: string }
export const ticket = (): Ticket | null => { try { const t = JSON.parse(sessionStorage.getItem(TICKET) || 'null'); return t && t.until > Date.now() ? t : null; } catch { return null; } };
export const keepTicket = (t: Ticket | null) => { try { t ? sessionStorage.setItem(TICKET, JSON.stringify(t)) : sessionStorage.removeItem(TICKET); } catch {} };
const emailIn = (access: string): string => { try { return JSON.parse(atob(access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email || ''; } catch { return ''; } };

if (/^#(access_token|error)=/.test(here)) {
  const q = new URLSearchParams(here.slice(1)), access = q.get('access_token'), refresh = q.get('refresh_token');
  if (access && refresh && q.get('type') === 'recovery') { keepTicket({ access, refresh, until: Date.now() + (Number(q.get('expires_in')) || 3600) * 1000, email: emailIn(access) }); become('#reset'); }
  else if (access) become('#hotel'); // a confirmed e-mail. Nobody is signed in by a link alone, so nobody can be signed in to somebody else's account
  else { keepTicket(null); become('#reset'); }
}

// ---- a new home for the site

/** A TV hands its secret to the new address, so nobody has to pair it again. What comes after # never travels to a server. */
const from = /^#tv-from-([0-9a-f]{64})$/.exec(here);
if (from) {
  try { if (!JSON.parse(localStorage.getItem(TV) || 'null')?.n) localStorage.setItem(TV, JSON.stringify({ secret: from[1], moved: true })); } catch {}
  become('#tv');
}

/** A TV leaves only when the new address answers. Until then it goes on working here. */
async function moveTv() {
  try { if (!(await fetch(HOME + 'icon.svg', { cache: 'no-store' })).ok) throw 0; } catch { setTimeout(moveTv, 10 * 60000); return; }
  const app = (globalThis as { GMTV?: { moveTo?(page: string): void } }).GMTV; // the Android app carries the pairing itself
  if (app?.moveTo) return app.moveTo(HOME + '#tv');
  let s: { secret?: string; n?: number } | null = null; try { s = JSON.parse(localStorage.getItem(TV) || 'null'); } catch {}
  location.replace(HOME + (s?.n && s.secret ? '#tv-from-' + s.secret : '#tv'));
}
if (HOME && location.origin === OLD_HOME) { if (here === '#tv') void moveTv(); else location.replace(HOME + here); }
