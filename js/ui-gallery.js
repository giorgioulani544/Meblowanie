// „Układy”: karty gotowych układów z cenami, porównanie w tabeli, składanie własnego układu
// oraz podmiana pojedynczych pokoi w bieżącym projekcie.

import { store } from './store.js';
import { LAYOUT_ID } from './layouts.js';
import {
  PALETTES, PLANS, ROOM_VARIANTS, ROOM_KEYS, DEFAULT_PALETTE, buildArrangement, arrangementProject, buildRoom, roomCost, paletteSwatches, fitToLayout, layoutChanged,
} from './arrangements.js';
import { arrangementThumbURL, projectAsArrangement, roomBounds } from './gallery.js';
import { TVS, product } from './products.js';
import { analyze, metrics, tvInfo, itemRoom } from './analysis.js';
import { shoppingTotals } from './shopping.js';
import { h, add, clone, uid, hashStr, fmtMoney } from './util.js';
import { selectOf, segmented, levelIcon, isPhone } from './ui-kit.js';
import { setTv, addProduct, priceDate } from './ui-shop.js';
import { ask } from './host.js';

const G = { view: 'cards', palette: DEFAULT_PALETTE, tv: null, mount: 'stand', plan: 'klasyk', rooms: null, mine: true, keep: true };
const m1 = (cm) => (cm / 100).toFixed(1).replace('.', ',') + ' m';
const plural = (n, a, b, c) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);

// ------------------------------------------------------------------ liczby o układzie (liczone raz)
const factCache = new Map();
const checkCache = new Map();
const remember = (map, key, fn) => {
  if (!map.has(key)) {
    if (map.size > 300) map.clear();
    map.set(key, fn());
  }
  return map.get(key);
};
const facts = (key, p) => remember(factCache, key, () => ({ t: shoppingTotals(p), m: metrics(p) }));
const checks = (key, p) => remember(checkCache, key, () => analyze(p));
const arrangement = (plan, rooms = {}) => buildArrangement(plan, { palette: G.palette, tv: G.tv, mount: G.mount, rooms });

const tvText = (t) => (t ? `${t.inch}" ${t.tv.params?.stand ? 'na szafce' : 'na ścianie'}${t.dist ? `, z ${m1(t.dist)}` : ''}` : 'brak');
const sleepText = (m) => `${m.beds} os.${m.sofaBeds ? ` + ${m.sofaBeds} na sofie lub dostawce` : ''}`;
const tableText = (m) => (m.table ? `${m.table.h > 95 ? 'barowy ' : ''}${Math.round(Math.max(m.table.w, 0))} cm${m.table.ext ? `, po rozłożeniu ${m.table.ext} cm` : ''}` : 'brak');
const chairText = (m) => (m.chairs || m.folding ? `${m.chairs}${m.folding ? ` + ${m.folding} składane` : ''}` : 'brak');

function levelText(A) {
  const parts = [];
  if (A.bad) parts.push([levelIcon('bad'), ` ${A.bad} ${plural(A.bad, 'problem', 'problemy', 'problemów')} `]);
  if (A.warn) parts.push([levelIcon('warn'), ` ${A.warn} ${plural(A.warn, 'uwaga', 'uwagi', 'uwag')} `]);
  if (!parts.length) parts.push([levelIcon('ok'), ' pasuje do gniazdek i przejść']);
  return parts.flat();
}

// ------------------------------------------------------------------ okno „Układy”
export function openGallery(ui, { first = false, view = null, plan = null } = {}) {
  const cur = store.project;
  if (view) G.view = view;
  else if (first) G.view = 'cards';
  if (plan) G.plan = plan;
  if (cur?.settings?.palette && PALETTES[cur.settings.palette] && !G.touched) G.palette = cur.settings.palette;
  const main = h('div', { class: 'gal-main' });
  const strip = h('span', { class: 'pal-strip' });
  const drawStrip = () => strip.replaceChildren(...paletteSwatches(PALETTES[G.palette]).map(([c, t]) => h('i', { style: { background: c }, title: t })));
  drawStrip();
  const intro = first ? h('p', { class: 'gal-intro' }, '10 układów ustawionych pod gniazdka z projektu, z prawdziwymi meblami, cenami i linkami. Wybierz jeden na początek, wszystko zmienisz później.') : null;
  const redraw = () => {
    if (intro) intro.hidden = G.view !== 'cards';
    main.replaceChildren();
    if (G.view === 'cards') drawCards(ui, main, api);
    else if (G.view === 'table') drawTable(ui, main, api);
    else drawMixer(ui, main, api);
  };
  const tvSel = selectOf([['', 'Dobrany do układu'], { group: '65 cali', options: TVS.filter((t) => t.inch === 65).map((t) => [t.k, `${t.model.split('/')[0]} – ${fmtMoney(t.pr)}`]) }, { group: '77 cali', options: TVS.filter((t) => t.inch === 77).map((t) => [t.k, `${t.model.split('/')[0]} – ${fmtMoney(t.pr)}`]) }], G.tv || '', (v) => {
    G.tv = v || null;
    redraw();
  });
  const palSel = selectOf(Object.entries(PALETTES).map(([k, P]) => [k, P.n]), G.palette, (v) => {
    G.palette = v;
    G.touched = true;
    drawStrip();
    redraw();
  });
  const views = segmented([['cards', 'Karty'], ['table', 'Porównanie'], ['mix', 'Złóż własny']], G.view, (v) => {
    G.view = v;
    redraw();
    main.closest('.modal-body')?.scrollTo?.(0, 0);
  });
  // co przenieść z bieżącego projektu do nowego: poprawione wymiary i własne gniazdka
  const own = (cur?.layout?.elec || []).filter((e) => e.custom).length;
  const carry = cur && (layoutChanged(cur.layout) || own);
  const api = {
    close: () => close(),
    redraw,
    toView: (v, planId) => {
      G.view = v;
      if (planId) {
        G.plan = planId;
        G.rooms = null;
      }
      views.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', ['cards', 'table', 'mix'][i] === v));
      redraw();
      main.closest('.modal-body')?.scrollTo?.(0, 0);
    },
    create: (A) => createFrom(ui, A, api, carry && G.keep ? cur.layout : null),
  };
  // na telefonie te trzy pola są zwinięte pod jednym przyciskiem
  const fields = h('div', { class: 'gal-fields' },
    h('label', { class: 'fld' }, h('span', {}, 'Telewizor Philips OLED'), tvSel),
    h('div', { class: 'fld' }, h('span', {}, 'Montaż'), segmented([['stand', 'Na szafce'], ['wall', 'Na ścianie']], G.mount, (v) => {
      G.mount = v;
      redraw();
    }, 'seg sm')),
    h('label', { class: 'fld' }, h('span', {}, 'Kolory ścian i podłóg ', strip), palSel),
  );
  const content = h('div', { class: 'gal' },
    intro,
    h('div', { class: 'gal-bar' },
      views,
      h('button', { class: 'btn gal-more', 'aria-expanded': 'false', onclick: (e) => {
        const on = fields.classList.toggle('open');
        e.currentTarget.setAttribute('aria-expanded', String(on));
      } }, 'Telewizor, montaż i kolory ▾'),
      fields,
    ),
    h('p', { class: 'small muted' }, `Philips nie robi OLED-ów 75", dlatego obok 65" są modele 77". Ceny z ${priceDate}.`),
    carry ? h('label', { class: 'small gal-carry' }, h('input', { type: 'checkbox', checked: G.keep, onchange: (e) => (G.keep = e.target.checked) }), ` W nowym projekcie użyj moich poprawionych wymiarów${own ? ' i własnych gniazdek' : ''} z projektu „${cur.name}”.`) : null,
    main,
    h('div', { class: 'btn-row end' }, h('button', { class: 'btn', onclick: () => api.create(null) }, 'Zacznij od pustego mieszkania')),
  );
  const close = ui.modal(first ? 'Mieszkanie nr 16: wybierz układ' : 'Układy mebli', content, { xwide: true, closable: !first || !!cur });
  redraw();
}

// ------------------------------------------------------------------ karty
function drawCards(ui, main, api) {
  const token = (main._token = {});
  const grid = h('div', { class: 'gal-grid' });
  const jobs = [];
  for (const [id, plan] of Object.entries(PLANS)) {
    const A = arrangement(id);
    const p = arrangementProject(A);
    const { t, m } = facts(A.id, p);
    const status = h('div', { class: 'gal-status small muted' }, 'sprawdzam gniazdka i przejścia…');
    const notes = h('div', {});
    const dt = (a, b) => [h('dt', {}, a), h('dd', {}, b)];
    const card = h('article', { class: 'gal-card' },
      h('button', { class: 'gal-thumb', title: `Utwórz projekt: ${plan.n}`, onclick: () => api.create(A) }, h('img', { alt: `Rzut: ${plan.n}`, src: arrangementThumbURL(A) })),
      h('div', { class: 'gal-info' },
        h('div', { class: 'gal-head' }, h('h3', {}, plan.n), h('b', {}, fmtMoney(t.all))),
        h('p', { class: 'small' }, plan.d),
        h('p', { class: 'small muted' }, 'Dla kogo: ', plan.who, '.'),
        h('dl', { class: 'gal-facts' },
          ...dt('Bez telewizora', fmtMoney(t.noTv)),
          ...dt('Na start', `${fmtMoney(t.start)} (bez TV)`),
          ...dt('Telewizor', `${tvText(m.tv)}, ${fmtMoney(t.tv)}`),
          ...dt('Spanie', sleepText(m)),
          ...dt('Stół', tableText(m)),
          ...dt('Krzesła', chairText(m)),
          ...dt('Biurko', m.desk ? `${m.desk} cm` : 'brak'),
          ...dt('Szafy', m.wardCm ? m1(m.wardCm) : 'brak'),
        ),
        status,
        h('details', { class: 'small' }, h('summary', {}, 'Plusy, minusy i uwagi'),
          h('ul', { class: 'plus' }, ...plan.pros.map((x) => h('li', {}, x))),
          h('ul', { class: 'minus' }, ...plan.cons.map((x) => h('li', {}, x))),
          notes),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn primary', onclick: () => api.create(A) }, 'Urządź tak'),
          h('button', { class: 'btn', title: 'Zmień kuchnię, sypialnię albo inny pokój, zanim utworzysz projekt', onclick: () => api.toView('mix', id) }, 'Zmień pokoje'),
        ),
      ),
    );
    add(grid, card);
    jobs.push(() => {
      const R = checks(A.id, p);
      status.replaceChildren(...levelText(R));
      notes.replaceChildren(...R.checks.filter((c) => c.level === 'bad' || c.level === 'warn').map((c) => h('p', {}, levelIcon(c.level), ' ', c.text)));
    });
  }
  add(main, grid);
  runJobs(main, token, jobs);
}
// ciężkie obliczenia po kolei, żeby okno otwierało się od razu
function runJobs(root, token, jobs) {
  const step = () => {
    if (root._token !== token || !root.isConnected) return;
    const j = jobs.shift();
    if (!j) return;
    j();
    setTimeout(step, 0);
  };
  setTimeout(step, 30);
}

// ------------------------------------------------------------------ porównanie
function drawTable(ui, main, api) {
  const token = (main._token = {});
  const cols = [];
  if (G.mine) {
    for (const p of store.projects.slice(0, 6)) {
      const q = p.id === store.project?.id ? store.project : p;
      cols.push({ key: `p|${q.id}|${q.updatedAt}|${q.items.length}`, n: q.name, mine: true, p: q, A: projectAsArrangement(q), id: q.id });
    }
  }
  for (const [id, plan] of Object.entries(PLANS)) {
    const A = arrangement(id);
    cols.push({ key: A.id, n: plan.n, A, p: arrangementProject(A) });
  }
  for (const c of cols) Object.assign(c, facts(c.key, c.p));
  const room = (c, id) => c.t.byRoom.find((r) => r.id === id)?.total || 0;
  const zl = (v) => (v ? fmtMoney(v) : '–');
  // [nazwa, tekst, liczba do porównania, 'min' | 'max' | null]
  const rows = [
    ['Pieniądze'],
    ['Razem', (c) => zl(c.t.all), (c) => c.t.all, 'min'],
    ['Telewizor', (c) => zl(c.t.tv), (c) => c.t.tv, null],
    ['Bez telewizora', (c) => zl(c.t.noTv), (c) => c.t.noTv, 'min'],
    ['Na start, bez TV', (c) => zl(c.t.start), (c) => c.t.start, 'min'],
    ...['living', 'kitchen', 'bed', 'hall', 'bath', 'balcony'].map((id) => [id === 'living' ? 'Salon z TV' : ROOM_VARIANTS[id].n, (c) => zl(room(c, id)), (c) => room(c, id), 'min']),
    ['Wygoda'],
    ['Ekran', (c) => (c.m.tv ? `${c.m.tv.inch}"` : 'brak'), null, null],
    ['Odległość od sofy', (c) => (c.m.tv?.dist ? m1(c.m.tv.dist) : '–'), null, null],
    ['Kąt widzenia ekranu', (c) => (c.m.tv?.angle ? `${Math.round(c.m.tv.angle)}°` : '–'), (c) => (c.m.tv?.angle && c.m.tv.angle <= 40 ? c.m.tv.angle : 0), 'max'],
    ['Miejsca przed TV', (c) => c.m.seats || '–', (c) => c.m.seats, 'max'],
    ['Stół', (c) => tableText(c.m), (c) => (c.m.table ? c.m.table.ext || c.m.table.w : 0), 'max'],
    ['Krzesła', (c) => chairText(c.m), (c) => c.m.chairs + c.m.folding, 'max'],
    ['Miejsca do spania', (c) => sleepText(c.m), (c) => c.m.beds + c.m.sofaBeds, 'max'],
    ['Biurko', (c) => (c.m.desk ? `${c.m.desk} cm` : 'brak'), (c) => c.m.desk, 'max'],
    ['Szafy', (c) => (c.m.wardCm ? m1(c.m.wardCm) : 'brak'), (c) => c.m.wardCm, 'max'],
    ['Schowki razem', (c) => `${c.m.storage.toFixed(1).replace('.', ',')} m³`, (c) => c.m.storage, 'max'],
    ['Blat w kuchni', (c) => (c.m.counter ? `${Math.round(c.m.counter)} cm` : '–'), (c) => c.m.counter, 'max'],
    ['Dopasowanie do mieszkania'],
    ['Najwęższe przejście', (c) => (c.a ? `${Math.min(...c.a.passages.map((q) => q.w))} cm` : '…'), (c) => (c.a ? Math.min(...c.a.passages.map((q) => q.w)) : null), 'max', true],
    ['Gniazdka i przejścia', (c) => (c.a ? levelText(c.a) : '…'), (c) => (c.a ? c.a.bad * 10 + c.a.warn : null), 'min', true],
  ];
  const lazy = [];
  const tbl = h('table', { class: 'cmp' });
  // miniatury przewijają się razem z tabelą, nazwy z przyciskami zostają na górze
  add(tbl, h('thead', {},
    h('tr', { class: 'pics' }, h('td', {}), ...cols.map((c) => h('td', { class: c.mine ? 'mine' : '' }, h('img', { alt: '', src: arrangementThumbURL(c.A, 132, 154) })))),
    h('tr', {}, h('th', { scope: 'col' }, 'Układ'), ...cols.map((c) => h('th', { scope: 'col', class: c.mine ? 'mine' : '' },
      h('div', {}, c.n), c.mine ? h('small', { class: 'muted' }, c.id === store.project?.id ? 'otwarty projekt' : 'Twój projekt') : null,
      h('button', { class: 'btn sm' + (c.mine ? '' : ' primary'), disabled: c.id && c.id === store.project?.id, onclick: async () => {
        if (!c.mine) return api.create(c.A);
        api.close();
        await store.openProject(c.id);
      } }, c.mine ? 'Otwórz' : 'Urządź tak'))))));
  const tb = h('tbody', {});
  for (const [name, text, num, dir, isLazy] of rows) {
    if (!text) {
      add(tb, h('tr', { class: 'sec' }, h('th', { scope: 'rowgroup', colspan: cols.length + 1 }, h('span', {}, name))));
      continue;
    }
    const cells = cols.map(() => h('td', {}));
    const fill = () => {
      const vals = num ? cols.map(num) : [];
      const ok = vals.filter((v) => v !== null && (dir !== 'min' || v > 0 || name === 'Gniazdka i przejścia'));
      const best = dir && ok.length ? Math[dir](...ok) : null;
      cols.forEach((c, i) => {
        const v = text(c);
        cells[i].replaceChildren(...[v].flat());
        cells[i].className = best !== null && vals[i] === best && ok.filter((x) => x === best).length <= cols.length / 2 ? 'best' : '';
      });
    };
    fill();
    if (isLazy) lazy.push(fill);
    add(tb, h('tr', {}, h('th', { scope: 'row' }, name), ...cells));
  }
  add(tbl, tb);
  add(main,
    h('div', { class: 'row cmp-top' }, h('span', { class: 'small muted' }, 'Pogrubione na niebieskim tle: najlepszy wynik w wierszu. Kino domowe to kąt ok. 30°, do zwykłego oglądania wystarcza 20–25°.'),
      store.projects.length ? h('label', { class: 'small' }, h('input', { type: 'checkbox', checked: G.mine, onchange: (e) => {
        G.mine = e.target.checked;
        api.redraw();
      } }), ' pokaż też moje projekty') : null),
    h('div', { class: 'cmp-wrap', tabindex: 0 }, tbl),
  );
  runJobs(main, token, [...cols.map((c) => () => {
    c.a = checks(c.key, c.p);
  }), () => lazy.forEach((f) => f())]);
}

// ------------------------------------------------------------------ własny układ z gotowych pokoi
function drawMixer(ui, main, api) {
  const token = (main._token = {});
  const base = PLANS[G.plan] ? G.plan : 'klasyk';
  if (!G.rooms) G.rooms = { ...PLANS[base].rooms };
  const A = arrangement(base, G.rooms);
  const p = arrangementProject(A);
  const { t, m } = facts(A.id, p);
  const status = h('div', { class: 'checks-list small' }, h('span', { class: 'muted' }, 'sprawdzam gniazdka i przejścia…'));
  const again = () => {
    main.replaceChildren();
    drawMixer(ui, main, api);
  };
  const nearest = Object.keys(PLANS).find((k) => ROOM_KEYS.every((r) => PLANS[k].rooms[r] === G.rooms[r]));
  const dt = (a, b) => [h('dt', {}, a), h('dd', {}, b)];
  add(main, h('div', { class: 'mix' },
    h('div', { class: 'mix-pic' }, h('img', { alt: 'Rzut złożonego układu', src: arrangementThumbURL(A, 720, 840) })),
    h('div', { class: 'mix-form' },
      h('p', { class: 'small muted' }, 'Wybierz osobno każdy pokój. Wszystkie warianty są ustawione pod te same gniazdka, więc można je łączyć dowolnie.'),
      h('label', { class: 'fld' }, h('span', {}, 'Zacznij od układu'), selectOf(Object.entries(PLANS).map(([k, P]) => [k, P.n]), base, (v) => {
        G.plan = v;
        G.rooms = { ...PLANS[v].rooms };
        again();
      })),
      ...ROOM_KEYS.map((r) => h('label', { class: 'fld' }, h('span', {}, ROOM_VARIANTS[r].n), selectOf(Object.entries(ROOM_VARIANTS[r].v).map(([k, v]) => [k, `${v.n} – ${fmtMoney(roomCost(r, k))}`]), G.rooms[r], (v) => {
        G.rooms = { ...G.rooms, [r]: v };
        again();
      }))),
      h('p', { class: 'small muted' }, 'Cena salonu jest bez telewizora.'),
      h('div', { class: 'sum' },
        h('div', { class: 'sum-main' }, h('span', {}, 'Razem'), h('b', {}, fmtMoney(t.all))),
        h('dl', { class: 'gal-facts' }, ...dt('Bez telewizora', fmtMoney(t.noTv)), ...dt('Na start', `${fmtMoney(t.start)} (bez TV)`), ...dt('Telewizor', `${tvText(m.tv)}, ${fmtMoney(t.tv)}`), ...dt('Spanie', sleepText(m)), ...dt('Stół', tableText(m)), ...dt('Krzesła', chairText(m)), ...dt('Biurko', m.desk ? `${m.desk} cm` : 'brak'), ...dt('Szafy', m1(m.wardCm))),
        status),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn primary', onclick: () => api.create({ ...A, name: nearest ? PLANS[nearest].n : 'Mój układ' }) }, 'Utwórz projekt'),
        store.project ? h('button', { class: 'btn', title: 'Podmień meble we wszystkich pokojach otwartego projektu', onclick: () => {
          api.close();
          swapRooms(ui, G.rooms, { tv: G.tv, mount: G.mount });
        } }, 'Podmień w otwartym projekcie') : null,
      ),
    ),
  ));
  runJobs(main, token, [() => {
    const R = checks(A.id, p);
    const list = R.checks.filter((c) => c.level === 'bad' || c.level === 'warn');
    status.replaceChildren(h('div', {}, ...levelText(R)), ...list.map((c) => h('p', {}, levelIcon(c.level), ' ', c.text)));
  }]);
}

// ------------------------------------------------------------------ utworzenie projektu
function uniqueName(base) {
  const names = new Set(store.projects.map((p) => p.name));
  if (!names.has(base)) return base;
  let i = 2;
  while (names.has(`${base} ${i}`)) i++;
  return `${base} ${i}`;
}
async function createFrom(ui, A, api, layout) {
  api.close();
  const preset = A && layout ? { ...A, items: fitToLayout(A.items, layout) } : A;
  await store.createProject({ name: uniqueName(A ? A.name : 'Puste mieszkanie'), preset, layout });
  ui.plan.fit();
  ui.view3d.resetCamera?.();
  if (ui.view === '2d' && !isPhone()) ui.setView('split');
  ui.toast(A ? 'Gotowe. Kliknij mebel, aby zobaczyć cenę, link i zamienniki.' : 'Puste mieszkanie gotowe. Meble dodasz z zakładki „Meble”.');
}

// ------------------------------------------------------------------ podmiana pokoi w otwartym projekcie
export function swapRooms(ui, changes, { tv, mount } = {}) {
  let kept = 0;
  store.change((p) => {
    const L = p.layout;
    for (const [room, variant] of Object.entries(changes)) {
      const mix = p.settings.mix || {};
      const o = { tv: tv !== undefined ? tv : mix.tv || null, mount: mount || mix.mount || 'stand' };
      const mine = (i) => !i.fixed && itemRoom(L, i) === room;
      kept += p.items.filter((i) => mine(i) && (i.locked || i.bought)).length;
      p.items = p.items.filter((i) => !mine(i) || i.locked || i.bought);
      p.extras = (p.extras || []).filter((x) => x.room !== room || x.own || x.bought);
      const r = buildRoom(room, variant, o);
      p.items.push(...fitToLayout(r.items, L).map((i) => ({ ...clone(i), id: uid('i') })));
      p.extras.push(...r.extras.map((x) => ({ ...clone(x), id: uid('x') })));
      p.settings.mix = { ...mix, tv: o.tv, mount: o.mount, rooms: { ...(mix.rooms || {}), [room]: variant } };
    }
  });
  store.select([]);
  const n = Object.keys(changes);
  const what = n.length === 1 ? `${ROOM_VARIANTS[n[0]].n}: ${ROOM_VARIANTS[n[0]].v[changes[n[0]]].n}.` : 'Podmieniono pokoje.';
  ui.toast(what + (kept ? ` Zostawiłem ${kept} ${plural(kept, 'rzecz kupioną lub zablokowaną', 'rzeczy kupione lub zablokowane', 'rzeczy kupionych lub zablokowanych')}, sprawdź, czy się nie dublują.` : ' Cofniesz strzałką ↶.'));
}

// Część „Gotowe pokoje” w zakładce „Meble”
export function renderRooms(ui, body) {
  const p = store.project;
  const L = p.layout;
  const mix = p.settings.mix || {};
  const cur = mix.rooms || {};
  const look = projectAsArrangement(p);
  const sig = hashStr(JSON.stringify([look.floors, look.finishes]));
  add(body, h('p', { class: 'muted small' }, 'Kliknięcie wariantu podmienia cały pokój razem z listą zakupów. Rzeczy oznaczone jako kupione albo zablokowane zostają.'));

  // telewizor
  const t = tvInfo(p)[0] || null;
  const tv = t?.tv || null;
  const dist = t?.dist;
  add(body,
    h('h3', {}, 'Telewizor Philips OLED'),
    h('div', { class: 'tv-list' }, ...TVS.map((m) => {
      const ang = dist ? Math.round((2 * Math.atan((m.inch * 2.54 * 0.8716) / 2 / dist) * 180) / Math.PI) : null;
      return h('button', { class: 'tv-opt' + (tv?.prod === m.k ? ' on' : ''), onclick: () => (tv ? setTv(ui, tv, m.k, !!tv.params?.stand) : addProduct(ui, m.k)) },
        h('b', {}, `${m.inch}"`), h('span', {}, m.model.split('/')[0], h('small', { class: 'muted' }, `Ambilight ${m.amb}-str., ${m.hz} Hz${ang ? `, z sofy ${ang}°` : ''}`)), h('span', {}, fmtMoney(m.pr)));
    })),
    tv ? h('div', { class: 'row' }, h('span', {}, 'Montaż'), segmented([['stand', 'Na szafce'], ['wall', 'Na ścianie']], tv.params?.stand ? 'stand' : 'wall', (v) => (product(tv.prod) ? setTv(ui, tv, tv.prod, v === 'stand') : null), 'seg sm')) : null,
    dist ? h('p', { class: 'small muted' }, `Od sofy do ekranu jest ${m1(dist)}. Kąt ok. 30° daje wrażenie kina, 20–25° wystarcza na co dzień.`) : null,
  );
  for (const room of ROOM_KEYS) {
    const R = ROOM_VARIANTS[room];
    const b = roomBounds(L, room);
    const w = 260, hh = Math.round(Math.max(110, Math.min(300, (w * (b.y1 - b.y0)) / (b.x1 - b.x0))));
    add(body, h('h3', {}, R.n), h('div', { class: 'cards rooms' }, ...Object.entries(R.v).map(([k, v]) => {
      const img = h('img', { alt: '', loading: 'lazy' });
      const A = { id: `room|${room}|${k}|${sig}|${mix.tv || ''}|${mix.mount || ''}`, layoutId: LAYOUT_ID, layout: L, fixedItems: look.fixedItems, floors: look.floors, finishes: look.finishes, items: fitToLayout(buildRoom(room, k, { tv: mix.tv || null, mount: mix.mount || 'stand' }).items, L), settings: {} };
      img.src = arrangementThumbURL(A, w, hh, { bounds: b, pad: 2 });
      const on = cur[room] === k;
      return h('button', { class: 'card' + (on ? ' on' : ''), title: on ? 'Wstaw ten wariant od nowa' : 'Podmień pokój', onclick: async () => {
        if (on && !(await ask(`Ustawić pokój „${R.n}” od nowa według tego wariantu?`, { ok: 'Ustaw' }))) return;
        swapRooms(ui, { [room]: k });
      } }, img, h('span', { class: 'card-name' }, v.n), h('span', { class: 'card-dims' }, `${fmtMoney(roomCost(room, k))}${room === 'living' ? ' bez TV' : ''}${on ? ' · wybrany' : ''}`));
    })));
  }
}
