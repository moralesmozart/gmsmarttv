import { ICONS } from '../data/icons';
export const Icon = ({ n, w = 1.6, draw }: { n: string; w?: number; draw?: boolean }) => (
  <svg class={draw ? 'ic draw' : 'ic'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d={ICONS[n] || ICONS.sun} pathLength={draw ? 1 : undefined} /></svg>);
