// Układy mieszkań odczytane z planu z prezentacji (Nowa Sól, SIM KZN – Lubuskie Trójmiasto).
// Jednostki: cm. Początek układu (0,0) = wewnętrzny narożnik lewy-górny mieszkania.
// Oś X w prawo (wschód), oś Y w dół (południe – strona balkonu).
//
// Mieszkania 39 i 45 m²: 1 px zdjęcia ≈ 1,26–1,27 cm, tak aby suma powierzchni pomieszczeń dawała
// odpowiednio ~39 m² i ~45 m² (symbole mebli na tamtym rzucie są rysowane mniejsze niż w rzeczywistości).
// Mieszkanie „Wylosowane”: skala z łóżka na rzucie (patrz makeWyl). Wymiary są szacunkowe –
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
    sub: '2 pokoje, aneks kuchenny we wnęce',
    calib: 'Odczytałem je ze zdjęcia rzutu i skalibrowałem tak, by metraż wynosił ok. 39 m². ',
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
    sub: '2 pokoje z przedpokojem',
    calib: 'Odczytałem je ze zdjęcia rzutu i skalibrowałem tak, by metraż wynosił ok. 45 m². ',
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

// ---------------------------------------------------------------------------
// „Wylosowane” – mieszkanie ze zdjęcia rzutu (typ jak lokal nr 2 z planu budynku, w odbiciu
// lustrzanym): salon z aneksem kuchennym i balkonem, sypialnia, łazienka, przedpokój.
// Skala wyznaczona „metodą na łóżko”: łóżko narysowane na rzucie ma 259 px szerokości = 160 cm,
// więc 1 px zdjęcia ≈ 0,62 cm. Długość tego łóżka (od nóg do ściany) wychodzi wtedy ok. 197 cm,
// czyli rysunek łóżka jest w skali – inaczej niż na rzutach 39 i 45 m².
// Wnętrze: 666 × 661 cm, pomieszczenia razem ok. 42 m².
// Na rzucie balkon jest u góry (−Y). Strzałka północy z planu budynku wskazuje w prawo,
// więc balkon i okna wypadają od zachodu.
// ---------------------------------------------------------------------------
function makeWyl() {
  const walls = [
    // ściany zewnętrzne / konstrukcyjne
    wall('north', -25, -50, 716, 50, 'ext'), // elewacja: balkon i okna
    wall('west', -25, 0, 25, 661, 'bear'), // ściana z sąsiednim mieszkaniem (strona salonu i kuchni)
    wall('east', 666, 0, 25, 661, 'bear'), // ściana z sąsiednim mieszkaniem (strona sypialni i łazienki)
    wall('south', -25, 661, 716, 25, 'bear'), // ściana od korytarza (drzwi wejściowe)
    // ścianki działowe
    wall('bedW', 392, 0, 12, 412, 'part'), // salon | sypialnia
    wall('bathN', 392, 412, 274, 15, 'part'), // sypialnia | łazienka i przedpokój
    wall('bathW', 432, 427, 15, 234, 'part'), // przedpokój | łazienka
    wall('kitN', 167, 412, 140, 15, 'part'), // ścianka między salonem a aneksem (lodówka, szafa)
    wall('kitE', 228, 427, 13, 234, 'part'), // aneks kuchenny | przedpokój
  ];
  const openings = [
    op(walls, 'north', 'balcony', 78, 90, { hinge: 'a', swing: 1 }),
    op(walls, 'north', 'window', 174, 94),
    op(walls, 'north', 'window', 442, 128),
    op(walls, 'south', 'entry', 328, 90, { hinge: 'b', swing: -1 }),
    op(walls, 'bedW', 'door', 244, 80, { hinge: 'a', swing: 1 }),
    op(walls, 'bathW', 'door', 504, 80, { hinge: 'b', swing: -1 }),
  ];
  const rooms = [
    {
      id: 'living',
      name: 'Salon z aneksem',
      kind: 'living',
      floor: 'oak_planks',
      poly: [[0, 0], [392, 0], [392, 412], [307, 412], [167, 412], [167, 427], [228, 427], [228, 661], [0, 661]],
    },
    { id: 'bed', name: 'Sypialnia', kind: 'bed', floor: 'oak_planks', poly: [[404, 0], [666, 0], [666, 412], [404, 412]] },
    {
      id: 'hall',
      name: 'Przedpokój',
      kind: 'hall',
      floor: 'oak_planks',
      poly: [[241, 427], [307, 427], [307, 412], [392, 412], [392, 427], [432, 427], [432, 661], [241, 661]],
    },
    { id: 'bath', name: 'Łazienka', kind: 'bath', floor: 'tiles_grey', poly: [[447, 427], [666, 427], [666, 661], [447, 661]] },
  ];
  const balconies = [{ id: 'balk', x: 24, y: -228, w: 313, h: 178 }];
  const fixed = [
    { id: 'fx-wc', type: 'toilet', name: 'WC podwieszane', x: 490, y: 630, w: 38, d: 62, h: 40, rot: 180 },
    { id: 'fx-basin', type: 'washbasin', name: 'Umywalka', x: 562, y: 638.5, w: 60, d: 45, h: 85, rot: 180 },
    { id: 'fx-bath', type: 'bathtub', name: 'Wanna', x: 628.5, y: 512, w: 170, d: 75, h: 56, rot: 90 },
    { id: 'fx-sink', type: 'kbase', name: 'Zlewozmywak', x: 30, y: 621, w: 80, d: 60, h: 90, rot: 270, params: { sink: true } },
    { id: 'fx-stove', type: 'stove', name: 'Kuchenka', x: 30, y: 506, w: 60, d: 60, h: 85, rot: 270 },
  ];
  const bathAlt = {
    tub: { type: 'bathtub', name: 'Wanna', x: 628.5, y: 512, w: 170, d: 75, h: 56, rot: 90 },
    shower: { type: 'shower', name: 'Prysznic', x: 621, y: 487, w: 90, d: 120, h: 200, rot: 0 },
  };
  return {
    id: 'wyl',
    name: 'Wylosowane',
    title: 'Wylosowane mieszkanie – ok. 42 m², 2 pokoje',
    sub: '2 pokoje, przedpokój, balkon (skala z łóżka)',
    calib:
      'Skala wyznaczona metodą na łóżko: łóżko 160 cm ma na zdjęciu rzutu 259 px, więc 1 px ≈ 0,62 cm – wnętrze ok. 6,66 × 6,61 m, razem ok. 42 m². ',
    height: 265,
    walls,
    openings,
    rooms,
    balconies,
    fixed,
    bathAlt,
    entry: [373, 615],
    underlay: { src: 'docs/podklad-wylosowane.jpg', x: -60.1, y: -246.8, w: 781.2, h: 979.6 },
  };
}

export const LAYOUTS = { wyl: makeWyl(), m39: makeM39(), m45: makeM45() };
// „Wylosowane” jako pierwsze – to mieszkanie, które najpewniej przypadnie
export const LAYOUT_IDS = ['wyl', 'm39', 'm45'];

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
