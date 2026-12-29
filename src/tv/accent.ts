export const ACCENTS: [string, string][] = [['#fffaf4', 'Warm white'], ['#ffd9a0', 'Candle'], ['#ff9d7e', 'Coral'], ['#9fe0d0', 'Sea glass'], ['#c4b5ff', 'Lavender'], ['#1f6f6b', 'Deep green']];
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) || 0);
const lum = (c: number[]) => { const [r, g, b] = c.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; };
/** The hotel's colour lights the focused button. The text on it is picked so it can always be read. */
export function accentVars(hex: string) {
  const ok = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#fffaf4', c = rgb(ok), l = lum(c);
  const dark = (l + .05) / (lum([29, 28, 66]) + .05), light = 1.05 / (l + .05);
  const halo = ok.toLowerCase() === '#fffaf4' ? [255, 210, 170] : c.map(x => Math.min(255, x + 40));
  return `--plate:${ok};--onplate:${dark >= light ? '#1d1c42' : '#fff'};--halo:${halo.join(',')};`;
}
