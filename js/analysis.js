// Analiza układu: czy meble pasują do gniazdek, wody i wentylacji, jak daleko jest telewizor,
// czy da się wszędzie przejść. Czyste funkcje – używa ich interfejs, porównanie układów i testy.

import { footprintPolys } from './catalog.js';
import { VENTS, HEAT_GUESS, doorSwing } from './layouts.js';
import { product, packInfo } from './products.js';
import { tightFits } from './scale.js';
import { collisionsOf, NO_COLLIDE } from './collisions.js';
import { pointInPoly, polyBounds, distToPolyEdges, polysOverlap, toWorld, toLocal, rad } from './util.js';

const cm = (v) => `${Math.round(v)} cm`;
const m1 = (v) => (v / 100).toFixed(1).replace('.', ',') + ' m';
const WATER_KITCHEN = [520, 563];
const EASY_MOVE = new Set(['chair', 'stool', 'officechair', 'pouf']);

const polysOf = (it) => footprintPolys(it);
export function distToItem(x, y, it) {
  let d = Infinity;
  for (const p of polysOf(it)) {
    if (pointInPoly(x, y, p)) return 0;
    d = Math.min(d, distToPolyEdges(x, y, p));
  }
  return d;
}
// część mebla o pełnej wysokości: przy łóżku to tylko zagłówek
function tallPolys(it) {
  if (it.type !== 'bed') return polysOf(it);
  const d = 14;
  return [[[-it.w / 2, -it.d / 2], [it.w / 2, -it.d / 2], [it.w / 2, -it.d / 2 + d], [-it.w / 2, -it.d / 2 + d]].map(([x, y]) => toWorld(x, y, it.x, it.y, it.rot || 0))];
}
const roomOf = (L, x, y) => L.rooms.find((r) => pointInPoly(x, y, r.poly)) || null;
export const itemRoom = (L, it) => roomOf(L, it.x, it.y)?.id || (it.y < -20 ? 'balcony' : null);
// czy mebel stoi bezpośrednio przed punktem na ścianie (na wysokości punktu)
export function covers(it, e, h = e.h, tests = [9, 2]) {
  if (NO_COLLIDE.has(it.type) || it.hidden) return false;
  const e0 = it.elev || 0;
  if (e0 > h + 5 || e0 + it.h < h - 3) return false;
  return polysOf(it).some((p) => tests.some((t) => pointInPoly(e.x + e.nx * t, e.y + e.ny * t, p)));
}
// „SÖDERHAMN sofa 2-osobowa z szezlongiem” → „SÖDERHAMN sofa 2-osobowa”
export function shortName(it) {
  if (it.type === 'tv' && it.params?.inch) return `TV ${it.params.inch}"`;
  let n = it.name || '';
  if (n.length <= 26) return n;
  n = n.replace(/,.*$/, '');
  if (n.length <= 28) return n;
  n = n.replace(/\s+(z|ze|na|do|dla|w|i|–|-)\s.*$/i, '');
  const words = n.split(' ');
  while (words.length > 2 && (words.join(' ').length > 36 || /^[\d/.]+$|\//.test(words[words.length - 1]))) words.pop();
  return words.join(' ');
}
const short = shortName;

// ------------------------------------------------------------------ telewizor i sofa
export function tvInfo(p) {
  const tvs = p.items.filter((i) => i.type === 'tv' && !i.hidden);
  const out = [];
  for (const tv of tvs) {
    const rot = rad(tv.rot || 0);
    const n = [-Math.sin(rot), Math.cos(rot)]; // kierunek, w który „patrzy” ekran
    const front = tv.params?.stand ? 2 : tv.d / 2;
    const sx = tv.x + n[0] * front, sy = tv.y + n[1] * front;
    let best = null;
    for (const s of p.items) {
      if (s.type !== 'sofa' && s.type !== 'corner') continue;
      const md = s.type === 'corner' ? s.params?.md || 95 : s.d;
      const [ex, ey] = toWorld(0, -s.d / 2 + md * 0.52, s.x, s.y, s.rot || 0);
      const dist = (ex - sx) * n[0] + (ey - sy) * n[1];
      const side = Math.abs((ex - sx) * -n[1] + (ey - sy) * n[0]);
      if (dist < 60) continue;
      if (!best || dist < best.dist) best = { sofa: s, dist, side };
    }
    const prod = product(tv.prod);
    const inch = tv.params?.inch || prod?.inch || 65;
    const scr = inch * 2.54 * 0.8716;
    const ang = (w, d) => (2 * Math.atan(w / 2 / d) * 180) / Math.PI;
    const bottom = (tv.elev || 0) + (tv.params?.stand ? tv.h - (prod ? prod.h : tv.h * 0.92) : 0);
    out.push({
      tv, inch, sofa: best?.sofa || null, dist: best ? best.dist : null, side: best ? best.side : 0,
      angle: best ? ang(scr, best.dist) : null, angle77: best ? ang(77 * 2.54 * 0.8716, best.dist) : null, angle65: best ? ang(65 * 2.54 * 0.8716, best.dist) : null,
      off: best ? (Math.atan(best.side / best.dist) * 180) / Math.PI : 0, center: Math.round(bottom + (inch * 2.54 * 0.4903) / 2),
    });
  }
  return out;
}

// ------------------------------------------------------------------ przejścia
// Najszersza możliwa droga od drzwi wejściowych do celu: mapa odległości od przeszkód + łączenie komórek od najszerszych.
export function passages(p) {
  const L = p.layout, C = 5;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of L.rooms) for (const [x, y] of r.poly) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  x0 -= C * 2; y0 -= C * 2; x1 += C * 2; y1 += C * 2;
  const W = Math.ceil((x1 - x0) / C), H = Math.ceil((y1 - y0) / C);
  const free = new Uint8Array(W * H);
  const doors = L.openings.filter((o) => o.type === 'door').map((o) => {
    const w = L.walls.find((v) => v.id === o.wall);
    if (!w) return null;
    return w.w >= w.h ? { x0: w.x + o.off, x1: w.x + o.off + o.len, y0: w.y - 1, y1: w.y + w.h + 1 } : { x0: w.x - 1, x1: w.x + w.w + 1, y0: w.y + o.off, y1: w.y + o.off + o.len };
  }).filter(Boolean);
  const obs = p.items.filter((i) => !i.hidden && !NO_COLLIDE.has(i.type) && !EASY_MOVE.has(i.type) && (i.elev || 0) < 185 && (i.elev || 0) + i.h > 12)
    .flatMap((i) => polysOf(i).map((q) => ({ q, b: polyBounds(q) })));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = x0 + (i + 0.5) * C, y = y0 + (j + 0.5) * C;
    let ok = !!roomOf(L, x, y) || doors.some((d) => x > d.x0 && x < d.x1 && y > d.y0 && y < d.y1);
    if (ok && obs.some(({ q, b }) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && pointInPoly(x, y, q))) ok = false;
    free[j * W + i] = ok ? 1 : 0;
  }
  // dokładna transformata odległości (Felzenszwalb), osobno po wierszach i kolumnach
  const INF = 1e9, D = new Float64Array(W * H);
  const edt = (f, n) => {
    const v = new Int32Array(n), z = new Float64Array(n + 1), d = new Float64Array(n);
    let k = 0;
    v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k--;
        s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      d[q] = (q - v[k]) ** 2 + f[v[k]];
    }
    return d;
  };
  for (let i = 0; i < W; i++) {
    const f = new Float64Array(H);
    for (let j = 0; j < H; j++) f[j] = free[j * W + i] ? 1e6 : 0;
    const d = edt(f, H);
    for (let j = 0; j < H; j++) D[j * W + i] = d[j];
  }
  for (let j = 0; j < H; j++) {
    const d = edt(D.slice(j * W, j * W + W), W);
    for (let i = 0; i < W; i++) D[j * W + i] = Math.sqrt(d[i]);
  }
  const idx = [];
  for (let k = 0; k < W * H; k++) if (free[k]) idx.push(k);
  idx.sort((a, b) => D[b] - D[a]);
  const par = new Int32Array(W * H).fill(-1);
  const find = (a) => {
    while (par[a] !== a) {
      par[a] = par[par[a]];
      a = par[a];
    }
    return a;
  };
  const region = (x, y, r) => idx.filter((k) => Math.hypot(x0 + ((k % W) + 0.5) * C - x, y0 + (Math.floor(k / W) + 0.5) * C - y) <= r);
  const start = region(310, 560, 25);
  const targets = [
    { id: 'living', n: 'środek salonu', c: region(480, 262, 45) },
    { id: 'kitchen', n: 'kuchnia', c: region(573, 440, 35) },
    { id: 'balcony', n: 'wyjście na balkon', c: region(552, 48, 30) },
    { id: 'bed', n: 'okno w sypialni', c: region(215, 40, 46) },
    { id: 'ward', n: 'szafa w sypialni', c: region(110, 262, 40) },
    { id: 'bath', n: 'łazienka', c: region(150, 500, 35) },
  ];
  const res = new Map();
  for (const k of idx) {
    par[k] = k;
    const i = k % W, j = Math.floor(k / W);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= W || b >= H) continue;
      const q = b * W + a;
      if (par[q] >= 0) par[find(q)] = find(k);
    }
    const s = start.filter((c) => par[c] >= 0).map(find);
    if (!s.length) continue;
    const set = new Set(s);
    let left = 0;
    for (const t of targets) {
      if (res.has(t.id)) continue;
      if (t.c.some((c) => par[c] >= 0 && set.has(find(c)))) res.set(t.id, Math.min(110, Math.max(0, D[k] * 2 * C - C / 2)));
      else left++;
    }
    if (!left) break;
  }
  return targets.map((t) => ({ id: t.id, n: t.n, w: Math.round(res.get(t.id) || 0) }));
}

// ------------------------------------------------------------------ liczby do porównania układów
export function metrics(p) {
  const L = p.layout;
  const items = p.items.filter((i) => !i.hidden);
  const vol = (i) => (i.w * i.d * i.h) / 1e6;
  const ward = items.filter((i) => i.type === 'wardrobe' && !i.partOf);
  const wardCm = items.filter((i) => i.type === 'wardrobe').reduce((a, i) => a + i.w, 0);
  const boxes = items.filter((i) => ['wardrobe', 'dresser', 'shelf', 'tvstand', 'shoecab', 'nightstand', 'wallshelf'].includes(i.type) || (i.type === 'box' && i.prod));
  let storage = boxes.reduce((a, i) => a + vol(i), 0);
  for (const k of items) {
    if (k.partOf || k.params?.dishwasher || k.params?.oven || k.params?.cooktop) continue;
    if (k.type === 'kbase') storage += vol(k) * (k.params?.sink ? 0.4 : 0.8);
    else if (k.type === 'kwall' && product(k.prod)?.g !== 'hood') storage += vol(k);
  }
  const counter = items.filter((i) => i.type === 'kbase' && !i.params?.cooktop).reduce((a, i) => a + i.w - (i.params?.sink ? 56 : 0), 0);
  for (const b of items) if (b.type === 'bed' && b.params?.storage) storage += (b.params.mw / 100) * 2 * 0.22;
  const chairs = items.filter((i) => (i.type === 'chair' || i.type === 'stool') && itemRoom(L, i) !== 'balcony' && itemRoom(L, i) !== 'bed' && itemRoom(L, i) !== 'hall');
  const folding = (p.extras || []).filter((x) => product(x.prod)?.g === 'chair').reduce((a, x) => a + (x.qty || 1), 0);
  const table = items.filter((i) => i.type === 'table' && itemRoom(L, i) === 'living').map((i) => ({ w: i.w, ext: product(i.prod)?.ext || null, h: i.h, name: i.name }))[0] || null;
  const beds = items.filter((i) => i.type === 'bed').reduce((a, i) => a + (i.params?.mw >= 140 ? 2 : 1), 0);
  const sofaBeds = items.filter((i) => product(i.prod)?.sleep).reduce((a) => a + 2, 0);
  const pull = items.filter((i) => i.prod === 'slakt90').length;
  const seats = items.filter((i) => ['sofa', 'corner', 'armchair'].includes(i.type) && itemRoom(L, i) === 'living').reduce((a, i) => a + (i.type === 'corner' ? 4 : i.type === 'armchair' ? 1 : i.params?.seats || 2), 0);
  const desk = items.filter((i) => i.type === 'desk');
  return { wardCm, wards: ward.length, storage, counter, chairs: chairs.length, folding, table, beds, sofaBeds: sofaBeds + pull, seats, desk: desk.length ? Math.max(...desk.map((d) => d.w)) : 0, tv: tvInfo(p)[0] || null };
}

// ------------------------------------------------------------------ co zmierzyć, zanim się zamówi
// Miejsca, w których o tym, czy mebel wejdzie, decydują centymetry. bad = przy obecnych wymiarach nie wejdzie.
export function measureFirst(p) {
  const L = p.layout;
  const items = p.items.filter((i) => !i.hidden && !i.fixed);
  const out = [];
  const num = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
  const fillers = items.filter((i) => i.partOf === 'panel');
  const kitchen = (its) => its.some((i) => i.type === 'kbase');
  let wall = false;
  for (const t of tightFits(L, items, 6)) {
    const trim = t.items.find((i) => i.params?.trim);
    const what = kitchen(t.items) ? 'Wnęka na szafki kuchenne' : `Miejsce na: ${[...new Set(t.items.map(shortName))].slice(0, 3).join(', ')}`;
    const missing = t.slack < -0.2;
    const text = missing ? `Meble potrzebują ${num(t.len)} cm, a od ściany do ściany jest ${num(t.space)} cm. Trzeba wymienić którąś szafkę na węższą.` : `Meble zajmują ${num(t.len)} cm, od ściany do ściany jest ${num(t.space)} cm.`;
    const prod = trim && product(trim.prod);
    const cut = prod ? prod.w - trim.w : 0;
    const extra = missing ? '' : cut > 0.2 ? ` Blat narożnika trzeba skrócić o ${num(cut)} cm od strony ściany.`
      : trim && t.slack < 2.5 ? ` Jeśli wyjdzie mniej, trzeba skrócić blat szafki narożnej od strony ściany: blat ma ${num(prod.w)} cm, a korpus ${num(prod.w - trim.params.trim - 2)} cm.`
        : kitchen(t.items) && fillers.length ? ' Resztę zamyka blenda docinana po pomiarze.' : '';
    out.push({ title: what, text: text + extra, bad: missing, items: t.items.map((i) => i.id) });
    wall = wall || kitchen(t.items);
  }
  if (!wall && fillers.some((f) => f.w > 20)) out.push({ title: 'Wnęka na szafki kuchenne', text: 'Narożniki zamykają blendy i blat. Docina się je po pomiarze, więc odchyłka kilku centymetrów nie przeszkadza.', items: fillers.map((i) => i.id) });
  // szafę składa się zwykle na leżąco: przy podnoszeniu liczy się przekątna boku
  const high = items.filter((i) => i.type === 'wardrobe' && i.h > 190).map((i) => ({ i, need: Math.ceil(Math.hypot(i.h, i.d)) })).sort((a, b) => b.need - a.need)[0];
  if (high) {
    const ok = high.need <= L.height - 1;
    out.push({ title: 'Wysokość pokoju', text: `„${shortName(high.i)}” ma ${num(high.i.h)} cm. Złożona na leżąco potrzebuje przy podnoszeniu ${high.need} cm, a do sufitu jest ${num(L.height)} cm.${ok ? '' : ' Trzeba ją złożyć na stojąco.'}`, items: [high.i.id] });
  }
  const pack = items.map((i) => ({ i, k: packInfo(product(i.prod)) })).filter((q) => q.k).sort((a, b) => b.k.l * b.k.w - a.k.l * a.k.w)[0];
  if (pack) out.push({ title: 'Winda, klatka i drzwi', text: `Największa paczka to „${shortName(pack.i)}”: ${num(pack.k.l)}×${num(pack.k.w)}×${num(pack.k.h)} cm, ${num(pack.k.kg)} kg. Drzwi w mieszkaniu mają 80 cm, wejściowe 90 cm.`, items: [pack.i.id] });
  return out;
}

// ------------------------------------------------------------------ pełna analiza
// level: ok | info | warn | bad
export function analyze(p) {
  const L = p.layout;
  const items = p.items.filter((i) => !i.hidden);
  const E = L.elec || [];
  const out = [];
  const add = (group, level, text, its = [], elec = []) => out.push({ group, level, text, items: its.filter(Boolean).map((i) => i.id), elec: elec.filter(Boolean).map((e) => e.id) });
  const near = (it, t, room) => E.filter((e) => e.t === t && (!room || e.room === room)).map((e) => ({ e, d: distToItem(e.x, e.y, it) })).sort((a, b) => a.d - b.d)[0] || null;
  const byFor = (f) => E.find((e) => e.for === f);

  // ---- TV
  const tvs = tvInfo(p);
  for (const t of tvs) {
    const { tv } = t;
    const room = itemRoom(L, tv);
    const w = near(tv, 'sock', room), lan = near(tv, 'rj45', room), sat = near(tv, 'sat', room);
    const reach = (q) => (q ? Math.hypot(tv.x - q.e.x, tv.y - q.e.y) : Infinity);
    const far = Math.max(reach(w), reach(lan));
    if (w && lan && far < 110) add('TV', 'ok', `Telewizor wisi/stoi przy swoim gnieździe 230 V, RJ45${sat && reach(sat) < 130 ? ' i antenie' : ''} – kable schowasz za szafką, bez listew.`.replace('wisi/stoi', tv.params?.stand ? 'stoi' : 'wisi'), [tv], [w.e, lan.e, sat && sat.e]);
    else if (w && far < 220) add('TV', 'warn', `Gniazda TV są ${cm(far)} od środka ekranu – potrzebne dłuższe kable i maskownica.`, [tv], [w.e, lan && lan.e]);
    else add('TV', 'bad', 'Telewizor stoi przy ścianie bez gniazda TV i internetu – trzeba by kuć albo prowadzić kable po pokoju.', [tv]);
    if (t.dist) {
      const a = Math.round(t.angle);
      const txt = `${t.inch}" z ${m1(t.dist)}: ekran zajmuje ${a}° pola widzenia (kino domowe: ok. 30°).`;
      if (t.angle < 20) add('TV', 'warn', txt + ` 77" dałby ${Math.round(t.angle77)}°.`, [tv, t.sofa]);
      else if (t.angle < 26.5 && t.inch < 77) add('TV', 'info', txt + ` Do zwykłego oglądania w sam raz, 77" dałby ${Math.round(t.angle77)}°.`, [tv, t.sofa]);
      else if (t.angle > 42) add('TV', 'warn', txt + ' To już bardzo blisko.', [tv, t.sofa]);
      else add('TV', 'ok', txt, [tv, t.sofa]);
      if (t.off > 15) add('TV', 'warn', `Sofa jest przesunięta względem ekranu o ${cm(t.side)} (${Math.round(t.off)}°) – przyda się uchwyt obrotowy.`, [tv, t.sofa]);
    }
    if (!tv.params?.stand) {
      const horiz = Math.abs(Math.sin(rad(tv.rot || 0))) < 0.5;
      const c = horiz ? tv.x : tv.y;
      const lines = E.filter((e) => e.room === room && ['sock', 'rj45', 'sat', 'sw'].includes(e.t) && Math.abs((horiz ? e.y : e.x) - (horiz ? tv.y : tv.x)) < 25 && Math.abs((horiz ? e.x : e.y) - c) < 45);
      if (lines.length) add('TV', 'warn', `Wiercenie pod uchwyt: omiń pasy ±10 cm nad gniazdami (${lines.map((e) => `${Math.round(Math.abs((horiz ? e.x : e.y) - c))} cm ${(horiz ? e.x : e.y) < c ? 'w lewo' : 'w prawo'}`).join(', ')} od środka ekranu) – tam idą przewody. Sprawdź detektorem.`, [tv], lines);
    }
    const cab = items.find((i) => i.type === 'tvstand' && distToItem(tv.x, tv.y, i) === 0);
    const legs = tv.params?.stand ? tv.params.legs || product(tv.prod)?.stand?.legs : 0;
    if (cab && legs) {
      if (legs + 4 > cab.w) add('TV', 'bad', `Nogi telewizora są rozstawione na ${cm(legs)}, a szafka ma ${cm(cab.w)} – nie staną. Powieś telewizor albo wybierz szerszą szafkę lub model 911 (nogi 87 cm).`, [tv, cab]);
      else if (tv.d > cab.d + 2) add('TV', 'warn', `Podstawa telewizora (${cm(tv.d)}) wystaje poza szafkę (${cm(cab.d)}).`, [tv, cab]);
    } else if (!cab && tv.params?.stand) add('TV', 'bad', 'Telewizor na nogach nie stoi na żadnej szafce.', [tv]);
    if (cab && w && covers(cab, w.e)) {
      const [, ly] = toLocal(w.e.x, w.e.y, cab.x, cab.y, cab.rot || 0);
      const gap = -ly - cab.d / 2;
      if (gap < 3) add('TV', 'warn', `Szafka stoi ${cm(Math.max(0, gap))} od ściany, a gniazda są za nią na ${cm(w.e.h)} – odsuń ją o ok. 4 cm, żeby zmieściły się wtyczki.`, [cab], [w.e]);
      else add('TV', 'ok', `Za szafką RTV jest ${cm(gap)} luzu na wtyczki (gniazda są na wysokości ${cm(w.e.h)}).`, [cab], [w.e]);
    }
  }
  if (!tvs.length) add('TV', 'info', 'W tym układzie nie ma telewizora.');

  // ---- kuchnia
  const fridge = items.find((i) => i.type === 'fridge' || (i.type === 'ktall' && /lod/i.test(i.name)));
  const eF = byFor('fridge');
  if (fridge && eF) {
    const d = distToItem(eF.x, eF.y, fridge);
    add('Kuchnia', d < 60 ? 'ok' : d < 150 ? 'warn' : 'bad', d < 60 ? 'Lodówka stoi przy swoim gniazdku (150 cm nad podłogą – odsuń ją ok. 5 cm od ściany).' : `Lodówka jest ${cm(d)} od swojego gniazdka.`, [fridge], [eF]);
  } else if (!fridge) add('Kuchnia', 'warn', 'Brak lodówki w układzie.', [], [eF]);
  const cook = items.find((i) => i.type === 'stove') || items.find((i) => i.params?.cooktop);
  const eH = byFor('stove');
  if (cook && eH) {
    const d = distToItem(eH.x, eH.y, cook);
    add('Kuchnia', d < 45 ? 'ok' : d < 100 ? 'warn' : 'bad', d < 45 ? 'Kuchenka/płyta jest przy wyprowadzeniu siły 400 V.' : `Płyta jest ${cm(d)} od siły 400 V – trzeba by przedłużyć przewód.`, [cook], [eH]);
  } else if (!cook) add('Kuchnia', 'warn', 'Brak kuchenki lub płyty.', [], [eH]);
  const hood = items.find((i) => i.type === 'hood' || product(i.prod)?.g === 'hood');
  const eO = byFor('hood');
  if (hood && cook && eO) {
    const side = Math.hypot(hood.x - cook.x, hood.y - cook.y);
    if (side > 30) add('Kuchnia', 'bad', `Okap nie jest nad płytą (przesunięcie ${cm(side)}).`, [hood, cook]);
    else add('Kuchnia', distToItem(eO.x, eO.y, hood) < 60 ? 'ok' : 'warn', 'Okap jest nad płytą i przy swoim gniazdku (220 cm); rura do kanału w narożniku ma ok. 1,2 m.', [hood], [eO]);
  }
  const dw = items.find((i) => i.params?.dishwasher);
  const sink = items.find((i) => i.params?.sink);
  const eD = byFor('dishwasher');
  if (dw) {
    const d = eD ? distToItem(eD.x, eD.y, dw) : 999;
    const s = sink ? Math.hypot(dw.x - sink.x, dw.y - sink.y) : 999;
    const ok = d < 130 && s < 130;
    add('Kuchnia', ok ? 'ok' : d < 200 ? 'warn' : 'bad', ok ? `Zmywarka: ${cm(d)} do gniazdka, zaraz przy zlewie (dopływ i odpływ z syfonu).` : `Zmywarka: ${cm(d)} do gniazdka, ${cm(s)} do zlewu – sprawdź długość węży i przewodu (zwykle 1,5 m).`, [dw, sink], [eD]);
  }
  if (sink) {
    const d = distToItem(WATER_KITCHEN[0], WATER_KITCHEN[1], sink);
    add('Kuchnia', d < 35 ? 'ok' : d < 100 ? 'warn' : 'bad', d < 35 ? 'Zlew stoi przy wyprowadzeniu wody.' : `Zlew jest ${cm(d)} od wyprowadzenia wody z projektu.`, [sink]);
  } else if (items.some((i) => i.type === 'kbase')) add('Kuchnia', 'warn', 'Brak szafki pod zlew.');

  // ---- łazienka
  const washer = items.find((i) => i.type === 'washer');
  const eW = byFor('washer');
  if (washer && eW) {
    const d = distToItem(eW.x, eW.y, washer);
    add('Łazienka', d < 100 ? 'ok' : 'warn', d < 100 ? 'Pralka stoi pod swoim gniazdkiem (130 cm) i przy podejściach wody.' : `Pralka jest ${cm(d)} od swojego gniazdka.`, [washer], [eW]);
  }

  // ---- sypialnia
  for (const bed of items.filter((i) => i.type === 'bed')) {
    const socks = E.filter((e) => e.t === 'sock' && e.room === itemRoom(L, bed));
    const side = (lx) => {
      const [x, y] = toWorld(lx, -bed.d / 2, bed.x, bed.y, bed.rot || 0);
      return socks.map((e) => ({ e, d: Math.hypot(e.x - x, e.y - y), c: items.find((i) => i !== bed && covers(i, e)), b: covers(bed, e, e.h, [4]) })).sort((a, b) => a.d - b.d)[0];
    };
    const a = side(-bed.w / 2), b = side(bed.w / 2);
    const good = [a, b].filter((q) => q && q.d < 75 && !q.b);
    const two = new Set(good.map((q) => q.e.id)).size;
    const nameSide = (q) => (q.c ? `za meblem „${short(q.c)}”` : 'wolne');
    if (bed.params?.mw >= 140 && two === 2) add('Sypialnia', 'ok', `Gniazdko po obu stronach łóżka (${[...new Set(good.map(nameSide))].join(', ')}).`, [bed], good.map((q) => q.e));
    else if (good.length) add('Sypialnia', bed.params?.mw >= 140 ? 'info' : 'ok', bed.params?.mw >= 140 ? 'Gniazdko jest tylko z jednej strony łóżka.' : 'Gniazdko jest przy łóżku.', [bed], good.map((q) => q.e));
    else add('Sypialnia', 'warn', 'Przy łóżku nie ma wolnego gniazdka – łóżko je zasłania albo jest za daleko.', [bed]);
  }
  for (const w of items.filter((i) => i.type === 'wardrobe')) {
    const need = w.params?.sliding ? 55 : Math.min(60, w.w / (w.params?.doors || 2) + 8);
    const front = [[-w.w / 2 + 3, w.d / 2 + 1], [w.w / 2 - 3, w.d / 2 + 1], [w.w / 2 - 3, w.d / 2 + need], [-w.w / 2 + 3, w.d / 2 + need]].map(([x, y]) => toWorld(x, y, w.x, w.y, w.rot || 0));
    const bad = items.find((i) => i !== w && !NO_COLLIDE.has(i.type) && !EASY_MOVE.has(i.type) && (i.elev || 0) < 120 && i.h > 12 && polysOf(i).some((q) => polysOverlap(q, front, 1) > 0));
    if (bad) add('Przejścia', 'warn', `Przed szafą „${short(w)}” jest mniej niż ${cm(need)} – przeszkadza „${short(bad)}”.`, [w, bad]);
    if ((w.elev || 0) + w.h > L.height - 5) add('Uwagi', 'bad', `„${short(w)}” jest za wysoka: ${cm(w.h)}, a sufit jest na ${cm(L.height)}.`, [w]);
  }

  // ---- okno w sypialni otwiera się do środka
  for (const o of L.openings.filter((q) => q.type === 'window' && !q.fixed && q.sill > 0)) {
    const w = L.walls.find((v) => v.id === o.wall);
    const z = [[w.x + o.off, 1], [w.x + o.off + o.len, 1], [w.x + o.off + o.len, 60], [w.x + o.off, 60]];
    const bad = items.find((i) => !NO_COLLIDE.has(i.type) && !EASY_MOVE.has(i.type) && (i.elev || 0) + i.h > o.sill + 4 && (i.elev || 0) < o.sill + o.ht && tallPolys(i).some((q) => polysOverlap(q, z, 1) > 0));
    if (bad) add('Uwagi', 'warn', `„${short(bad)}” (${cm((bad.elev || 0) + bad.h)}) wystaje ponad parapet (${cm(o.sill)}) i utrudni otwieranie okna.`, [bad]);
  }
  for (const g of HEAT_GUESS) {
    const z = [[g.x, g.y], [g.x + g.w, g.y], [g.x + g.w, g.y + g.h], [g.x, g.y + g.h]];
    const bad = items.find((i) => !NO_COLLIDE.has(i.type) && (i.elev || 0) < 50 && polysOf(i).some((q) => polysOverlap(q, z, 0.5) > 0));
    if (bad) add('Uwagi', p.settings?.heat ? 'warn' : 'info', `Rysunku ogrzewania nie było w dokumentach. Jeśli pod oknem będzie grzejnik, „${short(bad)}” trzeba odsunąć o ok. 12 cm.`, [bad]);
  }

  // ---- dywan pod skrzydłem drzwi balkonowych
  for (const o of L.openings.filter((q) => q.type === 'balcony')) {
    const sw = doorSwing(L, o);
    const bad = sw && items.find((i) => i.type === 'rug' && polysOf(i).some((q) => polysOverlap(q, sw.poly, 2) > 0));
    if (bad) add('Uwagi', 'info', `„${short(bad)}” leży w miejscu, gdzie otwierają się drzwi balkonowe – przesuń go albo wybierz bardzo niski dywan.`, [bad]);
  }

  // ---- praca
  for (const d of items.filter((i) => i.type === 'desk')) {
    const room = itemRoom(L, d);
    const s = near(d, 'sock', room), r = near(d, 'rj45', room);
    if (s) add('Praca', s.d < 60 ? 'ok' : s.d < 160 ? 'info' : 'warn', s.d < 60 ? 'Biurko ma gniazdko 230 V tuż obok.' : `Najbliższe gniazdko jest ${cm(s.d)} od biurka – potrzebna listwa ${s.d < 130 ? '1,5–2 m' : '3 m'}.`, [d], [s.e]);
    else add('Praca', 'warn', 'W tym pokoju nie ma gniazdka dla biurka.', [d]);
    if (r) add('Praca', r.d < 160 ? 'ok' : 'info', r.d < 160 ? `Internet po kablu: gniazdo RJ45 jest ${cm(r.d)} od biurka.` : 'Biurko daleko od RJ45 – internet przez Wi-Fi (router przy gnieździe za TV).', [d], [r.e]);
    else add('Praca', 'info', 'W tym pokoju nie ma RJ45 – internet przez Wi-Fi.', [d]);
  }

  // ---- tablica, łączniki, wentylacja
  const tm = E.find((e) => e.t === 'board');
  if (tm) {
    const z = [[tm.x - tm.w / 2, tm.y - 60], [tm.x + tm.w / 2, tm.y - 60], [tm.x + tm.w / 2, tm.y - 1], [tm.x - tm.w / 2, tm.y - 1]];
    const bad = items.find((i) => !NO_COLLIDE.has(i.type) && polysOf(i).some((q) => polysOverlap(q, z, 1) > 0));
    add('Instalacje', bad ? 'bad' : 'ok', bad ? `„${short(bad)}” zasłania tablicę bezpieczników – musi być do niej dostęp.` : 'Tablica bezpieczników w przedpokoju jest odsłonięta.', [bad], [tm]);
  }
  for (const e of E.filter((q) => q.t === 'sw')) {
    const bad = items.find((i) => covers(i, e));
    if (bad) add('Instalacje', 'bad', `„${short(bad)}” zasłania łącznik: ${e.name.replace('Łącznik światła – ', '')}.`, [bad], [e]);
  }
  for (const v of VENTS) {
    const e = { x: v.x + v.w / 2, y: v.y, nx: 0, ny: -1, h: 240 };
    const bad = items.find((i) => i.type !== 'hood' && covers(i, e, 240));
    if (bad) add('Instalacje', 'warn', `„${short(bad)}” zasłania: ${v.n.toLowerCase()} – zostaw nad meblem szczelinę albo obniż go.`, [bad]);
  }
  const hidden = E.filter((e) => e.t === 'sock' && e.h < 60 && !['tv', 'dishwasher'].includes(e.for)).map((e) => ({ e, i: items.find((q) => covers(q, e) && !['desk', 'table', 'nightstand', 'chair'].includes(q.type)) })).filter((q) => q.i);
  for (const { e, i } of hidden) add('Instalacje', 'info', `${e.name}: zasłania je „${short(i)}” – podłącz listwę, zanim dosuniesz mebel.`, [i], [e]);
  add('Instalacje', 'info', 'W salonie są tylko dwa punkty 230 V (za sofą i za TV), w przedpokoju żaden – zaplanuj listwę 5–6 gniazd z zabezpieczeniem przy TV.', [], E.filter((e) => e.room === 'living' && e.t === 'sock'));
  const drill = items.filter((i) => ['kwall', 'mirror', 'wallshelf', 'picture', 'wallpanel'].includes(i.type) && (i.elev || 0) + i.h > 100).map((i) => {
    const horiz = Math.abs(Math.sin(rad(i.rot || 0))) < 0.5;
    const e = E.filter((q) => ['sock', 'sw', 'hob3', 'rj45', 'sat'].includes(q.t) && Math.abs(horiz ? q.y - i.y : q.x - i.x) < i.d / 2 + 6 && Math.abs(horiz ? q.x - i.x : q.y - i.y) < i.w / 2 + 6 && (i.elev || 0) + i.h > q.h);
    return e.length ? { i, e } : null;
  }).filter(Boolean);
  if (drill.length) add('Instalacje', 'info', `Przy wieszaniu (${[...new Set(drill.map((q) => short(q.i)))].slice(0, 4).join(', ')}) nie wierć w pionie nad gniazdkami i łącznikami (±10 cm) ani 15–45 cm pod sufitem.`, drill.map((q) => q.i), [...new Set(drill.flatMap((q) => q.e))]);

  // ---- przejścia
  const pass = passages(p);
  const min = pass.reduce((a, b) => (b.w < a.w ? b : a));
  const tight = pass.filter((q) => q.w < 50);
  if (min.w >= 65) add('Przejścia', 'ok', `Wszędzie przejdziesz wygodnie; najwęższe miejsce ma ok. ${cm(min.w)} (${min.n}).`);
  else if (min.w >= 50) add('Przejścia', 'info', `Najwęższe przejście: ${min.n}, ok. ${cm(min.w)} – jedna osoba przejdzie, dalej jest szerzej.`);
  for (const q of tight) add('Przejścia', q.w < 40 ? 'bad' : 'warn', q.w ? `Wąsko: ${q.n} – przejście ok. ${cm(q.w)}.` : `Nie ma przejścia: ${q.n}.`);
  for (const t of measureFirst(p).filter((q) => q.bad)) add('Uwagi', 'bad', `${t.title}: ${t.text}`, items.filter((i) => t.items.includes(i.id)));
  const col = collisionsOf(L, items);
  if (col.size) add('Uwagi', 'bad', `Kolizje mebli: ${col.size} – popraw ustawienie (czerwone obrysy na rzucie).`, items.filter((i) => col.has(i.id)));
  return { checks: out, passages: pass, tv: tvs[0] || null, bad: out.filter((c) => c.level === 'bad').length, warn: out.filter((c) => c.level === 'warn').length, ok: out.filter((c) => c.level === 'ok').length };
}
