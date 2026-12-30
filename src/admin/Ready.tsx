// What a hotel still has to do before its first guest. It reads the hotel itself, so it is never out of date, and it goes away when all is done.
import { useState } from 'preact/hooks';
import { withPictures, suggestPicture } from '../data/places';
import { wifiOf } from '../data/ready';
import { staff, store } from '../data/store';
import type { Content, Page } from '../data/types';
import { Icon } from '../ui/Icon';
import type { Step } from './Guide';

/** A plain page about places, written before pages could have pictures. */
export const couldHavePictures = (p: Page) => p.kind === 'info' && p.items.length > 0 && !p.items.some(i => i.qr?.kind === 'wifi') && p.items.filter(i => suggestPicture(i.title)).length * 2 >= p.items.length;
const LATER = 'hotel-tv/server/later-';

export function Ready({ c, guide }: { c: Content; guide: (s?: Step | 'look-pages') => void }) {
  const [, hide] = useState(0), key = LATER + (staff?.hotel || 'demo');
  if (!store.connected) return null;
  if (c.fresh) return <section class="ready"><h2>Set up {c.hotel}</h2><p>A few short steps, about five minutes. You see the TV change as you go.</p><button type="button" class="btn main" onClick={() => guide()}>Continue the setup</button></section>;
  const wifi = wifiOf(c), later = (() => { try { return !!localStorage.getItem(key); } catch { return false; } })(), plain = c.pages.filter(couldHavePictures);
  const todo: [string, string, string, () => void][] = [];
  if (!store.rooms.some(n => store.tvs[n].paired)) todo.push(['play', 'Connect your first TV', 'It takes about a minute', () => guide('tv')]);
  if (wifi && !wifi.qr.ssid) todo.push(['wifi', 'Add your Wi-Fi', 'Guests join by pointing their phone', () => guide('wifi')]);
  const pics = () => { store.edit('pics', d => d.pages.filter(couldHavePictures).forEach(withPictures)); guide('look-pages'); };
  if (!todo.length && (!plain.length || later)) return null;
  return <section class="ready"><h2>{todo.length ? 'Still to do' : 'New: pages with pictures'}</h2><ul class="picks">{todo.map(([i, t, s, act]) => <li key={t}><button type="button" onClick={act}><i><Icon n={i} /></i><span><b>{t}</b><small>{s}</small></span><Icon n="right" w={2} /></button></li>)}
    {plain.length && !later ? <li><button type="button" onClick={pics}><i><Icon n="photo" /></i><span><b>Show {plain.map(p => p.title.en).join(' and ')} with pictures</b><small>Your words stay the same. Look first, then publish.</small></span><Icon n="right" w={2} /></button></li> : null}</ul>
    {plain.length && !later ? <button type="button" class="link" onClick={() => { try { localStorage.setItem(key, '1'); } catch {} hide(x => x + 1); }}>Not now</button> : null}</section>;
}
