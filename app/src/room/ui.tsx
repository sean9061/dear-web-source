// Small parts of the "room" look: icons, the bottom sheet, the round controls over the camera and the 3D view.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SERVICE_NAME } from '@/lib/brand';
import { MARK_TILE, WORD } from '@/lib/logo';

/** The button with the comma (`size` px, without its light) and the word. It rises from what is behind it, so that has to be cream. */
export const Logo = ({ size }: { size: number }) => (
  <span role="img" aria-label={SERVICE_NAME} className="flex items-center" style={{ gap: size * 0.32 }}>
    <img src="/mark.webp" alt="" className="max-w-none" style={{ width: size / MARK_TILE, margin: (size - size / MARK_TILE) / 2 }} />
    <svg viewBox={WORD.box.join(' ')} fill="none" stroke="currentColor" strokeWidth={WORD.pen} strokeLinecap="round" strokeLinejoin="round" overflow="visible" className="block" style={{ height: size * 0.56 }}><path d={WORD.d} /></svg>
  </span>
);

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  share: 'M12 15V4M7.5 8L12 3.5 16.5 8M5 13v7h14v-7',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.7a2.7 2.7 0 100-5.4 2.7 2.7 0 000 5.4z',
  move: 'M12 3v18M3 12h18M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5',
  replay: 'M4.5 12a7.5 7.5 0 107.5-7.5H6.5M9.5 1.5l-3 3 3 3',
  room: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9',
  camera: 'M4 7.500h3.500L9 5h6l1.500 2.500H20V19H4zM12 16a3.200 3.200 0 100-6.400 3.200 3.200 0 000 6.400z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  menu: 'M5 7h14M5 12h14M5 17h14',
  plus: 'M12 5v14M5 12h14',
  letters: 'M4 18.500L9.500 5l5.500 13.500M6 14h7M17 18.500v-7M14.800 11.500h4.400',
  objects: 'M12 3.500l2 4.300 4.700.6-3.500 3.200.9 4.700-4.100-2.300-4.100 2.300.9-4.700L5.300 8.400 10 7.800zM4 20.500h16',
  // entrances
  pop: 'M12 9.5v5M9.5 12h5M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M5.3 18.700L7 17M17 7l1.7-1.7',
  fall: 'M12 3v11M8 10.5l4 4 4-4M4 20.5h16',
  grow: 'M4 20.5h16M12 17V5M8 9l4-4 4 4',
  spin: 'M4.5 12a7.5 7.5 0 0113-5.1M19.5 12a7.5 7.5 0 01-13 5.1M17.8 3v4h-4M6.2 21v-4h4',
  fly: 'M3 17C6 8 12 6 19.5 9M15.5 5.5l4.5 3.700-5 3.300M14 20.5h6',
  box: 'M5 12v8.5h14V12M3 8.5l9 3.5 9-3.5M12 12v8.5M12 7V2.5M7 5.5L6 3.5M17 5.5l1-2',
  // letters
  arc: 'M3 16.5a10.500 10.500 0 0118 0M7.500 19a5.500 5.500 0 019 0',
  wave: 'M3 9.500c3-4 6-4 9 0s6 4 9 0M3 16.500c3-4 6-4 9 0s6 4 9 0',
  slope: 'M4 14.500L20 6M4 20l16-8.500',
  round: 'M3 7c4 4.500 14 4.500 18 0M3 14c4 4.500 14 4.500 18 0',
  tate: 'M18 4v16M12 4v16M6 4v9',
  hop: 'M4 20.500h16M12 15V5M8.500 8L12 4.500 15.500 8M5 16.500v.01M19 16.500v.01',
  swing: 'M12 3v2M7 20L12 5l5 15M4 12c-1 2-1 4 0 6M20 12c1 2 1 4 0 6',
  // effects
  none: 'M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17zM6 18L18 6',
  cracker: 'M3.5 20.5l5-11 6 6zM13 8.5l2-4M15.5 11l5-2.5M17 15.5l3.5 1M18.5 4.5h.01M10.5 4h.01',
  firework: 'M12 9V4M12 20v-5M9 12H4M20 12h-5M9.9 9.9L6.5 6.5M17.5 17.5l-3.4-3.4M14.1 9.9l3.4-3.4M6.5 17.5l3.4-3.4',
  heart: 'M12 20C5 15 3 11.5 3 8.5A4.5 4.5 0 0112 7a4.5 4.5 0 019 1.5c0 3-2 6.5-9 11.5z',
  magic: 'M12 21.5c-5 0-9-1.6-9-3.5s4-3.5 9-3.5 9 1.6 9 3.5-4 3.5-9 3.5zM12 11V3.5M7.5 10L6 6M16.5 10L18 6',
  snow: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.8 4.5L12 6.5l2.2-2M9.8 19.5l2.2-2 2.2 2',
  confetti: 'M5 5l3 1.5M14 4l1 3M19 9l-3 1.5M4.5 12.5l3-.5M11 11l2 2.5M18 15l1 3M6 18.5l2.5-1.5M12.5 18.5l.5 2.5',
  star: 'M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z',
  petal: 'M12 20.5c-6-3.500-7.500-11-3-16.500l3 2.800L15 4c4.500 5.500 3 13-3 16.500zM12 20.500V13',
  undo: 'M8 5L3.5 9.5 8 14M4 9.5h10a5.5 5.5 0 010 11h-3',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13',
} as const;
export type IconName = keyof typeof PATHS;
export function Icon({ name, size = 22 }: { name: keyof typeof PATHS; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0"><path d={PATHS[name]} /></svg>;
}

/** A row that goes on sideways, as wide as the panel. On a side where there is more, the row fades and a button leads on. `chosen`: what is
 *  chosen in it; it is brought into view when that changes. */
export function Rail({ label, role = 'group', chosen, className = '', row, children }: { label: string; role?: 'group' | 'radiogroup'; chosen: string; /** around the row */ className?: string; row: string; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null), seen = useRef(false);
  const [more, setMore] = useState([false, false]);
  const look = () => {
    const r = el.current;
    if (!r) return;
    const left = r.scrollLeft > 12, right = r.scrollLeft < r.scrollWidth - r.clientWidth - 12;
    setMore((m) => (m[0] === left && m[1] === right ? m : [left, right]));
  };
  useLayoutEffect(() => {
    const r = el.current, on = r?.querySelector<HTMLElement>('[aria-checked=true], [aria-pressed=true]');
    // half hidden, or under a button
    if (r && on && (on.offsetLeft < r.scrollLeft + 44 || on.offsetLeft + on.offsetWidth > r.scrollLeft + r.clientWidth - 44)) r.scrollTo({ left: on.offsetLeft - (r.clientWidth - on.offsetWidth) / 2, behavior: seen.current ? 'smooth' : 'instant' });
    seen.current = true;
    look();
  }, [chosen]);
  useEffect(() => { const o = new ResizeObserver(look); o.observe(el.current!); return () => o.disconnect(); }, []);
  const go = (way: number) => el.current?.scrollBy({ left: way * el.current.clientWidth * 0.7, behavior: 'smooth' });
  return (
    <div className={`-mx-5 shrink-0 ${className || 'relative'}`}>
      <div ref={el} role={role} aria-label={label} onScroll={look} className={`relative flex overflow-x-auto px-5 [scrollbar-width:none] ${row}`}>{children}</div>
      {[-1, 1].map((way, i) => (
        <div key={way} aria-hidden className={`pointer-events-none absolute bottom-2 top-4 flex w-20 items-center from-cream from-35% to-transparent transition-opacity duration-200 ${i ? 'right-0 justify-end bg-gradient-to-l pr-2' : 'left-0 bg-gradient-to-r pl-2'} ${more[i] ? '' : 'opacity-0'}`}>
          <button type="button" tabIndex={-1} disabled={!more[i]} onClick={() => go(way)} className={`r-float w-11 text-primary ${more[i] ? 'pointer-events-auto' : ''} ${i && more[1] && !more[0] ? 'r-nudge' : ''}`}><Icon name={i ? 'next' : 'back'} size={20} /></button>
        </div>
      ))}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    addEventListener('keydown', key);
    return () => { removeEventListener('keydown', key); before?.focus?.(); };
  }, [open]);
  if (!open) return null;
  // outside of everything: a scrolling panel would clip it
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#272347]/50" onClick={onClose}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onClick={(e) => e.stopPropagation()}
        className="r-sheet max-h-[88svh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[26px] bg-cream px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] text-ink !outline-none">
        <div className="sticky top-0 z-10 -mx-5 mb-1 flex items-center justify-between bg-cream px-5 pb-2 pt-4">
          <h2 className="text-xl font-extrabold">{title}</h2>
          <button aria-label="閉じる" onClick={onClose} className="r-up-sm r-press grid h-11 w-11 cursor-pointer place-items-center rounded-full"><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** A pill over the picture that leads back. */
export const EditButton = ({ onClick, className, label = 'なおす' }: { onClick: () => void; className: string; label?: string }) => (
  <button type="button" onClick={onClick} className={`${className} !flex items-center gap-1.5 pl-3 pr-4 text-sm font-bold`}><Icon name="back" size={20} />{label}</button>
);

export const toolClass = (over: boolean) => `r-press flex w-[66px] cursor-pointer flex-col items-center gap-1 whitespace-nowrap py-1 text-[11px] font-bold transition-opacity disabled:opacity-35 ${over ? 'text-white [text-shadow:0_1px_3px_rgba(0,0,0,.7)]' : 'text-ink'}`;
export const toolDisc = (over: boolean) => `grid h-11 w-11 place-items-center rounded-full ${over ? 'bg-black/45' : 'r-up-sm'}`;
/** Icon with its name underneath. `over`: on top of the camera picture. */
export function Tool({ icon, label, onClick, disabled, over = false }: { icon: keyof typeof PATHS; label: string; onClick: () => void; disabled?: boolean; over?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className={toolClass(over)}>
      <span className={toolDisc(over)}><Icon name={icon} /></span>{label}
    </button>
  );
}

/** Like Tool, with room for a label that says what happens: two short lines (split at the line break). Four fit side by side. */
export function Action({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label.replace('\n', '')} className="r-press flex min-w-0 flex-1 basis-0 cursor-pointer flex-col items-center gap-2 py-1 font-bold">
      <span className="r-up-sm grid h-12 w-12 place-items-center rounded-full"><Icon name={icon} /></span>
      <span className="whitespace-pre text-center text-[clamp(11.5px,3.4vw,13px)] leading-[1.4]">{label}</span>
    </button>
  );
}

export function Shutter({ onClick, over = false }: { onClick: () => void; over?: boolean }) {
  return (
    <button aria-label="撮影" onClick={onClick} className={`grid h-[80px] w-[80px] cursor-pointer place-items-center rounded-full bg-cream transition-transform active:scale-95 ${over ? '' : 'r-up'}`}>
      <span className="r-btn r-main !min-h-0 h-[58px] w-[58px] !rounded-full !p-0 [--hi:transparent] [--lo:transparent]" />
    </button>
  );
}

/** In AR, where the shutter will be: puts the greeting on the ring. Pale until there is a ring; a tap then says what is missing. */
export const PlaceButton = ({ ready, onClick }: { ready: boolean; onClick: () => void }) => (
  <button onClick={onClick} aria-disabled={!ready} className={`r-btn r-main mx-auto h-16 w-full max-w-[230px] !rounded-full !text-xl transition-opacity duration-300 [--hi:transparent] [--lo:rgb(0_0_0/.35)] ${ready ? 'r-call' : 'opacity-50'}`}>ここに置く</button>
);

export const ErrorText = ({ children }: { children?: ReactNode }) => (children ? <p role="alert" className="text-[15px] font-bold text-primary">{children}</p> : null);

/** One of several, each with an icon or a picture; the chosen one is pressed in. */
export function Choices<T extends string>({ label, list, value, onPick, cols, icon, picture }: {
  label: string; list: readonly { id: T; label: string }[]; value?: T; onPick: (id: T) => void; cols: string; icon?: (id: T) => IconName; picture?: (id: T) => ReactNode;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`grid ${cols}`}>
      {list.map((o) => {
        const on = value === o.id;
        return (
          <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => onPick(o.id)}
            className={`${on ? 'r-down text-primary' : 'r-up-sm text-sub'} flex min-h-[4.75rem] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl px-0.5 py-2 text-[11px] font-bold leading-tight`}>
            {icon ? <Icon name={icon(o.id)} size={26} /> : picture?.(o.id)}{o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Slider({ label, value, min, max, step, shown, onChange }: { label: string; value: number; min: number; max: number; step: number; shown: string; onChange: (v: number) => void }) {
  return (
    <label className="grid grid-cols-[4rem_1fr_3.5rem] items-center gap-3 text-[15px] font-bold">{label}
      <input type="range" className="r-range" min={min} max={max} step={step} value={value} aria-valuetext={shown} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="text-right text-sm font-normal text-sub">{shown}</span>
    </label>
  );
}
/** Size as a factor, with even steps on both sides of 1. */
export const SizeSlider = ({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) => (
  <Slider label="大きさ" value={Math.log2(value)} min={Math.log2(min)} max={Math.log2(max)} step={0.01} shown={`${Math.round(value * 100)}%`} onChange={(v) => onChange(Math.min(max, Math.max(min, Math.round(2 ** v * 100) / 100)))} />
);
