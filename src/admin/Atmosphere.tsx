import { useEffect, useRef } from 'preact/hooks';
import { audio } from '../audio/engine';
import { SCENES, sceneOf } from '../data/scenes';
import { store, validContent } from '../data/store';
import { readPhoto, savePhoto } from '../data/media';
import { fromHM, toHM } from '../data/time';
import type { Ambience, Content, Motion, Sound, SoundPack, Tune } from '../data/types';
import { ACCENTS } from '../tv/accent';
import { Icon } from '../ui/Icon';
import { Choice, Slider, Switch } from './ui';

type Mood = { name: string; scene: string; accent: string; sound: Partial<Sound>; motion: Motion };
const MOODS: Mood[] = [
  { name: 'Day by the sea', scene: 'auto', accent: '#fffaf4', sound: { pack: 'glass', tune: 'horizon', ambience: 'scene' }, motion: 'full' },
  { name: 'Mountain lodge', scene: 'high-valley', accent: '#9fe0d0', sound: { pack: 'wood', tune: 'bells', ambience: 'wind' }, motion: 'full' },
  { name: 'Desert evening', scene: 'warm-dunes', accent: '#ff9d7e', sound: { pack: 'breath', tune: 'lullaby', ambience: 'wind' }, motion: 'full' },
  { name: 'Quiet night', scene: 'moonlit-bay', accent: '#c4b5ff', sound: { pack: 'breath', tune: 'none', ambience: 'none' }, motion: 'calm' },
];

function Backup() {
  const input = useRef<HTMLInputElement>(null);
  const save = async () => {
    const c = store.content, refs = [...new Set([c.scene, c.logo, ...Object.values(c.rooms).map(r => r.scene)])].filter(v => v.startsWith('photo:')), photos: Record<string, string> = {};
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

export function Atmosphere({ c }: { c: Content }) {
  const s = c.sound, latest = useRef(s); latest.current = s;
  const e = (tag: string, f: (d: Content) => void) => store.edit(tag, f);
  const set = (p: Partial<Sound>) => e('snd' + Object.keys(p), d => { Object.assign(d.sound, p); });
  /** Admins hear every choice as they make it, even in quiet hours or with the TV sound off. */
  const hear = (p: Partial<Sound>, what: 'keys' | 'tune' | 'bed') => {
    const n = { ...latest.current, ...p, keys: true }; audio.unlock(); audio.volume(n.volume);
    setTimeout(() => {
      if (what === 'keys') [0, 1, 2].forEach(i => setTimeout(() => audio.cue(i < 2 ? 'move' : 'open', n, i, (i - 1) * .5), i * 190));
      if (what === 'tune') audio.tune(n.tune, n.pack);
      if (what === 'bed') { const k = n.ambience === 'scene' ? sceneOf(c.scene, 720).ambience : n.ambience; audio.ambience(k === 'none' ? null : k, n.ambienceVolume, .12); }
    }, audio.ready ? 0 : 120);
  };
  useEffect(() => () => audio.ambience(null, 0), []);
  const Play = (what: 'keys' | 'tune' | 'bed', label: string, disabled = false) => <button type="button" class="ib play" aria-label={label} title={label} disabled={disabled} onClick={() => hear({}, what)}><Icon n="sound" w={1.8} /></button>;
  const same = (m: Mood) => m.scene === c.scene && m.accent === c.accent && m.motion === c.motion && Object.entries(m.sound).every(([k, v]) => s[k as keyof Sound] === v);
  return <>
    <section><h2>Start from a mood</h2><div class="moods">{MOODS.map(m => <button type="button" key={m.name} class={same(m) ? 'on' : ''} aria-pressed={same(m)} onClick={() => { e('mood', d => { d.scene = m.scene; d.accent = m.accent; d.motion = m.motion; Object.assign(d.sound, m.sound); }); hear(m.sound, m.sound.tune === 'none' ? 'keys' : 'tune'); }}>
      <img src={(SCENES.find(x => x.id === m.scene) || SCENES[0]).src} alt="" /><i style={`background:${m.accent}`} /><span>{m.name}</span></button>)}</div>
      <p class="hintp">Sets the background, colour, sound and movement together. Change any of them below.</p></section>

    <section><h2>Colour of the light</h2><div class="dots" role="group" aria-label="Colour">{ACCENTS.map(([h, name]) => <button type="button" key={h} aria-label={name} title={name} aria-pressed={c.accent === h} class={c.accent === h ? 'on' : ''} style={`--c:${h}`} onClick={() => e('acc', d => { d.accent = h; })} />)}
      <label class={'own' + (ACCENTS.some(a => a[0] === c.accent) ? '' : ' on')} title="Your brand colour"><input type="color" aria-label="Your brand colour" value={c.accent} onInput={ev => { const v = ev.currentTarget.value; e('acc', d => { d.accent = v; }); }} /><span>Your own</span></label></div></section>

    <section><h2>Sound</h2>
      <Switch id="son" label="Sound on the TVs" note="Guests can always turn it off in their room" on={s.on} onChange={v => set({ on: v })} />
      <fieldset disabled={!s.on}>
        <Slider id="svol" label="Loudest the TV can be" value={s.volume} onInput={v => { set({ volume: v }); audio.volume(v); }} />
        <div class="withplay"><Choice<SoundPack> label="Character" value={s.pack} options={[['glass', 'Glass'], ['wood', 'Wood'], ['breath', 'Breath']]} onPick={v => { set({ pack: v }); hear({ pack: v }, 'keys'); }} />{Play('keys', 'Hear the keys')}</div>
        <Switch id="skeys" label="Soft notes on the remote’s keys" on={s.keys} onChange={v => set({ keys: v })} />
        <div class="withplay"><Choice<Tune> label="Tune when the TV turns on" value={s.tune} options={[['horizon', 'Horizon'], ['bells', 'Bells'], ['lullaby', 'Lullaby'], ['none', 'None']]} onPick={v => { set({ tune: v }); hear({ tune: v }, 'tune'); }} />{Play('tune', 'Hear the tune', s.tune === 'none')}</div>
        <div class="withplay"><Choice<Ambience> label="Behind the welcome screen" value={s.ambience} options={[['scene', 'Matches the view'], ['waves', 'Waves'], ['night', 'Night'], ['wind', 'Wind'], ['none', 'None']]} onPick={v => { set({ ambience: v }); hear({ ambience: v }, 'bed'); }} />{Play('bed', 'Hear the background', s.ambience === 'none')}</div>
        {s.ambience === 'none' ? null : <Slider id="avol" label="Background loudness" value={s.ambienceVolume} onInput={v => { set({ ambienceVolume: v }); hear({ ambienceVolume: v }, 'bed'); }} />}
        <p class="hintp">The background sound fades away after two minutes.</p></fieldset></section>

    <section><h2>Quiet hours</h2><Switch id="qon" label="Silent and dimmer at night" note="Every sound stops and the screen gets warmer" on={c.quiet.on} onChange={v => e('qo', d => { d.quiet.on = v; })} />
      {c.quiet.on ? <div class="span"><input type="time" aria-label="Quiet from" value={toHM(c.quiet.from)} onChange={ev => { const v = fromHM(ev.currentTarget.value); e('qf', d => { d.quiet.from = v; }); }} /><span>to</span><input type="time" aria-label="Quiet until" value={toHM(c.quiet.to)} onChange={ev => { const v = fromHM(ev.currentTarget.value); e('qt', d => { d.quiet.to = v; }); }} /></div> : null}</section>

    <section><h2>Movement</h2><Choice<Motion> label="On the TVs" value={c.motion} options={[['full', 'Alive'], ['calm', 'Calm'], ['still', 'Still']]} onPick={v => e('mot', d => { d.motion = v; })} />
      <p class="hintp">{c.motion === 'full' ? 'Moving water, clouds and mist, with depth as the guest moves.' : c.motion === 'calm' ? 'The picture moves, but the camera stays in place and there are no sparks.' : 'A still picture and quick changes. Best for old TVs.'}</p>
      <div class="field"><label for="rest">Show only the view after</label><select id="rest" value={String(c.rest)} onChange={ev => { const v = Number(ev.currentTarget.value); e('rest', d => { d.rest = v; }); }}>{[[1, '1 minute'], [3, '3 minutes'], [5, '5 minutes'], [10, '10 minutes'], [0, 'Never']].map(([v, t]) => <option key={v} value={String(v)}>{t}</option>)}</select><small>The text steps aside and the light shows how far the day has gone. It also protects the screen.</small></div></section>
    <Backup />
  </>;
}
