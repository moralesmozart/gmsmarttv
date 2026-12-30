// The hotel's admin area: edits a draft, previews it live, publishes it to the TVs.
import { useEffect, useRef, useState } from 'preact/hooks';
import { audio } from '../audio/engine';
import { guestsOnly } from '../data/base';
import { addReady, READY } from '../data/ready';
import { staff, store, useStore } from '../data/store';
import type { Lang, Tv } from '../data/types';
import { DayBar } from '../room/Room';
import { TV, type Show } from '../tv/TV';
import { Icon } from '../ui/Icon';
import { Atmosphere } from './Atmosphere';
import { Desk } from './Desk';
import { Guide, type Step } from './Guide';
import { Hotel } from './Hotel';
import { Pages } from './Pages';
import { focusOn, IconBtn, RoomPick } from './ui';
import { Welcome } from './Welcome';

const TABS = [['desk', 'Front desk', 'bell'], ['welcome', 'Welcome', 'message'], ['pages', 'Pages', 'photo'], ['mood', 'Look & sound', 'waves'], ['hotel', 'Hotel', 'gear']] as const;
type Tab = typeof TABS[number][0];
const LATER = () => 'hotel-tv/server/setup-later-' + staff?.hotel, putOff = () => { try { return !!localStorage.getItem(LATER()); } catch { return false; } };
export const statusOf = (tv: Tv): [string, string] => !tv.paired ? ['new', 'Not set up'] : tv.away ? ['off', 'Not connected'] : tv.fresh ? ['new', 'Finishing setup'] : tv.on ? ['on', 'On'] : ['off', 'Off'];
const memory = { tab: 'desk' as Tab, open: '', sel: 1, pid: '', lang: 'en' as Lang, show: { i: 0 } as Show, at: undefined as number | undefined }; // kept while you visit a room

export function Admin() {
  const s = useStore(), [ui, set] = useState(memory), c = s.content;
  const up = (p: Partial<typeof memory>) => set(u => Object.assign(memory, { ...u, ...p }) && { ...memory });
  const ROOMS = s.rooms, tabs = TABS.filter(([k]) => s.level > 1 || k === 'desk');
  // A new hotel starts with the guided setup. Closing it is fine: the front desk offers it again.
  const [guide, setGuide] = useState<{ step?: Step } | null>(() => s.level > 1 && s.connected && s.live.fresh && !putOff() || /^#admin-setup/.test(location.hash) ? {} : null);
  const { lang, show, at } = ui, tab = tabs.some(([k]) => k === ui.tab) ? ui.tab : 'desk', sel = ROOMS.includes(ui.sel) && c.rooms[ui.sel] ? ui.sel : ROOMS[0], pid = c.pages.some(p => p.id === ui.pid) ? ui.pid : c.pages[0]?.id || '';
  const waiting = s.desk.requests.filter(r => r.state === 'sent').length;
  const setTab = (t: Tab) => { up({ tab: t, open: '', show: t === 'pages' && pid ? { page: pid, k: 0 } : { i: 0 } }); if (innerWidth <= 980) scrollTo(0, 0); };
  // A soft bell at the front desk when a guest asks for something.
  const had = useRef(waiting);
  useEffect(() => { if (waiting > had.current) audio.cue('message', { ...c.sound, on: true }); had.current = waiting; }, [waiting]);
  // Clicking something in the preview jumps to the field that controls it.
  const onEdit = (id: string) => {
    if (/^(guest|until|rmsg|occasion)/.test(id)) up({ tab: 'desk', open: 'room' + sel });
    else if (s.level < 2) return;
    else if (id === 'ptitle' || id.startsWith('item-')) { const p = c.pages.find(x => x.id === show.page); up({ tab: 'pages', pid: show.page, open: id === 'ptitle' ? '' : id, ...(p && id !== 'ptitle' ? { show: { page: p.id, k: Math.max(0, p.items.findIndex(t => 'item-' + t.id === id)) } } : {}) }); }
    else if (id === 'hotel') up({ tab: 'hotel' });
    else up({ tab: 'welcome', open: id.startsWith('opt-') ? id : '' });
    focusOn(id);
  };
  // The preview speaks the language being written.
  const pv = { ...s.tvs[sel], prefs: { lang: tab === 'welcome' || tab === 'pages' ? lang : c.rooms[sel].lang } };
  const toPage = (id: string, open = '') => { up({ tab: 'pages', pid: id, show: { page: id, k: 0 }, open }); if (innerWidth <= 980) scrollTo(0, 0); };
  const addPage = () => store.open({ kind: 'pick', title: 'What would you like to add?', text: 'You get a page and the button that opens it, ready to fill in.', options: READY.map(r => ({ icon: r.icon, name: r.name, note: r.note, act: () => { let id = ''; store.edit('addp', d => { id = addReady(d, r.key); }); up({ lang: 'en' }); toPage(id); focusOn('ptitle'); } })) });
  const openGuide = (step?: Step | 'look-pages') => { if (step === 'look-pages') return toPage(store.content.pages.find(p => p.kind === 'places')?.id || pid); setGuide({ step }); };
  const setOpen = (id: string) => up({ open: id });
  const props = { c, lang, setLang: (l: Lang) => up({ lang: l }), setShow: (x: Show) => up({ show: x }), open: ui.open, setOpen, addPage, toPage };
  const who = s.dirty ? guestsOnly(s.live, c) : null;
  if (guide && sel) return <Guide key={guide.step || 'all'} start={guide.step} sel={sel} onClose={desk => { setGuide(null); try { if (s.connected && s.live.fresh) localStorage.setItem(LATER(), '1'); } catch {} up({ tab: desk ? 'desk' : tab, show: { i: 0 }, open: '' }); if (/^#admin-setup/.test(location.hash)) location.hash = 'admin'; scrollTo(0, 0); }} />;
  return <main class={'admin on-' + tab}>
    <div class="see"><div class="seein"><div class="pvbox">
      <div class="shead2"><h1>{show.page ? 'Page preview' : 'Welcome screen'}</h1><RoomPick cls="sm" label="Preview room" value={sel} rooms={ROOMS} name={n => c.rooms[n]?.label || 'Room ' + n} onPick={n => up({ sel: n })} /></div>
      <div class="frame"><TV mode="preview" content={c} n={sel} tv={pv} at={at} show={show} onEdit={onEdit} /></div>
      <DayBar id="pvtime" at={at} onAt={m => up({ at: m })} />
      <p class="tip">Click anything on the preview to edit it. Slide the time to see the TV change through the day.</p>
      </div><div class="wallbox"><h2 class="wallh">On the TVs now</h2>
      <div class="wall">{(ROOMS.length > 9 ? [...ROOMS].sort((a, b) => Number(s.tvs[b].paired) - Number(s.tvs[a].paired)).slice(0, 9) : ROOMS).map(n => { const tv = s.tvs[n], [k, t] = statusOf(tv); return <div class="mini" key={n}>
        {s.connected ? <button type="button" class="frame" aria-label={'Edit ' + s.live.rooms[n].label} onClick={() => { up({ sel: n, tab: 'desk', open: 'room' + n, show: { i: 0 } }); scrollTo(0, 0); }}><TV mode="still" content={s.live} n={n} tv={tv.away ? { ...tv, on: false } : tv} /></button>
          : <a href={'#room-' + n} class="frame" aria-label={'Open ' + s.live.rooms[n].label}><TV mode="still" content={s.live} n={n} tv={tv} /></a>}
        <div><b>{s.live.rooms[n].label}</b><span class={'st ' + k}>{t}</span></div>
        {tv.paired || s.level < 2 ? null : <button type="button" class="btn main" onClick={() => store.open({ kind: 'pair', n })}>Set up</button>}</div>; })}</div>{ROOMS.length > 9 ? <p class="tip more">Showing 9 of {ROOMS.length} rooms, with connected TVs first.</p> : null}</div>
    </div></div>
    <div class="edit">{tabs.length > 1 ? <nav class="tabs" aria-label="Admin sections">{tabs.map(([k, t, icon]) => <button type="button" key={k} class={k === tab ? 'on' : ''} aria-current={k === tab ? 'page' : undefined} onClick={() => setTab(k)}><Icon n={icon} w={1.8} /><span>{k === 'mood' ? <>Look<em> & sound</em></> : t}</span>{k === 'desk' && waiting ? <b class="count" key={waiting}>{waiting}</b> : null}</button>)}</nav> : null}
      <div class="pane" key={tab}>
        {tab === 'welcome' ? <Welcome {...props} /> : tab === 'mood' ? <Atmosphere c={c} /> : tab === 'pages' ? <Pages {...props} pid={pid} setPid={p => up({ pid: p })} />
          : tab === 'hotel' ? <Hotel c={c} open={ui.open} setOpen={setOpen} setSel={n => up({ sel: n, show: { i: 0 } })} guide={openGuide} /> : <Desk c={c} sel={sel} at={at} open={ui.open} setOpen={setOpen} setSel={n => up({ sel: n, show: { i: 0 } })} guide={openGuide} />}</div>
    </div>
    {s.dirty || s.past.length ? <div class="pub"><span>{who ? `${who.length === 1 ? c.rooms[who[0]].label : who.length + ' rooms'}: not on the TV yet` : s.dirty ? 'Changes not on the TVs yet' : 'Nothing to publish'}</span><IconBtn n="undo" label="Undo" disabled={!s.past.length} onClick={() => store.undo()} />
      <button type="button" class="btn drop" aria-label="Discard" disabled={!s.dirty} onClick={() => store.open({ kind: 'confirm', title: 'Discard your changes?', text: 'The preview goes back to what the TVs are showing now.', yes: 'Discard changes', act: () => store.discard() })}><Icon n="trash" w={1.8} /><span>Discard</span></button>
      <button type="button" class="btn main" disabled={!s.dirty || !!staff?.busy} onClick={() => void store.publish()}>{staff?.busy ? 'Saving' : who ? 'Show on the TV' : 'Publish'}</button></div> : null}
  </main>;
}
