// The hotel's own pictures. They live in this browser (IndexedDB) until there is a server to keep them.
const cache = new Map<string, string>();
const listeners = new Set<() => void>();
export const onMedia = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

let dbp: Promise<IDBDatabase> | null = null;
function db() {
  return dbp ||= new Promise((ok, no) => {
    const r = indexedDB.open('hotel-tv', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
const wait = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

const loading = new Set<string>();
/** Returns the picture if it is ready. Otherwise loads it and tells the listeners when it arrives. */
export function photoUrl(v: string): string {
  const id = v.slice(6), hit = cache.get(id);
  if (hit) return hit;
  if (!loading.has(id)) {
    loading.add(id);
    db().then(d => wait(d.transaction('photos').objectStore('photos').get(id))).then(x => {
      if (x) { cache.set(id, x as string); listeners.forEach(f => f()); } else setTimeout(() => loading.delete(id), 1500);
    }).catch(() => {});
  }
  return '';
}
export async function savePhoto(data: string, id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)) {
  const store = (await db()).transaction('photos', 'readwrite').objectStore('photos');
  await wait(store.put(data, id));
  cache.set(id, data); listeners.forEach(f => f());
  return 'photo:' + id;
}
export async function readPhoto(v: string): Promise<string | undefined> {
  const id = v.slice(6);
  return cache.get(id) || await wait((await db()).transaction('photos').objectStore('photos').get(id));
}

/** Crops a background to the TV's shape, or fits a logo inside a box, so one huge photo can't slow a TV down. */
export async function resize(file: Blob, kind: 'background' | 'logo'): Promise<string> {
  const im = await createImageBitmap(file), c = document.createElement('canvas'), x = c.getContext('2d')!;
  if (kind === 'background') {
    c.width = 1920; c.height = 1080;
    const s = Math.max(1920 / im.width, 1080 / im.height);
    x.drawImage(im, (1920 - im.width * s) / 2, (1080 - im.height * s) / 2, im.width * s, im.height * s);
    return c.toDataURL('image/jpeg', .85);
  }
  const s = Math.min(720 / im.width, 240 / im.height, 1);
  c.width = Math.max(1, Math.round(im.width * s)); c.height = Math.max(1, Math.round(im.height * s));
  x.drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}
