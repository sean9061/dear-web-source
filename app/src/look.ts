// The New Year objects are shown in real materials (felt, lacquer, straw …); those of the other occasions are smooth.
// `?look=soft` shows the smooth New Year ones in this tab, to compare; `?look=real` goes back.
const REAL = new Set(['sheep', 'lamb', 'kagami', 'mikan', 'kadomatsu', 'pochi', 'daruma', 'shishi', 'maneki', 'crane', 'shimenawa', 'kozuchi', 'ema', 'koban', 'tawara', 'chochin',
  'fuji', 'hinode', 'torii', 'matsu', 'ume', 'sensu', 'kotatsu', 'osechi', 'zoni', 'tai', 'shichirin', 'tako', 'koma', 'hagoita', 'kendama', 'temari']);
export const look = { real: true };
try {
  const asked = new URLSearchParams(location.search).get('look');
  if (asked) sessionStorage.setItem('look', asked);
  look.real = sessionStorage.getItem('look') !== 'soft';
} catch { /* no storage: as usual */ }
export const isReal = (kind: string) => look.real && REAL.has(kind);

/** The small pictures of an object and of a ready-made design. */
export const objectPicture = (kind: string) => `/objects/${isReal(kind) ? 'real/' : ''}${kind}.webp`;
export const designPicture = (id: string) => `/presets/${look.real && id.startsWith('newyear') ? 'real/' : ''}${id}.webp`;
