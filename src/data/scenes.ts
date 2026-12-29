import { photoUrl } from './media';
import type { SceneValue } from './types';

export interface Scene {
  id: string; name: string; src: string; glow: string;
  /** Living picture: where the water and the open sky are, and how each scene moves. */
  mask?: string; sun?: [number, number]; mist?: number; lights?: number; sky?: number;
  ambience: 'waves' | 'night' | 'wind';
}
const s = (f: string) => `./scenes/${f}.jpg`;
export const SCENES: Scene[] = [
  { id: 'first-light', name: 'First light', src: s('first-light'), glow: '#f0a070', mask: s('bay-mask'), sun: [.76, .515], sky: 1, ambience: 'waves' },
  { id: 'clear-day', name: 'Clear day', src: s('clear-day'), glow: '#7fc0dc', mask: s('bay-mask'), sun: [2, 2], sky: 1, ambience: 'waves' },
  { id: 'last-light', name: 'Last light', src: s('last-light'), glow: '#d8708c', mask: s('bay-mask'), sun: [2, 2], sky: 1, lights: 1, ambience: 'waves' },
  { id: 'moonlit-bay', name: 'Moonlit bay', src: s('moonlit-bay'), glow: '#6f8fd8', mask: s('bay-mask'), sun: [.826, .353], sky: .25, lights: 1, ambience: 'night' },
  { id: 'high-valley', name: 'High valley', src: s('high-valley'), glow: '#8fc0c8', mask: s('high-valley-mask'), sun: [2, 2], sky: 1, mist: 1, ambience: 'wind' },
  { id: 'warm-dunes', name: 'Warm dunes', src: s('warm-dunes'), glow: '#e59a68', mask: s('warm-dunes-mask'), sun: [2, 2], sky: 1, ambience: 'wind' },
];

/** The same bay through the day: dawn, day, dusk and night. */
export function sceneAt(minute: number): string {
  const h = minute / 60;
  return h >= 6 && h < 10 ? 'first-light' : h >= 10 && h < 18 ? 'clear-day' : h >= 18 && h < 21 ? 'last-light' : 'moonlit-bay';
}
export function sceneOf(v: SceneValue, minute: number): Scene {
  if (v === 'auto') v = sceneAt(minute);
  if (v.startsWith('photo:')) {
    const src = photoUrl(v);
    if (src) return { id: v, name: 'Your photo', src, glow: '#c9b8b0', ambience: 'waves' };
  }
  return SCENES.find(x => x.id === v) || SCENES[0];
}
