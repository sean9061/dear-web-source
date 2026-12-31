// The デザイン step: a whole look with one tap, then its color. What is finer than that is one step further in.
import { presetsOf, type Preset } from '@shared/presets';
import { Icon, Rail, type IconName } from './ui';
import { designPicture } from '@/look';

export const FINE = [['文字', 'letters'], ['飾り', 'objects'], ['動き', 'spin']] as const satisfies readonly (readonly [string, IconName])[];

/** Always in sight above the main button, outside of what scrolls: below the colors nobody found it. */
export const FineRow = ({ onFine }: { onFine: (index: number) => void }) => (
  <div role="group" aria-label="細かく変える" className="flex items-center gap-2.5">
    <span aria-hidden className="shrink-0 text-[13px] font-bold text-sub max-[359px]:hidden">細かく変える</span>
    {FINE.map(([label, icon], i) => (
      <button key={label} type="button" onClick={() => onFine(i)} className="r-up-sm r-press flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl text-sm font-bold"><Icon name={icon} size={18} />{label}</button>
    ))}
  </div>
);

export function DesignPicker({ preset, color, onPick, onColor }: {
  preset: Preset; color: string;
  onPick: (id: string) => void; onColor: (id: string) => void;
}) {
  return (
    <div className="-mt-1 flex flex-col gap-3">
      <Rail label="デザイン" role="radiogroup" chosen={preset.id} className="relative -mb-3 -mt-4" row="gap-3 pb-4 pt-4">
        {presetsOf(preset.scene).map((p) => {
          const on = p.id === preset.id;
          return (
            <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => onPick(p.id)} className={`${on ? 'r-down text-primary' : 'r-up-sm text-sub'} w-[118px] shrink-0 [@media(min-height:591px)_and_(max-height:740px)]:w-[84px] [@media(max-height:590px)]:w-[72px] [@media(max-height:590px)]:p-1.5 cursor-pointer rounded-[20px] p-2 pb-2 text-[11px] font-bold leading-tight`}>
              <img src={designPicture(p.id)} alt="" width={420} height={420} className="mb-1.5 aspect-square w-full rounded-[13px] object-cover" />
              <span className="block truncate">{p.name}</span>
            </button>
          );
        })}
      </Rail>
      <div className="grid grid-cols-5 gap-3" role="radiogroup" aria-label="色">
        {preset.themes.map((t) => (
          <button key={t.id} type="button" role="radio" aria-label={t.label} aria-checked={color === t.id} onClick={() => onColor(t.id)} className={`${color === t.id ? 'r-down' : 'r-up-sm'} cursor-pointer rounded-2xl p-1.5`}>
            <span className="block h-6 rounded-[10px]" style={{ background: t.color }} />
          </button>
        ))}
      </div>
    </div>
  );
}
