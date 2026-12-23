// Kolizje mebli ze sobą, ze ścianami i z polem otwierania drzwi – czysta funkcja (rzut 2D, zamienniki, testy).

import { footprintPolys } from './catalog.js';
import { doorSwing } from './layouts.js';
import { polysOverlap, rectPoly } from './util.js';

export const NO_COLLIDE = new Set(['rug', 'floorzone', 'pendant', 'curtain', 'blind', 'tracklight', 'walllamp', 'wallpanel']);
const SEATS = new Set(['chair', 'stool', 'officechair', 'bench', 'pouf']);
const TABLES = new Set(['table', 'desk', 'coffeetable', 'kbase']);

const hit = (pa, pb, eps) => pa.some((a) => pb.some((b) => polysOverlap(a, b, eps) > 0));

// Mapa id → 'item' | 'wall' | 'door'; pairs (opcjonalnie) dostaje szczegóły do testów
export function collisionsOf(L, all, pairs = null) {
  const res = new Map();
  const items = all.filter((i) => !NO_COLLIDE.has(i.type));
  // obrys rzeczywisty (narożnik = kilka prostokątów, więc stolik może stać w jego „zatoce”)
  const polys = items.map((i) => footprintPolys(i));
  for (let a = 0; a < items.length; a++) {
    const A = items[a];
    for (let b = a + 1; b < items.length; b++) {
      const B = items[b];
      if ((SEATS.has(A.type) && TABLES.has(B.type)) || (SEATS.has(B.type) && TABLES.has(A.type))) continue;
      const ea = A.elev || 0, eb = B.elev || 0;
      if (!(ea < eb + B.h - 0.5 && eb < ea + A.h - 0.5)) continue;
      if (hit(polys[a], polys[b], 0.6)) {
        res.set(A.id, 'item');
        res.set(B.id, 'item');
        if (pairs) pairs.push(['item', A.name, B.name]);
      }
    }
    for (const w of L.walls) {
      if (hit(polys[a], [rectPoly(w)], 0.6)) {
        res.set(A.id, 'wall');
        if (pairs) pairs.push(['wall', A.name, w.id]);
        break;
      }
    }
  }
  // drzwi – obszar otwierania
  for (const o of L.openings) {
    if (o.type === 'window') continue;
    const sw = doorSwing(L, o);
    if (!sw) continue;
    items.forEach((A, a) => {
      if (res.has(A.id) || (A.elev || 0) > 200) return;
      if (hit(polys[a], [sw.poly], 1)) {
        res.set(A.id, 'door');
        if (pairs) pairs.push(['door', A.name, o.id]);
      }
    });
  }
  return res;
}
