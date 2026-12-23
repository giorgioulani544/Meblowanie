// Tekstury proceduralne rysowane na <canvas> (bez zewnętrznych plików).
// Każda funkcja zwraca canvas; wyniki są cache'owane.

import { rng, hexToRgb, shade, clamp } from './util.js';

const cache = new Map();

function cv(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Okresowy szum wartości (do bezszwowych tekstur)
function makeNoise(seed, period) {
  const r = rng(seed);
  const N = period;
  const g = new Float32Array(N * N);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const at = (i, j) => g[(((j % N) + N) % N) * N + (((i % N) + N) % N)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
// fbm na znormalizowanych współrzędnych u,v ∈ [0,1) – okresowy
function makeFbm(seed, basePeriod = 4, octaves = 4) {
  const ns = [];
  for (let o = 0; o < octaves; o++) ns.push(makeNoise(seed + o * 101, basePeriod << o));
  return (u, v) => {
    let s = 0, amp = 0.5, tot = 0;
    for (let o = 0; o < octaves; o++) {
      const p = basePeriod << o;
      s += ns[o](u * p, v * p) * amp;
      tot += amp;
      amp *= 0.5;
    }
    return s / tot;
  };
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function memo(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

// ---------------------------------------------------------------------------
// Drewno (słoje wzdłuż osi X). Rozmiar tekstury odpowiada 1 m × 1 m.
// ---------------------------------------------------------------------------
function woodCanvas(key, { light, dark, size = 512, rings = 64, warp = 0.7, knots = 0, seed = 7, fiber = 0.22 }) {
  return memo('wood:' + key, () => {
    const c = cv(size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const L = hexToRgb(light), D = hexToRgb(dark);
    const f1 = makeFbm(seed, 2, 4);
    const f2 = makeFbm(seed + 57, 2, 3);
    const fib = makeNoise(seed + 9, 256);
    const fib2 = makeNoise(seed + 19, 64);
    const r = rng(seed + 3);
    const ks = [];
    for (let i = 0; i < knots; i++) ks.push({ x: r(), y: r(), s: 0.6 + r() * 0.8, rad: 0.012 + r() * 0.02 });
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        let t = v * rings + (f1(u * 0.5, v) - 0.5) * warp * 4;
        let kd = 0;
        for (const k of ks) {
          let dx = u - k.x;
          dx -= Math.round(dx);
          let dy = v - k.y;
          dy -= Math.round(dy);
          dx *= 0.45;
          const d2 = (dx * dx + dy * dy) / (k.rad * k.rad);
          const e = Math.exp(-d2 * 0.6);
          t += e * k.s * 2.2;
          kd = Math.max(kd, Math.exp(-d2 * 3.5));
        }
        let ring = 0.5 + 0.5 * Math.sin(t * Math.PI * 2);
        ring = ring * ring * ring * ring;
        const band = f2(u * 1.5, v * 3);
        const fb = fib(u * 6, v * 256) * 0.6 + fib2(u * 3, v * 64) * 0.4;
        let k = clamp(ring * 0.42 + (band - 0.5) * 0.5 + 0.12 + fb * fiber * 2 - fiber * 0.6 + kd * 0.9, 0, 1);
        const i = (y * size + x) * 4;
        img.data[i] = mix(L[0], D[0], k);
        img.data[i + 1] = mix(L[1], D[1], k);
        img.data[i + 2] = mix(L[2], D[2], k);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  });
}

export const WOODS = {
  oak_artisan: () => woodCanvas('artisan', { light: '#c99a6c', dark: '#7a5133', knots: 4, rings: 58, warp: 0.9, seed: 11 }),
  oak_natural: () => woodCanvas('natural', { light: '#dcc09a', dark: '#a6805a', knots: 1, rings: 70, warp: 0.6, seed: 23, fiber: 0.18 }),
  oak_black: () => woodCanvas('black', { light: '#3a3530', dark: '#151413', knots: 2, rings: 60, seed: 31 }),
  oak_grey: () => woodCanvas('grey', { light: '#cbc8c2', dark: '#8f8b84', knots: 2, rings: 66, seed: 41 }),
  oak_white: () => woodCanvas('white', { light: '#e9e0d2', dark: '#bfae95', knots: 1, rings: 70, warp: 0.6, seed: 47, fiber: 0.16 }),
  walnut: () => woodCanvas('walnut', { light: '#8d6749', dark: '#3a2518', knots: 2, rings: 48, warp: 1.1, seed: 53, fiber: 0.26 }),
  oak_brown: () => woodCanvas('brown', { light: '#75624b', dark: '#3a2f23', knots: 1, rings: 68, warp: 0.6, seed: 61, fiber: 0.2 }),
  oak_smoked: () => woodCanvas('smoked', { light: '#a98260', dark: '#5c3f29', knots: 3, rings: 60, warp: 0.9, seed: 59 }),
};

// Deski podłogowe – 1024 px = 2 m
function planks(key, woodFn, tints) {
  return memo('planks:' + key, () => {
    const S = 1024;
    const c = cv(S);
    const ctx = c.getContext('2d');
    const wood = woodFn();
    const r = rng(key.length * 77 + 5);
    const rowH = S / 10; // 20 cm
    for (let row = 0; row < 10; row++) {
      let x = -Math.floor(r() * 400);
      const y = row * rowH;
      while (x < S) {
        const len = 300 + Math.floor(r() * 520);
        const sx = Math.floor(r() * (wood.width - 10));
        const sy = Math.floor(r() * (wood.height - rowH));
        drawWrapped(ctx, wood, sx, sy, x, y, len, rowH, S);
        ctx.fillStyle = tints[Math.floor(r() * tints.length)];
        fillWrapped(ctx, x, y, len, rowH, S);
        // fugi
        ctx.fillStyle = 'rgba(40,28,18,0.45)';
        fillWrapped(ctx, x, y, 2, rowH, S);
        x += len;
      }
      ctx.fillStyle = 'rgba(40,28,18,0.4)';
      ctx.fillRect(0, y, S, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(0, y + 2, S, 2);
    }
    return c;
  });
}
function drawWrapped(ctx, src, sx, sy, x, y, w, h, S) {
  // rysuje fragment src w (x..x+w) z zawijaniem w poziomie
  const draw = (dx, dw, off) => {
    let srcX = sx + off;
    let remaining = dw;
    let destX = dx;
    while (remaining > 0) {
      const sxm = srcX % src.width;
      const chunk = Math.min(remaining, src.width - sxm);
      ctx.drawImage(src, sxm, sy, chunk, h, destX, y, chunk, h);
      remaining -= chunk;
      destX += chunk;
      srcX += chunk;
    }
  };
  if (x < 0) {
    draw(S + x, -x, 0);
    draw(0, w + x, -x);
  } else if (x + w > S) {
    draw(x, S - x, 0);
    draw(0, x + w - S, S - x);
  } else draw(x, w, 0);
}
function fillWrapped(ctx, x, y, w, h, S) {
  if (x < 0) {
    ctx.fillRect(S + x, y, -x, h);
    ctx.fillRect(0, y, w + x, h);
  } else if (x + w > S) {
    ctx.fillRect(x, y, S - x, h);
    ctx.fillRect(0, y, x + w - S, h);
  } else ctx.fillRect(x, y, w, h);
}

// Jodełka (francuska / chevron) – 1024 px = 1,2 m
function herringbone(key = 'herring', woodFn = WOODS.oak_natural) {
  return memo(key, () => {
    const S = 1024;
    const c = cv(S);
    const ctx = c.getContext('2d');
    const wood = woodFn();
    const r = rng(99);
    const cols = 4, cw = S / cols, rows = 12, t = S / rows;
    const tints = ['rgba(255,240,220,0.06)', 'rgba(120,80,40,0.10)', 'rgba(90,60,30,0.05)', 'rgba(255,255,255,0.05)'];
    for (let ci = 0; ci < cols; ci++) {
      const x0 = ci * cw, x1 = x0 + cw;
      const s = ci % 2 === 0 ? cw : -cw;
      for (let j = -cols - 2; j < rows + cols + 2; j++) {
        const y0 = j * t;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y0 - s);
        ctx.lineTo(x1, y0 - s + t);
        ctx.lineTo(x0, y0 + t);
        ctx.closePath();
        ctx.clip();
        ctx.translate(x0 + cw / 2, y0 + t / 2 - s / 2);
        ctx.rotate(Math.atan2(-s, cw));
        ctx.drawImage(wood, Math.floor(r() * 300), Math.floor(r() * 300), 420, 90, -210, -45, 420, 90);
        ctx.restore();
        ctx.fillStyle = tints[Math.floor(r() * tints.length)];
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y0 - s);
        ctx.lineTo(x1, y0 - s + t);
        ctx.lineTo(x0, y0 + t);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(50,35,20,0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(50,35,20,0.5)';
      ctx.fillRect(x0, 0, 1.5, S);
    }
    return c;
  });
}

// Beton – gładki (architektoniczny)
function concreteCanvas(key, { base = '#aaa8a4', size = 1024, seed = 5, pores = 2500, contrast = 1 }) {
  return memo('concrete:' + key, () => {
    const c = cv(size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const B = hexToRgb(base);
    const f = makeFbm(seed, 3, 5);
    const g = makeFbm(seed + 50, 16, 3);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size, v = y / size;
        const n = (f(u, v) - 0.5) * 0.22 * contrast + (g(u, v) - 0.5) * 0.08 * contrast;
        const i = (y * size + x) * 4;
        img.data[i] = clamp(B[0] * (1 + n), 0, 255);
        img.data[i + 1] = clamp(B[1] * (1 + n), 0, 255);
        img.data[i + 2] = clamp(B[2] * (1 + n * 0.95), 0, 255);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const r = rng(seed + 7);
    for (let i = 0; i < pores; i++) {
      const x = r() * size, y = r() * size, rad = 0.4 + r() * r() * 2.2;
      ctx.fillStyle = `rgba(40,40,40,${0.15 + r() * 0.35})`;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  });
}
// Płyty betonowe 120×60 z otworami montażowymi – 1024×512 px = 2,4 × 1,2 m
function concretePanels(key = 'concrete_panels', baseColor = '#a9a7a3') {
  return memo(key, () => {
    const W = 1024, H = 512;
    const c = cv(W, H);
    const ctx = c.getContext('2d');
    const base = concreteCanvas('panelbase' + key, { base: baseColor, size: 1024, seed: 17 });
    ctx.drawImage(base, 0, 0, 1024, 512, 0, 0, W, H);
    const pw = W / 2, ph = H / 2;
    const r = rng(3);
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        const x = i * pw, y = j * ph;
        ctx.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + r() * 0.05})`;
        ctx.fillRect(x, y, pw, ph);
        // otwory
        const inset = pw * 0.125;
        for (const [hx, hy] of [[x + inset, y + ph * 0.25], [x + pw - inset, y + ph * 0.25], [x + inset, y + ph * 0.75], [x + pw - inset, y + ph * 0.75]]) {
          const grd = ctx.createRadialGradient(hx, hy, 1, hx, hy, 9);
          grd.addColorStop(0, 'rgba(45,45,45,0.85)');
          grd.addColorStop(0.55, 'rgba(70,70,70,0.6)');
          grd.addColorStop(1, 'rgba(150,150,150,0)');
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.arc(hx, hy, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    ctx.fillStyle = 'rgba(60,60,60,0.55)';
    for (let i = 0; i <= 2; i++) ctx.fillRect(i * pw - 1, 0, 2, H);
    for (let j = 0; j <= 2; j++) ctx.fillRect(0, j * ph - 1, W, 2);
    return c;
  });
}

function marbleCanvas(key, { base = '#efefed', vein = '#9a9a98', seed = 3, size = 1024, dark = false }) {
  return memo('marble:' + key, () => {
    const c = cv(size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const B = hexToRgb(base), V = hexToRgb(vein);
    const f = makeFbm(seed, 2, 5);
    const g = makeFbm(seed + 11, 4, 4);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = x / size, v = y / size;
        const t = (u + v) * 3 + f(u, v) * 5;
        let vv = Math.abs(Math.sin(t * Math.PI));
        vv = Math.pow(1 - vv, 14) * 0.9 + Math.pow(1 - Math.abs(Math.sin((u * 2 - v + g(u, v) * 3) * Math.PI)), 40) * 0.5;
        const n = (g(u, v) - 0.5) * 0.06;
        const k = clamp(vv, 0, 1);
        const i = (y * size + x) * 4;
        img.data[i] = mix(B[0], V[0], k) * (1 + n);
        img.data[i + 1] = mix(B[1], V[1], k) * (1 + n);
        img.data[i + 2] = mix(B[2], V[2], k) * (1 + n);
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    if (dark) {
      const r = rng(seed);
      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = `rgba(255,255,255,${r() * 0.12})`;
        ctx.fillRect(r() * size, r() * size, 1.5, 1.5);
      }
    }
    return c;
  });
}

// Płytki: cols × rows w teksturze, fuga, lekkie różnice odcieni
function tilesCanvas(key, { w = 512, h = 512, cols = 2, rows = 2, color = '#a9aaab', grout = '#8d8e90', groutPx = 3, offset = 0, noise = 0.05, seed = 1, gloss = false, vary = 0.05 }) {
  return memo('tiles:' + key, () => {
    const c = cv(w, h);
    const ctx = c.getContext('2d');
    const base = concreteCanvas('tilebase' + key, { base: color, size: 512, seed: seed + 3, pores: 0, contrast: noise * 6 });
    ctx.fillStyle = grout;
    ctx.fillRect(0, 0, w, h);
    const tw = w / cols, th = h / rows;
    const r = rng(seed);
    for (let j = 0; j < rows; j++) {
      const ox = j % 2 ? offset * tw : 0;
      for (let i = -1; i < cols + 1; i++) {
        const x = i * tw + ox, y = j * th;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + groutPx / 2, y + groutPx / 2, tw - groutPx, th - groutPx);
        ctx.clip();
        ctx.drawImage(base, (r() * 256) | 0, (r() * 256) | 0, 256, 256, x, y, tw, th);
        ctx.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * vary})`;
        ctx.fillRect(x, y, tw, th);
        if (gloss) {
          const gr = ctx.createLinearGradient(x, y, x + tw, y + th);
          gr.addColorStop(0, 'rgba(255,255,255,0.10)');
          gr.addColorStop(0.5, 'rgba(255,255,255,0)');
          ctx.fillStyle = gr;
          ctx.fillRect(x, y, tw, th);
        }
        ctx.restore();
      }
    }
    return c;
  });
}

function hexTiles() {
  return memo('hex_black', () => {
    const S = 512;
    const R = (S / 8 / Math.sqrt(3)) * 2; // promień – 4 kolumny w szerokości
    const H = Math.round(6 * R); // 4 rzędy = pełny okres w pionie
    const c = cv(S, H);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5a5a5c';
    ctx.fillRect(0, 0, S, H);
    const wx = Math.sqrt(3) * R;
    const r = rng(5);
    for (let row = -1; row < 9; row++)
      for (let col = -1; col < 6; col++) {
        const cx = col * wx + (row % 2 ? wx / 2 : 0);
        const cy = row * R * 1.5;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = Math.PI / 6 + (k * Math.PI) / 3;
          const px = cx + Math.cos(a) * (R - 2), py = cy + Math.sin(a) * (R - 2);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        const v = 34 + r() * 10;
        ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
        ctx.fill();
      }
    return c;
  });
}

function brickWhite(key = 'brick_white', mortar = '#d9d6d0', brick = '#efece6', contrast = 0.8) {
  return memo(key, () => {
    const S = 1024;
    const c = cv(S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, S, S);
    const base = concreteCanvas('brickbase' + key, { base: brick, size: 512, seed: 21, pores: 600, contrast });
    const rows = 12, cols = 4, bh = S / rows, bw = S / cols, m = 7;
    const r = rng(8);
    for (let j = 0; j < rows; j++) {
      const ox = j % 2 ? bw / 2 : 0;
      for (let i = -1; i <= cols; i++) {
        const x = i * bw + ox, y = j * bh;
        ctx.drawImage(base, (r() * 300) | 0, (r() * 400) | 0, 200, 60, x + m / 2, y + m / 2, bw - m, bh - m);
        ctx.fillStyle = `rgba(${r() > 0.6 ? '120,110,100' : '255,255,255'},${r() * 0.08})`;
        ctx.fillRect(x + m / 2, y + m / 2, bw - m, bh - m);
      }
    }
    return c;
  });
}

function terrazzo() {
  return memo('terrazzo', () => {
    const S = 512;
    const c = cv(S);
    const ctx = c.getContext('2d');
    ctx.drawImage(concreteCanvas('terrbase', { base: '#e3e0da', size: 512, seed: 61, pores: 200, contrast: 0.5 }), 0, 0);
    const r = rng(17);
    const cols = ['#2b2b2b', '#8e8b86', '#b8a68e', '#ffffff', '#6d6a66'];
    for (let i = 0; i < 900; i++) {
      const x = r() * S, y = r() * S, s = 1 + r() * r() * 7;
      ctx.fillStyle = cols[(r() * cols.length) | 0];
      ctx.beginPath();
      const n = 5 + ((r() * 3) | 0);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const rr = s * (0.6 + r() * 0.6);
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.fill();
    }
    return c;
  });
}

// Tynk wapienny / stiuk – miękkie, chmurkowe przetarcia
function limewash() {
  return memo('limewash', () => {
    const S = 512;
    const c = cv(S);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const B = hexToRgb('#ddd2c2');
    const f = makeFbm(71, 2, 5);
    const g = makeFbm(72, 6, 3);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const u = x / S, v = y / S;
        const n = (f(u, v) - 0.5) * 0.16 + (g(u, v) - 0.5) * 0.05;
        const i = (y * S + x) * 4;
        img.data[i] = clamp(B[0] * (1 + n), 0, 255);
        img.data[i + 1] = clamp(B[1] * (1 + n), 0, 255);
        img.data[i + 2] = clamp(B[2] * (1 + n * 1.1), 0, 255);
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    return c;
  });
}
// Trawertyn – poziome pasma z drobnymi porami
function travertine() {
  return memo('travertine', () => {
    const S = 512;
    const c = cv(S);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const B = hexToRgb('#dccbb1');
    const f = makeFbm(81, 2, 4);
    const g = makeFbm(82, 4, 3);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const u = x / S, v = y / S;
        const band = Math.sin((v * 9 + f(u, v) * 1.6) * Math.PI * 2) * 0.05;
        const n = band + (g(u, v * 4) - 0.5) * 0.08;
        const i = (y * S + x) * 4;
        img.data[i] = clamp(B[0] * (1 + n), 0, 255);
        img.data[i + 1] = clamp(B[1] * (1 + n), 0, 255);
        img.data[i + 2] = clamp(B[2] * (1 + n * 1.2), 0, 255);
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    const r = rng(83);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = `rgba(120,95,65,${0.15 + r() * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(r() * S, r() * S, 2 + r() * 7, 0.6 + r() * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(150,130,100,0.35)';
    ctx.fillRect(0, 0, S, 1.5);
    ctx.fillRect(0, 0, 1.5, S);
    return c;
  });
}
// Rattan / plecionka wiedeńska
function rattan() {
  return memo('rattan', () => {
    const S = 256;
    const c = cv(S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6b4e2e';
    ctx.fillRect(0, 0, S, S);
    const cell = 32;
    ctx.lineCap = 'round';
    for (const [col, lw, ang] of [['#d2ad78', 7, 0], ['#d9b682', 7, Math.PI / 2], ['#c7a06a', 5, Math.PI / 4], ['#c7a06a', 5, -Math.PI / 4]]) {
      ctx.save();
      ctx.translate(S / 2, S / 2);
      ctx.rotate(ang);
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      for (let k = -S; k <= S; k += cell) {
        ctx.beginPath();
        ctx.moveTo(-S, k);
        ctx.lineTo(S, k);
        ctx.stroke();
      }
      ctx.restore();
    }
    return c;
  });
}

// Tkanina – tekstura detalu (jasna, mnożona przez kolor materiału)
function fabricDetail() {
  return memo('fabric', () => {
    const S = 256;
    const c = cv(S);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const n = makeNoise(4, 64);
    const n2 = makeNoise(9, 128);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const weave = (x % 4 < 2) !== (y % 4 < 2) ? 0.04 : 0;
        const v = 0.9 + (n(x / 4, y / 4) - 0.5) * 0.12 + (n2(x / 2, y / 2) - 0.5) * 0.08 - weave;
        const i = (y * S + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = clamp(v * 255, 0, 255);
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    return c;
  });
}
function boucleDetail() {
  return memo('boucle', () => {
    const S = 256;
    const c = cv(S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(0, 0, S, S);
    const r = rng(12);
    for (let i = 0; i < 1600; i++) {
      const x = r() * S, y = r() * S, rad = 1.5 + r() * 2.5;
      ctx.strokeStyle = `rgba(${r() > 0.5 ? '255,255,255' : '150,150,150'},${0.4 + r() * 0.4})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    return c;
  });
}

// Dywany (tekstura rozciągana na cały dywan)
export function rugCanvas(pattern, c1, c2) {
  return memo(`rug:${pattern}:${c1}:${c2}`, () => {
    const S = 512;
    const c = cv(S);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const A = hexToRgb(c1);
    const n = makeNoise(3, 128);
    const n2 = makeNoise(5, 32);
    const shag = pattern === 'shaggy';
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const v = 1 + (n(x / 2, y / 2) - 0.5) * (shag ? 0.35 : 0.12) + (n2(x / 8, y / 8) - 0.5) * (shag ? 0.2 : 0.06);
        const i = (y * S + x) * 4;
        img.data[i] = clamp(A[0] * v, 0, 255);
        img.data[i + 1] = clamp(A[1] * v, 0, 255);
        img.data[i + 2] = clamp(A[2] * v, 0, 255);
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = c2;
    ctx.fillStyle = c2;
    const r = rng(pattern.length * 13);
    if (pattern === 'berber') {
      ctx.lineWidth = 3;
      const step = 64;
      for (let k = -S; k < S * 2; k += step) {
        ctx.beginPath();
        for (let t = 0; t <= S; t += 16) ctx.lineTo(k + t + (r() - 0.5) * 6, t + (r() - 0.5) * 4);
        ctx.stroke();
        ctx.beginPath();
        for (let t = 0; t <= S; t += 16) ctx.lineTo(k - t + (r() - 0.5) * 6, t + (r() - 0.5) * 4);
        ctx.stroke();
      }
    } else if (pattern === 'stripes') {
      let y = 20;
      while (y < S) {
        const th = 4 + r() * 18;
        ctx.globalAlpha = 0.6 + r() * 0.4;
        ctx.fillRect(0, y, S, th);
        y += th + 10 + r() * 50;
      }
      ctx.globalAlpha = 1;
    } else if (pattern === 'weave') {
      // tkanie na płasko: gęste, lekko nierówne prążki w drugim kolorze
      for (let y = 1; y < S; y += 4) {
        for (let x = 0; x < S; ) {
          const len = 10 + r() * 40;
          ctx.globalAlpha = 0.45 + r() * 0.45;
          ctx.fillRect(x, y + r(), len, 2.5);
          x += len;
        }
      }
      ctx.globalAlpha = 1;
    } else if (pattern === 'grid') {
      ctx.globalAlpha = 0.5;
      for (let k = 1; k < 8; k++) ctx.fillRect(0, (k * S) / 8 - 2, S, 4);
      for (let k = 1; k < 6; k++) ctx.fillRect((k * S) / 6 - 2, 0, 4, S);
      ctx.globalAlpha = 1;
    } else if (pattern === 'dash') {
      ctx.globalAlpha = 0.6;
      for (let y = 14; y < S - 20; y += 40) for (let x = 10; x < S - 8; x += 13) ctx.fillRect(x, y, 5, 30);
      ctx.globalAlpha = 1;
    } else if (pattern === 'geo') {
      ctx.lineWidth = 4;
      for (let i = 0; i < 9; i++) {
        const x = r() * S, y = r() * S, s = 60 + r() * 140;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        if (r() > 0.5) {
          ctx.arc(x, y, s / 2, Math.PI, 0);
        } else {
          ctx.moveTo(x, y);
          ctx.lineTo(x + s, y + s * 0.3);
          ctx.lineTo(x + s * 0.2, y + s);
          ctx.closePath();
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (pattern === 'border') {
      ctx.lineWidth = 10;
      ctx.strokeRect(34, 34, S - 68, S - 68);
      ctx.lineWidth = 3;
      ctx.strokeRect(56, 56, S - 112, S - 112);
    }
    return c;
  });
}

// Obraz na TV
export function tvScreenCanvas() {
  return memo('tvscreen', () => {
    const W = 512, H = 288;
    const c = cv(W, H);
    const ctx = c.getContext('2d');
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1d2b45');
    sky.addColorStop(0.55, '#d98a5c');
    sky.addColorStop(1, '#f1c48a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffe2b0';
    ctx.beginPath();
    ctx.arc(W * 0.62, H * 0.56, 22, 0, Math.PI * 2);
    ctx.fill();
    const mount = (col, base, amp, seed) => {
      const r = rng(seed);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, H);
      let y = base;
      for (let x = 0; x <= W; x += 16) {
        y = clamp(y + (r() - 0.5) * amp, base - amp * 2, base + amp);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.fill();
    };
    mount('#5b4a58', H * 0.58, 22, 3);
    mount('#3a3140', H * 0.68, 18, 8);
    mount('#1f1a24', H * 0.8, 10, 12);
    return c;
  });
}

// Poświata Ambilight na ścianie za telewizorem (3 lub 4 strony) – barwy z obrazu na ekranie
export function ambilightCanvas(sides = 3) {
  return memo('ambi:' + sides, () => {
    const W = 384, H = 256;
    const c = cv(W, H);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const blob = (x, y, rx, ry, col) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, col);
      g.addColorStop(0.45, col.replace(/[\d.]+\)$/, '0.32)'));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    };
    const x0 = W * 0.24, x1 = W * 0.76, y0 = H * 0.27, y1 = H * 0.73;
    for (const [y, col] of [[0.38, 'rgba(120,110,190,0.75)'], [0.62, 'rgba(255,150,90,0.85)']]) {
      blob(x0, H * y, W * 0.24, H * 0.36, col);
      blob(x1, H * y, W * 0.24, H * 0.36, col);
    }
    for (const x of [0.32, 0.5, 0.68]) blob(W * x, y0, W * 0.24, H * 0.27, 'rgba(70,95,190,0.7)');
    if (sides > 3) for (const x of [0.32, 0.5, 0.68]) blob(W * x, y1, W * 0.24, H * 0.27, 'rgba(255,170,100,0.7)');
    return c;
  });
}

// Abstrakcyjna grafika na ścianę
export function artCanvas(seed = 1, style = 0) {
  return memo('art:' + seed + ':' + style, () => {
    const W = 300, H = 400;
    const c = cv(W, H);
    const ctx = c.getContext('2d');
    const r = rng(seed * 31 + 7);
    ctx.fillStyle = ['#efebe3', '#e9e7e2', '#1f1f20'][style % 3];
    ctx.fillRect(0, 0, W, H);
    const cols = style % 3 === 2 ? ['#efebe3', '#b6875a', '#8a8a88'] : ['#1f1f20', '#b6875a', '#9b9c9b', '#d7cfc2'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = cols[(r() * cols.length) | 0];
      const t = r();
      if (t < 0.4) {
        ctx.beginPath();
        ctx.arc(40 + r() * 220, 60 + r() * 280, 30 + r() * 70, Math.PI, 0);
        ctx.fill();
      } else if (t < 0.7) {
        ctx.beginPath();
        ctx.arc(40 + r() * 220, 60 + r() * 280, 15 + r() * 45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(20 + r() * 200, 30 + r() * 300, 20 + r() * 90, 6 + r() * 60);
      }
    }
    return c;
  });
}

// Mapa nazw tekstur → generator; size = rozmiar powtarzalnego kafla w metrach
export const TEX = {
  oak_artisan: { fn: WOODS.oak_artisan, size: [1, 1] },
  oak_natural: { fn: WOODS.oak_natural, size: [1, 1] },
  oak_black: { fn: WOODS.oak_black, size: [1, 1] },
  fabric: { fn: fabricDetail, size: [0.3, 0.3], detail: true },
  boucle: { fn: boucleDetail, size: [0.25, 0.25], detail: true },
  concrete: { fn: () => concreteCanvas('main', { base: '#acaaa6', seed: 5 }), size: [2, 2] },
  concrete_panels: { fn: () => concretePanels(), size: [2.4, 1.2] },
  concrete_panels_dark: { fn: () => concretePanels('concrete_panels_dark', '#7c7b78'), size: [2.4, 1.2] },
  concrete_dark: { fn: () => concreteCanvas('dark', { base: '#706f6c', seed: 13, pores: 1800 }), size: [2, 2] },
  concrete_light: { fn: () => concreteCanvas('light', { base: '#d2cfc9', seed: 19, pores: 500, contrast: 0.6 }), size: [2, 2] },
  limewash: { fn: limewash, size: [2, 2] },
  travertine: { fn: travertine, size: [1.2, 1.2] },
  rattan: { fn: rattan, size: [0.12, 0.12] },
  oak_white: { fn: WOODS.oak_white, size: [1, 1] },
  walnut: { fn: WOODS.walnut, size: [1, 1] },
  oak_brown: { fn: WOODS.oak_brown, size: [1, 1] },
  brick_red: { fn: () => brickWhite('brick_red', '#cfc6b8', '#a8634a', 1.6), size: [1, 1] },
  marble: { fn: () => marbleCanvas('white', {}), size: [1.2, 1.2] },
  stone_dark: { fn: () => marbleCanvas('dark', { base: '#2c2c2d', vein: '#6d6d6e', seed: 8, dark: true }), size: [1.2, 1.2] },
  brick_white: { fn: () => brickWhite(), size: [1, 1] },
  floor_oak: { fn: () => planks('oak', WOODS.oak_natural, ['rgba(255,240,215,0.06)', 'rgba(140,100,60,0.08)', 'rgba(255,255,255,0.04)', 'rgba(100,70,40,0.04)']), size: [2, 2] },
  floor_oak_artisan: { fn: () => planks('artisan', WOODS.oak_artisan, ['rgba(255,230,200,0.06)', 'rgba(110,70,35,0.10)', 'rgba(255,255,255,0.03)', 'rgba(70,45,25,0.08)']), size: [2, 2] },
  floor_greyoak: { fn: () => planks('greyoak', WOODS.oak_grey, ['rgba(255,255,255,0.06)', 'rgba(60,60,60,0.06)', 'rgba(255,255,255,0.02)']), size: [2, 2] },
  floor_herring: { fn: () => herringbone(), size: [1.2, 1.2] },
  floor_herring_dark: { fn: () => herringbone('herring_dark', WOODS.oak_smoked), size: [1.2, 1.2] },
  floor_herring_white: { fn: () => herringbone('herring_white', WOODS.oak_white), size: [1.2, 1.2] },
  floor_whiteoak: { fn: () => planks('whiteoak', WOODS.oak_white, ['rgba(255,255,255,0.06)', 'rgba(140,120,90,0.06)', 'rgba(255,250,240,0.04)']), size: [2, 2] },
  floor_walnut: { fn: () => planks('walnut', WOODS.walnut, ['rgba(255,220,180,0.05)', 'rgba(40,20,10,0.10)', 'rgba(255,255,255,0.03)', 'rgba(60,35,20,0.06)']), size: [2, 2] },
  floor_tiles_concrete: { fn: () => tilesCanvas('fconcrete', { w: 1024, h: 1024, cols: 2, rows: 2, color: '#a4a29e', grout: '#8f8d89', groutPx: 3, noise: 0.12, seed: 14 }), size: [2.4, 2.4] },
  floor_tiles_beige: { fn: () => tilesCanvas('fbeige', { w: 1024, h: 512, color: '#d4c8b5', grout: '#bdb2a1', noise: 0.05, seed: 15 }), size: [2.4, 1.2] },
  tiles_wall_beige: { fn: () => tilesCanvas('wbeige', { w: 512, h: 1024, cols: 2, rows: 2, color: '#d7cbb8', grout: '#c2b7a5', groutPx: 3, noise: 0.05, seed: 16 }), size: [1.2, 2.4] },
  tiles_zellige_green: { fn: () => tilesCanvas('zellige', { w: 512, h: 512, cols: 6, rows: 6, color: '#4e6a5b', grout: '#cfcac0', groutPx: 3, noise: 0.25, seed: 17, gloss: true, vary: 0.18 }), size: [0.6, 0.6] },
  floor_concrete: { fn: () => concreteCanvas('floor', { base: '#bdbab5', seed: 29, pores: 600, contrast: 0.8 }), size: [2, 2] },
  floor_tiles_grey: { fn: () => tilesCanvas('fgrey', { color: '#a7a8a9', grout: '#8e8f91', noise: 0.06, seed: 3 }), size: [1.2, 1.2] },
  floor_tiles_light: { fn: () => tilesCanvas('flight', { w: 1024, h: 512, color: '#dedcd7', grout: '#c9c7c2', noise: 0.05, seed: 4 }), size: [2.4, 1.2] },
  floor_tiles_black: { fn: () => tilesCanvas('fblack', { color: '#3b3c3e', grout: '#2a2a2b', noise: 0.08, seed: 6 }), size: [1.2, 1.2] },
  floor_terrazzo: { fn: terrazzo, size: [1, 1] },
  tiles_wall_white: { fn: () => tilesCanvas('wwhite', { cols: 2, rows: 4, color: '#f3f3f2', grout: '#d9d9d7', offset: 0.5, groutPx: 3, noise: 0.02, seed: 9, gloss: true }), size: [1.2, 1.2] },
  tiles_wall_grey: { fn: () => tilesCanvas('wgrey', { w: 512, h: 1024, cols: 2, rows: 2, color: '#d0d0cd', grout: '#b9b9b6', groutPx: 3, noise: 0.05, seed: 10 }), size: [1.2, 2.4] },
  tiles_wall_graphite: { fn: () => tilesCanvas('wgraph', { w: 512, h: 1024, cols: 2, rows: 2, color: '#4b4c4e', grout: '#3a3a3c', groutPx: 3, noise: 0.08, seed: 11 }), size: [1.2, 2.4] },
  tiles_hex_black: { fn: hexTiles, size: [0.6, 0.6 * (443 / 512)] },
};

export function texCanvas(name) {
  const t = TEX[name];
  return t ? t.fn() : null;
}

// Wzory dla planu 2D (małe, półprzezroczyste)
export function floorPattern2D(ctx, floorId, color) {
  const key = 'p2d:' + floorId + color;
  const c = memo(key, () => {
    const isTile = floorId.startsWith('tiles') || floorId === 'terrazzo';
    const isHerring = floorId.startsWith('herringbone');
    const isConcrete = floorId === 'microcement';
    const S = isTile ? 60 : isHerring ? 40 : 120;
    const cc = cv(S, isTile ? S : isHerring ? 40 : 120);
    const x = cc.getContext('2d');
    x.fillStyle = color;
    x.fillRect(0, 0, cc.width, cc.height);
    x.strokeStyle = shade(color, -0.12);
    x.lineWidth = 1;
    if (isTile) {
      x.strokeRect(0.5, 0.5, S - 1, S - 1);
    } else if (isHerring) {
      x.beginPath();
      for (let i = -40; i < 80; i += 10) {
        x.moveTo(i, 0);
        x.lineTo(i + 20, 20);
        x.lineTo(i, 40);
      }
      x.stroke();
    } else if (!isConcrete) {
      for (let r = 0; r < 6; r++) {
        x.beginPath();
        x.moveTo(0, r * 20 + 0.5);
        x.lineTo(S, r * 20 + 0.5);
        x.stroke();
        const off = ((r * 37) % 100) + 10;
        x.beginPath();
        x.moveTo(off + 0.5, r * 20);
        x.lineTo(off + 0.5, r * 20 + 20);
        x.stroke();
      }
    }
    return cc;
  });
  return ctx.createPattern(c, 'repeat');
}
