// Miniatury mebli z modeli 3D. Zastępują zdjęcie, gdy sklep go nie ma albo nie da się go wczytać.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { buildItem, disposeObject } from './models3d.js';
import { LAYOUTS, LAYOUT_ID } from './layouts.js';

const SIZE = 320;
const cache = new Map();
let kit = null, chain = Promise.resolve(), idle = 0;

function makeKit() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  pmrem.dispose();
  // światło głównie z jednej strony: przy równym oświetleniu białe meble są płaską białą plamą
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.position.set(-1.5, 4, 2.5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d0c4, 0.4), sun);
  return { renderer, scene, camera: new THREE.PerspectiveCamera(28, 1, 0.01, 50) };
}
// po chwili bez pracy oddaje kontekst WebGL: telefony mają ich mało
function release() {
  if (!kit) return;
  kit.scene.environment.dispose();
  kit.renderer.dispose();
  kit.renderer.forceContextLoss();
  kit = null;
}

function render(item) {
  clearTimeout(idle);
  idle = setTimeout(release, 8000);
  kit ||= makeKit();
  const { renderer, scene, camera } = kit;
  const L = LAYOUTS[LAYOUT_ID];
  const g = buildItem({ ...item, x: 0, y: 0, rot: 0 }, { H: L.height, L, night: false });
  scene.add(g);
  const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3());
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
  // od przodu, lekko z góry i z prawej; odległość dobrana tak, żeby narożniki mebla mieściły się w kadrze
  const dir = new THREE.Vector3(0.4, 0.3, 1).normalize(), v = new THREE.Vector3();
  let dist = (b.getSize(v).length() || 1) * 2;
  for (let i = 0; i < 4; i++) {
    camera.position.copy(c).addScaledVector(dir, dist);
    camera.lookAt(c);
    camera.updateMatrixWorld();
    dist *= Math.max(...corners.map((q) => Math.max(Math.abs(v.copy(q).project(camera).x), Math.abs(v.y)))) / 0.9;
  }
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/webp', 0.85);
  scene.remove(g);
  disposeObject(g);
  return url;
}

// Adres obrazka albo null, gdy przeglądarka nie ma WebGL. Kolejne miniatury powstają po jednej, żeby nie zacinać strony.
export function itemThumb(item) {
  const { type, prod, w, d, h, mat, mat2, mat3, params } = item;
  const key = JSON.stringify([type, prod, w, d, h, mat, mat2, mat3, params]);
  if (!cache.has(key)) {
    chain = chain.then(() => new Promise((r) => setTimeout(r))).then(() => render(item)).catch(() => null);
    cache.set(key, chain);
  }
  return cache.get(key);
}
