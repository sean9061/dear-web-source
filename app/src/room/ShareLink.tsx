// Handing over a finished link: LINE, copy, the phone's share menu, and whatever else fits beside them (children).
// On the preview and, for messages sent earlier, on the top page.
import { useState, type ReactNode } from 'react';
import { shareTexts } from '@/lib/share';
import { track } from '@/lib/track';
import { Action, Icon } from './ui';

export function ShareLink({ token, to, from = '', presetId, children }: { token: string; /** 「さくらさん」, empty for anyone */ to: string; /** the sender's name as typed */ from?: string; presetId: string; children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const url = `${location.origin}/m/${token}`;
  const texts = shareTexts(to, from, presetId), [say, setSay] = useState(0), text = texts[say];
  const lineUrl = `https://line.me/R/share?text=${encodeURIComponent(`${text}\n${url}`)}`;
  const copy = async () => {
    track('share_click', token, { via: 'copy', say });
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { prompt('このリンクをコピーしてください', url); }
  };
  const share = async () => {
    track('share_click', token, { via: 'share', say });
    try { await navigator.share({ text, url }); } catch (e) { if ((e as Error)?.name !== 'AbortError') await copy(); /* not simply closed */ }
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="r-down rounded-2xl px-4 pb-1 pt-3">
        <p aria-live="polite" aria-label="いっしょに送る言葉" className="min-h-[3lh] whitespace-pre-line text-[15px] font-bold leading-snug [word-break:auto-phrase]">{text}</p>
        <button type="button" onClick={() => setSay((say + 1) % texts.length)} className="r-text -mr-1 ml-auto flex items-center gap-1.5 text-sm"><Icon name="replay" size={16} />ほかの言い方</button>
      </div>
      <a href={lineUrl} target="_blank" rel="noreferrer" onClick={() => track('share_click', token, { via: 'line', say })} className="r-btn r-line w-full">LINE で送る</a>
      <div className="-mx-1 flex" aria-live="polite">
        <Action icon={copied ? 'check' : 'copy'} label={copied ? 'コピー\nしました' : 'リンクを\nコピー'} onClick={copy} />
        {'share' in navigator && <Action icon="share" label={'別のアプリ\nで送る'} onClick={share} />}
        {children}
      </div>
    </div>
  );
}
