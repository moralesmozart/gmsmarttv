// The TV itself: a 1920x1080 stage, scaled to fit wherever it is shown.
// Motion uses transform and opacity only, so it stays affordable on slow TV hardware.
import { Fragment, type ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { audio, type Cue } from '../audio/engine';
import { greetingKey, LANGS, say, tr, type Key } from '../data/i18n';
import { photoUrl } from '../data/media';
import { sceneOf } from '../data/scenes';
import { fmtDate, fmtTime, isNight, isoDay, isQuiet, minuteOf, noticesAt, parseDay } from '../data/time';
import { factsOf, pictureOf } from '../data/places';
import type { Content, Desk, Prefs, Tv } from '../data/types';
import { Icon } from '../ui/Icon';
import { QrCode } from '../ui/Qr';
import { accentVars } from './accent';
import { Backdrop } from './Backdrop';
import { box as device } from './box';
import { remote, type RemoteKey } from './remote';
import { lineOf, shotOf, Shots, statusOf, x24 } from './Place';
import './tv.css';

const LINE_Y = 648, TILE = 336, FIT = 5, ROW = 104, ROWS = 6, ROW_Y = 330;
const NETS = [{ t: 'Network cable', d: 'Connected. Best for hotels.' }, { t: 'Marevola TV', d: 'Private Wi-Fi for the hotel’s TVs.' }];
const COMFORT = ['sound', 'language', 'night', 'motion'] as const;
const fit = (s: string, steps: [number, number][]) => (steps.find(([n]) => s.length <= n) || steps[steps.length - 1])[1];
const HOME = { s: 'home', i: 0, k: 0, page: '' };
type View = { s: string; i: number; k: number; page: string };

export interface Show { i?: number; page?: string; k?: number }
export interface TvActions { tv(p: Partial<Tv>): void; prefs(p: Prefs): void; /** False when the request couldn't be sent. */ request(item: string, title: string): void | Promise<boolean>; cancel(id: string): void; read(id: string): void }
interface Props {
  content: Content; n: number; tv: Tv; desk?: Desk;
  mode?: 'live' | 'preview' | 'still';
  /** Minute of the day to pretend it is. Without it, the TV follows the clock. */
  at?: number;
  /** For a real TV, where LG's pointer remote moves the light. */
  pointer?: boolean;
  show?: Show; onEdit?: (id: string) => void; act?: TvActions;
}

export function useClock(at?: number) {
  const [t, set] = useState(() => new Date());
  useEffect(() => { const i = setInterval(() => set(new Date()), 5000); return () => clearInterval(i); }, []);
  if (at === undefined) return t;
  const d = new Date(t); d.setHours(Math.floor(at / 60) % 24, at % 60, 0, 0); return d;
}

/** Text that rises in again when it changes: a new version, another language, another hour. */
function Swap({ t, cls = '', onClick, children }: { t: string; cls?: string; onClick?: () => void; children?: ComponentChildren }) {
  return <div class={'rise ' + cls} onClick={onClick}>{t ? <div key={t} class="swap">{children ?? t}</div> : null}</div>;
}
/** The name is written letter by letter as the light passes under it. */
function Letters({ t }: { t: string }) {
  let x = 0;
  return <h2 aria-label={t}>{t.split(' ').map((w, i) => <Fragment key={i}>{i ? ' ' : ''}<span class="word" aria-hidden="true">{[...w].map((c, j) => <span key={j} style={`--x:${x++}`}>{c}</span>)}</span></Fragment>)}</h2>;
}
function Sparks() {
  const s = useMemo(() => Array.from({ length: 28 }, (_, i) => {
    const x = 120 + (i / 27) * 1680 + (Math.random() - .5) * 60;
    return `left:${x}px;--dx:${(Math.random() - .5) * 240}px;--dy:${-160 - Math.random() * 420}px;--s:${.5 + Math.random() * 1.1};animation-delay:${1.5 + i * .035 + Math.random() * .25}s;animation-duration:${2.4 + Math.random() * 1.8}s`;
  }), []);
  return <div class="sparks" aria-hidden="true">{s.map((x, i) => <i key={i} style={x} />)}</div>;
}

export function TV({ content, n, tv, desk, mode = 'live', at, pointer, show, onEdit, act }: Props) {
  const live = mode === 'live', preview = mode === 'preview';
  const box = useRef<HTMLDivElement>(null), plate = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [v, setV] = useState<View>(HOME);
  const [awake, setAwake] = useState(!live);
  const [toast, setToast] = useState<{ icon: string; title: string; sub: string; id: number } | null>(null);
  const [net, setNet] = useState({ k: 0, busy: false });
  const [fin, setFin] = useState(0);
  const [rest, setRest] = useState(false);
  const [heard, setHeard] = useState(audio.ready);
  const [pulse, setPulse] = useState(0);
  const now = useClock(at), minute = minuteOf(now);

  const r = content.rooms[n], prefs = tv.prefs || {}, L = prefs.lang || r.lang || 'en';
  const s = (k: Key, x?: Record<string, string>) => say(L, k, x);
  const quiet = isQuiet(content, minute), night = isNight(content, prefs, minute);
  const snd = content.sound, soundOn = snd.on && prefs.sound !== false && !quiet;
  const scene = sceneOf(r.scene || content.scene, minute);
  const moving = content.motion !== 'still' && prefs.motion !== false;
  const options = content.options.filter(o => !o.hidden && content.pages.some(p => p.id === o.page));

  useLayoutEffect(() => {
    const fitBox = () => { if (box.current) setScale(box.current.clientWidth / 1920); };
    fitBox();
    const ro = new ResizeObserver(fitBox); ro.observe(box.current!); return () => ro.disconnect();
  }, []);

  const on = preview || tv.on, setup = !preview && !tv.paired, finishing = live && tv.paired && tv.fresh;

  // What is on screen. A page the hotel deletes while it is open falls back to the welcome screen.
  let st: View = v;
  if (preview) st = show?.page ? { s: 'page', i: Math.max(0, options.findIndex(o => o.page === show.page)), k: show.k || 0, page: show.page } : { ...HOME, i: show?.i || 0 };
  const page = content.pages.find(p => p.id === st.page);
  if ((st.s === 'page' || st.s === 'app') && !page) st = { ...st, s: 'home' };
  const home = st.s === 'home', comfort = st.s === 'comfort', dock = home || comfort;
  const count = comfort ? COMFORT.length : options.length;
  const i = Math.max(0, Math.min(st.i, count - 1)), k = page ? Math.max(0, Math.min(st.k, page.items.length - 1)) : 0;
  const keep = useRef(page); if (page) keep.current = page;
  const pg = page || keep.current, item = pg?.items[Math.min(k, (pg.items.length || 1) - 1)];
  const place = st.s === 'page' && pg?.kind === 'places', koffX = Math.max(0, k - FIT + 1);
  const optI = comfort ? 0 : i;

  const mine = desk?.requests.filter(q => q.room === n) || [];
  const reqOf = (id: string) => mine.find(q => q.item === pg?.id + '/' + id);
  const req = pg && item && (pg.kind === 'requests' || (pg.kind === 'places' && item.book)) ? reqOf(item.id) : undefined;
  const unread = !setup && !finishing ? desk?.notes.filter(x => x.room === n && !x.read) || [] : [];
  const note = unread[unread.length - 1];

  // Where the light is.
  const off = Math.max(0, i - FIT + 1), koff = Math.max(0, k - ROWS + 1);
  const inSetup = setup || finishing;
  let sun = dock ? [110 + (i - off) * TILE + 160, LINE_Y] : [760, ROW_Y + (k - koff) * ROW + 46];
  const line = pg?.kind === 'places' && item ? lineOf(pg, item, minute, s('hotel')) : null;
  if (place) sun = [line?.sun ?? 270 + (k - koffX) * TILE, LINE_Y];
  if (rest) sun = [x24(minute), LINE_Y];
  if (inSetup) sun = finishing ? [300 + fin * 440, LINE_Y] : tv.step === 'start' ? [250, LINE_Y] : tv.step === 'net' ? [net.busy ? 1500 : 250 + net.k * 620, LINE_Y] : [960, LINE_Y];

  // Sound
  const cue = (c: Cue, step = 0, x = sun[0]) => { if (live && soundOn) audio.cue(c, snd, step, (x - 960) / 1400); };
  const later = useRef(cue); later.current = cue;
  const greet = () => { if (soundOn) { audio.cue('wake', snd); audio.tune(snd.tune, snd.pack, 1); } };
  const view = place && pictureOf(item?.pic)?.ambience || scene.ambience; // each place brings its own air
  useEffect(() => { if (live) audio.volume(snd.volume); }, [snd.volume, heard, live]);
  useEffect(() => {
    if (!live || !heard) return;
    const bed = snd.ambience === 'scene' ? view : snd.ambience;
    audio.ambience(on && tv.paired && !tv.fresh && soundOn && st.s !== 'app' && bed !== 'none' ? bed : null, snd.ambienceVolume);
  }, [live, heard, on, tv.paired, tv.fresh, soundOn, st.s === 'app', snd.ambience, snd.ambienceVolume, view, rest]);
  useEffect(() => () => { if (live) audio.ambience(null, 0); }, [live]);

  // Power: always wakes on the welcome screen.
  useEffect(() => {
    if (!live) return;
    setRest(false); setToast(null);
    if (!on) { setAwake(false); setV(HOME); return; }
    const t = setTimeout(() => { setAwake(true); if (!inSetup) greet(); }, 120); return () => clearTimeout(t);
  }, [on, live]);

  // Last setup step, played once on the TV after the admin pairs it.
  useEffect(() => {
    if (!finishing || !on) { setFin(0); return; }
    const ts = [1, 2, 3].map(x => window.setTimeout(() => { setFin(x); later.current('toggle', x === 3 ? 1 : 0); }, 500 + x * 900));
    ts.push(window.setTimeout(() => setAwake(false), 4600), window.setTimeout(() => { setV(HOME); act?.tv({ fresh: false }); setAwake(true); greet(); }, 5300));
    return () => ts.forEach(clearTimeout);
  }, [finishing, on]);
  useEffect(() => { if (!net.busy) return; const t = setTimeout(() => { setNet({ k: net.k, busy: false }); act?.tv({ step: 'code' }); later.current('open', 2); }, 1700); return () => clearTimeout(t); }, [net.busy]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3400); return () => clearTimeout(t); }, [toast?.id]);
  const tell = (icon: string, title: string, sub: string) => setToast({ icon, title, sub, id: Date.now() });

  // Rest: when nobody touches the remote, the text steps aside and leaves the view.
  const idle = useRef(0);
  const stir = () => { clearTimeout(idle.current); if (live && on && !inSetup && content.rest) idle.current = window.setTimeout(() => setRest(true), content.rest * 60000); };
  useEffect(() => { stir(); return () => clearTimeout(idle.current); }, [live, on, inSetup, content.rest, st.s === 'app']);
  const resting = rest && !note && st.s !== 'app' && !inSetup;

  // Reception answered a request, or wrote a message.
  const seen = useRef<Record<string, string> | null>(null);
  useEffect(() => {
    if (!live) return;
    const before = seen.current; seen.current = Object.fromEntries(mine.map(q => [q.id, q.state]));
    if (!before || !on) return;
    const q = mine.find(x => before[x.id] && before[x.id] !== x.state);
    const booked = !!q && content.pages.some(p => p.kind === 'places' && q.item.startsWith(p.id + '/'));
    if (q && !(booked && q.state === 'done')) { const it = content.pages.flatMap(p => p.items.map(t => ({ id: p.id + '/' + t.id, t }))).find(x => x.id === q.item); tell('check', it ? tr(it.t.title, L) : q.title, s(booked ? 'bAccepted' : q.state as Key)); cue('message'); }
  }, [mine.map(q => q.id + q.state).join()]);
  useEffect(() => { if (live && on && note) { const t = setTimeout(() => later.current('message'), 250); return () => clearTimeout(t); } }, [note?.id, on]);

  const bump = (x: number, y: number) => { plate.current?.animate?.([{ transform: 'none' }, { transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); cue('edge'); };
  const beat = () => setPulse(x => x + 1);
  const change = (which: typeof COMFORT[number]) => {
    beat();
    if (which === 'sound') {
      if (!snd.on || quiet) return bump(0, 8);
      const next = prefs.sound === false; act?.prefs({ sound: next }); if (next) audio.cue('toggle', snd, 1); return;
    }
    if (which === 'language') { const x = LANGS.findIndex(l => l[0] === L); act?.prefs({ lang: LANGS[(x + 1) % LANGS.length][0] }); }
    if (which === 'night') act?.prefs({ night: prefs.night === undefined ? 'on' : prefs.night === 'on' ? 'off' : undefined });
    if (which === 'motion') { if (content.motion === 'still') return bump(0, 8); act?.prefs({ motion: prefs.motion === false }); }
    cue('toggle', 1);
  };

  // The light walks from the hotel to the place, and you hear it.
  const steps = useRef<number[]>([]);
  useEffect(() => { steps.current.forEach(clearTimeout); steps.current = []; if (!live || !place || !line?.walk || !moving) return; const n = Math.min(7, 2 + Math.round(line.walk / 6)); steps.current = Array.from({ length: n }, (_, x) => window.setTimeout(() => later.current('step', x), 260 + x * (1150 / n))); return () => steps.current.forEach(clearTimeout); }, [live, place, item?.id, line?.walk]);
  // Pictures wait on the TV before anybody opens their page.
  const shots = content.pages.filter(p => p.kind === 'places' && options.some(o => o.page === p.id)).flatMap(p => p.items.map(shotOf)).filter(Boolean).join('\n');
  useEffect(() => { if (!live || !on || inSetup || !shots) return; const t = setTimeout(() => shots.split('\n').forEach(x => { new Image().src = x; }), 4000); return () => clearTimeout(t); }, [live, on, inSetup, shots]);
  const dir = useRef(0), covered = useRef(false);
  /** Asks reception, or takes it back. */
  const askFor = (title: string, sent?: () => void) => {
    if (!page || !item) return;
    if (req?.state === 'accepted') return bump(8, 0);
    beat();
    if (req?.state === 'sent') { act?.cancel(req.id); return cue('back'); }
    const ok = act?.request(page.id + '/' + item.id, title); cue('sent');
    if (ok) void ok.then(x => { if (x) sent?.(); else tell('bell', s('noLine'), s('noLineSub')); }); else sent?.();
  };

  const press = (key: RemoteKey) => {
    audio.unlock(); if (!heard) { audio.volume(snd.volume); setHeard(true); }
    if (key === 'power') { if (tv.on) cue('sleep'); return act?.tv({ on: !tv.on }); }
    if (!tv.on || finishing) return;
    stir();
    if (setup) {
      if (tv.step === 'start' && key === 'ok') { act?.tv({ step: 'net' }); cue('open'); }
      else if (tv.step === 'net' && !net.busy) {
        if (key === 'up' || key === 'left') { setNet({ k: 0, busy: false }); cue('move', 0, 250); }
        if (key === 'down' || key === 'right') { setNet({ k: 1, busy: false }); cue('move', 1, 870); }
        if (key === 'ok') { setNet({ ...net, busy: true }); cue('open'); }
        if (key === 'back') { act?.tv({ step: 'start' }); cue('back'); }
      } else if (tv.step === 'code' && key === 'back') { act?.tv({ step: 'net' }); cue('back'); }
      return;
    }
    if (key === 'mute') {
      if (!snd.on || quiet) return tell('mute', s('sound') + ': ' + s('off'), s(quiet ? 'quietHint' : 'hotelOff'));
      const next = prefs.sound === false; act?.prefs({ sound: next }); if (next) audio.cue('toggle', snd, 1);
      return tell(next ? 'sound' : 'mute', s(next ? 'unmuted' : 'muted'), s('soundHint'));
    }
    if (note) { if (key === 'ok' || key === 'back' || key === 'home') { act?.read(note.id); cue('back'); } return; }
    if (rest) { setRest(false); cue('move', optI); return; }
    if (key === 'source' || key === 'settings') { cue('lock'); return tell('lock', s('locked', { h: content.hotel }), s('lockedSub')); }
    if (key === 'home') { if (!home || i) cue('back'); return setV(HOME); }
    if (dock && (key === 'left' || key === 'right')) {
      const d = key === 'left' ? -1 : 1, x = i + d;
      if (x < 0 || x >= count) return bump(14 * d, 0);
      cue('move', x, 270 + (x - off) * TILE); return setV({ ...st, i: x });
    }
    if (home) {
      if (key === 'ok' && options[i]) { dir.current = 0; beat(); cue('open', i); setV({ s: 'page', i, k: 0, page: options[i].page }); }
      if (key === 'up') { cue('open', 1); setV({ ...st, s: 'comfort', i: 0, k: i }); }
      if (key === 'down') bump(0, 10);
      if (key === 'back') { cue('sleep'); setRest(true); }
    } else if (comfort) {
      if (key === 'ok') change(COMFORT[i]);
      if (key === 'down' || key === 'back') { cue('back'); setV({ ...HOME, i: st.k }); }
      if (key === 'up') bump(0, -10);
    } else if (place && page) {
      if (key === 'left' || key === 'right') { const d = key === 'left' ? -1 : 1, x = k + d; if (x < 0 || x >= page.items.length) return bump(14 * d, 0); dir.current = d; cue('move', x, 270 + (x - koffX) * TILE); return setV({ ...st, k: x }); }
      if (key === 'up' || key === 'down') bump(0, key === 'up' ? -10 : 10);
      if (key === 'back') { cue('back'); setV({ ...st, s: 'home' }); }
      if (key === 'ok') { if (item?.book) askFor('Book: ' + item.title.en, () => tell('bell', s('booked'), s('bookedSub'))); else bump(0, 8); }
    } else if (st.s === 'page' && page) {
      if (key === 'up') { if (k > 0) { cue('move', k - 1); setV({ ...st, k: k - 1 }); } else bump(0, -10); }
      if (key === 'down') { if (k < page.items.length - 1) { cue('move', k + 1); setV({ ...st, k: k + 1 }); } else bump(0, 10); }
      if (key === 'back' || key === 'left') { cue('back'); setV({ ...st, s: 'home' }); }
      if (key === 'ok' && item) {
        if (page.kind === 'apps') {
          const app = tr(item.title, 'en'), tvApp = device();
          if (tvApp && !tvApp.open(app)) { cue('lock'); return tell('info', s('noApp', { a: tr(item.title, L) }), s('noAppSub')); }
          beat(); cue('open', k); if (!tvApp) setV({ ...st, s: 'app' }); // outside the Android app, a picture of what would open
        }
        else if (page.kind === 'requests') askFor(item.title.en);
      }
    } else if (key === 'back') { cue('back'); setV({ ...st, s: 'page' }); }
  };
  const keys = useRef(press); keys.current = press;
  useLayoutEffect(() => { if (!live) return; const f = (room: number, key: RemoteKey) => { if (room === n) keys.current(key); }; remote.subs.add(f); return () => { remote.subs.delete(f); }; }, [n, live]);

  const ed = preview ? onEdit : undefined;
  const click = (id: string) => ed && (() => ed(id));
  /** Clicking a button on a live TV focuses it, and clicking it again opens it. */
  const tap = (isOn: boolean, to: Partial<View>, step: number) => live ? () => { audio.unlock(); if (isOn) keys.current('ok'); else { cue('move', step); setV({ ...st, ...to }); } } : undefined;
  const hover = (isOn: boolean, to: Partial<View>, step: number) => live && pointer && !isOn ? () => { cue('move', step); setV({ ...st, ...to }); } : undefined;

  const dark = live ? !awake || !on : !on;
  const until = r.until && parseDay(r.until);
  const notices = noticesAt(content.notices, minute), notice = notices.length ? notices[Math.floor(now.getTime() / 12000) % notices.length] : null;
  const greeting = r.guest && r.occasion ? s(r.occasion) : content.autoGreeting ? s(greetingKey(minute)) : tr(content.greeting, L);
  const greetId = r.guest && r.occasion ? 'occasion' + n : 'greeting';
  const name = r.guest || content.hotel, message = r.message || tr(content.message, L), logo = content.logo && photoUrl(content.logo);
  const val = item ? tr(item.value, L) : '', head = item ? tr(item.title, L) : '';
  const cls = ['stage', mode, dark ? 'shut' : 'open', inSetup ? 'in-setup' : 'at-' + (place ? 'place' : st.s), place && line?.walk ? 'walking' : '', dock ? 'on-dock' : '', setup && tv.step === 'code' ? 'waiting' : '', resting ? 'resting' : '', night && !inSetup ? 'nightly' : '', 'm-' + content.motion].join(' ');
  const values: Record<string, [string, string, string]> = {
    sound: [soundOn ? 'sound' : 'mute', soundOn ? s('on') : s('off'), !snd.on ? s('hotelOff') : quiet ? s('quietHint') : s('soundHint')],
    language: ['globe', LANGS.find(l => l[0] === L)![1], s('langHint')],
    night: ['moon', prefs.night ? s(prefs.night) : s('auto'), s('nightHint')],
    motion: ['waves', moving ? s('on') : s('off'), content.motion === 'still' ? s('hotelOff') : s('motionHint')],
  };
  const order = ['sent', 'accepted', 'done'];
  const shot = pg?.kind === 'places' ? shotOf(item) : ''; covered.current = place && !!shot && !resting;
  const about = pg?.kind === 'places' && item ? statusOf(factsOf(item), minute, s, val) : null;
  const sky = place ? `transform:translate3d(${(1 - k) * 16}px,0,0) scale(1.07)` : !dock ? `transform:translate3d(-60px,${-k * 7}px,0) scale(1.16)` : resting ? 'transform:scale(1.0)' : comfort ? `transform:translate3d(${(2 - i) * 13}px,26px,0) scale(1.09)` : `transform:translate3d(${(2 - i) * 13}px,0,0) scale(1.05)`;

  return <div class="tvbox" ref={box} lang={L}><div class={cls} style={`transform:scale(${scale});${accentVars(content.accent)}`}>
    <div class="view">
      <div class="sky" style={sky}><Backdrop scene={scene} living={mode !== 'still' && moving && on && !inSetup} held={() => covered.current} /></div>
      {mode !== 'still' ? <Shots src={shot} dir={dir.current} on={place && !resting} /> : null}
      <div class="veil" /><div class="veil2" />

      <div class="home" aria-hidden={!home}>
        <div class="rise brand" onClick={click('hotel')}>{logo ? <img src={logo} alt={content.hotel} /> : <div key={content.hotel} class="swap">{content.hotel}</div>}</div>
        <div class="rise clock"><b>{fmtTime(now)}</b><span>{fmtDate(now, L)}</span></div>
        <div class="rise hint"><Icon n="up" w={2.2} />{s('comfortHint')}</div>
        <div class="hello">
          <Swap t={greeting} cls="greet d1" onClick={click(greetId)} />
          <div class="rise name d2" style={`font-size:${fit(name, [[14, 156], [19, 132], [27, 104], [40, 76], [99, 56]])}px`} onClick={click('guest' + n)}><Letters key={name} t={name} /></div>
          <Swap t={message} cls="msg d3" onClick={click(r.message ? 'rmsg' + n : 'message')}><p>{message}</p></Swap>
        </div>
        <div class="rise d4 facts">
          <span>{r.label}</span>{r.guest && until ? <span onClick={click('until' + n)}>{r.until === isoDay(now) ? s('today') : s('until', { d: fmtDate(until, L) })}</span> : null}
          {notice ? <span class="notice swap" key={notice.id + L} onClick={click('nt-' + notice.id)}>{tr(notice.text, L)}</span> : null}
        </div>
        <div class="rise d5 dock"><div class="slide" style={`transform:translate3d(${-(comfort ? 0 : off) * TILE}px,0,0)`}>
          {options.length ? <div class="glide" style={`transform:translate3d(${optI * TILE}px,0,0)`}><div class="plate" ref={home ? plate : null} /></div> : null}
          {options.map((o, x) => <div key={o.id} class={'opt' + (x === optI ? ' on' : '') + (!comfort && x < off ? ' gone' : '')} style={`left:${x * TILE}px`} onClick={click('opt-' + o.id) || tap(x === i, { i: x }, x)} onMouseMove={hover(x === i, { i: x }, x)}>
            <Icon n={o.icon} draw={x === optI && mode !== 'still'} /><b>{tr(o.label, L)}</b><span>{tr(o.hint, L)}</span></div>)}
        </div></div>
        {live && r.occasion && r.guest && awake && content.motion === 'full' && !setup ? <Sparks /> : null}
      </div>

      {mode !== 'still' ? <div class="comfort" aria-hidden={!comfort}>
        <h2>{s('comfort')}</h2><p>{s('comfortSub')}</p>
        <div class="dock">
          <div class="glide" style={`transform:translate3d(${(comfort ? i : 0) * TILE}px,0,0)`}><div class="plate" ref={comfort ? plate : null} /></div>
          {COMFORT.map((c, x) => { const [ic, value, hint] = values[c]; return <div key={c} class={'opt set' + (comfort && x === i ? ' on' : '')} style={`left:${x * TILE}px`} onClick={tap(comfort && x === i, { i: x }, x)} onMouseMove={hover(x === i, { i: x }, x)}>
            <Icon n={ic} /><em>{s(c)}</em><b key={value} class="swap">{value}</b><span>{hint}</span></div>; })}
        </div></div> : null}

      <div class="page" aria-hidden={st.s !== 'page' || place}>{pg && pg.kind !== 'places' ? <>
        <div class="ptitle" onClick={click('ptitle')}><h2>{tr(pg.title, L)}</h2><p>{tr(pg.intro, L)}</p></div>
        <div class="rows"><div class="slide" style={`transform:translate3d(0,${-koff * ROW}px,0)`}>
          {pg.items.length ? <div class="glide" style={`transform:translate3d(0,${k * ROW}px,0)`}><div class="plate" ref={st.s === 'page' ? plate : null} /></div> : null}
          {pg.items.map((t, x) => { const q = pg.kind === 'requests' ? reqOf(t.id) : undefined; return <div key={t.id} class={'row' + (x === k ? ' on' : '')} style={`top:${x * ROW}px`} onClick={click('item-' + t.id) || tap(x === k, { k: x }, x)} onMouseMove={hover(x === k, { k: x }, x)}>{tr(t.title, L)}{q ? <i class={'mark ' + q.state} /> : null}</div>; })}
        </div></div>
        {item ? <div class={'detail' + (item.qr ? ' withqr' : '')} key={pg.id + item.id + L}>{head === val ? null : <h3>{head}</h3>}
          <strong style={`font-size:${fit(val, [[10, 168], [15, 128], [24, 92], [99, 64]])}px`}>{val}</strong><p>{tr(item.text, L)}</p>
          {item.qr ? <div class="qr"><QrCode qr={item.qr} /><span>{s(item.qr.kind === 'wifi' ? 'scanWifi' : 'scanLink')}</span></div> : null}
          {pg.kind === 'apps' ? <em class="do"><kbd>OK</kbd> {s('open')}</em> : null}
          {pg.kind === 'requests' ? <>
            <div class={'track ' + (req ? 'go' : '')} style={`--p:${req ? order.indexOf(req.state) / 2 : 0}`}><div class="rail"><i /></div>{order.map((o, x) => <span key={o} class={req && order.indexOf(req.state) >= x ? 'yes' : ''}>{s(o as Key)}</span>)}</div>
            {req?.state === 'accepted' ? null : <em class="do" key={req?.state || 'none'}><kbd>OK</kbd> {s(!req ? 'ask' : req.state === 'sent' ? 'cancel' : 'again')}</em>}</> : null}
        </div> : <div class="detail"><p>{s('empty')}</p></div>}</> : null}
      </div>

      <div class="place" aria-hidden={!place}>{pg?.kind === 'places' ? <>
        <div class="pcrumb" onClick={click('ptitle')}><b>{tr(pg.title, L)}</b><span>{tr(pg.intro, L)}</span></div>
        <div class="clock"><b>{fmtTime(now)}</b><span>{fmtDate(now, L)}</span></div><div class="hint"><Icon n="back" w={2} />{s('back')}</div>
        {item && about && line ? <>
          <div class="about" key={item.id + L} onClick={click('item-' + item.id)}>
            {about.text ? <div class={'state' + (about.open === undefined ? '' : about.open ? ' is-open' : ' is-shut')}>{about.text}</div> : null}
            <h2 style={`font-size:${fit(head, [[14, 148], [19, 124], [28, 96]])}px`}>{head}</h2><p>{tr(item.text, L)}</p></div>
          {item.qr ? <div class="pqr" key={'q' + item.id}><QrCode qr={item.qr} /><span>{s(item.qr.kind === 'wifi' ? 'scanWifi' : 'scanLink')}</span></div> : null}
          <div class="day">{[0, 1, 2, 3].map(x => { const b = line.bars[x] || [sun[0], sun[0]]; return <i key={x} style={`transform:translate3d(${b[0]}px,0,0) scaleX(${(b[1] - b[0]) / 1700});opacity:${line.bars[x] ? 1 : 0}`} />; })}
            {line.marks.map((x, y) => <u key={y} style={`transform:translate3d(${x}px,0,0)`} />)}
            {line.labels.map(([x, t], y) => <em key={item.id + y} style={`left:${x}px`} class={x < 160 ? 'first' : x > 1760 ? 'last' : ''}>{t}</em>)}</div>
        </> : <div class="about"><p>{s('empty')}</p></div>}
        <div class="dock"><div class="slide" style={`transform:translate3d(${-koffX * TILE}px,0,0)`}>
          {pg.items.length ? <div class="glide" style={`transform:translate3d(${k * TILE}px,0,0)`}><div class="plate" ref={place ? plate : null} /></div> : null}
          {pg.items.map((t, x) => { const q = t.book ? reqOf(t.id) : undefined, me = x === k; return <div key={t.id} class={'opt' + (me ? ' on' : '') + (x < koffX ? ' gone' : '')} style={`left:${x * TILE}px`} onClick={click('item-' + t.id) || tap(me, { k: x }, x)} onMouseMove={hover(me, { k: x }, x)}>
            <b>{tr(t.title, L)}</b>{q ? <span class="swap" key={q.state}><i class={'mark ' + q.state} />{s(q.state === 'sent' ? 'bSent' : 'bAccepted')}</span> : me && t.book ? <span class="swap" key="ask"><kbd>OK</kbd>{s('book')}</span> : <span key="v">{tr(t.value, L)}</span>}</div>; })}
        </div></div></> : null}
      </div>

      <div class="app" aria-hidden={st.s !== 'app'}><h2>{head}</h2><p>{s('app1', { a: head })}</p><p>{s('app2', { h: content.hotel })}</p></div>

      {inSetup ? <div class="setup">
        {finishing ? <div class="sbody" key="fin"><p class="shead">{r.label} is almost ready</p><div class="ticks">
          {['Paired with ' + content.hotel, 'Welcome screen downloaded', 'Set as this TV’s home screen'].map((t, x) => <div key={x} class={fin > x ? 'tick done' : 'tick'}><i><Icon n="check" w={2.4} /></i>{t}</div>)}</div></div>
        : tv.step === 'start' ? <div class="sbody" key="a"><h2>Set up this TV</h2><p>You do this once, and it takes about a minute. After that, the TV always starts on your hotel’s welcome screen.</p><div class="choices"><div class="choice on">Start</div></div></div>
        : tv.step === 'net' ? <div class="sbody" key="b"><h2>{net.busy ? 'Connecting' : 'Choose a network'}</h2><p>{net.busy ? `Checking the connection to ${NETS[net.k].t}.` : 'Use the arrows, then press OK.'}</p><div class="choices">{NETS.map((w, x) => <div key={x} class={'choice wide' + (x === net.k ? ' on' : '')}>{w.t}<small>{w.d}</small></div>)}</div></div>
        : <div class="sbody" key="c"><h2>Pair with your hotel</h2><p>In the admin area, open Hotel, press “Set up” next to this room and type this code.</p><div class="code">{tv.code.split('').map((c, x) => <b key={x} style={`animation-delay:${x * 80}ms`}>{c}</b>)}</div></div>}
      </div> : null}

      {resting ? <div class="restclock"><b>{fmtTime(now)}</b><span>{fmtDate(now, L)}</span>{notice ? <p>{tr(notice.text, L)}</p> : null}</div> : null}
    </div>
    <div class="shutter top" /><div class="shutter bot" />
    <div class="line" style={inSetup || dock || place ? '' : 'transform:translate3d(-200px,-108px,0) rotate(-90deg)'}><i /></div>
    <div class="sun" style={`transform:translate3d(${sun[0]}px,${sun[1]}px,0)`}><i />{pulse ? <b key={pulse} /> : null}</div>
    {live && note ? <div class="note" key={note.id} role="alert"><div class="notein"><span>{s('from')}</span><p style={`font-size:${fit(note.text, [[50, 76], [100, 60], [999, 48]])}px`}>{note.text}</p><em class="do"><kbd>OK</kbd> {s('read')}</em></div></div> : null}
    <div class={'locked' + (toast ? ' in' : '')} role="status"><Icon n={toast?.icon || 'lock'} /><div><b>{toast?.title}</b><span>{toast?.sub}</span></div></div>
    <div class="nightfilter" /><div class="standby" />
  </div></div>;
}
