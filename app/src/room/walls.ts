// The wall is the only thing that changes color: one per occasion. Letters and buttons stay red and white (紅白).
import { presetById, type Scene } from '@shared/presets';

export const WALLS: Record<Scene | 'plain', string> = {
  christmas: '#79c2a4',
  birthday: '#8fc6ee',
  newyear: '#ffa3b5',
  plain: '#c6bfea',
};
/** The floor (and the page). Slightly darker than white, so that white highlights show. Same as --color-cream in src/index.css. */
export const FLOOR = '#ebeaf2';
export const wallOf = (presetId?: string) => WALLS[presetById(presetId ?? '')?.scene ?? 'plain'];
