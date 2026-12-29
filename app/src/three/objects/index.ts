import type * as THREE from 'three';
import { kindOf, tintColor, type Item } from '@shared/items';
import { buildModel } from './model';
export { loadModels, modelReady } from './model';

/** Kinds that look better in a color of their own than in the message's theme color. */
const OWN: Record<string, string> = { snowflake: 'white', star: 'gold', lantern: 'red', snowman: 'red', cocoa: 'red', candle: 'white', train: 'red', poinsettia: 'red',
  kadomatsu: 'red', daruma: 'red', shimenawa: 'red', kozuchi: 'red', ema: 'red', tawara: 'red', chochin: 'red', maneki: 'red', torii: 'red', ume: 'pink', zoni: 'red', koma: 'red', partyhat: 'blue', sunflower: 'blue', juice: 'pink' };

/** The main color an object is drawn in; '' when it has none to choose. */
export const objectColor = (item: Pick<Item, 'k' | 'c'>, theme: string) => (kindOf(item.k)?.tint ? tintColor(item.c ?? OWN[item.k]) ?? theme : '');

/** The model has to be there already (loadModels). */
export function buildObject(item: Pick<Item, 'k' | 'c'>, theme: string, small = false): { group: THREE.Group; update: (t: number) => void } {
  const color = objectColor(item, theme);
  return buildModel(item.k, item.k === 'snowflake' && color === '#f7f4ee' ? '#e3f1ff' : color, small); // white ice is a little blue
}
