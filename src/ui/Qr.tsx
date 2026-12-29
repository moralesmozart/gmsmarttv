import qrcode from 'qrcode-generator';
import { useMemo } from 'preact/hooks';
import type { Qr } from '../data/types';
const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
export const qrText = (q: Qr) => q.kind === 'wifi' ? `WIFI:T:${q.pass ? 'WPA' : 'nopass'};S:${esc(q.ssid)};${q.pass ? `P:${esc(q.pass)};` : ''};` : q.url;
export function QrCode({ qr }: { qr: Qr }) {
  const s = qrText(qr);
  const [path, n] = useMemo<[string, number]>(() => {
    try {
      qrcode.stringToBytes = t => Array.from(new TextEncoder().encode(t));
      const q = qrcode(0, 'M'); q.addData(s); q.make();
      const n = q.getModuleCount(); let d = '';
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
      return [d, n];
    } catch { return ['', 21]; }
  }, [s]);
  return <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} shape-rendering="crispEdges" role="img" aria-label="QR code"><rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" /><path d={path} fill="#17173a" /></svg>;
}
