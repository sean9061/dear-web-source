// The frame of the pages where you make a message: nothing outside the panel ever scrolls, so the room, the steps and the
// next button stay where they are. On a wide screen the room is on the left and the panel on the right.
import { useEffect, useRef, type ReactNode } from 'react';

/** Fills what is really visible: on phones the keyboard covers the page instead of resizing it (visualViewport tells). */
export function Shell({ children }: { children: ReactNode }) {
  const el = useRef<HTMLElement>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => {
      const s = el.current;
      if (!s) return;
      if (vv.scale > 1.01) return; // zoomed in: leave it alone
      const typing = innerHeight - vv.height > 140;
      s.style.height = typing ? `${vv.height}px` : '';
      s.style.top = typing ? `${vv.offsetTop}px` : '';
      if (s.toggleAttribute('data-typing', typing)) document.activeElement?.scrollIntoView({ block: 'nearest' });
    };
    fit();
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); };
  }, []);
  return <main ref={el} className="group/shell fixed inset-x-0 top-0 flex h-dvh flex-col overflow-hidden bg-cream md:flex-row">{children}</main>;
}
