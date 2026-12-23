// Modele 3D mebli (proceduralne) + menedżer materiałów Three.js.
// Układ lokalny elementu: X – szerokość, Y – wysokość (0 = spód), Z – głębokość, przód = +Z.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { MATS, FLOORS, FINISHES } from './materials.js';
import { TEX, rugCanvas, tvScreenCanvas, ambilightCanvas, artCanvas } from './textures.js';
import { rng, hashStr, shade } from './util.js';
import { isRound, cornerDims, skinOutline } from './catalog.js';
import { lookOf } from './looks.js';

const S = 0.01; // cm -> m

// ---------------------------------------------------------------------------
// Tekstury i materiały
// ---------------------------------------------------------------------------
const texCache = new Map();
let maxAniso = 4;
export function setMaxAnisotropy(a) {
  maxAniso = Math.min(8, a || 4);
}
export function getTexture(name) {
  if (texCache.has(name)) return texCache.get(name);
  const def = TEX[name];
  if (!def) return null;
  const t = new THREE.CanvasTexture(def.fn());
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = def.detail ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.repeat.set(1 / def.size[0], 1 / def.size[1]);
  t.anisotropy = maxAniso;
  texCache.set(name, t);
  return t;
}
function canvasTex(key, canvasFn, srgb = true) {
  if (texCache.has(key)) return texCache.get(key);
  const t = new THREE.CanvasTexture(canvasFn());
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = maxAniso;
  texCache.set(key, t);
  return t;
}

const matCache = new Map();
export const LAMP_MATS = new Set(); // abażury – świecą wieczorem
export const GLOW_MATS = new Set(); // poświata Ambilight – widoczna tylko wieczorem
function stdMat(key, opts) {
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial(opts));
  return matCache.get(key);
}

// Materiał z palety MATS
export function M(id) {
  const m = MATS[id] || { c: '#999999', r: 0.7 };
  return stdMat('m:' + id, materialOpts(m));
}
function materialOpts(m) {
  const opts = { color: new THREE.Color(m.c), roughness: m.r ?? 0.7, metalness: m.m ?? 0 };
  if (m.tex) {
    const def = TEX[m.tex];
    opts.map = getTexture(m.tex);
    if (def && !def.detail) opts.color = new THREE.Color('#ffffff');
  }
  if (m.o !== undefined) {
    opts.transparent = true;
    opts.opacity = m.o;
    opts.depthWrite = false;
  }
  return opts;
}
export function floorMat(id) {
  const f = FLOORS[id] || FLOORS.oak_planks;
  return stdMat('f:' + id, { map: getTexture(f.tex), color: 0xffffff, roughness: id.startsWith('tiles') ? 0.35 : 0.62, metalness: 0 });
}
export function finishMat(id) {
  const f = FINISHES[id] || FINISHES.paint_white;
  if (f.slats) return stdMat('fw:' + id, { color: new THREE.Color(f.slats.back), roughness: 0.95 });
  if (f.tex) return stdMat('fw:' + id, { map: getTexture(f.tex), color: 0xffffff, roughness: id.startsWith('tiles') || id === 'marble' ? 0.3 : 0.85 });
  return stdMat('fw:' + id, { color: new THREE.Color(f.c), roughness: 0.9 });
}
let mirrorTex = null;
function mirrorTexture() {
  if (mirrorTex) return mirrorTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 256, 256);
  [[0, '#dfeaee'], [0.35, '#c2d2d9'], [0.7, '#aebfc8'], [1, '#c6d5db']].forEach(([t, col]) => gr.addColorStop(t, col));
  x.fillStyle = gr;
  x.fillRect(0, 0, 256, 256);
  x.fillStyle = 'rgba(255,255,255,0.4)';
  for (const [a, w] of [[70, 34], [122, 12], [232, 44]]) {
    x.beginPath();
    x.moveTo(a, 0); x.lineTo(a + w, 0); x.lineTo(a + w - 150, 256); x.lineTo(a - 150, 256);
    x.fill();
  }
  mirrorTex = new THREE.CanvasTexture(c);
  mirrorTex.colorSpace = THREE.SRGBColorSpace;
  return mirrorTex;
}

export const SPECIAL = {
  get ceramic() {
    return stdMat('sp:ceramic', { color: 0xf7f7f5, roughness: 0.18 });
  },
  get chrome() {
    return stdMat('sp:chrome', { color: 0xdddddd, roughness: 0.1, metalness: 1 });
  },
  get blackGlass() {
    return stdMat('sp:bglass', { color: 0x0b0b0c, roughness: 0.08, metalness: 0.2 });
  },
  get steelDark() {
    return stdMat('sp:steeld', { color: 0x8d9195, roughness: 0.3, metalness: 0.85 });
  },
  get glass() {
    return stdMat('sp:glass', { color: 0xdbe8ec, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false });
  },
  get water() {
    return stdMat('sp:water', { color: 0xe8f0f2, roughness: 0.15 });
  },
  get rubber() {
    return stdMat('sp:rubber', { color: 0x202022, roughness: 0.9 });
  },
  get mirror() {
    // prawdziwe odbicie pokoju byłoby za drogie, a samo odbicie otoczenia wychodzi prawie czarne:
    // stąd jasna tafla z ukośnymi refleksami, czytelna i w dzień, i wieczorem
    return stdMat('sp:mirror', { color: 0xffffff, map: mirrorTexture(), roughness: 0.06, metalness: 0.12 });
  },
  get led() {
    return stdMat('sp:led', { color: 0xffe2b0, emissive: 0xffc977, emissiveIntensity: 2.2 });
  },
  get bulb() {
    return stdMat('sp:bulb', { color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 1.6 });
  },
  get book1() {
    return stdMat('sp:b1', { color: 0x2b2b2d, roughness: 0.8 });
  },
  get book2() {
    return stdMat('sp:b2', { color: 0xd8d4cc, roughness: 0.8 });
  },
  get book3() {
    return stdMat('sp:b3', { color: 0x8a8b8c, roughness: 0.8 });
  },
  get leaf1() {
    return stdMat('sp:leaf1', { color: 0x3c6b36, roughness: 0.7, flatShading: true });
  },
  get leaf2() {
    return stdMat('sp:leaf2', { color: 0x4f8446, roughness: 0.7, flatShading: true });
  },
  get frost() {
    return stdMat('sp:frost', { color: 0xd3dcdc, roughness: 0.5, transparent: true, opacity: 0.6, depthWrite: false });
  },
  get soil() {
    return stdMat('sp:soil', { color: 0x3a2d22, roughness: 1 });
  },
};

// UV w metrach z rzutowania prostopadłościennego – tekstury mają spójną skalę
export function projectUV(geo) {
  const pos = geo.attributes.position;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nor = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
    if (ax >= ay && ax >= az) {
      uv[i * 2] = z;
      uv[i * 2 + 1] = y;
    } else if (ay >= az) {
      uv[i * 2] = x;
      uv[i * 2 + 1] = z;
    } else {
      uv[i * 2] = x;
      uv[i * 2 + 1] = y;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// ---------------------------------------------------------------------------
// Prymitywy (wymiary w cm; y = spód elementu)
// ---------------------------------------------------------------------------
function mk(g, geo, mat, x, y, z, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x * S, y * S, z * S);
  m.castShadow = shadow;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
function box(g, w, h, d, mat, x = 0, y = 0, z = 0) {
  const geo = projectUV(new THREE.BoxGeometry(Math.max(w, 0.1) * S, Math.max(h, 0.1) * S, Math.max(d, 0.1) * S));
  return mk(g, geo, mat, x, y + h / 2, z);
}
function rbox(g, w, h, d, r, mat, x = 0, y = 0, z = 0) {
  const rr = Math.max(0.05, Math.min(r, w / 2 - 0.05, h / 2 - 0.05, d / 2 - 0.05));
  const geo = projectUV(new RoundedBoxGeometry(Math.max(w, 0.2) * S, Math.max(h, 0.2) * S, Math.max(d, 0.2) * S, 3, rr * S));
  return mk(g, geo, mat, x, y + h / 2, z);
}
function cyl(g, rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 28, open = false) {
  const geo = projectUV(new THREE.CylinderGeometry(rt * S, rb * S, h * S, seg, 1, open));
  return mk(g, geo, mat, x, y + h / 2, z);
}
function sphere(g, r, mat, x, y, z, seg = 16) {
  const geo = new THREE.SphereGeometry(r * S, seg, Math.max(8, seg / 2));
  return mk(g, geo, mat, x, y, z);
}
function legs4(g, w, d, h, mat, inset = 5, r = 1.5, square = false) {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      if (square) box(g, r * 2, h, r * 2, mat, sx * (w / 2 - inset), 0, sz * (d / 2 - inset));
      else cyl(g, r, r * 0.8, h, mat, sx * (w / 2 - inset), 0, sz * (d / 2 - inset), 12);
    }
}
// prosty pręt między dwoma punktami [x, y, z] w cm (skośne nogi, stężenia)
function rod(g, a, b, r, mat, r2 = r) {
  const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), len = D.length();
  const m = mk(g, projectUV(new THREE.CylinderGeometry(r2 * S, r * S, len * S, 12)), mat, a[0] + D.x / 2, a[1] + D.y / 2, a[2] + D.z / 2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize());
  return m;
}
// cztery nogi okrągłego stołu: top/bottom – odległość od środka jako część promienia
function roundLegs(g, it, h, mat, { top = 0.7, bottom = 0.85, r = 2, brace = 0 } = {}) {
  const R = it.w / 2, k = it.d / it.w;
  const at = (i, f, y) => [Math.cos((i + 0.5) * Math.PI / 2) * R * f, y, Math.sin((i + 0.5) * Math.PI / 2) * R * f * k];
  for (let i = 0; i < 4; i++) rod(g, at(i, bottom, 0), at(i, top, h), r * 0.85, mat, r);
  if (brace) for (const i of [0, 1]) rod(g, at(i, bottom - (bottom - top) * (brace / h), brace), at(i + 2, bottom - (bottom - top) * (brace / h), brace), r * 0.7, mat);
}
function mergeInto(g, geos, mat, shadow = true) {
  if (!geos.length) return null;
  const merged = mergeGeometries(geos, false);
  geos.forEach((x) => x.dispose());
  const m = new THREE.Mesh(merged, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
function boxGeoAt(w, h, d, x, y, z) {
  const geo = new THREE.BoxGeometry(w * S, h * S, d * S);
  geo.translate(x * S, (y + h / 2) * S, z * S);
  return projectUV(geo);
}

// bryła obrotowa: pts = [[promień, wysokość], …] w cm
function lathe(g, pts, mat, y = 0, seg = 40) {
  return mk(g, projectUV(new THREE.LatheGeometry(pts.map(([r, v]) => new THREE.Vector2(Math.max(r, 0.01) * S, v * S)), seg)), mat, 0, y, 0);
}
// klosz: przepuszcza światło wieczorem (LAMP_MATS)
function shadeMat(id) {
  const mat = stdMat('lampshade:' + id, { ...materialOpts(MATS[id] || {}), side: THREE.DoubleSide, emissive: new THREE.Color(0xffd9a0), emissiveIntensity: 0 });
  mat.userData.lamp = true;
  LAMP_MATS.add(mat);
  return mat;
}

// Lamele – używane przez panel ścienny i wykończenie całej ściany.
// Zwraca listę geometrii pionowych listew w obszarze [0..width] × [0..height]; holes = [{u0,u1,v0,v1}]
export function slatGeometries(width, height, depth, slatW = 3, gap = 1.5, holes = [], originX = 0) {
  const geos = [];
  const step = slatW + gap;
  const n = Math.floor((width + gap) / step);
  const margin = (width - (n * step - gap)) / 2;
  for (let i = 0; i < n; i++) {
    const u0 = margin + i * step, u1 = u0 + slatW;
    // przedziały pionowe po odjęciu otworów
    let segs = [[0, height]];
    for (const hole of holes) {
      if (u1 <= hole.u0 || u0 >= hole.u1) continue;
      const next = [];
      for (const [a, b] of segs) {
        if (hole.v1 <= a || hole.v0 >= b) next.push([a, b]);
        else {
          if (hole.v0 > a) next.push([a, hole.v0]);
          if (hole.v1 < b) next.push([hole.v1, b]);
        }
      }
      segs = next;
    }
    for (const [a, b] of segs) if (b - a > 1) geos.push(boxGeoAt(slatW, b - a, depth, originX + u0 + slatW / 2, a, 0));
  }
  return geos;
}

// ---------------------------------------------------------------------------
// Korpus z podziałem frontu: regały, komody, szafki RTV… (opis pól w js/looks.js)
// ---------------------------------------------------------------------------
function splitGrid(spec, x, y, w, h, leaf) {
  if (typeof spec === 'string') return leaf(spec, x, y, w, h);
  const parts = [];
  let k = 1;
  for (const e of spec.slice(1)) {
    if (typeof e === 'number') k = e;
    else {
      parts.push([k, e]);
      k = 1;
    }
  }
  const sum = parts.reduce((a, q) => a + q[0], 0);
  let t = 0;
  for (const [q, e] of parts) {
    const f = q / sum;
    if (spec[0] === '|') splitGrid(e, x + t * w, y, f * w, h, leaf);
    else splitGrid(e, x, y + (1 - t - f) * h, w, f * h, leaf);
    t += f;
  }
}
// ciemna płytka za frontami: widać ją tylko w szczelinach, dzięki temu białe drzwi mają wyraźny podział
const seamMat = (id) => M(isDark(id) ? 'black' : 'dark_grey');
// przy zewnętrznych krawędziach jest krótsza o 0,6 cm, żeby nie wystawała z boku
const seam = (g, id, w, h, x, y, z) => box(g, w - 1.2, h - 1.2, 0.3, seamMat(id), x, y + 0.6, z);

function cabinet(g, it) {
  const p = it.params, { w, d, h } = it;
  const lift = p.lift || 0, edge = p.edge || 1.8, thin = 0.8;
  const body = M(it.mat), front = M(it.mat2 || it.mat);
  const geo = { body: [], front: [], seam: [], glass: [], dark: [], metal: [] };
  const put = (k, bw, bh, bd, x, y, z) => geo[k].push(boxGeoAt(bw, bh, bd, x, y, z));
  const r = rng(hashStr(it.id || 'x'));
  const zf = d / 2;
  const grip = (x, y, cw, ch) => {
    if (p.grip === 'cut') put('dark', Math.min(14, cw * 0.4), 2.2, 0.3, x, y + ch - 2.4, zf + 0.05);
    else if (p.grip === 'tab') put('metal', 5, 0.6, 1.6, x, y + ch - 0.4, zf + 0.3);
    else if (p.grip === 'bar') put('body', 11, 1.2, 2, x, y + ch - 5, zf + 0.9);
    else if (p.grip === 'knob') for (const s of cw > 60 ? [-0.3, 0.3] : [ch > cw * 1.4 ? (x < 0 ? 0.42 : -0.42) : 0]) sphere(g, 1.4, M('graphite'), x + s * cw, y + ch / 2, zf + 1.3, 10);
  };
  splitGrid(p.grid, -w / 2, lift, w, h - lift, (kind, x, y, cw, ch) => {
    if (kind === '_') return;
    const cx = x + cw / 2;
    // skrajne ścianki są grubsze, wspólne mają po połowie grubości z każdej strony
    const l = x < -w / 2 + 0.1 ? edge : thin, q = x + cw > w / 2 - 0.1 ? edge : thin, t = y + ch > h - 0.1 ? edge : thin, b = y < lift + 0.1 ? edge : thin;
    const iw = cw - l - q, ih = ch - t - b, ix = x + l + iw / 2, iy = y + b;
    if (kind === 'd' && !p.inset) {
      put('body', cw, ch, d - 2, cx, y, -1);
      put('front', cw - 0.4, ch - 0.4, 1.8, cx, y + 0.2, zf - 0.9);
      const o = (edgeW) => (edgeW === edge ? 0.6 : 0);
      put('seam', cw - o(l) - o(q), ch - o(t) - o(b), 0.3, cx + (o(l) - o(q)) / 2, y + o(b), zf - 1.4);
      grip(cx, y, cw, ch);
      for (let i = 0; i < (p.holes || 0); i++) {
        // okrągłe otwory zasłonięte siatką
        const m = cyl(g, cw * 0.3, cw * 0.3, 0.4, SPECIAL.steelDark, cx, y + ch * (0.36 + i * 0.4), zf + 0.05, 36);
        m.rotation.x = Math.PI / 2;
      }
      return;
    }
    put('body', l, ch, d, x + l / 2, y, 0);
    put('body', q, ch, d, x + cw - q / 2, y, 0);
    put('body', iw, b, d, ix, y, 0);
    put('body', iw, t, d, ix, y + ch - t, 0);
    put('body', iw, ih, 0.8, ix, iy, -zf + 0.4);
    if (kind === 'd') {
      const slot = p.grip === 'slot' ? 3.6 : 0; // szczelina do otwierania nad frontem
      put('front', iw - 0.6, ih - 0.6 - slot, 1.8, ix, iy + 0.3, zf - 1.1);
      put('seam', iw, ih, 0.3, ix, iy, zf - 1.6);
      grip(ix, iy, iw, ih);
    } else if (kind === 'g' || kind === 'm') {
      const f = kind === 'g' ? 4 : 1.2;
      for (const [fw, fh, fx, fy] of [[cw, f, cx, y], [cw, f, cx, y + ch - f], [f, ch - 2 * f, x + f / 2, y + f], [f, ch - 2 * f, x + cw - f / 2, y + f]]) put('front', fw, fh, 1.8, fx, fy, zf - 0.7);
      put('glass', cw - 2 * f, ch - 2 * f, 0.4, cx, y + f, zf - 0.9);
      grip(cx, y, cw, ch);
    } else if (p.decor) decorate(g, r, ix - iw / 2 + 1, ix + iw / 2 - 1, iy, ih, d);
  });
  if (p.base === 'plinth') put('body', w, lift, d - 2.4, 0, 0, -1.2);
  else if (lift) {
    const leg = p.legMat ? M(p.legMat) : body;
    if (p.base === 'sled') for (const s of [-1, 1]) box(g, 5, lift, d - 8, leg, s * w * 0.37, 0, 0);
    else {
      legs4(g, w, d, lift, leg, p.base === 'frame' ? 0.9 : (p.leg || 1.4) + 0.8, p.base === 'frame' ? 0.9 : p.leg || 1.4, true);
      if (p.base === 'frame') {
        for (const s of [-1, 1]) {
          box(g, w - 3.6, 1.8, 1.8, leg, 0, 0, s * (zf - 0.9));
          box(g, 1.8, 1.8, d - 3.6, leg, s * (w / 2 - 0.9), 0, 0);
        }
      }
    }
  }
  if (p.sides) {
    // szafka nad pralkę: boki do podłogi i poprzeczka z tyłu
    for (const s of [-1, 1]) put('body', 1.6, h, d, s * (w / 2 - 0.8), 0, 0);
    put('body', w - 3.2, 10, 1.6, 0, h * 0.26, -zf + 1);
  }
  mergeInto(g, geo.body, body);
  mergeInto(g, geo.front, front);
  mergeInto(g, geo.seam, seamMat(it.mat2 || it.mat), false);
  mergeInto(g, geo.glass, SPECIAL.frost, false);
  mergeInto(g, geo.dark, M('black'), false);
  mergeInto(g, geo.metal, M('steel'), false);
}
// książki i wazony na półce: x0…x1 – od lewej do prawej, y – wierzch półki, gap – wysokość wnęki
function decorate(g, r, x0, x1, y, gap, d) {
  const books = [SPECIAL.book1, SPECIAL.book2, SPECIAL.book3, M('blue'), M('sand'), M('sage'), M('terracotta'), M('cream')];
  const vases = [M('oak_artisan'), SPECIAL.ceramic];
  let x = x0;
  while (x < x1 - 5) {
    const kind = r();
    if (kind < 0.55) {
      const bw = 1.6 + r() * 2.8, bh = Math.min(gap - 5, 17 + r() * 9);
      box(g, bw, bh, Math.min(d * 0.7, 16 + r() * 5), books[(r() * books.length) | 0], x + bw / 2, y, 0);
      x += bw + 0.3;
    } else if (kind < 0.7) {
      const vr = 4 + r() * 3, m = vases[(r() * 2) | 0], vh = Math.min(gap - 8, 12 + r() * 10);
      if (x + vr * 2 > x1) break;
      cyl(g, vr * 0.7, vr, vh, m, x + vr, y, 0, 20);
      x += vr * 2 + 6;
    } else x += 8 + r() * 14;
  }
}

// ---------------------------------------------------------------------------
// Pojedyncze kształty, które nie pasują do żadnego typu (params.model)
// ---------------------------------------------------------------------------
const MODELS = {};
// stolik: blat, cztery nogi, opcjonalnie szuflada, półka i kółka
MODELS.side = (g, it) => {
  const p = it.params, { w, d, h } = it, top = M(it.mat), leg = M(it.mat2), lr = p.leg || 1.5, c = p.castors ? 5.5 : 0;
  rbox(g, w, 2, d, 0.8, top, 0, h - 2, 0);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * (w / 2 - lr - 0.1), z = sz * (d / 2 - lr - 0.1);
      box(g, lr * 2, h - 2 - c, lr * 2, leg, x, c, z);
      if (c) sphere(g, c / 2, M('light_grey'), x, c / 2, z, 12);
    }
  if (p.shelf) box(g, w - 1, 1.8, d - 1, top, 0, p.shelf, 0);
  if (p.drawer) {
    box(g, w - lr * 2, p.drawer, d - 3, top, 0, h - 2 - p.drawer, 0);
    box(g, w - lr * 4 - 0.8, p.drawer - 0.8, 1, top, 0, h - 1.8 - p.drawer, d / 2 - 0.4);
  }
};
// łóżeczko ze szczebelkami
MODELS.cot = (g, it) => {
  const c = M(it.mat), { w, d, h } = it, geo = [];
  const y0 = 13, top = h - 5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) geo.push(boxGeoAt(4, h, 4, sx * (w / 2 - 2), 0, sz * (d / 2 - 2)));
  for (const s of [-1, 1]) {
    for (const y of [y0, top]) geo.push(boxGeoAt(2.4, 5, d - 8, s * (w / 2 - 2), y, 0), boxGeoAt(w - 8, 5, 2.4, 0, y, s * (d / 2 - 2)));
    for (let z = -d / 2 + 9; z < d / 2 - 8; z += 6.4) geo.push(boxGeoAt(1.2, top - y0, 1.6, s * (w / 2 - 2), y0, z));
    for (let x = -w / 2 + 9; x < w / 2 - 8; x += 6.4) geo.push(boxGeoAt(1.6, top - y0, 1.2, x, y0, s * (d / 2 - 2)));
  }
  mergeInto(g, geo, c);
  rbox(g, w - 7, 11, d - 7, 2, SPECIAL.water, 0, y0 + 5, 0);
};
// półka na czapki z relingiem i haczykami
MODELS.rack = (g, it) => {
  const c = M(it.mat), { w, d, h } = it, y = h * 0.42, x = w / 2 - 1, z = d / 2 - 1;
  rbox(g, w, 3.5, d, 1, c, 0, h - 3.5, 0);
  for (const v of [y, y - 6]) {
    for (const s of [-1, 1]) rod(g, [s * x, v, -z], [s * x, v, z], 1, c);
    for (const s of [-1, 1]) rod(g, [-x, v, s * z], [x, v, s * z], 1, c);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(g, [sx * (x - 1), y - 6, sz * (z - 1)], [sx * (x - 1), h - 3, sz * (z - 1)], 1, c);
  for (let i = 0; i < 5; i++) rod(g, [(-0.36 + i * 0.18) * w, 0, z + 0.6], [(-0.36 + i * 0.18) * w, y - 6, z], 0.6, c);
};

// ---------------------------------------------------------------------------
// Budowniczowie modeli
// ---------------------------------------------------------------------------
const B = {};

B.box = (g, it) => rbox(g, it.w, it.h, it.d, 0.6, M(it.mat));
B.partition = (g, it) => box(g, it.w, it.h, it.d, M(it.mat));
B.cylinder = (g, it) => {
  const m = cyl(g, it.w / 2, it.w / 2, it.h, M(it.mat), 0, 0, 0, 40);
  m.scale.z = it.d / it.w;
};

function sofaCore(g, it, seats, arms) {
  const { w, d, h } = it;
  const up = M(it.mat), leg = M(it.mat2);
  const legH = 12, aw = arms ? Math.min(18, w * 0.13) : 0, bd = Math.min(24, d * 0.27);
  const seatTop = 45;
  rbox(g, w, seatTop - 12 - legH, d, 3, up, 0, legH, 0);
  rbox(g, w - 2 * aw, h - legH - 10, 14, 3, up, 0, legH, -d / 2 + 7);
  const n = seats || Math.max(1, Math.round((w - 2 * aw) / 65));
  const sw = (w - 2 * aw) / n;
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + aw + sw * (i + 0.5);
    rbox(g, sw - 1, 15, d - bd - 2, 6, up, cx, seatTop - 13, -d / 2 + bd + (d - bd - 2) / 2);
    const back = rbox(g, sw - 3, h - seatTop - 2, 17, 7, up, cx, seatTop - 3, -d / 2 + 14 + 6);
    back.rotation.x = -0.13;
  }
  if (arms) {
    for (const sx of [-1, 1]) rbox(g, aw, 63 - legH, d, 5, up, sx * (w / 2 - aw / 2), legH, 0);
  }
  legs4(g, w, d, legH, leg, 7, 1.6);
}
B.sofa = (g, it) => sofaCore(g, it, it.params?.seats, it.params?.arms !== false);
B.armchair = (g, it) => {
  const p = it.params || {};
  if (!p.frame) return sofaCore(g, it, 1, true);
  // drewniana rama z luźnymi poduszkami
  const { w, d, h } = it, cu = M(it.mat), fr = M(it.mat2), arm = 55;
  for (const s of [-1, 1]) {
    box(g, 4.5, arm, 6, fr, s * (w / 2 - 2.6), 0, d / 2 - 7);
    box(g, 4.5, arm, 6, fr, s * (w / 2 - 2.6), 0, -d / 2 + 12);
    rbox(g, 7, 3, d - 6, 1, fr, s * (w / 2 - 3.5), arm, 0);
    box(g, 3, 7, d - 26, fr, s * (w / 2 - 2.6), 24, 2);
  }
  box(g, w - 10, 8, 3, fr, 0, 23, d / 2 - 7);
  rbox(g, w - 13, 13, d - 22, 5, cu, 0, 30, 3);
  const b = rbox(g, w - 13, h - 42, 13, 5, cu, 0, 41, -d / 2 + 14);
  b.rotation.x = -0.2;
  if (p.headrest) rbox(g, w - 13, 15, 8, 4, cu, 0, h - 15, -d / 2 + 13).rotation.x = -0.2;
};

B.corner = (g, it) => {
  const inner = new THREE.Group();
  g.add(inner);
  const k = cornerDims(it);
  if (k.mirror) inner.scale.x = -1;
  const { w, d, h, md, cw, cw2, rd, U } = { ...k, h: it.h };
  const up = M(it.mat), leg = M(it.mat2);
  const legH = 12, seatTop = 45, bd = 24, aw = 16;
  const baseH = seatTop - 12 - legH;
  const hw = w / 2, hd = d / 2;
  const backH = h - legH - 10;
  // podstawy
  rbox(inner, w, baseH, md, 3, up, 0, legH, -hd + md / 2);
  rbox(inner, cw, baseH, d - md + 2, 3, up, -hw + cw / 2, legH, -hd + md + (d - md) / 2 - 1);
  if (U) rbox(inner, cw2, baseH, rd - md + 2, 3, up, hw - cw2 / 2, legH, -hd + md + (rd - md) / 2 - 1);
  // oparcia (stelaż)
  const backW = U ? w : w - aw;
  rbox(inner, backW, backH, 14, 3, up, -hw + backW / 2, legH, -hd + 7);
  rbox(inner, 14, backH, d - aw, 3, up, -hw + 7, legH, -hd + (d - aw) / 2);
  if (U) rbox(inner, 14, backH, rd - aw, 3, up, hw - 7, legH, -hd + (rd - aw) / 2);
  // siedziska i poduszki oparcia – część główna
  const x0 = -hw + bd, x1 = U ? hw - bd : hw - aw;
  const n = Math.max(2, Math.round((x1 - x0) / 70));
  const sw = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const cx = x0 + sw * (i + 0.5);
    rbox(inner, sw - 1, 15, md - bd - 1, 6, up, cx, seatTop - 13, -hd + bd + (md - bd - 1) / 2);
    const b = rbox(inner, sw - 3, h - seatTop - 2, 17, 7, up, cx, seatTop - 3, -hd + 20);
    b.rotation.x = -0.13;
  }
  // bok lewy
  const sideL = d - md - aw;
  rbox(inner, cw - bd - 1, 15, sideL - 1, 6, up, -hw + bd + (cw - bd) / 2, seatTop - 13, -hd + md + sideL / 2);
  const sideBack = (len, xc, sign) => {
    const nb = Math.max(1, Math.round(len / 70));
    const sl = len / nb;
    for (let i = 0; i < nb; i++) {
      const cz = -hd + bd + sl * (i + 0.5);
      const b = rbox(inner, 17, h - seatTop - 2, sl - 3, 7, up, xc, seatTop - 3, cz);
      b.rotation.z = 0.13 * sign;
    }
  };
  sideBack(d - aw - bd, -hw + 20, 1);
  // bok prawy (U)
  if (U) {
    const sideR = rd - md - aw;
    rbox(inner, cw2 - bd - 1, 15, sideR - 1, 6, up, hw - bd - (cw2 - bd) / 2, seatTop - 13, -hd + md + sideR / 2);
    sideBack(rd - aw - bd, hw - 20, -1);
  }
  // podłokietniki
  if (!U) rbox(inner, aw, 63 - legH, md, 5, up, hw - aw / 2, legH, -hd + md / 2);
  rbox(inner, cw, 63 - legH, aw, 5, up, -hw + cw / 2, legH, hd - aw / 2);
  if (U) rbox(inner, cw2, 63 - legH, aw, 5, up, hw - cw2 / 2, legH, -hd + rd - aw / 2);
  const feet = [[-hw + 7, -hd + 7], [hw - 7, -hd + 7], [-hw + 7, hd - 7], [-hw + cw - 7, hd - 7]];
  if (U) feet.push([hw - 7, -hd + rd - 7], [hw - cw2 + 7, -hd + rd - 7]);
  else feet.push([hw - 7, -hd + md - 7]);
  for (const [x, z] of feet) cyl(inner, 1.6, 1.3, legH, leg, x, 0, z, 12);
};

B.pouf = (g, it) => {
  const m = cyl(g, it.w / 2, it.w / 2 - 1, it.h - 3, M(it.mat), 0, 0, 0, 40);
  m.scale.z = it.d / it.w;
  const t = cyl(g, it.w / 2 - 2, it.w / 2, 3, M(it.mat), 0, it.h - 3, 0, 40);
  t.scale.z = it.d / it.w;
};

B.coffeetable = (g, it) => {
  const top = M(it.mat), leg = M(it.mat2);
  const th = it.h > 60 ? 4 : 3.5;
  if (isRound(it)) {
    const R = it.w / 2, k = it.d / it.w, glass = it.mat === 'glass', small = it.w < 60;
    const t = glass ? 1.2 : small ? 2.5 : th;
    cyl(g, R - (glass ? 0.8 : 0), R - (glass ? 0.8 : 0), t, top, 0, it.h - t, 0, 56).scale.z = k;
    if (glass) {
      // szkło w metalowej obręczy
      const ring = mk(g, new THREE.TorusGeometry((R - 0.7) * S, 0.7 * S, 8, 64), leg, 0, it.h - 0.8, 0);
      ring.rotation.x = Math.PI / 2;
      ring.scale.y = k;
    }
    roundLegs(g, it, it.h - t, leg, glass ? { top: 0.94, bottom: 0.94, r: 1.4 } : small ? { top: 0.92, bottom: 0.92, r: 0.9, brace: it.params?.brace ? 5 : 0 } : { top: 0.72, bottom: 0.9, r: 2.4, brace: it.params?.brace ? 12 : 0 });
    if (it.params?.shelf) cyl(g, R * 0.93, R * 0.93, 1.8, leg, 0, 11, 0, 48).scale.z = k;
  } else {
    const p = it.params || {}, tt = p.th || th, lr = p.leg || 1.6;
    rbox(g, it.w, tt, it.d, 0.6, top, 0, it.h - tt, 0);
    legs4(g, it.w, it.d, it.h - tt, leg, p.leg ? lr + 0.2 : 4, lr, true);
    if (p.apron) box(g, it.w - 2, p.apron, it.d - 2, leg, 0, it.h - tt - p.apron, 0);
    if (p.shelf) box(g, it.w - 8, 2, it.d - 8, top, 0, 10, 0);
  }
};
B.table = (g, it) => {
  const top = M(it.mat), leg = M(it.mat2);
  if (isRound(it)) {
    const t = cyl(g, it.w / 2, it.w / 2, 4, top, 0, it.h - 4, 0, 56);
    t.scale.z = it.d / it.w;
    const base = it.params?.base;
    if (base === 'legs') roundLegs(g, it, it.h - 4, leg, { top: 0.66, bottom: 0.8, r: 2.6 });
    else if (base === 'cross') {
      cyl(g, 3, 3, it.h - 6, leg, 0, 2, 0, 24);
      for (const i of [0, 1, 2, 3]) rod(g, [0, 6, 0], [Math.cos((i + 0.5) * Math.PI / 2) * it.w * 0.42, 1.6, Math.sin((i + 0.5) * Math.PI / 2) * it.w * 0.42], 1.8, leg, 1.5);
    } else {
      // kielich na okrągłej stopie
      cyl(g, 7, 3.2, (it.h - 4) * 0.6, leg, 0, (it.h - 4) * 0.4, 0, 24);
      cyl(g, 3.2, 9, (it.h - 4) * 0.4 - 1.5, leg, 0, 1.5, 0, 24);
      cyl(g, it.w * 0.26, it.w * 0.27, 1.8, leg, 0, 0, 0, 40);
    }
  } else if (it.params?.gate) {
    // złożony: moduł z szufladami na krótkich bokach i opuszczone skrzydła
    const { w, d, h } = it;
    rbox(g, w, 2.5, d, 0.5, top, 0, h - 2.5, 0);
    for (const s of [-1, 1]) {
      box(g, w, h - 14, 1.8, top, 0, 9, s * (d / 2 - 0.9));
      for (let i = 0; i < 3; i++) {
        box(g, 1.6, 14, d - 8, leg, s * (w / 2 - 2), h - 19 - i * 15, 0);
        sphere(g, 0.9, M('graphite'), s * (w / 2 - 0.6), h - 12 - i * 15, 0, 8);
      }
    }
    box(g, w - 6, h - 10, d - 6, leg, 0, 6, 0);
    legs4(g, w, d, 9, leg, 3, 1.6, true);
  } else if (it.params?.tier) {
    // stół z nadstawką: blat na wysokości tier, półka na tylnych słupkach
    const { w, d, h } = it, y = it.params.tier;
    box(g, w, 2.4, d - 4, top, 0, y - 2.4, 2);
    box(g, w, 2.2, d * 0.36, top, 0, h - 2.2, -d / 2 + d * 0.18);
    for (const s of [-1, 1]) {
      box(g, 3, h - 2, 4, leg, s * (w / 2 - 3), 0, -d / 2 + 3);
      box(g, 3, y - 2, 4, leg, s * (w / 2 - 3), 0, d / 2 - 5);
      box(g, 3, 3, d - 8, leg, s * (w / 2 - 3), 12, 0);
    }
    box(g, w - 8, 5, 2, leg, 0, 13, -d / 2 + 3);
    box(g, w - 8, 9, 1.6, leg, 0, y + 6, -d / 2 + 3);
  } else {
    const lr = it.params?.leg || 3;
    rbox(g, it.w, lr < 3 ? 3 : 4, it.d, 0.8, top, 0, it.h - (lr < 3 ? 3 : 4), 0);
    box(g, it.w - lr * 4, 7, it.d - lr * 4, leg, 0, it.h - 10, 0);
    legs4(g, it.w, it.d, it.h - 3, leg, lr < 3 ? lr + 1 : 6, lr, true);
  }
};

B.tvstand = (g, it) => {
  const body = M(it.mat), front = M(it.mat2);
  const legH = it.params?.legs ? 10 : 0;
  if (legH) legs4(g, it.w, it.d, legH, M('metal_black'), 6, 1.4);
  box(g, it.w, it.h - legH, it.d - 2, body, 0, legH, -1);
  seam(g, it.mat2, it.w - 0.2, it.h - legH - 4, 0, legH + 2, it.d / 2 - 1.4);
  const n = Math.max(1, it.params?.fronts || Math.round(it.w / 50));
  const fw = it.w / n;
  for (let i = 0; i < n; i++) box(g, fw - 0.5, it.h - legH - 4, 1.8, front, -it.w / 2 + fw * (i + 0.5), legH + 2, it.d / 2 - 0.9);
};

B.tv = (g, it) => {
  const frame = M(it.mat);
  const stand = it.params?.stand;
  const panelH = it.params?.ph; // wysokość samego ekranu z karty produktu
  const feet = stand ? (panelH ? Math.max(2, it.h - panelH) : 7) : 0;
  const th = stand ? 4 : Math.min(it.d, 4);
  const sh = it.h - feet;
  if (stand) {
    for (const sx of [-1, 1]) {
      const lx = it.params?.legs ? it.params.legs / 2 : it.w * 0.36;
      box(g, 2.4, feet + 5, 2.4, M('metal_black'), sx * lx, 0.6, 0);
      box(g, 2.4, 1, Math.min(it.d, 40), M('metal_black'), sx * lx, 0, 0);
    }
  }
  box(g, it.w, sh, th, frame, 0, feet, stand ? 0 : -it.d / 2 + th / 2);
  const on = it.params?.on !== false;
  const screenMat = on
    ? stdMat('sp:tvon', { color: 0x050505, emissive: 0xffffff, emissiveMap: canvasTex('tvscreen', tvScreenCanvas), emissiveIntensity: 0.85, roughness: 0.25 })
    : SPECIAL.blackGlass;
  const geo = new THREE.PlaneGeometry((it.w - 1.6) * S, (sh - 1.6) * S);
  const m = new THREE.Mesh(geo, screenMat);
  m.position.set(0, (feet + sh / 2) * S, ((stand ? th / 2 : -it.d / 2 + th) + 0.05) * S);
  g.add(m);
  if (on && it.params?.amb) {
    const glow = ambiMat(it.params.amb);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(it.w * 1.9 * S, sh * 2.1 * S), glow);
    pl.position.set(0, (feet + sh / 2) * S, (-it.d / 2 + 0.4) * S);
    pl.renderOrder = 2;
    pl.raycast = () => {};
    g.add(pl);
  }
};
function ambiMat(sides) {
  const key = 'sp:ambi' + sides;
  if (!matCache.has(key)) {
    const mat = new THREE.MeshBasicMaterial({ map: canvasTex('ambi' + sides, () => ambilightCanvas(sides)), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
    mat.visible = false;
    matCache.set(key, mat);
    GLOW_MATS.add(mat);
  }
  return matCache.get(key);
}

B.shelf = (g, it) => {
  const sh = M(it.mat), fr = M(it.mat2);
  const lv = Math.max(2, it.params?.levels || 5);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) box(g, 2, it.h, 2, fr, sx * (it.w / 2 - 1), 0, sz * (it.d / 2 - 1));
  const gapH = (it.h - 6) / (lv - 1);
  for (let i = 0; i < lv; i++) box(g, it.w, 2.5, it.d, sh, 0, 4 + i * gapH - (i === lv - 1 ? 2 : 0), 0);
  if (it.params?.decor !== false) {
    const r = rng(hashStr(it.id || 'x'));
    for (let i = 0; i < lv - 1; i++) decorate(g, r, -it.w / 2 + 4, it.w / 2 - 3, 4 + i * gapH + 2.5, gapH, it.d);
  }
};

B.dresser = (g, it) => {
  const body = M(it.mat), front = M(it.mat2);
  const legH = it.params?.legs ? 14 : 0;
  if (legH) legs4(g, it.w, it.d, legH, M('metal_black'), 5, 1.3);
  box(g, it.w, it.h - legH, it.d - 2, body, 0, legH, -1);
  seam(g, it.mat2, it.w - 0.2, it.h - legH - 2, 0, legH + 1, it.d / 2 - 1.4);
  const cols = Math.max(1, it.params?.cols || 2), rows = Math.max(1, it.params?.rows || 3);
  const fw = it.w / cols, fh = (it.h - legH - 2) / rows;
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++) box(g, fw - 0.5, fh - 0.5, 1.8, front, -it.w / 2 + fw * (c + 0.5), legH + 1 + r * fh, it.d / 2 - 0.9);
};
B.shoecab = (g, it) => B.dresser(g, { ...it, params: { cols: Math.max(1, Math.round(it.w / 50)), rows: 2, legs: true } });
B.nightstand = (g, it) => {
  const hanging = it.params?.hanging;
  B.dresser(g, { ...it, params: { cols: 1, rows: hanging ? 1 : 2, legs: !hanging } });
};
B.wallshelf = (g, it) => box(g, it.w, it.h, it.d, M(it.mat));

B.floorlamp = (g, it) => {
  const p = it.params || {}, fr = M(it.mat2), h = it.h;
  const light = (x, y, z) => (g.userData.light = { x, y, z, power: 260 });
  const r0 = p.lamp ? Math.min(it.w * 0.42, 14) : Math.min(15, it.w * 0.42);
  cyl(g, r0 - 1, r0, 2.5, fr, 0, 0, 0, 32);
  // metalowa głowica skierowana w dół, środek w (x, y, z)
  const head = (x, y, z, rad, len, rx, rz = 0) => {
    const q = new THREE.Group();
    q.position.set(x * S, y * S, z * S);
    q.rotation.set(rx, 0, rz);
    g.add(q);
    const m = lathe(q, [[rad, -len * 0.5], [rad * 0.96, -len * 0.2], [rad * 0.6, len * 0.2], [rad * 0.42, len * 0.3], [rad * 0.38, len * 0.5], [0, len * 0.5]], stdMat('spot:' + it.mat, { ...materialOpts(MATS[it.mat] || {}), side: THREE.DoubleSide }), 0, 28);
    m.castShadow = true;
    sphere(q, rad * 0.4, SPECIAL.bulb, 0, -len * 0.25, 0, 10);
  };
  if (p.lamp === 'head') {
    cyl(g, 1.3, 1.3, h - 12, fr, 0, 2.5, -r0 + 3, 12);
    rod(g, [0, h - 10, -r0 + 3], [0, h - 5, -2], 1.3, fr);
    head(0, h - 14, 6, 14, 26, -0.75);
    light(0, h - 22, 12);
  } else if (p.lamp === 'arm') {
    cyl(g, 1, 1, h * 0.72, fr, 0, 2.5, 0, 10);
    rod(g, [0, h * 0.66, -22], [0, h - 8, 36], 0.9, fr);
    head(0, h - 12, 42, 9, 18, -0.35);
    light(0, h - 18, 44);
  } else if (p.lamp === 'spots') {
    cyl(g, 1.1, 1.1, h - 6, fr, 0, 2.5, 0, 10);
    for (const [dy, a] of [[8, 0.7], [32, -0.7], [56, 0.7]]) head(a * 7, h - dy, 3, 4, 13, -0.6, a);
    light(0, h - 34, 6);
  } else if (p.lamp === 'up') {
    cyl(g, 1.1, 1.1, h - 16, fr, 0, 2.5, 0, 10);
    lathe(g, [[2, 0], [4, 5], [4.4, 7]], fr, h - 18);
    lathe(g, [[4.4, 0], [it.w / 2 - 2, 7], [it.w / 2, 11]], shadeMat(it.mat), h - 11);
    sphere(g, 3.5, SPECIAL.bulb, 0, h - 6, 0);
    light(0, h - 2, 0);
  } else {
    const sh = p.sh || 28, y = h - sh - (p.top === 1 ? 8 : 2);
    cyl(g, 1, 1, h - sh, fr, 0, 2.5, 0, 10);
    cyl(g, p.top ? (it.w / 2) * p.top : it.w / 2 - 6, it.w / 2, sh, shadeMat(it.mat), 0, y, 0, 40, true);
    if (p.top === 1) cyl(g, 0.8, 0.8, 9, fr, 0, h - 9, 0, 8);
    sphere(g, 4, SPECIAL.bulb, 0, y + 12, 0);
    light(0, y + 12, 0);
  }
};
// profile kloszy: [promień jako część w/2, wysokość jako część h]
const SHADES = {
  dome: [...Array.from({ length: 12 }, (_, i) => [Math.cos((i / 11) * 1.33), Math.sin((i / 11) * 1.33) * 0.62]), [0.2, 0.66], [0.17, 1], [0, 1]],
  tiers: [[0.62, 0], [0.64, 0.24], [0.98, 0.26], [1, 0.5], [0.98, 0.72], [0.72, 0.74], [0.74, 0.98], [0.12, 1]],
  bell: [[0.94, 0], [1, 0.16], [0.96, 0.4], [0.7, 0.7], [0.4, 0.84], [0.34, 1], [0.08, 1]],
  globe: Array.from({ length: 17 }, (_, i) => [Math.sin(0.12 + (i / 16) * (Math.PI - 0.2)), (1 - Math.cos((i / 16) * Math.PI)) / 2]),
};
B.pendant = (g, it, ctx) => {
  const p = it.params || {}, { w, h } = it;
  const ceil = Math.max(1, (ctx?.H || 256) - it.elev - h);
  const sh = p.glow ? shadeMat(p.shade === 'ball' || p.shade === 'arms' ? 'white' : it.mat) : stdMat('pendant:' + it.mat, { ...materialOpts(MATS[it.mat] || {}), side: THREE.DoubleSide });
  g.userData.light = { x: 0, y: 2, z: 0, power: 380 };
  if (p.shade === 'ball') {
    // plafon: szklana kula pod metalową podstawą
    const m = M(it.mat), R = Math.min(w / 2, h * 0.32);
    sphere(g, R, sh, 0, R, 0, 28);
    cyl(g, R * 0.62, R * 0.66, h * 0.14, m, 0, R * 1.8, 0, 28);
    cyl(g, 1.2, 1.2, h * 0.2, m, 0, h * 0.62, 0, 12);
    cyl(g, R * 0.72, R * 0.72, h * 0.18 + ceil - 1, m, 0, h * 0.82, 0, 28);
    return;
  }
  cyl(g, 0.3, 0.3, ceil + (p.shade ? h * 0.15 : 0), SPECIAL.book1, 0, h - (p.shade ? h * 0.15 : 0), 0, 6);
  if (p.shade === 'arms') {
    const m = M(it.mat);
    cyl(g, 0.8, 0.8, h * 0.85, m, 0, h * 0.15, 0, 10);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2, R = w / 2 - 7.5, y = h * (0.5 - i * 0.17), x = Math.cos(a) * R, z = Math.sin(a) * R;
      rod(g, [0, y + 18, 0], [x * 0.6, y + 24, z * 0.6], 0.7, m);
      rod(g, [x * 0.6, y + 24, z * 0.6], [x, y + 13, z], 0.7, m);
      sphere(g, 7.5, sh, x, Math.max(7.5, y + 6), z, 20);
    }
    cyl(g, 6, 6, 5, m, 0, h + ceil - 5, 0, 20);
    return;
  }
  if (p.shade) lathe(g, SHADES[p.shade].map(([r, y]) => [(r * w) / 2, y * h]), sh);
  else {
    cyl(g, 3, w / 2, h, sh, 0, 0, 0, 32, true);
    cyl(g, 4, 4, 4, sh, 0, h - 2, 0, 16);
  }
  cyl(g, 5, 3, 6, p.glow ? M('black') : sh, 0, h + ceil - 6, 0, 16);
  sphere(g, p.shade === 'globe' ? 4 : 5, SPECIAL.bulb, 0, p.shade === 'globe' || p.shade === 'tiers' ? h / 2 : 5, 0);
};
B.plant = (g, it) => {
  const r = Math.min(it.w, it.d) / 2;
  const potH = Math.min(it.h * 0.3, 40);
  cyl(g, r * 0.55, r * 0.45, potH, M(it.mat), 0, 0, 0, 24);
  cyl(g, r * 0.52, r * 0.52, 1, SPECIAL.soil, 0, potH - 2, 0, 20);
  const rnd = rng(hashStr(it.id || 'p'));
  if (it.params?.leaf) {
    // fikus: duże, owalne liście wzdłuż pędów; dracena: pióropusze na dwóch pniach
    const spiky = it.params.leaf === 'spiky', geos = [[], []], q = new THREE.Object3D();
    const leaf = (x, y, z, len, wid, yaw, pitch) => {
      const geo = spiky ? new THREE.ConeGeometry(0.5, 1, 4, 1) : new THREE.SphereGeometry(0.5, 8, 6);
      if (spiky) geo.translate(0, 0.5, 0).rotateZ(-Math.PI / 2);
      else geo.translate(0.5, 0, 0);
      q.position.set(x * S, y * S, z * S);
      q.rotation.set(0, yaw, pitch, 'YXZ');
      q.scale.set(len * S, 0.6 * S, wid * S);
      q.updateMatrix();
      geos[rnd() > 0.5 ? 0 : 1].push(geo.applyMatrix4(q.matrix));
    };
    const stems = spiky ? [[it.h * 0.42, -0.2], [it.h * 0.68, 0.2]] : [[it.h - 8, 0], [it.h * 0.86, 0.3], [it.h * 0.74, -0.3]];
    for (const [top, off] of stems) {
      const x0 = off * r * 0.5, z0 = off * r * 0.3, x1 = off * r * 1.1, z1 = off * r * 0.7;
      rod(g, [x0, potH - 3, z0], [x1, top, z1], spiky ? 1.3 : 0.8, spiky ? M('beige') : SPECIAL.leaf1);
      if (spiky) for (let i = 0; i < 42; i++) leaf(x1, top - 1 + rnd() * 5, z1, r * (1.3 + rnd() * 0.7), 2.2, rnd() * Math.PI * 2, 1.35 - (i / 42) * 1.9);
      else for (let i = 0; i < 9; i++) {
        const t = 0.15 + (i / 9) * 0.85;
        leaf(x0 + (x1 - x0) * t, potH + (top - potH) * t, z0 + (z1 - z0) * t, r * (0.75 + rnd() * 0.35), r * 0.42, i * 2.4 + off * 5, 0.25 + rnd() * 0.5 + t * 0.35);
      }
    }
    mergeInto(g, geos[0], SPECIAL.leaf1);
    mergeInto(g, geos[1], SPECIAL.leaf2);
    return;
  }
  const n = it.h > 100 ? 14 : 7;
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const hh = potH + (it.h - potH) * (0.35 + rnd() * 0.6);
    const rad = r * (0.2 + rnd() * 0.65);
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.38 * S, 0), rnd() > 0.5 ? SPECIAL.leaf1 : SPECIAL.leaf2);
    leaf.position.set(Math.cos(a) * rad * S, hh * S, Math.sin(a) * rad * S);
    leaf.scale.set(1.3, 0.35, 0.9);
    leaf.rotation.set(rnd() * 0.8, a, rnd() * 0.8);
    leaf.castShadow = true;
    g.add(leaf);
    cyl(g, 0.4, 0.5, hh - potH, SPECIAL.leaf1, Math.cos(a) * rad * 0.4, potH, Math.sin(a) * rad * 0.4, 5);
  }
};
B.picture = (g, it) => {
  box(g, it.w, it.h, it.d, M(it.mat));
  const style = it.params?.art || 0;
  const mat = stdMat('art:' + style + (it.id || ''), { map: canvasTex('art:' + style + ':' + (it.id || ''), () => artCanvas(hashStr(it.id || 'a') % 1000, style)), roughness: 0.8 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry((it.w - 6) * S, (it.h - 6) * S), mat);
  p.position.set(0, (it.h / 2) * S, (it.d / 2 + 0.05) * S);
  g.add(p);
};
B.mirror = (g, it) => {
  if (it.params?.round) {
    const r = Math.min(it.w, it.h) / 2;
    const f = cyl(g, r, r, it.d, M(it.mat), 0, 0, 0, 48);
    f.rotation.x = Math.PI / 2;
    f.position.set(0, r * S, 0);
    const m = new THREE.Mesh(new THREE.CircleGeometry((r - 2) * S, 48), SPECIAL.mirror);
    m.position.set(0, r * S, (it.d / 2 + 0.05) * S);
    g.add(m);
  } else {
    // doors – liczba drzwiczek z lustrem, niche – wysokość otwartej półki pod nimi
    const { doors = 1, niche = 0 } = it.params || {};
    const body = M(it.mat);
    box(g, it.w, it.h - niche, it.d, body, 0, niche);
    if (niche) {
      box(g, it.w, 1.5, it.d, body, 0, 0);
      box(g, it.w - 3, niche - 1.5, 1, body, 0, 1.5, -it.d / 2 + 0.5);
      for (const s of [-1, 1]) box(g, 1.5, niche - 1.5, it.d, body, s * (it.w / 2 - 0.75), 1.5);
    }
    const mw = (it.w - 3 - (doors - 1) * 0.8) / doors, mh = it.h - niche - 3;
    for (let i = 0; i < doors; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(mw * S, mh * S), SPECIAL.mirror);
      m.position.set((-it.w / 2 + 1.5 + mw / 2 + i * (mw + 0.8)) * S, (niche + 1.5 + mh / 2) * S, (it.d / 2 + 0.05) * S);
      g.add(m);
    }
  }
};
B.curtain = (g, it) => {
  const mat = stdMat('curtain:' + it.mat, { ...materialOpts(MATS[it.mat] || {}), side: THREE.DoubleSide });
  const amp = Math.max(1, it.d / 2 - 1.5);
  const panel = (w, cx, period) => {
    const segs = Math.max(8, Math.round(w / (period / 3)));
    const geo = new THREE.PlaneGeometry(w * S, (it.h - 4) * S, segs, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / S;
      pos.setZ(i, Math.sin((x / period) * Math.PI) * amp * S);
    }
    geo.computeVertexNormals();
    return mk(g, geo, mat, cx, it.h / 2 - 2, 0);
  };
  let m;
  if (it.params?.open) {
    // rozsunięte: dwa zebrane pasy po bokach okna
    const pw = Math.max(18, Math.min(45, it.w * 0.22));
    m = panel(pw, -it.w / 2 + pw / 2, 5);
    panel(pw, it.w / 2 - pw / 2, 5);
  } else m = panel(it.w, 0, 12);
  if (it.params?.rail) box(g, it.w + 10, 2.5, 5, M('white'), 0, it.h - 2.5, -it.d / 2 + 2.5);
  return m;
};
B.wallpanel = (g, it) => {
  const p = it.params || {};
  if (p.style === 'slats' && p.back === false) {
    // ścianka ażurowa – same lamele, widoczne z obu stron
    const geos = slatGeometries(it.w, it.h, it.d, p.slatW || 4, p.gap || 4, [], -it.w / 2);
    mergeInto(g, geos, M(it.mat));
    box(g, it.w, 1.5, it.d, M(it.mat), 0, 0, 0);
    box(g, it.w, 1.5, it.d, M(it.mat), 0, it.h - 1.5, 0);
  } else if (p.style === 'uph') {
    box(g, it.w, it.h, 1, M(it.mat2), 0, 0, -it.d / 2 + 0.5);
    const n = Math.max(1, Math.round(it.w / (p.slatW || 25)));
    const pw = it.w / n;
    for (let i = 0; i < n; i++) rbox(g, pw - 0.6, it.h, it.d - 1, 2.5, M(it.mat), -it.w / 2 + pw * (i + 0.5), 0, 0.5);
    if (p.led) {
      box(g, it.w - 4, 0.6, 0.6, SPECIAL.led, 0, it.h + 0.5, -it.d / 2 + 1);
      g.userData.light = { x: 0, y: it.h, z: 10, power: 70 };
    }
  } else if (p.style === 'slats') {
    box(g, it.w, it.h, 1, M(it.mat2), 0, 0, -it.d / 2 + 0.5);
    const geos = slatGeometries(it.w, it.h, it.d - 1, p.slatW || 3, p.gap || 1.5, [], -it.w / 2);
    const m = mergeInto(g, geos, M(it.mat));
    if (m) m.position.z = 0.5 * S;
    if (p.led) {
      box(g, it.w - 4, 0.6, 0.6, SPECIAL.led, 0, 1, it.d / 2 + 0.2);
      box(g, it.w - 4, 0.6, 0.6, SPECIAL.led, 0, it.h - 2, it.d / 2 + 0.2);
      g.userData.light = { x: 0, y: 20, z: 15, power: 90 };
    }
  } else box(g, it.w, it.h, it.d, M(it.mat));
};

B.walllamp = (g, it) => {
  const fr = M(it.mat2);
  box(g, Math.min(10, it.w), 14, 1.5, fr, 0, it.h / 2 - 7, -it.d / 2 + 0.75);
  box(g, 1.5, 1.5, it.d * 0.6, fr, 0, it.h / 2, -it.d / 2 + it.d * 0.3);
  const shadeMat = stdMat('wlshade:' + it.mat, { ...materialOpts(MATS[it.mat] || {}), side: THREE.DoubleSide, emissive: new THREE.Color(0xffd9a0), emissiveIntensity: 0 });
  LAMP_MATS.add(shadeMat);
  cyl(g, it.w / 2 - 3, it.w / 2, Math.min(16, it.h * 0.6), shadeMat, 0, it.h * 0.35, it.d / 2 - it.w / 2, 24, true);
  sphere(g, 2.5, SPECIAL.bulb, 0, it.h * 0.45, it.d / 2 - it.w / 2, 10);
  g.userData.light = { x: 0, y: it.h * 0.45, z: it.d / 2 - it.w / 2 + 4, power: 140 };
};
B.tracklight = (g, it) => {
  const c = M(it.mat);
  box(g, it.w, 3, 3.5, c, 0, it.h - 3, 0);
  const n = Math.max(1, Math.round(it.params?.spots || 4));
  for (let i = 0; i < n; i++) {
    const x = -it.w / 2 + (it.w / n) * (i + 0.5);
    box(g, 1.5, 5, 1.5, c, x, it.h - 8, 0);
    const sp = cyl(g, 3.2, 3.6, 11, c, x, it.h - 18, 0, 16);
    sp.rotation.x = (i % 2 ? 1 : -1) * 0.35;
    sphere(g, 2.2, SPECIAL.bulb, x, it.h - 18.5, 0, 8);
  }
  g.userData.light = { x: 0, y: it.h - 20, z: 0, power: 120 * n };
};
B.blind = (g, it) => {
  const up = it.params?.up;
  box(g, it.w, 6, it.d, M('white'), 0, it.h - 6, 0);
  const fh = up ? 12 : it.h - 6;
  box(g, it.w - 2, fh, 0.6, M(it.mat), 0, it.h - 6 - fh, 0.5);
  box(g, it.w - 2, 1.5, 1.5, M('white'), 0, it.h - 6 - fh, 0.5);
};
B.coatrack = (g, it) => {
  const c = M(it.mat);
  const r = Math.min(it.w, it.d) / 2;
  cyl(g, r * 0.7, r * 0.75, 2, c, 0, 0, 0, 24);
  cyl(g, 1.4, 1.4, it.h - 2, c, 0, 2, 0, 10);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const hook = box(g, 1, 1, r * 0.7, c, Math.cos(a) * r * 0.3, it.h - 22 + (i % 2) * 10, Math.sin(a) * r * 0.3);
    hook.rotation.y = -a + Math.PI / 2;
    hook.rotation.x = -0.4;
  }
};

B.bed = (g, it) => {
  const { w, d, h } = it;
  const fr = M(it.mat), bd = M(it.mat2);
  const storage = it.params?.storage;
  const lift = it.params?.lift || 0;
  const legH = storage ? 0 : lift || 8;
  const mw = Math.min(it.params?.mw || w - 12, w - 4);
  const ml = d - 12;
  const soft = MATS[it.mat]?.g === 'Tkaniny';
  if (legH) legs4(g, w, d, legH, lift && !soft ? fr : M('metal_black'), lift ? 3 : 6, lift ? 2.4 : 1.6, !!lift);
  rbox(g, w, (lift ? 34 : 30) - legH + (storage ? 6 : 0), d - 6, 2, fr, 0, legH, 3);
  if (it.params?.head === 'rails') {
    // dwie deski na słupkach
    for (const s of [-1, 1]) box(g, 6, h, 4, fr, s * (w / 2 - 3), 0, -d / 2 + 2);
    for (const y of [h - 10, h - 25]) box(g, w, 9, 2.4, fr, 0, y, -d / 2 + 4.6);
  } else if (soft) {
    // zagłówek z przeszyciami
    const panels = Math.max(3, Math.round(w / 35));
    const pw = w / panels;
    for (let i = 0; i < panels; i++) rbox(g, pw - 0.6, h - legH, 9, 3, fr, -w / 2 + pw * (i + 0.5), legH, -d / 2 + 4.5);
  } else if (h > 50) rbox(g, w, h - legH, 6, 1, fr, 0, legH, -d / 2 + 3);
  const top = 36;
  rbox(g, mw, 22, ml, 4, SPECIAL.water, 0, top, -d / 2 + 9 + ml / 2);
  // kołdra
  const dl = ml * 0.74;
  rbox(g, mw + 6, 7, dl, 3, bd, 0, top + 18, d / 2 - 3 - dl / 2);
  box(g, 1.5, 24, dl, bd, -(mw / 2 + 3), top - 4, d / 2 - 3 - dl / 2);
  box(g, 1.5, 24, dl, bd, mw / 2 + 3, top - 4, d / 2 - 3 - dl / 2);
  // poduszki
  const np = mw >= 120 ? 2 : 1;
  const plw = (mw - 8) / np;
  for (let i = 0; i < np; i++) {
    const p = rbox(g, plw - 3, 13, 36, 6, bd, -mw / 2 + 4 + plw * (i + 0.5), top + 20, -d / 2 + 9 + 22);
    p.rotation.x = -0.25;
  }
  // pled
  rbox(g, mw + 8, 2.5, 42, 1, M('fab_graphite'), 0, top + 24.5, d / 2 - 3 - dl * 0.18);
};

function isDark(matId) {
  const c = MATS[matId]?.c || '#888888';
  const n = parseInt(c.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 90;
}
B.wardrobe = (g, it) => {
  const body = M(it.mat), front = M(it.mat2);
  const p = it.params || {};
  const n = Math.max(1, p.doors || Math.round(it.w / 50));
  box(g, it.w, it.h, it.d - 3, body, 0, 0, -1.5);
  if (p.sliding) {
    const pw = it.w / n;
    for (let i = 0; i < n; i++) {
      const zf = i % 2 ? it.d / 2 - 2.6 : it.d / 2 - 0.9;
      const x = -it.w / 2 + pw * (i + 0.5);
      box(g, pw + (i < n - 1 ? 2 : 0), it.h - 6, 1.6, front, x, 3, zf);
      // profile aluminiowe na krawędziach skrzydła + poziomy podział
      // (p.rail: gładkie skrzydła, tylko wąski uchwyt na krawędzi)
      const prof = p.rail ? M(isDark(it.mat2) ? 'graphite' : 'steel') : isDark(it.mat2) ? M('dark_grey') : M('metal_black');
      if (p.rail) box(g, 1.4, it.h - 6, 2.2, prof, x + (i % 2 ? -1 : 1) * (pw / 2 - 0.7), 3, zf + 0.3);
      else {
        for (const sx of [-1, 1]) box(g, 1.6, it.h - 6, 2.2, prof, x + sx * (pw / 2 - 0.8), 3, zf + 0.3);
        box(g, pw, 1.2, 2.2, prof, x, 3, zf + 0.3);
        box(g, pw, 1.2, 2.2, prof, x, it.h - 4.2, zf + 0.3);
        if (!p.mirror || i !== Math.floor(n / 2)) box(g, pw - 2, 0.6, 2, prof, x, (it.h - 6) * 0.62, zf + 0.3);
      }
      if (p.mirror === 'all' || (p.mirror && i === Math.floor(n / 2))) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry((pw - (p.rail ? 3 : 8)) * S, (it.h - (p.rail ? 9 : 20)) * S), SPECIAL.mirror);
        m.position.set(x * S, (it.h / 2) * S, (zf + 0.9) * S);
        g.add(m);
      }
    }
    box(g, it.w, 3, it.d, body, 0, it.h - 3, 0);
  } else {
    const fw = it.w / n;
    box(g, it.w, 6, it.d - 3, p.plinth === 'body' ? body : M('graphite'), 0, 0, -1);
    seam(g, it.mat2, it.w - 0.2, it.h - 7, 0, 6.5, it.d / 2 - 1.5);
    for (let i = 0; i < n; i++) {
      const x = -it.w / 2 + fw * (i + 0.5), zf = it.d / 2;
      box(g, fw - 0.5, it.h - 7, 1.8, front, x, 6.5, zf - 0.9);
      // drzwi w parach otwierają się od środka
      const hx = x + (i % 2 ? -1 : 1) * (fw / 2 - 4);
      if (p.panel) {
        for (const s of [-1, 1]) box(g, 6, it.h - 7, 0.5, front, x + s * (fw / 2 - 3.3), 6.5, zf + 0.2);
        for (const y of [6.5, it.h - 6.6]) box(g, fw - 12.6, 6, 0.5, front, x, y, zf + 0.2);
      }
      if (p.grip === 'knob') sphere(g, 1.3, M('light_grey'), hx, it.h * 0.5, zf + 1.2, 10);
      else if (p.grip === 'bar') box(g, 1.4, 22, 2.4, M('light_grey'), hx, it.h * 0.5 - 11, zf + 1.4);
      else if (p.grip !== 'none') box(g, 1.2, 40, 2, M('metal_black'), hx, it.h / 2 - 20, zf + 1);
    }
  }
};

B.desk = (g, it) => {
  const p = it.params || {}, { w, d, h } = it, top = M(it.mat), leg = M(it.mat2);
  if (!p.left) {
    rbox(g, w, 3, d, 0.5, top, 0, h - 3, 0);
    legs4(g, w, d, h - 3, leg, 4, 1.6, true);
    return;
  }
  const H = h - 3.4;
  rbox(g, w, 3.4, d, 0.4, top, 0, H, 0);
  // podpory z lewej (s = -1) i z prawej (s = 1); zwraca zajętą szerokość
  const side = (kind, s) => {
    const x = (v) => s * (w / 2 - v);
    if (kind === 'drawers' || kind === 'cabinet') {
      const u = new THREE.Group(), uw = kind === 'drawers' ? 36 : Math.min(36, w * 0.34);
      u.position.x = x(uw / 2) * S;
      g.add(u);
      const mat = kind === 'drawers' ? it.mat2 : it.mat;
      cabinet(u, { w: uw, d: d - 3, h: H, mat, mat2: mat, params: kind === 'drawers' ? { grid: ['/', 'd', 'd', 'd', 'd', 'd'], grip: 'cut', lift: 2 } : { grid: ['/', 1, 'd', 3.6, 'd'], lift: 1 } });
      return uw;
    }
    if (kind === 'panel') box(g, 3, H, d - 2, top, x(1.5), 0, 0);
    else if (kind === 'frame') {
      for (const z of [-1, 1]) box(g, 3, H, 3.4, top, x(1.5), 0, z * (d / 2 - 2.7));
      box(g, 3, 3.4, d - 9, top, x(1.5), 0, 0);
    } else if (kind === 'trestle') {
      for (const z of [-1, 1]) rod(g, [x(6), 0, z * (d / 2 - 4)], [x(12), H, z * 7], 1.7, leg);
      rod(g, [x(9), H * 0.45, -d * 0.24], [x(9), H * 0.45, d * 0.24], 1.3, leg);
    } else for (const z of [-1, 1]) kind === 'posts' ? box(g, 5, H, 5, leg, x(3), 0, z * (d / 2 - 3)) : cyl(g, 2, 2, H, leg, x(5), 0, z * (d / 2 - 5), 16);
    return kind === 'posts' ? 5.5 : 3;
  };
  const a = side(p.left, -1), b = side(p.right, 1);
  const span = w - a - b, cx = (a - b) / 2;
  if (p.apron) {
    const n = p.fronts || 1;
    box(g, span, p.apron, d - 5, p.left === 'posts' ? leg : top, cx, H - p.apron, -1);
    for (let i = 0; i < n; i++) box(g, span / n - 0.6, p.apron - 0.6, 1.6, p.left === 'posts' ? leg : top, cx - span / 2 + (span / n) * (i + 0.5), H - p.apron + 0.3, d / 2 - 2.6);
  }
  if (p.shelf) box(g, span, 1.8, d - 5, top, cx, H - p.shelf, -1);
};
B.chair = (g, it) => {
  const p = it.params || {}, seat = M(it.mat), leg = M(it.mat2), { w, d, h } = it;
  if (p.chair === 'fold') {
    // składane: długie nogi przechodzą w oparcie, krótkie krzyżują się pod siedziskiem
    const x = w / 2 - 1.5, sh = 45, zb = -d / 2 + 2, zf = d / 2 - 2;
    const back = (y) => zf + (zb - zf) * (y / h);
    for (const s of [-1, 1]) {
      rod(g, [s * x, 0, zf], [s * x, h, zb], 1, leg);
      rod(g, [s * (x - 2.5), 0, zb], [s * (x - 2.5), sh, zf - 6], 1, leg);
    }
    rod(g, [-x, 6, back(6)], [x, 6, back(6)], 0.8, leg);
    rod(g, [-x + 2.5, 6, zb + 1.5], [x - 2.5, 6, zb + 1.5], 0.8, leg);
    const sd = d * 0.72, n = p.slats ? 6 : 1;
    for (let i = 0; i < n; i++) box(g, w - 6, 1.8, sd / n - (n > 1 ? 1.2 : 0), seat, 0, sh, zf - 3 - (sd / n) * (i + 0.5));
    for (const [y, bh] of p.slats ? [[h - 7, 5.5], [h - 16, 5.5]] : [[h - 18, 17]]) box(g, w - 4.5, bh, 1.6, seat, 0, y, back(y + bh / 2) + 1).rotation.x = -Math.atan((zf - zb) / h);
    return;
  }
  if (p.chair) {
    // cienkie siedzisko na skośnych nogach; shell – oparcie wyrasta z siedziska
    const sh = 44, x = w / 2 - 4, z = d / 2 - 5, th = p.soft ? 5 : 2.2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(g, [sx * (x + 2.5), 0, sz * (z + 3)], [sx * (x - 2), sh, sz * (z - 3)], 1.2, leg, 1.7);
    rbox(g, w - 5, th, d - 11, 1.4, seat, 0, sh, 1.5);
    const shell = p.chair === 'shell', y0 = shell ? sh + 1 : sh + (h - sh) * 0.46;
    const b = rbox(g, w - (shell ? 7 : 5), h - y0, p.soft ? 5 : 2, 1.4, seat, 0, y0, -d / 2 + (shell ? 6.5 : 4));
    b.rotation.x = -0.14;
    if (!shell) for (const s of [-1, 1]) rod(g, [s * (w / 2 - 8), sh, -d / 2 + 8], [s * (w / 2 - 8), y0 + 8, -d / 2 + 5], 1.1, leg);
    return;
  }
  legs4(g, w - 4, d - 6, 45, leg, 3, 1.2);
  rbox(g, w - 4, 7, d - 8, 3, seat, 0, 43, 2);
  const b = rbox(g, w - 6, h - 50, 6, 3, seat, 0, 50, -d / 2 + 5);
  b.rotation.x = -0.1;
  if (p.arms) for (const sx of [-1, 1]) rbox(g, 5, 18, d - 14, 2, seat, sx * (w / 2 - 3), 48, 0);
};
B.stool = (g, it) => {
  const seat = M(it.mat), leg = M(it.mat2), p = it.params || {}, { w, d, h } = it;
  if (p.seat) {
    // hoker z oparciem
    const th = p.thin ? 2.4 : 9, y = p.seat - th, r = p.thin ? 1.1 : 2;
    legs4(g, w - 1, d - 1, y, leg, r + 1, r, true);
    rbox(g, w - 1, th, d * 0.78, p.thin ? 1 : 3, seat, 0, y, d * 0.1);
    const b = rbox(g, w - 3, h - p.seat - (p.thin ? 12 : 0), p.thin ? 2 : 7, p.thin ? 0.8 : 3, seat, 0, p.seat + (p.thin ? 12 : 0), -d / 2 + 5);
    b.rotation.x = -0.06;
    if (p.thin) for (const s of [-1, 1]) box(g, 2, 16, 2, leg, s * (w / 2 - 3), p.seat - 1, -d / 2 + 5);
    box(g, w - 4, 2.6, 2, leg, 0, 20, d / 2 - r - 1.5);
    for (const s of [-1, 1]) box(g, 2, 2.6, d - 6, leg, s * (w / 2 - r - 1.5), 26, 0);
    return;
  }
  const r = w / 2 - 3;
  cyl(g, Math.min(r, 16), Math.min(r, 16), 4, seat, 0, h - 4, 0, 32);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.72 * S, 0.8 * S, 8, 32), leg);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 24 * S;
  g.add(ring);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(g, [sx * r * 0.74, 0, sz * r * 0.74], [sx * r * 0.34, h - 4, sz * r * 0.34], 1.3, leg);
};
B.officechair = (g, it) => {
  const p = it.params || {}, up = M(it.mat), base = M(p.base || 'metal_black');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const m = box(g, it.w / 2 - 2, 3, 4, base, 0, 3, 0);
    m.geometry.translate(((it.w / 2 - 2) / 2) * S, 0, 0);
    m.rotation.y = a;
    cyl(g, 2.5, 2.5, 3, SPECIAL.rubber, Math.cos(a) * (it.w / 2 - 4), 0, -Math.sin(a) * (it.w / 2 - 4), 12);
  }
  cyl(g, 2.5, 2.5, 38, SPECIAL.chrome, 0, 5, 0, 12);
  rbox(g, it.w * 0.75, 8, it.d * 0.72, 3, up, 0, 44, 2);
  const b = rbox(g, it.w * 0.7, it.h - 58 - (p.headrest ? 13 : 0), 6, 3, up, 0, 56, -it.d / 2 + 8);
  b.rotation.x = -0.1;
  if (p.headrest) rbox(g, it.w * 0.62, 17, 7, 3, up, 0, it.h - 18, -it.d / 2 + 5 - (it.h - 100) * 0.03).rotation.x = -0.1;
  if (p.arms) {
    for (const s of [-1, 1]) {
      box(g, 2.4, 20, 4, base, s * it.w * 0.4, 47, 0);
      rbox(g, 6, 3, 26, 1.2, base, s * it.w * 0.4, 66, 1);
    }
  }
};
B.bench = (g, it) => {
  const p = it.params || {};
  if (p.shelves) {
    // ławka z półkami na buty z metalowych prętów
    const { w, d, h } = it, m = M(it.mat);
    rbox(g, w, 3, d, 0.6, m, 0, h - 3, 0);
    legs4(g, w, d, h - 3, m, 2.6, 2, true);
    for (let i = 0; i < p.shelves; i++) {
      const y = 9 + i * ((h - 14) / p.shelves);
      for (const s of [-1, 1]) box(g, 2.4, 3, d - 8, m, s * (w / 2 - 2.6), y, 0);
      for (let k = 0; k < 4; k++) rod(g, [-w / 2 + 3, y + 2, -d / 2 + 5 + (k * (d - 10)) / 3], [w / 2 - 3, y + 2, -d / 2 + 5 + (k * (d - 10)) / 3], 0.9, M('steel'));
    }
    return;
  }
  if (p.bin) {
    // ławka-skrzynia: boki, wanienka i siedzisko
    const { w, d, h } = it, m = M(it.mat);
    rbox(g, w, 2.4, d, 0.5, m, 0, h - 2.4, 0);
    for (const s of [-1, 1]) {
      box(g, 2.4, h - 2.4, d - 2, m, s * (w / 2 - 6), 0, 0);
      box(g, w - 12, 18, 2, m, 0, 8, s * (d / 2 - 2));
    }
    box(g, w - 12, 2, d - 5, m, 0, 8, 0);
    return;
  }
  rbox(g, it.w, 5, it.d, 1, M(it.mat), 0, it.h - 5, 0);
  for (const sx of [-1, 1]) {
    box(g, 3, it.h - 5, 3, M(it.mat2), sx * (it.w / 2 - 6), 0, -it.d / 2 + 4);
    box(g, 3, it.h - 5, 3, M(it.mat2), sx * (it.w / 2 - 6), 0, it.d / 2 - 4);
    box(g, 3, 3, it.d - 8, M(it.mat2), sx * (it.w / 2 - 6), 0, 0);
  }
};

B.kbase = (g, it) => {
  const fr = M(it.mat), top = M(it.mat2);
  const p = it.params || {};
  const { w, d, h } = it;
  const topH = 4, plinth = 10;
  const bodyH = h - topH - plinth;
  box(g, w, plinth, d - 6, M(p.plinth || 'graphite'), 0, 0, -3);
  box(g, w, bodyH, d - 3, M('white'), 0, plinth, -1.5);
  const zf = d / 2 - 0.9 - 1.5;
  seam(g, it.mat, w - 0.1, bodyH, 0, plinth, zf - 0.2);
  if (p.oven) {
    box(g, w - 0.4, 14, 1.8, fr, 0, plinth + bodyH - 14, zf);
    box(g, w - 2, bodyH - 16, 1.8, SPECIAL.blackGlass, 0, plinth + 1, zf);
    box(g, w - 12, 1.2, 2, SPECIAL.steelDark, 0, plinth + bodyH - 20, zf + 1.6);
  } else if (p.drawers) {
    const hs = [bodyH * 0.25, bodyH * 0.35, bodyH * 0.4];
    let y = plinth;
    for (const hh of hs.reverse()) {
      box(g, w - 0.4, hh - 0.5, 1.8, fr, 0, y, zf);
      y += hh;
    }
  } else {
    const n = w > 60 ? 2 : 1;
    for (let i = 0; i < n; i++) box(g, w / n - 0.5, bodyH - 0.5, 1.8, fr, -w / 2 + (w / n) * (i + 0.5), plinth, zf);
  }
  if (p.dishwasher && p.panel) {
    // wolnostojąca: listwa sterowania u góry
    box(g, w - 1, 9, 0.6, stdMat('sp:panel', { color: 0xdedede, roughness: 0.4 }), 0, plinth + bodyH - 10, zf + 1);
    box(g, 14, 3, 0.4, SPECIAL.blackGlass, 0, plinth + bodyH - 7, zf + 1.4);
  } else if (p.dishwasher) box(g, w - 6, 0.8, 1, SPECIAL.steelDark, 0, plinth + bodyH - 3, zf + 1.3);
  box(g, w, topH, d, top, 0, h - topH, 0);
  if (p.sink) {
    const sw = Math.min(w - 14, 56), sd = Math.min(d - 18, 42);
    box(g, sw, 0.4, sd, SPECIAL.steelDark, 0, h, -1);
    box(g, sw - 4, 0.42, sd - 4, stdMat('sp:sinkin', { color: 0x5c6064, roughness: 0.4, metalness: 0.7 }), 0, h + 0.01, -1);
    cyl(g, 1.6, 2, 22, M('metal_black'), 0, h, -d / 2 + 6, 16);
    const spout = box(g, 2.2, 2.2, 20, M('metal_black'), 0, h + 20, -d / 2 + 15);
    void spout;
  }
  if (p.cooktop) {
    const cw = Math.min(w - 4, 58), cd = Math.min(d - 8, 51);
    box(g, cw, 0.6, cd, SPECIAL.blackGlass, 0, h, 0);
    for (const [dx, dz, r] of [[-0.25, -0.22, 0.17], [0.25, -0.22, 0.13], [-0.25, 0.22, 0.13], [0.25, 0.22, 0.17]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * cw * S, 0.25 * S, 4, 40), stdMat('sp:ring', { color: 0x58595c, roughness: 0.4 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(dx * cw * S, (h + 0.65) * S, dz * cd * S);
      g.add(ring);
    }
  }
};
B.kwall = (g, it) => {
  const fr = M(it.mat);
  const p = it.params || {};
  if (p.open) {
    box(g, it.w, 2.5, it.d, fr, 0, 0, 0);
    box(g, it.w, 2.5, it.d, fr, 0, it.h - 2.5, 0);
    return;
  }
  box(g, it.w, it.h, it.d - 2, M('white'), 0, 0, -1);
  if (!p.glass) seam(g, it.mat, it.w - 0.1, it.h - 0.1, 0, 0, it.d / 2 - 1.4);
  const n = it.w > 60 ? 2 : 1;
  for (let i = 0; i < n; i++) box(g, it.w / n - 0.5, it.h - 0.5, 1.8, p.glass ? SPECIAL.glass : fr, -it.w / 2 + (it.w / n) * (i + 0.5), 0.25, it.d / 2 - 0.9);
  box(g, it.w - 2, 0.6, 0.6, SPECIAL.led, 0, 0, it.d / 2 - 6);
};
B.ktall = (g, it) => {
  const fr = M(it.mat);
  box(g, it.w, 10, it.d - 6, M('graphite'), 0, 0, -3);
  box(g, it.w, it.h - 10, it.d - 2, M('white'), 0, 10, -1);
  const zf = it.d / 2 - 0.9;
  if (it.params?.oven) {
    box(g, it.w - 0.4, 80, 1.8, fr, 0, 10, zf);
    box(g, it.w - 2, 58, 1.8, SPECIAL.blackGlass, 0, 91, zf);
    box(g, it.w - 2, 38, 1.8, SPECIAL.blackGlass, 0, 150, zf);
    box(g, it.w - 0.4, it.h - 189, 1.8, fr, 0, 189, zf);
  } else box(g, it.w - 0.4, it.h - 10.5, 1.8, fr, 0, 10.25, zf);
};
B.fridge = (g, it) => {
  const c = M(it.mat);
  rbox(g, it.w, it.h, it.d - 4, 1.5, c, 0, 0, -2);
  const fz = it.h * 0.36;
  rbox(g, it.w - 0.4, fz - 0.6, 4, 1.2, c, 0, 0.5, it.d / 2 - 2);
  rbox(g, it.w - 0.4, it.h - fz - 1, 4, 1.2, c, 0, fz + 0.3, it.d / 2 - 2);
  if (it.params?.grip === 'none') box(g, it.w - 1, 1.6, 3, M('graphite'), 0, fz - 0.7, it.d / 2 - 2.2);
  else {
    box(g, 1.6, 30, 2.5, SPECIAL.steelDark, -it.w / 2 + 5, fz - 36, it.d / 2 + 1);
    box(g, 1.6, 40, 2.5, SPECIAL.steelDark, -it.w / 2 + 5, fz + 8, it.d / 2 + 1);
  }
};
B.hood = (g, it) => {
  const c = M(it.mat);
  box(g, it.w, 6, it.d, c, 0, 0, 0);
  box(g, 26, it.h - 6, 24, c, 0, 6, -it.d / 2 + 12);
  box(g, it.w - 10, 0.5, it.d - 10, SPECIAL.steelDark, 0, -0.2, 0);
};
B.stove = (g, it) => {
  const c = M(it.mat);
  box(g, it.w, it.h - 2, it.d - 2, c, 0, 0, -1);
  box(g, it.w, 2, it.d, SPECIAL.blackGlass, 0, it.h - 2, 0);
  const r1 = Math.min(it.w, it.d) * 0.13;
  for (const [dx, dz] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.17], [0.24, 0.17]]) cyl(g, r1, r1, 0.6, stdMat('sp:burner', { color: 0x2c2c2e, roughness: 0.6 }), dx * it.w, it.h, dz * it.d - 3, 24);
  box(g, it.w - 6, it.h * 0.55, 1, SPECIAL.blackGlass, 0, 8, it.d / 2);
  box(g, it.w - 14, 1.5, 3, SPECIAL.steelDark, 0, 8 + it.h * 0.55 - 5, it.d / 2 + 1.5);
  for (let i = 0; i < 4; i++) {
    const k = cyl(g, 1.8, 1.8, 2, SPECIAL.steelDark, -it.w / 2 + 10 + i * ((it.w - 20) / 3), it.h - 8, it.d / 2 + 1, 16);
    k.rotation.x = Math.PI / 2;
  }
};

B.toilet = (g, it) => {
  const ce = SPECIAL.ceramic;
  const inst = 12;
  box(g, it.w + 12, 112, inst, M('white'), 0, 0, -it.d / 2 + inst / 2);
  box(g, 24, 16, 1, M('black'), 0, 92, -it.d / 2 + inst + 0.5);
  const bl = it.d - inst - 2;
  const bowl = cyl(g, it.w / 2, it.w / 2 - 6, 26, ce, 0, 14, -it.d / 2 + inst + bl / 2, 32);
  bowl.scale.z = bl / it.w;
  const lid = cyl(g, it.w / 2, it.w / 2, 3, M('white'), 0, 40, -it.d / 2 + inst + bl / 2, 32);
  lid.scale.z = bl / it.w;
};
B.washbasin = (g, it) => {
  if (it.params?.cabinet) box(g, it.w - 4, 40, it.d - 4, M(it.mat), 0, it.h - 54, -2);
  rbox(g, it.w, 13, it.d, 4, SPECIAL.ceramic, 0, it.h - 13, 0);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(1, 40), stdMat('sp:basinin', { color: 0xe6ebed, roughness: 0.25 }));
  inner.rotation.x = -Math.PI / 2;
  inner.scale.set(((it.w - 16) / 2) * S, ((it.d - 18) / 2) * S, 1);
  inner.position.set(0, (it.h + 0.05) * S, 3 * S);
  g.add(inner);
  cyl(g, 1.6, 2, 16, M('metal_black'), 0, it.h, -it.d / 2 + 5, 16);
  box(g, 2, 2, 12, M('metal_black'), 0, it.h + 14, -it.d / 2 + 10);
};
B.bathtub = (g, it) => {
  const ce = SPECIAL.ceramic;
  const { w, d, h } = it;
  const t = 7;
  box(g, w, 6, d, ce, 0, 0, 0);
  box(g, w, h, t, ce, 0, 0, -d / 2 + t / 2);
  box(g, w, h, t, ce, 0, 0, d / 2 - t / 2);
  box(g, t * 1.6, h, d - 2 * t, ce, -w / 2 + t * 0.8, 0, 0);
  box(g, t, h, d - 2 * t, ce, w / 2 - t / 2, 0, 0);
  box(g, w - 2 * t, 0.5, d - 2 * t, stdMat('sp:tubin', { color: 0xeef3f5, roughness: 0.2 }), 0, 6, 0);
  cyl(g, 1.5, 1.5, 18, M('metal_black'), w / 2 - 22, h, -d / 2 + 3.5, 12);
  box(g, 2, 2, 12, M('metal_black'), w / 2 - 22, h + 16, -d / 2 + 9);
};
B.shower = (g, it) => {
  const { w, d } = it;
  const prof = M(it.mat || 'metal_black');
  box(g, w, 3, d, SPECIAL.ceramic, 0, 0, 0);
  box(g, 8, 0.3, 8, SPECIAL.steelDark, 0, 3, 0);
  const H = it.h;
  const walk = it.params?.walkin;
  if (walk) {
    const gw = w * 0.65;
    box(g, gw, H - 3, 0.8, SPECIAL.glass, w / 2 - gw / 2, 3, d / 2 - 1);
    box(g, gw, 1.5, 1.5, prof, w / 2 - gw / 2, H - 1.5, d / 2 - 1);
    box(g, 1.5, 1.5, d, prof, w / 2 - gw, H - 1.5, 0);
  } else {
    box(g, w, H - 3, 0.8, SPECIAL.glass, 0, 3, d / 2 - 1);
    box(g, 0.8, H - 3, d, SPECIAL.glass, w / 2 - 1, 3, 0);
    box(g, w, 1.5, 1.5, prof, 0, H - 1.5, d / 2 - 1);
    box(g, 1.5, 1.5, d, prof, w / 2 - 1, H - 1.5, 0);
    box(g, 1.5, H - 3, 1.5, prof, w / 2 - 1, 3, d / 2 - 1);
    box(g, 1, 40, 2, prof, 0, 95, d / 2 + 0.5);
  }
  cyl(g, 14, 14, 1, prof, 0, H + 8, -d / 2 + 22, 32);
  box(g, 2, 2, 22, prof, 0, H + 9, -d / 2 + 11);
  box(g, 6, 14, 3, prof, 0, 100, -d / 2 + 1.5);
};
B.washer = (g, it) => {
  const c = M(it.mat);
  rbox(g, it.w, it.h, it.d, 1.5, c, 0, 0, 0);
  box(g, it.w - 4, 9, 0.6, stdMat('sp:panel', { color: 0xdedede, roughness: 0.4 }), 0, it.h - 11, it.d / 2);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(17 * S, 2.2 * S, 12, 40), SPECIAL.steelDark);
  ring.position.set(0, (it.h * 0.45) * S, (it.d / 2 + 1) * S);
  g.add(ring);
  const door = new THREE.Mesh(new THREE.CircleGeometry(15.5 * S, 40), stdMat('sp:washglass', { color: 0x262a2e, roughness: 0.1, metalness: 0.3 }));
  door.position.set(0, (it.h * 0.45) * S, (it.d / 2 + 1.2) * S);
  g.add(door);
};
B.radiator = (g, it) => {
  const c = M(it.mat);
  for (const sx of [-1, 1]) cyl(g, 1.5, 1.5, it.h, c, sx * (it.w / 2 - 1.5), 0, 0, 10);
  for (let y = 4; y < it.h - 2; y += 6) {
    const m = cyl(g, 0.9, 0.9, it.w - 3, c, 0, 0, 0, 8);
    m.rotation.z = Math.PI / 2;
    m.position.y = y * S;
  }
};

B.rug = (g, it) => {
  const c1 = (MATS[it.mat] || {}).c || '#cccccc';
  const c2 = (MATS[it.mat2] || {}).c || '#333333';
  const pat = it.params?.pattern || 'plain';
  const key = `rug:${pat}:${c1}:${c2}`;
  const mat = stdMat(key, { map: canvasTex(key, () => rugCanvas(pat, c1, c2)), roughness: 1 });
  if (isRound(it)) {
    const m = mk(g, new THREE.CylinderGeometry((it.w / 2) * S, (it.w / 2) * S, it.h * S, 64), mat, 0, it.h / 2, 0, false);
    m.scale.z = it.d / it.w;
  } else if (it.params?.shape === 'skin') {
    const shp = new THREE.Shape(skinOutline(it.w, it.d).map(([x, y]) => new THREE.Vector2(x * S, -y * S)));
    const geo = new THREE.ExtrudeGeometry(shp, { depth: it.h * S, bevelEnabled: false }).rotateX(-Math.PI / 2);
    mk(g, projectUV(geo), mat, 0, 0, 0, false);
  } else mk(g, new THREE.BoxGeometry(it.w * S, it.h * S, it.d * S), mat, 0, it.h / 2, 0, false);
};
B.floorzone = (g, it) => {
  const id = it.params?.floor || 'tiles_light';
  box(g, it.w, 0.3, it.d, floorMat(id), 0, 0, 0).castShadow = false;
};

export function buildItem(it, ctx) {
  const g = new THREE.Group();
  const look = lookOf(it);
  if (look) it = { ...it, params: { ...it.params, ...look } };
  const p = it.params || {};
  const fn = MODELS[p.model] || (p.grid ? cabinet : B[it.type] || B.box);
  try {
    fn(g, it, ctx);
  } catch (e) {
    console.warn('Błąd modelu', it.type, e);
    B.box(g, it);
  }
  return g;
}

export function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
}

export { box as addBox, slatGeometries as slats, mergeInto, boxGeoAt, shade };
