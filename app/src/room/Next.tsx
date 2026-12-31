// From recipient to sender (R-11): the wide button beside the shutter, and the panel under the photo that was taken. Both lead to the
// top page, opened at the same occasion.
import { Link } from 'react-router';
import { useEffect, useState } from 'react';
import { presetById, type Scene } from '@shared/presets';
import { track } from '@/lib/track';
import { WALLS } from './walls';
import { objectPicture } from '@/look';

const FIGURES: Record<Scene, string[]> = {
  newyear: ['kagami', 'sheep', 'daruma', 'kadomatsu', 'maneki'],
  birthday: ['rabbit', 'bdcake', 'bear', 'balloons', 'gift'],
  christmas: ['santa', 'tree', 'snowman', 'reindeer', 'giftpile'],
};
const sceneOf = (presetId: string): Scene => presetById(presetId)?.scene ?? 'newyear';
export const nextLink = (token: string, presetId?: string) => `/?from=${token}${presetId ? `&for=${sceneOf(presetId)}` : ''}`;

interface Props { token: string; presetId: string }

/** True some seconds after `seen`. */
function useNextDue(seen: boolean) {
  const [due, setDue] = useState(false);
  useEffect(() => { if (!seen) return; const t = setTimeout(() => setDue(true), 8000); return () => clearTimeout(t); }, [seen]);
  return due;
}

/** One after another they hop up. */
const Hopping = ({ kinds, className }: { kinds: string[]; className: string }) => <>
  {kinds.map((k, i) => <span key={k} className="flex h-full min-w-0 flex-1 items-end justify-center"><img src={objectPicture(k)} alt="" width={200} height={200} className={`r-line-up w-auto max-w-none ${className}`} style={{ animationDelay: `${0.25 + i * 0.12}s` }} /></span>)}
</>;

/** Always beside the shutter, as high as it: three figures standing on a button. Some seconds after the message stands in the room they
 *  hop one after another, and again now and then. Red over the camera; beside the red button of the 3D screen it stays pale. */
export function NextButton({ token, presetId, seen, over = false }: Props & { seen: boolean; over?: boolean }) {
  const scene = sceneOf(presetId), due = useNextDue(seen);
  return (
    <Link to={nextLink(token, presetId)} onClick={() => track('create_own_click', token, { from: 'pill', hopped: due })} className="group ml-3 flex h-20 min-w-0 max-w-[140px] flex-1 flex-col justify-end">
      <span aria-hidden className="relative z-10 -mb-[10px] flex justify-center">
        {[0, 1, 2].map((i) => <img key={i} src={objectPicture(FIGURES[scene][i])} alt="" width={200} height={200} className={`-mx-[1.300vw] h-auto w-[clamp(40px,14vw,56px)] max-w-none drop-shadow-[0_1px_2px_rgb(0_0_0/.35)] ${due ? 'r-wave' : ''}`} style={{ animationDelay: `${i * 0.14}s` }} />)}
      </span>
      <span className={`r-btn !min-h-0 h-[42px] !px-0 !text-[clamp(12px,4vw,16px)] tracking-tight !font-extrabold ${over ? 'r-main [--hi:transparent] [--lo:rgb(0_0_0/.3)]' : 'r-plain'}`}>あなたも送ろう</span>
    </Link>
  );
}

export function NextPanel({ token, presetId }: Props) {
  const scene = sceneOf(presetId);
  return (
    <section className="mt-5">
      <div className="flex h-[70px] items-end rounded-[20px] px-3" style={{ background: WALLS[scene] }}><Hopping kinds={[3, 0, 1, 2, 4].map((i) => FIGURES[scene][i])} className="h-[68px]" /></div>
      <h3 className="mt-2 text-center text-xl font-extrabold">次は、あなたの番</h3>
      <p className="text-center text-[15px]">名前とメッセージを入れて、リンクを送るだけ。</p>
      <Link to={nextLink(token, presetId)} onClick={() => track('create_own_click', token, { from: 'capture' })} className="r-btn r-main mt-3 w-full">お祝いをつくる</Link>
    </section>
  );
}
