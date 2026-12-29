// Draws each object once on a transparent background. Used only by scripts/object-pictures.mjs.
import * as THREE from 'three';
import { KINDS } from '@shared/items';
import { addLights } from '../presets/common';
import { buildObject, loadModels } from './index';

export async function renderPictures(size: number): Promise<[string, string][]> {
  await loadModels(KINDS.map((k) => k.id));
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size);
  const camera = new THREE.PerspectiveCamera(20, 1, 0.01, 10);
  return KINDS.map(({ id }) => {
    const scene = new THREE.Scene();
    addLights(scene);
    const { group, update } = buildObject({ k: id }, '#d8303f');
    update(0.4);
    scene.add(group);
    const box = new THREE.Box3().setFromObject(group), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const d = (Math.max(s.x + s.z * 0.35, s.y + s.z * 0.35) / 2 / Math.tan(THREE.MathUtils.degToRad(10))) * 1.06 + s.z / 2;
    camera.position.set(c.x + d * 0.3, c.y + d * 0.3, c.z + d * 0.9);
    camera.lookAt(c);
    renderer.render(scene, camera);
    return [id, renderer.domElement.toDataURL('image/webp', 0.9)];
  });
}
