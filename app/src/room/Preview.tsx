// The finished message on the whole screen. Before its link is made: try it in the room (AR), take a picture, make the link.
// After: hand it over, or go through it as the recipient will. Going back keeps everything that was filled in (it is the same page, Create.tsx).
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { called } from '@shared/lettering';
import type { MessageView } from '@shared/message';
import type { Viewer3DHandle } from '@/three/Viewer3D';
import { loadAr, openCamera, type Camera } from '@/lib/camera';
import { ArStage, useCaptureFlow } from './ReceiveStages';
import { Opening } from './Receive';
import { ShareLink } from './ShareLink';
import { Action, ErrorText, Tool } from './ui';

export function Preview({ draft, viewer, token, changed, kept, busy, error, show, onShow, onLink }: {
  draft: MessageView; viewer: React.RefObject<Viewer3DHandle | null>;
  /** the link, once it is made */ token: string | null; /** a link was made, but the message is a different one now */ changed: boolean; /** this browser remembers it, so it can be deleted later */ kept: boolean;
  busy: boolean; error: string; /** over the preview: AR, or the recipient's screens */ show: 'ar' | 'see' | null; onShow: (what: 'ar' | 'see' | null) => void; onLink: () => void;
}) {
  const navigate = useNavigate();
  const inAr = show === 'ar';
  const [note, setNote] = useState('');
  const camera = useRef<Camera | null>(null);
  const capture = useCaptureFlow('');
  const to = called(draft.recipientName, draft.lettering);
  useEffect(() => {
    loadAr().then((a) => a.preloadAlva()).catch(() => {});
    return () => camera.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);
  // the back gesture may land on the AR step without a camera
  useEffect(() => { if (!inAr) { camera.current?.stream.getTracks().forEach((t) => t.stop()); camera.current = null; } else if (!camera.current) onShow(null); }, [inAr, onShow]);

  const opening = useRef(false);
  const tryInRoom = async () => {
    if (opening.current) return;
    opening.current = true;
    setNote('');
    try { camera.current = await openCamera(); onShow('ar'); } catch (e) { setNote((e as Error)?.name === 'NotAllowedError' ? 'カメラを使えませんでした。ブラウザの設定でカメラを許可すると試せます。' : 'カメラを始められませんでした。ほかのアプリがカメラを使っていないか確かめて、もう一度試してください。'); } finally { opening.current = false; }
  };
  const leaveAr = (why = '') => { setNote(why); onShow(null); };

  if (inAr && camera.current) return <div className="relative z-50"><ArStage m={draft} stream={camera.current.stream} useSensor={camera.current.useSensor} onFallback={() => leaveAr('AR を始められませんでした。')} onLeave={() => leaveAr()} /></div>;

  if (show === 'see') return <div className="relative z-50"><Opening m={draft} token="" onLeave={() => onShow(null)} /></div>;

  const tools = (
    <div className="flex justify-center gap-7">
      <Tool icon="room" label="AR で試す" onClick={tryInRoom} />
      <Tool icon="camera" label="写真を撮る" onClick={async () => capture.show((await viewer.current?.capture()) ?? null)} />
      <Tool icon="replay" label="もう一度" onClick={() => viewer.current?.replay()} />
    </div>
  );
  return (
    <section aria-label="プレビュー" className="r-scroll mx-auto flex max-h-[62%] w-full max-w-md shrink-0 flex-col gap-4 px-5 pb-[calc(env(safe-area-inset-bottom)+22px)] pt-3 md:mx-0 md:max-h-none md:w-[440px] md:justify-center">
      {!token && tools}
      {note && <p role="status" className="text-[15px]">{note}</p>}
      {token ? (
        <>
          <h1 className="r-h text-center">{to ? `${to}に送ろう` : 'お祝いを送ろう'}</h1>
          <ShareLink token={token} to={to} from={draft.senderName} presetId={draft.presetId}>
            <Action icon="eye" label={'相手の画面\nを見る'} onClick={() => onShow('see')} />
            <Action icon="plus" label={'もう1通\nつくる'} onClick={() => navigate('/')} />
          </ShareLink>
          {!kept && <p className="text-sm text-sub">このブラウザには記録を残せないので、あとで送り直したり削除したりできません。リンクをコピーしておいてください。</p>}
        </>
      ) : (
        <>
          <button type="button" className="r-btn r-main w-full" disabled={busy} onClick={onLink}>{busy ? 'つくっています…' : 'リンクをつくる'}</button>
          <ErrorText>{error}</ErrorText>
          <p className="-mt-1 text-sm text-sub">{changed ? '内容を変えたので、新しいリンクになります。前のリンクは、前の内容のまま開けます。' : 'リンクは30日間開けます。不適切な内容は、通報を受けて止めることがあります。'}</p>
          <p className="-mt-2 text-sm text-sub">リンクをつくると、<a href="/terms" target="_blank" rel="noopener" className="underline underline-offset-4">利用規約</a>と<a href="/privacy" target="_blank" rel="noopener" className="underline underline-offset-4">プライバシーポリシー</a>に同意したことになります。</p>
        </>
      )}
      {capture.sheet}
    </section>
  );
}
