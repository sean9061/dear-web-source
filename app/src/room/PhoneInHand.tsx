// The hand with the phone: in AR it shows how to move (ArGuide.tsx), before AR what will happen (Receive.tsx).
import { objectPicture } from '@/look';

const INK = '#272347';
/** The user's own hand holding the phone, its screen showing the room. The screen moves against the hand, as a camera picture does.
 *  `show`: what AR is, before the camera is asked for: on the screen the things (`kinds`) stand on the desk. */
export function PhoneInHand({ how, kinds = [], wall = '#8fc6ee' }: { how: 'sweep' | 'down' | 'show'; kinds?: string[]; wall?: string }) {
  const line = { fill: '#fff', stroke: INK, strokeWidth: 3.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
  return (
    <svg viewBox={how === 'show' ? '62 2 146 252' : '0 0 260 270'} className={how === 'show' ? 'h-full' : 'w-[min(72vw,300px,42svh)]'} overflow="visible" aria-hidden>
      <defs><clipPath id="ar-screen"><rect x="91" y="18" width="78" height="148" rx="11" /></clipPath></defs>
      {how !== 'show' && <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {(how === 'sweep' ? ['M22 76L0 98l22 22', 'M238 76l22 22-22 22'] : ['M206 92l20 20 20-20M206 116l20 20 20-20']).map((d, i) => (
          <g key={d} className="ar-arrow" style={{ animationDelay: how === 'sweep' ? `${i * -1.6}s` : undefined }}><path d={d} stroke={INK} strokeWidth="13" /><path d={d} stroke="#fff" strokeWidth="7" /></g>
        ))}
      </g>}
      <g className={{ sweep: 'ar-sweep', down: 'ar-down', show: 'ar-hold' }[how]}>
        {/* palm and wrist, behind the phone */}
        <path {...line} d="M112 252C112 226 100 212 96 186L96 120L164 108C186 122 196 146 192 172C189 196 176 210 176 252" />
        <rect x="98" y="226" width="92" height="40" rx="12" fill="#d62f2a" stroke={INK} strokeWidth="3.5" />
        <rect x="85" y="12" width="90" height="160" rx="17" fill={INK} />
        <rect x="83.500" y="52" width="3" height="20" rx="1.500" fill={INK} /><rect x="173.500" y="46" width="3" height="28" rx="1.500" fill={INK} />
        <rect x="87.500" y="14.500" width="85" height="155" rx="14.500" fill="none" stroke="#8a86a8" strokeWidth="1.500" />
        <g clipPath="url(#ar-screen)">
          <g className={{ sweep: 'ar-view', down: 'ar-view-down', show: '' }[how]}>
            <rect x="20" y="-70" width="220" height="158" fill={wall} />
            <rect x="20" y="84" width="220" height="170" fill="#d9c3a5" />
            {how !== 'show' && <rect x="52" y="34" width="34" height="50" rx="3" fill="#6ea9d6" />}{how !== 'show' && <><path d="M157 66h6a5.500 5.500 0 010 13h-6" fill="none" stroke="#f3f1fa" strokeWidth="4" /><path d="M134 60h24v24a7 7 0 01-7 7h-10a7 7 0 01-7-7z" fill="#f3f1fa" /></>}
            {how !== 'show' && [0, 1, 2, 3, 4, 5].map((c) => [0, 1, 2].map((r) => {
              const y = [96, 114, 137][r], h = [14, 18, 23][r], x = (yy: number, u: number) => 130 + (u - 3) * (16 + (yy - 84) * 0.28);
              const p = 1.6;
              return <path key={`${c}${r}`} className="ar-tile" style={{ animationDelay: `${c * 0.12 + r * 0.06}s` }} fill="#fff" d={`M${x(y, c) + p} ${y}L${x(y, c + 1) - p} ${y}L${x(y + h, c + 1) - p} ${y + h}L${x(y + h, c) + p} ${y + h}Z`} />;
            }))}
          </g>
          <g className={how === 'show' ? 'ar-ring' : ''}><ellipse cx="130" cy="124" rx="24" ry="12" fill="none" stroke="#fff" strokeWidth="8" /><ellipse cx="130" cy="124" rx="24" ry="12" fill="none" stroke="#d62f2a" strokeWidth="4.500" /></g>
          {[2, 0, 1].filter((i) => kinds[i]).map((i) => <image key={i} href={objectPicture(kinds[i])} {...[{ x: 93, y: 46, width: 76, height: 76 }, { x: 90, y: 94, width: 48, height: 48 }, { x: 133, y: 57, width: 38, height: 38 }][i]} className="ar-stand" style={{ animationDelay: `${i * 0.14}s` }} />)}
        </g>
        <rect x="118" y="23" width="24" height="7" rx="3.500" fill={INK} />
        {/* fingertips around the left edge, thumb on the right */}
        {[98, 116, 134, 151].map((y, i) => <rect key={y} {...line} x={77 + (i === 0 ? 1 : i === 3 ? 3 : 0)} y={y} width={[18, 19, 18, 15][i]} height="15" rx="7.500" />)}
        <path {...line} d="M191 176C196 150 188 130 172 112C163 102 151 108 155 120C160 133 163 142 163 154C163 170 168 182 178 192" />
        <path d="M163 116c2-3 5-3 7-1" fill="none" stroke={INK} strokeWidth="2.500" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** What AR is, for somebody who has never used it: the desk is empty, on the phone the greeting stands on it. Covers the picture above the words. */
export function CameraDemo({ kinds, wall }: { kinds: string[]; wall: string }) {
  return (
    <div role="img" aria-label="スマホのカメラで机を映すと、画面の中の机にお祝いが立つ" className="ar-demo absolute inset-0 flex items-center justify-center overflow-hidden" style={{ background: wall }}>
      <div className="absolute inset-x-0 bottom-0 top-[42%] bg-[#d9c3a5]" />
      <svg viewBox="0 0 60 50" className="absolute left-[5%] top-[calc(42%-30px)] w-[60px]" aria-hidden><path d="M38 12h7a9 9 0 010 20h-7" fill="none" stroke="#f3f1fa" strokeWidth="6" /><path d="M4 4h36v32a10 10 0 01-10 10H14A10 10 0 014 36z" fill="#f3f1fa" /></svg>
      <div className="absolute inset-x-0 bottom-0 top-[7%] flex justify-center"><PhoneInHand how="show" kinds={kinds} wall={wall} /></div>
    </div>
  );
}
