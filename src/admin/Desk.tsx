import { useEffect, useState } from 'preact/hooks';
import { ROOMS } from '../data/sample';
import { store } from '../data/store';
import { toHM } from '../data/time';
import type { GuestRequest } from '../data/types';
import { Icon } from '../ui/Icon';

const QUICK = ['Your taxi is at the front door.', 'Your table is ready.', 'A package arrived for you. It is at reception.'];
const ago = (t: number) => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : 'Before today'; };
const at = (t: number) => { const d = new Date(t); return toHM(d.getHours() * 60 + d.getMinutes()); };

export function Desk() {
  const { desk, live, tvs } = store, [to, setTo] = useState(0), [text, setText] = useState(''), [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(i); }, []);
  const label = (n: number) => live.rooms[n].label, open = desk.requests.filter(r => r.state !== 'done'), done = desk.requests.filter(r => r.state === 'done').slice(0, 5);
  const paired = ROOMS.filter(n => tvs[n].paired), send = (e: Event) => { e.preventDefault(); const t = text.trim(); if (!t) return; store.note(to ? [to] : paired, t); setText(''); store.say(to ? `Sent to ${label(to)}` : 'Sent to every TV'); };
  const Row = (r: GuestRequest) => <li key={r.id} class={'req ' + r.state}><div class="grow1"><b>{r.title}</b><span>{label(r.room)}{live.rooms[r.room].guest ? `, ${live.rooms[r.room].guest}` : ''}</span><small>{ago(r.at)}</small></div>
    {r.state === 'sent' ? <button type="button" class="btn main" onClick={() => store.requestState(r.id, 'accepted')}>On its way</button> : r.state === 'accepted' ? <button type="button" class="btn" onClick={() => store.requestState(r.id, 'done')}><Icon n="check" w={2} />Done</button> : <span class="st on">Done</span>}</li>;
  return <><section><h2>Requests from guests</h2>
    {open.length ? <ul class="opts reqs">{open.map(Row)}</ul> : <p class="empty">Nothing waiting. When a guest presses “Ask for” on the TV, it appears here with a soft bell.</p>}
    {done.length ? <><h3>Finished</h3><ul class="opts reqs">{done.map(Row)}</ul></> : null}</section>
  <section><h2>Send a message to a TV</h2><form onSubmit={send}>
    <div class="chips sm" role="group" aria-label="Send to">{[0, ...paired].map(n => <button type="button" key={n} class={n === to ? 'on' : ''} aria-pressed={n === to} onClick={() => setTo(n)}>{n ? label(n) : 'Every room'}</button>)}</div>
    <textarea id="notetext" aria-label="Message" rows={2} maxLength={140} placeholder="Write a short message" value={text} onInput={e => setText(e.currentTarget.value)} />
    <div class="chips quick">{QUICK.map(q => <button type="button" key={q} onClick={() => setText(q)}>{q}</button>)}</div>
    <button class="btn main" disabled={!text.trim() || !paired.length}><Icon n="message" w={1.8} />Send now</button></form>
    <p class="hintp">It appears over the welcome screen until the guest presses OK. No need to publish.</p>
    {desk.notes.length ? <ul class="opts reqs">{desk.notes.slice(0, 6).map(m => <li key={m.id} class="req"><div class="grow1"><b>{m.text}</b><span>{label(m.room)}</span></div><span class={'st ' + (m.read ? 'on' : 'off')}>{m.read ? `Read ${at(m.read)}` : tvs[m.room].on ? 'Not read yet' : 'TV is off'}</span></li>)}</ul> : null}</section></>;
}
