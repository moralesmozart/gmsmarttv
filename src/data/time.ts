import type { Content, Lang, Notice, Prefs } from './types';

export const minuteOf = (d: Date) => d.getHours() * 60 + d.getMinutes();
/** True when the minute falls in the span. Spans can cross midnight. */
export const within = (m: number, from: number, to: number) => from === to ? true : from < to ? m >= from && m < to : m >= from || m < to;
export const isQuiet = (c: Content, m: number) => c.quiet.on && within(m, c.quiet.from, c.quiet.to);
export const isNight = (c: Content, p: Prefs, m: number) => p.night === 'on' || (p.night !== 'off' && isQuiet(c, m));
export const noticesAt = (list: Notice[], m: number) => list.filter(n => n.text.en.trim() && within(m, n.from, n.to));

export const toHM = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const fromHM = (s: string) => { const [h, m] = s.split(':').map(Number); return (h * 60 + m) || 0; };

export const isoDay = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-');
export const dayPlus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
const LOCALE: Record<Lang, string> = { en: 'en-GB', es: 'es-ES', pt: 'pt-BR' };
export const fmtDate = (d: Date, l: Lang) => d.toLocaleDateString(LOCALE[l], { weekday: 'long', day: 'numeric', month: 'long' });
export const fmtTime = (d: Date) => toHM(minuteOf(d));
export const parseDay = (s: string) => { const [y, m, d] = s.split('-').map(Number); return y ? new Date(y, m - 1, d) : null; };
