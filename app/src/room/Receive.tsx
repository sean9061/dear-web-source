// Recipient: envelope (R-02) -> camera explanation (R-04) -> AR with our SLAM (R-05〜R-07), or 3D without camera (D).
// The envelope floats until it is swiped up: the flap follows the finger and the letter comes out.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { called, sender } from '@shared/lettering';
import type { MessageView } from '@shared/message';
import { presetById } from '@shared/presets';
import { startItems } from '@shared/designs';
import { isWords } from '@shared/items';
import { fetchMessage, type FetchResult } from '@/lib/api';
import { loadAr, openCamera, type Camera } from '@/lib/camera';
import { device, externalBrowserUrl } from '@/lib/env';
import { track as send, trackLanding } from '@/lib/track';
import { CameraDemo } from './PhoneInHand';
import Stage, { type StageHandle } from './Stage';
import { EditButton } from './ui';
import { WALLS, wallOf } from './walls';

const loadStages = () => import('./ReceiveStages');
const ArStage = lazy(() => loadStages().then((m) => ({ default: m.ArStage })));
const View3DStage = lazy(() => loadStages().then((m) => ({ default: m.View3DStage })));

type Step = 'envelope' | 'explain' | 'ar' | '3d';

export default function Receive() {
  const { token = '' } = useParams();
  const [res, setRes] = useState<FetchResult | null>(null);
  const navigate = useNavigate();
  const own = !!useLocation().state?.own; // the sender, from the list on the top page: not a visit, and there is a way back
  useEffect(() => {
    fetchMessage(token).then((r) => {
      setRes(r);
      if (own) return;
      if (r.ok) { send('open', token, { inApp: device.inApp, line: device.line }); trackLanding('message', token); }
      else send('open_failed', token, { why: r.reason });
    });
  }, [token, own]);
  return <Opening m={res?.ok ? res.message : null} failed={res && !res.ok ? res.reason : null} token={token} onLeave={own ? () => navigate(-1) : undefined} />;
}

/** Everything the recipient sees. `onLeave`: the sender is looking at it; nothing is counted, and a button leads back. */
export function Opening({ m: message, failed = null, token: of, onLeave }: { m: MessageView | null; failed?: Extract<FetchResult, { ok: false }>['reason'] | null; token: string; onLeave?: () => void }) {
  const token = onLeave ? '' : of;
  const track: typeof send = (name, t, props) => { if (!onLeave) send(name, t, props); };
  const m = message && { ...message, token };
  const [step, setStep] = useState<Step>('envelope');
  const [cameraNote, setCameraNote] = useState(''), [denied, setDenied] = useState(false);
  const arStream = useRef<Camera | null>(null);
  // the camera stream belongs to this page until an AR session takes it; stop it when leaving
  useEffect(() => () => arStream.current?.stream.getTracks().forEach((t) => t.stop()), []);

  useEffect(() => {
    loadStages().catch(() => {});
    loadAr().then((a) => a.preloadAlva()).catch(() => {});
  }, []);

  const got = !!message;
  useEffect(() => { if (message) loadStages().then((s) => s.prefetch(message)).catch(() => {}); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [got]);

  // swipe up anywhere on the screen: the envelope opens as far as the finger has moved; let go past a quarter, or flick, and it opens
  const stage = useRef<StageHandle>(null);
  const from = useRef<{ id: number; y: number; at: number } | null>(null);
  const open = () => { from.current = null; track('envelope_open', token); setStep('explain'); };
  const pulled = (e: React.PointerEvent) => Math.max(0, (from.current!.y - e.clientY) / (innerHeight * 0.42));
  const swipe = {
    onPointerDown: (e: React.PointerEvent) => { if (!from.current) from.current = { id: e.pointerId, y: e.clientY, at: e.timeStamp }; },
    onPointerMove: (e: React.PointerEvent) => { if (from.current?.id === e.pointerId) stage.current?.pull(Math.min(0.8, pulled(e))); },
    onPointerUp: (e: React.PointerEvent) => {
      if (from.current?.id !== e.pointerId) return;
      const k = pulled(e), quick = k > 0.08 && k / Math.max(1, e.timeStamp - from.current.at) > 0.0012;
      if (k > 0.28 || quick) open(); else { from.current = null; stage.current?.pull(0, true); }
    },
    onPointerCancel: () => { from.current = null; stage.current?.pull(0, true); },
  };

  // the camera may open late: after a second tap, after 「カメラなしで見る」, or after the page was left
  const wanted = useRef(0), [opening, setOpening] = useState(false);
  useEffect(() => () => { wanted.current = -1; }, []);
  const stopCamera = () => { arStream.current?.stream.getTracks().forEach((t) => t.stop()); arStream.current = null; };
  async function startCamera() {
    if (opening) return;
    const mine = ++wanted.current;
    setOpening(true);
    try {
      const camera = await openCamera();
      if (mine !== wanted.current) { camera.stream.getTracks().forEach((t) => t.stop()); return; }
      setDenied(false);
      track('camera_allow', token, { sensor: camera.useSensor });
      track('ar_level', token, { level: 'slam' });
      arStream.current = camera;
      setStep('ar');
    } catch (e) {
      if (mine !== wanted.current) return;
      track('camera_deny', token, { error: e instanceof Error ? e.name : String(e) });
      track('ar_level', token, { level: '3d' });
      setDenied(e instanceof Error && e.name === 'NotAllowedError');
      setCameraNote(device.inApp ? 'カメラを使えませんでした。Safari や Chrome で開くと、部屋に飾れることがあります。' : 'カメラを使えなかったので、画面の中で表示しています。');
      setStep('3d');
    } finally { setOpening(false); }
  }

  const wall = m ? wallOf(m.presetId) : WALLS.plain;
  const empty = <div className="fixed inset-0" style={{ background: wall }} />;
  if (m && step === 'ar' && arStream.current) return <Suspense fallback={empty}><ArStage m={m} stream={arStream.current.stream} useSensor={arStream.current.useSensor} onFallback={(note) => { stopCamera(); setCameraNote(note); setStep('3d'); }} onLeave={onLeave} /></Suspense>;
  if (m && step === '3d') return <Suspense fallback={empty}><View3DStage m={m} note={cameraNote} opening={opening} onCamera={() => (denied ? setStep('explain') : startCamera())} onLeave={onLeave} /></Suspense>;

  const ext = denied ? externalBrowserUrl() : null;
  const kinds = m ? [...new Set([...(m.items ?? startItems(m.presetId))].sort((a, b) => Math.abs(a.x) - Math.abs(b.x)).map((i) => i.k).filter((k) => !isWords(k) && k !== 'photo'))].slice(0, 3) : [];
  return (
    <main className={`fixed inset-0 flex flex-col overflow-hidden ${step === 'envelope' && m ? 'touch-none select-none' : ''}`} {...(m && step === 'envelope' ? swipe : {})}>
      <div className="relative flex min-h-0 flex-1 flex-col">
      <Stage ref={stage} className="min-h-0 flex-1" wall={wall} lines={failed ? ['あれ？'] : []}
        envelope={m ? { to: called(m.recipientName, m.lettering), from: m.senderName, open: step !== 'envelope', tied: presetById(m.presetId)?.scene === 'newyear' } : undefined} />
      {m && step === 'explain' && <CameraDemo kinds={kinds} wall={wall} />}
      </div>
      {onLeave && <EditButton label="もどる" onClick={onLeave} className="r-float absolute left-3 top-[calc(env(safe-area-inset-top)+10px)]" />}
      <div key={step} className="r-appear mx-auto flex min-h-[248px] w-full max-w-md shrink-0 flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+24px)]">
        {m && step === 'envelope' && <>
          <h1 className="r-h text-center">{m.senderName ? <><span className="inline-block">{sender(m.senderName)}から、</span><span className="inline-block">お祝いです</span></> : 'お祝いが届きました'}</h1>
          <button onClick={open} aria-label="封筒を開ける" className="mx-auto mt-auto flex cursor-pointer flex-col items-center px-8 pt-3 font-bold text-primary">
            <svg width="44" height="50" viewBox="0 0 44 50" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="r-swipe"><path d="M8 18L22 5l14 13" /><path d="M8 32l14-13 14 13" /><path d="M8 46l14-13 14 13" /></svg>
            <span className="mt-2 text-lg">上にスワイプして開く</span>
          </button>
        </>}
        {m && step === 'explain' && <>
          <h1 className="r-h mt-3">あなたの机に出してみよう</h1>
          {denied ? <p className="mt-1">カメラの使用が許可されていません。{ext ? 'ブラウザで開くと、使えることがあります。' : <>ページを開き直して、確認が出たら「許可」を選んでください。<span className="text-sm text-sub">出ないときは、ブラウザの設定で許可できます。</span></>}</p> : <>
            <p className="mt-1">カメラで机を映すと、お祝いが机の上に現れます。</p>
            <p className="mb-3 mt-1 text-sm text-sub">確認が出たら「許可」を選んでください。映像はどこにも送りません。まわりに気をつけて、立ち止まって見てください。</p>
          </>}
          {ext ? <a href={ext} onClick={() => track('external_browser_click', token)} className="r-btn r-main mt-auto w-full">ブラウザで開く</a>
            : denied ? <button className="r-btn r-main mt-auto w-full" onClick={() => location.reload()}>ページを開き直す</button>
            : <button className="r-btn r-main mt-auto w-full" onClick={startCamera} disabled={opening}>{opening ? 'カメラを準備しています…' : '机の上に出してみる'}</button>}
          <button className="r-text mt-1 w-full" onClick={() => { wanted.current++; setCameraNote(''); track('ar_level', token, { level: '3d', chosen: true }); setStep('3d'); }}>カメラなしで見る</button>
        </>}
        {!m && !failed && <p className="r-late m-auto text-sub">お祝いを読み込んでいます…</p>}
        {failed && <Unavailable reason={failed} token={token} />}
      </div>
    </main>
  );
}

// ---------- R-12 and unknown links
function Unavailable({ reason, token }: { reason: string; token: string }) {
  const [title, text] = reason === 'expired' ? ['公開期間が過ぎました', 'お祝いを見られるのは、作ってから30日間です。']
    : reason === 'network' ? ['通信できませんでした', '電波のよい所で開き直してください。']
    : reason === 'not_found' ? ['メッセージが見つかりませんでした', 'リンクが途中で切れていないか確かめてください。']
    : ['このお祝いは見られなくなりました', '送った人が削除したか、通報を受けて止めています。'];
  return <>
    <h1 className="r-h">{title}</h1>
    <p className="mt-1">{text}</p>
    {reason === 'network' ? <button className="r-btn r-main mt-6 w-full" onClick={() => location.reload()}>開き直す</button>
      : <Link to={`/?from=${token}`} onClick={() => send('create_own_click', token, { from: 'unavailable' })} className="r-btn r-main mt-6 w-full">お祝いをつくる</Link>}
  </>;
}
