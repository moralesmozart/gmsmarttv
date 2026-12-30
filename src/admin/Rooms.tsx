import { useState } from 'preact/hooks';
import { roomList } from '../data/roomlist';
import { staff, store } from '../data/store';
import type { Content, Room } from '../data/types';
import { statusOf } from './Admin';
import { Field, Fold, ScenePick } from './ui';

const unpair = (n: number) => store.open({ kind: 'confirm', title: 'Unpair this TV?', text: `${store.live.rooms[n].label} goes back to first-time setup with a new code. The guest details and design stay saved.`, yes: 'Unpair TV', act: () => void store.unpair(n) });
const removeRoom = (n: number) => store.open({ kind: 'confirm', title: `Delete ${store.live.rooms[n].label}?`, text: 'Its guest details and requests are erased, and its TV is disconnected. This can’t be undone.', yes: 'Delete room', act: () => void staff!.run('remove_room', { p_n: n }, 'Room deleted') });

/** A new hotel starts with one room called "Room 1". The first name written takes its place. */
async function addRooms(list: string[]): Promise<boolean> {
  const done = list.length === 1 ? `${list[0]} added` : `${list.length} rooms added`, n = store.rooms[0], r = store.live.rooms[n];
  if (store.rooms.length === 1 && r.label === 'Room 1' && !r.guest && !store.tvs[n].paired && !list.includes('Room 1')) {
    if (!await staff!.run('save_room', { p_n: n, p_stay: r.stay, p_room: { ...r, label: list[0] } }, list.length === 1 ? done : '')) return false;
    list = list.slice(1); if (!list.length) return true;
  } else list = list.filter(l => !store.rooms.some(x => store.live.rooms[x].label === l));
  if (!list.length) { store.say('You already have those rooms.'); return true; }
  return staff!.run('add_rooms', { p_labels: list }, done);
}
export function AddRooms({ onDone }: { onDone?: () => void }) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), list = roomList(text);
  const add = async (e: Event) => { e.preventDefault(); if (!list.length || busy) return; setBusy(true); if (await addRooms(list)) { setText(''); onDone?.(); } setBusy(false); };
  return <form onSubmit={add}><Field id="addrooms" label="Room numbers or names" max={200} value={text} onInput={setText} placeholder="101-110, Suite Mar" note={list.length > 1 ? `${list.length} rooms, from ${list[0]} to ${list[list.length - 1]}` : 'Use a dash for a range and commas between names.'} />
    <button class="btn" disabled={!list.length || busy}>{list.length > 1 ? `Add ${list.length} rooms` : 'Add room'}</button></form>;
}

export function Rooms({ c, open, setOpen, setSel }: { c: Content; open: string; setOpen: (id: string) => void; setSel: (n: number) => void }) {
  const set = <K extends keyof Room>(n: number, k: K, v: Room[K]) => store.edit(k + n, d => { d.rooms[n][k] = v; }), [find, setFind] = useState(''), q = find.trim().toLowerCase();
  const list = store.rooms.filter(n => c.rooms[n] && (!q || c.rooms[n].label.toLowerCase().includes(q)));
  return <section><h2>Rooms and TVs</h2>
    {store.rooms.length > 8 ? <Field id="findtv" label="Find a room" value={find} onInput={setFind} /> : null}
    <ul class="folds">{list.map(n => { const tv = store.tvs[n], [k, t] = statusOf(tv), r = c.rooms[n]; return <Fold key={n} id={'tv' + n} title={r.label} side={<span class={'st ' + k}>{t}</span>} open={open === 'tv' + n} onOpen={o => { setOpen(o ? 'tv' + n : ''); if (o) setSel(n); }}>
      <Field id={'label' + n} label="Room name" max={18} value={r.label} onInput={v => set(n, 'label', v)} />
      <div class="field"><span class="lab">Background in this room</span><ScenePick id={'up-' + n} room value={r.scene} onPick={v => set(n, 'scene', v)} /></div>
      <div class="row2">{tv.paired ? <button type="button" class="btn" onClick={() => unpair(n)}>Unpair this TV</button> : <button type="button" class="btn main" onClick={() => store.open({ kind: 'pair', n })}>Set up this TV</button>}
        {store.connected && store.rooms.length > 1 ? <button type="button" class="link danger" onClick={() => removeRoom(n)}>Delete this room</button> : null}</div></Fold>; })}</ul>
    {store.connected ? <><h3>Add rooms</h3><AddRooms /></> : null}</section>;
}
