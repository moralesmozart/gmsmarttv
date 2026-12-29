import type { Content, Room } from '../data/types';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export type Design = Omit<Content, 'rooms' | 'rev'>;
export const designOf = (c: Content): Design => { const { rooms: _r, rev: _v, ...d } = c; return d; };

/**
 * Somebody else changed the hotel while this person was editing. Keeps what this person changed, and takes everything else from the hotel.
 * A room whose guest has left always comes from the hotel, so an old draft never brings a past guest back.
 */
export function rebase(draft: Content, was: Content, now: Content): { draft: Content; clash: boolean } {
  let clash = false;
  const pick = (d: unknown, w: unknown, n: unknown) => { if (same(d, w)) return n; if (!same(w, n) && !same(d, n)) clash = true; return d; };
  const out: any = { ...now };
  for (const k of Object.keys({ ...designOf(now), ...designOf(draft) })) out[k] = pick((draft as any)[k], (was as any)[k], (now as any)[k]);
  out.rooms = {};
  for (const [n, x] of Object.entries(now.rooms)) {
    const d = draft.rooms[Number(n)], w = was.rooms[Number(n)];
    out.rooms[n] = !d || !w || w.stay !== x.stay ? x : Object.fromEntries(Object.keys(x).map(k => [k, pick(d[k as keyof Room], w[k as keyof Room], x[k as keyof Room])]));
  }
  return { draft: out, clash };
}
