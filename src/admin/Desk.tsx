// The front desk: what guests ask for, who is in each room, and messages. Everything a shift needs, on one screen.
import { useEffect, useState } from 'preact/hooks';
import { LANGS } from '../data/i18n';
import { store } from '../data/store';
import { fmtDate, parseDay, toHM } from '../data/time';
import type { Content, GuestRequest, Lang, Occasion, Room } from '../data/types';
import { TV } from '../tv/TV';
import { Icon } from '../ui/Icon';
import { statusOf } from './Admin';
import type { Step } from './Guide';
import { Ready } from './Ready';
import { Choice, Field, focusOn, Fold, RoomPick, useSmall } from './ui';

const QUICK = ['Your taxi is at the front door.', 'Your table is ready.', 'A package arrived for you. It is at reception.'];
const ago = (t: number) => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : 'Before today'; };
const at = (t: number) => { const d = new Date(t); return toHM(d.getHours() * 60 + d.getMinutes()); };
const checkout = (n: number) => store.open({ kind: 'confirm', title: `Check out ${store.live.rooms[n].label}?`, text: 'The guest’s name, message, requests and TV choices are erased at once, on the TV too. This can’t be undone.', yes: 'Check out', act: () => void store.checkout(n) });

function Guest({ c, n, at: minute, write }: { c: Content; n: number; at?: number; write: () => void }) {
  const r = c.rooms[n], small = useSmall(), set = <K extends keyof Room>(k: K, v: Room[K]) => store.edit(k + n, d => { d.rooms[n][k] = v; });
  return <>{small ? <div class="frame"><TV mode="preview" content={c} n={n} at={minute} tv={{ ...store.tvs[n], prefs: {} }} /></div> : null}
    <div class="two"><Field id={'guest' + n} label="Guest’s name" max={40} value={r.guest} onInput={v => set('guest', v)} placeholder="Empty shows the hotel name" />
      <Field id={'until' + n} label="Staying until" type="date" value={r.until} onInput={v => set('until', v)} /></div>
    <Choice<Lang> label="Language on the TV" value={r.lang} options={LANGS} onPick={v => set('lang', v)} />
    <div id={'occasion' + n} tabIndex={-1}><Choice<Occasion> label="A special stay" value={r.occasion} options={[['', 'No'], ['birthday', 'Birthday'], ['celebration', 'Celebration']]} onPick={v => set('occasion', v)} /></div>
    {r.occasion ? <p class="hintp">The TV says {r.occasion === 'birthday' ? '“Happy birthday,”' : '“Congratulations,”'} and the light throws sparks when it turns on.</p> : null}
    <Field id={'rmsg' + n} label="Personal message" area max={160} value={r.message} onInput={v => set('message', v)} placeholder="Leave empty to use the hotel’s message" note="Shown as you write it. It isn’t translated." />
    <div class="row2"><button type="button" class="btn" onClick={() => checkout(n)}>Check out this room</button>{store.tvs[n].paired ? <button type="button" class="btn" onClick={write}><Icon n="message" w={1.8} />Write to this TV</button> : null}</div></>;
}

export function Desk({ c, sel, at: minute, open: row, setOpen, setSel, guide }: { c: Content; sel: number; at?: number; open: string; setOpen: (id: string) => void; setSel: (n: number) => void; guide: (s?: Step | 'look-pages') => void }) {
  const { desk, live, tvs } = store, [to, setTo] = useState(0), [text, setText] = useState(''), [find, setFind] = useState(''), [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(i); }, []);
  const label = (n: number) => live.rooms[n]?.label || '', open = desk.requests.filter(r => r.state !== 'done'), done = desk.requests.filter(r => r.state === 'done').slice(0, 5);
  const paired = store.rooms.filter(n => tvs[n].paired), send = (e: Event) => { e.preventDefault(); const t = text.trim(); if (!t) return; store.note(to ? [to] : paired, t); setText(''); if (!store.connected) store.say(to ? `Sent to ${label(to)}` : 'Sent to every TV'); };
  const booking = (r: GuestRequest) => live.pages.some(p => p.kind === 'places' && r.item.startsWith(p.id + '/'));
  const Row = (r: GuestRequest) => { const b = booking(r); return <li key={r.id} class={'req ' + r.state}><div class="grow1"><b>{r.title}</b><span>{label(r.room)}{live.rooms[r.room]?.guest ? `, ${live.rooms[r.room].guest}` : ''}</span><small>{ago(r.at)}{b && r.state === 'sent' ? '. Call the room to agree the time.' : ''}</small></div>
    {r.state === 'sent' ? <button type="button" class="btn main" onClick={() => store.requestState(r.id, 'accepted')}>{b ? 'Confirm' : 'On its way'}</button> : r.state === 'accepted' ? <button type="button" class="btn" onClick={() => store.requestState(r.id, 'done')}><Icon n="check" w={2} />Done</button> : <span class="st on">Done</span>}</li>; };
  const q = find.trim().toLowerCase(), rooms = store.rooms.filter(n => c.rooms[n] && (!q || (c.rooms[n].label + ' ' + c.rooms[n].guest).toLowerCase().includes(q)));
  const stay = (r: Room) => { const d = r.until && parseDay(r.until); return r.guest ? r.guest + (d ? `, until ${fmtDate(d, 'en')}` : '') : 'No guest'; };
  return <>{store.level > 1 ? <Ready c={c} guide={guide} /> : null}
  <section><h2>Requests from guests</h2>
    {open.length ? <ul class="opts reqs">{open.map(Row)}</ul> : <p class="empty">Nothing waiting. When a guest asks for something on the TV, it appears here with a soft bell.</p>}
    {done.length ? <><h3>Finished</h3><ul class="opts reqs">{done.map(Row)}</ul></> : null}</section>
  <section><h2>Rooms and guests</h2><p class="hintp">Press a room to welcome its guest by name.</p>
    {store.rooms.length > 8 ? <Field id="findroom" label="Find a room or a guest" value={find} onInput={setFind} /> : null}
    <ul class="folds">{rooms.map(n => { const [k, t] = statusOf(tvs[n]); return <Fold key={n} id={'room' + n} title={c.rooms[n].label} sub={stay(c.rooms[n])} side={<span class={'st ' + k}>{t}</span>} open={row === 'room' + n} onOpen={o => { setOpen(o ? 'room' + n : ''); if (o) setSel(n); }}>
      <Guest c={c} n={n} at={minute} write={() => { setTo(n); focusOn('notetext'); }} /></Fold>; })}</ul>{rooms.length ? null : <p class="empty">No room or guest matches that.</p>}</section>
  <section><h2>Send a message to a TV</h2><form onSubmit={send}>
    <RoomPick cls="sm" label="Send to" value={to && paired.includes(to) ? to : 0} rooms={[0, ...paired]} name={n => n ? label(n) : 'Every room'} onPick={setTo} />
    <textarea id="notetext" aria-label="Message" rows={2} maxLength={140} placeholder="Write a short message" value={text} onInput={e => setText(e.currentTarget.value)} />
    <div class="chips quick">{QUICK.map(q => <button type="button" key={q} onClick={() => setText(q)}>{q}</button>)}</div>
    <button class="btn main" disabled={!text.trim() || !paired.length}><Icon n="message" w={1.8} />Send now</button></form>
    <p class="hintp">{paired.length ? 'It appears on the TV at once, until the guest presses OK.' : 'You can write to a TV once it is set up.'}</p>
    {desk.notes.length ? <ul class="opts reqs">{desk.notes.slice(0, 6).map(m => <li key={m.id} class="req"><div class="grow1"><b>{m.text}</b><span>{label(m.room)}</span></div><span class={'st ' + (m.read ? 'on' : 'off')}>{m.read ? `Read ${at(m.read)}` : tvs[m.room]?.on && !tvs[m.room].away ? 'Not read yet' : 'TV is off'}</span></li>)}</ul> : null}</section></>;
}
