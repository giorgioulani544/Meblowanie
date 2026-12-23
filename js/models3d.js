// Modele 3D mebli (proceduralne) + menedżer materiałów Three.js.
// Układ lokalny elementu: X – szerokość, Y – wysokość (0 = spód), Z – głębokość, przód = +Z.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { MATS, FLOORS, FINISHES } from './materials.js';
import { TEX, rugCanvas, tvScreenCanvas, ambilightCanvas, artCanvas } from './textures.js';
import { rng, hashStr, shade } from './util.js';
import { isRound, cornerDims } from './catalog.js';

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
    return stdMat('sp:mirror', { color: 0xf2f5f7, roughness: 0.02, metalness: 1 });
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
B.armchair = (g, it) => sofaCore(g, it, 1, true);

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
    const t = cyl(g, it.w / 2, it.w / 2, th, top, 0, it.h - th, 0, 48);
    t.scale.z = it.d / it.w;
    const r = Math.min(it.w, it.d) / 2;
    if (it.w >= 70) {
      cyl(g, r * 0.35, r * 0.35, 2, leg, 0, 0, 0, 32);
      cyl(g, r * 0.12, r * 0.12, it.h - th, leg, 0, 0, 0, 24);
    } else {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        cyl(g, 1.2, 1, it.h - th, leg, Math.cos(a) * r * 0.6, 0, Math.sin(a) * r * 0.6, 10);
      }
    }
  } else {
    rbox(g, it.w, th, it.d, 0.6, top, 0, it.h - th, 0);
    legs4(g, it.w, it.d, it.h - th, leg, 4, 1.6, true);
    if (it.params?.shelf) box(g, it.w - 8, 2, it.d - 8, top, 0, 10, 0);
  }
};
B.table = (g, it) => {
  const top = M(it.mat), leg = M(it.mat2);
  if (isRound(it)) {
    const t = cyl(g, it.w / 2, it.w / 2, 4, top, 0, it.h - 4, 0, 56);
    t.scale.z = it.d / it.w;
    cyl(g, 6, 6, it.h - 4, leg, 0, 0, 0, 24);
    cyl(g, 24, 26, 2.5, leg, 0, 0, 0, 40);
  } else {
    rbox(g, it.w, 4, it.d, 0.8, top, 0, it.h - 4, 0);
    box(g, it.w - 16, 7, it.d - 16, leg, 0, it.h - 11, 0);
    legs4(g, it.w, it.d, it.h - 4, leg, 6, 3, true);
  }
};

B.tvstand = (g, it) => {
  const body = M(it.mat), front = M(it.mat2);
  const legH = it.params?.legs ? 10 : 0;
  if (legH) legs4(g, it.w, it.d, legH, M('metal_black'), 6, 1.4);
  box(g, it.w, it.h - legH, it.d - 2, body, 0, legH, -1);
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
    const mats = [SPECIAL.book1, SPECIAL.book2, SPECIAL.book3, M('oak_artisan'), SPECIAL.ceramic];
    for (let i = 0; i < lv - 1; i++) {
      const y = 4 + i * gapH + 2.5;
      let x = -it.w / 2 + 4;
      while (x < it.w / 2 - 8) {
        const kind = r();
        if (kind < 0.55) {
          const bw = 2 + r() * 3, bh = Math.min(gapH - 6, 18 + r() * 10);
          box(g, bw, bh, it.d * 0.7, mats[(r() * 3) | 0], x + bw / 2, y, 0);
          x += bw + 0.3;
        } else if (kind < 0.7) {
          const vr = 4 + r() * 3;
          cyl(g, vr * 0.7, vr, Math.min(gapH - 8, 12 + r() * 10), mats[3 + ((r() * 2) | 0)], x + vr, y, 0, 20);
          x += vr * 2 + 6;
        } else x += 8 + r() * 14;
      }
    }
  }
};

B.dresser = (g, it) => {
  const body = M(it.mat), front = M(it.mat2);
  const legH = it.params?.legs ? 14 : 0;
  if (legH) legs4(g, it.w, it.d, legH, M('metal_black'), 5, 1.3);
  box(g, it.w, it.h - legH, it.d - 2, body, 0, legH, -1);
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
  const fr = M(it.mat2);
  cyl(g, 14, 15, 2.5, fr, 0, 0, 0, 32);
  cyl(g, 1, 1, it.h - 28, fr, 0, 2.5, 0, 10);
  const shadeMat = stdMat('lampshade:' + it.mat, { ...materialOpts(MATS[it.mat] || {}), side: THREE.DoubleSide, emissive: new THREE.Color(0xffd9a0), emissiveIntensity: 0 });
  shadeMat.userData.lamp = true;
  LAMP_MATS.add(shadeMat);
  cyl(g, it.w / 2 - 6, it.w / 2, 28, shadeMat, 0, it.h - 30, 0, 32, true);
  sphere(g, 4, SPECIAL.bulb, 0, it.h - 18, 0);
  g.userData.light = { x: 0, y: it.h - 18, z: 0, power: 260 };
};
B.pendant = (g, it, ctx) => {
  const sh = stdMat('pendant:' + it.mat, { ...materialOpts(MATS[it.mat] || {}), side: THREE.DoubleSide });
  cyl(g, 3, it.w / 2, it.h, sh, 0, 0, 0, 32, true);
  cyl(g, 4, 4, 4, sh, 0, it.h - 2, 0, 16);
  const cable = Math.max(1, (ctx?.H || 256) - it.elev - it.h);
  cyl(g, 0.3, 0.3, cable, SPECIAL.book1, 0, it.h, 0, 6);
  cyl(g, 6, 6, 2, sh, 0, it.h + cable - 2, 0, 16);
  sphere(g, 5, SPECIAL.bulb, 0, 4, 0);
  g.userData.light = { x: 0, y: 2, z: 0, power: 380 };
};
B.plant = (g, it) => {
  const r = Math.min(it.w, it.d) / 2;
  const potH = Math.min(it.h * 0.3, 40);
  cyl(g, r * 0.55, r * 0.45, potH, M(it.mat), 0, 0, 0, 24);
  cyl(g, r * 0.52, r * 0.52, 1, SPECIAL.soil, 0, potH - 2, 0, 20);
  const rnd = rng(hashStr(it.id || 'p'));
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
    box(g, it.w, it.h, it.d, M(it.mat));
    const m = new THREE.Mesh(new THREE.PlaneGeometry((it.w - 3) * S, (it.h - 3) * S), SPECIAL.mirror);
    m.position.set(0, (it.h / 2) * S, (it.d / 2 + 0.05) * S);
    g.add(m);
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
  const legH = storage ? 0 : 8;
  const mw = Math.min(it.params?.mw || w - 12, w - 4);
  const ml = d - 12;
  if (legH) legs4(g, w, d, legH, M('metal_black'), 6, 1.6);
  rbox(g, w, 30 - legH + (storage ? 6 : 0), d - 6, 2, fr, 0, legH, 3);
  // zagłówek z przeszyciami
  const panels = Math.max(3, Math.round(w / 35));
  const pw = w / panels;
  for (let i = 0; i < panels; i++) rbox(g, pw - 0.6, h - legH, 9, 3, fr, -w / 2 + pw * (i + 0.5), legH, -d / 2 + 4.5);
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
      const prof = isDark(it.mat2) ? M('dark_grey') : M('metal_black');
      for (const sx of [-1, 1]) box(g, 1.6, it.h - 6, 2.2, prof, x + sx * (pw / 2 - 0.8), 3, zf + 0.3);
      box(g, pw, 1.2, 2.2, prof, x, 3, zf + 0.3);
      box(g, pw, 1.2, 2.2, prof, x, it.h - 4.2, zf + 0.3);
      if (!p.mirror || i !== Math.floor(n / 2)) box(g, pw - 2, 0.6, 2, prof, x, (it.h - 6) * 0.62, zf + 0.3);
      if (p.mirror && i === Math.floor(n / 2)) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry((pw - 8) * S, (it.h - 20) * S), SPECIAL.mirror);
        m.position.set(x * S, (it.h / 2) * S, (zf + 0.9) * S);
        g.add(m);
      }
    }
    box(g, it.w, 3, it.d, body, 0, it.h - 3, 0);
  } else {
    const fw = it.w / n;
    box(g, it.w, 6, it.d - 3, M('graphite'), 0, 0, -1);
    for (let i = 0; i < n; i++) {
      const x = -it.w / 2 + fw * (i + 0.5);
      box(g, fw - 0.5, it.h - 7, 1.8, front, x, 6.5, it.d / 2 - 0.9);
      const hx = x + (i % 2 ? -1 : 1) * (fw / 2 - 4);
      box(g, 1.2, 40, 2, M('metal_black'), hx, it.h / 2 - 20, it.d / 2 + 1);
    }
  }
};

B.desk = (g, it) => {
  rbox(g, it.w, 3, it.d, 0.5, M(it.mat), 0, it.h - 3, 0);
  legs4(g, it.w, it.d, it.h - 3, M(it.mat2), 4, 1.6, true);
};
B.chair = (g, it) => {
  const seat = M(it.mat), leg = M(it.mat2);
  legs4(g, it.w - 4, it.d - 6, 45, leg, 3, 1.2);
  rbox(g, it.w - 4, 7, it.d - 8, 3, seat, 0, 43, 2);
  const b = rbox(g, it.w - 6, it.h - 50, 6, 3, seat, 0, 50, -it.d / 2 + 5);
  b.rotation.x = -0.1;
  if (it.params?.arms) for (const sx of [-1, 1]) rbox(g, 5, 18, it.d - 14, 2, seat, sx * (it.w / 2 - 3), 48, 0);
};
B.stool = (g, it) => {
  const seat = M(it.mat), leg = M(it.mat2);
  const r = it.w / 2 - 3;
  cyl(g, r, r, 5, seat, 0, it.h - 5, 0, 32);
  legs4(g, it.w - 8, it.d - 8, it.h - 5, leg, 4, 1.1);
  const ring = new THREE.Mesh(new THREE.TorusGeometry((r - 4) * S, 0.8 * S, 8, 32), leg);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 28 * S;
  g.add(ring);
};
B.officechair = (g, it) => {
  const up = M(it.mat), base = M('metal_black');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const m = box(g, it.w / 2 - 2, 3, 4, base, 0, 3, 0);
    m.geometry.translate(((it.w / 2 - 2) / 2) * S, 0, 0);
    m.rotation.y = a;
    cyl(g, 2.5, 2.5, 3, SPECIAL.rubber, Math.cos(a) * (it.w / 2 - 4), 0, -Math.sin(a) * (it.w / 2 - 4), 12);
  }
  cyl(g, 2.5, 2.5, 38, SPECIAL.chrome, 0, 5, 0, 12);
  rbox(g, it.w * 0.75, 8, it.d * 0.72, 3, up, 0, 44, 2);
  const b = rbox(g, it.w * 0.7, it.h - 58, 6, 3, up, 0, 56, -it.d / 2 + 8);
  b.rotation.x = -0.1;
};
B.bench = (g, it) => {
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
  box(g, w, plinth, d - 6, M('graphite'), 0, 0, -3);
  box(g, w, bodyH, d - 3, M('white'), 0, plinth, -1.5);
  const zf = d / 2 - 0.9 - 1.5;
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
  if (p.dishwasher) box(g, w - 6, 0.8, 1, SPECIAL.steelDark, 0, plinth + bodyH - 3, zf + 1.3);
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
  box(g, 1.6, 30, 2.5, SPECIAL.steelDark, -it.w / 2 + 5, fz - 36, it.d / 2 + 1);
  box(g, 1.6, 40, 2.5, SPECIAL.steelDark, -it.w / 2 + 5, fz + 8, it.d / 2 + 1);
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
  } else mk(g, new THREE.BoxGeometry(it.w * S, it.h * S, it.d * S), mat, 0, it.h / 2, 0, false);
};
B.floorzone = (g, it) => {
  const id = it.params?.floor || 'tiles_light';
  box(g, it.w, 0.3, it.d, floorMat(id), 0, 0, 0).castShadow = false;
};

export function buildItem(it, ctx) {
  const g = new THREE.Group();
  const fn = B[it.type] || B.box;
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
