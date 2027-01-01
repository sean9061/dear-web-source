// What to do next in AR, drawn over the camera picture: move the phone, point it at the desk, tap the ring.
import { AIM_Y, type ArPhase } from '@/ar/ArSession';
import { PhoneInHand } from './PhoneInHand';

/** The fingertip is at the ring, which lies at the middle of the picture. */
function TapHere() {
  return (
    <div className="absolute left-1/2" style={{ top: `${AIM_Y * 100}%` }}>
      <svg viewBox="0 0 72 90" width="76" height="95" className="ar-tap absolute -left-[32px] -top-[5px]" aria-hidden>
        <path d="M30 4c-4.400 0-7.500 3.300-7.500 7.700V50l-4.200-5.200c-3-3.600-7.800-4-11-1.400-3 2.500-3.300 6.900-.9 10.200l15.600 22C26 81.500 31.500 84 38 84h6c12.500 0 21-8.500 21-21V47c0-4-3-7-6.700-7-1.600 0-3 .5-4.100 1.400C53.300 38.200 50.700 36 47.500 36c-1.800 0-3.400.6-4.600 1.600C41.800 35.200 39.900 34 37.500 34V11.700C37.500 7.300 34.400 4 30 4z" fill="#fff" stroke="#272347" strokeWidth="3" strokeLinejoin="round" />
        <path d="M37.500 36v12M47 40v9M56.500 43v7" stroke="#272347" strokeWidth="2.500" strokeLinecap="round" />
      </svg>
      <p className="absolute top-[104px] w-max -translate-x-1/2 rounded-full bg-primary px-5 py-1.5 text-[19px] font-extrabold text-white shadow-[inset_2px_2px_4px_#ee6a62,inset_-2px_-3px_5px_#a81f1c,0_4px_14px_rgb(0_0_0/.35)]">ここをタップ</p>
    </div>
  );
}

export function ArGuide({ phase }: { phase: ArPhase }) {
  return (
    <div className="pointer-events-none absolute inset-0">
      {(phase === 'searching' || phase === 'aim') && <div className="absolute inset-x-0 top-[max(76px,15%)] flex justify-center"><PhoneInHand how={phase === 'aim' ? 'down' : 'sweep'} /></div>}
      {phase === 'ready' && <TapHere />}
    </div>
  );
}
