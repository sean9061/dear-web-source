// Handing over a finished link: LINE, copy, the phone's share menu, and whatever else fits beside them (children).
// On the preview and, for messages sent earlier, on the top page.
import { useState, type ReactNode } from 'react';
import { track } from '@/lib/track';
import { Action } from './ui';

export function ShareLink({ token, to, children }: { token: string; /** 「さくらさん」, empty for anyone */ to: string; children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const url = `${location.origin}/m/${token}`;
  const text = `${to ? `${to}へ、` : ''}メッセージを送ります。開いてみてね`;
  const lineUrl = `https://line.me/R/share?text=${encodeURIComponent(`${text}\n${url}`)}`;
  const copy = async () => {
    track('share_click', token, { via: 'copy' });
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { prompt('このリンクをコピーしてください', url); }
  };
  const share = async () => {
    track('share_click', token, { via: 'share' });
    try { await navigator.share({ text, url }); } catch (e) { if ((e as Error)?.name !== 'AbortError') await copy(); /* not simply closed */ }
  };
  return (
    <div className="flex flex-col gap-4">
      <a href={lineUrl} target="_blank" rel="noreferrer" onClick={() => track('share_click', token, { via: 'line' })} className="r-btn r-line w-full">LINE で送る</a>
      <div className="-mx-1 flex" aria-live="polite">
        <Action icon={copied ? 'check' : 'copy'} label={copied ? 'コピー\nしました' : 'リンクを\nコピー'} onClick={copy} />
        {'share' in navigator && <Action icon="share" label={'別のアプリ\nで送る'} onClick={share} />}
        {children}
      </div>
    </div>
  );
}
