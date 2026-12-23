// Interfejs: pasek górny, katalog, wykończenia, edycja układu, lista zakupów, panel właściwości, okna.

import { store } from './store.js';
import { CATEGORIES, TYPES, CATALOG, SETS, findTemplate, itemFromTemplate, typeLayer, cornerDims } from './catalog.js';
import { MATS, MAT_GROUPS, FLOORS, FINISHES, FINISH_GROUPS, RUG_PATTERNS } from './materials.js';
import { LAYOUTS, LAYOUT_ID, DEV_AREAS, wallIsHoriz, wallStart, wallLen, wallThick } from './layouts.js';
import { computeFaces, faceFinish, faceLabel, OUTSIDE } from './faces.js';
import { drawThumb, drawSymbol } from './symbols2d.js';
import { MEASURES, measureValue, applyMeasures, moveItems, pushWall } from './scale.js';
import { fixedByLook } from './looks.js';
import { ask, askText, tell, download, embedded } from './host.js';
import { sync } from './sync.js';
import { PALETTES, applyPalette, paletteSwatches, layoutChanged } from './arrangements.js';
import { projectToHash, canShareLink } from './gallery.js';
import { shoppingTotals } from './shopping.js';
import { openGallery, renderRooms } from './ui-gallery.js';
import { renderShopTab, renderProductCatalog, productSection, purchaseSection, addProduct, onTvParam } from './ui-shop.js';
import { renderInstallTab, elecProps, placeElec, wallButton, openWalls } from './ui-install.js';
import { $, isPhone, fmtHour, fmtNum, numInput, selectOf, segmented, swatchBg, finishBg, floorBg } from './ui-kit.js';
import {
  h, add, clamp, uid, fmtArea, fmtMoney, polyArea, polyBounds, pointInPoly, polyLabelPoint, rad, rectCorners, toWorld,
} from './util.js';

const WALL_TYPES = new Set(['tv', 'wallpanel', 'picture', 'mirror', 'curtain', 'kwall', 'hood', 'radiator', 'wallshelf', 'walllamp', 'blind']);
const WALL_SNAP = new Set(['tvstand', 'wardrobe', 'kbase', 'ktall', 'fridge', 'stove', 'shelf', 'dresser', 'shoecab', 'bed', 'nightstand', 'sofa', 'corner', 'desk', 'washer']);

// zakładki panelu bocznego: [klucz, nazwa, tryb rzutu]
const TABS = [
  ['catalog', 'Meble', 'furnish'],
  ['shop', 'Zakupy', 'furnish'],
  ['install', 'Instalacje', 'install'],
  ['finish', 'Ściany', 'finish'],
  ['layout', 'Wymiary', 'layout'],
];
const MODE_OF = Object.fromEntries(TABS.map(([k, , m]) => [k, m]));

export class UI {
  constructor({ plan, view3d }) {
    this.plan = plan;
    this.view3d = view3d;
    this.tab = 'catalog';
    this.cat = 'salon';
    this.search = '';
    this.view = window.innerWidth < 900 ? '2d' : 'split';
    this.propsKey = '';
    this.swatchCache = new Map();
    this.catView = 'rooms'; // rooms | products | custom
    this.prodCat = 'salon';
    this.hotId = null;
    this.planTogs = {};
  }
  isWallType(t) {
    return WALL_TYPES.has(t);
  }
  snapsToWall(t) {
    return WALL_TYPES.has(t) || WALL_SNAP.has(t);
  }
  closeSideOnPhone() {
    if (isPhone()) document.body.classList.remove('show-side');
  }
  // podświetlenie mebli i gniazdek z listy analizy
  setHot(hot, id = null) {
    this.plan.hot = hot;
    this.hotId = hot ? id : null;
    this.plan.render();
  }

  init() {
    this.buildTopbar();
    this.buildSidebar();
    this.buildViewToolbars();
    this.buildMobileNav();
    this.setView(this.view);
    store.on('project', (info) => this.onProject(info));
    store.on('selection', () => this.renderProps());
    store.on('projects', () => this.renderProjectSelect());
    store.on('save', () => this.renderSaveState());
    store.on('mode', () => this.renderTabs());
    this.renderAll();
  }

  renderAll() {
    this.setHot(null);
    this.plan.placing = null;
    this.renderProjectSelect();
    this.renderTabs();
    this.renderSidebar();
    this.renderProps(true);
    this.renderSaveState();
    this.renderStatus();
  }

  onProject(info = {}) {
    if (info.reset) {
      this.renderAll();
      return;
    }
    if (info.live) {
      this.updatePropValues();
      this.renderStatus();
      return;
    }
    this.renderProps();
    if (this.tab !== 'catalog') this.renderSidebar();
    this.renderUndo();
    this.renderStatus();
  }

  // ======================================================================= pasek górny
  buildTopbar() {
    const top = $('#topbar');
    top.innerHTML = '';
    this.projSelect = h('select', { class: 'proj-select', title: 'Projekt (wariant urządzenia mieszkania)', 'aria-label': 'Projekt', onchange: (e) => {
      const v = e.target.value;
      if (v === 'new:') {
        e.target.value = store.project?.id || '';
        this.showGallery();
      } else store.openProject(v);
    } });
    const menuBtn = h('button', { class: 'btn icon', title: 'Menu projektu', onclick: (e) => this.openProjectMenu(e.currentTarget) }, '⋯');
    this.undoBtn = h('button', { class: 'btn icon', title: 'Cofnij (Ctrl+Z)', onclick: () => store.undo() }, '↶');
    this.redoBtn = h('button', { class: 'btn icon', title: 'Ponów (Ctrl+Y)', onclick: () => store.redo() }, '↷');
    this.viewSeg = h('div', { class: 'seg view-seg' },
      ...[['2d', '2D'], ['split', '2D + 3D'], ['3d', '3D']].map(([k, l]) => h('button', { 'data-v': k, onclick: () => this.setView(k) }, l)),
    );
    this.saveEl = h('span', { class: 'save-state' });
    add(top,
      h('div', { class: 'brand', title: LAYOUTS[LAYOUT_ID].title }, h('span', { class: 'logo' }, '16'), h('span', { class: 'brand-name' }, 'Mieszkanie 16')),
      h('div', { class: 'proj' }, this.projSelect, menuBtn),
      h('button', { class: 'btn arr-btn', title: 'Gotowe układy z cenami, porównanie i składanie własnego', onclick: () => this.showGallery() }, '✦ Układy'),
      h('div', { class: 'spacer' }),
      this.saveEl,
      h('div', { class: 'grp' }, this.undoBtn, this.redoBtn),
      this.viewSeg,
      h('button', { class: 'btn icon help-btn', title: 'Pomoc', onclick: () => this.showHelp() }, '?'),
    );
  }
  renderProjectSelect() {
    const p = store.project;
    this.projSelect.replaceChildren(
      ...store.projects.map((x) => h('option', { value: x.id, selected: p && p.id === x.id }, x.name)),
      h('option', { value: 'new:' }, '＋ Nowy układ…'),
    );
  }
  renderSaveState() {
    const st = store.saveState;
    this.saveEl.textContent = st === 'saving' ? 'Zapisywanie…' : st === 'error' ? 'Błąd zapisu!' : 'Zapisano';
    this.saveEl.className = 'save-state ' + st;
    this.saveEl.title = st !== 'saved' ? '' : sync.state === 'on' ? 'Zmiany zapisują się same: tutaj i na Twoim koncie, więc zobaczysz je też na innych urządzeniach' : 'Zmiany zapisują się same w tej przeglądarce';
    this.renderUndo();
  }
  renderUndo() {
    this.undoBtn.disabled = !store.undoStack.length;
    this.redoBtn.disabled = !store.redoStack.length;
  }
  openProjectMenu(anchor) {
    const items = [
      ['✦ Gotowe układy…', () => this.showGallery({ view: 'cards' })],
      ['Porównaj układy i ceny…', () => this.showGallery({ view: 'table' })],
      ['Złóż własny układ…', () => this.showGallery({ view: 'mix' })],
      ['Widok ścian z gniazdkami…', () => openWalls(this)],
      ['Wymiary mieszkania…', () => this.openTab('layout')],
      null,
      ['Duplikuj projekt', () => store.duplicateProject()],
      ['Zmień nazwę…', () => this.renameProject()],
      ['Wersje (historia zmian)…', () => this.showVersions()],
      null,
      ['Pobierz rzut PNG', () => this.exportPNG('2d')],
      ['Pobierz widok 3D PNG', () => this.exportPNG('3d')],
      ['Eksport projektu (JSON)', () => this.exportJSON()],
      ['Import projektu (JSON)…', () => this.importJSON()],
      ...(canShareLink && !embedded ? [['Udostępnij link do projektu…', () => this.shareLink()]] : []),
      null,
      ['Usuń projekt…', () => this.deleteProject(), 'danger'],
      ...(store.legacy.length ? [[`Stare projekty innych mieszkań (${store.legacy.length})…`, () => this.showLegacy()]] : []),
      null,
      ['Pomoc i skróty', () => this.showHelp()],
    ];
    this.popup(anchor, items);
  }
  popup(anchor, items) {
    document.querySelectorAll('.popup').forEach((e) => e.remove());
    const r = anchor.getBoundingClientRect();
    const m = h('div', { class: 'popup', style: { left: Math.min(r.left, window.innerWidth - 240) + 'px', top: r.bottom + 4 + 'px' } });
    for (const it of items) {
      if (!it) {
        add(m, h('hr'));
        continue;
      }
      add(m, h('button', { class: it[2] || '', onclick: () => { m.remove(); it[1](); } }, it[0]));
    }
    add(document.body, m);
    setTimeout(() => {
      const close = (e) => {
        if (!m.contains(e.target)) {
          m.remove();
          document.removeEventListener('pointerdown', close, true);
        }
      };
      document.addEventListener('pointerdown', close, true);
    });
  }

  // ======================================================================= widoki
  setView(v) {
    this.view = v;
    const views = $('#views');
    views.dataset.view = v;
    for (const b of this.viewSeg.querySelectorAll('button')) b.classList.toggle('on', b.dataset.v === v);
    this.view3d.setActive(v !== '2d');
    requestAnimationFrame(() => {
      this.plan.autoFit = true;
      this.plan.resize();
      this.view3d.resize();
      if (v !== '2d' && this.view3d.opts.mode === 'orbit' && store.project) this.view3d.resetCamera();
    });
  }
  buildViewToolbars() {
    // ---- 2D
    const t2 = $('#tools2d');
    const P = this.plan;
    const tog = (key, label, title, after) => {
      const b = h('button', { class: 'btn sm' + (P.opts[key] ? ' on' : ''), title, onclick: () => {
        P.opts[key] = !P.opts[key];
        b.classList.toggle('on', P.opts[key]);
        if (after) after(P.opts[key]);
        P.render();
      } }, label);
      this.planTogs[key] = b;
      return b;
    };
    add(t2,
      h('button', { class: 'btn sm', title: 'Dopasuj widok', onclick: () => P.fit() }, '⤢'),
      h('button', { class: 'btn sm', title: 'Przybliż', onclick: () => P.zoomAt(1.25, P.cw / 2, P.ch / 2) }, '+'),
      h('button', { class: 'btn sm', title: 'Oddal', onclick: () => P.zoomAt(0.8, P.cw / 2, P.ch / 2) }, '−'),
      h('span', { class: 'sep' }),
      h('button', { class: 'btn sm tb-more-btn', onclick: (e) => this.toggleToolbarMore(t2, e) }, 'Widok ▾'),
    );
    add(t2, h('div', { class: 'tb-more' },
      tog('snap', 'Przyciąganie', 'Przyciąganie do ścian i mebli (Alt – chwilowo wyłącz)'),
      tog('dims', 'Wymiary', 'Wymiary pomieszczeń'),
      tog('guides', 'Odległości', 'Odległości zaznaczonego mebla od ścian'),
      tog('showNames', 'Nazwy', 'Nazwy mebli na rzucie'),
      tog('elec', 'Gniazdka', 'Gniazdka, internet, łączniki i lampy z projektu instalacji'),
      tog('cables', 'Przewody', 'Orientacyjne trasy przewodów w ścianach'),
      tog('pipes', 'Rury', 'Rury z wodą w podłodze i wentylacja'),
      tog('grid', 'Siatka', 'Siatka 10 cm / 1 m'),
      tog('underlay', 'Podkład', 'Pokaż rysunek dewelopera pod spodem', (on) => P.setUnderlay(on)),
      tog('measure', '📏 Miarka', 'Mierz odległość – przeciągnij po rzucie (Shift = w poziomie/pionie)', (on) => {
        if (!on) P.measureLine = null;
      }),
    ));
    this.status2d = $('#status2d');
    P.insets = () => {
      const pane = $('#pane2d').getBoundingClientRect();
      const tb = $('#tools2d').getBoundingClientRect(), st = this.status2d.getBoundingClientRect();
      return { top: tb.height ? Math.max(0, tb.bottom - pane.top) : 0, bottom: st.height ? Math.max(0, pane.bottom - st.top) : 0 };
    };

    // ---- 3D
    const V = this.view3d;
    const t3 = $('#tools3d');
    const camSeg = h('div', { class: 'seg sm' });
    const camBtns = [['orbit', 'Orbita'], ['walk', 'Spacer'], ['top', 'Z góry']].map(([k, l]) =>
      h('button', { 'data-k': k, onclick: () => {
        if (k === 'top') {
          V.setMode('orbit');
          V.topView();
        } else V.setMode(k);
        refreshCam();
      } }, l),
    );
    add(camSeg, ...camBtns);
    const roomSel = h('select', { class: 'sm', title: 'Przejdź do pomieszczenia (widok z perspektywy człowieka)', onchange: (e) => {
      if (e.target.value) V.goToRoom(e.target.value);
      e.target.value = '';
      refreshCam();
    } });
    this.roomSel = roomSel;
    const lightSeg = h('div', { class: 'seg sm' });
    const lightBtns = [['day', '☀ Dzień'], ['evening', '☾ Wieczór']].map(([k, l]) =>
      h('button', { 'data-k': k, onclick: () => {
        V.opts.lighting = k;
        V.applyLighting();
        refreshLight();
      } }, l),
    );
    add(lightSeg, ...lightBtns);
    const hour = h('input', { type: 'range', min: 6, max: 20, step: 0.5, value: V.opts.hour, title: 'Godzina (słońce wpada od wschodu, do ok. 12:30)', 'aria-label': 'Godzina', oninput: (e) => {
      V.opts.hour = +e.target.value;
      hourLbl.textContent = fmtHour(V.opts.hour);
      V.applyLighting();
    } });
    const hourLbl = h('span', { class: 'hour-lbl' }, fmtHour(V.opts.hour));
    const hourWrap = h('label', { class: 'hour' }, hour, hourLbl);
    const t3tog = (key, label, title, fn) => {
      const b = h('button', { class: 'btn sm' + (V.opts[key] ? ' on' : ''), title, onclick: () => {
        V.opts[key] = !V.opts[key];
        b.classList.toggle('on', V.opts[key]);
        fn && fn();
        V.sync(true);
      } }, label);
      return b;
    };
    add(t3,
      camSeg,
      h('button', { class: 'btn sm tb-more-btn', onclick: (e) => this.toggleToolbarMore(t3, e) }, 'Opcje ▾'),
      h('div', { class: 'tb-more' },
        roomSel,
        lightSeg,
        hourWrap,
        t3tog('autoHide', 'Ukryj ściany', 'Automatycznie ukrywaj ściany zasłaniające widok'),
        t3tog('ceiling', 'Sufit', 'Pokaż sufit w trybie orbity'),
        t3tog('doorsOpen', 'Drzwi otwarte', 'Otwórz / zamknij drzwi'),
        t3tog('elec', 'Gniazdka', 'Pokaż gniazdka i łączniki na ścianach'),
        h('button', { class: 'btn sm', title: 'Zapisz widok jako PNG', onclick: () => this.exportPNG('3d') }, '📷'),
      ),
    );
    const refreshCam = () => {
      for (const b of camBtns) b.classList.toggle('on', b.dataset.k === V.opts.mode);
      $('#walkpad').hidden = V.opts.mode !== 'walk';
      $('#walkhint').hidden = V.opts.mode !== 'walk';
    };
    const refreshLight = () => {
      for (const b of lightBtns) b.classList.toggle('on', b.dataset.k === V.opts.lighting);
      hourWrap.hidden = V.opts.lighting !== 'day';
    };
    this.refreshCam = refreshCam;
    refreshCam();
    refreshLight();

    // pad do chodzenia (ekrany dotykowe)
    const pad = $('#walkpad');
    const keyBtn = (k, label, cls) => {
      const b = h('button', { class: 'pad-' + cls }, label);
      const on = (e) => {
        e.preventDefault();
        V.walk.keys[k] = true;
      };
      const off = () => (V.walk.keys[k] = false);
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointerleave', off);
      b.addEventListener('pointercancel', off);
      return b;
    };
    add(pad, keyBtn('fwd', '▲', 'up'), keyBtn('turnL', '⟲', 'left'), keyBtn('back', '▼', 'down'), keyBtn('turnR', '⟳', 'right'));
  }
  syncPlanToggles() {
    for (const [k, b] of Object.entries(this.planTogs)) b.classList.toggle('on', !!this.plan.opts[k]);
  }
  toggleToolbarMore(tb, e) {
    const open = !tb.classList.contains('open');
    document.querySelectorAll('.toolbar.open').forEach((x) => x.classList.remove('open'));
    if (!open) return;
    tb.classList.add('open');
    e?.stopPropagation();
    const close = (ev) => {
      if (tb.contains(ev.target)) return;
      tb.classList.remove('open');
      document.removeEventListener('pointerdown', close, true);
    };
    setTimeout(() => document.addEventListener('pointerdown', close, true));
  }
  renderRoomSelect() {
    const s = this.roomSel;
    if (!s || !store.project) return;
    s.innerHTML = '';
    add(s, h('option', { value: '' }, 'Wejdź do…'));
    for (const r of store.project.layout.rooms) add(s, h('option', { value: r.id }, r.name));
  }
  renderStatus() {
    const p = store.project;
    if (!p || !this.status2d) return;
    const col = this.plan.collisions || new Map();
    let n = 0, nd = 0;
    for (const v of col.values()) v === 'door' ? nd++ : n++;
    const parts = [];
    if (n) parts.push(`<span class="warn">⚠ Kolizje: ${n}</span>`);
    if (nd) parts.push(`<span class="warn2">◔ Blokada drzwi: ${nd}</span>`);
    const hint = {
      furnish: 'Przeciągnij mebel z katalogu na rzut. Kółko nad meblem = obrót, narożniki = rozmiar. Prawy przycisk / dwa palce = przesuwanie widoku.',
      finish: 'Kliknij ścianę (pas przy ścianie) lub podłogę pomieszczenia, aby wybrać wykończenie.',
      layout: 'Przeciągnij ścianę lub otwór, aby poprawić wymiary po pomiarze. Kliknij element, aby wpisać dokładną liczbę.',
      install: this.plan.placing ? 'Kliknij ścianę w miejscu nowego punktu (Esc anuluje).' : 'Kliknij gniazdko, aby zobaczyć wysokość, położenie i co je zasłania. Liczby przy symbolach to wysokość nad podłogą w cm.',
    }[store.mode];
    if (!parts.length && !this.hintShown) parts.push(`<span class="hint">${hint}</span>`);
    const html = parts.join('');
    if (html !== this.statusHTML) {
      this.statusHTML = html;
      this.status2d.innerHTML = html;
    }
  }

  // ======================================================================= panel boczny
  buildSidebar() {
    const side = $('#sidebar');
    side.innerHTML = '';
    this.tabsEl = h('div', { class: 'tabs' });
    for (const [k, l] of TABS) add(this.tabsEl, h('button', { 'data-k': k, onclick: () => this.setTab(k) }, l));
    this.sideBody = h('div', { class: 'side-body' });
    add(side, this.tabsEl, this.sideBody);
  }
  setTab(k) {
    this.tab = k;
    if (k !== 'install') {
      this.setHot(null);
      this.plan.placing = null;
    }
    store.setMode(MODE_OF[k]);
    this.renderSidebar();
    this.renderTabs();
    this.renderStatus();
  }

  // otwarcie zakładki z innego miejsca (na telefonie razem z szufladą)
  openTab(k) {
    this.setTab(k);
    if (isPhone()) {
      store.select([]);
      store.selectOther(null);
      document.body.classList.add('show-side');
      this.renderMobileNav();
    }
  }

  // ---- dolny pasek nawigacji (telefon)
  buildMobileNav() {
    const nav = $('#mnav');
    if (!nav) return;
    const svg = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const ICON = {
      catalog: svg('<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3"/><path d="M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z"/><path d="M5 18v2M19 18v2"/>'),
      finish: svg('<rect x="3" y="3" width="15" height="6" rx="1.5"/><path d="M18 6h3v6h-9v3"/><rect x="10.5" y="15" width="3" height="6" rx="1"/>'),
      install: svg('<circle cx="12" cy="12" r="9"/><path d="M9 11v2M15 11v2" stroke-width="2.6"/>'),
      shop: svg('<path d="M3 4h2.4l2.2 11h10.2l2.2-8H6.2"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="16.5" cy="19" r="1.4"/>'),
      arr: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z"/>'),
    };
    nav.innerHTML = '';
    this.mnavBtns = [['arr', 'Układy'], ['catalog', 'Meble'], ['shop', 'Zakupy'], ['install', 'Instalacje'], ['finish', 'Ściany']].map(([k, l]) => {
      const ico = h('span', { class: 'ico' });
      ico.innerHTML = ICON[k];
      return h('button', { 'data-k': k, onclick: () => this.mobileNav(k) }, ico, h('span', { class: 'lbl' }, l));
    });
    add(nav, ...this.mnavBtns);
    new MutationObserver(() => this.renderMobileNav()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    this.renderMobileNav();
  }
  mobileNav(k) {
    const body = document.body;
    if (k === 'arr') {
      body.classList.remove('show-side');
      this.showGallery();
      return;
    }
    if (body.classList.contains('show-side') && this.tab === k) {
      body.classList.remove('show-side');
      return;
    }
    if (this.tab !== k) this.setTab(k);
    store.select([]);
    store.selectOther(null);
    body.classList.add('show-side');
    this.renderMobileNav();
  }
  renderMobileNav() {
    const open = document.body.classList.contains('show-side');
    for (const b of this.mnavBtns || []) {
      b.classList.toggle('on', open && b.dataset.k === this.tab);
      b.classList.toggle('cur', b.dataset.k === this.tab);
    }
  }
  renderTabs() {
    // zgodność trybu z zakładką (np. po zmianie trybu z klawiatury)
    if (MODE_OF[this.tab] !== store.mode) {
      this.tab = TABS.find(([, , m]) => m === store.mode)?.[0] || 'catalog';
      this.renderSidebar();
    }
    for (const b of this.tabsEl.querySelectorAll('button')) b.classList.toggle('on', b.dataset.k === this.tab);
    this.renderMobileNav();
    document.body.dataset.mode = store.mode;
    this.plan.render();
    this.view3d.updateSelection?.();
  }
  renderSidebar() {
    if (!store.project) return;
    const body = this.sideBody;
    const scroll = body.scrollTop;
    // pole, w którym stoi kursor, zostaje aktywne także po przebudowie panelu
    const act = body.contains(document.activeElement) && document.activeElement.matches('input[aria-label]') ? document.activeElement.getAttribute('aria-label') : null;
    body.innerHTML = '';
    if (this.tab === 'catalog') this.renderCatalog(body);
    else if (this.tab === 'finish') this.renderFinishTab(body);
    else if (this.tab === 'layout') this.renderLayoutTab(body);
    else if (this.tab === 'shop') renderShopTab(this, body);
    else if (this.tab === 'install') renderInstallTab(this, body);
    body.scrollTop = scroll;
    if (act) {
      const again = [...body.querySelectorAll('input[aria-label]')].find((x) => x.getAttribute('aria-label') === act);
      again?.focus({ preventScroll: true });
      if (again?.type === 'text') again.select();
    }
    this.renderRoomSelect();
  }

  // ---------------------------------------------------------------- katalog
  renderCatalog(body) {
    add(body, segmented([['rooms', 'Gotowe pokoje', 'Podmień cały pokój na inny wariant'], ['products', 'Produkty', 'Meble ze sklepów z ceną i linkiem'], ['custom', 'Dowolne', 'Meble o dowolnych wymiarach i kolorach']], this.catView, (v) => {
      this.catView = v;
      this.search = '';
      this.renderSidebar();
    }, 'seg sm full'));
    if (this.catView === 'rooms') return renderRooms(this, body);
    if (this.catView === 'products') return renderProductCatalog(this, body);
    const search = h('input', { type: 'search', class: 'search', placeholder: 'Szukaj: sofa, 75", szafa…', value: this.search, oninput: (e) => {
      this.search = e.target.value;
      fill();
    } });
    const chips = h('div', { class: 'chips' });
    for (const [k, l] of CATEGORIES) {
      add(chips, h('button', { class: 'chip' + (this.cat === k ? ' on' : ''), onclick: (e) => {
        this.cat = k;
        this.search = '';
        search.value = '';
        chips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === e.currentTarget));
        fill();
      } }, l));
    }
    const grid = h('div', { class: 'cards' });
    const fill = () => {
      grid.innerHTML = '';
      const q = this.search.trim().toLowerCase();
      let list;
      if (q) {
        const words = q.split(/\s+/).filter(Boolean);
        const score = (c) => {
          const txt = (c.n + ' ' + (TYPES[c.t]?.label || '') + ' ' + (CATEGORIES.find((x) => x[0] === c.cat)?.[1] || '')).toLowerCase();
          let sc = 0;
          for (const w of words) {
            const i = txt.indexOf(w);
            if (i < 0) return -1;
            const boundary = i === 0 || /[\s(×x,.-]/.test(txt[i - 1]);
            sc += boundary ? 2 : 1;
          }
          return sc;
        };
        list = [...CATALOG, ...SETS].map((c) => [c, score(c)]).filter(([, sc]) => sc > 0).sort((a, b) => b[1] - a[1]).map(([c]) => c);
      }
      else if (this.cat === 'zestawy') list = SETS;
      else list = CATALOG.filter((c) => c.cat === this.cat);
      if (!list.length) add(grid, h('p', { class: 'muted' }, 'Brak wyników.'));
      for (const c of list) add(grid, this.card(c));
    };
    fill();
    add(body,
      search,
      chips,
      grid,
      h('p', { class: 'muted small' }, 'Meble bez konkretnego sklepu: wymiary i kolor zmienisz dowolnie. Kliknij, aby dodać, albo przeciągnij na rzut. Produkt o podobnych wymiarach dobierzesz potem w panelu mebla.'),
    );
  }
  card(c) {
    const isSet = !!c.items;
    const cv = h('canvas', { width: 120, height: 76 });
    if (isSet) this.drawSetThumb(cv, c);
    else drawThumb(cv, itemFromTemplate(c, 0, 0, 0));
    const dims = isSet ? `${c.items.length} elem.` : `${c.w}×${c.d}${c.h > 5 ? '×' + c.h : ''} cm`;
    const el = h('button', { class: 'card', draggable: 'true', title: c.n, onclick: () => this.addTemplate(c.k) },
      cv,
      h('span', { class: 'card-name' }, c.n),
      h('span', { class: 'card-dims' }, dims),
    );
    el.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', c.k);
      e.dataTransfer.effectAllowed = 'copy';
    });
    return el;
  }
  drawSetThumb(cv, set) {
    const items = set.items.map((s) => {
      const t = findTemplate(s.k);
      return Object.assign(itemFromTemplate(t, s.x, s.y, s.rot || 0), s.o || {});
    });
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const it of items) {
      for (const [x, y] of rectCorners(it.x, it.y, it.w, it.d, it.rot)) {
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      }
    }
    const ctx = cv.getContext('2d');
    const pad = 5;
    const sc = Math.min((cv.width - pad * 2) / (x1 - x0), (cv.height - pad * 2) / (y1 - y0));
    // rysuj każdy element jako miniaturę w odpowiednim miejscu
    {
      ctx.save();
      ctx.translate(cv.width / 2 - ((x0 + x1) / 2) * sc, cv.height / 2 - ((y0 + y1) / 2) * sc);
      ctx.scale(sc, sc);
      const order = { rug: 0, floor: 1, wall: 2, ceiling: 3 };
      for (const it of items.sort((a, b) => (order[typeLayer(a.type)] ?? 1) - (order[typeLayer(b.type)] ?? 1))) {
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(rad(it.rot));
        drawSymbol(ctx, it, 1.2 / sc);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // Dodanie szablonu lub zestawu
  addTemplate(k, wx, wy) {
    if (k.startsWith('prod:')) return addProduct(this, k.slice(5), wx, wy);
    const set = SETS.find((s) => s.k === k);
    const tpl = findTemplate(k);
    if (!set && !tpl) return;
    if (wx === undefined) [wx, wy] = this.defaultInsertPoint();
    if (set) {
      const items = set.items.map((s) => Object.assign(itemFromTemplate(findTemplate(s.k), wx + s.x, wy + s.y, s.rot || 0), s.o || {}));
      store.addItems(items);
      this.toast(`Dodano: ${set.n}`);
      this.closeSideOnPhone();
      return;
    }
    const it = itemFromTemplate(tpl, wx, wy, 0);
    if (this.snapsToWall(it.type)) {
      const pl = this.wallPlacement(it, wx, wy, WALL_TYPES.has(it.type) ? 400 : 60);
      if (pl) Object.assign(it, pl);
    }
    store.addItems([it]);
    this.closeSideOnPhone();
  }
  defaultInsertPoint() {
    const L = store.project.layout;
    if (this.view !== '3d') {
      const [cx, cy] = this.plan.centerWorld();
      if (L.rooms.some((r) => pointInPoly(cx, cy, r.poly))) return [Math.round(cx), Math.round(cy)];
    }
    const r = L.rooms.find((x) => x.kind === 'living') || L.rooms[0];
    const [x, y] = polyLabelPoint(r.poly);
    return [Math.round(x), Math.round(y)];
  }
  // Najbliższe lico ściany (w pomieszczeniu zawierającym punkt) i ustawienie tyłem do niej
  wallPlacement(it, wx, wy, maxDist = 60) {
    const L = store.project.layout;
    const room = L.rooms.find((r) => pointInPoly(wx, wy, r.poly));
    const faces = computeFaces(L).filter((f) => f.room !== OUTSIDE && (!room || f.room === room.id));
    let best = null, bestD = Infinity;
    for (const f of faces) {
      if (f.u1 - f.u0 < Math.min(it.w, 40)) continue;
      const along = f.along === 'x' ? wx : wy;
      const perp = f.along === 'x' ? wy : wx;
      const dist = Math.abs(perp - f.coord);
      const outside = along < f.u0 ? f.u0 - along : along > f.u1 ? along - f.u1 : 0;
      const d = Math.hypot(dist, outside);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    if (!best || bestD > maxDist) return null;
    const f = best;
    const rot = ((Math.round((Math.atan2(-f.nx, f.ny) * 180) / Math.PI) % 360) + 360) % 360;
    const half = it.w / 2;
    let along = f.along === 'x' ? wx : wy;
    if (f.u1 - f.u0 >= it.w) along = clamp(along, f.u0 + half, f.u1 - half);
    const off = it.d / 2 + (it.type === 'curtain' ? 3 : WALL_TYPES.has(it.type) ? 0.5 : 1);
    const x = f.along === 'x' ? along : f.coord + f.nx * off;
    const y = f.along === 'x' ? f.coord + f.ny * off : along;
    return { x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2, rot };
  }
  snapSelectedToWall() {
    const its = store.selectedItems().filter((i) => store.canMove(i));
    if (!its.length) return;
    store.change(() => {
      for (const it of its) {
        // szukaj ściany za plecami mebla (kierunek -Y lokalnie), potem najbliższej
        const [bx, by] = toWorld(0, -it.d / 2 - 1, it.x, it.y, it.rot || 0);
        const pl = this.wallPlacement(it, bx, by, 400) || this.wallPlacement(it, it.x, it.y, 400);
        if (pl) {
          // jeśli mebel stoi już przodem do innej ściany, zachowaj kierunek tylko gdy to ta sama ściana
          Object.assign(it, pl);
        }
      }
    });
  }

  // ---------------------------------------------------------------- wykończenia
  renderFinishTab(body) {
    const p = store.project;
    const L = p.layout;
    const S = p.settings;
    add(body,
      h('p', { class: 'muted small' }, 'Kliknij ścianę na rzucie (kolorowy pas przy ścianie) lub w widoku 3D, aby wybrać farbę, beton dekoracyjny, lamele lub płytki. Kliknij podłogę, aby zmienić podłogę pomieszczenia.'),
      h('p', { class: 'muted small' }, 'Paleta „Stan po odbiorze” pokazuje białe ściany i panele, czyli to, co zwykle dostaje się w standardzie. Pozostałe to pomysły na malowanie, lamele i płytki. Ich kosztu nie ma w cenach układów.'),
      h('h3', {}, 'Palety'),
    );
    const withFurn = h('input', { type: 'checkbox', checked: !!this.palFurniture, onchange: (e) => (this.palFurniture = e.target.checked) });
    const stylesEl = h('div', { class: 'styles pals' });
    for (const [id, P] of Object.entries(PALETTES)) {
      add(stylesEl, h('button', { class: 'btn pal-btn', title: P.d, onclick: () => this.applyPaletteToCurrent(id, withFurn.checked) },
        h('span', { class: 'pal-strip' }, ...paletteSwatches(P).map(([c]) => h('i', { style: { background: c } }))),
        h('span', {}, P.n),
      ));
    }
    add(body,
      stylesEl,
      h('label', { class: 'row chk' }, h('span', {}, 'Przemaluj też meble (na próbę, sklepowe kolory są inne)'), withFurn),
    );

    add(body, h('h3', {}, 'Pomieszczenia'));
    for (const r of L.rooms) {
      const faces = computeFaces(L).filter((f) => f.room === r.id);
      const cur = new Set(faces.map((f) => faceFinish(p, f)));
      const box = h('div', { class: 'room-card' + (store.other?.kind === 'room' && store.other.id === r.id ? ' sel' : '') },
        h('div', { class: 'room-head', onclick: () => store.selectOther('room', r.id) }, h('b', {}, r.name), h('span', { class: 'muted' }, fmtArea(polyArea(r.poly)))),
        h('label', { class: 'row' }, h('span', {}, 'Podłoga'), selectOf(Object.entries(FLOORS).map(([k, v]) => [k, v.n]), r.floor, (v) => store.change(() => (r.floor = v)))),
        h('label', { class: 'row' }, h('span', {}, 'Wszystkie ściany'), selectOf([['', cur.size > 1 ? '— różne —' : ''], ...Object.entries(FINISHES).map(([k, v]) => [k, v.n])], cur.size === 1 ? [...cur][0] : '', (v) => v && this.setRoomFinish(r.id, v))),
      );
      add(body, box);
    }
    add(body, h('h3', {}, 'Stolarka i detale'));
    const doorOpts = [['white', 'Białe'], ['light_grey', 'Jasnoszare'], ['graphite', 'Grafitowe'], ['black', 'Czarne'], ['oak_artisan', 'Dąb artisan'], ['oak_natural', 'Dąb naturalny']];
    add(body,
      h('label', { class: 'row' }, h('span', {}, 'Drzwi wewnętrzne'), selectOf(doorOpts, S.doorColor, (v) => store.change(() => (S.doorColor = v)))),
      h('label', { class: 'row' }, h('span', {}, 'Okna (ramy)'), selectOf([['white', 'Białe'], ['graphite', 'Grafitowe'], ['black', 'Czarne']], S.frameColor, (v) => store.change(() => (S.frameColor = v)))),
      h('label', { class: 'row' }, h('span', {}, 'Listwy przypodłogowe'), selectOf([['white', 'Białe'], ['black', 'Czarne'], ['graphite', 'Grafitowe'], ['oak_artisan', 'Dąb artisan'], ['none', 'Brak (bezlistwowo)']], S.skirting, (v) => store.change(() => (S.skirting = v)))),
      h('label', { class: 'row' }, h('span', {}, 'Kolor sufitu'), h('input', { type: 'color', value: S.ceilingColor || '#f4f4f2', onchange: (e) => store.change(() => (S.ceilingColor = e.target.value)) })),
    );
    add(body, h('p', { class: 'muted small' }, 'Wskazówka: lamele i beton jako wykończenie całej ściany wybierzesz tutaj; pojedyncze panele (np. pas lameli za TV) znajdziesz w katalogu w kategorii „Lamele i beton”.'));
  }
  setRoomFinish(roomId, fin) {
    store.change((p) => {
      for (const f of computeFaces(p.layout).filter((x) => x.room === roomId)) p.finishes[f.key] = fin;
    });
  }

  // ---------------------------------------------------------------- układ
  renderLayoutTab(body) {
    const p = store.project;
    const L = p.layout;
    const S = p.settings;
    const total = L.rooms.reduce((a, r) => a + polyArea(r.poly), 0);
    const dev = Object.values(DEV_AREAS).reduce((a, v) => a + v, 0);
    const m2 = (v) => v.toFixed(2).replace('.', ',');
    add(body,
      h('div', { class: 'note info' },
        h('b', {}, 'Wymiary pochodzą z projektu dewelopera. '),
        'Są odczytane z rysunków wektorowych, z odjętym tynkiem. Powierzchnie zgadzają się z tabelą co do 0,02 m². Na budowie zdarzają się odchyłki 1–3 cm, dlatego po odbiorze zmierz pokoje i wpisz wyniki w tabelę „Pomiary po odbiorze”.',
      ),
      layoutChanged(L) ? h('p', { class: 'small' }, 'Ten projekt ma już poprawione wymiary. Nowe układy też mogą z nich korzystać: zaznacz to w oknie „Układy”.') : null,
      h('h3', {}, 'Pomieszczenia'),
    );
    const tbl = h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, 'Nazwa'), h('th', {}, 'Wymiary'), h('th', { class: 'r' }, 'Projekt'), h('th', { class: 'r' }, 'Teraz')));
    for (const r of L.rooms) {
      const b = polyBounds(r.poly);
      add(tbl, h('tr', { class: store.other?.id === r.id ? 'sel' : '', onclick: () => store.selectOther('room', r.id) },
        h('td', {}, r.name), h('td', {}, `${Math.round(b.x1 - b.x0)}×${Math.round(b.y1 - b.y0)}`), h('td', { class: 'r muted' }, DEV_AREAS[r.id] ? m2(DEV_AREAS[r.id]) : '–'), h('td', { class: 'r' }, m2(polyArea(r.poly) / 10000))));
    }
    add(tbl, h('tr', { class: 'sum' }, h('td', {}, 'Razem [m²]'), h('td', {}), h('td', { class: 'r muted' }, m2(dev)), h('td', { class: 'r' }, m2(total / 10000))));
    add(body, tbl);

    this.measureForm(body);

    // łazienka, wysokość, podkład
    add(body,
      h('h3', {}, 'Łazienka'),
      h('div', { class: 'seg full' },
        h('button', { class: S.bath === 'tub' ? 'on' : '', onclick: () => store.setBath('tub') }, 'Wanna'),
        h('button', { class: S.bath === 'shower' ? 'on' : '', onclick: () => store.setBath('shower') }, 'Prysznic'),
      ),
      h('h3', {}, 'Ustawienia'),
      h('label', { class: 'row' }, h('span', {}, 'Podkład (rysunek dewelopera)'), h('input', { type: 'checkbox', checked: this.plan.opts.underlay, onchange: (e) => {
        this.plan.setUnderlay(e.target.checked);
        this.syncPlanToggles();
      } })),
      h('label', { class: 'row' }, h('span', {}, 'Przezroczystość podkładu'), h('input', { type: 'range', min: 0.1, max: 1, step: 0.05, value: this.plan.opts.underlayOpacity, oninput: (e) => {
        this.plan.opts.underlayOpacity = +e.target.value;
        this.plan.render();
      } })),
      h('label', { class: 'row' }, h('span', {}, 'Odblokuj elementy stałe'), h('input', { type: 'checkbox', checked: S.unlockFixed, title: 'Pozwala przesuwać kuchenkę, zlew i wyposażenie łazienki', onchange: (e) => store.change(() => (S.unlockFixed = e.target.checked)) })),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', onclick: () => this.addWall() }, '+ Ścianka działowa'),
        h('button', { class: 'btn danger', onclick: async () => (await ask('Przywrócić ściany i wymiary z projektu dewelopera? Meble zostaną i wrócą na swoje miejsca przy ścianach.', { ok: 'Przywróć', danger: true })) && store.resetLayout() }, 'Przywróć projekt'),
      ),
    );
  }
  // Pomiary po odbiorze: puste pole = wymiar z projektu. Po wpisaniu ustawiają się ściany, a za nimi meble.
  measureForm(body) {
    const p = store.project, L = p.layout, L0 = LAYOUTS[LAYOUT_ID], M = L.measured || {};
    const num = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
    const tbl = h('table', { class: 'tbl measure' }, h('tr', {}, h('th', {}, 'Odległość'), h('th', { class: 'r' }, 'Projekt'), h('th', { class: 'r' }, 'Zmierzone')));
    const row = (n, d, plan, val, save) => {
      const inp = h('input', { type: 'text', inputmode: 'decimal', class: 'num', value: val ? num(val) : '', placeholder: '–', 'aria-label': `${n}, zmierzone [cm]`, onchange: (e) => {
        const v = parseFloat(e.target.value.replace(',', '.'));
        if (e.target.value.trim() && !(Math.abs(v - plan) <= Math.max(25, plan * 0.1))) {
          this.toast(`Sprawdź tę liczbę: w projekcie jest ${num(plan)} cm. Wpisz centymetry, np. ${num(plan - 1.5)}.`);
          e.target.value = val ? num(val) : '';
          return;
        }
        // chwila zwłoki, żeby kursor zdążył przejść do następnego pola
        setTimeout(() => store.project === p && save(v > 0 ? v : 0));
      } });
      add(tbl, h('tr', {}, h('td', {}, n, h('small', {}, d)), h('td', { class: 'r muted' }, num(plan)), h('td', { class: 'r' }, inp)));
    };
    for (const m of MEASURES) row(m.n, m.d, measureValue(L0, m), M[m.id], (v) => store.change((q) => {
      const N = applyMeasures(q.layout, { ...(q.layout.measured || {}), [m.id]: v });
      q.items = moveItems(q.layout, N, q.items);
      q.layout = N;
    }));
    row('Wysokość', 'od podłogi do sufitu', L0.height, L.height !== L0.height ? L.height : 0, (v) => store.change((q) => (q.layout.height = v || L0.height)));
    const off = MEASURES.filter((m) => M[m.id]).map((m) => Math.abs(measureValue(L, m) - M[m.id])).reduce((a, v) => Math.max(a, v), 0);
    add(body,
      h('h3', {}, 'Pomiary po odbiorze [cm]'),
      h('p', { class: 'small muted' }, 'Mierz przy podłodze, najlepiej laserem. Puste pole oznacza wymiar z projektu. Ściany ustawią się same, a meble pójdą za nimi.'),
      tbl,
      off > 0.4 ? h('p', { class: 'small bad-txt' }, `! Te pomiary nie zgadzają się ze sobą (różnica do ${num(off)} cm). Zmierz jeszcze raz: sypialnia ze ścianką i salonem powinny dać tyle samo co łazienka, przedpokój i kuchnia z ich ściankami.`) : null,
    );
  }
  addWall() {
    const [x, y] = this.defaultInsertPoint();
    const w = { id: uid('w'), x: Math.round(x - 60), y: Math.round(y - 6), w: 120, h: 12, kind: 'part' };
    store.change((p) => p.layout.walls.push(w));
    store.selectOther('wall', w.id);
  }

  // ======================================================================= panel właściwości
  propsSignature() {
    const o = store.other;
    return `${store.mode}|${store.sel.join(',')}|${o ? o.kind + ':' + o.id : ''}`;
  }
  renderProps(force = false) {
    const panel = $('#props');
    const sig = this.propsSignature();
    const active = document.activeElement;
    if (!force && sig === this.propsKey && panel.contains(active) && active.matches('input,textarea,select')) {
      this.updatePropValues();
      return;
    }
    this.propsKey = sig;
    const scroll = panel.scrollTop;
    panel.innerHTML = '';
    const p = store.project;
    if (!p) return;
    add(panel, h('button', { class: 'sheet-handle', title: 'Rozwiń / zwiń panel', 'aria-label': 'Rozwiń lub zwiń panel', onclick: () => document.body.classList.toggle('sheet-full') }, h('i')));
    const sel = store.selectedItems();
    document.body.classList.toggle('has-sel', !!(sel.length || store.other));
    if (sel.length === 1) this.itemProps(panel, sel[0]);
    else if (sel.length > 1) this.multiProps(panel, sel);
    else if (store.other?.kind === 'face') this.faceProps(panel, store.other.id);
    else if (store.other?.kind === 'room') this.roomProps(panel, store.other.id);
    else if (store.other?.kind === 'wall') this.wallProps(panel, store.other.id);
    else if (store.other?.kind === 'opening') this.openingProps(panel, store.other.id);
    else if (store.other?.kind === 'elec' && store.elec(store.other.id)) elecProps(this, panel, store.other.id);
    else this.emptyProps(panel);
    panel.scrollTop = scroll;
    // podświetlenie zaznaczenia w listach bocznych
    if (this.tab !== 'catalog' && !panel.contains(active)) this.renderSidebar();
  }
  // aktualizacja wartości pól bez przebudowy (podczas przeciągania)
  updatePropValues() {
    const panel = $('#props');
    for (const el of panel.querySelectorAll('[data-bind]')) {
      if (el === document.activeElement) continue;
      const v = el._get?.();
      if (v !== undefined) el.value = v;
    }
  }
  head(panel, title, sub, closeFn) {
    add(panel, h('div', { class: 'props-head' },
      h('div', {}, h('div', { class: 'props-title' }, title), sub ? h('div', { class: 'muted small' }, sub) : null),
      h('button', { class: 'btn icon', title: 'Zamknij', onclick: closeFn || (() => {
        store.select([]);
        store.selectOther(null);
      }) }, '×'),
    ));
  }
  emptyProps(panel) {
    const p = store.project;
    const t = shoppingTotals(p);
    const n = p.items.filter((i) => !i.fixed).length;
    const line = (l, v) => h('div', {}, h('span', {}, l), h('span', {}, v));
    add(panel,
      h('div', { class: 'props-title' }, p.name),
      h('p', { class: 'muted small' }, 'Mieszkanie nr 16, 38,90 m², balkon na wschód'),
      n ? h('div', { class: 'sum' },
        h('div', { class: 'sum-main' }, h('span', {}, 'Razem'), h('b', {}, fmtMoney(t.all))),
        h('div', { class: 'sum-list' }, t.tv ? line('telewizor', fmtMoney(t.tv)) : null, line('na wprowadzenie (bez TV)', fmtMoney(t.start)), line('później', fmtMoney(t.later))),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn sm', onclick: () => this.openTab('shop') }, 'Lista zakupów'), h('button', { class: 'btn sm', onclick: () => this.openTab('install') }, 'Czy pasuje do gniazdek?')),
      ) : h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => this.showGallery() }, '✦ Wybierz gotowy układ')),
    );
    const tips = {
      furnish: ['Kliknij mebel: zobaczysz cenę, link do sklepu i zamienniki.', 'Zakładka „Meble” podmienia całe pokoje jednym kliknięciem.', 'R / Q / E obraca, Delete usuwa, Ctrl+D kopiuje, strzałki przesuwają (Shift: 10 cm).', 'Czerwony obrys oznacza kolizję, pomarańczowy zablokowane drzwi.'],
      finish: ['Kliknij ścianę lub podłogę na rzucie albo w 3D.', 'Palety zmieniają wszystkie ściany i podłogi naraz.'],
      layout: ['Kliknij ścianę lub okno, aby wpisać wymiar.', 'Przeciągnij ścianę, a pokoje dopasują się same.'],
      install: ['Kliknij gniazdko: zobaczysz wysokość, położenie i co je zasłania.', 'Liczby przy symbolach to wysokość nad podłogą w cm.'],
    }[store.mode] || [];
    add(panel, h('ul', { class: 'tips' }, ...tips.map((q) => h('li', {}, q))));
  }

  // ---- mebel
  itemProps(panel, it) {
    const T = TYPES[it.type] || { label: it.type, slots: [] };
    const movable = store.canMove(it);
    const set = (fn) => store.change(() => fn(it));
    this.head(panel, it.name || T.label, T.label + (it.fixed ? ' · element stały' : ''));
    if (movable) {
      // szybkie akcje (na telefonie na samej górze panelu)
      const rot = (d) => set((i) => (i.rot = ((((i.rot || 0) + d) % 360) + 360) % 360));
      add(panel, h('div', { class: 'quick' },
        h('button', { class: 'btn', title: 'Obróć w lewo', onclick: () => rot(-90) }, h('b', {}, '⟲'), h('span', {}, '90°')),
        h('button', { class: 'btn', title: 'Obróć w prawo', onclick: () => rot(90) }, h('b', {}, '⟳'), h('span', {}, '90°')),
        h('button', { class: 'btn', title: 'Dosuń tyłem do ściany', onclick: () => this.snapSelectedToWall() }, h('b', {}, '⇥'), h('span', {}, 'Do ściany')),
        h('button', { class: 'btn', title: 'Duplikuj', onclick: () => store.duplicateSelected() }, h('b', {}, '⧉'), h('span', {}, 'Kopia')),
        h('button', { class: 'btn danger', title: 'Usuń', onclick: () => store.deleteSelected() }, h('b', {}, '✕'), h('span', {}, 'Usuń')),
      ));
    }
    if (it.fixed) {
      add(panel, h('div', { class: 'note small' }, store.project.settings.unlockFixed ? 'Element stały (odblokowany do przesuwania).' : 'Element stały z projektu – zostaje na miejscu. Możesz zmienić jego kolor/opcje. Aby przesunąć, odblokuj w zakładce „Wymiary”.'));
      if (it.id === 'fx-bath') {
        const S = store.project.settings;
        add(panel, h('div', { class: 'seg full' },
          h('button', { class: S.bath === 'tub' ? 'on' : '', onclick: () => store.setBath('tub') }, 'Wanna'),
          h('button', { class: S.bath === 'shower' ? 'on' : '', onclick: () => store.setBath('shower') }, 'Prysznic'),
        ));
      }
    }
    if (!it.fixed) productSection(this, panel, it);
    add(panel, h('label', { class: 'row' }, h('span', {}, 'Nazwa'), h('input', { type: 'text', value: it.name || '', onchange: (e) => set((i) => (i.name = e.target.value)) })));
    if (!it.fixed) purchaseSection(this, panel, it);

    // wymiary
    const dimsBox = h('div', { class: 'grid3' });
    const field = (label, key, opts = {}) => {
      const inp = numInput(it[key], (v) => set((i) => {
        i[key] = opts.min !== undefined ? Math.max(opts.min, v) : v;
        if (opts.after) opts.after(i);
      }), { step: opts.step || 1, disabled: opts.disabled });
      inp.dataset.bind = key;
      inp._get = () => fmtNum(store.item(it.id)?.[key]);
      return h('label', { class: 'fld' }, h('span', {}, label), inp);
    };
    const resizable = movable || it.fixed;
    add(dimsBox,
      field('Szerokość', 'w', { min: 1, disabled: !resizable }),
      field('Głębokość', 'd', { min: 0.5, disabled: !resizable }),
      field('Wysokość', 'h', { min: 0.5, disabled: !resizable }),
      field('X', 'x', { step: 1, disabled: !movable }),
      field('Y', 'y', { step: 1, disabled: !movable }),
      field('Obrót °', 'rot', { step: 15, disabled: !movable, after: (i) => (i.rot = ((Math.round(i.rot) % 360) + 360) % 360) }),
    );
    add(panel, h('h4', {}, 'Wymiary i położenie [cm]'), dimsBox);
    if (it.prod && movable) add(panel, h('p', { class: 'small muted' }, 'To wymiary ze sklepu. Zmieniaj je tylko na próbę.'));
    const layer = typeLayer(it.type);
    if (layer === 'wall' || layer === 'ceiling' || it.elev || ['box', 'cylinder', 'tvstand', 'nightstand', 'dresser', 'wallshelf', 'shelf'].includes(it.type)) {
      add(panel, h('div', { class: 'grid3' }, field(layer === 'ceiling' ? 'Wys. zawieszenia' : 'Nad podłogą', 'elev', { min: 0, disabled: !movable })));
    }
    if (movable) {
      add(panel, h('div', { class: 'btn-row' },
        h('button', { class: 'btn sm', title: 'Obróć w lewo (Q)', onclick: () => set((i) => (i.rot = (((i.rot || 0) - 90) % 360 + 360) % 360)) }, '⟲ 90°'),
        h('button', { class: 'btn sm', title: 'Obróć w prawo (E)', onclick: () => set((i) => (i.rot = ((i.rot || 0) + 90) % 360)) }, '⟳ 90°'),
        h('button', { class: 'btn sm', title: 'Dosuń tyłem do najbliższej ściany', onclick: () => this.snapSelectedToWall() }, '⇥ Do ściany'),
        it.prod ? null : h('button', { class: 'btn sm', title: 'Zamień szerokość z głębokością', onclick: () => set((i) => ([i.w, i.d] = [i.d, i.w])) }, '⇄ W↔D'),
        wallButton(this, it),
      ));
    }

    // parametry typu
    const params = (T.params || []).filter((pr) => (!pr.when || pr.when(it.params || {})) && !fixedByLook(it, pr.k));
    if (params.length) {
      add(panel, h('h4', {}, 'Opcje'));
      for (const pr of params) add(panel, this.paramField(it, pr));
    }
    if (it.type === 'corner' && movable) {
      const gapInp = numInput(this.cornerGap ?? 25, (v) => (this.cornerGap = clamp(v, 0, 150)), { step: 5, title: 'Odstęp stolika od siedzisk [cm]' });
      add(panel,
        h('div', { class: 'note small' }, 'Narożnik „owija się” wokół stolika – stolik może stać w zatoce narożnika bez kolizji. Kształt U obejmuje stolik z trzech stron.'),
        h('div', { class: 'row' }, h('span', {}, 'Odstęp stolika od siedzisk [cm]'), gapInp),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn sm primary', onclick: () => this.placeTableInCorner(it, this.cornerGap ?? 25) }, '⊡ Dosuń stolik do narożnika')),
      );
    }

    // materiały
    if (it.prod && (T.slots || []).length) add(panel, h('p', { class: 'small muted' }, 'Kolory poniżej zmieniają tylko rysunek. Wersje dostępne w sklepie zobaczysz po kliknięciu linku.'));
    for (const [key, label] of T.slots || []) {
      add(panel, h('h4', {}, label + ': ', h('span', { class: 'muted' }, MATS[it[key]]?.n || it[key])));
      add(panel, this.matPalette(it[key], (m) => set((i) => (i[key] = m))));
    }

    add(panel,
      h('div', { class: 'checks' },
        !it.fixed ? h('label', {}, h('input', { type: 'checkbox', checked: !!it.locked, onchange: (e) => set((i) => (i.locked = e.target.checked)) }), ' Zablokuj położenie') : null,
        h('label', {}, h('input', { type: 'checkbox', checked: !!it.hidden, onchange: (e) => set((i) => (i.hidden = e.target.checked)) }), ' Ukryj w 3D'),
      ),
    );
    if (!it.fixed) {
      add(panel, h('div', { class: 'btn-row' },
        h('button', { class: 'btn', onclick: () => store.duplicateSelected() }, 'Duplikuj'),
        h('button', { class: 'btn danger', onclick: () => store.deleteSelected() }, 'Usuń'),
      ));
    }
  }
  paramField(it, pr) {
    const cur = it.params?.[pr.k];
    const setP = (v) => {
      store.change(() => {
        it.params = { ...(it.params || {}), [pr.k]: v };
        this.paramSideEffects(it, pr.k, v);
      });
      if (pr.type === 'select' || pr.type === 'bool') this.renderProps(true);
    };
    if (it.type === 'corner' && pr.type === 'number' && cur === undefined) {
      const dims = cornerDims(it);
      return h('label', { class: 'row' }, h('span', {}, pr.label), numInput(dims[pr.k] ?? '', (v) => setP(v), { step: 1 }));
    }
    if (pr.type === 'bool') {
      return h('label', { class: 'row chk' }, h('span', {}, pr.label), h('input', { type: 'checkbox', checked: !!cur, onchange: (e) => setP(e.target.checked) }));
    }
    if (pr.type === 'select') {
      return h('label', { class: 'row' }, h('span', {}, pr.label), selectOf(pr.options.map(([v, l]) => [String(v), l]), String(cur ?? pr.options[0][0]), (v) => {
        const num = pr.options.find(([o]) => String(o) === v)?.[0];
        setP(num);
      }));
    }
    if (pr.type === 'pattern') {
      return h('label', { class: 'row' }, h('span', {}, pr.label), selectOf(Object.entries(RUG_PATTERNS), cur || 'plain', setP));
    }
    if (pr.type === 'floor') {
      return h('label', { class: 'row' }, h('span', {}, pr.label), selectOf(Object.entries(FLOORS).map(([k, v]) => [k, v.n]), cur || 'tiles_light', setP));
    }
    return h('label', { class: 'row' }, h('span', {}, pr.label), numInput(cur ?? '', (v) => setP(v), { step: pr.k === 'gap' || pr.k === 'slatW' ? 0.5 : 1 }));
  }
  // automatyczne wymiary po zmianie parametru (TV, łóżko)
  paramSideEffects(it, k, v) {
    if (it.type === 'tv' && (k === 'inch' || k === 'stand')) onTvParam(this, store.project, it, k, v);
    if (it.type === 'bed' && k === 'mw') {
      it.w = v + 12;
      it.name = `Łóżko ${v}×200`;
      delete it.prod;
      Object.assign(it, { price: 0, link: '' });
    }
  }
  // Stolik w „zatoce” narożnika: najbliższy stolik kawowy (albo nowy) ustawiany przy siedziskach
  placeTableInCorner(c, gap = 25) {
    const p = store.project;
    const k = cornerDims(c);
    const hw = c.w / 2, hd = c.d / 2;
    const bx0 = -hw + k.cw, bx1 = k.U ? hw - k.cw2 : hw, by0 = -hd + k.md;
    const sign = k.mirror ? -1 : 1;
    const [bcx, bcy] = toWorld(sign * (bx0 + bx1) / 2, by0 + 40, c.x, c.y, c.rot || 0);
    let t = p.items
      .filter((i) => i.type === 'coffeetable' && store.canMove(i))
      .sort((a, b) => Math.hypot(a.x - bcx, a.y - bcy) - Math.hypot(b.x - bcx, b.y - bcy))[0];
    const isNew = !t || Math.hypot(t.x - bcx, t.y - bcy) > 450;
    if (isNew) t = itemFromTemplate(findTemplate(k.U ? 'coffee_round' : 'coffee_oak'), 0, 0, 0);
    const tw = t.w, td = t.d;
    const lx = k.U ? (bx0 + bx1) / 2 : Math.min(bx0 + gap + tw / 2, bx1 - tw / 2);
    const ly = by0 + gap + td / 2;
    const [wx, wy] = toWorld(sign * lx, ly, c.x, c.y, c.rot || 0);
    const pos = { x: Math.round(wx * 10) / 10, y: Math.round(wy * 10) / 10, rot: c.rot || 0 };
    if (isNew) {
      store.addItems([{ ...t, ...pos }], false);
      this.toast('Dodano stolik w narożniku – możesz go dowolnie zmienić.');
    } else {
      store.change(() => Object.assign(t, pos));
      this.toast('Stolik dosunięty do narożnika.');
    }
  }
  matPalette(cur, onPick) {
    const wrap = h('div', { class: 'palette' });
    const row = h('div', { class: 'pal-row' });
    for (const g of MAT_GROUPS) {
      for (const [k, m] of Object.entries(MATS)) {
        if (m.g !== g) continue;
        add(row, h('button', { class: 'swatch' + (k === cur ? ' on' : ''), title: m.n, style: { background: swatchBg(this, k) }, onclick: () => onPick(k) }));
      }
      add(row, h('span', { class: 'pal-gap' }));
    }
    add(wrap, row);
    return wrap;
  }

  multiProps(panel, sel) {
    this.head(panel, `Zaznaczono: ${sel.length}`, sel.map((i) => i.name).slice(0, 4).join(', ') + (sel.length > 4 ? '…' : ''));
    const free = sel.filter((i) => !i.fixed);
    add(panel, h('h4', {}, 'Kolor / materiał (główny)'), this.matPalette(null, (m) => store.change(() => free.forEach((i) => (i.mat = m)))));
    add(panel, h('h4', {}, 'Materiał dodatkowy (nogi, fronty, blat…)'), this.matPalette(null, (m) => store.change(() => free.forEach((i) => (i.mat2 = m)))));
    const al = (fn) => store.change(() => {
      const movable = sel.filter((i) => store.canMove(i));
      fn(movable);
    });
    add(panel,
      h('h4', {}, 'Wyrównanie'),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn sm', onclick: () => al((a) => { const v = Math.min(...a.map((i) => i.x)); a.forEach((i) => (i.x = v)); }) }, '⇤ X'),
        h('button', { class: 'btn sm', onclick: () => al((a) => { const v = a.reduce((s, i) => s + i.x, 0) / a.length; a.forEach((i) => (i.x = Math.round(v))); }) }, 'Środek X'),
        h('button', { class: 'btn sm', onclick: () => al((a) => { const v = Math.min(...a.map((i) => i.y)); a.forEach((i) => (i.y = v)); }) }, '⤒ Y'),
        h('button', { class: 'btn sm', onclick: () => al((a) => { const v = a.reduce((s, i) => s + i.y, 0) / a.length; a.forEach((i) => (i.y = Math.round(v))); }) }, 'Środek Y'),
      ),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', onclick: () => store.duplicateSelected() }, 'Duplikuj'),
        h('button', { class: 'btn danger', onclick: () => store.deleteSelected() }, 'Usuń'),
      ),
    );
  }

  // ---- lico ściany
  faceProps(panel, key) {
    const p = store.project;
    const f = computeFaces(p.layout).find((x) => x.key === key);
    if (!f) return this.emptyProps(panel);
    const cur = faceFinish(p, f);
    this.head(panel, 'Ściana', faceLabel(p.layout, f));
    const set = (fin) => store.change(() => (p.finishes[key] = fin));
    add(panel, this.finishPalette(cur, set));
    add(panel,
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', onclick: () => this.setRoomFinish(f.room, cur) }, 'Zastosuj na cały pokój'),
        h('button', { class: 'btn', onclick: () => store.change(() => delete p.finishes[key]) }, 'Domyślne'),
      ),
      h('p', { class: 'muted small' }, `Wymiary ściany: ${Math.round(f.u1 - f.u0)} × ${p.layout.height} cm · powierzchnia ok. ${((f.u1 - f.u0) * p.layout.height / 10000 - f.holes.reduce((a, hh) => a + (hh.u1 - hh.u0) * (hh.v1 - hh.v0), 0) / 10000).toFixed(1).replace('.', ',')} m²`),
    );
  }
  finishPalette(cur, onPick) {
    const wrap = h('div', { class: 'palette fin' });
    for (const g of FINISH_GROUPS) {
      add(wrap, h('div', { class: 'pal-label' }, g));
      const row = h('div', { class: 'pal-row big' });
      for (const [k, m] of Object.entries(FINISHES)) {
        if (m.g !== g) continue;
        add(row, h('button', { class: 'swatch big' + (k === cur ? ' on' : ''), title: m.n, style: { background: finishBg(this, k) }, onclick: () => onPick(k) }, h('span', {}, m.n)));
      }
      add(wrap, row);
    }
    return wrap;
  }
  roomProps(panel, id) {
    const p = store.project;
    const r = p.layout.rooms.find((x) => x.id === id);
    if (!r) return this.emptyProps(panel);
    const b = polyBounds(r.poly);
    this.head(panel, r.name, `${fmtArea(polyArea(r.poly))} · ${Math.round(b.x1 - b.x0)}×${Math.round(b.y1 - b.y0)} cm (obrys)`);
    add(panel, h('label', { class: 'row' }, h('span', {}, 'Nazwa'), h('input', { type: 'text', value: r.name, onchange: (e) => store.change(() => (r.name = e.target.value)) })));
    add(panel, h('h4', {}, 'Podłoga'));
    const fl = h('div', { class: 'pal-row big' });
    for (const [k, m] of Object.entries(FLOORS)) {
      add(fl, h('button', { class: 'swatch big' + (k === r.floor ? ' on' : ''), title: m.n, style: { background: floorBg(this, k) }, onclick: () => store.change(() => (r.floor = k)) }, h('span', {}, m.n)));
    }
    add(panel, fl);
    add(panel, h('h4', {}, 'Wszystkie ściany pokoju'), this.finishPalette(null, (fin) => this.setRoomFinish(r.id, fin)));
  }

  // ---- ściana (układ)
  wallProps(panel, id) {
    const p = store.project;
    const L = p.layout;
    const w = L.walls.find((x) => x.id === id);
    if (!w) return this.emptyProps(panel);
    const W = () => store.project.layout.walls.find((x) => x.id === id) || w;
    const horiz = wallIsHoriz(w);
    const kinds = [['ext', 'Zewnętrzna'], ['bear', 'Nośna'], ['part', 'Działowa'], ['shaft', 'Szacht / słup']];
    this.head(panel, 'Ściana', `${kinds.find((k) => k[0] === w.kind)?.[1] || ''} · ${horiz ? 'pozioma' : 'pionowa'}`);
    const bindW = (label, get, setv) => {
      const inp = numInput(get(), (v) => store.change(() => setv(v)));
      inp.dataset.bind = '1';
      inp._get = () => fmtNum(get());
      return h('label', { class: 'fld' }, h('span', {}, label), inp);
    };
    add(panel,
      h('label', { class: 'row' }, h('span', {}, 'Rodzaj'), selectOf(kinds, w.kind, (v) => store.change(() => (w.kind = v)))),
      h('div', { class: 'grid2' },
        bindW('Początek ' + (horiz ? 'X' : 'Y'), () => wallStart(W()), (v) => (W()[horiz ? 'x' : 'y'] = v)),
        bindW('Długość', () => wallLen(W()), (v) => (W()[horiz ? 'w' : 'h'] = Math.max(5, v))),
        bindW('Położenie ' + (horiz ? 'Y' : 'X'), () => W()[horiz ? 'y' : 'x'], (v) => pushWall(store.project, id, v - W()[horiz ? 'y' : 'x'])),
        bindW('Grubość', () => wallThick(W()), (v) => (W()[horiz ? 'h' : 'w'] = Math.max(5, v))),
      ),
      h('p', { class: 'muted small' }, 'Zmiana „Położenia” przesuwa ścianę razem z krawędziami pokoi i meblami. Wymiary po odbiorze wygodniej wpisać w zakładce „Wymiary”.'),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', onclick: () => this.addOpening(w, 'door') }, '+ Drzwi'),
        h('button', { class: 'btn', onclick: () => this.addOpening(w, 'window') }, '+ Okno'),
        h('button', { class: 'btn', onclick: () => this.addOpening(w, 'balcony') }, '+ Drzwi balk.'),
      ),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn danger', onclick: async () => {
        if (!(await ask('Usunąć tę ścianę razem z jej oknami i drzwiami?', { ok: 'Usuń', danger: true }))) return;
        store.change(() => {
          L.walls = L.walls.filter((x) => x.id !== w.id);
          L.openings = L.openings.filter((o) => o.wall !== w.id);
        });
        store.selectOther(null);
      } }, 'Usuń ścianę')),
    );
  }
  addOpening(w, type) {
    const defs = { door: { len: 80, sill: 0, ht: 205, hinge: 'a', swing: 1 }, window: { len: 120, sill: 85, ht: 150 }, balcony: { len: 90, sill: 0, ht: 235, hinge: 'b', swing: -1 } }[type];
    const len = Math.min(defs.len, wallLen(w) - 10);
    const o = { id: uid('o'), wall: w.id, type, off: Math.round((wallLen(w) - len) / 2), ...defs, len };
    store.change((p) => p.layout.openings.push(o));
    store.selectOther('opening', o.id);
  }
  openingProps(panel, id) {
    const p = store.project;
    const L = p.layout;
    const o = L.openings.find((x) => x.id === id);
    if (!o) return this.emptyProps(panel);
    const w = L.walls.find((x) => x.id === o.wall);
    const types = [['door', 'Drzwi wewnętrzne'], ['entry', 'Drzwi wejściowe'], ['window', 'Okno'], ['balcony', 'Drzwi balkonowe']];
    this.head(panel, types.find((t) => t[0] === o.type)?.[1] || 'Otwór', `w ścianie ${w ? (wallIsHoriz(w) ? 'poziomej' : 'pionowej') : ''}`);
    const bind = (label, key, min = 0) => {
      const inp = numInput(o[key], (v) => store.change(() => {
        o[key] = Math.max(min, v);
        if (w) o.off = clamp(o.off, 0, Math.max(0, wallLen(w) - o.len));
      }));
      inp.dataset.bind = key;
      inp._get = () => fmtNum(L.openings.find((x) => x.id === id)?.[key]);
      return h('label', { class: 'fld' }, h('span', {}, label), inp);
    };
    add(panel,
      h('label', { class: 'row' }, h('span', {}, 'Rodzaj'), selectOf(types, o.type, (v) => store.change(() => {
        o.type = v;
        if (v === 'window') Object.assign(o, { sill: 85, ht: 150 });
        else if (v === 'balcony') Object.assign(o, { sill: 0, ht: 235 });
        else Object.assign(o, { sill: 0, ht: v === 'entry' ? 210 : 205 });
      }))),
      h('div', { class: 'grid2' }, bind('Odległość od początku', 'off'), bind('Szerokość', 'len', 30), bind('Parapet / próg', 'sill'), bind('Wysokość', 'ht', 50)),
    );
    if (o.type !== 'window') {
      add(panel,
        h('label', { class: 'row' }, h('span', {}, 'Zawiasy'), selectOf([['a', 'Z lewej / u góry'], ['b', 'Z prawej / u dołu']], o.hinge || 'a', (v) => store.change(() => (o.hinge = v)))),
        h('label', { class: 'row' }, h('span', {}, 'Otwieranie'), selectOf([['1', 'Do środka (+)'], ['-1', 'Na zewnątrz (−)']], String(o.swing || 1), (v) => store.change(() => (o.swing = +v)))),
      );
    }
    add(panel, h('div', { class: 'btn-row' }, h('button', { class: 'btn danger', onclick: () => {
      store.change(() => (L.openings = L.openings.filter((x) => x.id !== id)));
      store.selectOther(null);
    } }, 'Usuń otwór')));
  }

  // ======================================================================= okna dialogowe
  modal(title, content, { wide = false, xwide = false, closable = true } = {}) {
    document.querySelectorAll('.modal-bg').forEach((e) => e.remove());
    const close = () => bg.remove();
    const bg = h('div', { class: 'modal-bg', onpointerdown: (e) => closable && e.target === bg && close() },
      h('div', { class: 'modal' + (wide ? ' wide' : '') + (xwide ? ' xwide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { class: 'modal-head' }, h('h2', {}, title), closable ? h('button', { class: 'btn icon', title: 'Zamknij', 'aria-label': 'Zamknij', onclick: close }, '×') : null),
        h('div', { class: 'modal-body' }, content),
      ),
    );
    bg.dataset.closable = closable ? '1' : '';
    add(document.body, bg);
    return close;
  }
  showWelcome() {
    openGallery(this, { first: true });
  }
  showGallery(opts = {}) {
    openGallery(this, { first: !store.project, ...opts });
  }
  placeElec(type, pt) {
    placeElec(this, type, pt);
  }
  // Projekty mieszkań, których aplikacja już nie obsługuje: można je tylko pobrać albo usunąć
  showLegacy() {
    const list = h('div', { class: 'versions' });
    const fill = () => {
      list.replaceChildren(...store.legacy.map((q) => h('div', { class: 'ver' },
        h('div', {}, h('b', {}, q.name), h('div', { class: 'muted small' }, `${q.layout?.title || q.layoutId || 'inne mieszkanie'} · ${new Date(q.updatedAt || 0).toLocaleDateString('pl-PL')} · ${(q.items || []).filter((i) => !i.fixed).length} mebli`)),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn sm', onclick: () => download(`${q.name}.json`, JSON.stringify({ app: 'meblowanie', version: 1, project: q }, null, 1)) }, 'Pobierz'),
          h('button', { class: 'btn sm danger', onclick: async () => {
            if (!(await ask(`Usunąć na zawsze projekt „${q.name}”?`, { ok: 'Usuń', danger: true }))) return;
            await store.deleteProject(q.id);
            fill();
          } }, 'Usuń')))));
      if (!store.legacy.length) list.replaceChildren(h('p', { class: 'muted' }, 'Nie ma już starych projektów.'));
    };
    fill();
    this.modal('Stare projekty innych mieszkań', h('div', {}, h('p', { class: 'small' }, 'Aplikacja obsługuje teraz tylko mieszkanie nr 16. Poprzednie projekty nadal są w tej przeglądarce. Możesz je pobrać do pliku albo usunąć.'), list));
  }
  applyPaletteToCurrent(id, furniture = false) {
    store.change((p) => applyPalette(p, id, { furniture }));
    this.toast(`Paleta „${PALETTES[id].n}”: ściany i podłogi${furniture ? ' oraz meble' : ''}. Cofniesz strzałką ↶.`);
  }
  async shareLink() {
    let url;
    try {
      url = `${location.origin}${location.pathname}#${await projectToHash(store.project)}`;
    } catch (e) {
      tell('Nie udało się przygotować linku w tej przeglądarce.');
      return;
    }
    const inp = h('input', { type: 'text', value: url, readonly: true, onfocus: (e) => e.target.select() });
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(url);
        this.toast('Skopiowano link do schowka.');
      } catch (e) {
        inp.select();
        document.execCommand('copy');
        this.toast('Skopiowano link.');
      }
    };
    const content = h('div', {},
      h('p', { class: 'small' }, 'Cały projekt jest zapisany w samym linku, nic nie trafia na serwer. Kto go otworzy, dostanie kopię w swojej przeglądarce.'),
      inp,
      h('p', { class: 'muted small' }, `Długość linku: ${(url.length / 1024).toFixed(1)} kB${url.length > 30000 ? ' – bardzo długi; niektóre komunikatory mogą go uciąć, wtedy użyj eksportu JSON.' : ''}`),
      h('div', { class: 'btn-row end' },
        navigator.share ? h('button', { class: 'btn', onclick: () => navigator.share({ title: store.project.name, url }).catch(() => {}) }, 'Udostępnij…') : null,
        h('button', { class: 'btn primary', onclick: copy }, 'Kopiuj link'),
      ),
    );
    this.modal('Udostępnij projekt linkiem', content);
  }
  async renameProject() {
    const n = await askText('Nazwa projektu', store.project.name);
    if (n) store.rename(n);
  }
  async deleteProject() {
    if (!(await ask(`Usunąć projekt „${store.project.name}” razem z jego wersjami?`, { ok: 'Usuń', danger: true }))) return;
    const next = await store.deleteProject(store.project.id);
    if (!next) this.showWelcome();
  }
  async showVersions() {
    const list = h('div', { class: 'versions' });
    const name = h('input', { type: 'text', placeholder: 'Nazwa wersji, np. „Narożnik szary + lamele”' });
    const refresh = async () => {
      const vs = await store.versions();
      list.innerHTML = '';
      if (!vs.length) add(list, h('p', { class: 'muted' }, 'Brak zapisanych wersji.'));
      for (const v of vs) {
        const d = JSON.parse(v.data);
        add(list, h('div', { class: 'ver' },
          h('div', {}, h('b', {}, v.name), h('div', { class: 'muted small' }, `${new Date(v.createdAt).toLocaleString('pl-PL')} · ${d.items.filter((i) => !i.fixed).length} mebli`)),
          h('div', { class: 'btn-row' },
            h('button', { class: 'btn sm', onclick: () => {
              store.restoreVersion(v);
              close();
              this.toast(`Przywrócono wersję „${v.name}” (Ctrl+Z cofa)`);
            } }, 'Przywróć'),
            h('button', { class: 'btn sm danger', onclick: async () => {
              await import('./db.js').then(({ db }) => db.deleteVersion(v.id));
              refresh();
            } }, 'Usuń'),
          ),
        ));
      }
    };
    const content = h('div', {},
      h('p', { class: 'muted small' }, 'Zapisz bieżący stan jako wersję, aby porównywać warianty i wracać do nich. Wersje są przechowywane w IndexedDB tej przeglądarki.'),
      h('div', { class: 'row' }, name, h('button', { class: 'btn primary', onclick: async () => {
        await store.saveVersion(name.value.trim());
        name.value = '';
        refresh();
      } }, 'Zapisz wersję')),
      list,
    );
    const close = this.modal('Wersje projektu', content);
    refresh();
  }
  exportJSON() {
    const p = store.project;
    download(`${p.name}.json`, JSON.stringify({ app: 'meblowanie', version: 1, project: p }, null, 1));
  }
  importJSON() {
    const inp = h('input', { type: 'file', accept: '.json,application/json' });
    inp.onchange = async () => {
      const f = inp.files[0];
      if (!f) return;
      try {
        const o = JSON.parse(await f.text());
        const proj = o.project || o;
        if (!proj.items || !proj.layout) throw new Error('format');
        await store.importProject(proj);
        this.plan.fit();
        this.toast('Zaimportowano projekt.');
      } catch (e) {
        tell(e.message === 'other-flat' ? 'To projekt innego mieszkania. Aplikacja obsługuje teraz tylko mieszkanie nr 16.' : 'Nie udało się wczytać pliku. To nie jest projekt z tej aplikacji.');
      }
    };
    inp.click();
  }
  exportPNG(kind) {
    const p = store.project;
    if (kind === '3d') {
      if (this.view === '2d') this.setView('split');
      requestAnimationFrame(() => {
        this.view3d.renderNow();
        this.view3d.renderer.domElement.toBlob((b) => b && download(`${p.name} - 3D.png`, b));
      });
      return;
    }
    this.plan.canvas.toBlob((b) => b && download(`${p.name} - rzut.png`, b));
  }
  showHelp() {
    const li = (b, t) => h('li', {}, h('b', {}, b + ' '), t);
    const content = h('div', { class: 'help' },
      h('h3', { class: 'first' }, 'Po kolei'),
      h('ol', {},
        li('✦ Układy.', '10 gotowych układów ustawionych pod gniazdka w Twoim mieszkaniu. U góry okna wybierzesz telewizor, sposób montażu i kolory ścian. „Porównanie” zestawia ceny i wygodę w tabeli, „Złóż własny” łączy pokoje z różnych układów.'),
        li('Meble.', '„Gotowe pokoje” podmieniają cały pokój, „Produkty” to meble ze sklepów z ceną i linkiem, „Dowolne” to bryły o Twoich wymiarach.'),
        li('Panel mebla.', 'Kliknij mebel na rzucie lub w 3D. Zobaczysz zdjęcie, cenę, link, wielkość paczki i zamienniki, które zmieszczą się w tym miejscu.'),
        li('Zakupy.', 'Lista z cenami według pokoi. Oznaczaj rzeczy jako kupione albo „później”, wpisz budżet, pobierz plik do Excela.'),
        li('Instalacje.', 'Gniazdka, przewody i rury z projektu, sprawdzenie układu, widok ścian z wysokościami, planowanie własnych gniazdek i lista na odbiór.'),
        li('Ściany.', 'Farby, lamele, beton i płytki. Kliknij ścianę albo wybierz paletę.'),
        li('Wymiary.', 'Po odbiorze zmierz pokoje i popraw tu liczby. Meble przesuną się razem ze ścianami.'),
      ),
      h('h3', {}, 'Widok 3D'),
      h('p', {}, 'Obracaj myszą lub palcem. „Spacer” to chodzenie po mieszkaniu (W/A/S/D lub strzałki, przeciąganie rozgląda). Suwak godziny pokazuje słońce: okna są od wschodu, więc świeci do ok. 12:30.'),
      h('h3', {}, 'Skróty klawiszowe'),
      h('table', { class: 'tbl' },
        ...[
          ['Delete / Backspace', 'usuń zaznaczone'], ['Ctrl+D', 'duplikuj'], ['Ctrl+C / Ctrl+V', 'kopiuj / wklej'], ['R lub E / Q', 'obróć o 90° w prawo / w lewo'],
          ['Strzałki (Shift)', 'przesuń o 1 cm (10 cm)'], ['Ctrl+Z / Ctrl+Y', 'cofnij / ponów'], ['Esc', 'odznacz'], ['Shift + przeciąganie', 'zaznacz wiele'],
          ['Alt podczas przeciągania', 'bez przyciągania'], ['Kółko / dwa palce', 'zoom i przesuwanie rzutu'], ['1 / 2 / 3', 'widok 2D / 2D+3D / 3D'],
        ].map(([k, v]) => h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, v))),
      ),
      h('h3', {}, 'Skąd są dane'),
      h('p', {}, 'Wymiary, gniazdka i rury pochodzą z projektu dewelopera. Ceny, wymiary i zdjęcia mebli pochodzą ze stron IKEA, wymiary telewizorów ze strony Philips, a ich ceny z Ceneo. Wszystko z 23.12.2026, więc przed zakupem sprawdź link. Rysunku ogrzewania nie było, dlatego grzejniki są tylko przypuszczeniem.' + (embedded ? ' Zdjęcia ze sklepu nie mogą się tu wczytać, więc zastępują je modele 3D. Prawdziwe zobaczysz pod linkiem.' : '')),
      h('h3', {}, 'Zapisywanie'),
      h('p', {}, embedded
        ? 'Projekty zapisują się same, także na Twoim koncie, więc te same zobaczysz na telefonie i na komputerze. Gdy dwa urządzenia zmieniają ten sam projekt, zostaje późniejsza zmiana. „Wersje” zapamiętują kolejne etapy projektu, ale tylko na tym urządzeniu.'
        : 'Projekty zapisują się same w tej przeglądarce. Na inny telefon lub komputer przeniesiesz je z menu ⋯: „Udostępnij link do projektu” albo „Eksport projektu” i „Import”. „Wersje” zapamiętują kolejne etapy jednego projektu.'),
    );
    this.modal('Pomoc', content, { wide: true });
  }
  toast(msg) {
    document.querySelectorAll('.toast').forEach((e) => e.remove());
    const t = h('div', { class: 'toast' }, msg);
    add(document.body, t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 400);
    }, 2600);
  }
}
