// The hotel's admin area: edits a draft, previews it live, publishes it to the TVs.
import { useEffect, useRef, useState } from 'preact/hooks';
import { audio } from '../audio/engine';
import { staff, store, useStore } from '../data/store';
import type { Lang, Tv } from '../data/types';
import { DayBar } from '../room/Room';
import { TV, type Show } from '../tv/TV';
import { Atmosphere } from './Atmosphere';
import { Desk } from './Desk';
import { Pages } from './Pages';
import { People } from './People';
import { Rooms } from './Rooms';
import { focusOn, IconBtn, RoomPick } from './ui';
import { Welcome } from './Welcome';

const TABS = [['welcome', 'Welcome'], ['mood', 'Look & sound'], ['pages', 'Pages'], ['rooms', 'Rooms'], ['desk', 'Front desk'], ['people', 'People']] as const;
type Tab = typeof TABS[number][0];
export const statusOf = (tv: Tv): [string, string] => !tv.paired ? ['new', 'Not set up'] : tv.away ? ['off', 'Not connected'] : tv.fresh ? ['new', 'Finishing setup'] : tv.on ? ['on', 'On'] : ['off', 'Off'];
const memory = { tab: 'welcome' as Tab, sel: 1, pid: '', lang: 'en' as Lang, show: { i: 0 } as Show, at: undefined as number | undefined }; // kept while you visit a room

export function Admin() {
  const s = useStore(), [ui, set] = useState(memory), c = s.content;
  const up = (p: Partial<typeof memory>) => set(u => Object.assign(memory, { ...u, ...p }) && { ...memory });
  const ROOMS = s.rooms, tabs = TABS.filter(([k]) => k === 'people' ? s.connected && s.level > 1 : s.level > 1 || k === 'rooms' || k === 'desk');
  const { lang, show, at } = ui, tab = tabs.some(([k]) => k === ui.tab) ? ui.tab : 'desk', sel = ROOMS.includes(ui.sel) && c.rooms[ui.sel] ? ui.sel : ROOMS[0], pid = c.pages.some(p => p.id === ui.pid) ? ui.pid : c.pages[0]?.id || '';
  const waiting = s.desk.requests.filter(r => r.state === 'sent').length;
  const setTab = (t: Tab) => { up({ tab: t, show: t === 'pages' && pid ? { page: pid, k: 0 } : { i: 0 } }); if (innerWidth <= 980) scrollTo(0, 0); };
  // A soft bell at the front desk when a guest asks for something.
  const had = useRef(waiting);
  useEffect(() => { if (waiting > had.current) audio.cue('message', { ...c.sound, on: true }); had.current = waiting; }, [waiting]);
  // Clicking something in the preview jumps to the field that controls it.
  const onEdit = (id: string) => {
    if (s.level < 2 && !/^(guest|until|rmsg|occasion)/.test(id)) return;
    if (/^(guest|until|rmsg|occasion)/.test(id)) up({ tab: 'rooms' });
    else if (id === 'ptitle' || id.startsWith('item-')) up({ tab: 'pages', pid: show.page });
    else up({ tab: 'welcome' });
    focusOn(id);
  };
  // The preview speaks the language being written.
  const pv = { ...s.tvs[sel], prefs: { lang: tab === 'welcome' || tab === 'pages' ? lang : c.rooms[sel].lang } };
  const props = { c, lang, setLang: (l: Lang) => up({ lang: l }), setShow: (x: Show) => up({ show: x }) };
  return <main class={'admin on-' + tab}>
    <div class="see"><div class="seein"><div class="pvbox">
      <div class="shead2"><h1>{show.page ? 'Page preview' : 'Welcome screen'}</h1><RoomPick cls="sm" label="Preview room" value={sel} rooms={ROOMS} name={n => c.rooms[n]?.label || 'Room ' + n} onPick={n => up({ sel: n })} /></div>
      <div class="frame"><TV mode="preview" content={c} n={sel} tv={pv} at={at} show={show} onEdit={onEdit} /></div>
      <DayBar id="pvtime" at={at} onAt={m => up({ at: m })} />
      <p class="tip">Click anything on the preview to edit it. Slide the time to see the TV change through the day.</p>
      </div><div class="wallbox"><h2 class="wallh">On the TVs now</h2>
      <div class="wall">{(ROOMS.length > 9 ? [...ROOMS].sort((a, b) => Number(s.tvs[b].paired) - Number(s.tvs[a].paired)).slice(0, 9) : ROOMS).map(n => { const tv = s.tvs[n], [k, t] = statusOf(tv); return <div class="mini" key={n}>
        {s.connected ? <button type="button" class="frame" aria-label={'Edit ' + s.live.rooms[n].label} onClick={() => { up({ sel: n, tab: 'rooms', show: { i: 0 } }); scrollTo(0, 0); }}><TV mode="still" content={s.live} n={n} tv={tv.away ? { ...tv, on: false } : tv} /></button>
          : <a href={'#room-' + n} class="frame" aria-label={'Open ' + s.live.rooms[n].label}><TV mode="still" content={s.live} n={n} tv={tv} /></a>}
        <div><b>{s.live.rooms[n].label}</b><span class={'st ' + k}>{t}</span></div>
        {tv.paired || s.level < 2 ? null : <button type="button" class="btn main" onClick={() => store.open({ kind: 'pair', n })}>Set up</button>}</div>; })}</div>{ROOMS.length > 9 ? <p class="tip more">Showing 9 of {ROOMS.length} rooms, with connected TVs first.</p> : null}</div>
    </div></div>
    <div class="edit"><nav class={'tabs' + (tabs.length > 5 ? ' six' : '')} aria-label="Admin sections">{tabs.map(([k, t]) => <button type="button" key={k} class={k === tab ? 'on' : ''} aria-current={k === tab ? 'page' : undefined} onClick={e => { setTab(k); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' }); }}>{t}{k === 'desk' && waiting ? <b class="count" key={waiting}>{waiting}</b> : null}</button>)}</nav>
      <div class="pane" key={tab}>
        {tab === 'welcome' ? <Welcome {...props} /> : tab === 'mood' ? <Atmosphere c={c} /> : tab === 'pages' ? <Pages {...props} pid={pid} setPid={p => up({ pid: p })} />
          : tab === 'rooms' ? <Rooms c={c} sel={sel} setSel={n => up({ sel: n, show: { i: 0 } })} />  : tab === 'people' ? <People /> : <Desk />}</div>
    </div>
    {s.dirty || s.past.length ? <div class="pub"><span>{s.dirty ? 'Changes not on the TVs yet' : 'Nothing to publish'}</span><IconBtn n="undo" label="Undo" disabled={!s.past.length} onClick={() => store.undo()} />
      <button type="button" class="btn" disabled={!s.dirty} onClick={() => store.open({ kind: 'confirm', title: 'Discard your changes?', text: 'The preview goes back to what the TVs are showing now.', yes: 'Discard changes', act: () => store.discard() })}>Discard</button>
      <button type="button" class="btn main" disabled={!s.dirty || !!staff?.busy} onClick={() => void store.publish()}>{staff?.busy ? 'Publishing' : 'Publish'}</button></div> : null}
  </main>;
}
