// Sprawdza gotowe układy bez przeglądarki: node tests/uklady.mjs (Node 22 lub nowszy)
// Szuka kolizji mebli, ścian i drzwi oraz błędów z analizy (zasłonięte gniazdka, za wąskie przejścia, TV w złym miejscu).
import { PLANS, ROOM_VARIANTS, buildArrangement, arrangementProject } from '../js/arrangements.js';
import { TVS, PRODUCTS, familyPrice } from '../js/products.js';
import { LOOKS } from '../js/looks.js';
import { collisionsOf } from '../js/collisions.js';
import { analyze } from '../js/analysis.js';
import { MEASURES, measureValue, applyMeasures, moveItems } from '../js/scale.js';
import { freshLayout } from '../js/layouts.js';

const L0 = freshLayout();
let bad = 0;
const group = (name, cases) => {
  const errors = cases.flatMap(([label, layout, items, extras]) => {
    const pairs = [];
    collisionsOf(layout, items, pairs);
    const texts = extras ? analyze({ layout, items, extras, settings: {} }).checks.filter((c) => c.level === 'bad').map((c) => c.text) : [];
    return [...pairs.map((q) => `kolizja: ${q.join(' | ')}`), ...texts].map((t) => `  ${label}: ${t}`);
  });
  bad += errors.length;
  console.log(`${errors.length ? 'ŹLE' : 'OK '} ${name}: ${cases.length} prób, ${errors.length} problemów`);
  errors.slice(0, 20).forEach((e) => console.log(e));
};
const project = (label, id, opts) => {
  const p = arrangementProject(buildArrangement(id, opts));
  return [label, p.layout, p.items, p.extras || []];
};

group('gotowe układy', Object.keys(PLANS).map((id) => project(id, id)));
group('warianty pokoi', Object.entries(ROOM_VARIANTS).flatMap(([room, r]) => Object.keys(r.v).map((v) => project(`${room}/${v}`, 'klasyk', { rooms: { [room]: v } }))));
group('telewizory', Object.keys(PLANS).flatMap((id) => TVS.flatMap((t) => ['stand', 'wall'].map((mount) => project(`${id}, ${t.k}, ${mount}`, id, { tv: t.k, mount })))));

// pomiary po odbiorze: każda odległość o 1 i 3 cm inna niż w projekcie, a potem powrót do wymiarów z projektu
const moved = [];
for (const id of Object.keys(PLANS)) {
  const { items } = buildArrangement(id);
  for (const m of MEASURES) for (const d of [-3, -1, 1, 3]) {
    const L = applyMeasures(L0, { [m.id]: measureValue(L0, m) + d }), J = moveItems(L0, L, items), B = applyMeasures(L, {});
    moved.push([`${id}, ${m.id} ${d > 0 ? '+' : ''}${d} cm`, L, J], [`${id}, ${m.id} i powrót`, B, moveItems(L, B, J)]);
  }
}
group('inne wymiary pokoi', moved);

// dane produktów: wygląd w 3D przypisany do istniejących produktów, sensowne wymiary i ceny klubowe
const gridOk = (g) => (Array.isArray(g)
  ? ['|', '/'].includes(g[0]) && g.length > 1 && typeof g.at(-1) !== 'number' && g.slice(1).every((e, i, a) => (typeof e === 'number' ? e > 0 && typeof a[i + 1] !== 'number' : gridOk(e)))
  : ['d', 'o', 'g', 'm', '_'].includes(g));
const keys = new Set(PRODUCTS.map((p) => p.k));
const data = [
  ...(keys.size < PRODUCTS.length ? ['powtórzony klucz produktu'] : []),
  ...Object.keys(LOOKS).filter((k) => !keys.has(k)).map((k) => `looks.js: nie ma produktu „${k}”`),
  ...Object.entries(LOOKS).filter(([, l]) => l.grid && !gridOk(l.grid)).map(([k]) => `looks.js: błędny podział frontu „${k}”`),
  ...PRODUCTS.filter((p) => !(p.pr > 0) || ['w', 'd', 'h'].some((a) => a in p && !(p[a] > 0))).map((p) => `${p.k}: cena albo wymiar`),
  ...PRODUCTS.filter((p) => p.fam && (!(p.fam[0] < p.pr) || !familyPrice(p, p.fam[1]) || familyPrice(p, '2100-01-01'))).map((p) => `${p.k}: cena IKEA Family`),
];
bad += data.length;
console.log(`${data.length ? 'ŹLE' : 'OK '} dane produktów: ${PRODUCTS.length} produktów, ${data.length} problemów`);
data.slice(0, 20).forEach((e) => console.log('  ' + e));
process.exitCode = bad ? 1 : 0;
