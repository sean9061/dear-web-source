// The 飾り step: pick objects, and change the one that is chosen. Moving is done with fingers in the view above (three/editor.ts).
import { useEffect, useRef, useState } from 'react';
import { groupsOf, ITEM_LIMITS as L, isWords, kindOf, kindsIn, TINTS, WORDS, tintColor, type Item, type ItemGroup, type KindId } from '@shared/items';
import { withPhotos } from '@shared/designs';
import { newId, withIds, withoutIds, type PlacedItem } from '@/three/arrangement';
import { objectColor } from '@/three/objects';
import { wrapDeg } from '@/three/editor';
import type { Part } from '@shared/lettering';
import { Icon, SizeSlider, Slider } from './ui';
import { objectPicture } from '@/look';

const LABEL: Record<string, string> = { text: '文字', title: '見出し', name: '名前', body: 'メッセージ', photo: '写真' };
const labelOf = (k: string) => LABEL[k] ?? kindOf(k)?.label ?? k;

/** The arrangement being made, with undo. */
export function useArrange(start: Item[]) {
  const [items, setItems] = useState<PlacedItem[]>(() => withIds(start));
  const [past, setPast] = useState<PlacedItem[][]>([]);
  const [selected, select] = useState<string | null>(null);
  const last = useRef({ what: '', at: 0 });

  /** `what` names the change; the same change again within a second (a slider being dragged) is one step to undo. */
  const commit = (next: PlacedItem[], what = '') => {
    const now = Date.now();
    if (!what || last.current.what !== what || now - last.current.at > 1000) setPast((p) => [...p.slice(-49), items]);
    last.current = { what, at: now };
    setItems(next);
  };
  const change = (id: string, c: Partial<Item>, what = '') => commit(items.map((i) => (i.id === id ? { ...i, ...c } : i)), what && what + id);

  return {
    items, selected, select, change,
    canUndo: past.length > 0,
    /** different from what the design starts with */
    changed: JSON.stringify(withoutIds(items)) !== JSON.stringify(start),
    full: items.filter((i) => i.k !== 'photo').length >= L.count,
    undo() {
      const before = past.at(-1);
      if (!before) return;
      setPast(past.slice(0, -1));
      setItems(before);
      last.current.what = '';
      if (!before.some((i) => i.id === selected)) select(null);
    },
    add(k: KindId, like?: PlacedItem) {
      const id = newId();
      const spot = freeSpot(items, k, like);
      commit([...items, like ? { ...like, id, ...spot } : { id, k, y: kindOf(k)?.y ?? 0, r: 0, s: 1, ...spot }]);
      select(id);
    },
    /** the words as three items that can be moved on their own, standing where they were */
    apart(spots: Spots) {
      const t = items.find((i) => i.k === 'text');
      if (!t) { select(items.find((i) => i.k === 'name')?.id ?? null); return; }
      const turn = (t.r * Math.PI) / 180, near = (v: number, max: number) => Math.round(Math.min(max, Math.max(-max, v)) * 1000) / 1000;
      const three = WORDS.map((k): PlacedItem => {
        const at = spots[k] ?? { x: 0, y: k === 'title' ? 0.76 : 0.5 };
        return { ...t, id: newId(), k, x: near(t.x + Math.cos(turn) * at.x * t.s, L.x), z: near(t.z - Math.sin(turn) * at.x * t.s, L.z), y: Math.max(0, near(t.y + at.y * t.s, L.y)) };
      });
      commit(items.flatMap((i) => (i === t ? three : [i])));
      select(three[spots.name ? 1 : 0].id);
    },
    together(spots: Spots) {
      const n = items.find((i) => i.k === (spots.name ? 'name' : spots.title ? 'title' : 'body'));
      if (!n) return;
      const one: PlacedItem = { ...n, id: newId(), k: 'text', y: Math.max(0, Math.round((n.y - (spots[n.k as Part]?.y ?? 0) * n.s) * 1000) / 1000) };
      commit(items.flatMap((i) => (i === n ? [one] : isWords(i.k) ? [] : [i])));
      select(one.id);
    },
    /** another design's arrangement, or one from before */
    load(list: Item[]) { setItems(withIds(list)); setPast([]); select(null); last.current.what = ''; },
    remove(id: string) { commit(items.filter((i) => i.id !== id)); select(null); },
    reset() { commit(withIds(start)); select(null); },
    /** there are `count` photos now; number `gone` was taken away. `fresh` is the design with that many. */
    photos(count: number, fresh: Item[], gone = -1) {
      const p = (i: Item) => i.p ?? 0;
      const kept = items.filter((i) => i.k !== 'photo' || p(i) !== gone).map((i) => (gone >= 0 && i.k === 'photo' && p(i) > gone ? { ...i, p: p(i) - 1 } : i));
      const changed = JSON.stringify(withoutIds(items)) !== JSON.stringify(start);
      const list = changed ? [...kept.filter((i) => i.k !== 'photo'), ...withPhotos(kept.filter((i) => i.k !== 'photo'), count).filter((i) => i.k === 'photo').map((i) => kept.find((o) => o.k === 'photo' && p(o) === i.p) ?? i)] : fresh;
      setItems(list.map((i, n) => ({ ...i, id: (i.k === 'photo' ? kept.find((o) => o.k === 'photo' && p(o) === p(i)) : kept[n])?.id ?? newId() })));
      setPast([]);
    },
    plain: () => withoutIds(items),
  };
}
type Spots = Partial<Record<Part, { x: number; y: number }>>;
export type Arrange = ReturnType<typeof useArrange>;

/** Where a new object goes: the emptiest place on the floor, or for hanging things the emptiest place beside the words. */
function freeSpot(items: PlacedItem[], k: KindId, like?: PlacedItem) {
  if ((k === 'lights' || k === 'garland') && !like) return { x: 0, z: -0.34 };
  const radius = (i: { k: string; s?: number }) => (kindOf(i.k)?.size ?? 0.08) * (i.s ?? 1);
  const air = (like?.y ?? kindOf(k)?.y ?? 0) > 0.2;
  const others = items.filter((i) => !isWords(i.k) && i.k !== 'photo' && i.k !== 'lights' && i.k !== 'garland' && i.y > 0.2 === air);
  const xs = air ? [0.42, -0.42, 0.52, -0.52, 0.32, -0.32] : Array.from({ length: 13 }, (_, i) => (i - 6) * 0.09);
  const zs = air ? [-0.2, -0.05, 0.1] : Array.from({ length: 9 }, (_, i) => -0.24 + i * 0.08);
  let best = { x: 0, z: 0.25 }, score = -Infinity;
  for (const x of xs) for (const z of zs) {
    const gap = Math.min(0.03, ...others.map((i) => Math.hypot(i.x - x, i.z - z) - radius(i) - radius({ k, s: like?.s })));
    // standing right in front of something hides it
    const hides = others.filter((i) => i.z < z && Math.abs(i.x - x) < (radius(i) + radius({ k })) * 0.6).length;
    const s = gap * 4 - hides * 0.12 - 0.15 * (like ? Math.hypot(like.x - x, like.z - z) : Math.hypot(x, z - 0.12));
    if (s > score) { score = s; best = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }; }
  }
  return best;
}

export function Decorate({ a, presetId, theme, spots, onLetters, onPhotos }: { a: Arrange; presetId: string; theme: string; spots: () => Spots; onLetters: () => void; onPhotos: () => void }) {
  const [group, setGroup] = useState<ItemGroup>(() => groupsOf(presetId)[0].id);
  const item = a.items.find((i) => i.id === a.selected);

  // arrow keys move the chosen item, Delete takes it away (on a computer)
  const now = useRef({ a, item });
  now.current = { a, item };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const { a: arr, item: it } = now.current;
      if (!it || (e.target as HTMLElement).closest('input, textarea, select')) return;
      const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
      const keep = (v: number, max: number) => Math.round(Math.min(max, Math.max(-max, v)) * 1000) / 1000;
      if (d) { e.preventDefault(); arr.change(it.id, { x: keep(it.x + d[0], L.x), z: keep(it.z + d[1], L.z) }, 'key'); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && !isWords(it.k) && it.k !== 'photo') { e.preventDefault(); arr.remove(it.id); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  if (item) return <Inspector key={item.id} a={a} item={item} theme={theme} spots={spots} onLetters={onLetters} onPhotos={onPhotos} />;
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="飾りの種類" className="sticky -top-4 z-10 -mx-5 -mt-4 flex gap-2.5 overflow-x-auto bg-cream px-5 pb-2 pt-4 [scrollbar-width:none] shrink-0">
        {groupsOf(presetId).map((g) => (
          <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => setGroup(g.id)} className="r-pick min-h-11 shrink-0 cursor-pointer rounded-full px-4 text-sm font-bold text-sub aria-pressed:text-primary">{g.label}</button>
        ))}
      </div>
      <ul className="grid grid-cols-4 gap-3">
        {kindsIn(group).map((k) => (
          <li key={k.id}>
            <button type="button" disabled={a.full} onClick={() => a.add(k.id)} className="r-up-sm r-press flex w-full cursor-pointer flex-col items-center rounded-2xl px-0.5 pb-2 pt-1.5 text-[11px] font-bold leading-tight disabled:opacity-45">
              <img src={objectPicture(k.id)} alt="" width={200} height={200} className="h-16 w-16" />
              <span className="flex min-h-7 items-center text-center [word-break:auto-phrase]">{k.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-sm text-sub">飾りを選ぶと部屋に置かれます。部屋の中では、触って動かせます。</p>
      <p className="-mt-3 text-sm text-sub" role="status">
        {a.full ? `${L.count}個まで置けます。足すには、どれかを消してください。` : `いま${a.items.filter((i) => !isWords(i.k) && i.k !== 'photo').length}個（${L.count}個まで）`}
      </p>
      {a.changed && <button type="button" onClick={a.reset} className="r-text -mt-2 self-start text-sub">デザインの配置に戻す</button>}
    </div>
  );
}

function Inspector({ a, item, theme, spots, onLetters, onPhotos }: { a: Arrange; item: PlacedItem; theme: string; spots: () => Spots; onLetters: () => void; onPhotos: () => void }) {
  const kind = kindOf(item.k);
  const words = isWords(item.k), single = words || item.k === 'photo';
  const color = objectColor(item, theme);
  return (
    <div className="flex flex-col gap-2">
      <div className="sticky -top-4 z-10 -mx-5 -mt-4 flex items-center gap-3 bg-cream px-5 pb-2 pt-4">
        <button type="button" onClick={() => a.select(null)} className="r-up-sm r-press flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full pl-2.5 pr-4 text-sm font-bold"><Icon name="back" size={18} />一覧</button>
        <h2 className="min-w-0 flex-1 truncate text-lg font-extrabold">{labelOf(item.k)}</h2>
        {!single && <button type="button" aria-label="もう1つ置く" disabled={a.full} onClick={() => a.add(item.k, item)} className="r-up-sm r-press grid h-11 w-11 cursor-pointer place-items-center rounded-full disabled:opacity-45"><Icon name="copy" size={20} /></button>}
        {!single && <button type="button" aria-label="消す" onClick={() => a.remove(item.id)} className="r-up-sm r-press grid h-11 w-11 cursor-pointer place-items-center rounded-full text-primary"><Icon name="trash" size={20} /></button>}
      </div>
      <SizeSlider value={item.s} min={L.minScale} max={L.maxScale} onChange={(s) => a.change(item.id, { s }, 'size')} />
      <Slider label="向き" value={item.r} min={-180} max={180} step={1} shown={`${item.r}°`} onChange={(v) => a.change(item.id, { r: wrapDeg(v) }, 'turn')} />
      <Slider label="高さ" value={item.y} min={0} max={L.y} step={0.01} shown={item.y ? `${Math.round(item.y * 100)}cm` : '床'} onChange={(y) => a.change(item.id, { y }, 'lift')} />
      {kind?.tint && (
        <div role="radiogroup" aria-label="色" className="mt-2 grid grid-cols-6 gap-2.5">
          {TINTS.map((t) => (
            <button key={t.id} type="button" role="radio" aria-label={t.label} aria-checked={color === tintColor(t.id)} onClick={() => a.change(item.id, { c: t.id })} className={`${color === t.color ? 'r-down' : 'r-up-sm'} cursor-pointer rounded-2xl p-2`}>
              <span className="block h-8 rounded-[10px]" style={{ background: t.color }} />
            </button>
          ))}
        </div>
      )}
      {item.k === 'photo' && <button type="button" className="r-text self-start text-sub" onClick={onPhotos}>写真を変える・外す</button>}
      {words && (
        <div className="flex flex-wrap gap-x-6">
          <button type="button" className="r-text text-sub" onClick={onLetters}>書体や色を変える</button>
          {item.k === 'text'
            ? <button type="button" className="r-text text-sub" onClick={() => a.apart(spots())}>別々に置く</button>
            : <button type="button" className="r-text text-sub" onClick={() => a.together(spots())}>1つにまとめる</button>}
        </div>
      )}
    </div>
  );
}
