// The state behind every screen. This version is the demo: it keeps everything in this browser, and every window follows the changes.
// Real hotels use StaffStore and TvStore in src/server, which replace only the parts that read and write.
import { onMedia } from './media';
import { newCode, newId, ROOMS, sampleContent, sampleDesk, sampleTvs } from './sample';
import type { Content, Desk, GuestRequest, Prefs, RequestState, Tv } from './types';

const PREFIX = 'hotel-tv/1/';
const link = {
  read<T>(key: string): T | null { try { return JSON.parse(localStorage.getItem(PREFIX + key) || 'null'); } catch { return null; } },
  write(key: string, v: unknown) {
    try { v == null ? localStorage.removeItem(PREFIX + key) : localStorage.setItem(PREFIX + key, JSON.stringify(v)); return true; } catch { return false; }
  },
  watch(f: (key: string) => void) { addEventListener('storage', e => { if (e.key === null) f(''); else if (e.key.startsWith(PREFIX)) f(e.key.slice(PREFIX.length)); }); },
};
export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
/** The same content, whatever the order of its fields: the server gives them back in an order of its own. */
export function same(a: any, b: any): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  return Object.keys({ ...a, ...b }).every(k => same(a[k], b[k]));
}
export const validContent = (c: any): c is Content => !!(c && c.rooms && typeof c.rooms === 'object' && Array.isArray(c.pages) && Array.isArray(c.options) && Array.isArray(c.notices) && c.sound && c.quiet && c.message?.en !== undefined);

export type Dialog =
  | { kind: 'confirm'; title: string; text: string; yes: string; act: () => void }
  | { kind: 'pick'; title: string; text: string; options: { icon: string; name: string; note: string; act: () => void }[] }
  | { kind: 'help' } | { kind: 'pair'; n: number } | null;

/** The rooms whose guest details changed, when nothing else did. Then nobody needs to think about "publishing". */
export function guestsOnly(was: Content, now: Content): number[] | null {
  const bare = (c: Content) => ({ ...c, rev: 0, rooms: Object.fromEntries(Object.entries(c.rooms).map(([n, r]) => [n, [r.label, r.scene]])) });
  if (!same(bare(was), bare(now))) return null;
  const list = Object.keys(now.rooms).map(Number).filter(n => !same(was.rooms[n], now.rooms[n])); return list.length ? list : null;
}
export function publishedText(s: Store, was: Content, now: Content): string {
  const who = guestsOnly(was, now), n = s.rooms.filter(r => s.tvs[r].paired).length;
  if (who?.length === 1) { const tv = s.tvs[who[0]], l = now.rooms[who[0]].label; return !tv.paired ? `Saved. It shows when ${l} has its TV set up.` : tv.on && !tv.away ? `On the TV in ${l} now` : `Saved. ${l} shows it when the TV turns on.`; }
  if (who) return 'On the TVs in those rooms now';
  return n ? `Published to ${n} ${n === 1 ? 'TV' : 'TVs'}` : 'Published. TVs get it as soon as they are set up.';
}

const validDemo = (c: any): c is Content => validContent(c) && ROOMS.every(n => c.rooms[n]);

export class Store {
  /** True for a real hotel with a server. The demo is false. */
  readonly connected: boolean = false;
  /** 1 front desk, 2 manager, 3 head office. */
  level = 3;
  live: Content = sampleContent();
  draft: Content | null = null;
  tvs = sampleTvs();
  desk: Desk = sampleDesk();
  past: Content[] = [];
  toast: { text: string } | null = null;
  dialog: Dialog = null;
  protected subs = new Set<() => void>();
  protected last: [string, number] = ['', 0];
  protected toastTimer = 0;
  private warned = false;

  constructor() { onMedia(() => this.emit()); this.start(); }
  protected start() { this.pull(''); link.watch(k => { this.pull(k); this.emit(); }); }
  private pull(key: string) {
    if (!key || key === 'content') { const c = link.read<Content>('content'); if (validDemo(c)) this.live = c; else if (!key) this.live = sampleContent(); }
    if (!key || key === 'draft') { const d = link.read<Content>('draft'); this.draft = validDemo(d) ? d : null; }
    if (!key || key === 'desk') this.desk = link.read<Desk>('desk') || sampleDesk();
    for (const n of ROOMS) if (!key || key === 'tv' + n) this.tvs = { ...this.tvs, [n]: link.read<Tv>('tv' + n) || (key ? this.tvs[n] : sampleTvs()[n]) };
  }
  protected save(key: string, v: unknown) {
    if (!link.write(key, v) && !this.warned) { this.warned = true; this.say('Couldn’t save. Changes last until you close this window.'); }
  }
  subscribe(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f); }; }
  emit() { this.subs.forEach(f => f()); }

  get rooms() { return Object.keys(this.live.rooms).map(Number).sort((a, b) => a - b); }
  get content() { return this.draft || this.live; }
  get dirty() { return !!this.draft && !same({ ...this.draft, rev: 0 }, { ...this.live, rev: 0 }); }

  /** Changes the draft, with undo. Typing in one field counts as one step. */
  edit(tag: string, fn: (d: Content) => void) {
    const prev = this.content, next = clone(prev); fn(next);
    if (same(prev, next)) return;
    const now = Date.now();
    if (this.last[0] !== tag || now - this.last[1] > 1500) this.past = [...this.past.slice(-49), prev];
    this.last = [tag, now]; this.draft = next; this.save('draft', next); this.emit();
  }
  undo() { const p = this.past.pop(); if (!p) return; this.draft = p; this.last = ['', 0]; this.save('draft', p); this.emit(); }
  discard() { this.draft = null; this.past = []; this.save('draft', null); this.emit(); }
  publish(): void | Promise<void> {
    const was = this.live; this.live = { ...clone(this.content), rev: (this.live.rev || 0) + 1 };
    this.draft = null; this.past = []; this.save('content', this.live); this.save('draft', null);
    this.say(publishedText(this, was, this.live));
  }
  replace(c: Content) { this.past = [...this.past, this.content]; this.draft = c; this.save('draft', c); this.emit(); }

  /** Checks the code shown on a TV. Returns what went wrong, or nothing. */
  async pair(n: number, code: string): Promise<string> {
    if (code !== this.tvs[n].code) return `That isn’t the code on the TV in ${this.live.rooms[n].label}. Check it and try again.`;
    this.tv(n, { paired: true, fresh: true, on: true }); return '';
  }
  unpair(n: number): void | Promise<void> { this.tv(n, { paired: false, fresh: false, step: 'start', code: newCode(), on: true }); this.say('The TV is ready to be set up again'); }

  tv(n: number, patch: Partial<Tv>) { const t = { ...(link.read<Tv>('tv' + n) || this.tvs[n]), ...patch }; this.tvs = { ...this.tvs, [n]: t }; this.save('tv' + n, t); this.emit(); }
  prefs(n: number, p: Prefs) { this.tv(n, { prefs: { ...this.tvs[n].prefs, ...p } }); }

  /** Clears everything about a guest at once, on the TV and in the draft, because privacy shouldn't wait for Publish. */
  checkout(n: number): void | Promise<void> {
    const blank = { guest: '', message: '', until: '', occasion: '' as const };
    const wipe = (c: Content) => ({ ...c, rooms: { ...c.rooms, [n]: { ...c.rooms[n], ...blank } } });
    this.live = { ...wipe(this.live), rev: this.live.rev + 1 }; this.save('content', this.live);
    if (this.draft) { this.draft = wipe(this.draft); this.save('draft', this.draft); }
    this.past = this.past.map(wipe);
    this.tv(n, { prefs: {} });
    this.mutate(d => ({ requests: d.requests.filter(r => r.room !== n), notes: d.notes.filter(x => x.room !== n) }));
    this.say(`${this.live.rooms[n].label} is ready for the next guest`);
  }

  // Front desk: read the latest first, because the room and the desk write from different windows.
  private mutate(fn: (d: Desk) => Desk) { this.desk = fn(link.read<Desk>('desk') || this.desk); this.save('desk', this.desk); this.emit(); }
  request(room: number, item: string, title: string): void | Promise<boolean> {
    const r: GuestRequest = { id: newId('r'), room, item, title, state: 'sent', at: Date.now() };
    this.mutate(d => ({ ...d, requests: [r, ...d.requests.filter(x => !(x.room === room && x.item === item))].slice(0, 60) }));
  }
  requestState(id: string, state: RequestState) { this.mutate(d => ({ ...d, requests: d.requests.map(r => r.id === id ? { ...r, state } : r) })); }
  cancelRequest(id: string) { this.mutate(d => ({ ...d, requests: d.requests.filter(r => r.id !== id) })); }
  note(rooms: number[], text: string) { this.mutate(d => ({ ...d, notes: [...rooms.map(room => ({ id: newId('m'), room, text, at: Date.now() })), ...d.notes].slice(0, 60) })); }
  readNote(id: string) { this.mutate(d => ({ ...d, notes: d.notes.map(x => x.id === id ? { ...x, read: Date.now() } : x) })); }

  reset() {
    this.live = { ...sampleContent(), rev: this.live.rev + 1 }; this.draft = null; this.past = []; this.tvs = sampleTvs(); this.desk = sampleDesk();
    this.save('content', this.live); this.save('draft', null); this.save('desk', this.desk); ROOMS.forEach(n => this.save('tv' + n, this.tvs[n]));
    this.emit();
  }
  say(text: string) { clearTimeout(this.toastTimer); this.toast = { text }; this.toastTimer = window.setTimeout(() => { this.toast = null; this.emit(); }, 3600); this.emit(); }
  open(d: Dialog) { this.dialog = d; this.emit(); }
}
