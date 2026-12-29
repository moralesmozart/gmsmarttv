// The guided setup: one question on each screen, with the TV answering at once. It edits the same draft as the rest of Admin.
import { useEffect, useRef, useState } from 'preact/hooks';
import { audio } from '../audio/engine';
import { tr } from '../data/i18n';
import { setWifi, wifiOf } from '../data/ready';
import { staff, store, useStore } from '../data/store';
import type { Content, Lang } from '../data/types';
import { TV, type Show } from '../tv/TV';
import { Icon } from '../ui/Icon';
import { MOODS } from './Atmosphere';
import { HotelName, Logo } from './Hotel';
import { AddRooms } from './Rooms';
import { Field, inLang, LangBar, RoomPick, setText, useUpload } from './ui';

export type Step = 'name' | 'look' | 'words' | 'wifi' | 'pages' | 'rooms' | 'tv' | 'done';
const DESIGN: Step[] = ['name', 'look', 'words', 'wifi', 'pages'];
const edit = (tag: string, f: (d: Content) => void) => store.edit(tag, f);

function Pair({ onDone }: { onDone: () => void }) {
  const s = useStore(), free = s.rooms.filter(n => !s.tvs[n].paired), [pick, setPick] = useState(free[0]), [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [did, setDid] = useState('');
  const n = free.includes(pick) ? pick : free[0], address = location.href.split('#')[0].replace(/^https?:\/\//, '') + '#tv';
  if (did) return <div class="offer"><p><b>{did} is connected.</b> Look at the TV: it is opening your welcome screen.</p>{free.length ? <button type="button" class="btn" onClick={() => setDid('')}>Connect another TV</button> : null}</div>;
  if (!n) return <p class="empty">Every room has its TV. You are done here.</p>;
  const submit = async (e: Event) => { e.preventDefault(); const c = code.replace(/[^a-z0-9]/gi, '').toUpperCase(); if (c.length < 6) return setErr('The code has 6 characters.'); if (busy) return; setBusy(true); const x = await store.pair(n, c); setBusy(false); setErr(x); if (!x) { setDid(s.live.rooms[n].label); setCode(''); onDone(); } };
  return <form onSubmit={submit}>
    {free.length > 1 ? <div class="field"><span class="lab">Which room is it in?</span><RoomPick cls="sm" label="Room" value={n} rooms={free} name={x => s.live.rooms[x].label} onPick={setPick} /></div> : null}
    <ol class="doit"><li>On the TV, open its web browser and go to<b class="addr">{address}</b></li><li>Press OK on the remote. The TV shows a code.</li><li><label for="guidecode">Type the code here</label><input id="guidecode" class="codein" autocomplete="off" autocapitalize="characters" spellcheck={false} maxLength={7} placeholder="ABC 123" value={code} onInput={e => { setCode(e.currentTarget.value.toUpperCase()); setErr(''); }} /></li></ol>
    <p class="err" role="alert">{err}</p><button class="btn main" disabled={busy}>{busy ? 'Connecting' : 'Connect this TV'}</button>
    <p class="hintp">No TV with you? Open the address in a new window on any computer to see how it looks.</p></form>;
}

export function Guide({ start, sel, onClose }: { start?: Step; sel: number; onClose: (toDesk?: boolean) => void }) {
  const s = useStore(), c = s.content, steps: Step[] = [...DESIGN, ...(s.connected ? ['rooms', 'tv'] as Step[] : [])];
  const [step, setStep] = useState<Step>(start || 'name'), [lang, setLang] = useState<Lang>('en'), [page, setPage] = useState(''), [busy, setBusy] = useState(false), body = useRef<HTMLDivElement>(null);
  const at = steps.indexOf(step), single = !!start, wifi = wifiOf(c), photo = useUpload('background', v => edit('scene', d => { d.scene = v; }));
  useEffect(() => { body.current?.scrollTo?.(0, 0); scrollTo(0, 0); body.current?.querySelector('h1')?.focus({ preventScroll: true }); }, [step]);
  const show: Show = step === 'wifi' && wifi ? { page: wifi.page, k: wifi.k } : step === 'pages' && page ? { page, k: 0 } : { i: 0 };
  const next = async () => {
    if (busy) return; setBusy(true);
    // The design goes to the TVs once, after its last question. Rooms and TVs are saved as they are added.
    if (step === 'pages' || (single && DESIGN.includes(step))) { if (!single) edit('fresh', d => { delete d.fresh; }); if (store.dirty) await store.publish(); }
    setBusy(false); if ((step === 'pages' || single) && DESIGN.includes(step) && store.dirty) return; // it could not be saved, and the message says why
    if (single) return onClose(); if (at === steps.length - 1) return setStep('done'); setStep(steps[at + 1]);
  };
  const T = ({ t, children }: { t: string; children: any }) => <><h1 tabIndex={-1}>{t}</h1><p class="lead">{children}</p></>;
  const rooms = s.rooms.length, stub = rooms === 1 && s.live.rooms[s.rooms[0]].label === 'Room 1', tvs = s.rooms.filter(n => s.tvs[n].paired).length;
  const preview = <div class="frame"><TV mode="preview" content={c} n={sel} at={1110 /* early evening: everything is open and the view is at its best */} tv={{ ...s.tvs[sel], on: true, prefs: { lang } }} show={show} /></div>;
  return <main class={'guide step-' + step}>
    <div class="gtop"><span>{step === 'done' ? 'All done' : single ? 'Guided setup' : `Step ${at + 1} of ${steps.length}`}</span><div class="gline" style={`--p:${step === 'done' ? 1 : single ? .5 : (at + .5) / steps.length}`}><i /></div><button type="button" class="link" onClick={() => onClose()}>{step === 'done' ? 'Close' : 'Finish later'}</button></div>
    <div class="gsee">{preview}</div>
    <div class="gask" ref={body}><div class="gin" key={step}>
      {step === 'name' ? <>{T({ t: 'What is your hotel called?', children: 'Guests see it when no name is written for their room.' })}<HotelName c={c} /><Logo c={c} /></> : null}
      {step === 'look' ? <>{T({ t: 'Pick a look', children: 'Each one has its own view, light and sound. Press one and watch the TV.' })}
        <div class="moods">{MOODS.map(m => { const on = m.scene === c.scene && m.accent === c.accent; return <button type="button" key={m.name} class={on ? 'on' : ''} aria-pressed={on} onClick={() => { edit('mood', d => { d.scene = m.scene; d.accent = m.accent; d.motion = m.motion; Object.assign(d.sound, m.sound); }); audio.unlock(); setTimeout(() => audio.tune(store.content.sound.tune, store.content.sound.pack), 120); }}><img src={`./scenes/${m.scene === 'auto' ? 'first-light' : m.scene}.jpg`} alt="" /><i style={`background:${m.accent}`} /><span>{m.name}</span></button>; })}</div>
        <button type="button" class="btn" disabled={photo.busy} onClick={photo.open}><Icon n="photo" w={1.8} />{photo.busy ? 'Saving' : c.scene.startsWith('photo:') ? 'Change your photo' : 'Use a photo of your hotel'}</button>{photo.field('guide-photo')}</> : null}
      {step === 'words' ? <>{T({ t: 'What should guests read first?', children: 'One or two warm sentences. English shows wherever a translation is missing.' })}<LangBar lang={lang} setLang={setLang} />
        <Field id="guidemsg" label="Welcome message" area max={160} {...inLang(c.message, lang)} onInput={v => edit('message' + lang, d => setText(d.message, lang, v))} /></> : null}
      {step === 'wifi' ? <>{T({ t: 'What is the guest Wi-Fi?', children: 'Guests point their phone at the TV and they are connected. Copy both exactly as they are.' })}
        <Field id="guidessid" label="Network name" max={32} value={wifi?.qr.ssid || ''} onInput={v => edit('wifi', d => setWifi(d, v, wifi?.qr.pass || ''))} /><Field id="guidepass" label="Password" max={63} value={wifi?.qr.pass || ''} onInput={v => edit('wifi', d => setWifi(d, wifi?.qr.ssid || '', v))} note="Leave it empty if the network has none." /></> : null}
      {step === 'pages' ? <>{T({ t: 'What can guests find here?', children: 'Turn off what you don’t have. Then check the hours, because the TV tells guests what is open.' })}
        <ul class="gpages">{c.options.map((o, x) => { const y = c.pages.findIndex(p => p.id === o.page), p = c.pages[y]; if (!p) return null; return <li key={o.id} onFocusCapture={() => { if (!o.hidden) setPage(p.id); }}><label class="switch" for={'has-' + o.id}><span><b><Icon n={o.icon} />{tr(o.label, 'en')}</b></span><input id={'has-' + o.id} type="checkbox" role="switch" checked={!o.hidden} onChange={ev => { const on = ev.currentTarget.checked; edit('hd', d => { d.options[x].hidden = !on; }); setPage(on ? p.id : ''); }} /></label>
          {!o.hidden && p.kind === 'places' ? <div class="hours">{p.items.map((t, k) => <div key={t.id}><input aria-label="Name" maxLength={28} value={t.title.en} onInput={ev => { const v = ev.currentTarget.value; edit('gt' + t.id, d => { d.pages[y].items[k].title = { en: v }; }); }} /><input aria-label={'Hours or distance of ' + t.title.en} maxLength={28} value={t.value.en} onInput={ev => { const v = ev.currentTarget.value; edit('gv' + t.id, d => { d.pages[y].items[k].value = { en: v }; }); }} />
            <button type="button" class="ib" aria-label={'Remove ' + t.title.en} title="Remove" onClick={() => edit('gr', d => { d.pages[y].items.splice(k, 1); })}><Icon n="close" w={1.8} /></button></div>)}</div> : null}</li>; })}</ul></> : null}
      {step === 'rooms' ? <>{T({ t: 'Which rooms do you have?', children: stub ? 'Write them all at once. You can add more later.' : `You have ${rooms} ${rooms === 1 ? 'room' : 'rooms'}. Add more, or continue.` })}<AddRooms /></> : null}
      {step === 'tv' ? <>{T({ t: 'Connect a TV', children: tvs ? `${tvs} connected so far.` : 'Do one now to see it working. The others follow the same steps.' })}<Pair onDone={() => {}} /></> : null}
      {step === 'done' ? <>{T({ t: `${c.hotel} is ready`, children: s.connected ? 'When a guest arrives, press their room at the front desk and write their name. The TV does the rest.' : 'In a real hotel, two more steps add the rooms and connect the first TV.' })}</> : null}
    </div></div>
    <div class="gfoot">{!single && at > 0 && step !== 'done' ? <button type="button" class="btn" onClick={() => setStep(steps[at - 1])}>Back</button> : <span />}
      {step === 'done' ? <button type="button" class="btn main" onClick={() => onClose(true)}>Go to the front desk</button> : <button type="button" class="btn main" disabled={busy || !!staff?.busy} onClick={() => void next()}>{busy ? 'Saving' : single ? 'Save and close' : step === 'tv' ? tvs ? 'Finish' : 'Do this later' : 'Continue'}</button>}</div>
  </main>;
}
