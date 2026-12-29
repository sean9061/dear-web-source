// A simple room for the 3D view: colored wall, pale floor that continues into the page, soft shadows on the floor
// (none on the wall: the message would appear there a second time).
// The room turns with the viewer, so dragging turns the object as if it stood on a turntable.
import * as THREE from 'three';
import { SUN } from './presets/common';

const WALL_Z = -0.62;

export function addRoom(scene: THREE.Scene, renderer: THREE.WebGLRenderer, wall: string, floorColor: string) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  scene.background = new THREE.Color(wall);
  const room = new THREE.Group();
  const flat = (geo: THREE.BufferGeometry, mat: THREE.Material) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; room.add(m); return m; };

  const floorGeo = new THREE.PlaneGeometry(40, 20);
  const floor = flat(floorGeo, new THREE.MeshBasicMaterial({ color: floorColor }));
  const floorShadow = flat(floorGeo, new THREE.ShadowMaterial({ color: '#2a1f5a', opacity: 0.16 }));
  for (const m of [floor, floorShadow]) { m.rotation.x = -Math.PI / 2; m.position.z = WALL_Z + 10; }
  floor.position.y = -0.002;

  // the scene's sun belongs to the room, so the shadow always falls the same way
  const sun = scene.children.find((o): o is THREE.DirectionalLight => (o as THREE.DirectionalLight).isDirectionalLight);
  if (sun) {
    sun.position.set(...SUN.at);
    sun.intensity = SUN.power;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.radius = 5;
    sun.shadow.bias = -0.0006;
    Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.1, far: 6 });
    room.add(sun, sun.target);
  }
  scene.add(room);
  return {
    turn(azimuth: number) { room.rotation.y = azimuth; },
    castFrom(root: THREE.Object3D) { root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.noShadow) o.castShadow = true; }); },
    dispose() { room.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); },
  };
}
