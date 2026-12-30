import { useRef } from 'preact/hooks';
import { readPhoto, savePhoto } from '../data/media';
import { store, validContent } from '../data/store';
import type { Content } from '../data/types';
import { Icon } from '../ui/Icon';

export function Backup() {
  const input = useRef<HTMLInputElement>(null);
  const save = async () => {
    const c = store.content, refs = [...new Set([c.scene, c.logo, ...Object.values(c.rooms).map(r => r.scene), ...c.pages.flatMap(p => p.items.map(i => i.pic || ''))])].filter(v => v.startsWith('photo:')), photos: Record<string, string> = {};
    for (const v of refs) { const p = await readPhoto(v).catch(() => undefined); if (p) photos[v] = p; }
    // Guests' names stay out of the file, because files get e-mailed around.
    const rooms = Object.fromEntries(Object.entries(c.rooms).map(([k, r]) => [k, { ...r, guest: '', message: '', until: '', occasion: '' }]));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'hotel-tv', version: 1, content: { ...c, rooms }, photos })], { type: 'application/json' }));
    a.download = 'hotel-tv-setup.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const load = async (e: Event) => {
    const el = e.currentTarget as HTMLInputElement, f = el.files?.[0]; el.value = ''; if (!f) return;
    try {
      const x = JSON.parse(await f.text());
      if (x.app !== 'hotel-tv' || !validContent(x.content)) throw 0;
      for (const [k, v] of Object.entries(x.photos || {})) if (/^photo:[\w-]+$/.test(k) && /^data:image\/(jpeg|png);base64,/.test(String(v))) await savePhoto(String(v), k.slice(6));
      const mine = store.content.rooms; // the guests who are here now stay
      store.replace({ ...x.content, rooms: Object.fromEntries(Object.entries(mine).map(([k, r]) => [k, store.connected ? r : { ...r, ...x.content.rooms[k], guest: r.guest, message: r.message, until: r.until, occasion: r.occasion }])) } as Content);
      store.say('Loaded. Check the preview, then publish.');
    } catch { store.say('That isn’t a setup file from this app.'); }
  };
  return <section><h2>Copy this setup</h2><p class="hintp">Save the whole design as a file and load it on another computer or for another hotel. Guests’ names are left out.</p>
    <div class="row2"><button type="button" class="btn" onClick={save}><Icon n="download" w={1.8} />Save to a file</button><button type="button" class="btn" onClick={() => input.current?.click()}><Icon n="upload" w={1.8} />Load a file</button><input ref={input} id="loadfile" type="file" accept="application/json,.json" hidden onChange={load} /></div></section>;
}
