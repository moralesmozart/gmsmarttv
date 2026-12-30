// A page with pictures: one place at a time fills the screen, and the line of light becomes its day, or the walk to it.
import { useEffect, useRef, useState } from 'preact/hooks';
import { photoUrl } from '../data/media';
import { factsOf, openAt, pictureOf, type Facts } from '../data/places';
import { toHM } from '../data/time';
import type { Item, Page } from '../data/types';

export const LEFT = 110, WIDE = 1700;
const DAWN = 300; // the line starts at five in the morning, so an evening that ends after midnight stays in one piece
export const x24 = (m: number) => LEFT + ((m - DAWN + 1440) % 1440) / 1440 * WIDE;
export const shotOf = (t?: Item) => !t?.pic ? '' : t.pic.startsWith('photo:') ? photoUrl(t.pic) : pictureOf(t.pic)?.src || '';

export interface Line {
  /** Where the light rests. Without hours or a walk it stays over the button. */
  sun?: number;
  walk: number; bars: [number, number][]; labels: [number, string][]; marks: number[];
}
export function lineOf(pg: Page, item: Item, minute: number, hotel: string): Line {
  const f = factsOf(item);
  if (f.walk) {
    const far = Math.max(...pg.items.map(t => factsOf(t).walk)) * 1.12, at = (m: number) => LEFT + m / far * WIDE;
    return { sun: at(f.walk), walk: f.walk, bars: [[LEFT, at(f.walk)]], labels: [[LEFT, hotel], [at(f.walk), f.walk + ' min']], marks: [LEFT, ...pg.items.map(t => factsOf(t).walk).filter(w => w && w !== f.walk).map(at)] };
  }
  if (f.always) return { sun: x24(minute), walk: 0, bars: [[LEFT, LEFT + WIDE]], labels: [], marks: [] };
  const bars: [number, number][] = [], labels: [number, string][] = [];
  for (const [a, b] of f.spans) {
    const p = x24(a), q = b === DAWN ? LEFT + WIDE : x24(b);
    if (p < q) bars.push([p, q]); else bars.push([p, LEFT + WIDE], [LEFT, q]);
    labels.push([p, toHM(a)], [q, toHM(b)]);
  }
  labels.sort((p, q) => p[0] - q[0]);
  for (let i = 1; i < labels.length; i++) labels[i][0] = Math.max(labels[i][0], labels[i - 1][0] + 118); // times never sit on top of each other
  return { sun: f.spans.length ? x24(minute) : undefined, walk: 0, bars, labels, marks: [] };
}
/** What the guest wants to know first: is it open, or how far is it? */
export function statusOf(f: Facts, minute: number, s: (k: 'openNow' | 'opens' | 'opensTomorrow' | 'always' | 'walk', x?: Record<string, string>) => string, value: string): { text: string; open?: boolean } {
  if (f.always) return { text: s('always'), open: true };
  if (f.walk) return { text: s('walk', { m: String(f.walk) }) };
  if (!f.spans.length) return { text: value };
  const n = openAt(f.spans, minute), t = toHM(n.at!);
  return n.open ? { text: s('openNow', { t }), open: true } : { text: s(n.tomorrow ? 'opensTomorrow' : 'opens', { t }), open: false };
}

/** The full pictures. The next one appears only when it has loaded, so a slow TV never shows a hole. */
export function Shots({ src, dir, on }: { src: string; dir: number; on: boolean }) {
  const [pics, set] = useState<{ src: string; dir: number; id: number }[]>([]), id = useRef(0), way = useRef(dir); way.current = dir;
  useEffect(() => {
    if (!src || pics[pics.length - 1]?.src === src) return;
    let off = false, t = 0; const im = new Image();
    im.onload = () => { if (off) return; set(p => [...p.slice(-1), { src, dir: way.current, id: ++id.current }]); t = window.setTimeout(() => set(p => p.slice(-1)), 1300); };
    im.onerror = () => { if (!off) set([]); }; // the hotel's own background shows instead
    im.src = src; return () => { off = true; clearTimeout(t); };
  }, [src]);
  const shown = !!src && on && pics.length > 0;
  return <div class={'shots' + (shown ? ' in' : '')} aria-hidden="true">{pics.map((p, i) => <div key={p.id} class={i || id.current > 1 ? 'shot new' : 'shot'} style={`--from:${p.dir * 90}px`}><img src={p.src} alt="" /></div>)}</div>;
}
