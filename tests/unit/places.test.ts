import { describe, expect, it } from 'vitest';
import { factsOf, hoursIn, openAt, PICTURES, suggestPicture, walkIn, withPictures } from '../../src/data/places';
import { addReady, READY, readyPage, setWifi, wifiOf } from '../../src/data/ready';
import { sampleContent } from '../../src/data/sample';
import type { Page } from '../../src/data/types';
import { existsSync } from 'node:fs';

describe('opening hours, the way people write them', () => {
  it.each([
    ['07:00 to 10:30', [[420, 630]]], ['7am - 10pm', [[420, 1320]]], ['9 to 5pm', [[540, 1020]]], ['7 to 10pm', [[1140, 1320]]], ['12:00–15:00, 19:00–23:00', [[720, 900], [1140, 1380]]],
    ['18:00 a 01:00', [[1080, 60]]], ['7h às 10h30', [[420, 630]]], ['Dial 9', []], ['Table for 2 to 4', []], ['25:00 to 30:00', []], ['', []],
  ])('%s', (text, spans) => expect(hoursIn(text)).toEqual(spans));
  it('knows what is open, also after midnight', () => {
    expect(openAt([[1080, 60]], 30)).toEqual({ open: true, at: 60 }); expect(openAt([[1080, 60]], 700)).toEqual({ open: false, at: 1080, tomorrow: false }); expect(openAt([[420, 630]], 1200)).toEqual({ open: false, at: 420, tomorrow: true });
  });
  it('reads a walk, and nothing else in minutes', () => { expect(walkIn('8 min walk')).toBe(8); expect(walkIn('10 min a pie')).toBe(10); expect(walkIn('Ready in 30 minutes')).toBe(0); });
  it('uses a translation only when English says nothing', () => expect(factsOf({ id: 'x', title: { en: 'Bar' }, value: { en: 'Evenings', es: '18:00 a 23:00' }, text: { en: '' } }).spans).toEqual([[1080, 1380]]));
});
describe('pictures', () => {
  it('are all there', () => PICTURES.forEach(p => expect(existsSync('public/' + p.src.slice(2)), p.id).toBe(true)));
  it('are suggested by the name', () => { expect(suggestPicture({ en: 'Rooftop pool' })).toBe('pool'); expect(suggestPicture({ en: 'Parking' })).toBe(''); });
  it('never change a word of an older page', () => {
    const pg: Page = { id: 'p', kind: 'info', title: { en: 'Eat' }, intro: { en: 'Hi' }, items: [{ id: 'a', title: { en: 'Breakfast' }, value: { en: '7' }, text: { en: 'T', es: 'E' } }, { id: 'b', title: { en: 'Keys' }, value: { en: '' }, text: { en: '' } }] }, was = JSON.parse(JSON.stringify(pg));
    withPictures(pg); expect(pg.items[0].pic).toBe('breakfast'); expect(pg.items[1].pic).toBeUndefined(); delete pg.items[0].pic; expect({ ...pg, kind: 'info' }).toEqual(was);
  });
});
describe('ready-made pages', () => {
  it('come with a button, and never share their contents', () => { const c = sampleContent(), n = c.options.length, id = addReady(c, 'spa'); expect(c.options[n].page).toBe(id); c.pages[c.pages.length - 1].items[0].title.en = 'X'; expect(readyPage('spa', 'q').items[0].title.en).toBe('Pool'); });
  it('have hours the TV understands', () => { for (const r of READY) if (r.page.kind === 'places') for (const i of readyPage(r.key, 'q').items) { const f = factsOf(i); expect(f.spans.length + f.walk, i.title.en).toBeGreaterThan(0); for (const l of ['es', 'pt'] as const) expect(hoursIn(i.value[l] || ''), i.title.en + l).toEqual(hoursIn(i.value.en)); } });
  it('keep the Wi-Fi in one place', () => { const c = sampleContent(); setWifi(c, 'A', 'b'); expect(wifiOf(c)!.qr).toEqual({ kind: 'wifi', ssid: 'A', pass: 'b' }); c.pages = []; setWifi(c, 'C', ''); expect(wifiOf(c)!.qr.ssid).toBe('C'); });
});
