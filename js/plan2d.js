// Edytor rzutu 2D (canvas): rysowanie mieszkania, mebli, zaznaczanie, przesuwanie, obracanie,
// zmiana rozmiaru, przyciąganie, odległości do ścian, wykrywanie kolizji, pomiar.

import { store } from './store.js';
import { MATS, FLOORS, FINISHES } from './materials.js';
import { typeLayer, isRound, footprintRects, footprintPolys, cornerOutline } from './catalog.js';
import { collisionsOf, NO_COLLIDE } from './collisions.js';
import { drawInstallations, hitElec } from './installations.js';
import { drawSymbol } from './symbols2d.js';
import { pushWall } from './scale.js';
import { computeFaces, faceFinish, defaultFinish, OUTSIDE } from './faces.js';
import { wallIsHoriz, wallStart, wallLen, layoutBounds, doorSwing } from './layouts.js';
import { floorPattern2D } from './textures.js';
import {
  clone, clamp, rad, deg, rectCorners, toLocal, toWorld, polyArea, polyLabelPoint, pointInPoly,
  itemAABB, fmtArea, fmtM, round,
} from './util.js';

const ACCENT = '#2f7cf6';
const polyBoundsOf = (poly) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
};

export class Plan2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
    this.ox = 0;
    this.oy = 0;
    this.dpr = 1;
    this.opts = { snap: true, grid: false, labels: true, dims: true, guides: true, underlay: false, underlayOpacity: 0.45, measure: false, showNames: false, elec: true, cables: false, pipes: false };
    this.hot = null; // { items:Set, elec:Set } – podświetlenie elementów z listy analizy
    this.placing = null; // typ dodawanego punktu instalacji
    this.drag = null;
    this.pointers = new Map();
    this.hover = null;
    this.snapLines = [];
    this.measureLine = null;
    this.collisions = new Map();
    this.underlayImg = null;
    this.raf = 0;
    this.onDropTemplate = null;
    this.onDblClick = null;
    this.bind();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
  }

  // ---------------------------------------------------------------- widok
  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const firstFit = !this.cw;
    this.cw = r.width;
    this.ch = r.height;
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    this.canvas.style.width = r.width + 'px';
    this.canvas.style.height = r.height + 'px';
    if (firstFit || this.autoFit) this.fit();
    this.render();
  }
  fit() {
    const p = store.project;
    if (!p || !this.cw) return;
    const b = layoutBounds(p.layout);
    const pad = 46;
    // przyciski i podpowiedź leżą na rzucie – mieszkanie ma się zmieścić między nimi
    const ins = this.insets ? this.insets() : { top: 0, bottom: 0 };
    const top = Math.max(pad, ins.top + 34), bottom = Math.max(pad, ins.bottom + 12);
    this.scale = Math.max(0.2, Math.min((this.cw - pad * 2) / b.w, (this.ch - top - bottom) / b.h));
    this.ox = (this.cw - b.w * this.scale) / 2 - b.x0 * this.scale;
    this.oy = top + (this.ch - top - bottom - b.h * this.scale) / 2 - b.y0 * this.scale;
    this.autoFit = false;
    this.render();
  }
  zoomAt(factor, sx, sy) {
    const ns = clamp(this.scale * factor, 0.15, 12);
    const f = ns / this.scale;
    this.ox = sx - (sx - this.ox) * f;
    this.oy = sy - (sy - this.oy) * f;
    this.scale = ns;
    this.render();
  }
  toWorld(sx, sy) {
    return [(sx - this.ox) / this.scale, (sy - this.oy) / this.scale];
  }
  toScreen(x, y) {
    return [x * this.scale + this.ox, y * this.scale + this.oy];
  }
  centerWorld() {
    return this.toWorld(this.cw / 2, this.ch / 2);
  }
  render() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.draw();
    });
  }
  setUnderlay(on) {
    this.opts.underlay = on;
    const L = store.project?.layout;
    if (on && L?.underlay && (!this.underlayImg || this.underlayImg.dataset.src !== L.underlay.src)) {
      const img = new Image();
      img.dataset.src = L.underlay.src;
      img.onload = () => this.render();
      img.src = L.underlay.src;
      this.underlayImg = img;
    }
    this.render();
  }

  // ---------------------------------------------------------------- kolizje
  computeCollisions() {
    this.collisions = collisionsOf(store.project.layout, store.project.items);
    return this.collisions;
  }
  doorSwing(o) {
    return doorSwing(store.project.layout, o);
  }

  // ---------------------------------------------------------------- rysowanie
  draw() {
    const ctx = this.ctx;
    const p = store.project;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#f3f3f1';
    ctx.fillRect(0, 0, this.cw, this.ch);
    if (!p) return;
    const L = p.layout;
    const s = this.scale;
    const lw = 1 / s; // 1 px w jednostkach cm
    this.faces = computeFaces(L);
    this.computeCollisions();

    ctx.setTransform(this.dpr * s, 0, 0, this.dpr * s, this.dpr * this.ox, this.dpr * this.oy);
    this.drawGrid(ctx, lw);

    // balkony
    for (const b of L.balconies || []) {
      ctx.fillStyle = '#e6e8ea';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.save();
      ctx.beginPath();
      ctx.rect(b.x, b.y, b.w, b.h);
      ctx.clip();
      ctx.strokeStyle = '#d3d6d9';
      ctx.lineWidth = lw;
      for (let k = -b.h; k < b.w; k += 12) {
        ctx.beginPath();
        ctx.moveTo(b.x + k, b.y + b.h);
        ctx.lineTo(b.x + k + b.h, b.y);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 2 * lw;
      // balustrada z trzech stron (bok przy elewacji otwarty)
      const out = b.y < 0 ? b.y : b.y + b.h, inn = b.y < 0 ? b.y + b.h : b.y;
      ctx.beginPath();
      ctx.moveTo(b.x, inn);
      ctx.lineTo(b.x, out);
      ctx.lineTo(b.x + b.w, out);
      ctx.lineTo(b.x + b.w, inn);
      ctx.stroke();
    }

    // podłogi
    const mode = store.mode;
    for (const r of L.rooms) {
      const f = FLOORS[r.floor] || FLOORS.oak_planks;
      ctx.beginPath();
      r.poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = floorPattern2D(ctx, r.floor, f.c2d);
      ctx.fill();
      if (store.other?.kind === 'room' && store.other.id === r.id) {
        ctx.fillStyle = 'rgba(47,124,246,0.12)';
        ctx.fill();
        ctx.strokeStyle = ACCENT;
        ctx.lineWidth = 2 * lw;
        ctx.stroke();
      }
    }

    // podkład
    if (this.opts.underlay && this.underlayImg?.complete && L.underlay) {
      ctx.save();
      ctx.globalAlpha = this.opts.underlayOpacity;
      const u = L.underlay;
      ctx.drawImage(this.underlayImg, u.x, u.y, u.w, u.h);
      ctx.restore();
    }

    const items = p.items;
    const dim = mode === 'install' ? 0.55 : mode !== 'furnish' ? 0.35 : 1;
    ctx.globalAlpha = dim;
    for (const it of items.filter((i) => typeLayer(i.type) === 'rug')) this.drawItem(ctx, it, lw);
    ctx.globalAlpha = 1;

    // wykończenia ścian (pasy kolorów)
    this.drawFinishes(ctx, lw);
    // ściany i otwory
    this.drawWalls(ctx, lw);

    // meble
    ctx.globalAlpha = dim;
    const floorItems = items.filter((i) => typeLayer(i.type) === 'floor').sort((a, b) => a.elev + a.h - (b.elev + b.h));
    for (const it of floorItems) this.drawItem(ctx, it, lw);
    for (const it of items.filter((i) => typeLayer(i.type) === 'wall')) this.drawItem(ctx, it, lw);
    for (const it of items.filter((i) => typeLayer(i.type) === 'ceiling')) this.drawItem(ctx, it, lw);
    ctx.globalAlpha = 1;

    // instalacje: gniazdka, przewody, rury
    if (mode === 'furnish' || mode === 'install') {
      drawInstallations(ctx, L, {
        scale: s,
        show: { elec: this.opts.elec || mode === 'install', cables: this.opts.cables, pipes: this.opts.pipes },
        sel: store.other?.kind === 'elec' ? store.other.id : null,
        hot: this.hot?.elec,
        labels: mode === 'install',
        label: (...a) => this.label(...a),
      });
    }
    if (this.hot?.items?.size) {
      ctx.strokeStyle = '#f08c00';
      ctx.lineWidth = 3 * lw;
      for (const it of items) {
        if (!this.hot.items.has(it.id)) continue;
        ctx.beginPath();
        rectCorners(it.x, it.y, it.w, it.d, it.rot || 0).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.stroke();
      }
    }

    // etykiety pomieszczeń
    if (this.opts.labels) {
      for (const r of L.rooms) {
        const [lx, ly] = polyLabelPoint(r.poly);
        this.label(ctx, r.name, lx, ly - 7 / s, 12, '#3b3b3b', true);
        if (store.mode !== 'install') this.label(ctx, fmtArea(polyArea(r.poly)), lx, ly + 8 / s, 11, '#666', false);
      }
      for (const b of L.balconies || []) this.balconyLabel(ctx, b, items);
    }

    // kolizje
    if (mode === 'furnish') {
      for (const [id, kind] of this.collisions) {
        const it = items.find((i) => i.id === id);
        if (!it) continue;
        const pts = it.type === 'corner' ? cornerOutline(it).map(([lx, ly]) => toWorld(lx, ly, it.x, it.y, it.rot || 0)) : rectCorners(it.x, it.y, it.w, it.d, it.rot || 0);
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.strokeStyle = kind === 'door' ? '#f08c00' : '#e03131';
        ctx.lineWidth = 2 * lw;
        ctx.setLineDash([5 * lw, 3 * lw]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // wymiary
    if (this.opts.dims) this.drawDims(ctx, lw);

    // zaznaczenie
    this.drawSelection(ctx, lw);

    // linie przyciągania
    ctx.strokeStyle = '#12b886';
    ctx.lineWidth = lw;
    ctx.setLineDash([4 * lw, 3 * lw]);
    for (const sl of this.snapLines) {
      ctx.beginPath();
      if (sl.x !== undefined) {
        ctx.moveTo(sl.x, sl.y0 - 30);
        ctx.lineTo(sl.x, sl.y1 + 30);
      } else {
        ctx.moveTo(sl.x0 - 30, sl.y);
        ctx.lineTo(sl.x1 + 30, sl.y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // pomiar
    if (this.measureLine) {
      const m = this.measureLine;
      this.dimLine(ctx, m.x0, m.y0, m.x1, m.y1, lw, '#e8590c', `${Math.round(Math.hypot(m.x1 - m.x0, m.y1 - m.y0))} cm`, 0, true);
    }

    // skala i kompas (w pikselach ekranu)
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawScaleBar(ctx);
    if (this.onAfterDraw) this.onAfterDraw();
  }

  drawGrid(ctx, lw) {
    const [x0, y0] = this.toWorld(0, 0);
    const [x1, y1] = this.toWorld(this.cw, this.ch);
    const minor = this.scale * 10 > 7 ? 10 : this.scale * 50 > 7 ? 50 : 0;
    if (minor) {
      ctx.strokeStyle = 'rgba(0,0,0,0.035)';
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let x = Math.floor(x0 / minor) * minor; x < x1; x += minor) {
        ctx.moveTo(x, y0);
        ctx.lineTo(x, y1);
      }
      for (let y = Math.floor(y0 / minor) * minor; y < y1; y += minor) {
        ctx.moveTo(x0, y);
        ctx.lineTo(x1, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.07)';
    ctx.beginPath();
    for (let x = Math.floor(x0 / 100) * 100; x < x1; x += 100) {
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
    }
    for (let y = Math.floor(y0 / 100) * 100; y < y1; y += 100) {
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
    }
    ctx.stroke();
  }

  drawFinishes(ctx, lw) {
    const p = store.project;
    const band = Math.max(5, (store.mode === 'finish' ? 8 : 4) * lw);
    for (const f of this.faces) {
      if (f.room === OUTSIDE) continue;
      const fin = faceFinish(p, f);
      const isDefault = fin === defaultFinish(p.layout, f.room);
      const sel = store.other?.kind === 'face' && store.other.id === f.key;
      if (isDefault && !sel && store.mode !== 'finish') continue;
      const F = FINISHES[fin];
      let x, y, w, h;
      if (f.along === 'x') {
        x = f.u0;
        w = f.u1 - f.u0;
        h = band;
        y = f.ny > 0 ? f.coord : f.coord - band;
      } else {
        y = f.u0;
        h = f.u1 - f.u0;
        w = band;
        x = f.nx > 0 ? f.coord : f.coord - band;
      }
      ctx.fillStyle = F ? F.c : '#ccc';
      if (isDefault && store.mode === 'finish') ctx.globalAlpha = 0.35;
      ctx.fillRect(x, y, w, h);
      if (F?.slats) {
        ctx.fillStyle = (MATS[F.slats.mat] || {}).c || '#999';
        const step = 4.5;
        if (f.along === 'x') for (let k = x; k < x + w; k += step) ctx.fillRect(k, y, 3, h);
        else for (let k = y; k < y + h; k += step) ctx.fillRect(x, k, w, 3);
      }
      ctx.globalAlpha = 1;
      if (store.mode === 'finish' && !sel) {
        ctx.strokeStyle = 'rgba(47,124,246,0.35)';
        ctx.lineWidth = lw;
        ctx.strokeRect(x, y, w, h);
      }
      if (sel) {
        ctx.strokeStyle = ACCENT;
        ctx.lineWidth = 3 * lw;
        ctx.strokeRect(x, y, w, h);
      }
    }
  }

  drawWalls(ctx, lw) {
    const p = store.project;
    const L = p.layout;
    const selWall = store.other?.kind === 'wall' ? store.other.id : null;
    for (const w of L.walls) {
      ctx.fillStyle = w.kind === 'part' ? '#4a4a4a' : w.kind === 'shaft' ? '#6b6b6b' : '#2b2b2b';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      if (w.kind === 'shaft') {
        ctx.strokeStyle = '#9a9a9a';
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(w.x + 4, w.y + 4);
        ctx.lineTo(w.x + w.w - 4, w.y + w.h - 4);
        ctx.moveTo(w.x + w.w - 4, w.y + 4);
        ctx.lineTo(w.x + 4, w.y + w.h - 4);
        ctx.stroke();
      }
      if (w.id === selWall) {
        ctx.strokeStyle = ACCENT;
        ctx.lineWidth = 3 * lw;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      }
    }
    // otwory
    for (const o of L.openings) {
      const w = L.walls.find((x) => x.id === o.wall);
      if (!w) continue;
      const horiz = wallIsHoriz(w);
      const a = wallStart(w) + o.off;
      const r = horiz ? { x: a, y: w.y, w: o.len, h: w.h } : { x: w.x, y: a, w: w.w, h: o.len };
      ctx.fillStyle = '#f7f7f5';
      ctx.fillRect(r.x, r.y - (horiz ? 0.5 : 0), r.w, r.h + (horiz ? 1 : 0));
      const sel = store.other?.kind === 'opening' && store.other.id === o.id;
      ctx.strokeStyle = sel ? ACCENT : '#333';
      ctx.lineWidth = (sel ? 2.5 : 1.2) * lw;
      if (o.type === 'window') {
        ctx.fillStyle = '#d8ecf4';
        if (horiz) {
          ctx.fillRect(r.x, r.y + r.h * 0.38, r.w, r.h * 0.24);
          ctx.strokeRect(r.x, r.y, r.w, r.h);
          ctx.beginPath();
          ctx.moveTo(r.x, r.y + r.h / 2);
          ctx.lineTo(r.x + r.w, r.y + r.h / 2);
          ctx.stroke();
        } else {
          ctx.fillRect(r.x + r.w * 0.38, r.y, r.w * 0.24, r.h);
          ctx.strokeRect(r.x, r.y, r.w, r.h);
          ctx.beginPath();
          ctx.moveTo(r.x + r.w / 2, r.y);
          ctx.lineTo(r.x + r.w / 2, r.y + r.h);
          ctx.stroke();
        }
      } else {
        const sw = this.doorSwing(o);
        ctx.beginPath();
        ctx.moveTo(sw.hx, sw.hy);
        ctx.lineTo(sw.ox, sw.oy);
        ctx.lineWidth = (sel ? 3 : 2) * lw;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sw.hx, sw.hy, sw.r, sw.a0, sw.a0 + sw.da, sw.da < 0);
        ctx.lineWidth = lw;
        ctx.setLineDash([4 * lw, 3 * lw]);
        ctx.stroke();
        ctx.setLineDash([]);
        if (o.type === 'balcony') {
          ctx.fillStyle = '#d8ecf4';
          if (horiz) ctx.fillRect(r.x, r.y + r.h * 0.4, r.w, r.h * 0.2);
          else ctx.fillRect(r.x + r.w * 0.4, r.y, r.w * 0.2, r.h);
        }
        if (o.type === 'entry') {
          ctx.fillStyle = '#333';
          if (horiz) ctx.fillRect(r.x, r.y + r.h * 0.45, r.w, r.h * 0.1);
          else ctx.fillRect(r.x + r.w * 0.45, r.y, r.w * 0.1, r.h);
        }
      }
    }
  }

  drawItem(ctx, it, lw) {
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(rad(it.rot || 0));
    drawSymbol(ctx, it, lw);
    if (it.fixed) {
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = lw;
      ctx.setLineDash([2 * lw, 2 * lw]);
      if (isRound(it)) {
        ctx.beginPath();
        ctx.ellipse(0, 0, it.w / 2 + 2, it.d / 2 + 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else ctx.strokeRect(-it.w / 2 - 2, -it.d / 2 - 2, it.w + 4, it.d + 4);
      ctx.setLineDash([]);
    }
    ctx.restore();
    if (this.opts.showNames && typeLayer(it.type) !== 'rug') {
      this.label(ctx, it.name, it.x, it.y, 10, '#222', false, true);
    }
  }

  label(ctx, text, x, y, px, color = '#333', bold = false, halo = true) {
    const s = this.scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 / s, 1 / s);
    ctx.font = `${bold ? 600 : 400} ${px}px system-ui, -apple-system, Segoe UI, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (halo) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.strokeText(text, 0, 0);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  dimLine(ctx, x0, y0, x1, y1, lw, color, text, offsetPx = 0, ticks = true) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 0.5) return;
    const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
    const o = offsetPx * lw;
    const ax = x0 + nx * o, ay = y0 + ny * o, bx = x1 + nx * o, by = y1 + ny * o;
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    if (ticks) {
      const t = 3.5 * lw;
      const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
      for (const [px, py] of [[ax, ay], [bx, by]]) {
        ctx.moveTo(px - (ux + nx) * t, py - (uy + ny) * t);
        ctx.lineTo(px + (ux + nx) * t, py + (uy + ny) * t);
      }
    }
    if (offsetPx) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(ax, ay);
      ctx.moveTo(x1, y1);
      ctx.lineTo(bx, by);
    }
    ctx.stroke();
    if (text) this.label(ctx, text, (ax + bx) / 2, (ay + by) / 2, 11, color, true, true);
  }

  drawDims(ctx, lw) {
    const L = store.project.layout;
    // wymiary wewnętrzne pomieszczeń (obrys prostokątny)
    const inner = L.rooms.flatMap((r) => r.poly);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of inner) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    const col = '#5c6670';
    const b = layoutBounds(L);
    ctx.save();
    // góra – szerokość wnętrza
    this.dimLine(ctx, x0, b.y0 - 18 / this.scale, x1, b.y0 - 18 / this.scale, lw, col, `${fmtM(x1 - x0)} m`);
    // lewa – głębokość wnętrza
    this.dimLine(ctx, b.x0 - 18 / this.scale, y1, b.x0 - 18 / this.scale, y0, lw, col, `${fmtM(y1 - y0)} m`);
    // w trybie układu: długości ścian
    if (store.mode === 'layout') {
      for (const w of L.walls) {
        const horiz = wallIsHoriz(w);
        if (horiz) this.dimLine(ctx, w.x, w.y + w.h / 2, w.x + w.w, w.y + w.h / 2, lw, '#1c7ed6', `${Math.round(w.w)}`, 0, false);
        else this.dimLine(ctx, w.x + w.w / 2, w.y + w.h, w.x + w.w / 2, w.y, lw, '#1c7ed6', `${Math.round(w.h)}`, 0, false);
      }
    } else {
      // wymiary pomieszczeń (prostokąt obejmujący)
      for (const r of L.rooms) {
        let rx0 = Infinity, rx1 = -Infinity, ry0 = Infinity, ry1 = -Infinity;
        for (const [x, y] of r.poly) {
          rx0 = Math.min(rx0, x);
          rx1 = Math.max(rx1, x);
          ry0 = Math.min(ry0, y);
          ry1 = Math.max(ry1, y);
        }
        const [lx, ly] = polyLabelPoint(r.poly);
        // w małym pokoju przy oddalonym widoku trzecia linijka tylko zasłaniałaby meble
        if (Math.min(rx1 - rx0, ry1 - ry0) * this.scale < 110) continue;
        if (this.opts.labels && store.mode !== 'install') this.label(ctx, `${fmtM(rx1 - rx0)} × ${fmtM(ry1 - ry0)} m`, lx, ly + 22 / this.scale, 10, '#8a8f94');
      }
    }
    ctx.restore();
  }

  // podpis balkonu tam, gdzie nie zasłaniają go meble: pośrodku, przy balustradzie albo przy ścianie
  balconyLabel(ctx, b, items) {
    const text = `Balkon ${fmtM(b.w)} × ${fmtM(b.h)} m`, s = this.scale;
    ctx.font = `${11 / s}px Inter, system-ui, sans-serif`;
    const hw = ctx.measureText(text).width / 2 + 2 / s, hh = 8 / s;
    const boxes = items.map(itemAABB);
    const covered = ([x, y]) => boxes.reduce((a, q) => a + Math.max(0, Math.min(x + hw, q.x1) - Math.max(x - hw, q.x0)) * Math.max(0, Math.min(y + hh, q.y1) - Math.max(y - hh, q.y0)), 0);
    const [x, y] = [0.5, 0.86, 0.14].flatMap((v) => [0.5, 0.72, 0.28].map((u) => [clamp(b.x + b.w * u, b.x + Math.min(hw, b.w / 2), b.x + b.w - Math.min(hw, b.w / 2)), b.y + b.h * v]))
      .reduce((a, q) => (covered(q) < covered(a) - 1 ? q : a));
    this.label(ctx, text, x, y, 11, '#777');
  }

  drawSelection(ctx, lw) {
    const sel = store.selectedItems();
    if (!sel.length) return;
    for (const it of sel) {
      const pts = rectCorners(it.x, it.y, it.w, it.d, it.rot || 0);
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 2 * lw;
      ctx.stroke();
    }
    if (sel.length === 1) {
      const it = sel[0];
      const movable = store.canMove(it);
      // wymiary
      const [ax, ay] = toWorld(-it.w / 2, it.d / 2, it.x, it.y, it.rot || 0);
      const [bx, by] = toWorld(it.w / 2, it.d / 2, it.x, it.y, it.rot || 0);
      this.dimLine(ctx, ax, ay, bx, by, lw, ACCENT, `${Math.round(it.w)}`, 14, true);
      const [cx, cy] = toWorld(it.w / 2, -it.d / 2, it.x, it.y, it.rot || 0);
      this.dimLine(ctx, cx, cy, bx, by, lw, ACCENT, `${Math.round(it.d)}`, -14, true);
      if (this.opts.guides && !this.drag?.rotate) this.drawGuides(ctx, it, lw);
      if (movable) {
        for (const h of this.handles(it)) {
          ctx.beginPath();
          if (h.kind === 'rot') {
            const [sx, sy] = toWorld(0, -it.d / 2, it.x, it.y, it.rot || 0);
            ctx.moveTo(sx, sy);
            ctx.lineTo(h.x, h.y);
            ctx.strokeStyle = ACCENT;
            ctx.lineWidth = lw;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(h.x, h.y, 7 * lw, 0, Math.PI * 2);
            ctx.fillStyle = ACCENT;
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1.5 * lw;
            ctx.stroke();
          } else {
            const hs = 5 * lw;
            ctx.rect(h.x - hs, h.y - hs, hs * 2, hs * 2);
            ctx.fillStyle = '#fff';
            ctx.fill();
            ctx.strokeStyle = ACCENT;
            ctx.lineWidth = 1.5 * lw;
            ctx.stroke();
          }
        }
      }
    }
  }

  handles(it) {
    const r = it.rot || 0;
    const hw = it.w / 2, hd = it.d / 2;
    const list = [];
    const pts = [
      ['nw', -hw, -hd], ['ne', hw, -hd], ['se', hw, hd], ['sw', -hw, hd],
      ['n', 0, -hd], ['s', 0, hd], ['e', hw, 0], ['w', -hw, 0],
    ];
    const minPx = Math.min(it.w, it.d) * this.scale;
    for (const [k, lx, ly] of pts) {
      if (minPx < 26 && k.length === 1) continue;
      const [x, y] = toWorld(lx, ly, it.x, it.y, r);
      list.push({ kind: 'size', k, lx, ly, x, y });
    }
    const [rx, ry] = toWorld(0, -hd - 26 / this.scale, it.x, it.y, r);
    list.push({ kind: 'rot', x: rx, y: ry });
    return list;
  }

  // odległości od krawędzi zaznaczonego elementu do najbliższych przeszkód
  drawGuides(ctx, it, lw) {
    const rr = (((it.rot || 0) % 360) + 360) % 360;
    if (rr % 90 !== 0) return;
    const bb = itemAABB(it);
    const p = store.project;
    const obstacles = p.layout.walls.map((w) => ({ x0: w.x, y0: w.y, x1: w.x + w.w, y1: w.y + w.h }));
    for (const o of p.items) {
      if (o.id === it.id || NO_COLLIDE.has(o.type)) continue;
      if (!(o.elev < it.elev + it.h && it.elev < o.elev + o.h)) continue;
      for (const poly of footprintPolys(o)) {
        const b = polyBoundsOf(poly);
        obstacles.push({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 });
      }
    }
    const dirs = [
      { dx: 1, from: bb.x1, a: bb.y0, b: bb.y1, axis: 'x' },
      { dx: -1, from: bb.x0, a: bb.y0, b: bb.y1, axis: 'x' },
      { dy: 1, from: bb.y1, a: bb.x0, b: bb.x1, axis: 'y' },
      { dy: -1, from: bb.y0, a: bb.x0, b: bb.x1, axis: 'y' },
    ];
    for (const d of dirs) {
      let best = Infinity;
      for (const o of obstacles) {
        if (d.axis === 'x') {
          if (o.y1 <= d.a + 0.5 || o.y0 >= d.b - 0.5) continue;
          const dist = d.dx > 0 ? o.x0 - d.from : d.from - o.x1;
          if (dist >= -0.5 && dist < best) best = dist;
        } else {
          if (o.x1 <= d.a + 0.5 || o.x0 >= d.b - 0.5) continue;
          const dist = d.dy > 0 ? o.y0 - d.from : d.from - o.y1;
          if (dist >= -0.5 && dist < best) best = dist;
        }
      }
      if (best === Infinity || best < 1 || best > 450) continue;
      const mid = (d.a + d.b) / 2;
      if (d.axis === 'x') this.dimLine(ctx, d.from, mid, d.from + d.dx * best, mid, lw, '#e8590c', `${Math.round(best)}`);
      else this.dimLine(ctx, mid, d.from, mid, d.from + d.dy * best, lw, '#e8590c', `${Math.round(best)}`);
    }
  }

  drawScaleBar(ctx) {
    const target = 100 * this.scale;
    let len = 100;
    if (target < 40) len = 200;
    if (target > 220) len = 50;
    const px = len * this.scale;
    const x = 14, y = this.ch - 18;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(x - 6, y - 18, px + 60, 28);
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x, y);
    ctx.lineTo(x + px, y);
    ctx.lineTo(x + px, y - 4);
    ctx.stroke();
    ctx.fillStyle = '#333';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${len} cm`, x + px + 6, y + 2);
    // kompas: na tym rzucie północ jest po lewej, a okna patrzą w górę – na wschód
    const cx = this.cw - 30, cy = this.ch - 30;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#333';
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy);
    ctx.lineTo(cx + 6, cy - 6);
    ctx.lineTo(cx + 2, cy);
    ctx.lineTo(cx + 6, cy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx - 7, cy - 11);
    ctx.textAlign = 'start';
  }

  // ---------------------------------------------------------------- trafienia
  hitItem(wx, wy) {
    const p = store.project;
    const tol = 4 / this.scale;
    const order = [
      ...p.items.filter((i) => typeLayer(i.type) === 'ceiling'),
      ...p.items.filter((i) => typeLayer(i.type) === 'wall').reverse(),
      ...p.items.filter((i) => typeLayer(i.type) === 'floor').sort((a, b) => b.elev + b.h - (a.elev + a.h)),
      ...p.items.filter((i) => typeLayer(i.type) === 'rug').reverse(),
    ];
    for (const it of order) {
      const [lx, ly] = toLocal(wx, wy, it.x, it.y, it.rot || 0);
      if (isRound(it)) {
        const rx = it.w / 2 + tol, ry = it.d / 2 + tol;
        if ((lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1) return it;
      } else if (it.type === 'corner') {
        if (footprintRects(it).some((r) => lx >= r.x0 - tol && lx <= r.x1 + tol && ly >= r.y0 - tol && ly <= r.y1 + tol)) return it;
      } else if (Math.abs(lx) <= it.w / 2 + tol && Math.abs(ly) <= it.d / 2 + tol) return it;
    }
    return null;
  }
  hitHandle(wx, wy) {
    const sel = store.selectedItems();
    if (sel.length !== 1 || !store.canMove(sel[0])) return null;
    const tol = (store.touch ? 16 : 9) / this.scale;
    for (const h of this.handles(sel[0])) if (Math.hypot(wx - h.x, wy - h.y) <= tol) return { ...h, it: sel[0] };
    return null;
  }
  hitFace(wx, wy) {
    let best = null, bestD = 14 / this.scale;
    for (const f of this.faces || []) {
      if (f.room === OUTSIDE) continue;
      let d, signed;
      if (f.along === 'x') {
        if (wx < f.u0 - 1 || wx > f.u1 + 1) continue;
        signed = (wy - f.coord) * f.ny;
        d = Math.abs(wy - f.coord);
      } else {
        if (wy < f.u0 - 1 || wy > f.u1 + 1) continue;
        signed = (wx - f.coord) * f.nx;
        d = Math.abs(wx - f.coord);
      }
      if (signed < -8) continue;
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return best;
  }
  // najbliższy punkt na licu ściany: { x, y, nx, ny, room } – do wstawiania własnych gniazdek
  wallPoint(wx, wy) {
    let best = null, bd = 60;
    for (const f of this.faces || []) {
      if (f.room === OUTSIDE) continue;
      const along = f.along === 'x' ? wx : wy, c = f.along === 'x' ? wy : wx;
      const u = clamp(along, f.u0 + 4, f.u1 - 4);
      const d = Math.hypot(along - u, c - f.coord);
      if (d < bd) {
        bd = d;
        best = f.along === 'x' ? { x: Math.round(u), y: f.coord, nx: 0, ny: f.ny, room: f.room } : { x: f.coord, y: Math.round(u), nx: f.nx, ny: 0, room: f.room };
      }
    }
    return best;
  }
  hitRoom(wx, wy) {
    return store.project.layout.rooms.find((r) => pointInPoly(wx, wy, r.poly)) || null;
  }
  hitWall(wx, wy) {
    const tol = 3 / this.scale;
    return store.project.layout.walls.find((w) => wx >= w.x - tol && wx <= w.x + w.w + tol && wy >= w.y - tol && wy <= w.y + w.h + tol) || null;
  }
  hitOpening(wx, wy) {
    const L = store.project.layout;
    const tol = 6 / this.scale;
    for (const o of L.openings) {
      const w = L.walls.find((x) => x.id === o.wall);
      if (!w) continue;
      const horiz = wallIsHoriz(w);
      const a = wallStart(w) + o.off;
      const r = horiz ? { x: a, y: w.y, w: o.len, h: w.h } : { x: w.x, y: a, w: w.w, h: o.len };
      if (wx >= r.x - tol && wx <= r.x + r.w + tol && wy >= r.y - tol && wy <= r.y + r.h + tol) return o;
    }
    return null;
  }

  // ---------------------------------------------------------------- przyciąganie
  snapMove(items, dx, dy) {
    this.snapLines = [];
    if (!this.opts.snap && !this.opts.grid) return [dx, dy];
    const boxes = items.map((it) => itemAABB({ ...it, x: it._ox + dx, y: it._oy + dy }));
    const bb = {
      x0: Math.min(...boxes.map((b) => b.x0)), y0: Math.min(...boxes.map((b) => b.y0)),
      x1: Math.max(...boxes.map((b) => b.x1)), y1: Math.max(...boxes.map((b) => b.y1)),
    };
    let sdx = 0, sdy = 0;
    if (this.opts.snap) {
      const T = 9 / this.scale;
      const ids = new Set(items.map((i) => i.id));
      const xs = [], ys = [];
      for (const f of this.faces || []) {
        if (f.along === 'y') xs.push({ v: f.coord, a: f.u0, b: f.u1 });
        else ys.push({ v: f.coord, a: f.u0, b: f.u1 });
      }
      for (const o of store.project.items) {
        if (ids.has(o.id) || typeLayer(o.type) === 'ceiling') continue;
        for (const poly of footprintPolys(o)) {
          const b = polyBoundsOf(poly);
          xs.push({ v: b.x0, a: b.y0, b: b.y1 }, { v: b.x1, a: b.y0, b: b.y1 });
          ys.push({ v: b.y0, a: b.x0, b: b.x1 }, { v: b.y1, a: b.x0, b: b.x1 });
        }
      }
      let bestX = null, bestY = null;
      for (const c of xs) {
        if (c.b < bb.y0 - 60 || c.a > bb.y1 + 60) continue;
        for (const e of [bb.x0, bb.x1]) {
          const d = c.v - e;
          if (Math.abs(d) < T && (!bestX || Math.abs(d) < Math.abs(bestX.d))) bestX = { d, c };
        }
      }
      for (const c of ys) {
        if (c.b < bb.x0 - 60 || c.a > bb.x1 + 60) continue;
        for (const e of [bb.y0, bb.y1]) {
          const d = c.v - e;
          if (Math.abs(d) < T && (!bestY || Math.abs(d) < Math.abs(bestY.d))) bestY = { d, c };
        }
      }
      if (bestX) {
        sdx = bestX.d;
        this.snapLines.push({ x: bestX.c.v, y0: Math.min(bestX.c.a, bb.y0), y1: Math.max(bestX.c.b, bb.y1) });
      }
      if (bestY) {
        sdy = bestY.d;
        this.snapLines.push({ y: bestY.c.v, x0: Math.min(bestY.c.a, bb.x0), x1: Math.max(bestY.c.b, bb.x1) });
      }
    }
    if (this.opts.grid) {
      if (!sdx) sdx = round(bb.x0, 5) - bb.x0;
      if (!sdy) sdy = round(bb.y0, 5) - bb.y0;
    }
    return [dx + sdx, dy + sdy];
  }

  // ---------------------------------------------------------------- zdarzenia
  bind() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => this.onDown(e));
    c.addEventListener('pointermove', (e) => this.onMove(e));
    c.addEventListener('pointerup', (e) => this.onUp(e));
    c.addEventListener('pointercancel', (e) => this.onUp(e));
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = c.getBoundingClientRect();
      const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      this.zoomAt(f, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    c.addEventListener('dblclick', (e) => {
      const [wx, wy] = this.evWorld(e);
      const it = this.hitItem(wx, wy);
      if (this.onDblClick) this.onDblClick(it, wx, wy);
    });
    c.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    });
    c.addEventListener('drop', (e) => {
      e.preventDefault();
      const k = e.dataTransfer.getData('text/plain');
      const [wx, wy] = this.evWorld(e);
      if (k && this.onDropTemplate) this.onDropTemplate(k, wx, wy);
    });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  evWorld(e) {
    const r = this.canvas.getBoundingClientRect();
    return this.toWorld(e.clientX - r.left, e.clientY - r.top);
  }
  evScreen(e) {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  onDown(e) {
    if (!store.project) return;
    store.touch = e.pointerType === 'touch';
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, this.evScreen(e));
    if (this.pointers.size === 2) {
      // pinch
      if (this.drag && this.drag.started) store.end();
      const [a, b] = [...this.pointers.values()];
      this.drag = { pinch: true, d0: Math.hypot(a[0] - b[0], a[1] - b[1]), s0: this.scale, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, ox: this.ox, oy: this.oy };
      return;
    }
    const [sx, sy] = this.evScreen(e);
    const [wx, wy] = this.toWorld(sx, sy);
    const mode = store.mode;
    const middle = e.button === 1 || e.button === 2;

    if (this.opts.measure && !middle) {
      this.measureLine = { x0: wx, y0: wy, x1: wx, y1: wy };
      this.drag = { measure: true };
      this.render();
      return;
    }
    if (middle) {
      this.drag = { pan: true, sx, sy, ox: this.ox, oy: this.oy };
      return;
    }

    if (mode === 'install') {
      const L = store.project.layout;
      if (this.placing) {
        const w = this.wallPoint(wx, wy);
        if (w && this.onPlaceElec) this.onPlaceElec(this.placing, w);
        return;
      }
      const el = hitElec(L, wx, wy, this.scale, e.pointerType && e.pointerType !== 'mouse');
      store.selectOther(el ? 'elec' : null, el?.id);
      this.drag = el && el.custom ? { elec: el.id, sx, sy, started: false } : { pan: true, sx, sy, ox: this.ox, oy: this.oy };
      this.render();
      return;
    }
    if (mode === 'finish') {
      const f = this.hitFace(wx, wy);
      if (f) store.selectOther('face', f.key);
      else {
        const r = this.hitRoom(wx, wy);
        store.selectOther(r ? 'room' : null, r?.id);
      }
      this.drag = { pan: true, sx, sy, ox: this.ox, oy: this.oy, click: true };
      this.render();
      return;
    }
    if (mode === 'layout') {
      const o = this.hitOpening(wx, wy);
      if (o) {
        store.selectOther('opening', o.id);
        this.drag = { opening: o.id, sx, sy, wx, wy, off0: o.off, started: false };
        return;
      }
      const w = this.hitWall(wx, wy);
      if (w) {
        store.selectOther('wall', w.id);
        this.drag = { wall: w.id, sx, sy, wx, wy, layout0: clone(store.project.layout), items0: clone(store.project.items), started: false };
        return;
      }
      const r = this.hitRoom(wx, wy);
      store.selectOther(r ? 'room' : null, r?.id);
      this.drag = { pan: true, sx, sy, ox: this.ox, oy: this.oy };
      return;
    }

    // tryb umeblowania
    const h = this.hitHandle(wx, wy);
    if (h) {
      const it = h.it;
      if (h.kind === 'rot') this.drag = { rotate: true, id: it.id, sx, sy, started: false };
      else this.drag = { resize: true, id: it.id, k: h.k, orig: { x: it.x, y: it.y, w: it.w, d: it.d, rot: it.rot || 0 }, sx, sy, started: false };
      return;
    }
    const it = this.hitItem(wx, wy);
    if (it) {
      const additive = e.shiftKey || e.ctrlKey || e.metaKey;
      if (additive) store.select([it.id], true);
      else if (!store.sel.includes(it.id)) store.select([it.id]);
      const sel = store.selectedItems().filter((i) => store.canMove(i));
      for (const s of sel) {
        s._ox = s.x;
        s._oy = s.y;
      }
      this.drag = { move: true, ids: sel.map((s) => s.id), sx, sy, wx, wy, started: false };
      this.render();
      return;
    }
    if (e.shiftKey) {
      this.drag = { box: true, wx, wy, wx1: wx, wy1: wy };
      return;
    }
    store.select([]);
    store.selectOther(null);
    this.drag = { pan: true, sx, sy, ox: this.ox, oy: this.oy };
  }

  onMove(e) {
    if (!store.project) return;
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, this.evScreen(e));
    const d = this.drag;
    const [sx, sy] = this.evScreen(e);
    const [wx, wy] = this.toWorld(sx, sy);
    if (!d) {
      // kursor
      let cur = 'default';
      if (store.mode === 'furnish') {
        const hh = this.hitHandle(wx, wy);
        if (hh) cur = hh.kind === 'rot' ? 'grab' : 'nwse-resize';
        else if (this.hitItem(wx, wy)) cur = 'move';
      } else if (store.mode === 'layout') {
        if (this.hitOpening(wx, wy) || this.hitWall(wx, wy)) cur = 'pointer';
      } else if (store.mode === 'finish' && (this.hitFace(wx, wy) || this.hitRoom(wx, wy))) cur = 'pointer';
      else if (store.mode === 'install' && hitElec(store.project.layout, wx, wy, this.scale)) cur = 'pointer';
      if (this.opts.measure || (store.mode === 'install' && this.placing)) cur = 'crosshair';
      this.canvas.style.cursor = cur;
      return;
    }
    if (d.pinch) {
      if (this.pointers.size < 2) return;
      const [a, b] = [...this.pointers.values()];
      const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const ns = clamp(d.s0 * (dist / d.d0), 0.15, 12);
      const f = ns / d.s0;
      this.scale = ns;
      this.ox = mx - (d.mx - d.ox) * f;
      this.oy = my - (d.my - d.oy) * f;
      this.render();
      return;
    }
    const moved = Math.hypot(sx - (d.sx ?? sx), sy - (d.sy ?? sy));
    if (d.pan) {
      if (moved > 3) d.click = false;
      this.ox = d.ox + (sx - d.sx);
      this.oy = d.oy + (sy - d.sy);
      this.render();
      return;
    }
    if (d.measure) {
      let x1 = wx, y1 = wy;
      if (e.shiftKey) {
        if (Math.abs(x1 - this.measureLine.x0) > Math.abs(y1 - this.measureLine.y0)) y1 = this.measureLine.y0;
        else x1 = this.measureLine.x0;
      }
      this.measureLine.x1 = x1;
      this.measureLine.y1 = y1;
      this.render();
      return;
    }
    if (d.box) {
      d.wx1 = wx;
      d.wy1 = wy;
      const x0 = Math.min(d.wx, wx), x1 = Math.max(d.wx, wx), y0 = Math.min(d.wy, wy), y1 = Math.max(d.wy, wy);
      const ids = store.project.items.filter((i) => i.x >= x0 && i.x <= x1 && i.y >= y0 && i.y <= y1).map((i) => i.id);
      store.select(ids);
      return;
    }
    const thresh = store.touch ? 6 : 3;
    if (!d.started && moved < thresh) return;
    if (!d.started) {
      d.started = true;
      store.begin();
    }
    if (d.move) {
      let dx = wx - d.wx, dy = wy - d.wy;
      const items = d.ids.map((id) => store.item(id)).filter(Boolean);
      [dx, dy] = this.snapMove(items, dx, dy);
      store.live((p) => {
        for (const it of items) {
          it.x = Math.round((it._ox + dx) * 10) / 10;
          it.y = Math.round((it._oy + dy) * 10) / 10;
        }
      }, { ids: d.ids });
    } else if (d.rotate) {
      const it = store.item(d.id);
      let a = deg(Math.atan2(wy - it.y, wx - it.x)) + 90;
      if (!e.altKey) {
        a = Math.round(a / 15) * 15;
      }
      a = ((Math.round(a) % 360) + 360) % 360;
      d.rotate = true;
      store.live(() => (it.rot = a), { ids: [it.id] });
    } else if (d.resize) {
      const it = store.item(d.id);
      const o = d.orig;
      const [lx, ly] = toLocal(wx, wy, o.x, o.y, o.rot);
      let L = -o.w / 2, R = o.w / 2, T = -o.d / 2, Bt = o.d / 2;
      if (d.k.includes('e')) R = Math.max(L + 2, lx);
      if (d.k.includes('w')) L = Math.min(R - 2, lx);
      if (d.k.includes('s')) Bt = Math.max(T + 2, ly);
      if (d.k.includes('n')) T = Math.min(Bt - 2, ly);
      let nw = Math.round(R - L), nd = Math.round(Bt - T);
      if (e.shiftKey && d.k.length === 2) {
        const ratio = o.w / o.d;
        if (nw / nd > ratio) nw = Math.round(nd * ratio);
        else nd = Math.round(nw / ratio);
        if (d.k.includes('w')) L = R - nw;
        else R = L + nw;
        if (d.k.includes('n')) T = Bt - nd;
        else Bt = T + nd;
      } else {
        if (d.k.includes('w')) L = R - nw;
        else R = L + nw;
        if (d.k.includes('n')) T = Bt - nd;
        else Bt = T + nd;
      }
      const [cx, cy] = toWorld((L + R) / 2, (T + Bt) / 2, o.x, o.y, o.rot);
      store.live(() => {
        it.w = nw;
        it.d = nd;
        it.x = Math.round(cx * 10) / 10;
        it.y = Math.round(cy * 10) / 10;
        if (isRound(it) && it.type !== 'rug' && it.type !== 'table' && it.type !== 'coffeetable') it.d = it.w;
      }, { ids: [it.id] });
    } else if (d.elec) {
      const q = this.wallPoint(wx, wy);
      const el = store.elec(d.elec);
      if (q && el) store.live(() => Object.assign(el, q));
    } else if (d.wall) {
      const L = store.project.layout;
      const w = L.walls.find((x) => x.id === d.wall);
      const horiz = wallIsHoriz(w);
      let delta = Math.round(horiz ? wy - d.wy : wx - d.wx);
      store.live((p) => pushWall(p, d.wall, delta, d.layout0, d.items0));
    } else if (d.opening) {
      const L = store.project.layout;
      const o = L.openings.find((x) => x.id === d.opening);
      const w = L.walls.find((x) => x.id === o.wall);
      const horiz = wallIsHoriz(w);
      const delta = Math.round(horiz ? wx - d.wx : wy - d.wy);
      store.live(() => (o.off = clamp(d.off0 + delta, 0, wallLen(w) - o.len)));
    }
  }

  onUp(e) {
    this.pointers.delete(e.pointerId);
    const d = this.drag;
    if (d && d.pinch) {
      if (this.pointers.size < 2) this.drag = null;
      return;
    }
    if (d && d.started) store.end();
    if (d && d.box) store.emit('selection');
    if (d && d.measure && this.measureLine) {
      const m = this.measureLine;
      if (Math.hypot(m.x1 - m.x0, m.y1 - m.y0) < 2) this.measureLine = null;
    }
    this.drag = null;
    this.snapLines = [];
    this.render();
  }
}
