// A scene made of items (shared/items.ts): the objects, the text and the photos, each where the sender put it.
// Used by the create page (which changes it while it is shown), the 3D view and AR.
import * as THREE from 'three';
import { isWords, type Item } from '@shared/items';
import type { Part } from '@shared/lettering';
import { buildObject, loadModels, modelReady, objectColor } from './objects';
import { contentFont, disposeTree, loadPhoto, floatingPhoto, SAMPLE_PHOTO, type BuiltPreset, type PresetContent } from './presets/common';
import type { Enter } from '@shared/motion';
import { extent, startMotion } from '@shared/designs';
import { Effects, entrance, type Spot } from './motion';
import { buildWords, fade } from './lettering';
import type { loadFont } from './text';

/** The kinds in a list that have a model to load. */
export const modelsIn = (items: Pick<Item, 'k'>[]) => items.filter((i) => !isWords(i.k) && i.k !== 'photo').map((i) => i.k);

/** An item with a name that stays the same while it is edited. */
export type PlacedItem = Item & { id: string };
let count = 0;
export const newId = () => `i${++count}`;
export const withIds = (items: Item[]): PlacedItem[] => items.map((i) => ({ ...i, id: newId() }));
export const withoutIds = (items: PlacedItem[]): Item[] => items.map(({ id: _id, ...i }) => i);

interface Node { /** half its width before it is placed, and when it comes in */ foot: number; delay: number; id: string; look: string; /** which lines of the words it shows */ lines?: Set<string>; group: THREE.Group; inner: THREE.Group; update(t: number): void; replay(style: Enter): void }

export class Arrangement {
  readonly root = new THREE.Group();
  private nodes = new Map<string, Node>();
  private content: PresetContent;
  private font: Awaited<ReturnType<typeof loadFont>> | null = null;
  private photos = new Map<string, THREE.Texture>();
  private items: PlacedItem[] = [];
  private job = 0;
  private first = true;
  private gone = false;
  /** models that did not come: left out, asked for again with the next content */
  private missing = new Set<string>();
  /** called with nodes that were just built (shadows) */
  onBuilt?: (o: THREE.Object3D) => void;

  /** @param enter how everything comes in the first time; what is added later just pops up */
  constructor(content: PresetContent, private enter: Enter = 'pop') { this.content = content; }

  /** Load what the text, the photos and the objects need, then show them; `items` that came with them wait until then. */
  async setContent(content: PresetContent, items = this.items) {
    const job = ++this.job;
    this.items = items;
    const urls = content.photoUrls ?? [];
    const [font, fresh, failed] = await Promise.all([contentFont(content), Promise.all(urls.filter((u) => !this.photos.has(u)).map(async (u) => [u, await loadPhoto(u, content.color)] as const)), loadModels(modelsIn(items))]);
    if (job !== this.job || this.gone) { for (const [, tex] of fresh) tex.dispose(); return; }
    this.content = content;
    this.font = font;
    this.missing = new Set(failed);
    for (const [u, tex] of fresh) this.photos.set(u, tex);
    this.setItems(this.items);
    for (const [u, tex] of this.photos) if (!urls.includes(u)) { tex.dispose(); this.photos.delete(u); }
  }

  setItems(items: PlacedItem[]) {
    this.items = items;
    if (!this.font) return; // the first setContent shows everything together
    const { recipientName, body, senderName, color, photoUrls = [], lettering, samples } = this.content;
    const wanted = new Set<string>(), late = modelsIn(items).filter((k) => !modelReady(k) && !this.missing.has(k));
    if (late.length) loadModels(late).then((failed) => { failed.forEach((k) => this.missing.add(k)); if (!this.gone) this.setItems(this.items); });
    items.forEach((item, i) => {
      const photo = item.k === 'photo' ? photoUrls[item.p ?? 0] : undefined;
      if (item.k === 'photo' && !(photo && this.photos.has(photo))) return;
      if (modelsIn([item]).length && !modelReady(item.k)) return;
      wanted.add(item.id);
      const look = isWords(item.k) ? JSON.stringify([recipientName, body, senderName, color, lettering, samples]) : item.k === 'photo' ? photo! : item.k + objectColor(item, color);
      let node = this.nodes.get(item.id);
      if (node?.look !== look) {
        const there = node?.lines; // words being written or restyled: only a line that is new makes an entrance
        if (node) this.drop(node);
        node = this.build(item, look, i, there);
        this.nodes.set(item.id, node);
        this.root.add(node.group);
        this.onBuilt?.(node.group);
      }
      place(node.group, item);
    });
    for (const n of [...this.nodes.values()]) if (!wanted.has(n.id)) this.drop(n);
    this.first = false;
  }

  private build(item: PlacedItem, look: string, order: number, there?: Set<string>): Node {
    const group = new THREE.Group(), inner = new THREE.Group();
    group.add(inner);
    group.userData.item = item.id;
    const intro = entrance(this.root, this.first ? this.enter : 'pop');
    const delay = this.first ? order * 0.07 : 0;
    let foot = 0, update = (_t: number) => {}, lines: Set<string> | undefined;
    if (isWords(item.k)) {
      const words = buildWords(this.font!, this.content, item.k === 'text' ? undefined : (item.k as Part));
      inner.add(words.group);
      update = words.update;
      words.parts.forEach((p, i) => intro.add(p, delay + (this.first ? 0.4 : 0) + i * 0.1, there?.has(p.name)));
      lines = new Set(words.parts.map((p) => p.name));
    } else {
      const o = item.k === 'photo' ? floatingPhoto(this.photos.get(look)!, item.p ?? 0) : buildObject(item, this.content.color);
      if (look === SAMPLE_PHOTO) fade(o.group);
      inner.add(o.group);
      if (item.k !== 'photo') { const b = new THREE.Box3().setFromObject(inner); foot = Math.min(0.3, (b.max.x - b.min.x + b.max.z - b.min.z) / 4); }
      update = o.update;
      intro.add(inner, delay);
      intro.side(order % 2 ? 1 : -1);
    }
    return { foot, delay, id: item.id, look, lines, group, inner, update: (t) => { intro.update(t); update(t); }, replay: intro.replay };
  }

  private drop(n: Node) {
    this.root.remove(n.group);
    this.nodes.delete(n.id);
    // the photo's picture is shared between builds; everything else belongs to the node
    n.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); m.customDepthMaterial?.dispose(); for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) mat.dispose(); });
  }

  /** Where objects stand on the floor. */
  spots(): Spot[] { return [...this.nodes.values()].filter((n) => n.foot && n.group.position.y < 0.03).map((n) => ({ x: n.group.position.x, z: n.group.position.z, r: n.foot * n.group.scale.x, delay: n.delay })); }
  group(id: string) { return this.nodes.get(id)?.group ?? null; }
  groups() { return [...this.nodes.values()].map((n) => n.group); }
  update(t: number) { for (const n of this.nodes.values()) n.update(t); }
  replay(style: Enter = 'pop') { for (const n of this.nodes.values()) n.replay(style); }
  dispose() { this.gone = true; for (const tex of this.photos.values()) tex.dispose(); disposeTree(this.root); }
}

export function place(g: THREE.Object3D, i: Pick<Item, 'x' | 'y' | 'z' | 'r' | 's'>) {
  g.position.set(i.x, i.y, i.z);
  g.rotation.y = THREE.MathUtils.degToRad(i.r);
  g.scale.setScalar(i.s);
}

/** How much room a list needs, so that the view can step back far enough. Rough: from positions and typical sizes. */
export function reach(items: Pick<Item, 'k' | 'x' | 'y' | 'z' | 's'>[], words = { half: 0.33, top: 0.8 }) {
  let half = 0.5, top = 0.8;
  for (const i of items) {
    const w = isWords(i.k) ? words.half : extent(i.k).half, h = i.k === 'text' ? words.top : extent(i.k).height;
    half = Math.max(half, (Math.abs(i.x) + w * i.s) * (1 + Math.max(0, i.z) * 0.6)); // nearer looks wider
    top = Math.max(top, i.y + h * i.s);
  }
  return { half: half + 0.06, top };
}

/** Build a preset made of items, with its entrance and effects. */
export async function buildArranged(c: PresetContent, items: Item[], presetId: string): Promise<BuiltPreset> {
  const own = startMotion(presetId);
  let motion = c.motion ?? own;
  const arrange = new Arrangement(c, motion.enter);
  const effects = new Effects(motion, c.color, () => arrange.spots());
  arrange.setItems(items.map((i) => ('id' in i ? (i as PlacedItem) : { ...i, id: newId() })));
  await arrange.setContent(c);
  const root = new THREE.Group();
  root.add(arrange.root, effects.root);
  const replay = () => { arrange.replay(motion.enter); effects.replay(); };
  return {
    root,
    arrange,
    effects,
    async setContent(next) {
      const before = motion;
      motion = next.motion ?? own;
      effects.set(motion, next.color);
      await arrange.setContent(next, next.items ? (next.items as PlacedItem[]) : undefined);
      if (before.enter !== motion.enter || before.burst !== motion.burst || before.air !== motion.air) replay(); // show what was chosen
      return true;
    },
    update(t) { arrange.update(t); effects.update(t); },
    replay,
    dispose: () => { arrange.dispose(); effects.dispose(); },
  };
}
