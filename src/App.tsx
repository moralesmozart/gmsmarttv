// The demo: #admin, #room-1 for the simulated rooms, and #tv-1 for only the TV.
// Real hotels: #hotel for the team, #join-… for an invitation, and #tv for a real TV.
import { useEffect, useState } from 'preact/hooks';
import { Admin } from './admin/Admin';
import { ROOMS } from './data/sample';
import { mode, modeOf, realTv, store, useStore } from './data/store';
import { hasServer } from './server/config';
import { RealTv, Room } from './room/Room';
import { Staff } from './staff/Staff';
import { Dialogs } from './ui/Dialogs';
import { Icon } from './ui/Icon';

const parse = (): [string, number] => {
  const [, area, n] = /^#(admin|room|tv)?-?(\d)?/.exec(location.hash) || [];
  return [area || 'room', ROOMS.includes(Number(n)) ? Number(n) : 1];
};

/** The demo and a real hotel never share a page, so moving between them starts fresh. */
addEventListener('hashchange', () => { if (modeOf(location.hash) !== mode) location.reload(); });

export function App() { return mode === 'staff' ? <Staff /> : mode === 'tv' ? <HotelTv /> : <DemoApp />; }
function HotelTv() {
  useStore();
  // Keeps a copy of the app on the TV, so it still starts when the internet is down.
  useEffect(() => { navigator.serviceWorker?.register('./sw.js').catch(() => {}); }, []);
  return <RealTv key={realTv!.n} n={realTv!.n} />;
}

function DemoApp() {
  const s = useStore(), [[area, n], set] = useState(parse);
  useEffect(() => { const f = () => { set(parse()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  if (area === 'tv') return <RealTv key={n} n={n} />;
  const waiting = s.desk.requests.filter(r => r.state === 'sent').length;
  return <>
    <header class="top"><nav aria-label="Areas">
      <a href="#admin" class={area === 'admin' ? 'on' : ''} aria-current={area === 'admin' ? 'page' : undefined}>Admin{waiting ? <b class="count" key={waiting} aria-label={`${waiting} new requests`}>{waiting}</b> : null}</a>
      {ROOMS.map(r => <a key={r} href={'#room-' + r} class={area === 'room' && r === n ? 'on' : ''} aria-current={area === 'room' && r === n ? 'page' : undefined}>{s.live.rooms[r].label}{s.tvs[r].paired ? null : <i title="Not set up" />}</a>)}
    </nav><div class="right">{hasServer ? <a href="#hotel" class="signin">Sign in</a> : null}<button type="button" class="ib" aria-label="How it works" title="How it works" onClick={() => store.open({ kind: 'help' })}><Icon n="info" w={1.8} /></button></div></header>
    {area === 'admin' ? <Admin /> : <Room key={n} n={n} />}
    <Dialogs />
    <div class={'toast' + (s.toast ? ' in' : '')} role="status">{s.toast?.text}</div>
  </>;
}
