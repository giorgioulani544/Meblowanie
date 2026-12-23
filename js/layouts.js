// Mieszkanie nr 16 – układ odczytany z projektu dewelopera (rysunki wektorowe 1:50: rzut
// architektoniczny, instalacje elektryczne, wod.-kan.), a nie ze zdjęcia.
//
// Jednostki: cm, wymiary w świetle tynków (projekt podaje mury surowe, odjąłem po 1 cm tynku na stronę –
// powierzchnie pomieszczeń wychodzą wtedy co do 0,01–0,02 m² jak w tabeli dewelopera: razem 38,90 m²).
// Początek układu (0,0) = narożnik sypialni przy elewacji. Oś X w prawo (południe), oś Y w dół (zachód).
// Elewacja z oknem i balkonem jest u góry rzutu (−Y) i patrzy na WSCHÓD.

import { clone } from './util.js';

function wall(id, x, y, w, h, kind = 'part', extra = {}) {
  return { id, x, y, w, h, kind, ...extra };
}
function isHoriz(w) {
  return w.w >= w.h;
}
function op(walls, wallId, type, absStart, len, extra = {}) {
  const w = walls.find((x) => x.id === wallId);
  const start = isHoriz(w) ? w.x : w.y;
  const defaults = {
    door: { sill: 0, ht: 205, hinge: 'a', swing: 1 },
    entry: { sill: 0, ht: 205, hinge: 'a', swing: 1 },
    window: { sill: 85, ht: 150 },
    balcony: { sill: 0, ht: 235, hinge: 'b', swing: -1 },
  }[type];
  return { id: `${wallId}-${type}-${Math.round(absStart)}`, wall: wallId, type, off: absStart - start, len, ...defaults, ...extra };
}

// ---------------------------------------------------------------------------
// Punkty elektryczne. (x, y) = punkt na licu ściany (lampy – na suficie), (nx, ny) = kierunek do pokoju,
// h = wysokość montażu nad podłogą. t: sock – 230 V, rj45, sat, sw – łącznik światła, lamp – wypust sufitowy,
// board – tablica mieszkaniowa, hob3 – siła do kuchenki/płyty, bell – dzwonek, bond – połączenie wyrównawcze.
// for – do czego gniazdko jest przeznaczone w projekcie.
// ---------------------------------------------------------------------------
function makeElec() {
  return [
    // sypialnia
    { id: 'e-bed-okno', t: 'sock', room: 'bed', x: 0, y: 34, nx: 1, ny: 0, h: 30, name: 'Gniazdko przy łóżku (od okna)', for: 'bed' },
    { id: 'e-bed-drzwi', t: 'sock', room: 'bed', x: 0, y: 218, nx: 1, ny: 0, h: 30, name: 'Gniazdko przy łóżku (od drzwi)', for: 'bed' },
    { id: 'e-bed-dzial', t: 'sock', room: 'bed', x: 270, y: 86, nx: -1, ny: 0, h: 30, name: 'Gniazdko na ściance działowej' },
    { id: 'e-bed-sw', t: 'sw', room: 'bed', x: 270, y: 210.5, nx: -1, ny: 0, h: 110, name: 'Łącznik światła – sypialnia' },
    { id: 'e-bed-lamp', t: 'lamp', room: 'bed', x: 127.5, y: 157, nx: 0, ny: 0, h: 256, name: 'Lampa sufitowa – sypialnia' },
    // salon
    { id: 'e-liv-sofa', t: 'sock', room: 'living', x: 280, y: 27.5, nx: 1, ny: 0, h: 30, name: 'Gniazdko za sofą' },
    { id: 'e-liv-tv', t: 'sock', room: 'living', x: 694, y: 113.5, nx: -1, ny: 0, h: 30, name: 'Gniazdko TV (230 V)', for: 'tv' },
    { id: 'e-liv-lan', t: 'rj45', room: 'living', x: 694, y: 145, nx: -1, ny: 0, h: 30, name: 'Internet – 2×RJ45 kat. 6', for: 'tv' },
    { id: 'e-liv-sat', t: 'sat', room: 'living', x: 694, y: 175, nx: -1, ny: 0, h: 30, name: 'Antena RTV-SAT', for: 'tv' },
    { id: 'e-liv-sw1', t: 'sw', room: 'living', x: 396, y: 373, nx: 0, ny: -1, h: 110, name: 'Łącznik światła (od przedpokoju)' },
    { id: 'e-liv-sw2', t: 'sw', room: 'living', x: 500.5, y: 373, nx: 0, ny: -1, h: 110, name: 'Łącznik światła (od kuchni)' },
    { id: 'e-liv-lamp', t: 'lamp', room: 'living', x: 485.5, y: 262.5, nx: 0, ny: 0, h: 256, name: 'Lampa sufitowa – salon' },
    // kuchnia
    { id: 'e-kit-lod', t: 'sock', room: 'kitchen', x: 452, y: 409.5, nx: 1, ny: 0, h: 150, name: 'Gniazdko lodówki', for: 'fridge' },
    { id: 'e-kit-bl1', t: 'sock', room: 'kitchen', x: 452, y: 464, nx: 1, ny: 0, h: 110, name: 'Gniazdko nad blatem (lewa ściana)', for: 'counter' },
    { id: 'e-kit-bl2', t: 'sock', room: 'kitchen', x: 452, y: 535.5, nx: 1, ny: 0, h: 110, name: 'Gniazdko nad blatem (lewy narożnik)', for: 'counter' },
    { id: 'e-kit-bl3', t: 'sock', room: 'kitchen', x: 694, y: 389, nx: -1, ny: 0, h: 110, name: 'Gniazdko nad blatem (prawa ściana, od salonu)', for: 'counter' },
    { id: 'e-kit-sila', t: 'hob3', room: 'kitchen', x: 694, y: 428, nx: -1, ny: 0, h: 30, name: 'Siła 400 V do kuchenki / płyty', for: 'stove' },
    { id: 'e-kit-okap', t: 'sock', room: 'kitchen', x: 694, y: 468.5, nx: -1, ny: 0, h: 220, name: 'Gniazdko okapu (IP44)', for: 'hood' },
    { id: 'e-kit-zmyw', t: 'sock', room: 'kitchen', x: 694, y: 516, nx: -1, ny: 0, h: 30, name: 'Gniazdko zmywarki (wysokość nieopisana)', for: 'dishwasher' },
    { id: 'e-kit-lamp', t: 'lamp', room: 'kitchen', x: 556, y: 433, nx: 0, ny: 0, h: 256, name: 'Lampa sufitowa – kuchnia' },
    // łazienka
    { id: 'e-bath-pral', t: 'sock', room: 'bath', x: 196.5, y: 391, nx: 0, ny: 1, h: 130, name: 'Gniazdko pralki', for: 'washer' },
    { id: 'e-bath-umyw', t: 'sock', room: 'bath', x: 235, y: 569.5, nx: -1, ny: 0, h: 130, name: 'Gniazdko przy umywalce' },
    { id: 'e-bath-lamp', t: 'lamp', room: 'bath', x: 153, y: 491, nx: 0, ny: 0, h: 256, name: 'Lampa – łazienka' },
    { id: 'e-bath-pe', t: 'bond', room: 'bath', x: 59, y: 391, nx: 0, ny: 1, h: 30, name: 'Połączenie wyrównawcze wanny' },
    // przedpokój
    { id: 'e-hall-swb', t: 'sw', room: 'hall', x: 245, y: 448, nx: 1, ny: 0, h: 110, name: 'Łącznik światła – łazienka' },
    { id: 'e-hall-sw', t: 'sw', room: 'hall', x: 357, y: 604, nx: 0, ny: -1, h: 110, name: 'Łącznik światła – przedpokój' },
    { id: 'e-hall-bell', t: 'bell', room: 'hall', x: 245, y: 543.5, nx: 1, ny: 0, h: 200, name: 'Gong dzwonka' },
    { id: 'e-hall-tm', t: 'board', room: 'hall', x: 375, y: 604, nx: 0, ny: -1, h: 150, w: 32, name: 'Tablica mieszkaniowa (bezpieczniki + teletechnika)' },
    { id: 'e-hall-lamp', t: 'lamp', room: 'hall', x: 324.5, y: 484, nx: 0, ny: 0, h: 256, name: 'Lampa – przedpokój' },
  ];
}

// Trasy przewodów i rur z rysunków – orientacyjne (na rzucie odsunięte od ścian, żeby były czytelne).
export const CABLES = [
  [[10, 34], [10, 360], [263.5, 360]],
  [[263.5, 86], [263.5, 396], [59, 396]],
  [[263.5, 396], [290, 396], [290, 7.5], [682, 7.5], [682, 562], [437.5, 562], [437.5, 596], [252, 596], [252, 396]],
  [[290, 365.5], [500.5, 365.5]],
  [[460, 366], [460, 562]],
  [[477, 7.5], [477, 234], [485.5, 262.5]],
  [[263.5, 148], [154, 148], [127.5, 157]],
  [[144.5, 396], [144.5, 463], [153, 491]],
  [[332, 596], [332, 511], [324.5, 484]],
  [[564, 562], [564, 461], [556, 433]],
];
export const PIPES = [
  { n: 'Woda: pion → kuchnia', pts: [[310, 604], [310, 385], [330, 335.5], [528, 335.5], [550, 355], [550, 459], [520, 511], [520, 563]] },
  { n: 'Woda: łazienka, wanna', pts: [[310, 486], [142, 486], [120, 508.5], [2, 508.5]] },
  { n: 'Woda: umywalka i WC', pts: [[188, 486], [188, 582]] },
];
// Rysunku ogrzewania nie było w dokumentach – tu grzejnik jest najbardziej prawdopodobny.
export const HEAT_GUESS = [
  { n: 'grzejnik?', room: 'bed', x: 95, y: 0, w: 140, h: 12 },
  { n: 'grzejnik?', room: 'living', x: 290, y: 0, w: 95, h: 12 },
];
// Kanały wentylacyjne: kratek nie wolno zasłonić
export const VENTS = [
  { n: 'Kratka wentylacyjna kuchni', x: 640, y: 568, w: 15, wall: 'S' },
  { n: 'Kanał okapu', x: 673, y: 568, w: 13, wall: 'S' },
  { n: 'Kratka wentylacyjna łazienki', x: 18, y: 564, w: 16, wall: 'S' },
];

// Do czego służy ściana – według gniazdek i wody w projekcie (dopisek do nazwy ściany)
export const WALL_HINTS = {
  'prawa:W:living': 'TV', 'syp:E:living': 'sofa', 'ele:S:living': 'balkon', 'salS:N:living': 'od przedpokoju',
  'prawa:W:kitchen': 'kuchenka i okap', 'kuchS:N:kitchen': 'zlew', 'kuchW:E:kitchen': 'lodówka',
  'lewa:E:bed': 'łóżko', 'ele:S:bed': 'okno', 'syp:W:bed': 'działowa', 'lazN:N:bed': 'szafa',
  'lewa:E:bath': 'wanna', 'lazN:S:bath': 'pralka', 'lazE:W:bath': 'drzwi', 'stelaz:N:bath': 'WC i umywalka',
  'kuchW:W:hall': 'szafa', 'kor:N:hall': 'wejście i tablica', 'lazE:E:hall': 'łazienka', 'salS:S:hall': 'salon',
};

function makeM16() {
  const walls = [
    // ściany zewnętrzne i konstrukcyjne
    wall('ele', -25, -43, 744, 43, 'ext'), // elewacja wschodnia: okno sypialni i zestaw balkonowy
    wall('lewa', -25, 0, 25, 604, 'bear'), // ściana z sąsiadem (sypialnia, łazienka)
    wall('prawa', 694, 0, 25, 604, 'bear'), // ściana z sąsiadem (TV, kuchnia)
    wall('kor', -25, 604, 744, 25, 'bear'), // ściana od korytarza
    // ścianki działowe
    wall('syp', 270, 0, 10, 373, 'part'), // sypialnia | salon
    wall('lazN', 0, 373, 245, 18, 'part'), // sypialnia | łazienka
    wall('salS', 245, 373, 272, 10, 'part'), // salon | przedpokój i kuchnia
    wall('lazE', 235, 391, 10, 213, 'part'), // łazienka | przedpokój
    wall('kuchW', 442, 383, 10, 221, 'part'), // przedpokój | kuchnia
    // zabudowy instalacyjne
    wall('kuchS', 452, 568, 242, 36, 'shaft', { hide: true }), // za tą ścianką jest pustka na instalacje
    wall('szacht', 0, 564, 72, 40, 'shaft', { hide: true }), // szacht łazienkowy
    wall('stelaz', 72, 585, 163, 19, 'part', { hide: true }), // przedścianka: stelaż WC i umywalka
  ];
  const openings = [
    op(walls, 'ele', 'window', 90, 150, { sill: 86, ht: 150 }),
    // zestaw balkonowy 209 × 236: część stała + skrzydło 90
    op(walls, 'ele', 'window', 395, 109, { sill: 0, ht: 236, fixed: true }),
    op(walls, 'ele', 'balcony', 504, 100, { ht: 236, hinge: 'b', swing: 1, leaf: [2, 92], inset: 19 }),
    op(walls, 'syp', 'door', 219, 80, { hinge: 'b', swing: -1 }),
    op(walls, 'salS', 'door', 290, 80, { hinge: 'a', swing: -1 }),
    op(walls, 'lazE', 'door', 455, 80, { hinge: 'b', swing: 1 }),
    op(walls, 'kor', 'entry', 264.6, 90, { hinge: 'a', swing: -1 }),
  ];
  const rooms = [
    { id: 'living', name: 'Salon', kind: 'living', floor: 'oak_planks', poly: [[280, 0], [694, 0], [694, 373], [280, 373]] },
    { id: 'kitchen', name: 'Kuchnia', kind: 'kitchen', floor: 'tiles_grey', poly: [[517, 373], [694, 373], [694, 568], [452, 568], [452, 383], [517, 383]] },
    { id: 'bed', name: 'Sypialnia', kind: 'bed', floor: 'oak_planks', poly: [[0, 0], [270, 0], [270, 373], [0, 373]] },
    { id: 'hall', name: 'Przedpokój', kind: 'hall', floor: 'oak_planks', poly: [[245, 383], [442, 383], [442, 604], [245, 604]] },
    { id: 'bath', name: 'Łazienka', kind: 'bath', floor: 'tiles_grey', poly: [[0, 391], [235, 391], [235, 585], [72, 585], [72, 564], [0, 564]] },
  ];
  const balconies = [{ id: 'balk', x: 350, y: -193, w: 300, h: 150 }];
  const tub = { type: 'bathtub', name: 'Wanna 170×70', x: 36, y: 478, w: 170, d: 70, h: 56, rot: 270 };
  const fixed = [
    { id: 'fx-wc', type: 'toilet', name: 'WC podwieszane', x: 111, y: 558, w: 38, d: 54, h: 40, rot: 180 },
    { id: 'fx-basin', type: 'washbasin', name: 'Umywalka 55', x: 178.5, y: 562.5, w: 55, d: 45, h: 85, rot: 180 },
    { id: 'fx-bath', ...tub },
  ];
  return {
    id: 'm16',
    rev: 2,
    name: 'Mieszkanie 16',
    title: 'Mieszkanie nr 16 – 38,90 m², 2 pokoje',
    sub: 'II piętro, salon z kuchnią, sypialnia, balkon na wschód',
    height: 256,
    floorLevel: 588,
    walls,
    openings,
    rooms,
    balconies,
    fixed,
    bathAlt: {
      tub,
      shower: { type: 'shower', name: 'Prysznic walk-in 120×80', x: 40, y: 502, w: 120, d: 80, h: 200, rot: 270 },
    },
    elec: makeElec(),
    entry: [345, 560],
    underlay: { src: 'docs/podklad-16.jpg', x: -62.42, y: -214.29, w: 814.7, h: 862.33 },
  };
}

export const LAYOUT_ID = 'm16';
export const LAYOUTS = { m16: makeM16() };
// powierzchnie z tabeli dewelopera – do porównania z pomiarem po odbiorze [m²]
export const DEV_AREAS = { hall: 4.35, bath: 4.39, bed: 10.07, living: 15.44, kitchen: 4.65 };

export function freshLayout(id = LAYOUT_ID) {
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

// Obszar otwierania skrzydła drzwi (ćwiartka koła) – wspólne dla rzutu 2D, kolizji i widoku 3D.
// leaf: [od, do] – położenie skrzydła w otworze (gdy jest węższe niż otwór), inset – cofnięcie zawiasów w ścianę.
export function doorSwing(L, o) {
  const w = L.walls.find((x) => x.id === o.wall);
  if (!w || o.type === 'window') return null;
  const horiz = isHoriz(w);
  const start = (horiz ? w.x : w.y) + o.off;
  const [l0, l1] = o.leaf || [0, o.len];
  const a = start + l0, b = start + l1;
  const swing = o.swing || 1;
  const inset = o.inset || 0;
  let hx, hy, cx, cy, dirx, diry;
  if (horiz) {
    const face = (swing > 0 ? w.y + w.h : w.y) - swing * inset;
    hx = o.hinge === 'b' ? b : a;
    hy = face;
    cx = o.hinge === 'b' ? a : b;
    cy = face;
    dirx = 0;
    diry = swing;
  } else {
    const face = (swing > 0 ? w.x + w.w : w.x) - swing * inset;
    hy = o.hinge === 'b' ? b : a;
    hx = face;
    cy = o.hinge === 'b' ? a : b;
    cx = face;
    dirx = swing;
    diry = 0;
  }
  const r = b - a;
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
