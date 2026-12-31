// 3D view without camera: the sender's preview (S-08) and the recipient's fallback (D). Drag to turn, pinch to zoom.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { signPicture } from '@/lib/brand';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { startItems } from '@shared/designs';
import { reach, type PlacedItem } from './arrangement';
import { wordsReach } from './lettering';
import { attachEditor, type ItemChange } from './editor';
import { buildPreset, type BuiltPreset, type PresetContent } from './presets';
import { presetById } from '@shared/presets';
import { addLights } from './presets/common';
import { addRoom } from './room';

export interface Viewer3DHandle {
  replay(): void;
  /** PNG of the current view */
  capture(): Promise<Blob | null>;
}

interface Props {
  presetId: string;
  /** when this changes everything comes in again (the design, if not given) */
  look?: string;
  content: Omit<PresetContent, 'title'>;
  className?: string;
  /** colors of the room it stands in */
  wall: string;
  floor: string;
  /** pixels at the top that buttons lie on: the message is fitted below them */
  clear?: number;
  /** the arrangement, while it is being made (otherwise `content.items`) */
  items?: PlacedItem[];
  /** let the items be moved with fingers */
  edit?: { selected: string | null; fromAbove: boolean; onSelect: (id: string | null) => void; onChange: (id: string, c: ItemChange) => void };
  onReady?: () => void;
  onError?: (e: unknown) => void;
}
interface View {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; controls: OrbitControls;
  room: ReturnType<typeof addRoom>; editor: ReturnType<typeof attachEditor>;
  built: BuiltPreset | null; look: string; photos: string;
  /** step the camera to the place that suits the mode; `now` without gliding */
  aim(now?: boolean): void;
}

export const Viewer3D = forwardRef<Viewer3DHandle, Props>(function Viewer3D({ presetId, look = presetId, content, className, wall, floor, clear = 0, items, edit, onReady, onError }, ref) {
  const wrap = useRef<HTMLDivElement>(null);
  const state = useRef<View | null>(null);
  const photos = JSON.stringify(content.photoUrls);
  const live = useRef({ presetId, look, items, edit, content, photos });
  live.current = { presetId, look, items, edit, content, photos };

  // renderer, once
  useEffect(() => {
    const el = wrap.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); } catch (e) { onError?.(e); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(wall);
    addLights(scene);
    const room = addRoom(scene, renderer, wall, floor);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 50);
    camera.position.set(0, 0.62, 1.55);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.36, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 0.6;
    controls.maxDistance = 3;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    const inset = () => (el.clientHeight < 180 ? 0 : clear); // very low (while typing): use all of it
    // where the camera should be: far enough for everything to fit, higher while arranging, from above on request
    const restAngle = controls.getPolarAngle();
    let glide: { dist: number; polar: number } | null = null;
    const put = (dist: number, polar: number) => camera.position.copy(controls.target).add(new THREE.Vector3().setFromSphericalCoords(dist, polar, controls.getAzimuthalAngle()));
    const aim = (now = false) => {
      const { presetId: id, items: placed, edit: editing, content: c } = live.current;
      const { half, top } = reach(placed ?? c.items ?? startItems(id), wordsReach({ title: '', ...c }));
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const room = 1 - Math.min(0.4, inset() / (el.clientHeight || 1));
      // while arranging the view stays put, whatever is moved
      const dist = editing ? Math.max(1.75, 0.8 / (tanV * camera.aspect)) : Math.max(1.55, Math.max(0.6, half) / (tanV * camera.aspect), (top - 0.28) / (tanV * room));
      const polar = !editing ? restAngle : editing.fromAbove ? 0.12 : 1.05;
      controls.minPolarAngle = editing ? 0.05 : Math.min(Math.PI * 0.3, controls.getPolarAngle()); // keep the wall in view
      controls.maxDistance = Math.max(3, dist * 1.6);
      if (now) { glide = null; put(dist, polar); } else glide = { dist, polar };
    };
    const editor = attachEditor(el, camera, controls, () => state.current?.built?.arrange, {
      onSelect: (id) => live.current.edit?.onSelect(id),
      onChange: (id, c) => live.current.edit?.onChange(id, c),
    }, () => !!live.current.edit);
    scene.add(editor.marker);
    controls.addEventListener('start', () => { glide = null; });
    state.current = { renderer, scene, camera, controls, room, editor, built: null, look, photos, aim };

    const resize = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.setViewOffset(w, h, 0, -inset() / 2, w, h);
      camera.updateProjectionMatrix();
      aim(true);
      renderer.render(scene, camera); // a canvas that changes its size is black until it is drawn again
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();
    const timer = new THREE.Timer();
    renderer.setAnimationLoop(() => {
      timer.update();
      if (glide) {
        const d = controls.getDistance(), p = controls.getPolarAngle();
        const k = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0.14;
        put(d + (glide.dist - d) * k, p + (glide.polar - p) * k);
        if (Math.abs(glide.dist - d) < 0.004 && Math.abs(glide.polar - p) < 0.004) { glide = null; if (!live.current.edit) controls.minPolarAngle = Math.PI * 0.3; }
      }
      controls.update();
      editor.update();
      room.turn(controls.getAzimuthalAngle());
      state.current?.built?.update(timer.getElapsed());
      renderer.render(scene, camera);
    });
    return () => {
      ro.disconnect();
      renderer.setAnimationLoop(null);
      editor.dispose();
      controls.dispose();
      room.dispose();
      state.current?.built?.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // an iPhone keeps few of these, and gives the memory back late: the next view would stay dark
      renderer.domElement.remove();
      state.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wall, floor, clear]);

  // (re)build the preset when what it shows changes; debounce typing
  const key = JSON.stringify([look, content]);
  useEffect(() => {
    let cancelled = false;
    const another = state.current?.built && state.current.look !== look; // another design was picked: at once
    const t = setTimeout(async () => {
      try {
        // an arrangement on screen takes new words or a new photo without starting over
        const shown = state.current?.look === look ? state.current.built : null;
        if (shown) {
          state.current!.photos = photos;
          if (await shown.setContent({ title: presetById(presetId)!.title, ...content, items: live.current.items })) return;
        }
        const built = await buildPreset(presetId, { ...content, items: live.current.items ?? content.items });
        const s = state.current;
        if (cancelled || !s) { built.dispose(); return; }
        if (s.built) { s.scene.remove(s.built.root); s.built.dispose(); }
        s.room.castFrom(built.root);
        built.effects.onBuilt = (o) => s.room.castFrom(o);
        if (built.arrange) {
          built.arrange.onBuilt = (o) => s.room.castFrom(o);
          if (live.current.items) built.arrange.setItems(live.current.items);
        }
        s.scene.add(built.root);
        s.built = built;
        s.look = look;
        s.photos = photos;
        s.aim(true);
        onReady?.();
      } catch (e) { onError?.(e); }
    }, another ? 0 : 250);
    return () => { cancelled = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    // another design is built with its own; photos that were just added or taken away are loaded first and bring the items along
    const s = state.current;
    if (items && s?.look === live.current.look && s.photos === live.current.photos) s.built?.arrange?.setItems(items);
  }, [items]);
  const editing = !!edit;
  useEffect(() => { state.current?.editor.select(edit?.selected ?? null); }, [edit?.selected, items]);
  useEffect(() => { state.current?.aim(); }, [editing, edit?.fromAbove]);
  // larger letters or another photo: step back a little
  const size = JSON.stringify([content.lettering?.size, content.lettering?.shape, content.photoUrls?.length]);
  useEffect(() => { if (!live.current.edit) state.current?.aim(); }, [size]);

  useImperativeHandle(ref, () => ({
    replay: () => state.current?.built?.replay(),
    capture: () => new Promise((res) => {
      const from = state.current?.renderer.domElement;
      if (!from) return res(null);
      const c = document.createElement('canvas'); c.width = from.width; c.height = from.height;
      const g = c.getContext('2d')!;
      g.drawImage(from, 0, 0);
      signPicture(g, c.width, c.height, c.width / from.clientWidth, 'floor');
      c.toBlob(res, 'image/png');
    }),
  }), []);

  return <div ref={wrap} className={className} />;
});
