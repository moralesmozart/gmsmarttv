import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { LANGS } from '../data/i18n';
import { photoUrl, resize, savePhoto } from '../data/media';
import { PICTURES } from '../data/places';
import { SCENES } from '../data/scenes';
import { store } from '../data/store';
import type { Lang, Text } from '../data/types';
import { Icon } from '../ui/Icon';

export const focusOn = (id: string) => setTimeout(() => { const e = document.getElementById(id); if (e) { e.scrollIntoView({ block: 'center', behavior: 'smooth' }); e.focus({ preventScroll: true }); } }, 80);
export const move = <T,>(a: T[], i: number, d: number) => { const [x] = a.splice(i, 1); a.splice(i + d, 0, x); };

interface FieldProps { id: string; label: string; value: string; onInput: (v: string) => void; max?: number; area?: boolean; note?: ComponentChildren; placeholder?: string; type?: "text" | "date"; lang?: Lang }
export function Field({ id, label, value, onInput, max = 60, area, note, placeholder, type = 'text', lang }: FieldProps) {
  return <div class="field"><label for={id}>{label}</label>{value.length > max * .8 && type === 'text' ? <small class="count">{value.length} of {max}</small> : null}
    {area ? <textarea id={id} rows={3} maxLength={max} lang={lang} placeholder={placeholder} value={value} onInput={e => onInput(e.currentTarget.value)} />
      : <input id={id} type={type as "text"} lang={lang} maxLength={type === 'text' ? max : undefined} placeholder={placeholder} value={value} onInput={e => onInput(e.currentTarget.value)} autocomplete="off" />}
    {note ? <small>{note}</small> : null}</div>;
}
/** For text that exists in each language. An empty translation shows the English in grey, because that is what the guest will see. */
export const inLang = (t: Text, l: Lang, empty = '') => ({ value: t[l] || '', placeholder: l === 'en' ? empty : t.en || empty, lang: l });
export const setText = (t: Text, l: Lang, v: string) => { if (l === 'en' || v) t[l] = v; else delete t[l]; };

export function LangBar({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return <div class="langbar"><span id="lb"><Icon n="globe" w={1.8} />Writing in</span><div class="chips sm" role="group" aria-labelledby="lb">
    {LANGS.map(([l, name]) => <button type="button" key={l} class={l === lang ? 'on' : ''} aria-pressed={l === lang} onClick={() => setLang(l)}>{name}</button>)}</div></div>;
}
export const IconBtn = ({ n, label, disabled, onClick }: { n: string; label: string; disabled?: boolean; onClick: () => void }) => <button type="button" class="ib" aria-label={label} title={label} disabled={disabled} onClick={onClick}><Icon n={n} w={1.8} /></button>;
export const Switch = ({ id, label, note, on, onChange }: { id: string; label: string; note?: string; on: boolean; onChange: (v: boolean) => void }) =>
  <label class="switch" for={id}><span><b>{label}</b>{note ? <small>{note}</small> : null}</span><input id={id} type="checkbox" role="switch" checked={on} onChange={e => onChange(e.currentTarget.checked)} /></label>;
export function Choice<T extends string>({ label, value, options, onPick, disabled }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void; disabled?: boolean }) {
  return <div class="field"><span class="lab">{label}</span><div class="chips sm" role="group" aria-label={label}>{options.map(([v, t]) => <button type="button" key={v} disabled={disabled} class={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onPick(v)}>{t}</button>)}</div></div>;
}
export const Slider = ({ id, label, value, onInput, disabled }: { id: string; label: string; value: number; onInput: (v: number) => void; disabled?: boolean }) =>
  <div class="field"><label for={id}>{label} <span class="num">{value}%</span></label><input id={id} type="range" min="0" max="100" step="5" value={value} disabled={disabled} style={`--v:${value}%`} onInput={e => onInput(Number(e.currentTarget.value))} /></div>;

export function useUpload(kind: 'background' | 'logo', onDone: (v: string) => void) {
  const input = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false);
  const change = async (e: Event) => {
    const el = e.currentTarget as HTMLInputElement, f = el.files?.[0]; el.value = ''; if (!f) return;
    setBusy(true);
    let data = '';
    try { data = await resize(f, kind); } catch { store.say('Couldn’t read that picture. Try a JPG or PNG.'); }
    if (data) try { onDone(await savePhoto(data)); } catch { store.say('This browser didn’t let us save the picture.'); }
    setBusy(false);
  };
  return { busy, open: () => input.current?.click(), field: (id: string) => <input ref={input} id={id} type="file" accept="image/*" hidden onChange={change} /> };
}
/** Buttons for a few rooms, a list for many. Zero stands for every room. */
export function RoomPick({ label, value, rooms, name, onPick, cls = '' }: { label: string; value: number; rooms: number[]; name: (n: number) => string; onPick: (n: number) => void; cls?: string }) {
  if (rooms.length > 8) return <select class={'roompick ' + cls} aria-label={label} value={String(value)} onChange={e => onPick(Number(e.currentTarget.value))}>{rooms.map(n => <option key={n} value={String(n)}>{name(n)}</option>)}</select>;
  return <div class={'chips ' + cls} role="group" aria-label={label}>{rooms.map(n => <button type="button" key={n} class={n === value ? 'on' : ''} aria-pressed={n === value} onClick={() => onPick(n)}>{name(n)}</button>)}</div>;
}
export function ScenePick({ id, value, onPick, room }: { id: string; value: string; onPick: (v: string) => void; room?: boolean }) {
  const up = useUpload('background', onPick), own = value.startsWith('photo:') ? photoUrl(value) : '';
  const B = (v: string, name: string, src: string, c = '') => <button type="button" key={v || 'same'} class={`scene ${c} ${value === v ? 'on' : ''}`} aria-pressed={value === v} onClick={() => onPick(v)}>{src ? <img src={src} alt="" loading="lazy" /> : <i class="quad">{c === 'day' ? ['first-light', 'clear-day', 'last-light', 'moonlit-bay'].map(x => <img key={x} src={`./scenes/${x}.jpg`} alt="" />) : null}</i>}<span>{name}</span></button>;
  return <div class="scenes" role="group" aria-label="Background">
    {room ? B('', 'Same as hotel', '', 'same') : null}{B('auto', 'Follows the day', '', 'day')}
    {SCENES.map(s => B(s.id, s.name, s.src))}{own ? B(value, 'Your photo', own) : null}
    <button type="button" class="scene up" disabled={up.busy} onClick={up.open}><Icon n="photo" /><span>{up.busy ? 'Saving' : own ? 'Change photo' : 'Your photo'}</span></button>{up.field(id)}</div>;
}

/** One row of a list. Only the row being edited is open, so a long list stays easy to scan. */
export function Fold({ id, lead, title, sub, side, open, onOpen, cls = '', children }: { id: string; lead?: ComponentChildren; title: string; sub?: string; side?: ComponentChildren; open: boolean; onOpen: (open: boolean) => void; cls?: string; children: ComponentChildren }) {
  return <li class={'fold ' + cls + (open ? ' open' : '')} id={'row-' + id}><button type="button" class="fhead" aria-expanded={open} onClick={() => onOpen(!open)}>{lead ? <i class="lead">{lead}</i> : null}<span><b>{title}</b>{sub ? <small>{sub}</small> : null}</span>{side}<Icon n="down" w={2} /></button>
    {open ? <div class="fbody">{children}</div> : null}</li>;
}
/** Choices that most hotels never need, one press away. */
export function More({ label, children }: { label: string; children: ComponentChildren }) {
  const [open, set] = useState(false);
  return <div class={'more' + (open ? ' open' : '')}><button type="button" class="link" aria-expanded={open} onClick={() => set(!open)}>{label}<Icon n="down" w={2} /></button>{open ? <div class="morein">{children}</div> : null}</div>;
}
export function PicPick({ id, value, onPick }: { id: string; value: string; onPick: (v: string) => void }) {
  const first = useRef(value).current; // the chosen one comes first, but nothing jumps while choosing
  const up = useUpload('background', onPick), own = value.startsWith('photo:') ? photoUrl(value) : '';
  const B = (v: string, name: string, src: string) => <button type="button" key={v || 'none'} class={'scene' + (v ? '' : ' same') + (value === v ? ' on' : '')} aria-pressed={value === v} onClick={() => onPick(v)}>{src ? <img src={src} alt="" loading="lazy" /> : null}<span>{name}</span></button>;
  return <div class="field"><span class="lab">Picture</span><div class="strip2" role="group" aria-label="Picture">
    <button type="button" class="scene up" disabled={up.busy} onClick={up.open}><Icon n="photo" /><span>{up.busy ? 'Saving' : own ? 'Change photo' : 'Your photo'}</span></button>{up.field(id)}
    {own ? B(value, 'Your photo', own) : null}{[...PICTURES].sort((a, b) => Number(b.id === first) - Number(a.id === first)).map(p => B(p.id, p.name, p.src))}{B('', 'No picture', '')}</div></div>;
}
const phone = matchMedia('(max-width: 980px)');
/** True when the preview and the fields share one column. */
export function useSmall() { const [v, set] = useState(phone.matches); useEffect(() => { const f = () => set(phone.matches); phone.addEventListener?.('change', f); return () => phone.removeEventListener?.('change', f); }, []); return v; }
