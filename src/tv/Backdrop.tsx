import { useEffect, useRef, useState } from 'preact/hooks';
import type { Scene } from '../data/scenes';
import { animate } from './living';

function Picture({ scene, living, fresh, held }: { scene: Scene; living: boolean; fresh: boolean; held?: () => boolean }) {
  const cv = useRef<HTMLCanvasElement>(null), [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    if (!living || !scene.mask || !cv.current) return;
    return animate(cv.current, scene, () => setReady(true), held);
  }, [scene.src, living]);
  return <div class={fresh ? 'pic new' : 'pic'}>
    <img src={scene.src} alt="" class={living && !scene.mask ? 'drift' : ''} />
    {living && scene.mask ? <canvas ref={cv} key={scene.src} class={ready ? 'in' : ''} /> : null}
  </div>;
}

export function Backdrop({ scene, living, held }: { scene: Scene; living: boolean; held?: () => boolean }) {
  const [pics, set] = useState([scene]);
  useEffect(() => {
    if (pics[pics.length - 1].src === scene.src) return;
    set(p => [p[p.length - 1], scene]);
    const t = setTimeout(() => set([scene]), 2600); return () => clearTimeout(t);
  }, [scene.src]);
  return <>{pics.map((s, i) => <Picture key={s.src} scene={s} living={living} fresh={i > 0} held={held} />)}</>;
}
