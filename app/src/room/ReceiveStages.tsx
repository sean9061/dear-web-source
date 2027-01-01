// AR and 3D screens of the recipient page, loaded after the envelope so the first screen appears fast.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { called } from '@shared/lettering';
import type { MessageView } from '@shared/message';
import { presetById } from '@shared/presets';
import { Viewer3D, type Viewer3DHandle } from '@/three/Viewer3D';
import { startItems } from '@shared/designs';
import { modelsIn } from '@/three/arrangement';
import { loadModels } from '@/three/objects';
import { buildPreset } from '@/three/presets';
import { ArSession, type ArPhase } from '@/ar/ArSession';
import { sendReport } from '@/lib/api';
import { externalBrowserUrl } from '@/lib/env';
import { orFail } from '@/lib/load';
import { flush, track as send, trackWait } from '@/lib/track';
import { Icon, PlaceButton, Sheet, Shutter, Tool } from './ui';
import { ArGuide } from './ArGuide';
import { NextButton, NextPanel } from './Next';
import { FLOOR, wallOf } from './walls';

/** The sender trying a message out has no token yet: nothing of that counts as a recipient's visit. */
const track: typeof send = (name, token, props) => { if (token) send(name, token, props); else if (name === 'error') send(name, undefined, { ...props, preview: true }); };

// ---------- shared: capture, menu
export function useCaptureFlow(token: string, presetId = '') {
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const show = (blob: Blob | null) => { if (!blob) return; track('capture', token); setShot({ blob, url: URL.createObjectURL(blob) }); };
  const close = () => { if (shot) URL.revokeObjectURL(shot.url); setShot(null); };
  const name = shot?.blob.type === 'image/png' ? 'message.png' : 'message.jpg';
  const file = () => new File([shot!.blob], name, { type: shot!.blob.type });
  const canShare = shot && 'canShare' in navigator && navigator.canShare?.({ files: [file()] });
  const sheet = (
    <Sheet open={!!shot} onClose={close} title="撮りました">
      {shot && <img src={shot.url} alt="撮った写真" className="mx-auto mb-4 max-h-[26svh] rounded-2xl" />}
      {shot && (canShare
        ? <button className={`r-btn ${token ? 'r-plain' : 'r-main'} w-full`} onClick={() => navigator.share({ files: [file()] }).catch(() => {})}>写真を保存・共有</button>
        : <a href={shot.url} download={name} className={`r-btn ${token ? 'r-plain' : 'r-main'} w-full`}>写真を保存</a>)}
      <p className="mt-2 text-sm text-sub">保存できないときは、写真を長押ししてください。</p>
      {token && <NextPanel token={token} presetId={presetId} />}
    </Sheet>
  );
  return { show, sheet };
}

const REASONS = [['sexual', '性的な内容'], ['violent', '暴力的な内容'], ['harassment', 'いやがらせ・中傷'], ['privacy', '無断で使われた写真'], ['spam', '宣伝・スパム'], ['other', 'その他']];

function MenuSheet({ open, onClose, m }: { open: boolean; onClose: () => void; m: MessageView }) {
  const [view, setView] = useState<'menu' | 'read' | 'report' | 'reported'>('menu');
  const [reason, setReason] = useState('other');
  const [detail, setDetail] = useState('');
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const ext = externalBrowserUrl();
  const close = () => { setView('menu'); setFailed(false); onClose(); };
  const title = { menu: 'このお祝い', read: m.recipientName ? `${called(m.recipientName, m.lettering)}へ` : m.lettering?.title || 'メッセージ', report: '通報する', reported: '通報を受け付けました' }[view];
  return (
    <Sheet open={open} onClose={close} title={title}>
      {view === 'menu' && (
        <div className="flex flex-col gap-3">
          <button className="r-btn r-plain" onClick={() => setView('read')}>メッセージを読む</button>
          {ext && <a href={ext} onClick={() => track('external_browser_click', m.token)} className="r-btn r-plain">ブラウザで開く</a>}
          <button className="r-text self-start text-sub" onClick={() => setView('report')}>不適切な内容を通報する</button>
        </div>
      )}
      {view === 'read' && (
        <div className="flex flex-col gap-4">
          <p className="whitespace-pre-wrap text-lg">{m.body || 'メッセージは書かれていません。'}</p>
          {m.senderName && <p className="font-bold">{m.senderName}より</p>}
          {m.photos.map((p) => <img key={p.slot} src={p.url} alt="添えられた写真" className="w-full rounded-2xl" />)}
          <button className="r-btn r-plain" onClick={() => setView('menu')}>もどる</button>
        </div>
      )}
      {view === 'report' && (
        <form className="flex flex-col gap-1" onSubmit={async (e) => { e.preventDefault(); if (sending) return; setFailed(false); setSending(true); try { await sendReport(m.token, reason, detail); setView('reported'); } catch { setFailed(true); } finally { setSending(false); } }}>
          {REASONS.map(([k, l]) => (
            <label key={k} className="flex min-h-11 cursor-pointer items-center gap-3"><input type="radio" name="reason" className="h-5 w-5 accent-primary" checked={reason === k} onChange={() => setReason(k)} />{l}</label>
          ))}
          <textarea aria-label="くわしい内容" className="r-field my-2" rows={3} maxLength={500} placeholder="くわしい内容（なくても送れます）" value={detail} onChange={(e) => setDetail(e.target.value)} />
          {failed && <p role="alert" className="mb-2 font-bold text-primary">通報を送れませんでした。電波のよい所でもう一度押してください。</p>}
          <button type="submit" disabled={sending} className="r-btn r-main">{sending ? '送っています…' : '通報する'}</button>
        </form>
      )}
      {view === 'reported' && <><p className="mb-5">内容を確認します。</p><button className="r-btn r-plain w-full" onClick={close}>閉じる</button></>}
    </Sheet>
  );
}

/** What is seldom needed: the text to read, another browser, the report. In the corner, away from the controls. */
const MoreButton = ({ onClick, over = false }: { onClick: () => void; over?: boolean }) => (
  <button type="button" onClick={onClick} aria-label="メッセージを読む・通報する" className={`absolute right-3 top-[calc(env(safe-area-inset-top)+10px)] grid h-11 w-11 cursor-pointer place-items-center rounded-full ${over ? 'bg-black/45 text-white' : 'r-float'}`}><Icon name="more" size={26} /></button>
);

function presetContent(m: MessageView) {
  const preset = presetById(m.presetId);
  const color = preset?.themes.find((t) => t.id === m.colorTheme)?.color ?? '#ff5c7a';
  return { recipientName: m.recipientName, body: m.body, senderName: m.senderName, color, photoUrls: m.photos.map((p) => p.url), items: m.items, motion: m.motion, lettering: m.lettering };
}

/** Fetch what the message shows while the envelope is still closed. */
export const prefetch = (m: MessageView) => { for (const p of m.photos) new Image().src = p.url; return loadModels(modelsIn(m.items ?? startItems(m.presetId))); };

// ---------- AR
const FAR: ArPhase[] = ['starting', 'searching', 'aim', 'ready', 'placed'];
const PHASE_TEXT: Record<ArPhase, string> = {
  starting: '準備しています…',
  searching: '机などの平らな所を映して、\nスマホをゆっくり左右に動かしてください',
  aim: 'スマホを下げて、\nタイルの出ている所を映してください',
  ready: '置きたい所に丸を合わせてください',
  lost: '見失いました。置いた辺りを映すと戻ります',
  back: 'ゆっくり左右に動かすと、ぴったり戻ります',
  placed: '近づいて、いろんな向きから見てみよう', // walking around it is what AR is for; what fingers can do is told once one has moved it
};

/** `onLeave`: the sender is trying it out and goes back to the preview. */
export function ArStage({ m, stream, useSensor, onFallback, onLeave }: { m: MessageView; stream: MediaStream; useSensor: boolean; onFallback: (note: string) => void; onLeave?: () => void }) {
  const el = useRef<HTMLDivElement>(null);
  const session = useRef<ArSession | null>(null);
  const [phase, setPhase] = useState<ArPhase>('starting');
  const [placed, setPlaced] = useState(false);
  const [hint, setHint] = useState('');
  const hintTimer = useRef(0);
  const [placedOnce, setPlacedOnce] = useState(false);
  const placedAt = useRef(0); // the shutter comes where the button was: a second tap is no picture
  const [stuck, setStuck] = useState(false); // for a while it could not be put anywhere: there is a way out
  useEffect(() => { if (placedOnce) return; const t = setTimeout(() => setStuck(true), 15_000); return () => clearTimeout(t); }, [placedOnce]);
  const [menu, setMenu] = useState(false);
  const capture = useCaptureFlow(m.token, m.presetId);
  const [clear, setClear] = useState(false); // it stands there and the hint has been read: nothing over the picture
  const told = useRef(false); // once is enough: not again when it was lost for a moment
  useEffect(() => { setClear(phase === 'placed' && !hint && told.current); if (!(phase === 'placed' || phase === 'back') || hint) return; const t = setTimeout(() => { if (phase === 'placed') told.current = true; setClear(true); }, 7000); return () => clearTimeout(t); }, [phase, hint]);

  useEffect(() => {
    let s: ArSession | null = null;
    let cancelled = false, waited = false, firstRing = 0, far: ArPhase = 'starting';
    const from = performance.now();
    (async () => {
      try {
        const built = await buildPreset(m.presetId, presetContent(m));
        if (cancelled) { built.dispose(); return; }
        s = new ArSession(el.current!, built, {
          onPhase: (p, i) => {
            if (p !== 'starting' && !waited) { waited = true; if (m.token) trackWait('ar', performance.now() - from, m.token); }
            if (p === 'ready' && !firstRing) firstRing = performance.now() - from;
            if (FAR.indexOf(p) > FAR.indexOf(far)) far = p;
            setPhase(p); setPlaced(i.placed); setHint('');
          },
          onPlaced: (i) => { placedAt.current = performance.now(); setPlacedOnce(true); track('ar_placed', m.token, { how: i.how, n: i.count }); },
          onPlaceFailed: (found) => {
            setHint(found ? 'タイルの出ている所をタップしてください' : '平らな所を探しています。\nスマホを左右に動かしてください');
            clearTimeout(hintTimer.current);
            hintTimer.current = window.setTimeout(() => setHint(''), 3000);
          },
          onDragged: () => {
            told.current = true;
            setHint('2本指で、大きさと向きも変えられます');
            clearTimeout(hintTimer.current);
            hintTimer.current = window.setTimeout(() => setHint(''), 4000);
          },
          onForgotten: () => {
            setHint('置いた場所を見失いました。\n机などを映して、もう一度置いてください');
            clearTimeout(hintTimer.current);
            hintTimer.current = window.setTimeout(() => setHint(''), 6000);
          },
          onError: (e) => {
            if (cancelled) return;
            track('error', m.token, { where: 'ar', message: String(e).slice(0, 200) });
            onFallback('カメラが止まったので、画面の中で表示しています。');
          },
        });
        session.current = s;
        await orFail(s.start(stream, { useSensor }), 60_000, 'ar');
      } catch (e) {
        if (cancelled) return;
        track('error', m.token, { where: 'ar_start', message: String(e).slice(0, 200) });
        onFallback('AR を始められなかったので、画面の中で表示しています。');
      }
    })();
    // how it goes, sent when leaving AR. Apps close their browser without telling the page, so it is also sent after a while and when the
    // page is hidden; the last one of a visit counts.
    let reported = false;
    const report = (level: 'slam_end' | 'slam_so_far') => {
      if (!s || reported) return;
      if (level === 'slam_end') reported = true;
      const st = s.stats;
      track('ar_level', m.token, { level, far, ring: Math.round(firstRing), frames: st.frames, trackedPct: st.frames ? Math.round((st.tracked / st.frames) * 100) : 0, slamMs: st.frames ? Math.round(st.slamMs / st.frames) : 0, losts: st.losts, mapResets: st.mapResets, resettled: st.resettled });
      flush();
    };
    const end = () => report('slam_end'), hidden = () => { if (document.hidden) report('slam_so_far'); };
    const soFar = setTimeout(() => report('slam_so_far'), 12_000);
    addEventListener('pagehide', end);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      cancelled = true;
      clearTimeout(soFar);
      removeEventListener('pagehide', end);
      document.removeEventListener('visibilitychange', hidden);
      if (s) {
        end();
        s.dispose(); // stops the camera
      }
      // not started yet (e.g. React StrictMode's test unmount): leave the stream to the next run / the page
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the camera picture and the lens are measured once, for the way the phone was held
  const [at] = useState(() => ({ width: innerWidth, upright: innerWidth < innerHeight })); // the width: a keyboard changes only the height
  const [turned, setTurned] = useState(false);
  useEffect(() => { const look = () => setTurned(Math.abs(innerWidth - at.width) > 80); addEventListener('resize', look); return () => removeEventListener('resize', look); }, [at]);

  return (
    <main className="fixed inset-0 overflow-hidden bg-black text-white">
      <div ref={el} className="absolute inset-0" />
      {turned && <p role="status" className="absolute inset-0 z-40 grid place-items-center bg-ink px-6 text-center text-lg font-bold">スマホを{at.upright ? '縦' : '横'}に戻すと続けられます</p>}
      <ArGuide phase={phase} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/55 to-transparent" />
      {/* nothing to read at the top: Chrome on iPhone lays its "Camera access allowed" banner over the first 65 px */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto max-w-md pb-[calc(env(safe-area-inset-bottom)+18px)]">
      <div className="mb-3 px-4"><p role="status" className={`${clear ? 'opacity-0' : ''} transition-opacity duration-500 mx-auto w-fit whitespace-pre-line rounded-2xl bg-cream px-4 py-2.5 text-[15px] font-bold leading-snug [text-wrap:balance] [word-break:auto-phrase] text-ink`}>{hint || (phase === 'lost' && !placed ? '見失いました。さっき映した所をもう一度映してください' : PHASE_TEXT[phase])}</p></div>
      {/* before it stands there is one thing to do, and one button: the round one was taken for it */}
      {!placed ? <div className="pointer-events-auto grid h-20 grid-cols-[66px_1fr_66px] items-center gap-2 px-3">
        {stuck && !onLeave ? <Tool over icon="room" label="カメラなし" onClick={() => { track('ar_level', m.token, { level: '3d', chosen: true, after: 'ar' }); onFallback(''); }} /> : <span />}
        <PlaceButton ready={phase === 'ready'} onClick={() => session.current?.placeOnRing()} />
        {onLeave ? <Tool over icon="back" label="もどる" onClick={onLeave} /> : <span />}
      </div> : <div className="pointer-events-auto grid grid-cols-[1fr_auto_1fr] items-center px-3">
        <div className="flex justify-start">
          <Tool over icon="move" label="置き直す" onClick={() => session.current?.unplace()} disabled={!placedOnce} />
          <Tool over icon="replay" label="もう一度" onClick={() => session.current?.replay()} disabled={!placedOnce} />
        </div>
        <Shutter over onClick={async () => { if (performance.now() - placedAt.current > 800) capture.show((await session.current?.capture()) ?? null); }} />
        <div className="flex min-w-0 justify-end">{onLeave ? <Tool over icon="back" label="もどる" onClick={onLeave} /> : <NextButton over token={m.token} presetId={m.presetId} seen={placedOnce} />}</div>
      </div>}
      </div>
      {!onLeave && <MoreButton over onClick={() => setMenu(true)} />}
      <MenuSheet open={menu} onClose={() => setMenu(false)} m={m} />
      {capture.sheet}
    </main>
  );
}

// ---------- D: 3D without camera
export function View3DStage({ m, note, opening, onCamera, onLeave }: { m: MessageView; note: string; /** the camera is being opened */ opening: boolean; onCamera: () => void; onLeave?: () => void }) {
  const viewer = useRef<Viewer3DHandle>(null);
  const [menu, setMenu] = useState(false);
  const [ready, setReady] = useState(false);
  const [broken, setBroken] = useState(false), [attempt, setAttempt] = useState(0);
  const capture = useCaptureFlow(m.token, m.presetId);
  const [from] = useState(() => performance.now());
  useEffect(() => { if (!ready) return; track('ar_placed', m.token, { how: '3d' }); if (m.token) trackWait('3d', performance.now() - from, m.token); }, [ready, m.token, from]);
  const [noted, setNoted] = useState(false); // read by now: it lies over the picture on a small screen
  useEffect(() => { setNoted(false); const t = setTimeout(() => setNoted(true), 7000); return () => clearTimeout(t); }, [note]);
  const [call, setCall] = useState(false); // seen once around: now on the desk
  useEffect(() => { if (!ready || broken) return; const t = setTimeout(() => setCall(true), 5000); return () => clearTimeout(t); }, [ready, broken]);
  return (
    <main className="fixed inset-0 overflow-hidden" style={{ background: wallOf(m.presetId) }}>
      <Viewer3D key={attempt} ref={viewer} className="absolute inset-0" presetId={m.presetId} content={presetContent(m)} wall={wallOf(m.presetId)} floor={FLOOR} clear={56} foot={176} onReady={() => setReady(true)}
        onError={(e) => { setBroken(true); track('error', m.token, { where: '3d', message: String(e).slice(0, 200) }); }} />
      {broken && ( // the greeting itself is here: it is read, if it cannot stand
        <div className="r-scroll absolute inset-x-0 bottom-[210px] top-0 px-5 pb-4 pt-[calc(env(safe-area-inset-top)+64px)]">
          <div className="r-up mx-auto max-w-md rounded-[24px] p-5">
            {m.recipientName && <p className="text-lg font-extrabold">{called(m.recipientName, m.lettering)}へ</p>}
            {m.lettering?.title && <p className="mt-1 font-bold">{m.lettering.title}</p>}
            <p className="mt-2 whitespace-pre-wrap text-lg">{m.body}</p>
            {m.senderName && <p className="mt-2 font-bold">{m.senderName}より</p>}
            {m.photos.map((p) => <img key={p.slot} src={p.url} alt="添えられた写真" className="mt-3 w-full rounded-2xl" />)}
            <p className="mt-4 text-sm text-sub">立体で出せなかったので、文字で表示しています。</p>
            <button type="button" className="r-btn r-plain mt-3 w-full" onClick={() => { setBroken(false); setAttempt(attempt + 1); }}>もう一度ためす</button>
          </div>
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-md px-5 pb-[calc(env(safe-area-inset-bottom)+20px)]">
        {note && !noted && <p role="status" className="mx-auto mb-4 w-fit rounded-2xl bg-cream px-4 py-2.5 text-[15px] font-bold leading-snug [text-wrap:balance] [word-break:auto-phrase]">{note}</p>}
        {call && (!note || noted) && <p className="r-appear pointer-events-none mx-auto mb-3 w-fit rounded-2xl bg-cream px-4 py-2.5 text-[15px] font-bold leading-snug">カメラで、あなたの机にも立たせてみよう</p>}
        <div className="mb-4 grid grid-cols-[1fr_auto_1fr] items-center">
          <div className="flex justify-start"><Tool icon="replay" label="もう一度" onClick={() => viewer.current?.replay()} /></div>
          <Shutter onClick={async () => capture.show((await viewer.current?.capture()) ?? null)} />
          <div className="flex min-w-0 justify-end">{onLeave ? <Tool icon="back" label="もどる" onClick={onLeave} /> : <NextButton token={m.token} presetId={m.presetId} seen={ready} />}</div>
        </div>
        <button className={`r-btn r-main w-full ${call ? 'r-call' : ''}`} disabled={opening} onClick={onCamera}>{opening ? 'カメラを準備しています…' : '机の上に出してみる'}</button>
      </div>
      {!onLeave && <MoreButton onClick={() => setMenu(true)} />}
      <MenuSheet open={menu} onClose={() => setMenu(false)} m={m} />
      {capture.sheet}
    </main>
  );
}
