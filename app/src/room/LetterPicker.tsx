// The 文字 step: how the 3D letters look. The words themselves are written in the 名前 and メッセージ steps.
import { useState } from 'react';
import { FONTS, IDLES, LETTER_COLORS, LETTER_LIMITS as L, LOOKS, PARTS, SETS, SHAPES, type LetterStyle, type Part } from '@shared/lettering';
import { Choices, Slider, SizeSlider, type IconName } from './ui';

const PAGES = [['set', 'おすすめ'], ['font', '書体'], ['look', '質感'], ['shape', '並べ方'], ['color', '色と大きさ'], ['idle', 'ゆらす']] as const;
const SHAPE_ICON: Record<string, IconName> = { straight: 'menu', arc: 'arc', wave: 'wave', slope: 'slope', round: 'round', tate: 'tate' };
const IDLE_ICON: Record<string, IconName> = { still: 'none', float: 'wave', hop: 'hop', swing: 'swing', turn: 'spin' };
const same = (a: LetterStyle, b: LetterStyle) => (['font', 'look', 'shape', 'idle', 'thick'] as const).every((k) => a[k] === b[k])
  && PARTS.every(({ id }) => a.size[id] === b.size[id] && a.color[id] === b.color[id]);

export function LetterPicker({ value: v, theme, onChange, onApart, named }: { value: LetterStyle; theme: string; onChange: (s: LetterStyle) => void; /** move the parts one by one (only where things can be arranged) */ onApart?: () => void; /** the message has a name in it */ named: boolean }) {
  const [page, setPage] = useState<(typeof PAGES)[number][0]>('set');
  const parts = PARTS.filter((p) => named || p.id !== 'name'), lead: Part = named ? 'name' : 'title';
  const [part, setPart] = useState<Part>(lead);
  const picture = (kind: string) => (id: string) => <img src={`/letters/${kind}-${id}.webp`} alt="" width={200} height={200} className="h-14 w-14" />;
  const colors = [{ id: undefined, label: 'おまかせ', color: part === lead ? theme : '#ffffff' }, ...LETTER_COLORS];
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="変えるところ" className="sticky -top-4 z-10 -mx-5 -mt-4 flex gap-2.5 overflow-x-auto bg-cream px-5 pb-2 pt-4 [scrollbar-width:none] shrink-0">
        {PAGES.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={page === id} onClick={() => setPage(id)} className="r-pick min-h-11 shrink-0 cursor-pointer rounded-full px-4 text-sm font-bold text-sub aria-pressed:text-primary">{label}</button>
        ))}
      </div>

      {page === 'set' && <Choices label="おすすめ" list={SETS} value={SETS.find((s) => same(s.style, v))?.id} onPick={(id) => onChange(SETS.find((s) => s.id === id)!.style)} cols="grid-cols-4 gap-3" picture={picture('set')} />}
      {page === 'font' && <Choices label="書体" list={FONTS} value={v.font} onPick={(font) => onChange({ ...v, font })} cols="grid-cols-4 gap-3" picture={picture('font')} />}
      {page === 'look' && <Choices label="質感" list={LOOKS} value={v.look} onPick={(look) => onChange({ ...v, look })} cols="grid-cols-4 gap-3" picture={picture('look')} />}
      {page === 'shape' && <Choices label="並べ方" list={SHAPES} value={v.shape} onPick={(shape) => onChange({ ...v, shape })} cols="grid-cols-3 gap-3" icon={(id) => SHAPE_ICON[id]} />}
      {page === 'shape' && onApart && <button type="button" onClick={onApart} className="r-text self-start text-sub">{parts.map((p) => p.label).join('・')}を別々に置く</button>}
      {page === 'idle' && <Choices label="文字のゆらし方" list={IDLES} value={v.idle} onPick={(idle) => onChange({ ...v, idle })} cols="grid-cols-3 gap-3" icon={(id) => IDLE_ICON[id]} />}

      {page === 'color' && (
        <>
          <div role="radiogroup" aria-label="変える文字" className="r-down flex gap-0.5 rounded-[18px] p-1.5 text-sm font-bold">
            {parts.map((p) => <button key={p.id} type="button" role="radio" aria-checked={part === p.id} onClick={() => setPart(p.id)} className={`min-h-11 flex-1 cursor-pointer rounded-xl ${part === p.id ? 'r-up-sm text-primary' : 'text-sub'}`}>{p.label}</button>)}
          </div>
          <div role="radiogroup" aria-label="文字の色" className="grid grid-cols-6 gap-2.5">
            {colors.map((c) => {
              const on = v.color[part] === c.id;
              return (
                <button key={c.label} type="button" role="radio" aria-label={c.label} aria-checked={on} disabled={v.look === 'rainbow'} onClick={() => onChange({ ...v, color: { ...v.color, [part]: c.id } })}
                  className={`${on ? 'r-down' : 'r-up-sm'} cursor-pointer rounded-2xl p-2 disabled:opacity-45`}>
                  <span className="grid h-8 place-items-center rounded-[10px] text-[10px] font-bold" style={{ background: c.color, color: part === lead ? '#fff' : '#272347' }}>{c.id ? '' : '自動'}</span>
                </button>
              );
            })}
          </div>
          {v.look === 'rainbow' && <p className="text-sm text-sub">質感が「にじ」のときは、色を選べません。</p>}
          <div className="flex flex-col gap-1">
            <SizeSlider value={v.size[part]} min={L.minSize} max={L.maxSize} onChange={(n) => onChange({ ...v, size: { ...v.size, [part]: n } })} />
            <Slider label="厚み" value={v.thick} min={L.minThick} max={L.maxThick} step={0.1} shown={`${Math.round(v.thick * 100)}%`} onChange={(n) => onChange({ ...v, thick: Math.round(n * 10) / 10 })} />
          </div>
        </>
      )}
    </div>
  );
}
