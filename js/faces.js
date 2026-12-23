// Podział ścian na "lica" (powierzchnie widoczne z pomieszczeń) – wspólne dla 2D i 3D.
// Lico = fragment boku prostokąta ściany przylegający do jednego pomieszczenia
// (lub do zewnątrz mieszkania), z listą otworów (okna/drzwi).

import { wallIsHoriz, wallStart, WALL_HINTS } from './layouts.js';
import { pointInPoly } from './util.js';

export const OUTSIDE = '_out';

export function computeFaces(L) {
  const faces = [];
  for (const w of L.walls) {
    for (const side of ['N', 'S', 'E', 'W']) {
      let coord, u0, u1, nx = 0, ny = 0, along;
      if (side === 'N') [coord, u0, u1, ny, along] = [w.y, w.x, w.x + w.w, -1, 'x'];
      if (side === 'S') [coord, u0, u1, ny, along] = [w.y + w.h, w.x, w.x + w.w, 1, 'x'];
      if (side === 'W') [coord, u0, u1, nx, along] = [w.x, w.y, w.y + w.h, -1, 'y'];
      if (side === 'E') [coord, u0, u1, nx, along] = [w.x + w.w, w.y, w.y + w.h, 1, 'y'];
      const bps = new Set([u0, u1]);
      for (const r of L.rooms)
        for (const [x, y] of r.poly) {
          const u = along === 'x' ? x : y;
          if (u > u0 && u < u1) bps.add(u);
        }
      for (const o of L.walls) {
        if (o === w) continue;
        for (const u of along === 'x' ? [o.x, o.x + o.w] : [o.y, o.y + o.h]) if (u > u0 && u < u1) bps.add(u);
      }
      const arr = [...bps].sort((a, b) => a - b);
      const segs = [];
      for (let i = 0; i < arr.length - 1; i++) {
        const a = arr[i], b = arr[i + 1];
        if (b - a < 0.5) continue;
        const um = (a + b) / 2;
        const px = along === 'x' ? um : coord + nx;
        const py = along === 'x' ? coord + ny : um;
        let cls;
        if (L.walls.some((o) => o !== w && px > o.x && px < o.x + o.w && py > o.y && py < o.y + o.h)) cls = null;
        else {
          const room = L.rooms.find((r) => pointInPoly(px, py, r.poly));
          cls = room ? room.id : OUTSIDE;
        }
        const last = segs[segs.length - 1];
        if (last && last.cls === cls && Math.abs(last.b - a) < 0.01) last.b = b;
        else segs.push({ a, b, cls });
      }
      for (const s of segs) {
        if (s.cls === null) continue;
        faces.push({
          key: `${w.id}:${side}:${s.cls}`,
          wall: w,
          wallId: w.id,
          side,
          room: s.cls,
          u0: s.a,
          u1: s.b,
          coord,
          nx,
          ny,
          along,
          holes: [],
        });
      }
    }
  }
  const deduped = dedupeFaces(faces);
  for (const f of deduped) {
    const w = f.wall;
    const horiz = wallIsHoriz(w);
    const longSide = horiz ? f.side === 'N' || f.side === 'S' : f.side === 'E' || f.side === 'W';
    if (!longSide) continue;
    for (const o of L.openings) {
      if (o.wall !== w.id) continue;
      const a = wallStart(w) + o.off, b = a + o.len;
      if (b <= f.u0 || a >= f.u1) continue;
      f.holes.push({ u0: Math.max(a, f.u0), u1: Math.min(b, f.u1), v0: o.sill, v1: o.sill + o.ht, op: o });
    }
  }
  return deduped;
}

// Usuwa zdublowane lica leżące w tej samej płaszczyźnie (np. koniec ściany działowej, który pokrywa się
// z licem innej ściany, albo narożniki ścian zachodzących na siebie). Bez tego dwie powierzchnie
// z różnym wykończeniem (np. beton i farba) migotały w 3D (z-fighting).
// Pierwszeństwo mają długie boki ścian, potem dłuższe lica – ich klucze się nie zmieniają.
function dedupeFaces(faces) {
  const longSide = (f) => (wallIsHoriz(f.wall) ? f.along === 'x' : f.along === 'y');
  const order = faces.map((f, i) => [f, i]).sort(([a, ia], [b, ib]) => longSide(b) - longSide(a) || b.u1 - b.u0 - (a.u1 - a.u0) || ia - ib);
  const claimed = new Map();
  const out = [];
  for (const [f, i] of order) {
    const k = `${f.along}|${Math.round(f.coord * 10)}|${f.nx}|${f.ny}`;
    const iv = claimed.get(k) || [];
    let pieces = [[f.u0, f.u1]];
    for (const [a, b] of iv) {
      pieces = pieces.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]].filter(([x, y]) => y - x > 0.5)));
    }
    for (const [p, q] of pieces) {
      iv.push([p, q]);
      out.push([{ ...f, u0: p, u1: q, holes: [] }, i]);
    }
    claimed.set(k, iv);
  }
  return out.sort((a, b) => a[1] - b[1] || a[0].u0 - b[0].u0).map(([f]) => f);
}

export function defaultFinish(L, roomId) {
  if (roomId === OUTSIDE) return null;
  const r = L.rooms.find((x) => x.id === roomId);
  return r && r.kind === 'bath' ? 'tiles_grey' : 'paint_white';
}

export function faceFinish(project, face) {
  return (project.finishes && project.finishes[face.key]) || defaultFinish(project.layout, face.room);
}

// Nazwa ściany z punktu widzenia pokoju: lico „N” (górny bok ściany) należy do ściany, która na rzucie jest na dole pokoju.
const SIDE_PL = { N: 'dolna', S: 'górna', E: 'lewa', W: 'prawa' };
const SIDE_OUT = { N: 'górna', S: 'dolna', E: 'prawa', W: 'lewa' };
export function faceLabel(L, face) {
  const r = L.rooms.find((x) => x.id === face.room);
  const side = (r ? SIDE_PL : SIDE_OUT)[face.side];
  const hint = WALL_HINTS[face.key];
  return `${r ? r.name : 'Zewnątrz'} – ściana ${side}${hint ? ` (${hint})` : ''}, ${Math.round(face.u1 - face.u0)} cm`;
}

// Rozkład prostokąta lica [u0,u1]×[0,H] z otworami na prostokąty
export function faceRects(u0, u1, H, holes) {
  const xs = new Set([u0, u1]);
  for (const h of holes) {
    if (h.u0 > u0 && h.u0 < u1) xs.add(h.u0);
    if (h.u1 > u0 && h.u1 < u1) xs.add(h.u1);
  }
  const arr = [...xs].sort((a, b) => a - b);
  const rects = [];
  for (let i = 0; i < arr.length - 1; i++) {
    const a = arr[i], b = arr[i + 1];
    if (b - a < 0.05) continue;
    const m = (a + b) / 2;
    let segs = [[0, H]];
    for (const h of holes) {
      if (m <= h.u0 || m >= h.u1) continue;
      const next = [];
      for (const [p, q] of segs) {
        if (h.v1 <= p || h.v0 >= q) next.push([p, q]);
        else {
          if (h.v0 > p) next.push([p, h.v0]);
          if (h.v1 < q) next.push([h.v1, q]);
        }
      }
      segs = next;
    }
    for (const [p, q] of segs) if (q - p > 0.05) rects.push({ u0: a, u1: b, v0: p, v1: q });
  }
  return rects;
}
