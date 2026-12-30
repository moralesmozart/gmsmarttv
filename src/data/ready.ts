// Ready-made pages, so nobody starts from an empty one. They only hold what is true for any hotel: each one adds its own words.
import { txt as t } from './i18n';
import { newId } from './sample';
import type { Content, Item, Option, Page, Text } from './types';

type Row = Omit<Item, 'id'>;
interface Ready { key: string; name: string; note: string; icon: string; label: Text; hint: Text; page: Omit<Page, 'id' | 'items'> & { items: Row[] } }
const none = { en: '' };
const row = (title: Text, value: Text = none, x: Partial<Row> = {}): Row => ({ title, value, text: { en: '' }, ...x });

export const READY: Ready[] = [
  { key: 'food', name: 'Restaurant and bar', note: 'Pictures and opening hours', icon: 'dining', label: t('Food & drink', 'Comer y beber', 'Comida'), hint: t('See what is open', 'Mira qué está abierto', 'Veja o que está aberto'),
    page: { kind: 'places', title: t('Food & drink', 'Comer y beber', 'Comida'), intro: { en: '' }, items: [
      row(t('Breakfast', 'Desayuno', 'Café da manhã'), t('07:00 to 10:30', '07:00 a 10:30', '7h às 10h30'), { pic: 'breakfast' }), row(t('Restaurant', 'Restaurante', 'Restaurante'), t('19:00 to 23:00', '19:00 a 23:00', '19h às 23h'), { pic: 'dinner', book: true }),
      row(t('Bar'), t('18:00 to 00:00', '18:00 a 00:00', '18h às 0h'), { pic: 'bar' })] } },
  { key: 'spa', name: 'Pool and spa', note: 'Pictures and opening hours', icon: 'spa', label: t('Pool & spa', 'Piscina y spa', 'Piscina e spa'), hint: t('Opening hours', 'Horarios', 'Horários'),
    page: { kind: 'places', title: t('Pool & spa', 'Piscina y spa', 'Piscina e spa'), intro: { en: '' }, items: [
      row(t('Pool', 'Piscina', 'Piscina'), t('09:00 to 20:00', '09:00 a 20:00', '9h às 20h'), { pic: 'pool' }), row(t('Spa'), t('10:00 to 20:00', '10:00 a 20:00', '10h às 20h'), { pic: 'spa', book: true })] } },
  { key: 'tips', name: 'Local tips', note: 'Places nearby, with the walk', icon: 'map', label: t('Around you', 'Alrededores', 'Passeios'), hint: t('Places our team loves', 'Lugares que nos gustan', 'Lugares que amamos'),
    page: { kind: 'places', title: t('Around you', 'Alrededores', 'Passeios'), intro: { en: '' }, items: [
      row(t('A place we love', 'Un lugar que nos gusta', 'Um lugar que amamos'), t('10 min walk', '10 min a pie', '10 min a pé'), { pic: 'harbour' })] } },
  { key: 'ask', name: 'Ask reception', note: 'Towels, cleaning, a taxi', icon: 'bell', label: t('Ask for', 'Pedir', 'Pedir'), hint: t('Towels, cleaning, a taxi', 'Toallas, limpieza, taxi', 'Toalhas, limpeza, táxi'),
    page: { kind: 'requests', title: t('Ask for', 'Pedir', 'Pedir'), intro: t('Press OK and reception gets it at once.', 'Pulsa OK y recepción lo recibe al momento.', 'Aperte OK e a recepção recebe na hora.'), items: [
      row(t('Fresh towels', 'Toallas limpias', 'Toalhas limpas')), row(t('Clean my room', 'Limpiar la habitación', 'Limpar o quarto')), row(t('A taxi', 'Un taxi', 'Um táxi'))] } },
  { key: 'wifi', name: 'Wi-Fi', note: 'Guests join with their camera', icon: 'wifi', label: t('Wi-Fi'), hint: t('Join with your camera', 'Conéctate con la cámara', 'Conecte com a câmera'),
    page: { kind: 'info', title: t('Wi-Fi'), intro: { en: '' }, items: [row(t('Join the Wi-Fi', 'Conéctate', 'Conectar'), none, { qr: { kind: 'wifi', ssid: '', pass: '' } })] } },
  { key: 'info', name: 'Something else', note: 'A simple list you fill in', icon: 'sun', label: { en: 'New button' }, hint: { en: '' },
    page: { kind: 'info', title: { en: 'New page' }, intro: { en: '' }, items: [row({ en: 'First item' })] } },
];
const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
export const readyPage = (key: string, id: string): Page => { const r = copy(READY.find(x => x.key === key)!.page); return { ...r, id, items: r.items.map((i, k) => ({ ...i, id: 'i' + (k + 1) })) }; };
export const readyOption = (key: string, id: string, page: string): Option => { const r = copy(READY.find(x => x.key === key)!); return { id, icon: r.icon, label: r.label, hint: r.hint, page }; };
/** Adds a ready page together with the button that opens it. Returns the page's id. */
export function addReady(d: Content, key: string): string { const id = newId('p'); d.pages.push(readyPage(key, id)); if (d.options.length < 8) d.options.push(readyOption(key, newId('o'), id)); return id; }

/** Where the hotel keeps its Wi-Fi: the page and the item with the code to scan. */
export function wifiOf(c: Content) { for (const p of c.pages) { const k = p.items.findIndex(i => i.qr?.kind === 'wifi'); if (k >= 0) return { page: p.id, k, qr: p.items[k].qr as { kind: 'wifi'; ssid: string; pass: string } }; } return null; }
export function setWifi(d: Content, ssid: string, pass: string) {
  if (!wifiOf(d)) addReady(d, 'wifi');
  const w = wifiOf(d)!, item = d.pages.find(p => p.id === w.page)!.items[w.k];
  item.qr = { kind: 'wifi', ssid, pass };
  item.value = pass ? { en: pass } : ssid ? t('No password', 'Sin contraseña', 'Sem senha') : { en: '' };
  item.text = ssid ? t('Network: ' + ssid, 'Red: ' + ssid, 'Rede: ' + ssid) : { en: '' };
}
