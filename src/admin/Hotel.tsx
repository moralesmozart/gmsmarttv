import { photoUrl } from '../data/media';
import { store } from '../data/store';
import type { Content } from '../data/types';
import { Backup } from './Backup';
import type { Step } from './Guide';
import { People } from './People';
import { Rooms } from './Rooms';
import { Field, IconBtn, useUpload } from './ui';

export function Logo({ c }: { c: Content }) {
  const e = (v: string) => store.edit('logo', d => { d.logo = v; }), up = useUpload('logo', e), src = c.logo && photoUrl(c.logo);
  return <div class="field"><span class="lab">Logo</span><div class="logo">{src ? <img src={src} alt="Your logo" /> : null}<button type="button" class="btn" disabled={up.busy} onClick={up.open}>{c.logo ? 'Change' : 'Add a logo'}</button>{c.logo ? <IconBtn n="trash" label="Remove logo" onClick={() => e('')} /> : null}{up.field('up-logo')}</div><small>Shown instead of the name. A light logo works best.</small></div>;
}
export const HotelName = ({ c }: { c: Content }) => <Field id="hotel" label="Hotel name" max={32} value={c.hotel} onInput={v => store.edit('hotel', d => { d.hotel = v; })} />;

export function Hotel({ c, open, setOpen, setSel, guide }: { c: Content; open: string; setOpen: (id: string) => void; setSel: (n: number) => void; guide: (s?: Step | 'look-pages') => void }) {
  return <><section><h2>Your hotel</h2><div class="two"><HotelName c={c} /><Logo c={c} /></div></section>
    <Rooms c={c} open={open} setOpen={setOpen} setSel={setSel} />
    {store.connected ? <People /> : null}
    <section><h2>Guided setup</h2><p class="hintp">Name, look, welcome, Wi-Fi and pages, one question at a time. Everything you have already written stays.</p><button type="button" class="btn" onClick={() => guide()}>Open the guided setup</button></section>
    <Backup /></>;
}
