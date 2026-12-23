// Wymiary mieszkania: pomiary po odbiorze, przestawianie mebli razem ze ścianami i wykrywanie ustawień „na styk”.
// Czyste funkcje – używa ich interfejs, galeria układów, analiza i testy.

import { LAYOUTS, LAYOUT_ID, wallIsHoriz, wallStart, wallLen } from './layouts.js';
import { product } from './products.js';
import { distToPolyEdges, pointInPoly, rectPoly, itemAABB, clamp, clone } from './util.js';

const TOL = 1.5; // tyle luzu liczy się jeszcze jako „styka się”
const LINK = 5; // meble bliżej siebie niż 5 cm (np. stolik nocny i łóżko) przesuwają się razem
const FREE = new Set(['rug', 'floorzone', 'pendant', 'curtain', 'blind', 'tracklight', 'walllamp']);
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
// blenda docinana na wymiar: przy zmianie ścian zmienia szerokość, zamiast przepychać szafki
const isFiller = (it) => it.partOf === 'panel';
// szafka narożna z blatem dłuższym niż korpus: gdy brakuje miejsca, blat skraca się od strony ściany
const trimOf = (it) => (it.params?.trim ? { full: product(it.prod)?.w || it.w, by: it.params.trim } : null);
const sideways = (it) => Math.abs(Math.sin(((it.rot || 0) * Math.PI) / 180)) > 0.5;

// ------------------------------------------------------------------ pomiary po odbiorze
// Odległości, które da się zmierzyć w gotowym mieszkaniu: między licami ścian a i b (x – w poprzek rzutu, y – wzdłuż).
export const MEASURES = [
  { id: 'bed.w', axis: 'x', a: 'lewa', b: 'syp', n: 'Sypialnia, szerokość', d: 'od ściany z łóżkiem do ścianki salonu' },
  { id: 'bed.d', axis: 'y', a: 'ele', b: 'lazN', n: 'Sypialnia, długość', d: 'od ściany z oknem do ściany z szafą' },
  { id: 'living.w', axis: 'x', a: 'syp', b: 'prawa', n: 'Salon, szerokość', d: 'od ścianki sypialni do ściany z TV' },
  { id: 'living.d', axis: 'y', a: 'ele', b: 'salS', n: 'Salon, długość', d: 'od okna balkonowego do ścianki przedpokoju' },
  { id: 'kitchen.d', axis: 'y', a: 'ele', b: 'kuchS', n: 'Salon z kuchnią', d: 'wzdłuż ściany z TV: od okna do ściany za zlewem' },
  { id: 'kitchen.w', axis: 'x', a: 'kuchW', b: 'prawa', n: 'Kuchnia, szerokość', d: 'wnęka na szafki od ściany do ściany' },
  { id: 'hall.w', axis: 'x', a: 'lazE', b: 'kuchW', n: 'Przedpokój, szerokość', d: 'od ścianki łazienki do ścianki kuchni' },
  { id: 'hall.d', axis: 'y', a: 'salS', b: 'kor', n: 'Przedpokój, długość', d: 'od drzwi salonu do drzwi wejściowych' },
  { id: 'bath.w', axis: 'x', a: 'lewa', b: 'lazE', n: 'Łazienka, szerokość', d: 'od ściany z wanną do ściany z drzwiami' },
  { id: 'bath.d', axis: 'y', a: 'lazN', b: 'stelaz', n: 'Łazienka, długość', d: 'od ściany z pralką do ścianki za WC' },
];
// ściany w jednej linii przesuwają się razem; „lewa” i „ele” są punktem odniesienia
const LINES = { x: [['syp'], ['lazE'], ['kuchW'], ['prawa']], y: [['lazN', 'salS'], ['kuchS'], ['kor'], ['stelaz', 'szacht']] };
const wallOf = (L, id) => L.walls.find((w) => w.id === id);
const span = (w, axis) => (axis === 'x' ? [w.x, w.x + w.w] : [w.y, w.y + w.h]);
const gap = (L, m) => {
  const a = wallOf(L, m.a), b = wallOf(L, m.b);
  return a && b ? span(b, m.axis)[0] - span(a, m.axis)[1] : null;
};
export const measureValue = (L, m) => (gap(L, m) === null ? null : r1(gap(L, m)));

// Układ po wpisaniu pomiarów { id: cm }. Czego nie zmierzono, zostaje jak w projekcie, a gdy pomiary
// nie zgadzają się ze sobą, różnica rozkłada się po równo (metoda najmniejszych kwadratów).
export function applyMeasures(L, values) {
  const L0 = LAYOUTS[LAYOUT_ID];
  const by = new Map();
  for (const axis of ['x', 'y']) {
    const lines = LINES[axis].filter((l) => l.every((id) => wallOf(L, id)));
    const n = lines.length, no = (id) => lines.findIndex((l) => l.includes(id));
    const A = lines.map((_, i) => lines.map((__, k) => (i === k ? 1e-7 : 0))), B = new Array(n).fill(0);
    for (const m of MEASURES) {
      const now = m.axis === axis ? gap(L, m) : null;
      if (now === null) continue;
      const w = values[m.id] > 0 ? 1 : 1e-3, diff = (values[m.id] > 0 ? values[m.id] : gap(L0, m)) - now;
      const c = [[no(m.a), -1], [no(m.b), 1]].filter(([k]) => k >= 0);
      for (const [i, p] of c) {
        B[i] += w * p * diff;
        for (const [k, q] of c) A[i][k] += w * p * q;
      }
    }
    // eliminacja Gaussa
    for (let c = 0; c < n; c++) {
      const top = A.slice(c).reduce((a, r, k) => (Math.abs(r[c]) > Math.abs(A[a][c]) ? c + k : a), c);
      [A[c], A[top]] = [A[top], A[c]];
      [B[c], B[top]] = [B[top], B[c]];
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const f = A[r][c] / A[c][c];
        for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
        B[r] -= f * B[c];
      }
    }
    lines.forEach((l, i) => l.forEach((id) => by.set(id, B[i] / A[i][i])));
  }
  const N = shiftWalls(L, by);
  N.measured = Object.fromEntries(Object.entries(values).filter(([, v]) => v > 0));
  return N;
}

// ------------------------------------------------------------------ przesuwanie ścian
// Nowy układ, w którym ściany z mapy `by` (id → cm) przesunęły się prostopadle do siebie. Końce ścian prostopadłych,
// narożniki pokoi, zabudowy i gniazdka idą za nimi; okna i drzwi zostają tam, gdzie były.
export function shiftWalls(L, by) {
  const N = clone(L);
  const EPS = 0.6;
  for (const [id, d] of by) {
    const w = wallOf(L, id);
    if (!w || Math.abs(d) < 1e-6) continue;
    const hz = wallIsHoriz(w), n = hz ? 'y' : 'x', t = hz ? 'x' : 'y';
    const faces = span(w, n), [from, to] = span(w, t);
    const along = (a, b) => Math.max(a, from) - Math.min(b, to) <= 1;
    // zabudowa przyklejona do ściany konstrukcyjnej zmienia grubość, a nie miejsce
    const live = faces.filter((f, i) => !(w.hide && L.walls.some((q) => !q.hide && wallIsHoriz(q) === hz && Math.abs(span(q, n)[1 - i] - f) < EPS && along(...span(q, t)))));
    const hit = (c, e = EPS) => live.some((f) => Math.abs(f - c) < e);
    const grow = (q, k, v) => {
      const s = n === 'x' ? 'w' : 'h';
      if (k === 0) q[n] += v;
      q[s] += k === 0 ? -v : v;
    };
    L.walls.forEach((o, i) => {
      const q = N.walls[i];
      if (o.id === id) span(o, n).forEach((c, k) => hit(c) && grow(q, k, d));
      else if (!by.get(o.id) || wallIsHoriz(o) !== hz) {
        // koniec ściany prostopadłej albo tył zabudowy, która stoi przy tej ścianie
        if ((wallIsHoriz(o) !== hz || o.hide) && along(...span(o, t))) span(o, n).forEach((c, k) => hit(c) && grow(q, k, d));
      } else if (o.hide && along(...span(o, t))) span(o, n).forEach((c, k) => k === 1 && hit(c) && grow(q, k, d));
    });
    const c = n === 'x' ? 0 : 1;
    L.rooms.forEach((r, i) => {
      const moved = r.poly.map((v) => hit(v[c]) && v[1 - c] > from - 1 && v[1 - c] < to + 1);
      // krawędź prosta zostaje prosta: gdy ruszył się jeden jej koniec, rusza się i drugi
      for (let again = true; again; ) {
        again = false;
        r.poly.forEach((v, k) => {
          const q = (k + 1) % r.poly.length;
          if (Math.abs(v[c] - r.poly[q][c]) < EPS && moved[k] !== moved[q]) moved[k] = moved[q] = again = true;
        });
      }
      moved.forEach((m, k) => m && (N.rooms[i].poly[k][c] += d));
    });
    (L.elec || []).forEach((e, i) => {
      if ((n === 'x' ? e.nx : e.ny) && e[t] > from - 1 && e[t] < to + 1 && hit(e[n], 2)) N.elec[i][n] += d;
    });
  }
  for (const w of N.walls) for (const k of ['x', 'y', 'w', 'h']) w[k] = r2(w[k]);
  for (const r of N.rooms) r.poly = r.poly.map(([x, y]) => [r2(x), r2(y)]);
  for (const e of N.elec || []) Object.assign(e, { x: r1(e.x), y: r1(e.y) });
  for (const o of N.openings) {
    const w0 = wallOf(L, o.wall), w1 = wallOf(N, o.wall);
    if (w0 && w1) o.off = r2(clamp(wallStart(w0) + o.off - wallStart(w1), 0, Math.max(0, wallLen(w1) - o.len)));
  }
  // wanna, prysznic, WC i umywalka z projektu
  if (N.fixed) N.fixed = moveItems(L, N, L.fixed);
  for (const [k, alt] of Object.entries(L.bathAlt || {})) N.bathAlt[k] = moveItems(L, N, [alt])[0];
  return N;
}
// Ściany, które tworzą z podaną jedną prostą linię (np. łazienka i przedpokój od strony pokoi).
function lineOf(L, id) {
  const w = wallOf(L, id), hz = wallIsHoriz(w), n = hz ? 'y' : 'x', t = hz ? 'x' : 'y';
  return L.walls.filter((q) => q.id === id || (wallIsHoriz(q) === hz && !q.hide && !w.hide
    && span(q, n).some((c, k) => Math.abs(c - span(w, n)[k]) < 0.6) && Math.min(Math.abs(span(q, t)[0] - span(w, t)[1]), Math.abs(span(w, t)[0] - span(q, t)[1])) < 1)).map((q) => q.id);
}
// Przesunięcie jednej ściany w projekcie razem z meblami. L0 i items0 – stan sprzed przeciągania.
export function pushWall(p, id, delta, L0 = p.layout, items0 = p.items) {
  const N = shiftWalls(L0, new Map(lineOf(L0, id).map((q) => [q, delta])));
  for (const m of MEASURES) if (N.measured?.[m.id] && Math.abs(measureValue(N, m) - N.measured[m.id]) > 0.5) delete N.measured[m.id];
  p.items = moveItems(L0, N, items0);
  p.layout = N;
}

// ------------------------------------------------------------------ meble względem ścian i siebie nawzajem
// Położenie mebli wzdłuż jednej osi: krawędzie a–b, zasięg w poprzek o0–o1, wysokość e0–e1,
// najbliższe ściany (wa, wb) i te same lica w układzie docelowym (wa1, wb1).
function spans(L0, L1, axis, items) {
  const X = axis === 'x';
  const target = new Map(L1.walls.map((w) => [w.id, w]));
  return items.map((it) => {
    const q = itemAABB(it), e0 = it.elev || 0;
    const s = {
      a: X ? q.x0 : q.y0, b: X ? q.x1 : q.y1, o0: X ? q.y0 : q.x0, o1: X ? q.y1 : q.x1, e0, e1: e0 + (it.h || 0),
      fixed: !!it.fixed, free: FREE.has(it.type), filler: isFiller(it), wa: -Infinity, wb: Infinity, wa1: -Infinity, wb1: Infinity,
    };
    for (const w of L0.walls) {
      if (wallIsHoriz(w) === X) continue;
      if (Math.min(s.o1, X ? w.y + w.h : w.x + w.w) - Math.max(s.o0, X ? w.y : w.x) <= 0.5) continue;
      const lo = X ? w.x : w.y, hi = X ? w.x + w.w : w.y + w.h, t = target.get(w.id);
      const hi1 = t ? (X ? t.x + t.w : t.y + t.h) : hi, lo1 = t ? (X ? t.x : t.y) : lo;
      // mebel może stać przy dwóch ścianach w jednej linii – liczy się ta, która po zmianie wystaje bardziej
      if (hi <= s.a + TOL && hi > s.wa - 0.5) Object.assign(s, Math.abs(hi - s.wa) <= 0.5 ? { wa1: Math.max(s.wa1, hi1) } : { wa: hi, wa1: hi1 });
      if (lo >= s.b - TOL && lo < s.wb + 0.5) Object.assign(s, Math.abs(lo - s.wb) <= 0.5 ? { wb1: Math.min(s.wb1, lo1) } : { wb: lo, wb1: lo1 });
    }
    s.atA = s.a - s.wa < TOL;
    s.atB = s.wb - s.b < TOL;
    return s;
  });
}
const sameRow = (A, B) => Math.min(A.o1, B.o1) - Math.max(A.o0, B.o0) > 0.5 && Math.min(A.e1, B.e1) - Math.max(A.e0, B.e0) > 0.5;

// Najmniejsze i największe możliwe położenie krawędzi „a” każdego mebla, gdy sąsiedzi dosuną się do ścian.
// Kolejność mebli bierze się z obecnego ustawienia, a długości (len) mogą być już nowe.
function limits(s, len = s.map((q) => q.b - q.a)) {
  const act = s.map((q, i) => i).filter((i) => !s[i].free && !s[i].filler).sort((i, j) => s[i].a - s[j].a);
  const lo = s.map((q) => q.wa1), hi = s.map((q, i) => q.wb1 - len[i]);
  const before = (i, j) => sameRow(s[i], s[j]) && s[i].b <= s[j].a + TOL;
  act.forEach((j, n) => {
    for (let k = 0; k < n; k++) if (before(act[k], j)) lo[j] = Math.max(lo[j], lo[act[k]] + len[act[k]]);
  });
  for (let n = act.length - 1; n >= 0; n--) {
    const i = act[n];
    for (let k = n + 1; k < act.length; k++) if (before(i, act[k])) hi[i] = Math.min(hi[i], hi[act[k]] - len[i]);
  }
  return { act, lo, hi, before };
}

// Mapa współrzędnych pokoju z układu L0 do L1: odcinkami między narożnikami obrysu.
function polyMap(p0, p1, c) {
  const pts = [...new Map(p0.map((v, i) => [v[c], (p1[i] || v)[c]]))].sort((a, b) => a[0] - b[0]);
  return (v) => {
    if (v <= pts[0][0]) return v - pts[0][0] + pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      const [a, A] = pts[i - 1], [b, B] = pts[i];
      if (v <= b) return A + ((v - a) * (B - A)) / (b - a || 1);
    }
    const [l, M] = pts[pts.length - 1];
    return v - l + M;
  };
}
function roomMaps(L0, L1) {
  const areas = (L) => [...L.rooms.map((r) => ({ id: r.id, poly: r.poly })), ...(L.balconies || []).map((b) => ({ id: b.id, poly: rectPoly(b) }))];
  const A1 = new Map(areas(L1).map((r) => [r.id, r.poly]));
  const A0 = areas(L0).filter((r) => A1.get(r.id)?.length === r.poly.length).map((r) => ({ poly: r.poly, x: polyMap(r.poly, A1.get(r.id), 0), y: polyMap(r.poly, A1.get(r.id), 1) }));
  return (it) => A0.find((r) => pointInPoly(it.x, it.y, r.poly)) || A0.map((r) => ({ r, d: distToPolyEdges(it.x, it.y, r.poly) })).sort((a, b) => a.d - b.d)[0]?.r || { x: (v) => v, y: (v) => v };
}

function shiftAxis(L0, L1, axis, items, mapOf) {
  const s = spans(L0, L1, axis, items);
  // meble, które się stykają albo dzieli je mała szczelina, tworzą grupę i zachowują odstępy
  const par = s.map((_, i) => i);
  const find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
    const A = s[i], B = s[j];
    if (A.free || B.free || A.filler || B.filler || !sameRow(A, B)) continue;
    const gap = Math.max(B.a - A.b, A.a - B.b);
    if (gap > -TOL && gap < LINK) par[find(i)] = find(j);
  }
  const groups = new Map();
  s.forEach((_, i) => groups.set(find(i), [...(groups.get(find(i)) || []), i]));
  const shift = new Array(s.length).fill(0);
  for (const g of groups.values()) {
    const a = Math.min(...g.map((i) => s[i].a)), b = Math.max(...g.map((i) => s[i].b));
    const endA = g.find((i) => s[i].atA && s[i].a - a < TOL), endB = g.find((i) => s[i].atB && b - s[i].b < TOL);
    const big = g.reduce((p, q) => (s[q].b - s[q].a > s[p].b - s[p].a ? q : p)), c = (a + b) / 2;
    const dA = endA === undefined ? 0 : s[endA].wa1 - s[endA].wa, dB = endB === undefined ? 0 : s[endB].wb1 - s[endB].wb;
    let d;
    if (endA !== undefined && endB === undefined) d = dA;
    else if (endB !== undefined && endA === undefined) d = dB;
    else if (endA !== undefined) d = s[endB].fixed && !s[endA].fixed ? dB : s[endA].fixed ? dA : (dA + dB) / 2;
    else d = mapOf(items[big])[axis](c) - c;
    for (const i of g) shift[i] = d;
  }
  // to, co stoi lub wisi nad meblem (telewizor nad szafką, okap nad kuchenką), idzie za nim
  s.forEach((q, i) => {
    if (q.free || q.filler || q.atA || q.atB || groups.get(find(i)).length > 1) return;
    let best = null;
    s.forEach((t, j) => {
      if (j === i || t.free || t.e1 > q.e0 + 1) return;
      const u = Math.min(q.b, t.b) - Math.max(q.a, t.a), v = Math.min(q.o1, t.o1) - Math.max(q.o0, t.o0);
      if (u > 0.6 * Math.min(q.b - q.a, t.b - t.a) && v > 0.4 * Math.min(q.o1 - q.o0, t.o1 - t.o0) && (!best || t.e1 > s[best].e1)) best = j;
    });
    if (best !== null) shift[i] = shift[best];
  });
  // gdy zrobiło się ciaśniej, najpierw znikają szczeliny między meblami, potem skraca się blat narożnika
  const len = s.map((q) => q.b - q.a);
  items.forEach((it, i) => {
    const t = trimOf(it);
    if (!t || sideways(it) === (axis === 'x')) return;
    len[i] = t.full;
    const m = limits(s, len);
    len[i] = t.full - clamp(m.lo[i] - m.hi[i], 0, t.by);
  });
  const { act, lo, hi, before } = limits(s, len);
  const pos = s.map((q, i) => q.a + shift[i] + (q.atB && !q.atA ? q.b - q.a - len[i] : 0));
  const fits = (i) => lo[i] <= hi[i] + 0.1;
  for (const i of act) if (fits(i)) pos[i] = clamp(pos[i], Math.min(lo[i], hi[i]), hi[i]);
  // sąsiedzi nie mogą na siebie zajść: raz od lewej, raz od prawej
  act.forEach((j, n) => {
    for (let k = 0; k < n; k++) if (fits(j) && fits(act[k]) && before(act[k], j)) pos[j] = Math.max(pos[j], pos[act[k]] + len[act[k]]);
  });
  for (let n = act.length - 1; n >= 0; n--) {
    const i = act[n];
    if (fits(i)) pos[i] = Math.min(pos[i], hi[i]);
    for (let k = n + 1; k < act.length; k++) if (fits(i) && fits(act[k]) && before(i, act[k])) pos[i] = Math.min(pos[i], pos[act[k]] - len[i]);
  }
  const out = s.map((q, i) => ({ a: pos[i], b: pos[i] + len[i] }));
  // blendy wypełniają to, co zostało między szafką a ścianą
  s.forEach((q, i) => {
    if (!q.filler) return;
    const near = (edge, at) => act.find((j) => sameRow(q, s[j]) && Math.abs(s[j][edge] - at) < TOL);
    const l = near('b', q.a), r = near('a', q.b);
    const a = l !== undefined ? out[l].b + q.a - s[l].b : q.atA ? q.a + q.wa1 - q.wa : out[i].a;
    const b = r !== undefined ? out[r].a + q.b - s[r].a : q.atB ? q.b + q.wb1 - q.wb : out[i].b;
    out[i] = b - a >= 0.5 ? { a, b } : { a: (a + b) / 2 - 0.25, b: (a + b) / 2 + 0.25 };
  });
  return out;
}

// Meble przeniesione z układu L0 do L1 (ten sam plan, inne wymiary): przy ścianach zostają przy ścianach,
// ciągi szafek idą razem, blendy zmieniają szerokość, reszta przesuwa się proporcjonalnie.
export function moveItems(L0, L1, items) {
  const mapOf = roomMaps(L0, L1);
  const X = shiftAxis(L0, L1, 'x', items, mapOf), Y = shiftAxis(L0, L1, 'y', items, mapOf);
  return items.map((it, i) => {
    const out = { ...it, x: r1((X[i].a + X[i].b) / 2), y: r1((Y[i].a + Y[i].b) / 2) };
    const side = sideways(it);
    if (trimOf(it)) out.w = r1(side ? Y[i].b - Y[i].a : X[i].b - X[i].a);
    if (isFiller(it)) {
      out.w = r1(side ? Y[i].b - Y[i].a : X[i].b - X[i].a);
      out.d = r1(side ? X[i].b - X[i].a : Y[i].b - Y[i].a);
    }
    return out;
  });
}

// Rzędy mebli od ściany do ściany, które mają mniej niż `min` cm zapasu: to trzeba zmierzyć przed zamówieniem.
export function tightFits(L, items, min = 2.5) {
  const out = [];
  const list = items.filter((i) => !i.hidden && i.h > 25);
  for (const axis of ['x', 'y']) {
    const s = spans(L, L, axis, list), { act, lo, hi } = limits(s);
    const left = act.filter((i) => hi[i] - lo[i] < min && !s[i].fixed);
    while (left.length) {
      const row = [left.shift()];
      for (let k = 0; k < row.length; k++) for (let n = left.length - 1; n >= 0; n--) if (sameRow(s[row[k]], s[left[n]])) row.push(left.splice(n, 1)[0]);
      row.sort((i, j) => s[i].a - s[j].a);
      const q = s[row[0]], slack = Math.min(...row.map((i) => hi[i] - lo[i]));
      out.push({ axis, items: row.map((i) => list[i]), slack: r1(slack), space: r1(q.wb - q.wa), len: r1(q.wb - q.wa - slack) });
    }
  }
  return out;
}
