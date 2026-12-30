import { describe, expect, it } from 'vitest';
import { greetingKey, say, tr } from '../../src/data/i18n';
import { sampleContent } from '../../src/data/sample';
import { sceneAt } from '../../src/data/scenes';
import { fromHM, isNight, isQuiet, noticesAt, toHM, within } from '../../src/data/time';
import { same } from '../../src/data/base';
import { accentVars } from '../../src/tv/accent';

describe('hours', () => {
  it('handles spans that cross midnight', () => {
    expect(within(1400, 1380, 420)).toBe(true); expect(within(100, 1380, 420)).toBe(true);
    expect(within(420, 1380, 420)).toBe(false); expect(within(700, 1380, 420)).toBe(false);
  });
  it('treats equal hours as all day', () => expect(within(5, 0, 0)).toBe(true));
  it('round-trips', () => { expect(toHM(fromHM('07:05'))).toBe('07:05'); expect(fromHM('')).toBe(0); });
  it('lets the guest override the night light but not the silence', () => {
    const c = sampleContent();
    expect(isQuiet(c, 1400)).toBe(true); expect(isNight(c, {}, 1400)).toBe(true);
    expect(isNight(c, { night: 'off' }, 1400)).toBe(false); expect(isNight(c, { night: 'on' }, 700)).toBe(true);
  });
  it('shows one notice at a time through the sample day', () => {
    const c = sampleContent();
    expect(noticesAt(c.notices, 420).map(n => n.id)).toEqual(['n1']); expect(noticesAt(c.notices, 1200).map(n => n.id)).toEqual(['n3']); expect(noticesAt(c.notices, 1430)).toEqual([]);
  });
  it('follows the day', () => expect([7, 12, 19, 23, 3].map(h => sceneAt(h * 60))).toEqual(['first-light', 'clear-day', 'last-light', 'moonlit-bay', 'moonlit-bay']));
});
describe('languages', () => {
  it('falls back to English', () => { expect(tr({ en: 'Pool', es: ' ' }, 'es')).toBe('Pool'); expect(tr({ en: 'Pool', es: 'Piscina' }, 'es')).toBe('Piscina'); });
  it('fills in names', () => expect(say('pt', 'locked', { h: 'X' })).toBe('Esta TV fica com X'));
  it('greets by the hour', () => expect([6, 13, 20, 2].map(h => greetingKey(h * 60))).toEqual(['morning', 'afternoon', 'evening', 'evening']));
  it('has every sample text in three languages, unless it is the same word', () => {
    for (const p of sampleContent().pages) for (const i of p.items) { expect(i.text.es, i.title.en).toBeTruthy(); expect(i.text.pt, i.title.en).toBeTruthy(); }
  });
});
it('keeps the text on the button readable on any brand colour', () => {
  expect(accentVars('#ffd9a0')).toContain('--onplate:#1d1c42'); expect(accentVars('#1f6f6b')).toContain('--onplate:#fff'); expect(accentVars('red;x')).toContain('--plate:#fffaf4');
});
it('sees the same content in any order, and every real change', () => {
  expect(same({ a: 1, b: [{ x: 1, y: 2 }] }, { b: [{ y: 2, x: 1 }], a: 1 })).toBe(true); expect(same({ a: undefined }, {})).toBe(true);
  expect(same({ a: [1, 2] }, { a: [2, 1] })).toBe(false); expect(same({ a: [] }, { a: {} })).toBe(false); expect(same({ a: null }, { a: {} })).toBe(false); expect(same({ a: 1 }, { a: 1, b: 0 })).toBe(false);
});
