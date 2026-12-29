// Three doors: #admin for the hotel, #room-1 for the simulated rooms, and #tv-1 for a real TV.
import { lazy, Suspense } from 'preact/compat';
import { useEffect, useState } from 'preact/hooks';
import { ROOMS } from './data/sample';
import { store, useStore } from './data/store';
import { RealTv, Room } from './room/Room';
import { Dialogs } from './ui/Dialogs';
import { Icon } from './ui/Icon';

const Admin = lazy(() => import('./admin/Admin').then(m => ({ default: m.Admin })));
const parse = (): [string, number] => {
  const [, area, n] = /^#(admin|room|tv)?-?(\d)?/.exec(location.hash) || [];
  return [area || 'room', ROOMS.includes(Number(n)) ? Number(n) : 1];
};

export function App() {
  const s = useStore(), [[area, n], set] = useState(parse);
  useEffect(() => { const f = () => { set(parse()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  if (area === 'tv') return <RealTv key={n} n={n} />;
  const waiting = s.desk.requests.filter(r => r.state === 'sent').length;
  return <>
    <header class="top"><nav aria-label="Areas">
      <a href="#admin" class={area === 'admin' ? 'on' : ''} aria-current={area === 'admin' ? 'page' : undefined}>Admin{waiting ? <b class="count" key={waiting} aria-label={`${waiting} new requests`}>{waiting}</b> : null}</a>
      {ROOMS.map(r => <a key={r} href={'#room-' + r} class={area === 'room' && r === n ? 'on' : ''} aria-current={area === 'room' && r === n ? 'page' : undefined}>{s.live.rooms[r].label}{s.tvs[r].paired ? null : <i title="Not set up" />}</a>)}
    </nav><button type="button" class="ib" aria-label="How it works" title="How it works" onClick={() => store.open({ kind: 'help' })}><Icon n="info" w={1.8} /></button></header>
    {area === 'admin' ? <Suspense fallback={<main class="admin" />}><Admin /></Suspense> : <Room key={n} n={n} />}
    <Dialogs />
    <div class={'toast' + (s.toast ? ' in' : '')} role="status">{s.toast?.text}</div>
  </>;
}
