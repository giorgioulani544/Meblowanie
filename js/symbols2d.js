// Symbole mebli na rzucie 2D. Każda funkcja rysuje w lokalnym układzie elementu:
// środek w (0,0), szerokość w wzdłuż X, głębokość d wzdłuż Y, przód elementu = +Y.
// Jednostki: cm (kontekst jest już przeskalowany).

import { MATS, FLOORS } from './materials.js';
import { shade, luminance } from './util.js';
import { isRound, cornerDims, cornerOutline, skinOutline } from './catalog.js';
import { lookOf } from './looks.js';

function col(id, fallback = '#9a9a9a') {
  const m = MATS[id];
  return m ? m.c : fallback;
}
function edge(c) {
  return luminance(c) < 0.35 ? shade(c, 0.35) : shade(c, -0.35);
}
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fillStroke(ctx, fill, stroke, lw) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();
}
function box(ctx, x, y, w, h, fill, stroke, lw, r = 0) {
  if (r) rr(ctx, x, y, w, h, r);
  else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
  }
  fillStroke(ctx, fill, stroke, lw);
}
function line(ctx, x1, y1, x2, y2, stroke, lw, dash) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  if (dash) ctx.setLineDash(dash);
  ctx.stroke();
  if (dash) ctx.setLineDash([]);
}
function ellipse(ctx, cx, cy, rx, ry, fill, stroke, lw) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  fillStroke(ctx, fill, stroke, lw);
}

const D = {};

D.box = (ctx, it, s) => {
  const c = col(it.mat);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s);
};
D.partition = D.box;
D.cylinder = (ctx, it, s) => {
  const c = col(it.mat);
  ellipse(ctx, 0, 0, it.w / 2, it.d / 2, c, edge(c), s);
};

D.sofa = (ctx, it, s) => {
  const { w, d } = it;
  const c = col(it.mat), e = edge(c);
  const arms = it.params?.arms !== false;
  const aw = arms ? Math.min(18, w * 0.12) : 0;
  const bd = Math.min(22, d * 0.25);
  box(ctx, -w / 2, -d / 2, w, d, shade(c, -0.08), e, s, 6);
  box(ctx, -w / 2 + aw, -d / 2, w - 2 * aw, bd, shade(c, -0.15), e, s * 0.8, 4);
  const n = it.params?.seats || Math.max(1, Math.round((w - 2 * aw) / 65));
  const sw = (w - 2 * aw) / n;
  for (let i = 0; i < n; i++) box(ctx, -w / 2 + aw + i * sw + 1, -d / 2 + bd + 1, sw - 2, d - bd - 4, c, e, s * 0.8, 5);
  if (arms) {
    box(ctx, -w / 2, -d / 2, aw, d, shade(c, -0.12), e, s * 0.8, 5);
    box(ctx, w / 2 - aw, -d / 2, aw, d, shade(c, -0.12), e, s * 0.8, 5);
  }
};
D.armchair = (ctx, it, s) => D.sofa(ctx, { ...it, params: { seats: 1, arms: true } }, s);

D.corner = (ctx, it, s) => {
  const c = col(it.mat), e = edge(c);
  const k = cornerDims(it);
  const { w, d, md, cw, cw2, rd, U } = k;
  const hw = w / 2, hd = d / 2;
  const bd = 22, aw = 16;
  ctx.save();
  if (k.mirror) ctx.scale(-1, 1);
  // obrys
  const out = cornerOutline({ ...it, params: { ...(it.params || {}), side: 'L' } });
  ctx.beginPath();
  out.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  fillStroke(ctx, shade(c, -0.08), e, s);
  // oparcia
  box(ctx, -hw, -hd, U ? w : w - aw, bd, shade(c, -0.15), e, s * 0.8, 4);
  box(ctx, -hw, -hd, bd, d - aw, shade(c, -0.15), e, s * 0.8, 4);
  if (U) box(ctx, hw - bd, -hd, bd, rd - aw, shade(c, -0.15), e, s * 0.8, 4);
  // siedziska – część główna
  const x0 = -hw + bd, x1 = U ? hw - bd : hw - aw;
  const n = Math.max(2, Math.round((x1 - x0) / 70));
  const segW = (x1 - x0) / n;
  for (let i = 0; i < n; i++) box(ctx, x0 + i * segW + 1, -hd + bd + 1, segW - 2, md - bd - 3, c, e, s * 0.8, 5);
  // boki
  box(ctx, -hw + bd + 1, -hd + md + 1, cw - bd - 2, d - md - aw - 2, c, e, s * 0.8, 5);
  if (U) box(ctx, hw - cw2 + 1, -hd + md + 1, cw2 - bd - 2, rd - md - aw - 2, c, e, s * 0.8, 5);
  // podłokietniki
  if (!U) box(ctx, hw - aw, -hd, aw, md, shade(c, -0.12), e, s * 0.8, 4);
  box(ctx, -hw, hd - aw, cw, aw, shade(c, -0.12), e, s * 0.8, 4);
  if (U) box(ctx, hw - cw2, -hd + rd - aw, cw2, aw, shade(c, -0.12), e, s * 0.8, 4);
  ctx.restore();
};

D.pouf = (ctx, it, s) => {
  const c = col(it.mat);
  ellipse(ctx, 0, 0, it.w / 2, it.d / 2, c, edge(c), s);
  ellipse(ctx, 0, 0, it.w / 2 - 5, it.d / 2 - 5, shade(c, 0.06), edge(c), s * 0.5);
};

D.coffeetable = (ctx, it, s) => {
  const c = col(it.mat), e = edge(c);
  if (isRound(it)) {
    ellipse(ctx, 0, 0, it.w / 2, it.d / 2, c, e, s);
    ellipse(ctx, 0, 0, it.w / 2 - 3, it.d / 2 - 3, 'transparent', shade(c, -0.15), s * 0.5);
  } else {
    box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, e, s, 3);
    for (let y = -it.d / 2 + 8; y < it.d / 2 - 4; y += 9) line(ctx, -it.w / 2 + 3, y, it.w / 2 - 3, y + 1, shade(c, -0.12), s * 0.4);
  }
};
D.table = D.coffeetable;

D.tvstand = (ctx, it, s) => {
  const c = col(it.mat2), e = edge(c);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, col(it.mat), e, s);
  box(ctx, -it.w / 2, it.d / 2 - 3, it.w, 3, c, e, s * 0.6);
  const n = it.params?.fronts || Math.max(1, Math.round(it.w / 50));
  for (let i = 1; i < n; i++) line(ctx, -it.w / 2 + (it.w * i) / n, it.d / 2 - 6, -it.w / 2 + (it.w * i) / n, it.d / 2, e, s * 0.6);
};

D.tv = (ctx, it, s) => {
  const stand = it.params?.stand;
  const th = Math.min(it.d, 6);
  if (stand) {
    box(ctx, -it.w * 0.35, -it.d / 2 + 4, 6, it.d - 8, '#333', '#111', s * 0.6);
    box(ctx, it.w * 0.35 - 6, -it.d / 2 + 4, 6, it.d - 8, '#333', '#111', s * 0.6);
  }
  box(ctx, -it.w / 2, -th / 2, it.w, th, '#111', '#000', s);
  // stożek widzenia
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.beginPath();
  ctx.moveTo(-it.w / 2, th / 2);
  ctx.lineTo(it.w / 2, th / 2);
  ctx.lineTo(it.w * 0.9, th / 2 + it.w * 1.4);
  ctx.lineTo(-it.w * 0.9, th / 2 + it.w * 1.4);
  ctx.closePath();
  ctx.fillStyle = '#2f7cf6';
  ctx.fill();
  ctx.restore();
};

D.shelf = (ctx, it, s) => {
  const c = col(it.mat);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s);
  const f = col(it.mat2);
  box(ctx, -it.w / 2, -it.d / 2, 3, it.d, f, edge(f), s * 0.5);
  box(ctx, it.w / 2 - 3, -it.d / 2, 3, it.d, f, edge(f), s * 0.5);
  line(ctx, -it.w / 2, -it.d / 2, it.w / 2, it.d / 2, edge(c), s * 0.4);
};

D.dresser = (ctx, it, s) => {
  const c = col(it.mat), f = col(it.mat2);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s);
  box(ctx, -it.w / 2, it.d / 2 - 3, it.w, 3, f, edge(f), s * 0.6);
  const n = it.params?.cols || 2;
  for (let i = 1; i < n; i++) line(ctx, -it.w / 2 + (it.w * i) / n, it.d / 2 - 6, -it.w / 2 + (it.w * i) / n, it.d / 2, edge(c), s * 0.6);
};
D.shoecab = D.dresser;
D.nightstand = (ctx, it, s) => D.dresser(ctx, { ...it, params: { cols: 1 } }, s);

D.wallshelf = (ctx, it, s) => {
  const c = col(it.mat);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s);
  line(ctx, -it.w / 2, 0, it.w / 2, 0, edge(c), s * 0.5, [4, 3]);
};

D.floorlamp = (ctx, it, s) => {
  const c = col(it.mat);
  ellipse(ctx, 0, 0, it.w / 2, it.d / 2, c, edge(c), s);
  ellipse(ctx, 0, 0, 3, 3, col(it.mat2), '#000', s * 0.5);
  line(ctx, -it.w / 2, 0, it.w / 2, 0, edge(c), s * 0.4);
  line(ctx, 0, -it.d / 2, 0, it.d / 2, edge(c), s * 0.4);
};
D.pendant = (ctx, it, s) => {
  ctx.save();
  ctx.setLineDash([5, 4]);
  ellipse(ctx, 0, 0, it.w / 2, it.d / 2, 'rgba(255,214,120,0.18)', '#7a6a40', s);
  ctx.restore();
  line(ctx, -it.w / 2, -it.d / 2, it.w / 2, it.d / 2, '#7a6a40', s * 0.5);
  line(ctx, it.w / 2, -it.d / 2, -it.w / 2, it.d / 2, '#7a6a40', s * 0.5);
};
D.plant = (ctx, it, s) => {
  const r = Math.min(it.w, it.d) / 2;
  ellipse(ctx, 0, 0, r * 0.55, r * 0.55, col(it.mat), '#333', s * 0.6);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ellipse(ctx, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.42, r * 0.42, i % 2 ? '#4f7f47' : '#3c6a37', '#2b4a27', s * 0.5);
  }
};
D.picture = (ctx, it, s) => {
  const c = col(it.mat);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, '#000', s);
  line(ctx, -it.w / 2, it.d / 2 + 2, it.w / 2, it.d / 2 + 2, '#888', s * 0.5, [3, 3]);
};
D.mirror = (ctx, it, s) => {
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, '#cfe3ea', col(it.mat), s);
};
D.radiator = (ctx, it, s) => {
  const c = col(it.mat);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s);
  for (let x = -it.w / 2 + 5; x < it.w / 2; x += 8) line(ctx, x, -it.d / 2, x, it.d / 2, edge(c), s * 0.4);
};
D.curtain = (ctx, it, s) => {
  const c = col(it.mat);
  const wave = (x0, w, period) => {
    ctx.beginPath();
    const n = Math.max(2, Math.round(w / period));
    for (let i = 0; i <= n * 4; i++) {
      const x = x0 + (w * i) / (n * 4);
      const y = Math.sin((i / 4) * Math.PI * 2) * (it.d / 2 - 1);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = shade(c, -0.25);
    ctx.lineWidth = Math.max(s * 1.5, 2.5);
    ctx.stroke();
  };
  if (it.params?.open) {
    const pw = Math.max(18, Math.min(45, it.w * 0.22));
    wave(-it.w / 2, pw, 6);
    wave(it.w / 2 - pw, pw, 6);
  } else wave(-it.w / 2, it.w, 12);
  if (it.params?.rail) line(ctx, -it.w / 2 - 5, -it.d / 2, it.w / 2 + 5, -it.d / 2, '#555', s * 0.8);
};
D.wallpanel = (ctx, it, s) => {
  const c = col(it.mat);
  const p = it.params || {};
  if (p.style === 'slats' && p.back === false) {
    ctx.beginPath();
    ctx.rect(-it.w / 2, -it.d / 2, it.w, it.d);
    ctx.strokeStyle = edge(c);
    ctx.lineWidth = s * 0.6;
    ctx.setLineDash([3 * s, 2 * s]);
    ctx.stroke();
    ctx.setLineDash([]);
    const sw = p.slatW || 4, g = p.gap || 4;
    for (let x = -it.w / 2; x < it.w / 2 - sw / 2; x += sw + g) box(ctx, x, -it.d / 2, Math.min(sw, it.w / 2 - x), it.d, c, edge(c), s * 0.3);
    return;
  }
  if (p.style === 'uph') {
    const n = Math.max(1, Math.round(it.w / (p.slatW || 25)));
    const pw = it.w / n;
    for (let i = 0; i < n; i++) box(ctx, -it.w / 2 + i * pw, -it.d / 2, pw, it.d, c, edge(c), s * 0.5, 1.5);
    return;
  }
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, col(it.mat2), edge(c), s * 0.6);
  if (it.params?.style === 'slats') {
    const sw = it.params.slatW || 3, g = it.params.gap || 1.5;
    for (let x = -it.w / 2; x < it.w / 2 - sw / 2; x += sw + g) box(ctx, x, -it.d / 2, Math.min(sw, it.w / 2 - x), it.d, c, edge(c), s * 0.2);
  } else box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s * 0.6);
};

D.walllamp = (ctx, it, s) => {
  const c = col(it.mat2);
  box(ctx, -4, -it.d / 2, 8, 2, c, edge(c), s * 0.6);
  line(ctx, 0, -it.d / 2, 0, it.d / 2 - it.w / 2, c, s);
  ellipse(ctx, 0, it.d / 2 - it.w / 2, it.w / 2, it.w / 2, col(it.mat), edge(c), s * 0.8);
  ellipse(ctx, 0, it.d / 2 - it.w / 2, 2.5, 2.5, '#ffd98a', '#d9a440', s * 0.4);
};
D.tracklight = (ctx, it, s) => {
  const c = col(it.mat);
  line(ctx, -it.w / 2, 0, it.w / 2, 0, c, Math.max(s * 2, 2.5), [6 * s, 3 * s]);
  const n = Math.max(1, Math.round(it.params?.spots || 4));
  for (let i = 0; i < n; i++) ellipse(ctx, -it.w / 2 + (it.w / n) * (i + 0.5), 0, 3.5, 3.5, '#ffd98a', c, s * 0.8);
};
D.blind = (ctx, it, s) => {
  const c = col(it.mat);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s * 0.6);
  for (let x = -it.w / 2 + 6; x < it.w / 2; x += 6) line(ctx, x, -it.d / 2, x, it.d / 2, edge(c), s * 0.3);
};
D.coatrack = (ctx, it, s) => {
  const c = col(it.mat);
  const r = Math.min(it.w, it.d) / 2;
  ellipse(ctx, 0, 0, r * 0.75, r * 0.75, 'rgba(0,0,0,0.04)', c, s * 0.6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    line(ctx, 0, 0, Math.cos(a) * r, Math.sin(a) * r, c, s);
  }
  ellipse(ctx, 0, 0, 2.5, 2.5, c, c, s);
};

D.bed = (ctx, it, s) => {
  const { w, d } = it;
  const fr = col(it.mat), bd = col(it.mat2);
  const mw = Math.min(it.params?.mw || w - 12, w - 4);
  box(ctx, -w / 2, -d / 2, w, d, fr, edge(fr), s, 3);
  box(ctx, -w / 2, -d / 2, w, 9, shade(fr, -0.15), edge(fr), s * 0.8, 3);
  const mx = -mw / 2, my = -d / 2 + 10, ml = d - 14;
  box(ctx, mx, my, mw, ml, bd, edge(bd), s * 0.8, 4);
  const np = mw >= 160 ? 2 : mw >= 120 ? 2 : 1;
  const pw = (mw - 12) / np;
  for (let i = 0; i < np; i++) box(ctx, mx + 4 + i * (pw + 4), my + 4, pw, 30, shade(bd, 0.05), edge(bd), s * 0.6, 6);
  box(ctx, mx - 1, my + ml * 0.3, mw + 2, ml * 0.7, shade(bd, -0.06), edge(bd), s * 0.7, 4);
  line(ctx, mx, my + ml * 0.3 + 14, mx + mw, my + ml * 0.3 + 14, edge(bd), s * 0.5);
  box(ctx, mx - 2, my + ml * 0.78, mw + 4, ml * 0.14, '#4a4b4e', '#333', s * 0.5, 2);
};

D.wardrobe = (ctx, it, s) => {
  const c = col(it.mat), f = col(it.mat2);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s);
  const n = it.params?.doors || Math.max(1, Math.round(it.w / 50));
  if (it.params?.sliding) {
    for (let i = 0; i < n; i++) {
      const x = -it.w / 2 + (it.w * i) / n;
      const y = it.d / 2 - (i % 2 ? 6 : 3);
      box(ctx, x, y - 2, it.w / n + (i < n - 1 ? 6 : 0), 3, f, edge(f), s * 0.6);
    }
  } else {
    box(ctx, -it.w / 2, it.d / 2 - 3, it.w, 3, f, edge(f), s * 0.6);
    for (let i = 1; i < n; i++) line(ctx, -it.w / 2 + (it.w * i) / n, it.d / 2 - 3, -it.w / 2 + (it.w * i) / n, it.d / 2, edge(f), s);
  }
  line(ctx, -it.w / 2, -it.d / 2, it.w / 2, it.d / 2 - 4, edge(c), s * 0.4);
  line(ctx, it.w / 2, -it.d / 2, -it.w / 2, it.d / 2 - 4, edge(c), s * 0.4);
};

D.desk = (ctx, it, s) => {
  const c = col(it.mat);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s, 2);
};
D.bench = D.desk;

D.chair = (ctx, it, s) => {
  const c = col(it.mat), e = edge(c);
  box(ctx, -it.w / 2 + 2, -it.d / 2 + 8, it.w - 4, it.d - 10, c, e, s, 5);
  box(ctx, -it.w / 2 + 3, -it.d / 2, it.w - 6, 7, shade(c, -0.15), e, s * 0.8, 3);
  if (it.params?.arms) {
    box(ctx, -it.w / 2, -it.d / 2 + 4, 5, it.d - 12, shade(c, -0.1), e, s * 0.6, 2);
    box(ctx, it.w / 2 - 5, -it.d / 2 + 4, 5, it.d - 12, shade(c, -0.1), e, s * 0.6, 2);
  }
};
D.stool = (ctx, it, s) => {
  const c = col(it.mat);
  ellipse(ctx, 0, 0, it.w / 2 - 4, it.d / 2 - 4, c, edge(c), s);
  ellipse(ctx, 0, 0, it.w / 2, it.d / 2, 'transparent', col(it.mat2), s * 0.6);
};
D.officechair = (ctx, it, s) => {
  const c = col(it.mat);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    line(ctx, 0, 0, (Math.cos(a) * it.w) / 2, (Math.sin(a) * it.d) / 2, '#333', s * 1.5);
  }
  box(ctx, -it.w * 0.36, -it.d * 0.3, it.w * 0.72, it.d * 0.66, c, edge(c), s, 8);
  box(ctx, -it.w * 0.33, -it.d / 2 + 2, it.w * 0.66, 8, shade(c, -0.2), edge(c), s, 4);
};

D.kbase = (ctx, it, s) => {
  const top = col(it.mat2), e = edge(top);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, top, e, s);
  box(ctx, -it.w / 2, it.d / 2 - 2.5, it.w, 2.5, col(it.mat), edge(col(it.mat)), s * 0.5);
  const p = it.params || {};
  if (p.sink) {
    const sw = Math.min(it.w - 14, 56), sd = Math.min(it.d - 18, 42);
    box(ctx, -sw / 2, -sd / 2 - 1, sw, sd, '#c9ccd0', '#6c7075', s, 5);
    ellipse(ctx, 0, -1, 2.5, 2.5, '#888', '#555', s * 0.5);
    ellipse(ctx, 0, -it.d / 2 + 6, 2.5, 2.5, '#444', '#222', s * 0.5);
  }
  if (p.cooktop) {
    const cw = Math.min(it.w - 4, 58), cd = Math.min(it.d - 8, 51);
    box(ctx, -cw / 2, -cd / 2, cw, cd, '#1c1c1e', '#000', s, 2);
    for (const [dx, dy, r] of [[-0.25, -0.22, 0.17], [0.25, -0.22, 0.13], [-0.25, 0.22, 0.13], [0.25, 0.22, 0.17]]) ellipse(ctx, dx * cw, dy * cd, r * cw, r * cw, 'transparent', '#666', s * 0.6);
  }
  if (p.dishwasher) line(ctx, -it.w / 2 + 4, it.d / 2 - 6, it.w / 2 - 4, it.d / 2 - 6, '#777', s * 0.5, [3, 2]);
  if (p.oven) box(ctx, -it.w / 2 + 4, it.d / 2 - 6, it.w - 8, 2, '#222', '#000', s * 0.4);
};
D.island = D.kbase;
D.kwall = (ctx, it, s) => {
  const c = col(it.mat);
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.setLineDash([6, 4]);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s);
  ctx.restore();
};
D.hood = (ctx, it, s) => {
  ctx.save();
  ctx.setLineDash([5, 4]);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, 'rgba(40,40,40,0.18)', '#333', s);
  ctx.restore();
  box(ctx, -12, -it.d / 2, 24, 22, col(it.mat), '#000', s * 0.8);
};
D.ktall = (ctx, it, s) => {
  const c = col(it.mat);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s);
  line(ctx, -it.w / 2, -it.d / 2, it.w / 2, it.d / 2, edge(c), s * 0.5);
  box(ctx, -it.w / 2, it.d / 2 - 2.5, it.w, 2.5, c, edge(c), s * 0.5);
};
D.fridge = (ctx, it, s) => {
  const c = col(it.mat);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s);
  line(ctx, -it.w / 2, -it.d / 2, it.w / 2, it.d / 2, edge(c), s * 0.6);
  line(ctx, it.w / 2, -it.d / 2, -it.w / 2, it.d / 2, edge(c), s * 0.6);
};
D.stove = (ctx, it, s) => {
  const c = col(it.mat);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s);
  box(ctx, -it.w / 2 + 2, -it.d / 2 + 2, it.w - 4, it.d - 10, '#202022', '#000', s * 0.6);
  const r1 = Math.min(it.w, it.d) * 0.16;
  for (const [dx, dy] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.17], [0.24, 0.17]]) ellipse(ctx, dx * it.w, dy * it.d - 3, r1, r1, '#3a3a3c', '#777', s * 0.6);
  for (let i = 0; i < 4; i++) ellipse(ctx, -it.w / 2 + 10 + i * ((it.w - 20) / 3), it.d / 2 - 4, 1.8, 1.8, '#555', '#222', s * 0.3);
};

D.toilet = (ctx, it, s) => {
  const { w, d } = it;
  box(ctx, -w / 2 - 6, -d / 2, w + 12, 14, '#e8e8e6', '#777', s);
  ellipse(ctx, 0, -d / 2 + 14 + (d - 14) / 2 - 2, w / 2, (d - 14) / 2, '#fbfbfa', '#666', s);
  ellipse(ctx, 0, -d / 2 + 14 + (d - 14) / 2, w / 2 - 6, (d - 14) / 2 - 8, '#eef3f5', '#999', s * 0.6);
};
D.washbasin = (ctx, it, s) => {
  const { w, d } = it;
  if (it.params?.cabinet) box(ctx, -w / 2 + 2, -d / 2, w - 4, d - 4, col(it.mat), edge(col(it.mat)), s * 0.6);
  box(ctx, -w / 2, -d / 2, w, d, '#fbfbfa', '#666', s, 8);
  ellipse(ctx, 0, 3, w / 2 - 8, d / 2 - 10, '#eef3f5', '#999', s * 0.7);
  ellipse(ctx, 0, -d / 2 + 6, 2.5, 2.5, '#888', '#444', s * 0.5);
};
D.bathtub = (ctx, it, s) => {
  const { w, d } = it;
  box(ctx, -w / 2, -d / 2, w, d, '#fbfbfa', '#666', s, 6);
  box(ctx, -w / 2 + 8, -d / 2 + 7, w - 16, d - 14, '#eaf1f4', '#999', s * 0.7, d / 3);
  ellipse(ctx, -w / 2 + 20, 0, 3, 3, '#999', '#666', s * 0.5);
};
D.shower = (ctx, it, s) => {
  const { w, d } = it;
  box(ctx, -w / 2, -d / 2, w, d, '#f3f5f6', '#666', s, 2);
  line(ctx, -w / 2 + 4, -d / 2 + 4, w / 2 - 4, d / 2 - 4, '#b8c0c5', s * 0.6);
  line(ctx, w / 2 - 4, -d / 2 + 4, -w / 2 + 4, d / 2 - 4, '#b8c0c5', s * 0.6);
  ellipse(ctx, 0, 0, 4, 4, '#9aa', '#566', s * 0.5);
  if (!it.params?.walkin) line(ctx, -w / 2, d / 2, w / 2, d / 2, '#6fb4d3', s * 2);
  else line(ctx, -w / 2 + w * 0.35, d / 2, w / 2, d / 2, '#6fb4d3', s * 2);
};
D.washer = (ctx, it, s) => {
  const c = col(it.mat);
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, c, edge(c), s, 2);
  ellipse(ctx, 0, 0, it.w * 0.33, it.w * 0.33, 'transparent', '#888', s * 0.8);
};

D.rug = (ctx, it, s) => {
  const c = col(it.mat), c2 = col(it.mat2);
  const round = isRound(it);
  const skin = lookOf(it)?.shape === 'skin';
  const outline = () => {
    if (round) {
      ctx.beginPath();
      ctx.ellipse(0, 0, it.w / 2, it.d / 2, 0, 0, Math.PI * 2);
    } else if (skin) {
      ctx.beginPath();
      for (const [x, y] of skinOutline(it.w, it.d)) ctx.lineTo(x, y);
      ctx.closePath();
    } else rr(ctx, -it.w / 2, -it.d / 2, it.w, it.d, 2);
  };
  ctx.save();
  outline();
  ctx.fillStyle = c;
  ctx.globalAlpha = 0.9;
  ctx.fill();
  ctx.clip();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = c2;
  ctx.lineWidth = s * 0.8;
  const p = it.params?.pattern;
  if (p === 'berber') {
    for (let k = -it.w - it.d; k < it.w + it.d; k += 20) {
      line(ctx, k - it.d / 2, -it.d / 2, k + it.d / 2, it.d / 2, c2, s * 0.6);
      line(ctx, k + it.d / 2, -it.d / 2, k - it.d / 2, it.d / 2, c2, s * 0.6);
    }
  } else if (p === 'stripes') {
    for (let y = -it.d / 2 + 10; y < it.d / 2; y += 18) line(ctx, -it.w / 2, y, it.w / 2, y, c2, s * 2);
  } else if (p === 'border') {
    ctx.globalAlpha = 0.8;
    if (round) {
      ctx.beginPath();
      ctx.ellipse(0, 0, it.w / 2 - 10, it.d / 2 - 10, 0, 0, Math.PI * 2);
      ctx.lineWidth = s * 2;
      ctx.stroke();
    } else {
      ctx.lineWidth = s * 2;
      ctx.strokeRect(-it.w / 2 + 10, -it.d / 2 + 10, it.w - 20, it.d - 20);
    }
  } else if (p === 'geo') {
    for (let i = -2; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(i * it.w * 0.22, (i % 2) * it.d * 0.2, Math.min(it.w, it.d) * 0.22, Math.PI, 0);
      ctx.stroke();
    }
  } else if (p === 'weave') {
    for (let y = -it.d / 2 + 4; y < it.d / 2; y += 7) line(ctx, -it.w / 2, y, it.w / 2, y, c2, s * 0.6);
  } else if (p === 'grid') {
    for (let k = 1; k < 8; k++) line(ctx, -it.w / 2 + (k * it.w) / 8, -it.d / 2, -it.w / 2 + (k * it.w) / 8, it.d / 2, c2, s);
    for (let k = 1; k < 6; k++) line(ctx, -it.w / 2, -it.d / 2 + (k * it.d) / 6, it.w / 2, -it.d / 2 + (k * it.d) / 6, c2, s);
  } else if (p === 'dash') {
    for (let y = -it.d / 2 + 8; y < it.d / 2 - 10; y += 14) for (let x = -it.w / 2 + 5; x < it.w / 2 - 3; x += 7) line(ctx, x, y, x, y + 9, c2, s);
  } else if (p === 'shaggy') {
    for (let i = 0; i < 60; i++) {
      const a = i * 2.4, r = (i / 60) * Math.min(it.w, it.d) * 0.5;
      ellipse(ctx, Math.cos(a) * r * (it.w / it.d), Math.sin(a) * r, 2, 2, c2, c2, 0);
    }
  }
  ctx.restore();
  ctx.save();
  outline();
  ctx.strokeStyle = shade(c, -0.25);
  ctx.lineWidth = s * 0.8;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.restore();
};

D.floorzone = (ctx, it, s) => {
  const f = FLOORS[it.params?.floor] || FLOORS.tiles_light;
  box(ctx, -it.w / 2, -it.d / 2, it.w, it.d, f.c2d, shade(f.c2d, -0.25), s);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-it.w / 2, -it.d / 2, it.w, it.d);
  ctx.clip();
  const step = it.params?.floor?.startsWith('tiles') ? 60 : 20;
  for (let x = -it.w / 2 + step; x < it.w / 2; x += step) line(ctx, x, -it.d / 2, x, it.d / 2, shade(f.c2d, -0.15), s * 0.5);
  for (let y = -it.d / 2 + step; y < it.d / 2; y += step) line(ctx, -it.w / 2, y, it.w / 2, y, shade(f.c2d, -0.15), s * 0.5);
  ctx.restore();
};

export function drawSymbol(ctx, it, lineScale) {
  const fn = D[it.type] || D.box;
  fn(ctx, it, lineScale);
}

// Miniatura szablonu do katalogu (canvas)
export function drawThumb(canvas, it) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  const pad = 6;
  const sc = Math.min((W - pad * 2) / it.w, (H - pad * 2) / Math.max(it.d, 6));
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(sc, sc);
  drawSymbol(ctx, it, 1.2 / sc);
  ctx.restore();
}
