// 3D view without camera: the sender's preview (S-08) and the recipient's fallback (D). Drag to turn, pinch to zoom.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { signPicture } from '@/lib/brand';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { startItems } from '@shared/designs';
import { corners, type PlacedItem } from './arrangement';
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
  /** pixels at the top and the bottom that buttons lie on: the message is fitted between them. `side`: how wide the button in the
      upper corner is; what is narrow enough may stand beside it */
  clear?: number;
  side?: number;
  foot?: number;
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

export const Viewer3D = forwardRef<Viewer3DHandle, Props>(function Viewer3D({ presetId, look = presetId, content, className, wall, floor, clear = 0, side = 64, foot = 0, items, edit, onReady, onError }, ref) {
  const wrap = useRef<HTMLDivElement>(null);
  const state = useRef<View | null>(null);
  const photos = JSON.stringify(content.photoUrls);
  const live = useRef({ presetId, look, items, edit, content, photos, side, foot });
  live.current = { presetId, look, items, edit, content, photos, side, foot };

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

    // where the camera should be: as near as everything fits; higher while arranging, from above on request
    const restAngle = controls.getPolarAngle(), MARGIN = 14;
    let shift = 0; // the picture is moved up by this many pixels, into the middle of the free part
    let glide: { dist: number; polar: number; shift: number } | null = null;
    const put = (dist: number, polar: number, up: number) => {
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSphericalCoords(dist, polar, controls.getAzimuthalAngle()));
      shift = up;
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      camera.setViewOffset(w, h, 0, shift, w, h);
    };
    /** The nearest place from which the front of everything is in the free part of the picture. */
    const fit = (points: THREE.Vector3[]) => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1, f = h / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const cos = Math.cos(restAngle), sin = Math.sin(restAngle), low = h < 180; // very low (while typing): use all of it
      const top = low || !clear ? MARGIN / 2 : MARGIN, bottom = h - (low ? MARGIN / 2 : MARGIN + live.current.foot);
      for (let dist = 1; ; dist *= 1.02) {
        const seen = points.map((p) => { const y = p.y - controls.target.y, k = f / (dist - y * cos - p.z * sin); return { x: Math.abs(p.x) * k, y: h / 2 - (y * sin - p.z * cos) * k }; });
        const y0 = Math.min(...seen.map((p) => p.y)), y1 = Math.max(...seen.map((p) => p.y));
        const fits = (from: number) => { const up = (y0 + y1) / 2 - (from + bottom) / 2; return y1 - y0 <= bottom - from && seen.every((p) => p.x <= w / 2 - MARGIN && (low || p.y - up >= clear || p.x <= w / 2 - live.current.side - 8)) ? { dist, up } : null; };
        const found = fits(top) ?? fits(Math.max(top, low ? 0 : clear));
        if (found || dist > 8) return found ?? { dist, up: 0 };
      }
    };
    const aim = (now = false) => {
      const { presetId: id, items: placed, edit: editing, content: c } = live.current;
      const h = el.clientHeight || 1, tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      // while arranging the view stays put, whatever is moved
      const { dist, up } = editing ? { dist: Math.max(1.75, 0.8 / (tanV * camera.aspect)), up: h < 180 ? 0 : -clear / 2 } : fit(corners(placed ?? c.items ?? startItems(id), wordsReach({ title: '', ...c })));
      const polar = !editing ? restAngle : editing.fromAbove ? 0.12 : 1.05;
      controls.minPolarAngle = editing ? 0.05 : Math.min(Math.PI * 0.3, controls.getPolarAngle()); // keep the wall in view
      controls.maxDistance = Math.max(3, dist * 1.6);
      if (now) { glide = null; put(dist, polar, up); } else glide = { dist, polar, shift: up };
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
      aim(true); // sets the projection, too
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
        put(d + (glide.dist - d) * k, p + (glide.polar - p) * k, shift + (glide.shift - shift) * k);
        if (Math.abs(glide.dist - d) < 0.004 && Math.abs(glide.shift - shift) < 1 && Math.abs(glide.polar - p) < 0.004) { glide = null; if (!live.current.edit) controls.minPolarAngle = Math.PI * 0.3; }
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
  // other words, larger letters or another photo: step back or come nearer
  const size = JSON.stringify([wordsReach({ title: '', ...content }), content.photoUrls?.length]);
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
