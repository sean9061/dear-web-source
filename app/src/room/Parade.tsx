// The top of the first page: the things that can be put in a room march by (parade3d.ts, loaded after the text is there).
import { useEffect, useRef, type ReactNode } from 'react';
import type { Scene } from '@shared/presets';
import { trackLanding } from '@/lib/track';
import { WALLS } from './walls';

const MELT = 'linear-gradient(to bottom, #000 45%, rgb(0 0 0/.86) 56%, rgb(0 0 0/.5) 72%, rgb(0 0 0/.14) 88%, transparent)';

export function Parade({ scene, className = '', children }: { scene: Scene; className?: string; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const parade = useRef<{ show(s: Scene): Promise<void>; dispose(): void } | null>(null);
  const wanted = useRef(scene);
  useEffect(() => {
    let gone = false;
    import('./parade3d').then(({ createParade }) => {
      if (gone) return;
      parade.current = createParade(box.current!);
      return parade.current.show(wanted.current).then(() => { if (!gone) trackLanding('top'); });
    }).catch(() => {}); // no WebGL: the color alone is fine
    return () => { gone = true; parade.current?.dispose(); parade.current = null; };
  }, []);
  useEffect(() => { wanted.current = scene; parade.current?.show(scene); }, [scene]);
  return (
    <div className={`relative ${className}`}>
      <div className="absolute inset-x-0 top-0 h-[calc(100%+120px)] transition-colors duration-500" style={{ backgroundColor: WALLS[scene], maskImage: MELT }} />
      <div ref={box} className="absolute inset-x-0 top-0 h-[calc(100%+240px)] md:h-svh" aria-hidden />
      {children}
    </div>
  );
}
