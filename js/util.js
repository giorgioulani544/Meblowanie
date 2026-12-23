// Ogólne funkcje pomocnicze (bez zależności)

export const uid = (p = 'i') => p + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const deg = (r) => (r * 180) / Math.PI;
export const rad = (d) => (d * Math.PI) / 180;
export const round = (v, step = 1) => Math.round(v / step) * step;

export function debounce(fn, ms) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

export function fmtCm(v) {
  return `${Math.round(v)}`;
}
export function fmtM(cm, digits = 2) {
  return (cm / 100).toFixed(digits).replace('.', ',');
}
export function fmtArea(cm2) {
  return (cm2 / 10000).toFixed(2).replace('.', ',') + ' m²';
}
export function fmtMoney(v) {
  return (Number(v) || 0).toLocaleString('pl-PL', { maximumFractionDigits: 0 }) + ' zł';
}

// Hash string -> liczba (deterministyczne "losowanie")
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

// ---- geometria 2D ----
export function polyArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a / 2);
}
export function polyBounds(poly) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
export function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// "Biegun niedostępności" uproszczony: punkt wewnątrz wielokąta daleko od krawędzi (dla etykiet)
export function polyLabelPoint(poly) {
  const b = polyBounds(poly);
  let best = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  let bestD = -1;
  const steps = 24;
  for (let i = 1; i < steps; i++) {
    for (let j = 1; j < steps; j++) {
      const x = b.x0 + (b.w * i) / steps;
      const y = b.y0 + (b.h * j) / steps;
      if (!pointInPoly(x, y, poly)) continue;
      const d = distToPolyEdges(x, y, poly);
      if (d > bestD) {
        bestD = d;
        best = [x, y];
      }
    }
  }
  return best;
}
export function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = clamp(t, 0, 1);
  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}
export function distToPolyEdges(x, y, poly) {
  let d = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    d = Math.min(d, distToSeg(x, y, a[0], a[1], b[0], b[1]));
  }
  return d;
}

// Narożniki obróconego prostokąta (środek cx,cy, wymiary w×d, obrót rot w stopniach, zgodnie z ruchem wskazówek zegara na ekranie)
export function rectCorners(cx, cy, w, d, rot) {
  const c = Math.cos(rad(rot)), s = Math.sin(rad(rot));
  const hw = w / 2, hd = d / 2;
  return [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ].map(([lx, ly]) => [cx + lx * c - ly * s, cy + lx * s + ly * c]);
}
export function toLocal(px, py, cx, cy, rot) {
  const c = Math.cos(rad(rot)), s = Math.sin(rad(rot));
  const dx = px - cx, dy = py - cy;
  return [dx * c + dy * s, -dx * s + dy * c];
}
export function toWorld(lx, ly, cx, cy, rot) {
  const c = Math.cos(rad(rot)), s = Math.sin(rad(rot));
  return [cx + lx * c - ly * s, cy + lx * s + ly * c];
}
export function itemAABB(it) {
  const pts = rectCorners(it.x, it.y, it.w, it.d, it.rot || 0);
  return polyBounds(pts);
}
// Test SAT dla dwóch wypukłych wielokątów; zwraca głębokość nakładania (0 = brak)
export function polysOverlap(a, b, eps = 0.5) {
  let minOverlap = Infinity;
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i], p2 = poly[(i + 1) % poly.length];
      const nx = -(p2[1] - p1[1]), ny = p2[0] - p1[0];
      const len = Math.hypot(nx, ny) || 1;
      const ax = nx / len, ay = ny / len;
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const [x, y] of a) {
        const p = x * ax + y * ay;
        if (p < amin) amin = p;
        if (p > amax) amax = p;
      }
      for (const [x, y] of b) {
        const p = x * ax + y * ay;
        if (p < bmin) bmin = p;
        if (p > bmax) bmax = p;
      }
      const o = Math.min(amax, bmax) - Math.max(amin, bmin);
      if (o <= eps) return 0;
      if (o < minOverlap) minOverlap = o;
    }
  }
  return minOverlap;
}
export function rectPoly(r) {
  return [
    [r.x, r.y],
    [r.x + r.w, r.y],
    [r.x + r.w, r.y + r.h],
    [r.x, r.y + r.h],
  ];
}
export function inRect(px, py, r, pad = 0) {
  return px >= r.x - pad && px <= r.x + r.w + pad && py >= r.y - pad && py <= r.y + r.h + pad;
}

// ---- DOM ----
export function h(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') e.innerHTML = v;
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, v);
  }
  return add(e, ...children);
}
// Dokłada dzieci do elementu; null, undefined i false pomija (natywne append() wypisałoby je jako tekst)
export function add(e, ...children) {
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    e.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
export function download(filename, blobOrText, type = 'application/json') {
  const blob = blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  // cudzysłowy (77"), pauzy i znaki zakazane w nazwach plików psują pobieranie
  a.download = filename.replace(/[–—]/g, '-').replace(/["\\/:*?<>|]+/g, '').replace(/\s+/g, ' ').trim();
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
}

// Kolory
export function hexToRgb(hex) {
  const v = hex.replace('#', '');
  const n = parseInt(v.length === 3 ? v.split('').map((c) => c + c).join('') : v, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
}
export function shade(hex, amt) {
  // amt -1..1 (ciemniej/jaśniej)
  const [r, g, b] = hexToRgb(hex);
  const f = (c) => (amt < 0 ? c * (1 + amt) : c + (255 - c) * amt);
  return rgbToHex(f(r), f(g), f(b));
}
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}
