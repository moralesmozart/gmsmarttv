// Picks the state for this address: the demo, a hotel's staff, or a real TV.
import { useEffect, useState } from 'preact/hooks';
import { hasServer } from '../server/config';
import { StaffStore } from '../server/staff';
import { TvStore } from '../server/tv';
import { Store } from './base';

export { validContent } from './base';
export type Mode = 'demo' | 'staff' | 'tv';
export const modeOf = (hash: string): Mode => /^#(hotel|join|forgot|reset)\b/.test(hash) ? 'staff' : hash === '#tv' && hasServer ? 'tv' : 'demo';
export const mode = modeOf(location.hash);
export const staff = mode === 'staff' ? new StaffStore() : null;
export const realTv = mode === 'tv' ? new TvStore() : null;
export const store: Store = staff || realTv || new Store();
export function useStore() { const [, tick] = useState(0); useEffect(() => { const f = () => tick(x => x + 1), stop = store.subscribe(f); f(); /* something may have arrived before this screen was listening */ return stop; }, []); return store; }
export const go = (v: string) => { location.hash = v; };
