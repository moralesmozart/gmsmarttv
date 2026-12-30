// The state behind a real TV. It has no person to sign in, so it holds its own secret, which the hotel can cancel at any time.
import { Store, validContent } from '../data/base';
import { forgetPhotos, setSource } from '../data/media';
import { sampleContent } from '../data/sample';
import { box as device } from '../tv/box';
import type { Content, GuestRequest, Note, Prefs, Room, Tv } from '../data/types';
import { askOpenly, Signals } from './api';

const SPOT = 'hotel-tv/server/tv';
/** After this long without the server, the TV stops showing the guest's name, because it can't know if they are still here. */
export const TRUST = 5 * 60000;
const bytes = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
const uuid = () => { const h = bytes(16); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20)}`; };
export const nobody = (r: Room): Room => ({ ...r, guest: '', message: '', until: '', occasion: '' });

interface Saved { secret: string; moved?: boolean; n?: number; content?: Content }
interface Synced { state: 'gone' | 'paired'; channel: string; hotelChannel: string; rev: number; design: Content | null; prefs: Prefs; room: Room & { n: number; stay: number }; requests: GuestRequest[]; notes: Note[] }

export class TvStore extends Store {
  readonly connected = true;
  n = 1;
  private saved: Saved = { secret: '' }; private rev = 0; private stay = 0; private okAt = 0; private triedAt = 0; private born = Date.now(); private trusted = false;
  private busy: Promise<void> | null = null; private again = false; private writes: Promise<unknown> = Promise.resolve(); private writing = 0;
  private signals = new Signals(() => { setTimeout(() => void this.sync(), Math.random() * 800); }); // a whole hotel doesn't ask in the same instant

  constructor() {
    super();
    try { this.saved = JSON.parse(localStorage.getItem(SPOT) || device()?.kept() || 'null') || this.saved; } catch {}
    const c = this.saved.content;
    if (this.saved.secret && this.saved.n && validContent(c)) { this.n = this.saved.n; this.live = c; this.rev = c.rev; this.tvs = { [this.n]: { ...this.blank(), paired: true } }; }
    else if (this.saved.secret && this.saved.moved) { this.unset(this.saved.secret); setTimeout(() => this.tv(1, { step: 'code' })); } // the site moved: ask with the same secret, and the server knows this TV
    else this.unset();
    setSource({ get: id => askOpenly('tv_photo', { p_secret: this.saved.secret, p_id: id }) });
    addEventListener('online', () => void this.sync()); document.addEventListener('visibilitychange', () => { this.watch(); if (!document.hidden) void this.sync(); });
    setInterval(() => this.watch(), 5000);
    if (this.box.paired) { this.power(true); void this.sync(); }
  }
  protected start() {}
  protected save() {}
  private get box() { return this.tvs[this.n]; }
  private blank = (): Tv => ({ on: true, paired: false, fresh: false, step: 'start', code: '', prefs: {} });
  private keep() { const s = JSON.stringify(this.saved); device()?.keep(s); try { localStorage.setItem(SPOT, s); } catch {} }
  private set(p: Partial<Tv>) { this.tvs = { [this.n]: { ...this.box, ...p } }; this.emit(); }
  /** Back to first-time setup, with nothing of the hotel left on this TV. */
  private unset(secret = bytes(32)) {
    this.saved = { secret }; this.keep(); device()?.stay(''); this.n = 1; this.rev = 0; this.trusted = false;
    this.live = { ...sampleContent(), hotel: '', rooms: { 1: { label: '', guest: '', until: '', message: '', scene: '', lang: 'en', occasion: '' } } };
    this.desk = { requests: [], notes: [] }; this.tvs = { 1: this.blank() }; this.signals.listen([]); void forgetPhotos();
  }

  private watch() {
    const now = Date.now(), b = this.box;
    if (this.trusted && now - this.okAt > TRUST) { this.trusted = false; this.desk = { requests: [], notes: [] }; this.live = { ...this.live, rooms: { [this.n]: nobody(this.live.rooms[this.n]) } }; this.emit(); }
    const wait = b.paired ? (this.signals.up ? 120000 : 20000) : b.step === 'code' ? (this.signals.up ? 30000 : 6000) : Infinity;
    if (now - this.triedAt > wait) void this.sync();
  }
  sync(): Promise<void> {
    if (this.busy) { this.again = true; return this.busy; }
    return this.busy = (async () => { do { this.again = false; await this.writes; this.triedAt = Date.now(); try { await (this.box.paired ? this.load() : this.hello()); } catch { /* the next round tries again */ } } while (this.again); })().finally(() => { this.busy = null; });
  }
  private async hello() {
    if (this.box.step !== 'code') return;
    const x = await askOpenly('tv_hello', { p_secret: this.saved.secret });
    if (x.state === 'paired') return this.load(true);
    if (this.box.step === 'code') { this.signals.listen([x.channel]); if (x.code !== this.box.code) this.set({ code: x.code }); }
  }
  private async load(first = false) {
    const x = await askOpenly<Synced>('tv_sync', { p_secret: this.saved.secret, p_rev: this.rev });
    if (x.state === 'gone') { if (!first) { this.unset(); this.emit(); } return; }
    if (this.writing) { this.again = true; return; } // the guest pressed something meanwhile, so this answer is already old
    const { n, ...room } = x.room, next = { ...(x.design || this.live), rev: x.rev, rooms: { [n]: room } } as Content; if (!validContent(next)) return;
    const tv: Tv = first ? { ...this.blank(), paired: true, fresh: true } : { ...this.box, prefs: x.prefs };
    this.n = n; this.live = next; this.rev = x.rev; this.stay = room.stay; device()?.stay(`${n}:${room.stay}`); this.tvs = { [n]: tv }; this.okAt = Date.now(); this.trusted = true;
    this.desk = { requests: x.requests.map(r => ({ ...r, room: n })), notes: x.notes.map(o => ({ ...o, room: n })) };
    this.saved = { secret: this.saved.secret, n, content: { ...next, rooms: { [n]: nobody(room) } } }; this.keep(); // the guest's name is never written to the TV's storage
    this.signals.listen([x.channel, x.hotelChannel]); this.emit(); this.renew();
  }
  /** A TV can stay on for months. Once a day, before dawn, it loads the newest version of the app, if the site answers. */
  private renew() {
    if (new Date().getHours() !== 4 || Date.now() - this.born < 20 * 3600000) return; this.born = Date.now();
    fetch(location.pathname, { cache: 'no-store' }).then(r => { if (r.ok) location.reload(); }).catch(() => {});
  }
  private send(what: string, data: object): Promise<boolean> {
    this.writing++; const stay = this.stay;
    const p = this.writes.then(() => askOpenly<boolean>('tv_do', { p_secret: this.saved.secret, p_what: what, p_data: data, p_stay: stay })).catch(() => false).then(ok => { this.writing--; return ok; });
    this.writes = p; return p;
  }
  private power(on: boolean) { void this.send('power', { on }); }

  tv(_n: number, p: Partial<Tv>) {
    if (p.step === 'net') p = { ...p, step: this.box.step === 'code' ? 'start' : 'code' }; // a real TV already has a network when it gets here
    this.set(p.step === 'code' ? { ...p, code: '······' } : p);
    if (p.step) void this.sync(); if (p.on !== undefined && this.box.paired) this.power(p.on);
  }
  prefs(_n: number, p: Prefs) { this.set({ prefs: { ...this.box.prefs, ...p } }); void this.send('prefs', this.box.prefs); }
  async request(room: number, item: string, title: string) {
    const r: GuestRequest = { id: uuid(), room, item, title, state: 'sent', at: Date.now() }, before = this.desk;
    this.desk = { ...before, requests: [r, ...before.requests.filter(q => q.item !== item)] }; this.emit();
    const ok = await this.send('request', { id: r.id, item, title });
    if (!ok) { this.desk = { ...this.desk, requests: this.desk.requests.filter(q => q.id !== r.id) }; this.emit(); void this.sync(); }
    return ok;
  }
  cancelRequest(id: string) { this.desk = { ...this.desk, requests: this.desk.requests.filter(q => q.id !== id) }; this.emit(); void this.send('cancel', { id }).then(() => this.sync()); }
  readNote(id: string) { this.desk = { ...this.desk, notes: this.desk.notes.filter(q => q.id !== id) }; this.emit(); void this.send('read', { id }); }
}
