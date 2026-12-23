// Galeria gotowych aranżacji (miniatury rzutu w kolorach palety) i udostępnianie projektu linkiem.

import { LAYOUTS, layoutBounds } from './layouts.js';
import { computeFaces } from './faces.js';
import { FLOORS, FINISHES } from './materials.js';
import { drawSymbol } from './symbols2d.js';
import { rad, polyBounds } from './util.js';

const thumbCache = new Map();

// Wycinek rzutu dla jednego pokoju (z balkonem pokazujemy też kawałek salonu z drzwiami balkonowymi)
export function roomBounds(L, room) {
  if (room === 'balcony') {
    const b = L.balconies[0];
    return { x0: b.x - 12, y0: b.y - 8, x1: b.x + b.w + 12, y1: 30 };
  }
  const r = L.rooms.find((x) => x.id === room);
  const b = polyBounds(r.poly);
  return { x0: b.x0 - 14, y0: b.y0 - 14, x1: b.x1 + 14, y1: b.y1 + 14 };
}
// Miniatura: podłogi w kolorze palety, lica ścian w kolorze wykończenia, meble symbolami 2D.
export function drawArrangementThumb(canvas, A, { bounds = null, pad = 10 } = {}) {
  const L = A.layout || LAYOUTS[A.layoutId];
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const b = bounds || layoutBounds(L);
  const s = Math.min((W - pad * 2) / (b.x1 - b.x0), (H - pad * 2) / (b.y1 - b.y0));
  const ox = (W - (b.x1 - b.x0) * s) / 2 - b.x0 * s;
  const oy = (H - (b.y1 - b.y0) * s) / 2 - b.y0 * s;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#f6f6f4';
  ctx.fillRect(0, 0, W, H);
  ctx.setTransform(s, 0, 0, s, ox, oy);
  const lw = 1 / s;
  // balkon
  for (const bl of L.balconies || []) {
    ctx.fillStyle = '#e3e5e7';
    ctx.fillRect(bl.x, bl.y, bl.w, bl.h);
  }
  // podłogi
  for (const r of L.rooms) {
    const fl = FLOORS[A.floors[r.id] || r.floor];
    ctx.beginPath();
    r.poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = fl ? fl.c : '#ddd';
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // lica ścian (pas w kolorze wykończenia; akcenty grubsze)
  const base = new Set();
  for (const f of computeFaces(L)) {
    const fin = FINISHES[A.finishes[f.key]];
    if (!fin) continue;
    const accent = !base.has(A.finishes[f.key]) && /slats|concrete|brick|limewash|travertine|marble/.test(A.finishes[f.key]);
    const t = accent ? 12 : 7;
    ctx.fillStyle = fin.c;
    if (f.along === 'x') ctx.fillRect(f.u0, f.ny > 0 ? f.coord : f.coord - t, f.u1 - f.u0, t);
    else ctx.fillRect(f.nx > 0 ? f.coord : f.coord - t, f.u0, t, f.u1 - f.u0);
  }
  // ściany
  ctx.fillStyle = '#2b2d31';
  for (const w of L.walls) ctx.fillRect(w.x, w.y, w.w, w.h);
  // otwory (przerwy w ścianach)
  ctx.fillStyle = '#f6f6f4';
  for (const o of L.openings) {
    const w = L.walls.find((x) => x.id === o.wall);
    if (!w) continue;
    const horiz = w.w >= w.h;
    ctx.fillStyle = o.type === 'window' || o.type === 'balcony' ? '#bfd6ea' : '#f6f6f4';
    if (horiz) ctx.fillRect(w.x + o.off, w.y + 1, o.len, w.h - 2);
    else ctx.fillRect(w.x + 1, w.y + o.off, w.w - 2, o.len);
  }
  // meble (najpierw dywany, potem reszta, na końcu ścienne)
  const bathKind = A.settings && A.settings.bath;
  const fixed = A.fixedItems || L.fixed.map((f) => {
    const alt = f.id === 'fx-bath' && bathKind && L.bathAlt && L.bathAlt[bathKind];
    return { elev: 0, mat: 'white', mat2: 'white', params: {}, ...f, ...(alt || {}) };
  });
  for (const it of fixed) {
    const fm = A.fixedMats && A.fixedMats[it.type];
    if (fm) [it.mat, it.mat2] = fm;
  }
  const all = [...fixed, ...A.items];
  const order = (it) => (it.type === 'rug' || it.type === 'floorzone' ? 0 : it.type === 'pendant' || it.type === 'curtain' ? 2 : 1);
  for (const it of all.sort((a, c) => order(a) - order(c))) {
    if (it.type === 'pendant') continue;
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(rad(it.rot || 0));
    try {
      drawSymbol(ctx, it, lw);
    } catch (e) {
      /* pojedynczy symbol nie może zepsuć miniatury */
    }
    ctx.restore();
  }
}

// Zapisany projekt w postaci, którą rozumie drawArrangementThumb
export function projectAsArrangement(p) {
  return {
    id: `proj|${p.id}|${p.updatedAt}`, layoutId: p.layoutId, layout: p.layout, items: p.items.filter((i) => !i.fixed && !i.hidden), fixedItems: p.items.filter((i) => i.fixed && !i.hidden).map((i) => ({ ...i })),
    extras: p.extras || [], finishes: p.finishes || {}, floors: Object.fromEntries(p.layout.rooms.map((r) => [r.id, r.floor])), settings: p.settings || {}, fixedMats: {},
  };
}

export function arrangementThumbURL(A, w = 360, h = 420, opts = {}) {
  const key = `${A.id}|${w}x${h}|${opts.bounds ? Object.values(opts.bounds).join(',') : ''}`;
  if (thumbCache.has(key)) return thumbCache.get(key);
  if (thumbCache.size > 400) thumbCache.clear();
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawArrangementThumb(c, A, opts);
  const url = c.toDataURL('image/png');
  thumbCache.set(key, url);
  return url;
}

// ------------------------------------------------------------------ link do projektu
// Projekt → JSON → deflate → base64url (w części #p=…). Nic nie trafia na serwer: dane są w samym linku.
function b64url(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64url(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
async function pipe(bytes, stream) {
  const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}
export const canShareLink = typeof CompressionStream !== 'undefined';

export async function projectToHash(p) {
  const json = new TextEncoder().encode(JSON.stringify({ app: 'meblowanie', v: 1, project: p }));
  return 'p=' + b64url(await pipe(json, new CompressionStream('deflate-raw')));
}
export async function projectFromHash(hash) {
  const m = /(?:^#?|&)p=([A-Za-z0-9_-]+)/.exec(hash || '');
  if (!m || typeof DecompressionStream === 'undefined') return null;
  const bytes = await pipe(unb64url(m[1]), new DecompressionStream('deflate-raw'));
  const o = JSON.parse(new TextDecoder().decode(bytes));
  const proj = o.project || o;
  if (!proj.items || !proj.layout) throw new Error('format');
  const L = LAYOUTS[proj.layoutId];
  if (L && !proj.layout.underlay) proj.layout.underlay = L.underlay;
  return proj;
}
