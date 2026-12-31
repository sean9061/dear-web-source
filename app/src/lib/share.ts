// What is sent together with a link: a few ways to say it, the sender picks one.
// The names are only here, in the sender's own message. The card under it (worker/index.ts) is fetched and kept by LINE and others: no names there.
import { sender } from '@shared/lettering';
import { CARD, presetById } from '@shared/presets';

/** `to`: 「さくらさん」 or empty; `from`: the sender's name as typed, or empty */
export function shareTexts(to: string, from: string, presetId: string): string[] {
  const card = CARD[presetById(presetId)?.scene ?? 'newyear'], who = sender(from), dear = to ? `${to}へ\n` : '';
  return [
    `${dear}${who ? `${who}から` : ''}特別な${card}が届きました！`,
    `${to ? `${to}に、` : ''}${card}が届いています。\n${who ? `差出人は、${who}。` : ''}中身は、ひらいてのお楽しみ！`,
    `${dear}ひらくと飛び出す${card}です。\n机の上に出してみてね${who ? `。${who}より` : ''}`,
    `${to ? `${to}、` : ''}${card}を作ったよ！\nひらいてみて`,
  ];
}
