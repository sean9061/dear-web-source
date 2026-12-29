// The shapes of the DeAR logo, drawn by the user's sketch (2026-12-28): a comma ("Dear,") pressed into a raised button.
// scripts/build-logo.mjs makes the pictures in public/ from these.

/** The word, drawn with a round pen WORD.pen wide. viewBox = x y w h */
export const WORD = {
  box: [-6, -6, 399, 112] as const,
  pen: 17,
  d: 'M3 3H27A47 47 0 0 1 27 97H3ZM108 60H182A37 37 0 1 0 171 86M204 97L246 3L288 97M219 66H273M322 97V3H354A28 28 0 0 1 354 59H322M354 59L384 97',
};
/** 66 wide, 100 high; its middle for the eye is at (33.5, 50) */
export const COMMA = 'M33 0C53 0 66 17 66 42C66 72 47 96.500 19 100C13.500 100.500 11.500 95 16 92.500C28.500 85.500 35 76 35 64.500Q35 60.500 31 60.200C13.500 59 0 46.500 0 30C0 13 14 0 33 0Z';
/** public/mark.webp: the button and the light around it. The button itself is this part of the picture's side. */
export const MARK_TILE = 0.72;
