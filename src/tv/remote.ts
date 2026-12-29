export type RemoteKey = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'home' | 'power' | 'source' | 'settings' | 'mute';
type Sub = (room: number, key: RemoteKey) => void;
/** The on-screen remote, the keyboard and a real TV remote all send their keys here. */
export const remote = { subs: new Set<Sub>(), send(room: number, key: RemoteKey) { this.subs.forEach(f => f(room, key)); } };

const NAMES: Record<string, RemoteKey> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Backspace: 'back', Escape: 'back', GoBack: 'back', BrowserBack: 'back',
  h: 'home', H: 'home', BrowserHome: 'home', p: 'power', P: 'power', m: 'mute', M: 'mute',
};
// Samsung sends 10009 for Back and LG sends 461. Neither has a standard name.
const CODES: Record<number, RemoteKey> = { 10009: 'back', 461: 'back' };
export const keyOf = (e: KeyboardEvent): RemoteKey | undefined => e.ctrlKey || e.metaKey || e.altKey ? undefined : NAMES[e.key] || CODES[e.keyCode];
