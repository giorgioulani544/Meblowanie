// Wspólne kontrolki interfejsu: pola liczbowe, listy wyboru, próbki kolorów, zdjęcia produktów, ikony stanu.

import { h, add } from './util.js';
import { MATS, FLOORS, FINISHES } from './materials.js';
import { texCanvas, TEX } from './textures.js';
import { drawThumb } from './symbols2d.js';
import { productImg } from './products.js';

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

// ---- zdjęcie produktu (z serwera sklepu) albo symbol z rzutu, gdy zdjęcia nie ma lub się nie wczyta
export function productPhoto(prod, item, size = 'xs', cls = 'pphoto') {
  const box = h('span', { class: cls });
  const fallback = () => {
    if (prod?.t === 'tv' || item?.type === 'tv') {
      box.classList.add('tvpic');
      box.replaceChildren(tvPicture(prod?.inch || item?.params?.inch || 65, prod?.amb || 3, size !== 'xxs'));
      return;
    }
    box.classList.add('sym');
    if (!item) return;
    const cv = h('canvas', { width: 120, height: 120 });
    try {
      drawThumb(cv, item);
    } catch (e) {
      return;
    }
    box.replaceChildren(cv);
  };
  const src = productImg(prod);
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
