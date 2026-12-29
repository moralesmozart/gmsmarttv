import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { audio } from '../audio/engine';
import { sceneOf } from '../data/scenes';
import { go, store, useStore } from '../data/store';
import { minuteOf, toHM } from '../data/time';
import { keyOf, remote, type RemoteKey } from '../tv/remote';
import { TV, type TvActions } from '../tv/TV';
import { Icon } from '../ui/Icon';

export const actions = (n: number): TvActions => ({
  tv: p => store.tv(n, p), prefs: p => store.prefs(n, p),
  request: (i, t) => store.request(n, i, t), cancel: id => store.cancelRequest(id), read: id => store.readNote(id),
});

/** What a real TV in a real room opens: only the TV, full screen, with its own remote. */
export function RealTv({ n }: { n: number }) {
  const s = useStore();
  useLayoutEffect(() => { // before the first picture, so a key pressed on a slow TV is never lost
    document.documentElement.classList.add('realtv');
    const w = window as any; // Samsung only passes the arrows and OK unless an app asks for more
    try { ['Return', 'MediaPlayPause'].forEach(k => w.tizen?.tvinputdevice?.registerKey(k)); } catch {}
    const f = (e: KeyboardEvent) => { const k = keyOf(e); if (k) { e.preventDefault(); remote.send(n, k); } };
    addEventListener('keydown', f);
    return () => { removeEventListener('keydown', f); document.documentElement.classList.remove('realtv'); };
  }, [n]);
  return <main class="real" aria-label={s.live.rooms[n].label}><TV content={s.live} n={n} tv={s.tvs[n]} desk={s.desk} act={actions(n)} pointer /></main>;
}

function Remote({ n, hit, onPress }: { n: number; hit: string; onPress: (k: RemoteKey) => void }) {
  const muted = store.tvs[n].prefs?.sound === false;
  const B = (k: RemoteKey, icon: string, label: string, c = '') => <button type="button" class={`rk ${c} ${hit === k ? 'hit' : ''}`} aria-label={label} title={label} onMouseDown={e => e.preventDefault() /* the keyboard stays with the TV */} onClick={() => onPress(k)}>{icon ? <Icon n={icon} w={1.9} /> : 'OK'}</button>;
  return <div class="remote" role="group" aria-label="TV remote">
    <div class="rtop">{B('power', 'power', 'Power', 'pw' + (store.tvs[n].on ? '' : ' call'))}{B('source', 'source', 'Source')}{B('settings', 'gear', 'Settings')}</div>
    <div class="pad">{B('up', 'up', 'Up', 'u')}{B('left', 'left', 'Left', 'l')}{B('ok', '', 'OK', 'ok')}{B('right', 'right', 'Right', 'r')}{B('down', 'down', 'Down', 'd')}</div>
    <div class="rtop">{B('back', 'back', 'Back')}{B('home', 'home', 'Home')}{B('mute', muted ? 'mute' : 'sound', muted ? 'Sound on' : 'Mute')}</div></div>;
}

export function DayBar({ at, onAt, id }: { at?: number; onAt: (m?: number) => void; id: string }) {
  const now = minuteOf(new Date()), m = at ?? now;
  return <div class="daybar"><label for={id}>{at === undefined ? 'Now' : 'If it were'} <b>{toHM(m)}</b></label>
    <input id={id} type="range" min="0" max="1439" step="15" value={m} aria-valuetext={toHM(m)} style={`--v:${m / 14.39}%`} onInput={e => onAt(Number(e.currentTarget.value))} />
    <button type="button" class="link" disabled={at === undefined} onClick={() => onAt(undefined)}>Back to now</button></div>;
}

export function Room({ n }: { n: number }) {
  const s = useStore(), tv = s.tvs[n], r = s.live.rooms[n];
  const [big, setBig] = useState(false), [hit, setHit] = useState(''), [at, setAt] = useState<number>();
  const el = useRef<HTMLDivElement>(null), t = useRef(0);
  const glow = tv.on ? (tv.paired ? sceneOf(r.scene || s.live.scene, at ?? minuteOf(new Date())).glow : '#5a60c0') : '#2a2a3a';
  const press = (k: RemoteKey) => { audio.unlock(); remote.send(n, k); setHit(k); clearTimeout(t.current); t.current = window.setTimeout(() => setHit(''), 170); };
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (store.dialog) return;
      if (e.key === 'Escape' && big) { setBig(false); return; }
      const k = keyOf(e), el = e.target as HTMLElement;
      if (!k || (el.closest?.('input') && k !== 'back')) return;
      if (e.key === 'Enter' && el.closest?.('button,a')) return;
      e.preventDefault(); press(k);
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [n, big]);
  useEffect(() => { const f = () => { if (!document.fullscreenElement) setBig(false); }; document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  const expand = () => { setBig(true); (document.activeElement as HTMLElement)?.blur(); el.current?.requestFullscreen?.().catch(() => {}); };
  const shrink = () => { setBig(false); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  const needsCode = !tv.paired && tv.step === 'code';
  return <main class="room" style={`--glow:${glow}`}>
    <div class="halo" />
    <div class="set"><div class={'telly' + (big ? ' big' : '')} ref={el}><TV content={s.live} n={n} tv={tv} desk={s.desk} at={at} act={actions(n)} />
      {big ? <button type="button" class="exit" onClick={shrink} aria-label="Leave full screen"><Icon n="close" w={2} /></button> : null}</div>
      <div class="stand" />
      {tv.paired ? <DayBar id="roomtime" at={at} onAt={setAt} /> : null}</div>
    <div class="side"><Remote n={n} hit={hit} onPress={press} />
      <div class="cap">{!tv.on ? <button type="button" class="btn main" key="on" onClick={() => press('power')}><Icon n="power" w={2} />Turn on the TV</button>
        : needsCode ? <button type="button" class="btn main" key="code" onClick={() => { go('admin'); store.open({ kind: 'pair', n }); }}>Enter this code in Admin</button>
        : s.dirty ? <button type="button" class="btn main" key="pub" onClick={() => store.publish()}>Publish your Admin changes</button> : null}
        <p class="keys">Use the remote, or the arrow keys, Enter and Backspace.</p>
        <button type="button" class="link" onClick={expand}><Icon n="expand" w={1.8} />Fill the screen</button></div></div>
  </main>;
}
