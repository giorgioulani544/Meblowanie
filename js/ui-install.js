// Zakładka „Instalacje”: warstwy na rzucie, sprawdzenie układu względem gniazdek i przejść, lista punktów,
// własne punkty, widok ścian, wiercenie i lista na odbiór mieszkania.

import { store } from './store.js';
import { db } from './db.js';
import { ELEC, WALL_ELEC, drawElecSymbol, elecWhere } from './installations.js';
import { analyze, covers } from './analysis.js';
import { wallFaces, faceOfPoint, faceOfItem, drawElevation, faceView } from './elevation.js';
import { faceLabel } from './faces.js';
import { h, add, uid } from './util.js';
import { numInput, selectOf, levelIcon, isPhone } from './ui-kit.js';

// ------------------------------------------------------------------ analiza (liczona raz na stan projektu)
let cache = { key: '', val: null };
export function currentAnalysis() {
  const p = store.project;
  const key = JSON.stringify([p.items, p.layout, p.settings.heat, (p.extras || []).length]);
  if (cache.key !== key) cache = { key, val: analyze(p) };
  return cache.val;
}
const FOR = {
  tv: 'telewizor', bed: 'łóżko (lampka, ładowarka)', fridge: 'lodówka', stove: 'kuchenka lub płyta', hood: 'okap', dishwasher: 'zmywarka', washer: 'pralka', counter: 'sprzęty na blacie',
};
const plural = (n, a, b, c) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);

export function symbolIcon(e, size = 24) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const cv = h('canvas', { width: size * dpr, height: size * dpr, style: { width: size + 'px', height: size + 'px' }, class: 'elec-ico', 'aria-hidden': 'true' });
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.translate(size / 2, size / 2);
  drawElecSymbol(ctx, e, size * 0.34);
  return cv;
}

// ------------------------------------------------------------------ zakładka
export function renderInstallTab(ui, body) {
  const p = store.project;
  const L = p.layout;
  const P = ui.plan;

  // warstwy
  const layer = (key, label) => h('label', { class: 'row chk' }, h('span', {}, label), h('input', { type: 'checkbox', checked: !!P.opts[key], onchange: (e) => {
    P.opts[key] = e.target.checked;
    ui.syncPlanToggles();
    P.render();
  } }));
  add(body,
    h('h3', { class: 'first' }, 'Pokaż na rzucie'),
    layer('elec', 'Gniazdka, łączniki, lampy'),
    layer('cables', 'Trasy przewodów (orientacyjne)'),
    layer('pipes', 'Rury z wodą i wentylacja'),
    h('label', { class: 'row chk' }, h('span', {}, 'Grzejniki pod oknami w 3D (przypuszczenie)'), h('input', { type: 'checkbox', checked: !!p.settings.heat, onchange: (e) => store.change(() => (p.settings.heat = e.target.checked)) })),
    h('p', { class: 'muted small' }, 'Punkty i wysokości pochodzą z rysunku instalacji elektrycznej, rury z rysunku wod.-kan. Rysunku ogrzewania nie było w dokumentach.'),
  );

  // sprawdzenie układu
  const A = currentAnalysis();
  const bad = A.checks.filter((c) => c.level === 'bad');
  const warn = A.checks.filter((c) => c.level === 'warn');
  const info = A.checks.filter((c) => c.level === 'info');
  const ok = A.checks.filter((c) => c.level === 'ok');
  add(body,
    h('h3', {}, 'Czy ten układ pasuje'),
    h('div', { class: 'lvl-sum' }, ...[['bad', bad.length], ['warn', warn.length], ['info', info.length], ['ok', ok.length]].filter(([k, n]) => n || k === 'ok').map(([k, n]) => h('span', {}, levelIcon(k), ` ${n} ${{ bad: plural(n, 'problem', 'problemy', 'problemów'), warn: plural(n, 'uwaga', 'uwagi', 'uwag'), info: plural(n, 'informacja', 'informacje', 'informacji'), ok: 'w porządku' }[k]}`))),
    h('div', { class: 'checks-list' }, ...[...bad, ...warn].map((c) => checkRow(ui, c))),
    ...(bad.length || warn.length ? [] : [h('p', { class: 'small' }, 'Nic nie wymaga poprawy.')]),
    fold(ui, 'info', `Warto wiedzieć (${info.length})`, info.map((c) => checkRow(ui, c))),
    fold(ui, 'ok', `W porządku (${ok.length})`, ok.map((c) => checkRow(ui, c))),
    h('p', { class: 'muted small' }, 'Kliknij pozycję, aby podświetlić jej meble i gniazdka na rzucie.'),
  );

  // widok ścian
  add(body,
    h('h3', {}, 'Ściany z gniazdkami'),
    h('p', { class: 'small muted' }, 'Ściana widziana z pokoju: gniazdka na swojej wysokości, meble, które je zasłaniają, i pasy z przewodami.'),
    h('div', { class: 'btn-row' }, ...[['prawa:W:living', 'TV'], ['syp:E:living', 'Sofa'], ['lewa:E:bed', 'Łóżko'], ['prawa:W:kitchen', 'Kuchnia']].map(([k, l]) => h('button', { class: 'btn sm', onclick: () => openWalls(ui, k) }, l)), h('button', { class: 'btn sm', onclick: () => openWalls(ui) }, 'Wszystkie…')),
  );

  // punkty
  add(body, h('h3', {}, 'Punkty w mieszkaniu'));
  for (const r of L.rooms) {
    const list = (L.elec || []).filter((e) => e.room === r.id);
    if (!list.length) continue;
    const socks = list.filter((e) => e.t === 'sock').length;
    add(body, fold(ui, 'pts-' + r.id, `${r.name}: ${list.length} ${plural(list.length, 'punkt', 'punkty', 'punktów')}, w tym ${socks} × 230 V`, list.map((e) => pointRow(ui, e)), list.some((e) => store.other?.kind === 'elec' && store.other.id === e.id)));
  }

  // własne punkty
  const placing = (t, l) => h('button', { class: 'btn sm' + (P.placing === t ? ' on' : ''), onclick: () => {
    P.placing = P.placing === t ? null : t;
    if (P.placing) {
      ui.toast('Kliknij ścianę na rzucie w miejscu nowego punktu.');
      if (isPhone()) {
        document.body.classList.remove('show-side');
        if (ui.view === '3d') ui.setView('2d');
      } else if (ui.view === '3d') ui.setView('split');
    }
    ui.renderSidebar();
  } }, l);
  add(body,
    h('h3', {}, 'Dodaj własny punkt'),
    h('p', { class: 'small muted' }, 'Zaplanuj gniazdko, którego brakuje. To plan do rozmowy z elektrykiem i SIM, a nie część projektu.'),
    h('div', { class: 'btn-row' }, placing('sock', '+ Gniazdko'), placing('rj45', '+ Internet'), placing('sw', '+ Łącznik')),
  );

  // wiercenie
  add(body,
    h('h3', {}, 'Zanim zaczniesz wiercić'),
    h('ul', { class: 'tips' },
      h('li', {}, 'Nie wierć w pionie nad i pod gniazdkami i łącznikami (±10 cm) ani w pasie 15–45 cm pod sufitem.'),
      h('li', {}, 'Nie wierć w podłodze: w wylewce idzie woda do kuchni i łazienki (włącz warstwę „Rury”).'),
      h('li', {}, 'Rozkład tras jest orientacyjny. Każde miejsce sprawdź detektorem przewodów.'),
      h('li', {}, 'Kucie, przesuwanie gniazdek i zmiany w łazience uzgodnij z SIM na piśmie, bo zwykle trzeba mieć zgodę.'),
    ),
  );
  add(body, h('h3', {}, 'Na odbiór mieszkania'), handover(ui));
}

function fold(ui, key, title, rows, forceOpen = false) {
  if (!rows.length) return null;
  ui.folds = ui.folds || new Set();
  const d = h('details', { class: 'fold', open: forceOpen || ui.folds.has(key) }, h('summary', {}, title), ...rows);
  d.addEventListener('toggle', () => (d.open ? ui.folds.add(key) : ui.folds.delete(key)));
  return d;
}

function checkRow(ui, c) {
  const id = c.text;
  const on = ui.hotId === id;
  const can = c.items.length || c.elec.length;
  return h('button', { class: 'check' + (on ? ' on' : ''), disabled: !can, onclick: () => {
    if (on) ui.setHot(null);
    else {
      ui.setHot({ items: new Set(c.items), elec: new Set(c.elec) }, id);
      if (isPhone()) {
        document.body.classList.remove('show-side');
        if (ui.view === '3d') ui.setView('2d');
      }
    }
    ui.renderSidebar();
  } }, levelIcon(c.level), h('span', {}, h('b', {}, c.group + ': '), c.text));
}

function coveredBy(p, e) {
  return p.items.find((i) => covers(i, e)) || null;
}
function pointRow(ui, e) {
  const p = store.project;
  const by = WALL_ELEC.has(e.t) ? coveredBy(p, e) : null;
  const where = elecWhere(p.layout, e);
  const sel = store.other?.kind === 'elec' && store.other.id === e.id;
  return h('button', { class: 'point' + (sel ? ' on' : ''), onclick: () => {
    store.selectOther('elec', e.id);
    if (isPhone()) document.body.classList.remove('show-side');
  } }, symbolIcon(e), h('span', {}, h('span', {}, e.name, e.custom ? ' (planowany)' : ''), h('small', { class: 'muted' }, [e.t === 'lamp' ? 'na suficie' : `${Math.round(e.h)} cm nad podłogą`, where, by ? `za: ${by.name}` : ''].filter(Boolean).join(' · '))));
}

// ------------------------------------------------------------------ panel punktu
export function elecProps(ui, panel, id) {
  const e = store.elec(id);
  if (!e) return;
  const p = store.project;
  const L = p.layout;
  const room = L.rooms.find((r) => r.id === e.room);
  ui.head(panel, e.name, (ELEC[e.t] || {}).n + (e.custom ? ' · punkt planowany' : ''));
  const set = (fn) => store.change(() => fn(store.elec(id)));
  if (e.custom) {
    add(panel,
      h('label', { class: 'row' }, h('span', {}, 'Nazwa'), h('input', { type: 'text', value: e.name, onchange: (ev) => set((q) => (q.name = ev.target.value.trim() || q.name)) })),
      h('label', { class: 'row' }, h('span', {}, 'Rodzaj'), selectOf(['sock', 'rj45', 'sat', 'sw'].map((t) => [t, ELEC[t].n]), e.t, (v) => set((q) => (q.t = v)))),
      h('label', { class: 'row' }, h('span', {}, 'Wysokość [cm]'), numInput(e.h, (v) => set((q) => (q.h = Math.max(5, Math.min(250, Math.round(v))))), { step: 5 })),
      h('p', { class: 'small muted' }, 'Punkt możesz przeciągać na rzucie wzdłuż ścian.'),
    );
  }
  const by = WALL_ELEC.has(e.t) ? coveredBy(p, e) : null;
  const tr = (a, b) => (b ? h('tr', {}, h('td', { class: 'muted' }, a), h('td', {}, b)) : null);
  add(panel, h('table', { class: 'tbl' },
    tr('Pomieszczenie', room?.name),
    e.t === 'lamp' ? null : tr('Wysokość', `${Math.round(e.h)} cm nad podłogą`),
    tr('Położenie', elecWhere(L, e)),
    tr('Przeznaczenie', FOR[e.for]),
    WALL_ELEC.has(e.t) ? tr('Przed nim stoi', by ? h('button', { class: 'linkish', onclick: () => {
      ui.setTab('catalog');
      store.select([by.id]);
    } }, by.name) : 'nic – jest dostępny') : null,
  ));
  const tips = [];
  if (e.t === 'sock' && !e.custom) tips.push('Legenda projektu mówi o gniazdkach podwójnych (2×), ale przy symbolach na rzucie tego nie ma. Policz je przy odbiorze.');
  if (e.for === 'tv') tips.push('Trzy gniazda są obok siebie: 230 V, internet i antena. Szafkę RTV odsuń od ściany o ok. 4 cm, żeby zmieściły się wtyczki.');
  if (e.for === 'dishwasher') tips.push('Projekt nie podaje wysokości tego gniazdka. Przyjąłem 30 cm, sprawdź to przy odbiorze.');
  if (e.for === 'stove') tips.push('Przewód siłowy podłącza elektryk z uprawnieniami. Zachowaj potwierdzenie, bywa wymagane do gwarancji.');
  if (e.t === 'board') tips.push('Do tablicy musi być stały dostęp. Nie zastawiaj jej szafą.');
  if (e.t === 'rj45' && !e.custom) tips.push('To najlepsze miejsce na router: za telewizorem, na środku mieszkania.');
  if (WALL_ELEC.has(e.t) && e.t !== 'board' && e.t !== 'bond') tips.push('Nie wierć w pionie nad i pod tym punktem (±10 cm).');
  if (tips.length) add(panel, h('ul', { class: 'tips' }, ...tips.map((t) => h('li', {}, t))));
  const f = WALL_ELEC.has(e.t) ? faceOfPoint(L, e) : null;
  if (f) {
    const cv = h('canvas', { class: 'elev small' });
    add(panel, h('h4', {}, 'Ta ściana od strony pokoju'), h('button', { class: 'elev-btn', title: 'Powiększ widok ściany', onclick: () => openWalls(ui, f.key, e.id) }, cv));
    drawElevation(cv, p, f, { cssW: Math.max(220, panel.clientWidth - 30), sel: e.id, names: false });
  }
  if (e.custom) {
    add(panel, h('div', { class: 'btn-row' }, h('button', { class: 'btn danger', onclick: () => {
      store.change((q) => (q.layout.elec = q.layout.elec.filter((x) => x.id !== id)));
      store.selectOther(null);
    } }, 'Usuń punkt')));
  }
}
export function placeElec(ui, type, pt) {
  const e = { id: uid('e'), t: type, custom: true, room: pt.room, x: pt.x, y: pt.y, nx: pt.nx, ny: pt.ny, h: type === 'sw' ? 110 : 30, name: { sock: 'Nowe gniazdko', rj45: 'Nowe gniazdo internetu', sw: 'Nowy łącznik' }[type] || 'Nowy punkt' };
  ui.plan.placing = null;
  store.change((p) => p.layout.elec.push(e));
  store.selectOther('elec', e.id);
  ui.toast('Dodano planowany punkt. Wysokość i nazwę zmienisz w panelu.');
}

// ------------------------------------------------------------------ okno „widok ściany”
export function openWalls(ui, key = null, sel = null) {
  const p = store.project;
  const L = p.layout;
  const faces = wallFaces(L);
  let f = faces.find((x) => x.key === key) || faces.find((x) => x.key === 'prawa:W:living') || faces[0];
  const cv = h('canvas', { class: 'elev' });
  const wrap = h('div', { class: 'elev-wrap' }, cv);
  const tbl = h('div', {});
  const draw = () => {
    const w = Math.max(280, Math.min(900, wrap.clientWidth || 700));
    drawElevation(cv, p, f, { cssW: w, sel });
    cv.setAttribute('role', 'img');
    const V = faceView(p, f);
    cv.setAttribute('aria-label', `${V.label}: punktów ${V.points.length}, mebli ${V.items.length}`);
    tbl.replaceChildren(V.points.length
      ? h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, 'Punkt'), h('th', {}, 'Wysokość'), h('th', {}, 'Od lewej'), h('th', {}, 'Od prawej'), h('th', {}, 'Przed nim stoi')),
        ...V.points.map((q) => h('tr', { class: sel === q.e.id ? 'sel' : '' }, h('td', {}, q.e.name), h('td', { class: 'nw' }, `${Math.round(q.e.h)} cm`), h('td', { class: 'nw' }, `${Math.round(q.s)} cm`), h('td', { class: 'nw' }, `${Math.round(V.len - q.s)} cm`), h('td', {}, q.by ? q.by.name : '–'))))
      : h('p', { class: 'muted small' }, 'Na tej ścianie nie ma gniazdek ani łączników.'));
  };
  const groups = L.rooms.map((r) => ({ group: r.name, options: faces.filter((x) => x.room === r.id).map((x) => [x.key, faceLabel(L, x).replace(r.name + ' – ', '')]) })).filter((g) => g.options.length);
  const content = h('div', {},
    h('label', { class: 'row' }, h('span', {}, 'Ściana'), selectOf(groups, f.key, (v) => {
      f = faces.find((x) => x.key === v);
      draw();
    })),
    wrap,
    h('p', { class: 'small muted' }, 'Liczby przy punktach to wysokość nad podłogą, pod rysunkiem odległość od lewego narożnika [cm]. Pomarańczowe pasy to miejsca, w których zwykle idą przewody: nie wierć tam bez detektora.'),
    tbl,
  );
  ui.modal('Widok ściany', content, { wide: true });
  requestAnimationFrame(draw);
}
export function wallButton(ui, it) {
  const f = faceOfItem(store.project.layout, it);
  return f ? h('button', { class: 'btn sm', title: 'Zobacz tę ścianę z gniazdkami', onclick: () => openWalls(ui, f.key) }, 'Widok ściany') : null;
}

// ------------------------------------------------------------------ lista na odbiór (wspólna dla wszystkich wariantów)
const HANDOVER = [
  ['gniazdka', 'Policz gniazdka i sprawdź, czy są podwójne. Każde przetestuj ładowarką.'],
  ['zmywarka', 'Zmierz wysokość gniazdka zmywarki, bo na rysunku jej nie ma.'],
  ['ogrzewanie', 'Sprawdź, gdzie są grzejniki (albo podłogówka) i ile zajmują miejsca pod oknami.'],
  ['wymiary', 'Zmierz pokoje i wnękę na szafę w przedpokoju. Wpisz wyniki w zakładce „Wymiary”, zanim zamówisz meble.'],
  ['sufit', 'Zmierz wysokość do sufitu w kilku miejscach. W projekcie jest 256 cm, szafy PAX mają 236 cm.'],
  ['dostawa', 'Zmierz windę, zakręty na schodach i drzwi. Karton z telewizorem 77" ma 193×119×19 cm.'],
  ['standard', 'Sprawdź w umowie, co jest w standardzie: kuchenka, okap, zlew, bateria, lampy, parawan.'],
  ['zgody', 'Zapytaj SIM na piśmie o wiercenie w ścianach i płytkach, uchwyt TV, rolety i dodatkowe gniazdka.'],
  ['tablica', 'Zrób zdjęcie tablicy z bezpiecznikami i podpisz obwody.'],
  ['wentylacja', 'Przyłóż kartkę do kratek w kuchni i łazience. Powinna się trzymać.'],
  ['usterki', 'Rysy, krzywe drzwi i odpryski wpisz do protokołu, zanim odbierzesz klucze.'],
];
let handoverState = null;
function handover(ui) {
  const box = h('div', { class: 'todo' });
  const fill = () => {
    const cnt = h('p', { class: 'small muted' });
    const upd = () => (cnt.textContent = `Zrobione: ${HANDOVER.filter(([k]) => handoverState[k]).length} z ${HANDOVER.length}`);
    add(box, cnt, ...HANDOVER.map(([k, t]) => h('label', {}, h('input', { type: 'checkbox', checked: !!handoverState[k], onchange: (e) => {
      handoverState[k] = e.target.checked;
      db.setKV('odbior', { ...handoverState });
      upd();
    } }), h('span', {}, t))));
    upd();
  };
  if (handoverState) fill();
  else db.getKV('odbior', {}).then((v) => {
    handoverState = { ...(v || {}) };
    fill();
  });
  return box;
}
