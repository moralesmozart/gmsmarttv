// The state behind the admin of a real hotel. The draft stays on this device; everything else comes from the server.
import { clone, publishedText, same, Store, validContent } from '../data/base';
import { txt } from '../data/i18n';
import { setSource } from '../data/media';
import { readyOption, readyPage } from '../data/ready';
import { sampleContent } from '../data/sample';
import type { Content, GuestRequest, Note, Prefs, RequestState, Tv } from '../data/types';
import { ApiError, ask, onSignedOut, session, signOut, Signals } from './api';
import { designOf, rebase } from './merge';
import { words } from './words';

export interface HotelInfo { id: string; name: string; chain: string; chainName: string; level: number; rooms: number; tvs: number; waiting: number }
export interface Me { owner: boolean; chains: { id: string; name: string }[]; hotels: HotelInfo[] }
export interface Loaded {
  level: number; name: string; channel: string; rev: number; design: Content | null;
  rooms: (Content['rooms'][number] & { n: number; stay: number; tv: { on: boolean; ago: number } | null })[]; requests: GuestRequest[]; notes: Note[];
}
const AWAY = 300; // seconds. A TV checks in every two minutes.
const DRAFT = 'hotel-tv/server/draft';

/** What a new hotel starts with: the sample's look and buttons, but nothing that is only true for the sample hotel. The guided setup asks for the rest. */
export const starter = (hotel: string) => {
  const d = designOf(sampleContent()), ready: Record<string, string> = { p2: 'food', p3: 'wifi', p4: 'spa', p5: 'tips' };
  return { ...d, hotel, fresh: true, notices: [],
    message: txt('We are so glad you are here. If you need anything at all, call reception.', 'Qué alegría tenerte aquí. Si necesitas cualquier cosa, llama a recepción.', 'Que bom ter você aqui. Se precisar de algo, ligue para a recepção.'),
    options: d.options.map(o => ready[o.page] ? { ...readyOption(ready[o.page], o.id, o.page), ...(o.page === 'p5' ? { hidden: true } : {}) } : o),
    pages: d.pages.map(p => ready[p.id] ? readyPage(ready[p.id], p.id) : p.kind === 'apps' ? { ...p, items: p.items.map(i => i.id === 'i3' ? { ...i, value: i.title, text: { en: '' } } : i) } : p) };
};

export class StaffStore extends Store {
  readonly connected = true;
  signedIn = !!session();
  me: Me | null = null;
  hotel = ''; name = ''; ready = false; offline = false; busy = false;
  /** Somebody else changed the same thing as this person. */
  clash = false;
  problem = '';
  private rev = 0; private loading: Promise<void> | null = null; private again = false; private askedAt = 0;
  private signals = new Signals(() => { void this.refresh(); });

  constructor() {
    super(); this.level = 0;
    onSignedOut(() => { this.close(); this.me = null; this.signedIn = false; this.emit(); });
    setSource({ get: id => ask('get_photo', { p_hotel: this.hotel, p_id: id }), put: (id, data) => ask('put_photo', { p_hotel: this.hotel, p_id: id, p_data: data }) });
    addEventListener('online', () => void this.refresh()); document.addEventListener('visibilitychange', () => { if (!document.hidden) void this.refresh(); });
    setInterval(() => { if (this.hotel && Date.now() - this.askedAt > (this.signals.up ? 60000 : 12000)) void this.refresh(); }, 4000);
  }
  protected start() {}

  // ---- account
  async loadMe() {
    this.signedIn = !!session(); if (!this.signedIn) { this.emit(); return; }
    try { this.me = await ask<Me>('me'); this.problem = ''; } catch (e) { this.problem = words(e); }
    this.emit();
  }
  async leave() { this.forgetDraft(); await signOut(); }

  // ---- one hotel
  openHotel(id: string) { if (id === this.hotel) return; this.close(); this.hotel = id; void this.refresh(); }
  close() { this.hotel = ''; this.ready = false; this.rev = 0; this.draft = null; this.past = []; this.desk = { requests: [], notes: [] }; this.tvs = {}; this.live = { ...sampleContent(), rooms: {} }; this.clash = false; this.signals.listen([]); }

  /** Asks the server for the latest. Calls that arrive meanwhile share one more round. */
  refresh(): Promise<void> {
    if (!this.hotel) return Promise.resolve();
    if (this.loading) { this.again = true; return this.loading; }
    return this.loading = (async () => { do { this.again = false; await this.load(); } while (this.again); })().finally(() => { this.loading = null; });
  }
  private async load() {
    const id = this.hotel; if (!id) return; let x: Loaded; this.askedAt = Date.now();
    try { x = await ask<Loaded>('hotel_load', { p_hotel: id, p_rev: this.rev }); }
    catch (e) {
      if (id !== this.hotel) return; const c = (e as ApiError).code;
      if (c === 'not_allowed') { this.close(); this.say('You no longer have access to this hotel.'); location.hash = 'hotel'; void this.loadMe(); return; }
      this.offline = c === 'offline'; if (!this.ready) this.problem = words(e); this.emit(); return;
    }
    if (id !== this.hotel) return;
    const design = x.design || designOf(this.live), was = this.live, rooms: Content['rooms'] = {}, tvs: Record<number, Tv> = {};
    for (const { n, tv, ...r } of x.rooms) {
      rooms[n] = r;
      tvs[n] = { on: !!tv?.on, paired: !!tv, fresh: false, step: 'start', code: '', prefs: {}, away: !!tv && tv.ago > AWAY };
    }
    const now = { ...design, rev: x.rev, rooms } as Content; if (!validContent(now)) { this.problem = 'This hotel’s design can’t be read.'; this.emit(); return; }
    this.live = now; this.rev = x.rev; this.level = x.level; this.name = x.name; this.tvs = tvs; this.desk = { requests: x.requests, notes: x.notes.map(o => ({ ...o, read: o.read || undefined })) };
    if (this.ready) {
      if (this.draft) { const r = rebase(this.draft, was, now); this.draft = r.draft; this.clash = this.clash || r.clash; }
      this.past = this.past.map(p => rebase(p, was, now).draft);
    } else this.restore();
    if (!this.dirty) this.clash = false;
    this.ready = true; this.offline = false; this.problem = ''; this.signals.listen([x.channel]); this.emit();
  }

  // ---- the draft: kept through a refresh of the page, but never with guests' details
  protected save(key: string, v: unknown) {
    if (key !== 'draft') return;
    try { v ? sessionStorage.setItem(DRAFT, JSON.stringify({ hotel: this.hotel, was: designOf(this.live), draft: designOf(v as Content) })) : sessionStorage.removeItem(DRAFT); } catch {}
  }
  private forgetDraft() { try { sessionStorage.removeItem(DRAFT); } catch {} }
  private restore() {
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); if (!d || d.hotel !== this.hotel || this.level < 2) return;
      const { rooms, rev } = this.live, r = rebase({ ...d.draft, rooms, rev }, { ...d.was, rooms, rev }, this.live); if (!validContent(r.draft)) return;
      this.draft = same(designOf(r.draft), designOf(this.live)) ? null : r.draft; this.clash = r.clash;
    } catch {}
  }

  publish() {
    if (this.busy) return;
    if (this.clash) { this.open({ kind: 'confirm', title: 'Somebody else changed this too', text: 'While you were editing, a colleague changed the same part. If you publish, yours replaces theirs.', yes: 'Publish mine', act: () => { this.clash = false; void this.send(); } }); return; }
    return this.send();
  }
  private async send() {
    const mine = clone(this.content), live = this.live, names: string[] = []; this.busy = true; this.emit();
    try {
      if (!same(designOf(mine), designOf(live))) {
        const v = await ask<number | null>('publish_design', { p_hotel: this.hotel, p_base: this.rev, p_design: designOf(mine) });
        if (v === null) { await this.refresh(); this.busy = false; this.say('A colleague just published. Check the preview, then publish again.'); return; }
      }
      for (const n of this.rooms) {
        const r = mine.rooms[n]; if (!r || same(r, live.rooms[n])) continue;
        if (!await ask<boolean>('save_room', { p_hotel: this.hotel, p_n: n, p_stay: r.stay, p_room: r })) names.push(live.rooms[n].label);
      }
      await this.refresh();
      if (!this.dirty) { this.draft = null; this.past = []; this.clash = false; this.save('draft', null); }
      this.say(names.length ? `${names.join(', ')}: that guest already left, so the change wasn’t saved.` : publishedText(this, live, mine));
    } catch (e) { void this.refresh(); this.say(words(e)); }
    this.busy = false; this.emit();
  }

  /** Runs one change on the server, then shows the result. */
  async run(fn: string, args: object, done = ''): Promise<boolean> {
    try { await ask(fn, { p_hotel: this.hotel, ...args }); await this.refresh(); if (done) this.say(done); return true; }
    catch (e) { void this.refresh(); this.say(words(e)); return false; }
  }
  tv(_n: number, _p: Partial<Tv>) {}
  prefs(_n: number, _p: Prefs) {}
  async pair(n: number, code: string) {
    try { if (!await ask<boolean>('pair_tv', { p_hotel: this.hotel, p_n: n, p_code: code })) return 'No TV is showing that code. Codes change every 15 minutes, so check it again.'; await this.refresh(); return ''; }
    catch (e) { return words(e); }
  }
  async unpair(n: number) { await this.run('unpair_tv', { p_n: n }, 'The TV is disconnected from the hotel'); }
  async checkout(n: number) { const l = this.live.rooms[n].label; await this.run('checkout', { p_n: n }, `${l} is ready for the next guest`); }
  async requestState(id: string, state: RequestState) { await this.run('set_request', { p_id: id, p_state: state }); }
  async note(rooms: number[], text: string) { await this.run('send_note', { p_rooms: rooms, p_text: text }, rooms.length === 1 ? `Sent to ${this.live.rooms[rooms[0]].label}` : 'Sent to every TV'); }
}
