// Układy mieszkań odczytane z planu z prezentacji (Nowa Sól, SIM KZN – Lubuskie Trójmiasto).
// Jednostki: cm. Początek układu (0,0) = wewnętrzny narożnik lewy-górny mieszkania.
// Oś X w prawo (wschód), oś Y w dół (południe – strona balkonu).
//
// Skala została wyznaczona z rzutu: 1 px zdjęcia ≈ 1,26–1,27 cm, tak aby suma powierzchni
// pomieszczeń dawała odpowiednio ~39 m² i ~45 m². Symbole mebli na rzucie są rysowane mniejsze
// niż w rzeczywistości, dlatego kalibracja jest oparta o metraż. Wymiary są szacunkowe –
// w zakładce „Układ” można je skorygować według karty lokalu.

import { clone } from './util.js';

function wall(id, x, y, w, h, kind = 'part') {
  return { id, x, y, w, h, kind };
}
function isHoriz(w) {
  return w.w >= w.h;
}
function op(walls, wallId, type, absStart, len, extra = {}) {
  const w = walls.find((x) => x.id === wallId);
  const start = isHoriz(w) ? w.x : w.y;
  const defaults = {
    door: { sill: 0, ht: 205, hinge: 'a', swing: 1 },
    entry: { sill: 0, ht: 210, hinge: 'a', swing: 1 },
    window: { sill: 85, ht: 150 },
    balcony: { sill: 0, ht: 235, hinge: 'b', swing: -1 },
  }[type];
  return { id: `${wallId}-${type}-${Math.round(absStart)}`, wall: wallId, type, off: absStart - start, len, ...defaults, ...extra };
}

// ---------------------------------------------------------------------------
// Mieszkanie ~39 m² – lokal zaznaczony na zdjęciu (2 pokoje, aneks kuchenny we wnęce)
// ---------------------------------------------------------------------------
function makeM39() {
  const walls = [
    // ściany zewnętrzne / konstrukcyjne
    wall('top', -25, -25, 421, 25, 'bear'), // ściana od korytarza
    wall('notchL', 371, -129, 25, 129, 'bear'),
    wall('notchT', 371, -129, 287, 25, 'bear'),
    wall('east', 618, -129, 40, 791, 'ext'), // ściana szczytowa
    wall('south', -25, 622, 683, 40, 'ext'), // elewacja z balkonem
    wall('west', -25, -25, 25, 687, 'bear'), // ściana między mieszkaniami
    wall('shaft', 333, 0, 63, 96, 'shaft'), // szacht wentylacyjny
    // ścianki działowe
    wall('bathR', 207, 0, 12, 226, 'part'),
    wall('bathB', 0, 214, 313, 12, 'part'),
    wall('bedR1', 301, 214, 12, 189, 'part'),
    wall('bedJog', 237, 391, 76, 12, 'part'),
    wall('bedR2', 237, 391, 12, 231, 'part'),
  ];
  const openings = [
    op(walls, 'top', 'entry', 232, 90, { hinge: 'b', swing: 1 }),
    op(walls, 'bathR', 'door', 70, 80, { hinge: 'b', swing: 1 }),
    op(walls, 'bathB', 'door', 220, 80, { hinge: 'b', swing: 1 }),
    op(walls, 'south', 'window', 45, 120),
    op(walls, 'south', 'window', 262, 130),
    op(walls, 'south', 'balcony', 465, 90, { hinge: 'b', swing: -1 }),
  ];
  const rooms = [
    {
      id: 'living',
      name: 'Salon z aneksem',
      kind: 'living',
      floor: 'oak_planks',
      poly: [
        [219, 0], [333, 0], [333, 96], [396, 96], [396, -104], [618, -104], [618, 622],
        [249, 622], [249, 403], [313, 403], [313, 214], [219, 214],
      ],
    },
    { id: 'bath', name: 'Łazienka', kind: 'bath', floor: 'tiles_grey', poly: [[0, 0], [207, 0], [207, 214], [0, 214]] },
    {
      id: 'bed',
      name: 'Sypialnia',
      kind: 'bed',
      floor: 'oak_planks',
      poly: [[0, 226], [301, 226], [301, 391], [237, 391], [237, 622], [0, 622]],
    },
  ];
  const balconies = [{ id: 'balk', x: 255, y: 662, w: 350, h: 140 }];
  const fixed = [
    { id: 'fx-wc', type: 'toilet', name: 'WC podwieszane', x: 110, y: 31, w: 38, d: 62, h: 40, rot: 0 },
    { id: 'fx-basin', type: 'washbasin', name: 'Umywalka', x: 167, y: 23, w: 60, d: 45, h: 85, rot: 0 },
    { id: 'fx-bath', type: 'bathtub', name: 'Wanna', x: 35, y: 85, w: 170, d: 70, h: 56, rot: 270 },
    { id: 'fx-sink', type: 'kbase', name: 'Zlewozmywak', x: 588, y: 46, w: 80, d: 60, h: 90, rot: 90, params: { sink: true } },
    { id: 'fx-stove', type: 'stove', name: 'Kuchenka', x: 588, y: 161, w: 60, d: 60, h: 85, rot: 90 },
  ];
  const bathAlt = {
    tub: { type: 'bathtub', name: 'Wanna', x: 35, y: 85, w: 170, d: 70, h: 56, rot: 270 },
    shower: { type: 'shower', name: 'Prysznic', x: 40, y: 60, w: 80, d: 120, h: 200, rot: 0 },
  };
  return {
    id: 'm39',
    name: '39 m²',
    title: 'Mieszkanie ok. 39 m² – 2 pokoje',
    height: 265,
    walls,
    openings,
    rooms,
    balconies,
    fixed,
    bathAlt,
    entry: [277, 40],
    underlay: { src: 'docs/podklad-39.jpg', x: -33.1, y: -133.5, w: 699.4, h: 813.8 },
  };
}

// ---------------------------------------------------------------------------
// Mieszkanie ~45 m² – sąsiedni lokal (przedpokój, łazienka, sypialnia, salon z aneksem)
// ---------------------------------------------------------------------------
function makeM45() {
  const walls = [
    wall('top', -25, -25, 822, 25, 'bear'),
    wall('west', -25, -25, 25, 682, 'bear'), // od klatki schodowej
    wall('east', 772, -25, 25, 682, 'bear'), // między mieszkaniami
    wall('south', -25, 617, 822, 40, 'ext'),
    wall('bearing', 315, 0, 25, 617, 'bear'), // ściana nośna salon | reszta
    wall('bathL', 554, 0, 12, 280, 'part'),
    wall('hallB', 340, 268, 432, 12, 'part'),
  ];
  const openings = [
    op(walls, 'top', 'entry', 460, 90, { hinge: 'b', swing: 1 }),
    op(walls, 'bathL', 'door', 103, 80, { hinge: 'b', swing: -1 }),
    op(walls, 'hallB', 'door', 442, 80, { hinge: 'a', swing: 1 }),
    op(walls, 'bearing', 'door', 143, 80, { hinge: 'a', swing: -1 }),
    op(walls, 'south', 'window', 40, 120),
    op(walls, 'south', 'balcony', 182, 90, { hinge: 'b', swing: -1 }),
    op(walls, 'south', 'window', 395, 120),
    op(walls, 'south', 'window', 630, 120),
  ];
  const rooms = [
    { id: 'living', name: 'Salon z aneksem', kind: 'living', floor: 'oak_planks', poly: [[0, 0], [315, 0], [315, 617], [0, 617]] },
    { id: 'hall', name: 'Przedpokój', kind: 'hall', floor: 'oak_planks', poly: [[340, 0], [554, 0], [554, 268], [340, 268]] },
    { id: 'bath', name: 'Łazienka', kind: 'bath', floor: 'tiles_grey', poly: [[566, 0], [772, 0], [772, 268], [566, 268]] },
    { id: 'bed', name: 'Sypialnia', kind: 'bed', floor: 'oak_planks', poly: [[340, 280], [772, 280], [772, 617], [340, 617]] },
  ];
  const balconies = [{ id: 'balk', x: 45, y: 657, w: 265, h: 140 }];
  const fixed = [
    { id: 'fx-wc', type: 'toilet', name: 'WC podwieszane', x: 600, y: 31, w: 38, d: 62, h: 40, rot: 0 },
    { id: 'fx-basin', type: 'washbasin', name: 'Umywalka', x: 657, y: 23, w: 60, d: 45, h: 85, rot: 0 },
    { id: 'fx-bath', type: 'shower', name: 'Prysznic', x: 732, y: 60, w: 80, d: 120, h: 200, rot: 0 },
    { id: 'fx-sink', type: 'kbase', name: 'Zlewozmywak', x: 120, y: 30, w: 80, d: 60, h: 90, rot: 0, params: { sink: true } },
    { id: 'fx-stove', type: 'stove', name: 'Kuchenka', x: 235, y: 30, w: 60, d: 60, h: 85, rot: 0 },
  ];
  const bathAlt = {
    tub: { type: 'bathtub', name: 'Wanna', x: 734.5, y: 85, w: 170, d: 75, h: 56, rot: 90 },
    shower: { type: 'shower', name: 'Prysznic', x: 732, y: 60, w: 80, d: 120, h: 200, rot: 0 },
  };
  return {
    id: 'm45',
    name: '45 m²',
    title: 'Mieszkanie ok. 45 m² – 2 pokoje z przedpokojem',
    height: 265,
    walls,
    openings,
    rooms,
    balconies,
    fixed,
    bathAlt,
    entry: [505, 40],
    underlay: { src: 'docs/podklad-45.jpg', x: -46.6, y: -37.8, w: 869.0, h: 705.3 },
  };
}

export const LAYOUTS = { m39: makeM39(), m45: makeM45() };
export const LAYOUT_IDS = ['m39', 'm45'];

export function freshLayout(id) {
  return clone(LAYOUTS[id]);
}

export function wallIsHoriz(w) {
  return isHoriz(w);
}
export function wallStart(w) {
  return isHoriz(w) ? w.x : w.y;
}
export function wallLen(w) {
  return isHoriz(w) ? w.w : w.h;
}
export function wallThick(w) {
  return isHoriz(w) ? w.h : w.w;
}

// Granice całego układu (z balkonem) – do dopasowania widoku
export function layoutBounds(L) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const w of L.walls) {
    x0 = Math.min(x0, w.x);
    y0 = Math.min(y0, w.y);
    x1 = Math.max(x1, w.x + w.w);
    y1 = Math.max(y1, w.y + w.h);
  }
  for (const b of L.balconies || []) {
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w);
    y1 = Math.max(y1, b.y + b.h);
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

// Obszar otwierania skrzydła drzwi (ćwiartka koła) – wspólne dla rzutu 2D, kolizji i widoku 3D
export function doorSwing(L, o) {
  const w = L.walls.find((x) => x.id === o.wall);
  if (!w || o.type === 'window') return null;
  const horiz = isHoriz(w);
  const a = (horiz ? w.x : w.y) + o.off, b = a + o.len;
  const swing = o.swing || 1;
  let hx, hy, cx, cy, dirx, diry;
  if (horiz) {
    const face = swing > 0 ? w.y + w.h : w.y;
    hx = o.hinge === 'b' ? b : a;
    hy = face;
    cx = o.hinge === 'b' ? a : b;
    cy = face;
    dirx = 0;
    diry = swing;
  } else {
    const face = swing > 0 ? w.x + w.w : w.x;
    hy = o.hinge === 'b' ? b : a;
    hx = face;
    cy = o.hinge === 'b' ? a : b;
    cx = face;
    dirx = swing;
    diry = 0;
  }
  const r = o.len;
  const ox = hx + dirx * r, oy = hy + diry * r;
  const a0 = Math.atan2(cy - hy, cx - hx), a1 = Math.atan2(oy - hy, ox - hx);
  let da = a1 - a0;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  const poly = [[hx, hy]];
  for (let i = 0; i <= 8; i++) {
    const t = a0 + (da * i) / 8;
    poly.push([hx + Math.cos(t) * r, hy + Math.sin(t) * r]);
  }
  return { hx, hy, cx, cy, ox, oy, r, a0, da, poly };
}
