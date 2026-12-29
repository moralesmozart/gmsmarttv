// The hotel's admin area: edits a draft, previews it live, publishes it to the TVs.
import { useEffect, useRef, useState } from 'preact/hooks';
import { audio } from '../audio/engine';
import { ROOMS } from '../data/sample';
import { store, useStore } from '../data/store';
import type { Lang, Tv } from '../data/types';
import { DayBar } from '../room/Room';
import { TV, type Show } from '../tv/TV';
import { Atmosphere } from './Atmosphere';
import { Desk } from './Desk';
import { Pages } from './Pages';
import { Rooms } from './Rooms';
import { focusOn, IconBtn } from './ui';
import { Welcome } from './Welcome';

const TABS = [['welcome', 'Welcome'], ['mood', 'Look & sound'], ['pages', 'Pages'], ['rooms', 'Rooms'], ['desk', 'Front desk']] as const;
type Tab = typeof TABS[number][0];
export const statusOf = (tv: Tv): [string, string] => !tv.paired ? ['new', 'Not set up'] : tv.fresh ? ['new', 'Finishing setup'] : tv.on ? ['on', 'On'] : ['off', 'Off'];
const memory = { tab: 'welcome' as Tab, sel: 1, pid: '', lang: 'en' as Lang, show: { i: 0 } as Show, at: undefined as number | undefined }; // kept while you visit a room

export function Admin() {
  const s = useStore(), [ui, set] = useState(memory), c = s.content;
  const up = (p: Partial<typeof memory>) => set(u => Object.assign(memory, { ...u, ...p }) && { ...memory });
  const { tab, sel, lang, show, at } = ui, pid = c.pages.some(p => p.id === ui.pid) ? ui.pid : c.pages[0]?.id || '';
  const waiting = s.desk.requests.filter(r => r.state === 'sent').length;
  const nav = useRef<HTMLElement>(null);
  const setTab = (t: Tab) => { up({ tab: t, show: t === 'pages' && pid ? { page: pid, k: 0 } : { i: 0 } }); if (scrollY > 0 && innerWidth <= 980) nav.current?.scrollIntoView({ block: 'start' }); };
  // A soft bell at the front desk when a guest asks for something.
  const had = useRef(waiting);
  useEffect(() => { if (waiting > had.current) audio.cue('message', { ...c.sound, on: true }); had.current = waiting; }, [waiting]);
  // Clicking something in the preview jumps to the field that controls it.
  const onEdit = (id: string) => {
    if (/^(guest|until|rmsg|occasion)/.test(id)) up({ tab: 'rooms' });
    else if (id === 'ptitle' || id.startsWith('item-')) up({ tab: 'pages', pid: show.page });
    else up({ tab: 'welcome' });
    focusOn(id);
  };
  // The preview speaks the language being written.
  const pv = { ...s.tvs[sel], prefs: { lang: tab === 'welcome' || tab === 'pages' ? lang : c.rooms[sel].lang } };
  const props = { c, lang, setLang: (l: Lang) => up({ lang: l }), setShow: (x: Show) => up({ show: x }) };
  return <main class="admin">
    <div class="see"><div class="seein">
      <div class="shead2"><h1>{show.page ? 'Page preview' : 'Welcome screen'}</h1><div class="chips sm" role="group" aria-label="Preview room">{ROOMS.map(n => <button type="button" key={n} class={n === sel ? 'on' : ''} aria-pressed={n === sel} onClick={() => up({ sel: n })}>{c.rooms[n].label || 'Room ' + n}</button>)}</div></div>
      <div class="frame"><TV mode="preview" content={c} n={sel} tv={pv} at={at} show={show} onEdit={onEdit} /></div>
      <DayBar id="pvtime" at={at} onAt={m => up({ at: m })} />
      <p class="tip">Click anything on the preview to edit it. Slide the time to see the TV change through the day.</p>
      <h2 class="wallh">On the TVs now</h2>
      <div class="wall">{ROOMS.map(n => { const tv = s.tvs[n], [k, t] = statusOf(tv); return <div class="mini" key={n}>
        <a href={'#room-' + n} class="frame" aria-label={'Open ' + s.live.rooms[n].label}><TV mode="still" content={s.live} n={n} tv={tv} /></a>
        <div><b>{s.live.rooms[n].label}</b><span class={'st ' + k}>{t}</span></div>
        {tv.paired ? null : <button type="button" class="btn main" onClick={() => store.open({ kind: 'pair', n })}>Set up</button>}</div>; })}</div>
    </div></div>
    <div class="edit"><nav class="tabs" aria-label="Admin sections" ref={nav}>{TABS.map(([k, t]) => <button type="button" key={k} class={k === tab ? 'on' : ''} aria-current={k === tab ? 'page' : undefined} onClick={e => { setTab(k); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' }); }}>{t}{k === 'desk' && waiting ? <b class="count" key={waiting}>{waiting}</b> : null}</button>)}</nav>
      <div class="pane" key={tab}>
        {tab === 'welcome' ? <Welcome {...props} /> : tab === 'mood' ? <Atmosphere c={c} /> : tab === 'pages' ? <Pages {...props} pid={pid} setPid={p => up({ pid: p })} />
          : tab === 'rooms' ? <Rooms c={c} sel={sel} setSel={n => up({ sel: n, show: { i: 0 } })} /> : <Desk />}</div>
    </div>
    {s.dirty || s.past.length ? <div class="pub"><span>{s.dirty ? 'Changes not on the TVs yet' : 'Nothing to publish'}</span><IconBtn n="undo" label="Undo" disabled={!s.past.length} onClick={() => store.undo()} />
      <button type="button" class="btn" disabled={!s.dirty} onClick={() => store.open({ kind: 'confirm', title: 'Discard your changes?', text: 'The preview goes back to what the TVs are showing now.', yes: 'Discard changes', act: () => store.discard() })}>Discard</button>
      <button type="button" class="btn main" disabled={!s.dirty} onClick={() => store.publish()}>Publish</button></div> : null}
  </main>;
}
