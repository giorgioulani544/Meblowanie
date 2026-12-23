// Wspólne kontrolki interfejsu: pola liczbowe, listy wyboru, próbki kolorów, zdjęcia produktów, ikony stanu.

import { h, add } from './util.js';
import { MATS, FLOORS, FINISHES } from './materials.js';
import { texCanvas, TEX } from './textures.js';
import { drawThumb } from './symbols2d.js';
import { productImg, itemFromProduct } from './products.js';
import { embedded } from './host.js';

export const $ = (s, el = document) => el.querySelector(s);
export const isPhone = () => window.innerWidth < 900;

export function fmtHour(hh) {
  const m = Math.round((hh % 1) * 60);
  return `${Math.floor(hh)}:${String(m).padStart(2, '0')}`;
}
export function fmtNum(v) {
  if (v === undefined || v === null || v === '') return '';
  return String(Math.round(v * 10) / 10);
}
export function numInput(val, onCommit, opts = {}) {
  const inp = h('input', { type: 'number', class: opts.class || 'num', step: opts.step || 1, min: opts.min, value: fmtNum(val), disabled: opts.disabled, title: opts.title, 'aria-label': opts.title, placeholder: opts.placeholder });
  inp.addEventListener('change', () => {
    const v = parseFloat(String(inp.value).replace(',', '.'));
    if (Number.isFinite(v)) onCommit(v);
  });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') inp.blur();
    e.stopPropagation();
  });
  return inp;
}
// options: [[wartość, etykieta] | { group, options }]
export function selectOf(options, cur, onChange, attrs = {}) {
  const s = h('select', { ...attrs, onchange: (e) => onChange(e.target.value) });
  const opt = ([v, l]) => h('option', { value: v, selected: String(v) === String(cur) }, l);
  for (const o of options) add(s, Array.isArray(o) ? opt(o) : h('optgroup', { label: o.group }, ...o.options.map(opt)));
  return s;
}
export function segmented(options, cur, onChange, cls = 'seg') {
  const el = h('div', { class: cls, role: 'group' });
  const btns = options.map(([v, l, title]) => h('button', { type: 'button', title, 'aria-pressed': String(v === cur), class: v === cur ? 'on' : '', onclick: () => {
    for (const b of btns) {
      const on = b === btns[options.findIndex((o) => o[0] === v)];
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    }
    onChange(v);
  } }, l));
  add(el, ...btns);
  return el;
}

// ---- stan sprawdzenia: znak + słowo, nie sam kolor
export const LEVELS = { ok: ['✓', 'W porządku'], info: ['i', 'Informacja'], warn: ['!', 'Uwaga'], bad: ['✕', 'Problem'] };
export function levelIcon(level) {
  const [g, t] = LEVELS[level] || LEVELS.info;
  return h('span', { class: 'lvl ' + level, title: t, role: 'img', 'aria-label': t }, g);
}

// ---- telewizor od przodu, w proporcji do przekątnej, z poświatą Ambilight (3 boki albo dookoła)
function tvPicture(inch, amb, label) {
  const W = 320, H = 250;
  const cv = h('canvas', { width: W, height: H, 'aria-hidden': 'true' });
  const c = cv.getContext('2d');
  const k = W / 215; // na szerokość obrazka mieści się 215 cm ściany
  const w = inch * 2.54 * 0.8716 * k, hh = inch * 2.54 * 0.4903 * k;
  const x = (W - w) / 2, y = (H - hh) / 2 - 6;
  c.fillStyle = '#efede8';
  c.fillRect(0, 0, W, H);
  const glow = (col, gx, gy, gw, gh) => {
    c.save();
    c.shadowColor = col;
    c.shadowBlur = 46;
    c.fillStyle = col;
    for (let i = 0; i < 2; i++) c.fillRect(gx, gy, gw, gh);
    c.restore();
  };
  glow('#ff9a4a', x, y + 8, 18, hh - 16);
  glow('#4b8bff', x + w - 18, y + 8, 18, hh - 16);
  glow('#c86bd8', x + 10, y, w - 20, 18);
  if (amb >= 4) glow('#35c2a8', x + 10, y + hh - 18, w - 20, 18);
  const g = c.createLinearGradient(x, y, x + w, y + hh);
  g.addColorStop(0, '#f08a3c');
  g.addColorStop(0.45, '#7a3a8c');
  g.addColorStop(1, '#16306e');
  c.fillStyle = '#0b0c0e';
  c.fillRect(x, y, w, hh);
  c.fillStyle = g;
  c.fillRect(x + 3, y + 3, w - 6, hh - 6);
  if (label) {
    c.fillStyle = '#fff';
    c.font = '700 46px Inter, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(`${inch}"`, W / 2, y + hh / 2 + 2);
  }
  return cv;
}

// ---- znaki dodatków, które nie mają modelu 3D: [klucze produktów, kontur w polu 24×24]
const EXTRA_SIGNS = [
  [/^mat\d/, 'M3 8h18v8H3zM3 12h18M7.5 8v8M12 8v8M16.5 8v8'],
  [/^(blat|ekbacken)/, 'M2 9.5 6 7h16l-4 2.5zM2 9.5V13h16V9.5M18 13l4-2.5V7'],
  [/^(fyndig|boholmen|kilsviken)$/, 'M3 9h18M5 9v8h14V9M11 9V4h4v2'],
  [/^lagan_b$/, 'M8 20h8M12 20V8.5a4 4 0 0 1 8 0V11M12 14H7'],
  [/^(nozki8|szyna_m)$/, 'M4 5h16v3H4zM8 8v10M16 8v10M6 18h4v2H6zM14 18h4v2h-4z'],
  [/^(cokol|panel_m|front_zm|forsand_d|pax50$)/, 'M6 3h12v18H6zM15 11v3'],
  [/^m_nar_p$/, 'M3 5h18v14H3zM12 5v14M10 11v2M14 11v2'],
  [/^piekarnik/, 'M4 4h16v16H4zM4 8.5h16M7 12h10v5H7zM7.5 6.3h.01M11 6.3h.01'],
  [/^plyta$/, 'M2 7h20v10H2zM5.5 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M14 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0'],
  [/^mikro$/, 'M2 6h20v12H2zM5 9h10v6H5zM18.5 9.5h.01M18.5 12h.01M18.5 14.5h.01'],
  [/^(szyna|hugad)/, 'M2 6h20M6 6v2M10 6v2M14 6v2M18 6v2M5 8c0 5-1 8-1 12M10 8c0 5 1 8 1 12M14 8c0 5-1 8-1 12M19 8c0 5 1 8 1 12'],
  [/^(mittled|led_|pax_led)/, 'M2 9h20v3H2zM5 15l-1 3M10 15v3M14 15v3M19 15l1 3'],
  [/^solarvet$/, 'M2 5c5 6 15 6 20 0M6 11.5a1.5 1.5 0 1 0 .01 0M12 13a1.5 1.5 0 1 0 .01 0M18 11.5a1.5 1.5 0 1 0 .01 0'],
  [/^(runnen|altappen)$/, 'M3 4h18v16H3zM3 9.3h18M3 14.7h18M10 4v5.3M15 9.3v5.4M8 14.7V20'],
  [/^tykarp$/, 'M5 2h14v9H5zM5 13h14v9H5zM3 12h18M12 4.5a2 2 0 1 0 .01 0M12 15.5a2 2 0 1 0 .01 0'],
  [/^mulig$/, 'M3 7h18M3 10h18M3 13h18M6 5v15M18 5v15'],
  [/^koppla/, 'M2 8h14v7H2zM5 11.5h.01M9 11.5h.01M13 11.5h.01M16 11.5c4 0 5 2 5 7'],
  [/^signum$/, 'M3 8v8h18V8M7 16V9M11 16V9M15 16V9M18 16V9'],
  [/^(nymane_b|skurup_b)$/, 'M6 20h8M10 20 7 12l6-6M11.5 4.5 15 8l4-1-6-6z'],
  [/^skubb$/, 'M4 5h16v6H4zM4 13h16v6H4zM10 8h4M10 16h4'],
  [/^antilop$/, 'M8 3v7h9M17 10V7H8M8 10 5 21M16 10l3 11M7 16h10'],
  [/^parawan$/, 'M6 3h12v18H6zM9 9l5-5M9 15l7-8'],
  [/^uchwyt_tv$/, 'M3 4v16M3 12h5M8 6h13v12H8z'],
  [/^soundbar/, 'M2 9.5h20v5H2zM5 12h.01M8 12h.01M16 12h.01M19 12h.01'],
];
const BOX_SIGN = 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8';
function extraSign(key = '') {
  const d = (EXTRA_SIGNS.find(([re]) => re.test(key)) || [0, BOX_SIGN])[1];
  return h('span', { class: 'sign', html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>` });
}

// ---- miniatura 3D powstaje dopiero, gdy jej miejsce zbliża się do ekranu: w katalogu jest ich ponad 250
const onShow = new WeakMap();
let watcher = null;
function whenVisible(el, fn) {
  watcher ||= new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) {
      watcher.unobserve(e.target);
      onShow.get(e.target)?.();
    }
  }, { rootMargin: '250px' });
  onShow.set(el, fn);
  watcher.observe(el);
}

// ---- zdjęcie produktu z serwera sklepu; gdy go nie ma lub się nie wczyta: model 3D, a przy dodatkach znak
export function productPhoto(prod, item, size = 'xs', cls = 'pphoto') {
  const box = h('span', { class: cls });
  const fallback = () => {
    if (prod?.t === 'tv' || item?.type === 'tv') {
      box.classList.add('tvpic');
      box.replaceChildren(tvPicture(prod?.inch || item?.params?.inch || 65, prod?.amb || 3, size !== 'xxs'));
      return;
    }
    box.classList.add('sym');
    const it = item || (prod?.t ? itemFromProduct(prod.k) : null);
    if (!it) {
      box.replaceChildren(extraSign(prod?.k));
      return;
    }
    // zanim powstanie miniatura 3D (albo gdy nie ma WebGL): symbol z rzutu
    const cv = h('canvas', { width: 120, height: 120 });
    try {
      drawThumb(cv, it);
      box.replaceChildren(cv);
    } catch (e) {
      console.warn(e);
    }
    whenVisible(box, () => import('./thumb3d.js').then((m) => m.itemThumb(it)).then((url) => {
      if (!url) return;
      box.classList.add('r3d');
      box.replaceChildren(h('img', { alt: '', src: url }));
    }).catch(console.warn));
  };
  const src = embedded ? null : productImg(prod); // strona w Claude nie wczytuje obrazów z innych serwerów
  if (!src) {
    fallback();
    return box;
  }
  const img = h('img', { alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  img.addEventListener('error', fallback, { once: true });
  img.src = `${src}?f=${size}`;
  add(box, img);
  return box;
}

// ---- próbki materiałów
export function texSwatch(ui, name, fallback) {
  const key = 'tex:' + name;
  if (ui.swatchCache.has(key)) return ui.swatchCache.get(key);
  let url = null;
  try {
    const src = texCanvas(name);
    if (src) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d');
      const s = Math.min(src.width, src.height) / 3;
      ctx.drawImage(src, 0, 0, s, s, 0, 0, 64, 64);
      url = `url(${c.toDataURL('image/jpeg', 0.8)}) center/cover`;
    }
  } catch (e) {
    url = null;
  }
  const v = url || fallback;
  ui.swatchCache.set(key, v);
  return v;
}
export function swatchBg(ui, id) {
  const m = MATS[id];
  if (!m) return '#999';
  if (m.tex && !TEX[m.tex]?.detail) return texSwatch(ui, m.tex, m.c) + ', ' + m.c;
  if (m.tex) return `radial-gradient(circle at 30% 30%, ${m.c}, ${m.c} 40%, rgba(0,0,0,0.12)), ${m.c}`;
  if (m.m >= 0.9) return `linear-gradient(135deg, ${m.c}, #ffffff 45%, ${m.c} 60%, #888)`;
  if (m.o) return `linear-gradient(135deg, ${m.c}aa, #ffffff88)`;
  return m.c;
}
export function finishBg(ui, id) {
  const f = FINISHES[id];
  if (!f) return '#ccc';
  if (f.slats) {
    const c = MATS[f.slats.mat]?.c || f.c;
    const base = MATS[f.slats.mat]?.tex ? texSwatch(ui, MATS[f.slats.mat].tex, c) + ', ' : '';
    return `repeating-linear-gradient(90deg, transparent 0 6px, ${f.slats.back} 6px 9px), ${base}${c}`;
  }
  if (f.tex) return texSwatch(ui, f.tex, f.c) + ', ' + f.c;
  return f.c;
}
export function floorBg(ui, id) {
  const f = FLOORS[id];
  if (!f) return '#ccc';
  return f.tex ? texSwatch(ui, f.tex, f.c) + ', ' + f.c : f.c;
}
