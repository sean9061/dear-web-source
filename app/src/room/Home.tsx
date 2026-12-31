// S-01: what is it for? Only that, and the whole top changes with it; the rest is asked on the page it leads to (Create.tsx). Arriving with ?from=<token> (from a received message) records the parent for circulation.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { called } from '@shared/lettering';
import { presetsOf, SCENES, type Scene } from '@shared/presets';
import { LegalLinks } from './Legal';
import { deleteMessage, forgetSent, listSent, type SentItem } from '@/lib/api';
import { PARENT_KEY } from '@/lib/track';
import { ShareLink } from './ShareLink';
import { Parade } from './Parade';
import { Action, ErrorText, Logo, Sheet } from './ui';
import { WALLS } from './walls';
import { objectPicture } from '@/look';

/** What stands on each button (public/objects). */
const FIGURE: Record<Scene, string> = { newyear: 'sheep', birthday: 'bdcake', christmas: 'tree' };

/** The words of the top page, by occasion: what the desk turns into, and what is made. */
const OPENS: Record<Scene, string> = { newyear: 'お正月', birthday: 'パーティー', christmas: 'クリスマス' };
const MAKE: Record<Scene, string> = { newyear: '年賀状', birthday: '誕生日カード', christmas: 'クリスマスカード' };

export default function Home() {
  const [params, setParams] = useSearchParams();
  const [from] = useState(() => params.get('from')); // arrived from a received message
  const scenes = SCENES.filter((s) => s.available);
  const [scene, setScene] = useState(scenes.find((s) => s.id === params.get('for'))?.id ?? scenes[0].id); // from a received message: the same occasion
  const [sent, setSent] = useState(listSent);
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState<SentItem | null>(null);

  useEffect(() => {
    // out of the address: whoever is given it could open the greeting this visitor received
    if (params.has('from')) setParams((p) => { p.delete('from'); return p; }, { replace: true });
    if (from && /^[A-Za-z0-9_-]{16,64}$/.test(from)) try { sessionStorage.setItem(PARENT_KEY, from); } catch { /* ignore */ }
  }, [params, setParams, from]);

  return (
    <main className="min-h-full pb-14">
      <Parade scene={scene} className="h-[clamp(150px,calc(100svh-520px),44svh)]">
        <p className="absolute left-4 top-[calc(env(safe-area-inset-top)+12px)] rounded-[17px] bg-cream py-2 pl-2 pr-3.5 shadow-[3px_4px_10px_rgb(39_35_71/.22)]"><Logo size={30} /></p>
      </Parade>
      <div className="pointer-events-none relative mx-auto max-w-md px-5 pt-[clamp(52px,10.5svh,92px)] [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
        <h1 className="r-h r-over !text-[clamp(27px,8.4vw,34px)] !leading-[1.3]">{(from ? ['今度は、', 'あなたから送ろう'] : ['ひらいたら、', `机の上が${OPENS[scene]}`]).map((t) => <span key={t} className="block whitespace-nowrap">{t}</span>)}</h1>
        <p className="r-over mt-1.5 text-[clamp(14px,4vw,15px)] font-bold">{['ARのお祝いを、リンクで送れます。', '受け取る人は、アプリなしで見られます。'].map((t) => <span key={t} className="block">{t}</span>)}</p>

        <div data-stop role="radiogroup" aria-label="何のお祝いですか" className="mt-6 grid grid-cols-3 gap-3.5">
          {scenes.map((s) => {
            const on = s.id === scene;
            return (
              <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => setScene(s.id)} className={`${on ? 'r-down' : 'r-up'} group cursor-pointer rounded-[24px] p-2 pb-2.5 font-extrabold`}>
                <span className="relative block h-[clamp(72px,12svh,104px)]">
                  <span className="absolute inset-x-0 bottom-0 top-2 origin-bottom scale-y-0 rounded-[17px] opacity-0 transition duration-300 ease-out group-aria-checked:scale-y-100 group-aria-checked:opacity-100" style={{ background: WALLS[s.id] }} />
                  <img src={objectPicture(FIGURE[s.id])} alt="" width={200} height={200} className={`absolute inset-x-0 bottom-0 mx-auto h-full w-auto max-w-none object-contain transition-transform duration-300 ${on ? 'r-hop' : 'scale-[.8]'}`} />
                </span>
                <span className="mt-1.5 block whitespace-nowrap text-[clamp(13px,3.9vw,16px)] leading-tight">{s.label}</span>
              </button>
            );
          })}
        </div>
        <Link to={`/create/${presetsOf(scene)[0].id}`} className="r-btn r-main mt-5 w-full">{MAKE[scene]}をつくる</Link>

        {sent.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-1 font-extrabold">送ったお祝い</h2>
            <ul className="mt-3 flex flex-col gap-4">
              {sent.slice(0, all ? undefined : 5).map((s) => (
                <li key={s.token}>
                  <button type="button" onClick={() => setPicked(s)} className="r-up-sm r-press flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-4">
                    <span className="truncate font-bold">{s.recipientName ? `${called(s.recipientName, s)}へ` : s.title || 'お祝い'}</span>
                    <span className="shrink-0 text-sm text-sub">{new Date(s.createdAt).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric' })}</span>
                  </button>
                </li>
              ))}
            </ul>
            {!all && sent.length > 5 && <button type="button" onClick={() => setAll(true)} className="r-text mt-3 w-full">ほかの{sent.length - 5}通も見る</button>}
          </section>
        )}
        <footer className="mt-12"><LegalLinks /></footer>
      </div>
      {picked && <SentSheet key={picked.token} item={picked} onClose={() => setPicked(null)} onGone={() => { setSent(listSent()); setPicked(null); }} />}
    </main>
  );
}

/** A message sent from this device: hand over its link again, look at the recipient's screens, delete it (M-03). */
function SentSheet({ item, onClose, onGone }: { item: SentItem; onClose: () => void; onGone: () => void }) {
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const to = called(item.recipientName, item);
  const remove = async () => {
    setError('');
    try { await deleteMessage(item.token, item.editToken); } catch { setError('削除できませんでした。電波のよい所でもう一度押してください。'); return; }
    forgetSent(item.token);
    onGone();
  };
  return (
    <Sheet open onClose={onClose} title={asking ? '削除しますか' : to ? `${to}へ` : item.title || 'お祝い'}>
      {asking ? <>
        <p className="mb-5">{to || '受け取った人'}も、このリンクを開けなくなります。</p>
        <ErrorText>{error}</ErrorText>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <button className="r-btn r-plain" onClick={() => { setAsking(false); setError(''); }}>やめる</button>
          <button className="r-btn r-main" onClick={remove}>削除する</button>
        </div>
      </> : (
        <ShareLink token={item.token} to={to} from={item.senderName} presetId={item.presetId}>
          <Action icon="eye" label={'相手の画面\nを見る'} onClick={() => navigate(`/m/${item.token}`, { state: { own: true } })} />
          <Action icon="trash" label={'お祝いを\n削除する'} onClick={() => setAsking(true)} />
        </ShareLink>
      )}
    </Sheet>
  );
}
