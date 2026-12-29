import { useEffect, useRef, useState } from 'preact/hooks';
import { go, store, useStore } from '../data/store';
import { TV } from '../tv/TV';

export function Dialogs() {
  const s = useStore(), d = s.dialog, ref = useRef<HTMLDialogElement>(null), [code, setCode] = useState(''), [err, setErr] = useState('');
  useEffect(() => { setCode(''); setErr(''); const e = ref.current!; if (d && !e.open) e.showModal(); if (!d && e.open) e.close(); }, [d]);
  const close = () => store.open(null);
  let body = null;
  if (d?.kind === 'confirm') body = <><h2>{d.title}</h2><p>{d.text}</p><div class="acts"><button type="button" class="btn" onClick={close}>Cancel</button><button type="button" class="btn main" onClick={() => { close(); d.act(); }}>{d.yes}</button></div></>;
  if (d?.kind === 'help') body = <><h2>How it works</h2>
    <ol><li><b>Be the guest.</b> Turn on a TV and use the remote. Press Up for sound, language and light.</li>
      <li><b>Ask for something.</b> Open “Ask for” on the TV. The request appears in Admin, under Front desk.</li>
      <li><b>Be the hotel.</b> Change anything in Admin. The preview updates as you type, and Publish sends it to the TVs.</li>
      <li><b>Set up a TV.</b> Room 3 is brand new. Follow its steps, then type its code in Admin.</li></ol>
    <p>The hotel and its guests are made up. Everything is saved in this browser only, so other devices don’t see your changes yet.</p>
    <div class="acts"><button type="button" class="btn" onClick={() => store.open({ kind: 'confirm', title: 'Start over?', text: 'All your edits, pages, guests and requests go back to the sample hotel, and Room 3 is new again.', yes: 'Start over', act: () => { store.reset(); store.say('Back to the sample hotel'); } })}>Start over</button><button type="button" class="btn main" onClick={close}>Got it</button></div></>;
  if (d?.kind === 'pair') {
    const tv = s.tvs[d.n], label = s.live.rooms[d.n].label, watch = () => { close(); go('room-' + d.n); };
    const submit = (e: Event) => {
      e.preventDefault(); const c = code.replace(/[^a-z0-9]/gi, '').toUpperCase();
      if (c !== tv.code) return setErr(c.length < 6 ? 'The code has 6 characters.' : `That isn’t the code on the TV in ${label}. Check it and try again.`);
      store.tv(d.n, { paired: true, fresh: true, on: true });
    };
    body = tv.paired ? <><h2>{label} is paired</h2><p>The TV is downloading your welcome screen and setting it as its home screen.</p><div class="acts"><button type="button" class="btn" onClick={close}>Stay in Admin</button><button type="button" class="btn main" onClick={watch}>Watch {label}</button></div></>
      : tv.step !== 'code' ? <><h2>Start on the TV</h2><p>The TV in {label} isn’t showing a code yet. Go to the room, press OK on the remote and choose a network. Then come back with the code.</p><div class="acts"><button type="button" class="btn" onClick={close}>Not now</button><button type="button" class="btn main" onClick={watch}>Go to {label}</button></div></>
      : <form onSubmit={submit}><h2>Set up the TV in {label}</h2><p>Type the code that the TV is showing.</p>
        <div class="mini look"><div class="frame"><TV mode="still" content={s.live} n={d.n} tv={tv} /></div></div>
        <input id="paircode" class="codein" aria-label="Pairing code" autocomplete="off" autocapitalize="characters" spellcheck={false} maxLength={7} placeholder="ABC 123" value={code} onInput={e => { setCode(e.currentTarget.value.toUpperCase()); setErr(''); }} />
        <p class="err" role="alert">{err}</p><div class="acts"><button type="button" class="btn" onClick={close}>Cancel</button><button class="btn main">Pair TV</button></div></form>;
  }
  return <dialog ref={ref} onClose={() => { if (store.dialog) close(); }} onClick={e => { if (e.target === ref.current) close(); }}><div class="dlg">{body}</div></dialog>;
}
