// Widok ściany od strony pokoju: gniazdka na właściwej wysokości, meble, które stoją przed ścianą,
// i pasy, w których zwykle idą przewody (tam nie wiercić).

import { computeFaces, faceLabel, OUTSIDE } from './faces.js';
import { TYPES, footprintPolys, typeLayer } from './catalog.js';
import { ELEC, WALL_ELEC, drawElecSymbol } from './installations.js';
import { itemRoom, covers, shortName } from './analysis.js';
import { MATS } from './materials.js';
import { shade } from './util.js';

export function wallFaces(L) {
  return computeFaces(L).filter((f) => f.room !== OUTSIDE && f.u1 - f.u0 >= 60);
}
// lico, na którym jest punkt instalacji
export function faceOfPoint(L, e) {
  return wallFaces(L).find((f) => f.room === e.room && f.nx === e.nx && f.ny === e.ny && Math.abs(f.coord - (f.along === 'x' ? e.y : e.x)) < 3 && (f.along === 'x' ? e.x : e.y) >= f.u0 - 1 && (f.along === 'x' ? e.x : e.y) <= f.u1 + 1) || null;
}
// ściana za plecami mebla
export function faceOfItem(L, it) {
  const r = ((it.rot || 0) * Math.PI) / 180;
  const nx = Math.round(-Math.sin(r)), ny = Math.round(Math.cos(r));
  const room = itemRoom(L, it);
  return wallFaces(L).filter((f) => f.room === room && f.nx === nx && f.ny === ny).map((f) => ({ f, d: Math.abs((f.along === 'x' ? it.y : it.x) - f.coord) - it.d / 2, u: f.along === 'x' ? it.x : it.y }))
    .filter((q) => q.d < 40 && q.u > q.f.u0 && q.u < q.f.u1).sort((a, b) => a.d - b.d)[0]?.f || null;
}
// czy patrząc na ścianę z pokoju, współrzędna rośnie w prawo
const goesRight = (f) => (f.along === 'x' ? f.ny > 0 : f.nx < 0);
const toS = (f, u) => (goesRight(f) ? u - f.u0 : f.u1 - u);

// Dane do rysunku i tabeli
export function faceView(p, f) {
  const L = p.layout;
  const len = f.u1 - f.u0;
  const items = [];
  for (const it of p.items) {
    if (it.hidden || typeLayer(it.type) === 'ceiling' || it.type === 'rug' || it.type === 'floorzone') continue;
    if (itemRoom(L, it) !== f.room) continue;
    let a = Infinity, b = -Infinity, near = Infinity;
    for (const [x, y] of footprintPolys(it).flat()) {
      const u = f.along === 'x' ? x : y;
      const d = f.along === 'x' ? (y - f.coord) * f.ny : (x - f.coord) * f.nx;
      a = Math.min(a, u);
      b = Math.max(b, u);
      near = Math.min(near, d);
    }
    if (near > 30 || near < -12 || b < f.u0 + 1 || a > f.u1 - 1) continue;
    const s0 = toS(f, goesRight(f) ? a : b), s1 = toS(f, goesRight(f) ? b : a);
    items.push({ it, near, s0: Math.max(0, s0), s1: Math.min(len, s1), v0: it.elev || 0, v1: (it.elev || 0) + it.h });
  }
  items.sort((q, w) => q.near - w.near);
  const points = (L.elec || []).filter((e) => WALL_ELEC.has(e.t) && e.room === f.room && e.nx === f.nx && e.ny === f.ny && Math.abs(f.coord - (f.along === 'x' ? e.y : e.x)) < 3)
    .map((e) => ({ e, s: toS(f, f.along === 'x' ? e.x : e.y), by: p.items.find((i) => covers(i, e)) || null }))
    .filter((q) => q.s >= -1 && q.s <= len + 1).sort((q, w) => q.s - w.s);
  const holes = f.holes.map((o) => {
    const a = toS(f, o.u0), b = toS(f, o.u1);
    return { s0: Math.min(a, b), s1: Math.max(a, b), v0: o.v0, v1: Math.min(o.v1, L.height), type: o.op.type };
  });
  return { len, height: L.height, items, points, holes, label: faceLabel(L, f) };
}

const OPEN = new Set(['table', 'desk', 'chair', 'stool', 'officechair']);
// Rysuje ścianę na płótnie o szerokości cssW; zwraca wysokość w pikselach CSS
export function drawElevation(canvas, p, f, { cssW = 560, sel = null, names = true } = {}) {
  const V = faceView(p, f);
  const small = cssW < 380;
  const padX = small ? 8 : 14, padT = 8, padB = small ? 22 : 30;
  const s = Math.min((cssW - padX * 2) / V.len, (small ? 150 : 360) / V.height);
  const H = Math.round(V.height * s + padT + padB);
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = cssW + 'px';
  canvas.style.height = H + 'px';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, H);
  const ox = (cssW - V.len * s) / 2, oy = padT + V.height * s;
  const X = (v) => ox + v * s, Y = (v) => oy - v * s;
  const rect = (s0, s1, v0, v1) => [X(s0), Y(v1), (s1 - s0) * s, (v1 - v0) * s];
  // ściana
  ctx.fillStyle = '#fbfaf7';
  ctx.fillRect(...rect(0, V.len, 0, V.height));
  // pasy przewodów: 15–45 cm pod sufitem i pionowo nad każdym punktem
  ctx.fillStyle = 'rgba(232,89,12,0.10)';
  ctx.fillRect(...rect(0, V.len, V.height - 45, V.height - 15));
  for (const q of V.points) {
    if (q.e.t === 'board' || q.e.t === 'bond') continue;
    ctx.fillRect(...rect(Math.max(0, q.s - 10), Math.min(V.len, q.s + 10), Math.min(q.e.h, V.height - 45), V.height - 45));
  }
  // okna i drzwi
  for (const o of V.holes) {
    ctx.fillStyle = o.type === 'window' || o.type === 'balcony' ? '#d9e8f5' : '#e9e6df';
    ctx.fillRect(...rect(o.s0, o.s1, o.v0, o.v1));
    ctx.strokeStyle = '#8a9099';
    ctx.lineWidth = 1;
    ctx.strokeRect(...rect(o.s0, o.s1, o.v0, o.v1));
  }
  ctx.font = `${small ? 10 : 11}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5d646d';
  for (const o of V.holes) if ((o.s1 - o.s0) * s > 34) ctx.fillText({ window: 'okno', balcony: 'balkon' }[o.type] || 'drzwi', X((o.s0 + o.s1) / 2), Y((o.v0 + o.v1) / 2));
  // meble
  // przy gniazdkach obok siebie liczba idzie nad symbol
  const tight = V.points.map((q, i) => V.points.some((w, j) => j !== i && Math.abs(w.e.h - q.e.h) * s < 16 && Math.abs(w.s - q.s) * s < 40));
  const marks = V.points.map((q, i) => (tight[i] ? [X(q.s) - 11, Y(q.e.h) - 24, X(q.s) + 11, Y(q.e.h) + 9] : [X(q.s) - 10, Y(q.e.h) - 9, X(q.s) + 30, Y(q.e.h) + 9]));
  for (const q of V.items) {
    const c = MATS[q.it.mat]?.c || '#bbbbbb';
    const w = q.s1 - q.s0;
    if (w <= 0) continue;
    ctx.fillStyle = c;
    ctx.strokeStyle = shade(c, -0.45);
    ctx.lineWidth = 1;
    const thin = q.it.type === 'curtain';
    ctx.globalAlpha = thin ? 0.25 : 0.5;
    if (OPEN.has(q.it.type)) {
      ctx.fillRect(...rect(q.s0, q.s1, q.v1 - 5, q.v1));
      ctx.fillRect(...rect(q.s0, q.s0 + 4, q.v0, q.v1));
      ctx.fillRect(...rect(q.s1 - 4, q.s1, q.v0, q.v1));
    } else ctx.fillRect(...rect(q.s0, q.s1, q.v0, Math.min(q.v1, V.height)));
    ctx.globalAlpha = thin ? 0.4 : 0.9;
    ctx.strokeRect(...rect(q.s0, q.s1, q.v0, Math.min(q.v1, V.height)));
    ctx.globalAlpha = 1;
    if (names && !thin && w * s > 44 && (q.v1 - q.v0) * s > 15) {
      const names3 = [q.it.type === 'tv' ? shortName(q.it) : q.it.name || '', shortName(q.it), TYPES[q.it.type]?.label || ''];
      const t = names3.find((n) => n && ctx.measureText(n).width <= w * s - 8);
      if (t) {
        const tw = ctx.measureText(t).width + 6;
        const bx = X(q.s0), bw = w * s, by = Y(Math.min(q.v1, V.height)), bh = Y(q.v0) - by;
        const spots = [];
        for (const y of [by + Math.min(12, bh / 2), by + bh - 10, by + bh / 2]) for (const x of [bx + bw / 2, bx + 3 + tw / 2, bx + bw - 3 - tw / 2]) spots.push([x, y]);
        const spot = spots.find(([x, y]) => !marks.some((m) => x + tw / 2 > m[0] && x - tw / 2 < m[2] && y + 8 > m[1] && y - 8 < m[3]));
        if (!spot) continue;
        const [tx, ty] = spot;
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.fillRect(tx - tw / 2, ty - 7, tw, 14);
        ctx.fillStyle = '#2b2d31';
        ctx.fillText(t, tx, ty);
      }
    }
  }
  // obrys i podłoga
  ctx.strokeStyle = '#2b2d31';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(...rect(0, V.len, 0, V.height));
  // punkty: symbol, wysokość i odległość od lewego narożnika
  let lastX = -99;
  for (const [i, q] of V.points.entries()) {
    const x = X(q.s), y = Y(q.e.h);
    if (sel === q.e.id) {
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(47,124,246,0.28)';
      ctx.fill();
    }
    ctx.save();
    ctx.translate(x, y);
    drawElecSymbol(ctx, q.e, small ? 5.5 : 7);
    ctx.restore();
    const col = ELEC[q.e.t]?.c || '#333';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    const off = small ? 15 : 19;
    const lx = tight[i] ? x : x + off > cssW - 14 ? x - off : x + off, ly = tight[i] ? y - off + 2 : y;
    ctx.fillRect(lx - 9, ly - 6, 18, 12);
    ctx.fillStyle = shade(col, -0.25);
    ctx.fillText(String(Math.round(q.e.h)), lx, ly + 0.5);
    ctx.strokeStyle = '#8a9099';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, oy);
    ctx.lineTo(x, oy + 5);
    ctx.stroke();
    if (x - lastX > 22) {
      ctx.fillStyle = '#4a4f57';
      ctx.fillText(String(Math.round(q.s)), x, oy + 13);
      lastX = x;
    }
  }
  return { height: H, view: V };
}
