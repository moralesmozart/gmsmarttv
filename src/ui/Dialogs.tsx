import { useEffect, useRef, useState } from 'preact/hooks';
import { go, store, useStore } from '../data/store';
import { TV } from '../tv/TV';
import { Icon } from './Icon';

export function Dialogs() {
  const s = useStore(), d = s.dialog, ref = useRef<HTMLDialogElement>(null), [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { setCode(''); setErr(''); const e = ref.current!; if (d && !e.open) e.showModal(); if (!d && e.open) e.close(); }, [d]);
  const close = () => store.open(null);
  let body = null;
  if (d?.kind === 'confirm') body = <><h2>{d.title}</h2><p>{d.text}</p><div class="acts"><button type="button" class="btn" onClick={close}>Cancel</button><button type="button" class="btn main" onClick={() => { close(); d.act(); }}>{d.yes}</button></div></>;
  if (d?.kind === 'pick') body = <><h2>{d.title}</h2><p>{d.text}</p><ul class="picks">{d.options.map(o => <li key={o.name}><button type="button" onClick={() => { close(); o.act(); }}><i><Icon n={o.icon} /></i><span><b>{o.name}</b><small>{o.note}</small></span></button></li>)}</ul><div class="acts"><button type="button" class="btn" onClick={close}>Cancel</button></div></>;
  if (d?.kind === 'help') body = s.connected ? <><h2>How it works</h2>
    <ol>{s.level > 1 ? <><li><b>Add your rooms</b> under Hotel, then set up the TV in each one with the code it shows.</li><li><b>Design the screen</b> under Welcome, Pages and Look &amp; sound. The preview updates as you type, and Publish sends it to the TVs.</li></> : null}
      <li><b>Welcome a guest.</b> Under Front desk, press the room, write their name and press “Show on the TV”.</li><li><b>Answer requests</b> under Front desk. The guest sees your answer on the TV.</li><li><b>Check out.</b> It erases the guest’s name, message and requests from the TV and the hotel’s records.</li></ol>
    <div class="acts"><button type="button" class="btn main" onClick={close}>Got it</button></div></> : <><h2>How it works</h2>
    <ol><li><b>Be the guest.</b> Turn on a TV and use the remote. Press Up for sound, language and light.</li>
      <li><b>Ask for something.</b> Open “Ask for” on the TV. The request appears in Admin, under Front desk.</li>
      <li><b>Be the hotel.</b> In Admin, press a room to welcome its guest. Change the design under Welcome, Pages and Look &amp; sound.</li>
      <li><b>Set up a TV.</b> Room 3 is brand new. Follow its steps, then type its code in Admin.</li></ol>
    <p>The hotel and its guests are made up. This demo is saved in this browser only, so other devices don’t see your changes.</p>
    <div class="acts"><button type="button" class="btn" onClick={() => store.open({ kind: 'confirm', title: 'Start over?', text: 'All your edits, pages, guests and requests go back to the sample hotel, and Room 3 is new again.', yes: 'Start over', act: () => { store.reset(); store.say('Back to the sample hotel'); } })}>Start over</button><button type="button" class="btn main" onClick={close}>Got it</button></div></>;
  if (d?.kind === 'pair') {
    const tv = s.tvs[d.n], real = s.connected, label = s.live.rooms[d.n].label, watch = () => { close(); go('room-' + d.n); };
    const submit = async (e: Event) => {
      e.preventDefault(); const c = code.replace(/[^a-z0-9]/gi, '').toUpperCase();
      if (c.length < 6) return setErr('The code has 6 characters.');
      if (busy) return; setBusy(true); setErr(await store.pair(d.n, c)); setBusy(false);
    };
    body = tv.paired ? <><h2>{label} is paired</h2><p>The TV is downloading your welcome screen and setting it as its home screen.</p><div class="acts"><button type="button" class="btn" onClick={close}>{real ? 'Done' : 'Stay in Admin'}</button>{real ? null : <button type="button" class="btn main" onClick={watch}>Watch {label}</button>}</div></>
      : !real && tv.step !== 'code' ? <><h2>Start on the TV</h2><p>The TV in {label} isn’t showing a code yet. Go to the room, press OK on the remote and choose a network. Then come back with the code.</p><div class="acts"><button type="button" class="btn" onClick={close}>Not now</button><button type="button" class="btn main" onClick={watch}>Go to {label}</button></div></>
      : <form onSubmit={submit}><h2>Set up the TV in {label}</h2>{real ? <><p>On the TV, open this address in its browser and press OK:</p><p class="addr">{location.href.split('#')[0].replace(/^https?:\/\//, '')}#tv</p><p>Then type the code it shows.</p></> : <><p>Type the code that the TV is showing.</p>
        <div class="mini look"><div class="frame"><TV mode="still" content={s.live} n={d.n} tv={tv} /></div></div></>}
        <input id="paircode" class="codein" aria-label="Pairing code" autocomplete="off" autocapitalize="characters" spellcheck={false} maxLength={7} placeholder="ABC 123" value={code} onInput={e => { setCode(e.currentTarget.value.toUpperCase()); setErr(''); }} />
        <p class="err" role="alert">{err}</p><div class="acts"><button type="button" class="btn" onClick={close}>Cancel</button><button class="btn main" disabled={busy}>{busy ? 'Pairing' : 'Pair TV'}</button></div></form>;
  }
  return <dialog ref={ref} onClose={() => { if (store.dialog) close(); }} onClick={e => { if (e.target === ref.current) close(); }}><div class="dlg">{body}</div></dialog>;
}
