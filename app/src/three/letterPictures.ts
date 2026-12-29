// Draws the typefaces, materials and ready-made styles for the 文字 step. Used only by scripts/letter-pictures.mjs.
import * as THREE from 'three';
import { FONTS, LOOKS, SETS, type LetterStyle } from '@shared/lettering';
import { buildWords } from './lettering';
import { addLights } from './presets/common';
import { loadFont } from './text';

export async function renderLetterPictures(size: number): Promise<[string, string][]> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size);
  const camera = new THREE.PerspectiveCamera(20, 1, 0.01, 10);
  const basic = SETS.find((s) => s.id === 'basic')!.style, seal = SETS[0].style;
  const jobs: [string, string, LetterStyle][] = [
    ...FONTS.map((f): [string, string, LetterStyle] => [`font-${f.id}`, 'あ花', { ...basic, font: f.id, color: { name: 'ink' } }]),
    ...LOOKS.map((l): [string, string, LetterStyle] => [`look-${l.id}`, 'あ', { ...seal, look: l.id, thick: 1.6, color: { name: l.id === 'metal' ? 'gold' : 'red' } }]),
    ...SETS.map((s): [string, string, LetterStyle] => [`set-${s.id}`, 'おめ', { ...s.style, idle: 'still' }]),
  ];
  const out: [string, string][] = [];
  for (const [id, text, style] of jobs) {
    const words = { title: '', recipientName: text, body: '', senderName: '', color: '#d8303f', lettering: { title: '', call: '' as const, ...style } };
    const scene = new THREE.Scene();
    addLights(scene);
    for (const o of scene.children) if (o instanceof THREE.Light) o.intensity *= 1.35; // white should look white on a small tile
    const { group } = buildWords(await loadFont(text + '?', style.font), words, 'name');
    scene.add(group);
    const box = new THREE.Box3().setFromObject(group), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const d = (Math.max(s.x, s.y) / 2 / Math.tan(THREE.MathUtils.degToRad(10))) * 1.1 + s.z;
    camera.position.set(c.x + d * 0.22, c.y + d * 0.12, c.z + d * 0.96);
    camera.lookAt(c);
    renderer.render(scene, camera);
    out.push([id, renderer.domElement.toDataURL('image/webp', 0.9)]);
  }
  return out;
}
