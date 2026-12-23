// Instalacje na rzucie 2D: gniazdka, internet, antena, łączniki, lampy, siła, tablica, trasy przewodów, rury, wentylacja.
// Dane są w układzie (L.elec) oraz w layouts.js (CABLES, PIPES, HEAT_GUESS, VENTS).

import { CABLES, PIPES, HEAT_GUESS, VENTS } from './layouts.js';

export const ELEC = {
  sock: { n: 'Gniazdko 230 V', s: 'Gniazdka 230 V', c: '#e8590c' },
  hob3: { n: 'Siła 400 V', s: 'Siła do kuchenki', c: '#c92a2a', g: '3~' },
  rj45: { n: 'Internet (RJ45)', s: 'Internet', c: '#1971c2', g: '@' },
  sat: { n: 'Antena RTV-SAT', s: 'Antena', c: '#7048e8', g: 'TV' },
  sw: { n: 'Łącznik światła', s: 'Łączniki', c: '#495057' },
  lamp: { n: 'Wypust lampy', s: 'Lampy', c: '#e67700' },
  board: { n: 'Tablica mieszkaniowa', s: 'Tablica', c: '#2b8a3e', g: 'TM' },
  bell: { n: 'Gong dzwonka', s: 'Dzwonek', c: '#5c677d', g: '♪' },
  bond: { n: 'Połączenie wyrównawcze', s: 'Uziemienie', c: '#2b8a3e', g: 'PE' },
};
export const WALL_ELEC = new Set(['sock', 'hob3', 'rj45', 'sat', 'sw', 'board', 'bell', 'bond']);

// położenie symbolu na rzucie: odsunięte od ściany o stałą liczbę pikseli
export function elecPos(e, scale) {
  const o = e.nx || e.ny ? 9 / scale : 0;
  return [e.x + (e.nx || 0) * o, e.y + (e.ny || 0) * o];
}
export function hitElec(L, wx, wy, scale, touch = false) {
  let best = null, bd = (touch ? 15 : 9) / scale;
  for (const e of L.elec || []) {
    const [x, y] = elecPos(e, scale);
    const d = Math.hypot(wx - x, wy - y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

export function drawElecSymbol(ctx, e, r = 6.5) {
  // rysunek w pikselach, środek (0,0)
  const T = ELEC[e.t] || ELEC.sock;
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = T.c;
  if (e.t === 'lamp') {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
    ctx.strokeStyle = T.c;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    const k = r * 0.707;
    ctx.beginPath();
    ctx.moveTo(-k, -k);
    ctx.lineTo(k, k);
    ctx.moveTo(k, -k);
    ctx.lineTo(-k, k);
    ctx.stroke();
    return;
  }
  ctx.beginPath();
  if (e.t === 'rj45' || e.t === 'sat' || e.t === 'board') {
    const w = e.t === 'board' ? r * 1.25 : r;
    ctx.rect(-w, -r * 0.9, w * 2, r * 1.8);
  } else ctx.arc(0, 0, e.t === 'sw' ? r * 0.72 : r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff';
  if (e.t === 'sock') {
    for (const dx of [-0.36, 0.36]) {
      ctx.beginPath();
      ctx.arc(dx * r, 0, r * 0.19, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (T.g) {
    ctx.font = `700 ${Math.round(r * (T.g.length > 1 ? 1.12 : 1.5))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(T.g, 0, 0.5);
  }
}

const dashed = (ctx, pts, color, width, dash) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.setLineDash([]);
};

// show: { elec, cables, pipes }, sel – id zaznaczonego punktu, hot – zbiór id do wyróżnienia
export function drawInstallations(ctx, L, { scale, show, sel = null, hot = null, labels = false, label }) {
  const lw = 1 / scale;
  if (show.pipes) {
    for (const p of PIPES) {
      dashed(ctx, p.pts, '#1c7ed6', 5 * lw, []);
      dashed(ctx, p.pts, '#a5d8ff', 2 * lw, []);
    }
    for (const h of HEAT_GUESS) {
      ctx.fillStyle = 'rgba(224,49,49,0.12)';
      ctx.fillRect(h.x, h.y, h.w, h.h);
      ctx.strokeStyle = '#e03131';
      ctx.lineWidth = lw;
      ctx.setLineDash([4 * lw, 3 * lw]);
      ctx.strokeRect(h.x, h.y, h.w, h.h);
      ctx.setLineDash([]);
      label(ctx, h.n, h.x + h.w / 2, h.y + h.h + 8 * lw, 10, '#c92a2a');
    }
  }
  if (show.pipes || show.elec) {
    for (const v of VENTS) {
      ctx.fillStyle = '#0ca678';
      ctx.fillRect(v.x, v.y - 3 * lw, v.w, 5 * lw);
      if (labels || show.pipes) label(ctx, v.n.includes('okapu') ? 'okap' : 'went.', v.x + v.w / 2, v.y + 9 * lw, 9, '#087f5b');
    }
  }
  if (show.cables) for (const c of CABLES) dashed(ctx, c, '#e8590c', 1.6 * lw, [7 * lw, 4 * lw]);
  if (!show.elec) return;
  for (const e of L.elec || []) {
    const [x, y] = elecPos(e, scale);
    if (e.t === 'board') {
      ctx.fillStyle = 'rgba(43,138,62,0.10)';
      const w = e.w || 32;
      ctx.fillRect(e.x - w / 2, e.ny < 0 ? e.y - 60 : e.y, w, 60);
      ctx.fillStyle = '#2b8a3e';
      ctx.fillRect(e.x - w / 2, e.ny < 0 ? e.y - 3 * lw : e.y, w, 3 * lw);
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(lw, lw);
    if (sel === e.id || (hot && hot.has(e.id))) {
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fillStyle = sel === e.id ? 'rgba(47,124,246,0.28)' : 'rgba(240,140,0,0.30)';
      ctx.fill();
    }
    if (e.custom) {
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.strokeStyle = '#2f7cf6';
      ctx.setLineDash([3, 2]);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawElecSymbol(ctx, e, scale > 0.7 ? 6.5 : 5);
    ctx.restore();
    if ((labels || sel === e.id) && e.t !== 'lamp') {
      const o = 19 * lw;
      label(ctx, `${Math.round(e.h)}`, x + (e.nx || 0) * o, y + (e.ny || 0) * o, 10, (ELEC[e.t] || {}).c || '#333');
    }
  }
}

// opis położenia punktu na ścianie: odległość od najbliższych narożników pomieszczenia
export function elecWhere(L, e) {
  const r = (L.rooms || []).find((x) => x.id === e.room);
  if (!r || e.t === 'lamp') return '';
  const horiz = !!e.ny;
  const v = horiz ? e.x : e.y, c = horiz ? e.y : e.x;
  const cs = r.poly.filter(([x, y]) => Math.abs((horiz ? y : x) - c) < 3).map(([x, y]) => (horiz ? x : y));
  if (!cs.length) return '';
  const near = cs.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
  const side = horiz ? (near < v ? 'lewego' : 'prawego') : near < v ? 'górnego' : 'dolnego';
  return `${Math.round(Math.abs(near - v))} cm od ${side} narożnika (na rzucie)`;
}
