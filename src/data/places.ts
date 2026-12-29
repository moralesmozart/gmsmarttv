// What a guest can learn from the few words a hotel already writes: "07:00 to 10:30" becomes "Open now", and "8 min walk" becomes a walk along the line.
import type { Item, Page, Text } from './types';

export interface Picture { id: string; name: string; src: string; /** Words that suggest this picture for an item. */ words: RegExp; ambience: 'waves' | 'night' | 'wind' }
const p = (id: string, name: string, words: RegExp, ambience: Picture['ambience'] = 'waves'): Picture => ({ id, name, words, ambience, src: `./places/${id}.jpg` });
export const PICTURES: Picture[] = [
  p('breakfast', 'Breakfast', /breakfast|brunch|coffee|caf[eé]|desayuno|cafeter/i),
  p('dinner', 'Dinner', /restaurant|dinner|lunch|dining|grill|kitchen|cena|almuerzo|comida|jantar|almo[cç]o/i, 'night'),
  p('bar', 'Drinks', /\bbar\b|cocktail|drinks|lounge|wine|c[oó]ctel|copas|vinho|vino/i, 'night'),
  p('room-service', 'Room service', /room service|servicio de hab|servi[cç]o de quarto/i, 'night'),
  p('pool', 'Pool', /pool|piscina|swim|beach|playa|praia/i),
  p('spa', 'Spa', /\bspa\b|massage|sauna|wellness|masaje|massagem|hammam/i),
  p('harbour', 'Harbour', /harbou?r|port\b|marina|boat|sail|ferry|puerto|porto|barco/i),
  p('market', 'Market', /market|fruit|shop|mercado|feira|tienda/i),
  p('lighthouse', 'Lighthouse', /lighthouse|faro\b|farol|viewpoint|cliff|mirador|mirante/i, 'night'),
];
export const pictureOf = (id?: string) => PICTURES.find(x => x.id === id);
export const suggestPicture = (t: Text) => PICTURES.find(x => x.words.test(t.en) || x.words.test(t.es || '') || x.words.test(t.pt || ''))?.id || '';

export type Span = [number, number]; // minutes from midnight. The end can be smaller than the start: it closes after midnight.
const HOUR = '(\\d{1,2})(?:\\s*[:.h]\\s*(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.|h(?:rs?)?)?';
// No lookbehind here: iPhones only understand it since 2023.
const SPANS = new RegExp(`(?:^|[^\\d:.])${HOUR}\\s*(?:-|–|—|to|until|till|a|às|as|até|hasta|y|e)\\s*(?:las\\s+)?${HOUR}(?![\\d:])`, 'gi');
const minutes = (h: string, m = '', half = '') => { let x = Number(h); if (x > 24 || Number(m) > 59) return NaN; const f = half[0]?.toLowerCase(); if (f === 'p' && x < 12) x += 12; if (f === 'a' && x === 12) x = 0; return (x * 60 + Number(m)) % 1440; };
/** Opening hours written the way people write them. Several in one text are fine: "12:00 to 15:00, 19:00 to 23:00". */
export function hoursIn(text: string): Span[] {
  const out: Span[] = [];
  SPANS.lastIndex = 0;
  for (let m = SPANS.exec(text); m; m = SPANS.exec(text)) { // not matchAll: old TVs don't have it
    if (![m[2], m[3], m[5], m[6]].some(Boolean)) continue; // "2 to 4" could be people
    const half = m[3] || (/^[ap]/i.test(m[6] || '') ? (Number(m[1]) > Number(m[4]) && Number(m[1]) < 12 ? 'am' : m[6]) : ''); // "7 to 10pm" is an evening, "9 to 5pm" a day
    const a = minutes(m[1], m[2], half), b = minutes(m[4], m[5], m[6]);
    if (!isNaN(a) && !isNaN(b) && a !== b) out.push([a, b]);
  }
  return out.slice(0, 3);
}
/** Minutes on foot, when the text says so. */
export function walkIn(text: string): number {
  const m = /(\d{1,3})\s*(?:-|\s)?\s*min\w*\b(.*)/i.exec(text);
  return m && /walk|foot|stroll|loop|a pie|a pé|andando|caminando|caminhando|paseo/i.test(m[2]) ? Math.min(180, Number(m[1])) : 0;
}
const ANY = /^(always open|open 24|24 ?h|24 hours|siempre abiert|24 horas|sempre abert)/i;

export type Now = { open: boolean; /** The minute it closes, or opens next. */ at?: number; tomorrow?: boolean };
export function openAt(spans: Span[], m: number): Now {
  for (const [a, b] of spans) if (a < b ? m >= a && m < b : m >= a || m < b) return { open: true, at: b };
  const starts = spans.map(s => s[0]).sort((a, b) => a - b), next = starts.find(a => a > m);
  return { open: false, at: next ?? starts[0], tomorrow: next === undefined };
}
export interface Facts { spans: Span[]; walk: number; always: boolean }
/** English decides, because every item has it. A translation helps when the English says nothing useful. */
export function factsOf(t: Item): Facts {
  const all = [t.value.en, t.value.es, t.value.pt].filter(Boolean) as string[];
  const spans = all.map(hoursIn).find(x => x.length) || [];
  return { spans, walk: spans.length ? 0 : all.map(walkIn).find(Boolean) || 0, always: all.some(x => ANY.test(x.trim())) };
}
/** Turns a plain page into one with pictures. Every word stays as it was. */
export function withPictures(pg: Page) {
  pg.kind = 'places';
  const used = new Set<string>();
  for (const t of pg.items) { if (!t.pic) { const s = suggestPicture(t.title); if (s && !used.has(s)) t.pic = s; } if (t.pic) used.add(t.pic); }
}
