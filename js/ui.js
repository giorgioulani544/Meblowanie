// Interfejs: pasek górny, katalog, wykończenia, edycja układu, lista zakupów, panel właściwości, okna.

import { store } from './store.js';
import { CATEGORIES, TYPES, CATALOG, SETS, findTemplate, itemFromTemplate, typeLayer, cornerDims } from './catalog.js';
import { MATS, MAT_GROUPS, FLOORS, FINISHES, FINISH_GROUPS, RUG_PATTERNS } from './materials.js';
import { LAYOUTS, LAYOUT_IDS, wallIsHoriz, wallStart, wallLen, wallThick } from './layouts.js';
import { computeFaces, faceFinish, faceLabel, defaultFinish, OUTSIDE } from './faces.js';
import { drawThumb, drawSymbol } from './symbols2d.js';
import { texCanvas, TEX } from './textures.js';
import { moveWall } from './plan2d.js';
import { ARRANGEMENTS, PALETTES, PLANS, buildArrangement, applyPalette, paletteSwatches } from './arrangements.js';
import { arrangementThumbURL, projectToHash, canShareLink } from './gallery.js';
import {
  h, clamp, clone, uid, fmtArea, fmtMoney, polyArea, polyBounds, pointInPoly, polyLabelPoint, rad, download, esc, rectCorners, toWorld,
} from './util.js';

const WALL_TYPES = new Set(['tv', 'wallpanel', 'picture', 'mirror', 'curtain', 'kwall', 'hood', 'radiator', 'wallshelf', 'walllamp', 'blind']);
const $ = (s, el = document) => el.querySelector(s);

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
    this.budget = 0;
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
    this.renderLayoutSwitch();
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
    this.renderLayoutSwitch();
  }

  // ======================================================================= pasek górny
  buildTopbar() {
    const top = $('#topbar');
    top.innerHTML = '';
    this.layoutSwitch = h('div', { class: 'seg', role: 'tablist', title: 'Wybór mieszkania' });
    this.projSelect = h('select', { class: 'proj-select', title: 'Projekt (wariant aranżacji)', onchange: (e) => {
      const v = e.target.value;
      if (v.startsWith('new:')) {
        e.target.value = store.project?.id || '';
        this.showNewProject(v.slice(4));
      } else store.openProject(v);
    } });
    const menuBtn = h('button', { class: 'btn icon', title: 'Menu projektu', onclick: (e) => this.openProjectMenu(e.currentTarget) }, '⋯');
    this.undoBtn = h('button', { class: 'btn icon', title: 'Cofnij (Ctrl+Z)', onclick: () => store.undo() }, '↶');
    this.redoBtn = h('button', { class: 'btn icon', title: 'Ponów (Ctrl+Y)', onclick: () => store.redo() }, '↷');
    this.viewSeg = h('div', { class: 'seg view-seg' },
      ...[['2d', '2D'], ['split', '2D + 3D'], ['3d', '3D']].map(([k, l]) => h('button', { 'data-v': k, onclick: () => this.setView(k) }, l)),
    );
    this.saveEl = h('span', { class: 'save-state' });
    top.append(
      h('div', { class: 'brand' }, h('span', { class: 'logo' }, '▦'), h('span', { class: 'brand-name' }, 'Meblowanie')),
      this.layoutSwitch,
      h('div', { class: 'proj' }, this.projSelect, menuBtn),
      h('button', { class: 'btn arr-btn', title: 'Gotowe aranżacje – ok. 150 układów mebli w różnych kolorach', onclick: () => this.showArrangements(store.project?.layoutId) }, '✦ Aranżacje'),
      h('div', { class: 'spacer' }),
      this.saveEl,
      h('div', { class: 'grp' }, this.undoBtn, this.redoBtn),
      this.viewSeg,
      h('button', { class: 'btn icon help-btn', title: 'Pomoc', onclick: () => this.showHelp() }, '?'),
    );
  }
  renderLayoutSwitch() {
    const p = store.project;
    this.layoutSwitch.innerHTML = '';
    for (const id of LAYOUT_IDS) {
      const L = LAYOUTS[id];
      const b = h('button', { class: p && p.layoutId === id ? 'on' : '', title: L.title, onclick: () => this.switchLayout(id) }, L.name);
      this.layoutSwitch.append(b);
    }
  }
  async switchLayout(id) {
    if (store.project && store.project.layoutId === id) return;
    const existing = store.projects.find((p) => p.layoutId === id);
    if (existing) await store.openProject(existing.id);
    else this.showNewProject(id);
  }
  renderProjectSelect() {
    const s = this.projSelect;
    s.innerHTML = '';
    const p = store.project;
    for (const id of LAYOUT_IDS) {
      const list = store.projects.filter((x) => x.layoutId === id);
      if (!list.length) continue;
      const g = h('optgroup', { label: LAYOUTS[id].title });
      for (const x of list) g.append(h('option', { value: x.id, selected: p && p.id === x.id }, x.name));
      s.append(g);
    }
    const gn = h('optgroup', { label: 'Nowy projekt' });
    for (const id of LAYOUT_IDS) gn.append(h('option', { value: 'new:' + id }, `＋ Nowy projekt – ${LAYOUTS[id].name}…`));
    s.append(gn);
    this.renderLayoutSwitch();
  }
  renderSaveState() {
    const st = store.saveState;
    this.saveEl.textContent = st === 'saving' ? 'Zapisywanie…' : st === 'error' ? 'Błąd zapisu!' : 'Zapisano';
    this.saveEl.className = 'save-state ' + st;
    this.saveEl.title = st === 'saved' ? 'Zmiany są zapisywane automatycznie w przeglądarce (IndexedDB)' : '';
    this.renderUndo();
  }
  renderUndo() {
    this.undoBtn.disabled = !store.undoStack.length;
    this.redoBtn.disabled = !store.redoStack.length;
  }
  openProjectMenu(anchor) {
    const items = [
      ['✦ Gotowe aranżacje…', () => this.showArrangements(store.project?.layoutId)],
      ['Nowy projekt…', () => this.showNewProject(store.project?.layoutId)],
      ['Duplikuj projekt', () => store.duplicateProject()],
      ['Zmień nazwę…', () => this.renameProject()],
      ['Wersje (historia zmian)…', () => this.showVersions()],
      null,
      ['Pobierz rzut PNG', () => this.exportPNG('2d')],
      ['Pobierz widok 3D PNG', () => this.exportPNG('3d')],
      ['Eksport projektu (JSON)', () => this.exportJSON()],
      ['Import projektu (JSON)…', () => this.importJSON()],
      ...(canShareLink ? [['Udostępnij link do projektu…', () => this.shareLink()]] : []),
      null,
      ['Usuń projekt…', () => this.deleteProject(), 'danger'],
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
        m.append(h('hr'));
        continue;
      }
      m.append(h('button', { class: it[2] || '', onclick: () => { m.remove(); it[1](); } }, it[0]));
    }
    document.body.append(m);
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
      return b;
    };
    t2.append(
      h('button', { class: 'btn sm', title: 'Dopasuj widok', onclick: () => P.fit() }, '⤢'),
      h('button', { class: 'btn sm', title: 'Przybliż', onclick: () => P.zoomAt(1.25, P.cw / 2, P.ch / 2) }, '+'),
      h('button', { class: 'btn sm', title: 'Oddal', onclick: () => P.zoomAt(0.8, P.cw / 2, P.ch / 2) }, '−'),
      h('span', { class: 'sep' }),
      h('button', { class: 'btn sm tb-more-btn', onclick: (e) => this.toggleToolbarMore(t2, e) }, 'Widok ▾'),
    );
    t2.append(h('div', { class: 'tb-more' },
      tog('snap', 'Przyciąganie', 'Przyciąganie do ścian i mebli (Alt – chwilowo wyłącz)'),
      tog('dims', 'Wymiary', 'Wymiary pomieszczeń'),
      tog('guides', 'Odległości', 'Odległości zaznaczonego mebla od ścian'),
      tog('showNames', 'Nazwy', 'Nazwy mebli na rzucie'),
      tog('grid', 'Siatka', 'Siatka 10 cm / 1 m'),
      tog('underlay', 'Podkład', 'Pokaż zdjęcie rzutu pod spodem (do weryfikacji wymiarów)', (on) => P.setUnderlay(on)),
      tog('measure', '📏 Miarka', 'Mierz odległość – przeciągnij po rzucie (Shift = w poziomie/pionie)', (on) => {
        if (!on) P.measureLine = null;
      }),
    ));
    this.status2d = $('#status2d');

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
    camSeg.append(...camBtns);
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
    lightSeg.append(...lightBtns);
    const hour = h('input', { type: 'range', min: 6, max: 20, step: 0.5, value: V.opts.hour, title: 'Godzina (położenie słońca; balkon od wschodu)', oninput: (e) => {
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
    t3.append(
      camSeg,
      h('button', { class: 'btn sm tb-more-btn', onclick: (e) => this.toggleToolbarMore(t3, e) }, 'Opcje ▾'),
      h('div', { class: 'tb-more' },
        roomSel,
        lightSeg,
        hourWrap,
        t3tog('autoHide', 'Ukryj ściany', 'Automatycznie ukrywaj ściany zasłaniające widok'),
        t3tog('ceiling', 'Sufit', 'Pokaż sufit w trybie orbity'),
        t3tog('doorsOpen', 'Drzwi otwarte', 'Otwórz / zamknij drzwi'),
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
    pad.append(keyBtn('fwd', '▲', 'up'), keyBtn('turnL', '⟲', 'left'), keyBtn('back', '▼', 'down'), keyBtn('turnR', '⟳', 'right'));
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
    s.append(h('option', { value: '' }, 'Wejdź do…'));
    for (const r of store.project.layout.rooms) s.append(h('option', { value: r.id }, r.name));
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
      layout: 'Przeciągnij ścianę lub otwór, aby skorygować układ. Kliknij element, aby wpisać dokładne wymiary.',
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
    const tabs = [
      ['catalog', 'Meble', 'furnish'],
      ['finish', 'Ściany i podłogi', 'finish'],
      ['layout', 'Układ', 'layout'],
      ['list', 'Lista', 'furnish'],
    ];
    for (const [k, l, mode] of tabs) {
      this.tabsEl.append(h('button', { 'data-k': k, onclick: () => this.setTab(k) }, l));
    }
    this.sideBody = h('div', { class: 'side-body' });
    side.append(this.tabsEl, this.sideBody);
  }
  setTab(k) {
    const mode = { catalog: 'furnish', list: 'furnish', finish: 'finish', layout: 'layout' }[k];
    this.tab = k;
    store.setMode(mode);
    this.renderSidebar();
    this.renderTabs();
    this.renderStatus();
  }

  // ---- dolny pasek nawigacji (telefon)
  buildMobileNav() {
    const nav = $('#mnav');
    if (!nav) return;
    const svg = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const ICON = {
      catalog: svg('<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3"/><path d="M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z"/><path d="M5 18v2M19 18v2"/>'),
      finish: svg('<rect x="3" y="3" width="15" height="6" rx="1.5"/><path d="M18 6h3v6h-9v3"/><rect x="10.5" y="15" width="3" height="6" rx="1"/>'),
      layout: svg('<path d="M3 3h18v18H3z"/><path d="M3 12h7v9M14 3v7h7"/>'),
      list: svg('<path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/>'),
      arr: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z"/>'),
    };
    nav.innerHTML = '';
    this.mnavBtns = [['catalog', 'Meble'], ['finish', 'Ściany'], ['layout', 'Układ'], ['list', 'Lista'], ['arr', 'Aranżacje']].map(([k, l]) => {
      const ico = h('span', { class: 'ico' });
      ico.innerHTML = ICON[k];
      return h('button', { 'data-k': k, onclick: () => this.mobileNav(k) }, ico, h('span', { class: 'lbl' }, l));
    });
    nav.append(...this.mnavBtns);
    new MutationObserver(() => this.renderMobileNav()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    this.renderMobileNav();
  }
  mobileNav(k) {
    const body = document.body;
    if (k === 'arr') {
      body.classList.remove('show-side');
      this.showArrangements(store.project?.layoutId);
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
    const modeOf = { catalog: 'furnish', list: 'furnish', finish: 'finish', layout: 'layout' };
    if (modeOf[this.tab] !== store.mode) {
      this.tab = store.mode === 'finish' ? 'finish' : store.mode === 'layout' ? 'layout' : 'catalog';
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
    body.innerHTML = '';
    if (this.tab === 'catalog') this.renderCatalog(body);
    else if (this.tab === 'finish') this.renderFinishTab(body);
    else if (this.tab === 'layout') this.renderLayoutTab(body);
    else if (this.tab === 'list') this.renderList(body);
    body.scrollTop = scroll;
    this.renderRoomSelect();
  }

  // ---------------------------------------------------------------- katalog
  renderCatalog(body) {
    const search = h('input', { type: 'search', class: 'search', placeholder: 'Szukaj: sofa, 75", szafa…', value: this.search, oninput: (e) => {
      this.search = e.target.value;
      fill();
    } });
    const chips = h('div', { class: 'chips' });
    for (const [k, l] of CATEGORIES) {
      chips.append(h('button', { class: 'chip' + (this.cat === k ? ' on' : ''), onclick: (e) => {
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
      if (!list.length) grid.append(h('p', { class: 'muted' }, 'Brak wyników.'));
      for (const c of list) grid.append(this.card(c));
    };
    fill();
    body.append(
      search,
      chips,
      grid,
      h('p', { class: 'muted small' }, 'Kliknij, aby dodać na środek widoku, albo przeciągnij na rzut. Elementy ścienne (TV, lamele, obrazy, szafki górne) same „przyklejają się” do najbliższej ściany.'),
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
    const p = store.project;
    const set = SETS.find((s) => s.k === k);
    const tpl = findTemplate(k);
    if (!set && !tpl) return;
    if (wx === undefined) [wx, wy] = this.defaultInsertPoint();
    if (set) {
      const items = set.items.map((s) => Object.assign(itemFromTemplate(findTemplate(s.k), wx + s.x, wy + s.y, s.rot || 0), s.o || {}));
      store.addItems(items);
      this.toast(`Dodano: ${set.n}`);
      if (window.innerWidth < 900) document.body.classList.remove('show-side');
      return;
    }
    const it = itemFromTemplate(tpl, wx, wy, 0);
    if (WALL_TYPES.has(it.type) || ['tvstand', 'wardrobe', 'kbase', 'ktall', 'fridge', 'shelf', 'dresser', 'shoecab', 'bed', 'nightstand', 'sofa', 'corner', 'desk', 'washer'].includes(it.type)) {
      const pl = this.wallPlacement(it, wx, wy, WALL_TYPES.has(it.type) ? 400 : 60);
      if (pl) Object.assign(it, pl);
    }
    store.addItems([it]);
    if (window.innerWidth < 900) document.body.classList.remove('show-side');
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
    body.append(
      h('p', { class: 'muted small' }, 'Kliknij ścianę na rzucie (kolorowy pas przy ścianie) lub w widoku 3D, aby wybrać farbę, beton dekoracyjny, lamele lub płytki. Kliknij podłogę, aby zmienić podłogę pomieszczenia.'),
      h('h3', {}, 'Palety (ściany, podłogi, łazienka, stolarka)'),
    );
    const withFurn = h('input', { type: 'checkbox', checked: this.palFurniture ?? true, onchange: (e) => (this.palFurniture = e.target.checked) });
    const stylesEl = h('div', { class: 'styles pals' });
    for (const [id, P] of Object.entries(PALETTES)) {
      stylesEl.append(h('button', { class: 'btn pal-btn', title: P.d, onclick: () => this.applyPaletteToCurrent(id, withFurn.checked) },
        h('span', { class: 'pal-strip' }, ...paletteSwatches(P).map(([c]) => h('i', { style: { background: c } }))),
        h('span', {}, P.n),
      ));
    }
    body.append(
      stylesEl,
      h('label', { class: 'row chk' }, h('span', {}, 'Także kolory kuchni, szaf, sof i stołów'), withFurn),
      h('button', { class: 'btn sm', onclick: () => this.showArrangements(p.layoutId) }, '✦ Zobacz gotowe aranżacje z meblami…'),
    );

    body.append(h('h3', {}, 'Pomieszczenia'));
    for (const r of L.rooms) {
      const faces = computeFaces(L).filter((f) => f.room === r.id);
      const cur = new Set(faces.map((f) => faceFinish(p, f)));
      const box = h('div', { class: 'room-card' + (store.other?.kind === 'room' && store.other.id === r.id ? ' sel' : '') },
        h('div', { class: 'room-head', onclick: () => store.selectOther('room', r.id) }, h('b', {}, r.name), h('span', { class: 'muted' }, fmtArea(polyArea(r.poly)))),
        h('label', { class: 'row' }, h('span', {}, 'Podłoga'), selectOf(Object.entries(FLOORS).map(([k, v]) => [k, v.n]), r.floor, (v) => store.change(() => (r.floor = v)))),
        h('label', { class: 'row' }, h('span', {}, 'Wszystkie ściany'), selectOf([['', cur.size > 1 ? '— różne —' : ''], ...Object.entries(FINISHES).map(([k, v]) => [k, v.n])], cur.size === 1 ? [...cur][0] : '', (v) => v && this.setRoomFinish(r.id, v))),
      );
      body.append(box);
    }
    body.append(h('h3', {}, 'Stolarka i detale'));
    const doorOpts = [['white', 'Białe'], ['light_grey', 'Jasnoszare'], ['graphite', 'Grafitowe'], ['black', 'Czarne'], ['oak_artisan', 'Dąb artisan'], ['oak_natural', 'Dąb naturalny']];
    body.append(
      h('label', { class: 'row' }, h('span', {}, 'Drzwi wewnętrzne'), selectOf(doorOpts, S.doorColor, (v) => store.change(() => (S.doorColor = v)))),
      h('label', { class: 'row' }, h('span', {}, 'Okna (ramy)'), selectOf([['white', 'Białe'], ['graphite', 'Grafitowe'], ['black', 'Czarne']], S.frameColor, (v) => store.change(() => (S.frameColor = v)))),
      h('label', { class: 'row' }, h('span', {}, 'Listwy przypodłogowe'), selectOf([['white', 'Białe'], ['black', 'Czarne'], ['graphite', 'Grafitowe'], ['oak_artisan', 'Dąb artisan'], ['none', 'Brak (bezlistwowo)']], S.skirting, (v) => store.change(() => (S.skirting = v)))),
      h('label', { class: 'row' }, h('span', {}, 'Kolor sufitu'), h('input', { type: 'color', value: S.ceilingColor || '#f4f4f2', onchange: (e) => store.change(() => (S.ceilingColor = e.target.value)) })),
    );
    body.append(h('p', { class: 'muted small' }, 'Wskazówka: lamele i beton jako wykończenie całej ściany wybierzesz tutaj; pojedyncze panele (np. pas lameli za TV) znajdziesz w katalogu w kategorii „Lamele i beton”.'));
  }
  applyStyle(st) {
    store.change((p) => {
      const L = p.layout;
      const faces = computeFaces(L);
      for (const r of L.rooms) {
        r.floor = r.kind === 'bath' ? st.bathFloor : st.floor;
        for (const f of faces.filter((x) => x.room === r.id)) p.finishes[f.key] = r.kind === 'bath' ? st.bath : st.walls;
      }
      if (st.accent) {
        // akcent: najdłuższa pełna ściana salonu
        const lf = faces.filter((f) => f.room === 'living' && !f.holes.length).sort((a, b) => b.u1 - b.u0 - (a.u1 - a.u0))[0];
        if (lf) p.finishes[lf.key] = st.accent;
      }
    });
    this.toast('Zastosowano styl – możesz go dalej zmieniać ściana po ścianie.');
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
    body.append(
      h('div', { class: 'note' },
        h('b', {}, 'Wymiary są szacunkowe. '),
        LAYOUTS[p.layoutId]?.calib || 'Odczytałem je ze zdjęcia rzutu dewelopera. ',
        'Gdy dostaniesz kartę lokalu z wymiarami, popraw je tutaj: przeciągnij ściany na rzucie, wpisz dokładne wartości po kliknięciu ściany albo użyj skalowania poniżej. Włącz „Podkład”, by porównać ze zdjęciem.',
      ),
      h('h3', {}, 'Pomieszczenia'),
    );
    const tbl = h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, 'Nazwa'), h('th', {}, 'Wymiary'), h('th', {}, 'Pow.')));
    for (const r of L.rooms) {
      const b = polyBounds(r.poly);
      tbl.append(h('tr', { class: store.other?.id === r.id ? 'sel' : '', onclick: () => store.selectOther('room', r.id) },
        h('td', {}, r.name), h('td', {}, `${Math.round(b.x1 - b.x0)}×${Math.round(b.y1 - b.y0)}`), h('td', {}, fmtArea(polyArea(r.poly)))));
    }
    tbl.append(h('tr', { class: 'sum' }, h('td', {}, 'Razem'), h('td', {}), h('td', {}, fmtArea(total))));
    body.append(tbl);

    // skalowanie
    const target = h('input', { type: 'number', step: 0.1, value: (total / 10000).toFixed(1), class: 'num' });
    const roomSel = selectOf(L.rooms.map((r) => [r.id, r.name]), L.rooms[0].id, () => fillDims());
    const rw = h('input', { type: 'number', class: 'num' });
    const rd = h('input', { type: 'number', class: 'num' });
    const fillDims = () => {
      const r = L.rooms.find((x) => x.id === roomSel.value);
      const b = polyBounds(r.poly);
      rw.value = Math.round(b.x1 - b.x0);
      rd.value = Math.round(b.y1 - b.y0);
    };
    fillDims();
    body.append(
      h('h3', {}, 'Skalowanie (korekta wymiarów)'),
      h('div', { class: 'row' }, h('span', {}, 'Łączna pow. [m²]'), target, h('button', { class: 'btn sm', onclick: () => {
        const v = parseFloat(target.value);
        if (!(v > 10 && v < 200)) return this.toast('Podaj powierzchnię w m², np. 41.2');
        this.scaleToArea(v * 10000);
      } }, 'Skaluj')),
      h('div', { class: 'row' }, h('span', {}, 'Wg wymiarów pokoju'), roomSel),
      h('div', { class: 'grid2' }, h('label', { class: 'fld' }, h('span', {}, 'Szerokość (←→) [cm]'), rw), h('label', { class: 'fld' }, h('span', {}, 'Głębokość (↑↓) [cm]'), rd)),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn sm', onclick: () => this.scaleToRoom(roomSel.value, +rw.value, +rd.value) }, 'Skaluj wg pokoju')),
      h('p', { class: 'muted small' }, 'Skalowanie zachowuje grubość ścian i wielkość drzwi/okien, a meble przesuwa razem z pomieszczeniami: meble przy ścianach zostają przy nich, a stykające się szafki (np. ciąg kuchenny) przesuwają się razem.'),
    );

    // łazienka, wysokość, podkład
    body.append(
      h('h3', {}, 'Łazienka'),
      h('div', { class: 'seg full' },
        h('button', { class: S.bath === 'tub' ? 'on' : '', onclick: () => store.setBath('tub') }, 'Wanna'),
        h('button', { class: S.bath === 'shower' ? 'on' : '', onclick: () => store.setBath('shower') }, 'Prysznic'),
      ),
      h('h3', {}, 'Ustawienia'),
      h('label', { class: 'row' }, h('span', {}, 'Wysokość pomieszczeń [cm]'), numInput(L.height, (v) => store.change(() => (L.height = clamp(v, 220, 350))))),
      h('label', { class: 'row' }, h('span', {}, 'Podkład (zdjęcie rzutu)'), h('input', { type: 'checkbox', checked: this.plan.opts.underlay, onchange: (e) => {
        this.plan.setUnderlay(e.target.checked);
        document.querySelectorAll('#tools2d .btn').forEach((b) => b.textContent === 'Podkład' && b.classList.toggle('on', e.target.checked));
      } })),
      h('label', { class: 'row' }, h('span', {}, 'Przezroczystość podkładu'), h('input', { type: 'range', min: 0.1, max: 1, step: 0.05, value: this.plan.opts.underlayOpacity, oninput: (e) => {
        this.plan.opts.underlayOpacity = +e.target.value;
        this.plan.render();
      } })),
      h('label', { class: 'row' }, h('span', {}, 'Odblokuj elementy stałe'), h('input', { type: 'checkbox', checked: S.unlockFixed, title: 'Pozwala przesuwać kuchenkę, zlew i wyposażenie łazienki', onchange: (e) => store.change(() => (S.unlockFixed = e.target.checked)) })),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', onclick: () => this.addWall() }, '+ Ścianka działowa'),
        h('button', { class: 'btn danger', onclick: () => confirm('Przywrócić oryginalny układ ścian i okien? Meble zostaną.') && store.resetLayout() }, 'Przywróć układ'),
      ),
    );
  }
  addWall() {
    const [x, y] = this.defaultInsertPoint();
    const w = { id: uid('w'), x: Math.round(x - 60), y: Math.round(y - 6), w: 120, h: 12, kind: 'part' };
    store.change((p) => p.layout.walls.push(w));
    store.selectOther('wall', w.id);
  }
  // Mapa odcinkowo-liniowa: wewnątrz ścian nachylenie 1, poza nimi k
  makeAxisMap(L, axis, k) {
    const iv = [];
    for (const w of L.walls) {
      const horiz = wallIsHoriz(w);
      // ściany prostopadłe do osi wyznaczają przedziały „sztywne”
      if (axis === 'x' && !horiz) iv.push([w.x, w.x + w.w]);
      if (axis === 'y' && horiz) iv.push([w.y, w.y + w.h]);
    }
    iv.sort((a, b) => a[0] - b[0]);
    const merged = [];
    for (const [a, b] of iv) {
      const last = merged[merged.length - 1];
      if (last && a <= last[1] + 0.01) last[1] = Math.max(last[1], b);
      else merged.push([a, b]);
    }
    const rigidLen = (a, b) => {
      // długość części [a,b] (a<b) w przedziałach sztywnych
      let s = 0;
      for (const [p, q] of merged) s += Math.max(0, Math.min(b, q) - Math.max(a, p));
      return s;
    };
    return (v) => {
      const a = Math.min(0, v), b = Math.max(0, v);
      const r = rigidLen(a, b);
      const len = b - a;
      const m = r + (len - r) * k;
      return v < 0 ? -m : m;
    };
  }
  scaledLayout(L, kx, ky) {
    const mx = this.makeAxisMap(L, 'x', kx), my = this.makeAxisMap(L, 'y', ky);
    const N = clone(L);
    for (const r of N.rooms) r.poly = r.poly.map(([x, y]) => [Math.round(mx(x) * 10) / 10, Math.round(my(y) * 10) / 10]);
    return { N, mx, my };
  }
  applyScale(kx, ky) {
    store.change((p) => {
      const L = p.layout;
      const { N, mx, my } = this.scaledLayout(L, kx, ky);
      const r1 = (v) => Math.round(v * 10) / 10;
      // otwory: zachowaj długość, przesuń środek
      const oldWalls = new Map(L.walls.map((w) => [w.id, { ...w }]));
      for (const w of N.walls) {
        const x0 = mx(w.x), x1 = mx(w.x + w.w), y0 = my(w.y), y1 = my(w.y + w.h);
        w.x = r1(x0);
        w.y = r1(y0);
        w.w = r1(x1 - x0);
        w.h = r1(y1 - y0);
      }
      for (const o of N.openings) {
        const ow = oldWalls.get(o.wall), nw = N.walls.find((w) => w.id === o.wall);
        if (!ow || !nw) continue;
        const horiz = wallIsHoriz(ow);
        const mid = wallStart(ow) + o.off + o.len / 2;
        const nmid = horiz ? mx(mid) : my(mid);
        o.off = r1(clamp(nmid - o.len / 2 - wallStart(nw), 0, Math.max(0, wallLen(nw) - o.len)));
      }
      for (const b of N.balconies || []) {
        const x0 = mx(b.x), x1 = mx(b.x + b.w);
        b.x = r1(x0);
        b.w = r1(x1 - x0);
        // głębokość balkonu bez zmian; przesuwamy krawędź przylegającą do budynku
        b.y = r1(b.y + b.h <= 0 ? my(b.y + b.h) - b.h : my(b.y));
      }
      if (N.entry) N.entry = [mx(N.entry[0]), my(N.entry[1])];
      if (N.underlay) {
        const u = N.underlay;
        const x0 = mx(u.x), x1 = mx(u.x + u.w), y0 = my(u.y), y1 = my(u.y + u.h);
        Object.assign(u, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
      }
      // meble: środek przesuwamy razem z pomieszczeniem, a meble stojące przy ścianie zostają przy niej
      // (inaczej po zmniejszeniu wanna, łóżko czy szafa „wchodziłyby” w ścianę); stykające się szafki
      // (np. ciąg kuchenny) przesuwają się razem, żeby nie zachodziły na siebie
      const nx = this.scaleAxis(L, mx, 'x', p.items);
      const ny = this.scaleAxis(L, my, 'y', p.items);
      p.items.forEach((it, i) => {
        it.x = r1(nx[i]);
        it.y = r1(ny[i]);
      });
      // zamienniki wanny/prysznica – każdy osobno (nie stoją jednocześnie z resztą)
      for (const alt of Object.values(N.bathAlt || {})) {
        alt.x = r1(this.scaleAxis(L, mx, 'x', [alt])[0]);
        alt.y = r1(this.scaleAxis(L, my, 'y', [alt])[0]);
      }
      p.layout = N;
    });
    const total = store.project.layout.rooms.reduce((a, r) => a + polyArea(r.poly), 0);
    this.toast(`Nowa powierzchnia: ${fmtArea(total)}`);
    this.plan.fit();
  }
  // Nowe współrzędne środków elementów wzdłuż osi po skalowaniu (m = mapa osi).
  // Elementy stykające się bokami (w tym samym rzędzie i na tej samej wysokości) tworzą sztywne grupy;
  // grupa dosunięta do ściany zostaje przy niej, pozostałe przesuwają się środkiem razem z pomieszczeniem.
  scaleAxis(L, m, axis, items) {
    const TOL = 1.5, LINK = 5;
    const NO_CHAIN = new Set(['rug', 'floorzone', 'pendant', 'curtain', 'blind', 'tracklight', 'walllamp']);
    const d = items.map((it) => {
      const bb = polyBounds(rectCorners(it.x, it.y, it.w, it.d, it.rot || 0));
      const e0 = it.elev || 0;
      return {
        c: axis === 'x' ? it.x : it.y,
        a: axis === 'x' ? bb.x0 : bb.y0, b: axis === 'x' ? bb.x1 : bb.y1,
        o0: axis === 'x' ? bb.y0 : bb.x0, o1: axis === 'x' ? bb.y1 : bb.x1,
        e0, e1: e0 + (it.h || 0), chain: !NO_CHAIN.has(it.type),
      };
    });
    // przyleganie do ścian poprzecznych do osi i najbliższe ściany po obu stronach
    items.forEach((it, i) => (d[i].fixed = !!it.fixed));
    for (const q of d) {
      q.atA = q.atB = false;
      q.wa = -Infinity;
      q.wb = Infinity;
      for (const w of L.walls) {
        const horiz = wallIsHoriz(w);
        if (axis === 'x' ? horiz : !horiz) continue;
        const w0 = axis === 'x' ? w.x : w.y, w1 = axis === 'x' ? w.x + w.w : w.y + w.h;
        const p0 = axis === 'x' ? w.y : w.x, p1 = axis === 'x' ? w.y + w.h : w.x + w.w;
        if (Math.min(q.o1, p1) - Math.max(q.o0, p0) <= 0.5) continue;
        if (Math.abs(q.a - w1) < TOL) q.atA = true;
        if (Math.abs(q.b - w0) < TOL) q.atB = true;
        if (w1 <= q.a + TOL) q.wa = Math.max(q.wa, w1);
        if (w0 >= q.b - TOL) q.wb = Math.min(q.wb, w0);
      }
    }
    // grupy (union-find)
    const par = d.map((_, i) => i);
    const find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
    for (let i = 0; i < d.length; i++) {
      const A = d[i];
      if (!A.chain) continue;
      for (let j = i + 1; j < d.length; j++) {
        const B = d[j];
        if (!B.chain) continue;
        if (Math.min(A.o1, B.o1) - Math.max(A.o0, B.o0) <= 0.5) continue; // nie w jednym rzędzie
        if (Math.min(A.e1, B.e1) - Math.max(A.e0, B.e0) <= 0.5) continue; // różne wysokości (np. szafki górne)
        // stykają się albo dzieli je mała szczelina (np. szafka nocna przy łóżku) – odstęp zostaje zachowany
        const touch = (B.a - A.b > -TOL && B.a - A.b < LINK) || (A.a - B.b > -TOL && A.a - B.b < LINK);
        const overlap = Math.min(A.b, B.b) - Math.max(A.a, B.a);
        if (touch && overlap < TOL) par[find(i)] = find(j);
      }
    }
    const groups = new Map();
    d.forEach((q, i) => {
      const r = find(i);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(i);
    });
    const out = new Array(d.length);
    for (const idx of groups.values()) {
      const A = Math.min(...idx.map((i) => d[i].a)), B = Math.max(...idx.map((i) => d[i].b));
      const endA = idx.filter((i) => d[i].atA && Math.abs(d[i].a - A) < TOL);
      const endB = idx.filter((i) => d[i].atB && Math.abs(d[i].b - B) < TOL);
      let shift;
      if (endA.length && !endB.length) shift = m(A) - A;
      else if (endB.length && !endA.length) shift = m(B) - B;
      else if (endA.length && endB.some((i) => d[i].fixed) && !endA.some((i) => d[i].fixed)) shift = m(B) - B; // przy elemencie stałym
      else if (endA.length && endA.some((i) => d[i].fixed)) shift = m(A) - A;
      else if (idx.length === 1) shift = m(d[idx[0]].c) - d[idx[0]].c;
      else shift = m((A + B) / 2) - (A + B) / 2;
      // nie wjeżdżaj w najbliższe ściany (jeśli grupa się mieści)
      let lo = -Infinity, hi = Infinity;
      for (const i of idx) {
        if (d[i].wa > -Infinity) lo = Math.max(lo, m(d[i].wa) - d[i].a);
        if (d[i].wb < Infinity) hi = Math.min(hi, m(d[i].wb) - d[i].b);
      }
      if (lo <= hi) shift = clamp(shift, lo, hi);
      for (const i of idx) out[i] = d[i].c + shift;
    }
    return out;
  }
  solveK(fn, target) {
    let lo = 0.4, hi = 2.5;
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2;
      if (fn(mid) < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }
  scaleToArea(target) {
    const L = store.project.layout;
    const area = (k) => this.scaledLayout(L, k, k).N.rooms.reduce((a, r) => a + polyArea(r.poly), 0);
    const k = this.solveK(area, target);
    this.applyScale(k, k);
  }
  scaleToRoom(roomId, tw, td) {
    const L = store.project.layout;
    if (!(tw > 50 && td > 50)) return this.toast('Podaj wymiary pokoju w cm');
    const dim = (k, ax) => {
      const { N } = this.scaledLayout(L, ax === 'x' ? k : 1, ax === 'y' ? k : 1);
      const b = polyBounds(N.rooms.find((r) => r.id === roomId).poly);
      return ax === 'x' ? b.x1 - b.x0 : b.y1 - b.y0;
    };
    const kx = this.solveK((k) => dim(k, 'x'), tw);
    const ky = this.solveK((k) => dim(k, 'y'), td);
    this.applyScale(kx, ky);
  }

  // ---------------------------------------------------------------- lista zakupów
  renderList(body) {
    const p = store.project;
    const L = p.layout;
    const roomOf = (it) => L.rooms.find((r) => pointInPoly(it.x, it.y, r.poly))?.name || 'Inne / balkon';
    const items = p.items.filter((i) => !i.fixed);
    const groups = new Map();
    for (const it of items) {
      const r = roomOf(it);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(it);
    }
    let total = 0;
    for (const it of items) total += Number(it.price) || 0;
    const budget = p.settings.budget || 0;
    body.append(
      h('div', { class: 'budget' },
        h('div', {}, h('span', { class: 'muted' }, 'Suma'), h('b', {}, fmtMoney(total))),
        h('div', {}, h('span', { class: 'muted' }, 'Budżet'), numInput(budget, (v) => store.change(() => (p.settings.budget = v)), { step: 100 })),
        budget ? h('div', { class: total > budget ? 'over' : 'ok' }, total > budget ? `Przekroczono o ${fmtMoney(total - budget)}` : `Zostaje ${fmtMoney(budget - total)}`) : null,
      ),
    );
    if (!items.length) body.append(h('p', { class: 'muted' }, 'Brak dodanych mebli.'));
    for (const [room, list] of groups) {
      body.append(h('h3', {}, room));
      for (const it of list) {
        const row = h('div', { class: 'list-row' + (store.sel.includes(it.id) ? ' sel' : '') },
          h('div', { class: 'list-name', onclick: () => store.select([it.id]) },
            h('span', { class: 'sw', style: { background: swatchBg(this, it.mat) } }),
            h('span', { class: 'ln' }, h('span', {}, it.name || TYPES[it.type]?.label), h('small', { class: 'muted' }, `${Math.round(it.w)}×${Math.round(it.d)}×${Math.round(it.h)} cm`)),
          ),
          numInput(it.price || 0, (v) => store.change(() => (it.price = v)), { step: 10, class: 'num price', title: 'Cena [zł]' }),
          it.link ? h('a', { href: it.link, target: '_blank', rel: 'noopener', title: it.link }, '↗') : h('span'),
        );
        body.append(row);
      }
    }
    body.append(
      h('div', { class: 'btn-row' }, h('button', { class: 'btn', onclick: () => this.exportCSV() }, 'Pobierz listę (CSV)')),
      h('p', { class: 'muted small' }, 'Cenę, link do sklepu i notatkę możesz też wpisać w panelu właściwości mebla.'),
    );
  }
  exportCSV() {
    const p = store.project;
    const L = p.layout;
    const rows = [['Pomieszczenie', 'Nazwa', 'Szer.', 'Gł.', 'Wys.', 'Materiał', 'Cena', 'Link', 'Notatka']];
    for (const it of p.items.filter((i) => !i.fixed)) {
      const room = L.rooms.find((r) => pointInPoly(it.x, it.y, r.poly))?.name || '';
      rows.push([room, it.name, it.w, it.d, it.h, MATS[it.mat]?.n || it.mat, it.price || 0, it.link || '', it.note || '']);
    }
    const csv = '﻿' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
    download(`${p.name}.csv`, csv, 'text/csv');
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
    panel.append(h('button', { class: 'sheet-handle', title: 'Rozwiń / zwiń panel', 'aria-label': 'Rozwiń lub zwiń panel', onclick: () => document.body.classList.toggle('sheet-full') }, h('i')));
    const sel = store.selectedItems();
    document.body.classList.toggle('has-sel', !!(sel.length || store.other));
    if (sel.length === 1) this.itemProps(panel, sel[0]);
    else if (sel.length > 1) this.multiProps(panel, sel);
    else if (store.other?.kind === 'face') this.faceProps(panel, store.other.id);
    else if (store.other?.kind === 'room') this.roomProps(panel, store.other.id);
    else if (store.other?.kind === 'wall') this.wallProps(panel, store.other.id);
    else if (store.other?.kind === 'opening') this.openingProps(panel, store.other.id);
    else this.emptyProps(panel);
    panel.scrollTop = scroll;
    if (this.tab === 'list' || this.tab === 'finish' || this.tab === 'layout') {
      // podświetlenie zaznaczenia w listach bocznych
      if (!panel.contains(active)) this.renderSidebar();
    }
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
    panel.append(h('div', { class: 'props-head' },
      h('div', {}, h('div', { class: 'props-title' }, title), sub ? h('div', { class: 'muted small' }, sub) : null),
      h('button', { class: 'btn icon', title: 'Zamknij', onclick: closeFn || (() => {
        store.select([]);
        store.selectOther(null);
      }) }, '×'),
    ));
  }
  emptyProps(panel) {
    const p = store.project;
    const L = p.layout;
    const total = L.rooms.reduce((a, r) => a + polyArea(r.poly), 0);
    const n = p.items.filter((i) => !i.fixed).length;
    panel.append(
      h('div', { class: 'props-title' }, L.title),
      h('p', { class: 'muted small' }, `Powierzchnia: ${fmtArea(total)} · meble: ${n}`),
    );
    const tbl = h('table', { class: 'tbl' });
    for (const r of L.rooms) tbl.append(h('tr', { onclick: () => store.selectOther('room', r.id) }, h('td', {}, r.name), h('td', {}, fmtArea(polyArea(r.poly)))));
    panel.append(tbl);
    const tips = {
      furnish: ['Kliknij mebel, aby go edytować.', 'Shift + przeciąganie = zaznaczanie wielu.', 'R / Q / E – obrót, Delete – usuń, Ctrl+D – duplikuj, strzałki – przesuń (Shift = 10 cm).', 'Czerwony obrys = kolizja z meblem/ścianą, pomarańczowy = mebel blokuje drzwi.'],
      finish: ['Wybierz ścianę lub podłogę na rzucie albo w 3D.', 'Zakładka „Ściany i podłogi” ma szybkie style i ustawienia drzwi, listew i sufitu.'],
      layout: ['Kliknij ścianę lub okno/drzwi, aby wpisać wymiary.', 'Przeciągnij ścianę, aby ją przesunąć (pokoje dopasują się automatycznie).'],
    }[store.mode];
    panel.append(h('ul', { class: 'tips' }, ...tips.map((t) => h('li', {}, t))));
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
      panel.append(h('div', { class: 'quick' },
        h('button', { class: 'btn', title: 'Obróć w lewo', onclick: () => rot(-90) }, h('b', {}, '⟲'), h('span', {}, '90°')),
        h('button', { class: 'btn', title: 'Obróć w prawo', onclick: () => rot(90) }, h('b', {}, '⟳'), h('span', {}, '90°')),
        h('button', { class: 'btn', title: 'Dosuń tyłem do ściany', onclick: () => this.snapSelectedToWall() }, h('b', {}, '⇥'), h('span', {}, 'Do ściany')),
        h('button', { class: 'btn', title: 'Duplikuj', onclick: () => store.duplicateSelected() }, h('b', {}, '⧉'), h('span', {}, 'Kopia')),
        h('button', { class: 'btn danger', title: 'Usuń', onclick: () => store.deleteSelected() }, h('b', {}, '✕'), h('span', {}, 'Usuń')),
      ));
    }
    if (it.fixed) {
      panel.append(h('div', { class: 'note small' }, store.project.settings.unlockFixed ? 'Element stały (odblokowany do przesuwania).' : 'Element stały z projektu – zostaje na miejscu. Możesz zmienić jego kolor/opcje. Aby przesunąć, odblokuj w zakładce „Układ”.'));
      if (it.id === 'fx-bath') {
        const S = store.project.settings;
        panel.append(h('div', { class: 'seg full' },
          h('button', { class: S.bath === 'tub' ? 'on' : '', onclick: () => store.setBath('tub') }, 'Wanna'),
          h('button', { class: S.bath === 'shower' ? 'on' : '', onclick: () => store.setBath('shower') }, 'Prysznic'),
        ));
      }
    }
    panel.append(h('label', { class: 'row' }, h('span', {}, 'Nazwa'), h('input', { type: 'text', value: it.name || '', onchange: (e) => set((i) => (i.name = e.target.value)) })));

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
    dimsBox.append(
      field('Szerokość', 'w', { min: 1, disabled: !resizable }),
      field('Głębokość', 'd', { min: 0.5, disabled: !resizable }),
      field('Wysokość', 'h', { min: 0.5, disabled: !resizable }),
      field('X', 'x', { step: 1, disabled: !movable }),
      field('Y', 'y', { step: 1, disabled: !movable }),
      field('Obrót °', 'rot', { step: 15, disabled: !movable, after: (i) => (i.rot = ((Math.round(i.rot) % 360) + 360) % 360) }),
    );
    panel.append(h('h4', {}, 'Wymiary i położenie [cm]'), dimsBox);
    const layer = typeLayer(it.type);
    if (layer === 'wall' || layer === 'ceiling' || it.elev || ['box', 'cylinder', 'tvstand', 'nightstand', 'dresser', 'wallshelf', 'shelf'].includes(it.type)) {
      panel.append(h('div', { class: 'grid3' }, field(layer === 'ceiling' ? 'Wys. zawieszenia' : 'Nad podłogą', 'elev', { min: 0, disabled: !movable })));
    }
    if (movable) {
      panel.append(h('div', { class: 'btn-row' },
        h('button', { class: 'btn sm', title: 'Obróć w lewo (Q)', onclick: () => set((i) => (i.rot = (((i.rot || 0) - 90) % 360 + 360) % 360)) }, '⟲ 90°'),
        h('button', { class: 'btn sm', title: 'Obróć w prawo (E)', onclick: () => set((i) => (i.rot = ((i.rot || 0) + 90) % 360)) }, '⟳ 90°'),
        h('button', { class: 'btn sm', title: 'Dosuń tyłem do najbliższej ściany', onclick: () => this.snapSelectedToWall() }, '⇥ Do ściany'),
        h('button', { class: 'btn sm', title: 'Zamień szerokość z głębokością', onclick: () => set((i) => ([i.w, i.d] = [i.d, i.w])) }, '⇄ W↔D'),
      ));
    }

    // parametry typu
    const params = (T.params || []).filter((pr) => !pr.when || pr.when(it.params || {}));
    if (params.length) {
      panel.append(h('h4', {}, 'Opcje'));
      for (const pr of params) panel.append(this.paramField(it, pr));
    }
    if (it.type === 'corner' && movable) {
      const gapInp = numInput(this.cornerGap ?? 25, (v) => (this.cornerGap = clamp(v, 0, 150)), { step: 5, title: 'Odstęp stolika od siedzisk [cm]' });
      panel.append(
        h('div', { class: 'note small' }, 'Narożnik „owija się” wokół stolika – stolik może stać w zatoce narożnika bez kolizji. Kształt U obejmuje stolik z trzech stron.'),
        h('div', { class: 'row' }, h('span', {}, 'Odstęp stolika od siedzisk [cm]'), gapInp),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn sm primary', onclick: () => this.placeTableInCorner(it, this.cornerGap ?? 25) }, '⊡ Dosuń stolik do narożnika')),
      );
    }

    // materiały
    for (const [key, label] of T.slots || []) {
      panel.append(h('h4', {}, label + ': ', h('span', { class: 'muted' }, MATS[it[key]]?.n || it[key])));
      panel.append(this.matPalette(it[key], (m) => set((i) => (i[key] = m))));
    }

    // zakupy
    if (!it.fixed) {
      panel.append(
        h('h4', {}, 'Zakupy'),
        h('label', { class: 'row' }, h('span', {}, 'Cena [zł]'), numInput(it.price || 0, (v) => set((i) => (i.price = v)), { step: 10 })),
        h('label', { class: 'row' }, h('span', {}, 'Link'), h('input', { type: 'url', value: it.link || '', placeholder: 'https://…', onchange: (e) => set((i) => (i.link = e.target.value.trim())) })),
        h('label', { class: 'col' }, h('span', {}, 'Notatka'), h('textarea', { rows: 2, onchange: (e) => set((i) => (i.note = e.target.value)) }, it.note || '')),
      );
    }
    panel.append(
      h('div', { class: 'checks' },
        !it.fixed ? h('label', {}, h('input', { type: 'checkbox', checked: !!it.locked, onchange: (e) => set((i) => (i.locked = e.target.checked)) }), ' Zablokuj położenie') : null,
        h('label', {}, h('input', { type: 'checkbox', checked: !!it.hidden, onchange: (e) => set((i) => (i.hidden = e.target.checked)) }), ' Ukryj w 3D'),
      ),
    );
    if (!it.fixed) {
      panel.append(h('div', { class: 'btn-row' },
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
    if (it.type === 'tv' && (k === 'inch' || k === 'stand')) {
      const inch = it.params.inch || 65;
      const w = Math.round(inch * 2.54 * 0.8716 + 1.5);
      const sh = Math.round(inch * 2.54 * 0.4903 + 2.5);
      it.w = w;
      it.h = it.params.stand ? sh + 7 : sh;
      it.d = it.params.stand ? Math.round(22 + inch * 0.15) : 4;
      it.name = `TV ${inch}"${it.params.stand ? ' na nóżkach' : ' na ścianie'}`;
      if (k === 'stand') it.elev = it.params.stand ? 50 : 78;
    }
    if (it.type === 'bed' && k === 'mw') {
      it.w = v + 12;
      it.name = `Łóżko ${v}×200`;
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
        row.append(h('button', { class: 'swatch' + (k === cur ? ' on' : ''), title: m.n, style: { background: swatchBg(this, k) }, onclick: () => onPick(k) }));
      }
      row.append(h('span', { class: 'pal-gap' }));
    }
    wrap.append(row);
    return wrap;
  }

  multiProps(panel, sel) {
    this.head(panel, `Zaznaczono: ${sel.length}`, sel.map((i) => i.name).slice(0, 4).join(', ') + (sel.length > 4 ? '…' : ''));
    const free = sel.filter((i) => !i.fixed);
    panel.append(h('h4', {}, 'Kolor / materiał (główny)'), this.matPalette(null, (m) => store.change(() => free.forEach((i) => (i.mat = m)))));
    panel.append(h('h4', {}, 'Materiał dodatkowy (nogi, fronty, blat…)'), this.matPalette(null, (m) => store.change(() => free.forEach((i) => (i.mat2 = m)))));
    const al = (fn) => store.change(() => {
      const movable = sel.filter((i) => store.canMove(i));
      fn(movable);
    });
    panel.append(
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
    panel.append(this.finishPalette(cur, set));
    panel.append(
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
      wrap.append(h('div', { class: 'pal-label' }, g));
      const row = h('div', { class: 'pal-row big' });
      for (const [k, m] of Object.entries(FINISHES)) {
        if (m.g !== g) continue;
        row.append(h('button', { class: 'swatch big' + (k === cur ? ' on' : ''), title: m.n, style: { background: finishBg(this, k) }, onclick: () => onPick(k) }, h('span', {}, m.n)));
      }
      wrap.append(row);
    }
    return wrap;
  }
  roomProps(panel, id) {
    const p = store.project;
    const r = p.layout.rooms.find((x) => x.id === id);
    if (!r) return this.emptyProps(panel);
    const b = polyBounds(r.poly);
    this.head(panel, r.name, `${fmtArea(polyArea(r.poly))} · ${Math.round(b.x1 - b.x0)}×${Math.round(b.y1 - b.y0)} cm (obrys)`);
    panel.append(h('label', { class: 'row' }, h('span', {}, 'Nazwa'), h('input', { type: 'text', value: r.name, onchange: (e) => store.change(() => (r.name = e.target.value)) })));
    panel.append(h('h4', {}, 'Podłoga'));
    const fl = h('div', { class: 'pal-row big' });
    for (const [k, m] of Object.entries(FLOORS)) {
      fl.append(h('button', { class: 'swatch big' + (k === r.floor ? ' on' : ''), title: m.n, style: { background: floorBg(this, k) }, onclick: () => store.change(() => (r.floor = k)) }, h('span', {}, m.n)));
    }
    panel.append(fl);
    panel.append(h('h4', {}, 'Wszystkie ściany pokoju'), this.finishPalette(null, (fin) => this.setRoomFinish(r.id, fin)));
  }

  // ---- ściana (układ)
  wallProps(panel, id) {
    const p = store.project;
    const L = p.layout;
    const w = L.walls.find((x) => x.id === id);
    if (!w) return this.emptyProps(panel);
    const horiz = wallIsHoriz(w);
    const kinds = [['ext', 'Zewnętrzna'], ['bear', 'Nośna'], ['part', 'Działowa'], ['shaft', 'Szacht / słup']];
    this.head(panel, 'Ściana', `${kinds.find((k) => k[0] === w.kind)?.[1] || ''} · ${horiz ? 'pozioma' : 'pionowa'}`);
    const bindW = (label, get, setv) => {
      const inp = numInput(get(), (v) => store.change(() => setv(v)));
      inp.dataset.bind = '1';
      inp._get = () => fmtNum(get());
      return h('label', { class: 'fld' }, h('span', {}, label), inp);
    };
    panel.append(
      h('label', { class: 'row' }, h('span', {}, 'Rodzaj'), selectOf(kinds, w.kind, (v) => store.change(() => (w.kind = v)))),
      h('div', { class: 'grid2' },
        bindW('Początek ' + (horiz ? 'X' : 'Y'), () => (horiz ? w.x : w.y), (v) => (horiz ? (w.x = v) : (w.y = v))),
        bindW('Długość', () => wallLen(w), (v) => (horiz ? (w.w = Math.max(5, v)) : (w.h = Math.max(5, v)))),
        bindW('Położenie ' + (horiz ? 'Y' : 'X'), () => (horiz ? w.y : w.x), (v) => moveWall(p, w, horiz ? 'y' : 'x', v)),
        bindW('Grubość', () => wallThick(w), (v) => {
          v = Math.max(5, v);
          if (horiz) w.h = v;
          else w.w = v;
        }),
      ),
      h('p', { class: 'muted small' }, 'Zmiana „Położenia” przesuwa ścianę razem z krawędziami pokoi.'),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', onclick: () => this.addOpening(w, 'door') }, '+ Drzwi'),
        h('button', { class: 'btn', onclick: () => this.addOpening(w, 'window') }, '+ Okno'),
        h('button', { class: 'btn', onclick: () => this.addOpening(w, 'balcony') }, '+ Drzwi balk.'),
      ),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn danger', onclick: () => {
        if (!confirm('Usunąć tę ścianę (wraz z jej oknami/drzwiami)?')) return;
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
    panel.append(
      h('label', { class: 'row' }, h('span', {}, 'Rodzaj'), selectOf(types, o.type, (v) => store.change(() => {
        o.type = v;
        if (v === 'window') Object.assign(o, { sill: 85, ht: 150 });
        else if (v === 'balcony') Object.assign(o, { sill: 0, ht: 235 });
        else Object.assign(o, { sill: 0, ht: v === 'entry' ? 210 : 205 });
      }))),
      h('div', { class: 'grid2' }, bind('Odległość od początku', 'off'), bind('Szerokość', 'len', 30), bind('Parapet / próg', 'sill'), bind('Wysokość', 'ht', 50)),
    );
    if (o.type !== 'window') {
      panel.append(
        h('label', { class: 'row' }, h('span', {}, 'Zawiasy'), selectOf([['a', 'Z lewej / u góry'], ['b', 'Z prawej / u dołu']], o.hinge || 'a', (v) => store.change(() => (o.hinge = v)))),
        h('label', { class: 'row' }, h('span', {}, 'Otwieranie'), selectOf([['1', 'Do środka (+)'], ['-1', 'Na zewnątrz (−)']], String(o.swing || 1), (v) => store.change(() => (o.swing = +v)))),
      );
    }
    panel.append(h('div', { class: 'btn-row' }, h('button', { class: 'btn danger', onclick: () => {
      store.change(() => (L.openings = L.openings.filter((x) => x.id !== id)));
      store.selectOther(null);
    } }, 'Usuń otwór')));
  }

  // ======================================================================= okna dialogowe
  modal(title, content, { wide = false, xwide = false, closable = true } = {}) {
    document.querySelectorAll('.modal-bg').forEach((e) => e.remove());
    const close = () => bg.remove();
    const bg = h('div', { class: 'modal-bg', onclick: (e) => closable && e.target === bg && close() },
      h('div', { class: 'modal' + (wide ? ' wide' : '') + (xwide ? ' xwide' : '') },
        h('div', { class: 'modal-head' }, h('h2', {}, title), closable ? h('button', { class: 'btn icon', onclick: close }, '×') : null),
        h('div', { class: 'modal-body' }, content),
      ),
    );
    document.body.append(bg);
    return close;
  }
  showWelcome() {
    this.showNewProject(null, true);
  }
  showNewProject(layoutId, first = false) {
    let chosen = layoutId || LAYOUT_IDS[0];
    const cards = h('div', { class: 'choose' });
    const draw = () => {
      cards.innerHTML = '';
      for (const id of LAYOUT_IDS) {
        const L = LAYOUTS[id];
        const area = L.rooms.reduce((a, r) => a + polyArea(r.poly), 0);
        cards.append(h('button', { class: 'choice' + (chosen === id ? ' on' : ''), onclick: () => {
          chosen = id;
          draw();
        } },
          h('img', { src: L.underlay.src, alt: L.title }),
          h('b', {}, L.name),
          h('span', {}, L.sub || L.title),
          h('small', { class: 'muted' }, `${L.rooms.map((r) => r.name).join(', ')} · ok. ${fmtArea(area)}`),
        ));
      }
    };
    draw();
    const name = h('input', { type: 'text', placeholder: 'Nazwa (opcjonalnie)' });
    const go = async (sample) => {
      close();
      await store.createProject(chosen, { name: name.value.trim() || undefined, sample });
      this.plan.fit();
      this.view3d.resetCamera?.();
      this.toast(sample ? 'Utworzono projekt z przykładową aranżacją – zmieniaj ją dowolnie.' : 'Utworzono pusty projekt – dodawaj meble z katalogu.');
    };
    const content = h('div', {},
      first ? h('p', {}, 'Wybierz mieszkanie. Kuchenka, zlewozmywak i wyposażenie łazienki są już na miejscu – resztę urządzasz sam. Wszystko zapisuje się automatycznie w przeglądarce.') : null,
      cards,
      name,
      h('div', { class: 'btn-row end' },
        h('button', { class: 'btn', onclick: () => go(false) }, 'Pusty (tylko elementy stałe)'),
        h('button', { class: 'btn', onclick: () => go(true) }, 'Z przykładową aranżacją'),
        h('button', { class: 'btn primary', onclick: () => {
          close();
          this.showArrangements(chosen, { first });
        } }, '✦ Wybierz z gotowych aranżacji…'),
      ),
    );
    const close = this.modal(first ? 'Witaj! Urządźmy mieszkanie' : 'Nowy projekt', content, { wide: true, closable: !first || !!store.project });
  }
  applyPaletteToCurrent(id, furniture = true) {
    store.change((p) => applyPalette(p, id, { furniture }));
    this.toast(`Paleta „${PALETTES[id].n}” – ściany, podłogi${furniture ? ', kuchnia i meble' : ''} (Ctrl+Z / ↶ cofa).`);
  }
  showArrangements(layoutId, { first = false } = {}) {
    let lid = layoutId || store.project?.layoutId || LAYOUT_IDS[0];
    let fPlan = '';
    let fPal = '';
    const tabs = h('div', { class: 'seg' });
    const filters = h('div', { class: 'arr-filters' });
    const grid = h('div', { class: 'arr-grid' });
    let io = null;
    const render = () => {
      tabs.innerHTML = '';
      for (const id of LAYOUT_IDS) {
        const n = ARRANGEMENTS.filter((a) => a.layoutId === id).length;
        tabs.append(h('button', { class: lid === id ? 'on' : '', onclick: () => {
          lid = id;
          fPlan = '';
          fPal = '';
          render();
        } }, `${LAYOUTS[id].name} (${n})`));
      }
      const all = ARRANGEMENTS.filter((a) => a.layoutId === lid);
      const list = all.filter((a) => (!fPlan || a.plan === fPlan) && (!fPal || a.palette === fPal));
      // filtry: układ mebli i kolory (przy wielu aranżacjach łatwiej znaleźć swoją)
      filters.innerHTML = '';
      const plans = [...new Set(all.map((a) => a.plan))];
      const pals = [...new Set(all.map((a) => a.palette))];
      const selPlan = h('select', { onchange: (e) => {
        fPlan = e.target.value;
        render();
      } },
        h('option', { value: '' }, `Wszystkie układy (${plans.length})`),
        ...plans.map((k) => h('option', { value: k, selected: k === fPlan }, PLANS[k].n)),
      );
      const selPal = h('select', { onchange: (e) => {
        fPal = e.target.value;
        render();
      } },
        h('option', { value: '' }, `Wszystkie kolory (${pals.length})`),
        ...pals.map((k) => h('option', { value: k, selected: k === fPal }, PALETTES[k].n)),
      );
      filters.append(...[
        h('label', { class: 'fld' }, h('span', {}, 'Układ mebli'), selPlan),
        h('label', { class: 'fld' }, h('span', {}, 'Kolory'), selPal),
        h('button', { class: 'btn', title: 'Pokaż losową aranżację z listy', onclick: () => {
          const cards = [...grid.children];
          if (!cards.length) return;
          const c = cards[Math.floor(Math.random() * cards.length)];
          for (const x of grid.querySelectorAll('.arr-card.pick')) x.classList.remove('pick');
          c.classList.add('pick');
          c.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } }, '🎲 Losuj'),
        h('span', { class: 'muted small' }, list.length === all.length ? `${list.length} aranżacji` : `${list.length} z ${all.length}`),
        fPlan || fPal ? h('button', { class: 'btn sm', onclick: () => {
          fPlan = '';
          fPal = '';
          render();
        } }, 'Wyczyść filtry') : null,
      ].filter(Boolean));
      grid.innerHTML = '';
      if (io) io.disconnect();
      const cards = list.map((a) => {
        const P = PALETTES[a.palette];
        const plan = PLANS[a.plan];
        const img = h('img', { alt: a.name });
        const sameLayout = store.project && store.project.layoutId === a.layoutId;
        const card = h('div', { class: 'arr-card' },
          h('div', { class: 'arr-thumb' }, img),
          h('div', { class: 'arr-info' },
            h('b', {}, P.n),
            h('div', { class: 'arr-plan' }, plan.n),
            h('div', { class: 'pal-strip big' }, ...paletteSwatches(P).map(([c, t]) => h('i', { style: { background: c }, title: t }))),
            h('p', { class: 'small muted' }, P.d),
            h('details', { class: 'small' }, h('summary', {}, 'Układ mebli'), h('p', { class: 'muted' }, plan.d)),
            h('div', { class: 'btn-row' },
              h('button', { class: 'btn primary sm', onclick: () => this.createFromArrangement(a, close) }, 'Utwórz projekt'),
              sameLayout ? h('button', { class: 'btn sm', title: 'Nałóż tylko ściany, podłogi i kolory na bieżący projekt (meble zostają na miejscach)', onclick: () => {
                close();
                this.applyPaletteToCurrent(a.palette, true);
              } }, 'Tylko kolory') : null,
            ),
          ),
        );
        card._arr = a;
        card._img = img;
        return card;
      });
      grid.append(...cards);
      // miniatury rysujemy dopiero, gdy karta jest blisko widoku (przy ~120 kartach okno otwiera się od razu)
      const paint = (card) => {
        if (card._done) return;
        card._done = true;
        card._img.src = arrangementThumbURL(buildArrangement(card._arr.id));
      };
      const root = grid.closest('.modal-body');
      if (typeof IntersectionObserver !== 'undefined' && root) {
        io = new IntersectionObserver((entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            paint(e.target);
            io.unobserve(e.target);
          }
        }, { root, rootMargin: '700px 0px' });
        for (const c of cards) io.observe(c);
      } else {
        let i = 0;
        const step = () => {
          if (!grid.isConnected && i > 0) return;
          const until = performance.now() + 30;
          while (i < cards.length && performance.now() < until) paint(cards[i++]);
          if (i < cards.length) setTimeout(step, 0);
        };
        setTimeout(step, 0);
      }
    };
    const content = h('div', { class: 'arr' },
      h('div', { class: 'arr-top' }, tabs, h('span', { class: 'muted small' }, 'Każda aranżacja tworzy nowy projekt (Twoje obecne projekty zostają bez zmian). Potem wszystko możesz dowolnie zmieniać.')),
      filters,
      grid,
    );
    const close = this.modal('✦ Gotowe aranżacje', content, { wide: true, xwide: true, closable: !first || !!store.project });
    render();
  }
  async createFromArrangement(a, close) {
    const A = buildArrangement(a.id);
    close && close();
    await store.createProject(a.layoutId, { name: `${PALETTES[a.palette].n} – ${PLANS[a.plan].n}`, preset: A });
    this.plan.fit();
    this.view3d.resetCamera?.();
    if (this.view === '2d' && window.innerWidth >= 900) this.setView('split');
    this.toast('Utworzono projekt z aranżacji – zmieniaj meble, kolory i ściany dowolnie.');
  }
  async shareLink() {
    let url;
    try {
      url = `${location.origin}${location.pathname}#${await projectToHash(store.project)}`;
    } catch (e) {
      alert('Nie udało się przygotować linku w tej przeglądarce.');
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
      h('p', { class: 'small' }, 'Cały projekt (meble, ściany, wymiary) jest zapisany w samym linku – nic nie trafia na żaden serwer. Osoba, która go otworzy, dostanie kopię projektu w swojej przeglądarce.'),
      inp,
      h('p', { class: 'muted small' }, `Długość linku: ${(url.length / 1024).toFixed(1)} kB${url.length > 30000 ? ' – bardzo długi; niektóre komunikatory mogą go uciąć, wtedy użyj eksportu JSON.' : ''}`),
      h('div', { class: 'btn-row end' },
        navigator.share ? h('button', { class: 'btn', onclick: () => navigator.share({ title: store.project.name, url }).catch(() => {}) }, 'Udostępnij…') : null,
        h('button', { class: 'btn primary', onclick: copy }, 'Kopiuj link'),
      ),
    );
    this.modal('Udostępnij projekt linkiem', content);
  }
  renameProject() {
    const n = prompt('Nazwa projektu:', store.project.name);
    if (n && n.trim()) store.rename(n.trim());
  }
  async deleteProject() {
    if (!confirm(`Usunąć projekt „${store.project.name}” razem z jego wersjami?`)) return;
    const next = await store.deleteProject(store.project.id);
    if (!next) this.showWelcome();
  }
  async showVersions() {
    const list = h('div', { class: 'versions' });
    const name = h('input', { type: 'text', placeholder: 'Nazwa wersji, np. „Narożnik szary + lamele”' });
    const refresh = async () => {
      const vs = await store.versions();
      list.innerHTML = '';
      if (!vs.length) list.append(h('p', { class: 'muted' }, 'Brak zapisanych wersji.'));
      for (const v of vs) {
        const d = JSON.parse(v.data);
        list.append(h('div', { class: 'ver' },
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
        alert('Nie udało się wczytać pliku – to nie jest projekt z tej aplikacji.');
      }
    };
    inp.click();
  }
  exportPNG(kind) {
    const p = store.project;
    if (kind === '3d') {
      if (this.view === '2d') this.setView('split');
      requestAnimationFrame(() => {
        const url = this.view3d.screenshot();
        const a = h('a', { href: url, download: `${p.name} – 3D.png` });
        a.click();
      });
      return;
    }
    const url = this.plan.canvas.toDataURL('image/png');
    h('a', { href: url, download: `${p.name} – rzut.png` }).click();
  }
  showHelp() {
    const content = h('div', { class: 'help' },
      h('h3', {}, 'Jak zacząć'),
      h('ol', {},
        h('li', {}, 'Wybierz mieszkanie u góry (Wylosowane / 39 m² / 45 m²). Każde może mieć kilka projektów (wariantów).'),
        h('li', {}, '„✦ Aranżacje”: ok. 150 gotowych aranżacji (dla Wylosowanego 6 układów mebli × 20 palet kolorów: jasne, ciemne, lamele, beton, cegła, szałwia, granat, oliwka, róż…). Filtry „Układ mebli” i „Kolory” zawężają listę, „🎲 Losuj” pokazuje przypadkową. „Utwórz projekt” robi z aranżacji nowy projekt, „Tylko kolory” nakłada samą paletę na bieżący.'),
        h('li', {}, 'Zakładka „Meble”: kliknij lub przeciągnij mebel na rzut. TV, lamele, obrazy i szafki górne same przyklejają się do ściany.'),
        h('li', {}, 'Kliknij mebel, aby zmienić wymiary, kolor (czerń, biel, szarości, dąb artisan…) i opcje (np. przekątna TV, liczba drzwi szafy).'),
        h('li', {}, 'Zakładka „Ściany i podłogi”: kliknij ścianę, aby nadać farbę, beton dekoracyjny, lamele lub płytki; kliknij podłogę, by zmienić panele/płytki.'),
        h('li', {}, 'Widok 3D: obracaj myszą, „Spacer” = chodzenie po mieszkaniu (W/A/S/D lub strzałki, przeciąganie = rozglądanie). „Wieczór” włącza lampy.'),
        h('li', {}, 'Zakładka „Lista”: ceny, budżet i eksport listy zakupów do CSV.'),
        h('li', {}, 'Narożnik: wybierz kształt L lub U i kliknij „Dosuń stolik do narożnika” – stolik stanie w zatoce narożnika z wybranym odstępem.'),
        h('li', {}, 'Na telefonie: dolny pasek przełącza Meble / Ściany / Układ / Listę, panel mebla rozwijasz uchwytem u góry, dwa palce = przesuwanie i zoom rzutu.'),
      ),
      h('h3', {}, 'Skróty klawiszowe'),
      h('table', { class: 'tbl' },
        ...[
          ['Delete / Backspace', 'usuń zaznaczone'], ['Ctrl+D', 'duplikuj'], ['Ctrl+C / Ctrl+V', 'kopiuj / wklej'], ['R lub E / Q', 'obróć o 90° w prawo / w lewo'],
          ['Strzałki (Shift)', 'przesuń o 1 cm (10 cm)'], ['Ctrl+Z / Ctrl+Y', 'cofnij / ponów'], ['Esc', 'odznacz'], ['Shift + przeciąganie', 'zaznacz wiele'],
          ['Alt podczas przeciągania', 'bez przyciągania'], ['Kółko / dwa palce', 'zoom i przesuwanie rzutu'], ['1 / 2 / 3', 'widok 2D / 2D+3D / 3D'],
        ].map(([k, v]) => h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, v))),
      ),
      h('h3', {}, 'O wymiarach'),
      h('p', {}, 'Wylosowane: wymiary policzone metodą na łóżko – łóżko 160 cm ma na zdjęciu rzutu 259 px, więc 1 px ≈ 0,62 cm (długość tego łóżka wychodzi wtedy ok. 2 m, czyli rysunek trzyma skalę). Wnętrze ma ok. 6,66 × 6,61 m, pomieszczenia razem ok. 42 m². Balkon i okna są od zachodu (słońce po południu).'),
      h('p', {}, 'Mieszkania 39 i 45 m²: skala dobrana tak, by powierzchnie wynosiły ok. 39 i 45 m² (symbole mebli na tamtym rzucie są za małe i nie nadawały się do kalibracji); balkon jest od wschodu.'),
      h('p', {}, 'Wszystkie wymiary są szacunkowe. Zanim kupisz meble na wymiar, sprawdź kartę lokalu i popraw wymiary w zakładce „Układ” (np. „Skaluj” do dokładnego metrażu). Kierunek północy pokazuje strzałka na rzucie – wpływa na światło w 3D.'),
      h('h3', {}, 'Zapisywanie'),
      h('p', {}, 'Wszystko zapisuje się automatycznie w IndexedDB tej przeglądarki. Aby przenieść projekt na inny komputer/telefon, użyj „Udostępnij link do projektu” (cały projekt jest w linku) albo „Eksport projektu (JSON)” i „Import”. Wersje pozwalają zapamiętać kilka wariantów aranżacji.'),
    );
    this.modal('Pomoc', content, { wide: true });
  }
  toast(msg) {
    document.querySelectorAll('.toast').forEach((e) => e.remove());
    const t = h('div', { class: 'toast' }, msg);
    document.body.append(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 400);
    }, 2600);
  }
}

// ---------------------------------------------------------------- pomocnicze
function fmtHour(hh) {
  const m = Math.round((hh % 1) * 60);
  return `${Math.floor(hh)}:${String(m).padStart(2, '0')}`;
}
function fmtNum(v) {
  if (v === undefined || v === null || v === '') return '';
  return String(Math.round(v * 10) / 10);
}
function numInput(val, onCommit, opts = {}) {
  const inp = h('input', { type: 'number', class: opts.class || 'num', step: opts.step || 1, value: fmtNum(val), disabled: opts.disabled, title: opts.title });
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
function selectOf(options, cur, onChange) {
  const s = h('select', { onchange: (e) => onChange(e.target.value) });
  for (const [v, l] of options) s.append(h('option', { value: v, selected: String(v) === String(cur) }, l));
  return s;
}
function texSwatch(ui, name, fallback) {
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
function swatchBg(ui, id) {
  const m = MATS[id];
  if (!m) return '#999';
  if (m.tex && !TEX[m.tex]?.detail) return texSwatch(ui, m.tex, m.c) + ', ' + m.c;
  if (m.tex) return `radial-gradient(circle at 30% 30%, ${m.c}, ${m.c} 40%, rgba(0,0,0,0.12)), ${m.c}`;
  if (m.m >= 0.9) return `linear-gradient(135deg, ${m.c}, #ffffff 45%, ${m.c} 60%, #888)`;
  if (m.o) return `linear-gradient(135deg, ${m.c}aa, #ffffff88)`;
  return m.c;
}
function finishBg(ui, id) {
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
function floorBg(ui, id) {
  const f = FLOORS[id];
  if (!f) return '#ccc';
  return f.tex ? texSwatch(ui, f.tex, f.c) + ', ' + f.c : f.c;
}
