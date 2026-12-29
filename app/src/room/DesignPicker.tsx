// The デザイン step: a whole look with one tap, then its color. What is finer than that is one step further in.
import { useEffect, useRef } from 'react';
import { presetsOf, type Preset } from '@shared/presets';
import { Icon, type IconName } from './ui';
import { designPicture } from '@/look';

export const FINE = [['文字', 'letters'], ['飾り', 'objects'], ['動き', 'spin']] as const satisfies readonly (readonly [string, IconName])[];

export function DesignPicker({ preset, color, edited, onPick, onColor, onFine }: {
  preset: Preset; color: string; /** something was changed by hand since the design was picked */ edited: boolean;
  onPick: (id: string) => void; onColor: (id: string) => void; onFine: (index: number) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  // the design picked on the top page, or brought back, may be further along
  useEffect(() => { const r = rail.current, on = r?.querySelector<HTMLElement>('[aria-checked=true]'); if (r && on && (on.offsetLeft < r.scrollLeft || on.offsetLeft + on.offsetWidth > r.scrollLeft + r.clientWidth)) r.scrollLeft = on.offsetLeft - (r.clientWidth - on.offsetWidth) / 2; }, [preset.id]);
  return (
    <div className="flex flex-col gap-4">
      <div ref={rail} role="radiogroup" aria-label="デザイン" className="relative -mx-5 -mb-3 -mt-4 flex shrink-0 gap-3 overflow-x-auto px-5 pb-4 pt-4 [scrollbar-width:none]">
        {presetsOf(preset.scene).map((p) => {
          const on = p.id === preset.id;
          return (
            <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => onPick(p.id)} className={`${on ? 'r-down text-primary' : 'r-up-sm text-sub'} w-[118px] shrink-0 [@media(max-height:740px)]:w-[84px] cursor-pointer rounded-[20px] p-2 pb-2 text-[11px] font-bold leading-tight`}>
              <img src={designPicture(p.id)} alt="" width={420} height={420} className="mb-1.5 aspect-square w-full rounded-[13px] object-cover" />
              <span className="block truncate">{p.name}</span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-5 gap-3" role="radiogroup" aria-label="色">
        {preset.themes.map((t) => (
          <button key={t.id} type="button" role="radio" aria-label={t.label} aria-checked={color === t.id} onClick={() => onColor(t.id)} className={`${color === t.id ? 'r-down' : 'r-up-sm'} cursor-pointer rounded-2xl p-2`}>
            <span className="block h-8 rounded-[10px]" style={{ background: t.color }} />
          </button>
        ))}
      </div>
      <section>
        <div className="mb-2 flex min-h-6 items-center justify-between gap-3">
          <h2 className="text-[15px] font-extrabold">もっと細かく変える</h2>
          {edited && <button type="button" onClick={() => onPick(preset.id)} className="r-text !min-h-6 !text-[13px] text-sub">最初に戻す</button>}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {FINE.map(([label, icon], i) => (
            <button key={label} type="button" onClick={() => onFine(i)} className="r-up-sm r-press flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-2xl text-[15px] font-bold"><Icon name={icon} size={20} />{label}</button>
          ))}
        </div>
      </section>
    </div>
  );
}
