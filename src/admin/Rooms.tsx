import { useState } from 'preact/hooks';
import { LANGS } from '../data/i18n';
import { roomList } from '../data/roomlist';
import { staff, store } from '../data/store';
import type { Content, Lang, Occasion, Room } from '../data/types';
import { statusOf } from './Admin';
import { Choice, Field, RoomPick, ScenePick } from './ui';

const unpair = (n: number) => store.open({ kind: 'confirm', title: 'Unpair this TV?', text: `${store.live.rooms[n].label} goes back to first-time setup with a new code. The guest details and design stay saved.`, yes: 'Unpair TV', act: () => void store.unpair(n) });
const removeRoom = (n: number) => store.open({ kind: 'confirm', title: `Delete ${store.live.rooms[n].label}?`, text: 'Its guest details and requests are erased, and its TV is disconnected. This can’t be undone.', yes: 'Delete room', act: () => void staff!.run('remove_room', { p_n: n }, 'Room deleted') });
const checkout = (n: number) => store.open({ kind: 'confirm', title: `Check out ${store.live.rooms[n].label}?`, text: 'The guest’s name, message, requests and TV choices are erased at once, on the TV too. This can’t be undone.', yes: 'Check out', act: () => void store.checkout(n) });

function AddRooms() {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), list = roomList(text);
  const add = async (e: Event) => { e.preventDefault(); if (!list.length || busy) return; setBusy(true); if (await staff!.run('add_rooms', { p_labels: list }, list.length === 1 ? `${list[0]} added` : `${list.length} rooms added`)) setText(''); setBusy(false); };
  return <section><h2>Add rooms</h2><form onSubmit={add}><Field id="addrooms" label="Room numbers or names" max={200} value={text} onInput={setText} placeholder="101-110, Suite Mar" note={list.length > 1 ? `${list.length} rooms, from ${list[0]} to ${list[list.length - 1]}` : 'Use a dash for a range and commas between names.'} />
    <button class="btn" disabled={!list.length || busy}>{list.length > 1 ? `Add ${list.length} rooms` : 'Add room'}</button></form></section>;
}

export function Rooms({ c, sel, setSel }: { c: Content; sel: number; setSel: (n: number) => void }) {
  const r = c.rooms[sel], tv = store.tvs[sel], boss = store.level > 1;
  const set = <K extends keyof Room>(k: K, v: Room[K]) => store.edit(k + sel, d => { d.rooms[sel][k] = v; });
  return <><section><RoomPick label="Rooms" value={sel} rooms={store.rooms} name={n => c.rooms[n]?.label || 'Room ' + n} onPick={setSel} />
    <div class="tvrow"><span class={'st ' + statusOf(tv)[0]}>TV: {statusOf(tv)[1]}</span>
      {!boss ? null : tv.paired ? <button type="button" class="link" onClick={() => unpair(sel)}>Unpair this TV</button> : <button type="button" class="btn main" onClick={() => store.open({ kind: 'pair', n: sel })}>Set up this TV</button>}</div></section>
  <section key={sel}><h2>Guest</h2><div class="two">
    <Field id={'guest' + sel} label="Name on the TV" max={40} value={r.guest} onInput={v => set('guest', v)} placeholder="Empty shows the hotel name" />
    <Field id={'until' + sel} label="Staying until" type="date" value={r.until} onInput={v => set('until', v)} /></div>
    <Choice<Lang> label="Language on the TV" value={r.lang} options={LANGS} onPick={v => set('lang', v)} />
    <div id={'occasion' + sel} tabIndex={-1}><Choice<Occasion> label="A special stay" value={r.occasion} options={[['', 'No'], ['birthday', 'Birthday'], ['celebration', 'Celebration']]} onPick={v => set('occasion', v)} /></div>
    {r.occasion ? <p class="hintp">The TV says {r.occasion === 'birthday' ? '“Happy birthday,”' : '“Congratulations,”'} and the light throws sparks when it turns on.</p> : null}
    <Field id={'rmsg' + sel} label="Personal message" area max={160} value={r.message} onInput={v => set('message', v)} placeholder="Leave empty to use the hotel’s message" note="Shown as you write it. It isn’t translated." />
    <button type="button" class="btn" onClick={() => checkout(sel)}>Check out this room</button></section>
  {boss ? <><section key={'s' + sel}><h2>Background in this room</h2><ScenePick id={'up-' + sel} room value={r.scene} onPick={v => set('scene', v)} /></section>
  <section><h2>Room</h2><Field id={'label' + sel} label="Room name" max={18} value={r.label} onInput={v => set('label', v)} />{store.connected && store.rooms.length > 1 ? <button type="button" class="link danger" onClick={() => removeRoom(sel)}>Delete this room</button> : null}</section>
  {store.connected ? <AddRooms /> : null}</> : null}</>;
}
