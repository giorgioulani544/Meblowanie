// Stan aplikacji: bieżący projekt, zaznaczenie, historia (cofnij/ponów), autozapis w IndexedDB.

import { db } from './db.js';
import { freshLayout, LAYOUT_ID } from './layouts.js';
import { moveItems } from './scale.js';
import { uid, clone, debounce, safeUrl } from './util.js';

const listeners = new Map();
const MAX_HISTORY = 150;

export const store = {
  project: null,
  projects: [], // projekty mieszkania 16
  legacy: [], // projekty innych mieszkań z wcześniejszych wersji aplikacji (tylko do pobrania lub usunięcia)
  sel: [], // id zaznaczonych elementów
  other: null, // { kind: 'wall'|'opening'|'face'|'room'|'elec', id }
  mode: 'furnish', // furnish | finish | layout | install
  undoStack: [],
  redoStack: [],
  pending: null, // migawka przed rozpoczętą zmianą (przeciąganie)
  saveState: 'saved',
  unsaved: false, // jest zmiana, która czeka na zapis
  clipboard: null,

  on(evt, fn) {
    if (!listeners.has(evt)) listeners.set(evt, new Set());
    listeners.get(evt).add(fn);
    return () => listeners.get(evt).delete(fn);
  },
  emit(evt, data) {
    for (const fn of listeners.get(evt) || []) {
      try {
        fn(data);
      } catch (e) {
        console.error(e);
      }
    }
  },

  // ---------------- projekty ----------------
  async reload() {
    const all = await db.allProjects();
    this.projects = all.filter(isOurs);
    this.legacy = all.filter((p) => !isOurs(p));
  },
  async init() {
    await this.reload();
    const last = await db.getKV('lastProject');
    const p = this.projects.find((x) => x.id === last) || this.projects[0];
    if (p) this.setProject(migrate(p));
    return !!p;
  },
  setProject(p) {
    this.project = p;
    this.sel = [];
    this.other = null;
    this.undoStack = [];
    this.redoStack = [];
    db.setKV('lastProject', p.id);
    this.emit('project', { reset: true });
    this.emit('selection');
    this.emit('projects');
  },
  // layout: wymiary przeniesione z innego projektu (np. poprawione po pomiarze); bez niego – z projektu dewelopera
  async createProject({ name, preset = null, layout = null } = {}) {
    const L = layout ? clone(layout) : freshLayout();
    const p = {
      id: uid('p'),
      name: name || `Wariant ${this.projects.length + 1}`,
      layoutId: LAYOUT_ID,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      layout: L,
      items: L.fixed.map((f) => ({ elev: 0, mat: 'white', mat2: 'white', params: {}, ...clone(f), fixed: true })),
      extras: [],
      finishes: {},
      settings: defaultSettings(L),
    };
    if (preset) applyPreset(p, preset);
    await db.putProject(p);
    await this.reload();
    this.setProject(p);
    return p;
  },
  async openProject(id) {
    const p = await db.getProject(id);
    if (p) this.setProject(migrate(p));
  },
  async deleteProject(id, opts) {
    await db.deleteProject(id, opts);
    for (const v of await db.versions(id)) await db.deleteVersion(v.id);
    await this.reload();
    if (this.project && this.project.id === id) {
      const next = this.projects[0];
      if (next) this.setProject(migrate(next));
      else this.project = null;
    }
    this.emit('projects');
    return this.project;
  },
  async duplicateProject() {
    const p = clone(this.project);
    p.id = uid('p');
    p.name = this.project.name + ' (kopia)';
    p.createdAt = p.updatedAt = Date.now();
    await db.putProject(p);
    await this.reload();
    this.setProject(p);
  },
  async importProject(obj) {
    if (!isOurs(obj)) throw new Error('other-flat');
    const p = migrate(obj);
    p.id = uid('p');
    p.updatedAt = Date.now();
    p.name = (p.name || 'Import') + ' (import)';
    await db.putProject(p);
    await this.reload();
    this.setProject(p);
  },
  // Nowsza wersja projektu z innego urządzenia. Zwraca true, gdy zmienił się otwarty projekt.
  async receive(p) {
    await db.putProject(p, { quiet: true });
    if (this.project?.id !== p.id) return false;
    const before = this.snapshot();
    Object.assign(this.project, migrate(clone(p)));
    if (this.snapshot() === before) return false;
    this.undoStack.push(before);
    this.redoStack = [];
    this.sel = this.sel.filter((id) => this.project.items.some((i) => i.id === id));
    this.emit('project', {});
    this.emit('selection');
    return true;
  },
  rename(name) {
    this.project.name = name;
    this.saveNow();
    this.emit('projects');
  },

  // ---------------- zmiany i historia ----------------
  snapshot() {
    const p = this.project;
    return JSON.stringify({ layout: p.layout, items: p.items, extras: p.extras || [], finishes: p.finishes, settings: p.settings });
  },
  restore(snap) {
    const o = JSON.parse(snap);
    Object.assign(this.project, o);
    this.sel = this.sel.filter((id) => this.project.items.some((i) => i.id === id));
    this.emit('project', {});
    this.emit('selection');
    this.scheduleSave();
  },
  // zmiana natychmiastowa z wpisem do historii
  change(fn, info = {}) {
    const before = this.pending || this.snapshot();
    this.pending = null;
    fn(this.project);
    const after = this.snapshot();
    if (after !== before) {
      this.undoStack.push(before);
      if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
      this.redoStack = [];
    }
    this.emit('project', info);
    this.scheduleSave();
  },
  // zmiany ciągłe (przeciąganie): begin -> live... -> end
  begin() {
    if (!this.pending) this.pending = this.snapshot();
  },
  live(fn, info = {}) {
    this.begin();
    fn(this.project);
    this.emit('project', { live: true, ...info });
  },
  end(info = {}) {
    if (!this.pending) return;
    const before = this.pending;
    this.pending = null;
    const after = this.snapshot();
    if (after !== before) {
      this.undoStack.push(before);
      if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
      this.redoStack = [];
      this.scheduleSave();
    }
    this.emit('project', info);
  },
  undo() {
    if (!this.undoStack.length) return;
    this.redoStack.push(this.snapshot());
    this.restore(this.undoStack.pop());
  },
  redo() {
    if (!this.redoStack.length) return;
    this.undoStack.push(this.snapshot());
    this.restore(this.redoStack.pop());
  },

  scheduleSave: null,
  async saveNow() {
    if (!this.project) return;
    this.unsaved = false;
    this.project.updatedAt = Date.now();
    this.saveState = 'saving';
    this.emit('save');
    try {
      await db.putProject(this.project);
      this.saveState = 'saved';
    } catch (e) {
      console.error(e);
      this.saveState = 'error';
    }
    const meta = this.projects.find((x) => x.id === this.project.id);
    if (meta) {
      meta.name = this.project.name;
      meta.updatedAt = this.project.updatedAt;
    }
    this.emit('save');
  },

  // ---------------- wersje (IndexedDB) ----------------
  async saveVersion(name) {
    const v = { id: uid('v'), projectId: this.project.id, name: name || new Date().toLocaleString('pl-PL'), createdAt: Date.now(), data: this.snapshot() };
    await db.putVersion(v);
    return v;
  },
  versions() {
    return db.versions(this.project.id);
  },
  restoreVersion(v) {
    this.undoStack.push(this.snapshot());
    this.redoStack = [];
    this.restore(v.data);
  },

  // ---------------- zaznaczenie ----------------
  select(ids, additive = false) {
    ids = Array.isArray(ids) ? ids : ids ? [ids] : [];
    if (additive) {
      const set = new Set(this.sel);
      for (const id of ids) set.has(id) ? set.delete(id) : set.add(id);
      this.sel = [...set];
    } else this.sel = ids;
    if (ids.length) this.other = null;
    this.emit('selection');
  },
  selectOther(kind, id) {
    this.other = kind ? { kind, id } : null;
    if (kind) this.sel = [];
    this.emit('selection');
  },
  selectedItems() {
    const s = new Set(this.sel);
    return this.project ? this.project.items.filter((i) => s.has(i.id)) : [];
  },
  item(id) {
    return this.project.items.find((i) => i.id === id);
  },
  setMode(m) {
    this.mode = m;
    if (m !== 'layout' && this.other && ['wall', 'opening'].includes(this.other.kind)) this.other = null;
    if (m !== 'finish' && this.other && this.other.kind === 'face') this.other = null;
    if (m !== 'install' && this.other && this.other.kind === 'elec') this.other = null;
    this.emit('mode');
    this.emit('selection');
  },

  // ---------------- operacje na elementach ----------------
  addItems(items, select = true) {
    const added = items.map((it) => ({ ...clone(it), id: uid('i') }));
    this.change((p) => p.items.push(...added));
    if (select) this.select(added.map((a) => a.id));
    return added;
  },
  deleteSelected() {
    const ids = new Set(this.sel.filter((id) => !this.item(id)?.fixed));
    if (!ids.size) return false;
    this.change((p) => (p.items = p.items.filter((i) => !ids.has(i.id))));
    this.select([]);
    return true;
  },
  duplicateSelected() {
    const its = this.selectedItems().filter((i) => !i.fixed);
    if (!its.length) return;
    this.addItems(its.map((i) => ({ ...i, x: i.x + 20, y: i.y + 20, fixed: false })));
  },
  copy() {
    this.clipboard = clone(this.selectedItems().filter((i) => !i.fixed));
  },
  paste() {
    if (!this.clipboard || !this.clipboard.length) return;
    this.addItems(this.clipboard.map((i) => ({ ...i, x: i.x + 30, y: i.y + 30 })));
  },
  canMove(it) {
    return !it.locked && (!it.fixed || this.project.settings.unlockFixed);
  },
  setBath(kind) {
    const alt = this.project.layout.bathAlt && this.project.layout.bathAlt[kind];
    if (!alt) return;
    this.change((p) => {
      p.settings.bath = kind;
      const it = p.items.find((i) => i.id === 'fx-bath');
      if (it) Object.assign(it, clone(alt), { params: {}, mat: kind === 'shower' ? 'metal_black' : 'white' });
    });
  },
  // ---------------- instalacje i zakupy ----------------
  elec(id) {
    return (this.project.layout.elec || []).find((e) => e.id === id);
  },
  addExtra(x) {
    const e = { qty: 1, price: 0, link: '', ...clone(x), id: uid('x') };
    this.change((p) => (p.extras = [...(p.extras || []), e]));
    return e;
  },
  resetLayout() {
    this.change((p) => {
      const fresh = freshLayout();
      // własne punkty instalacji zostają
      fresh.elec.push(...(p.layout.elec || []).filter((e) => e.custom));
      const floors = Object.fromEntries(p.layout.rooms.map((r) => [r.id, r.floor]));
      p.items = moveItems(p.layout, fresh, p.items);
      p.layout = fresh;
      for (const r of p.layout.rooms) if (floors[r.id]) r.floor = floors[r.id];
      for (const f of fresh.fixed) {
        const it = p.items.find((i) => i.id === f.id);
        if (it) Object.assign(it, clone(f));
      }
      if (p.settings.bath === 'shower' || p.settings.bath === 'tub') {
        const it = p.items.find((i) => i.id === 'fx-bath');
        const alt = fresh.bathAlt[p.settings.bath];
        if (it && alt) Object.assign(it, clone(alt));
      }
    });
  },
};

const saveSoon = debounce(() => store.saveNow(), 450);
store.scheduleSave = () => {
  store.unsaved = true;
  saveSoon();
};

function defaultSettings(L) {
  const bathIt = L.fixed.find((f) => f.id === 'fx-bath');
  return {
    bath: bathIt && bathIt.type === 'shower' ? 'shower' : 'tub',
    doorColor: 'white',
    frameColor: 'graphite',
    skirting: 'white',
    ceilingColor: '#f4f4f2',
    unlockFixed: false,
  };
}

// Gotowy układ: meble, dodatki do kupienia, wykończenia ścian i podłóg, stolarka, kolory elementów stałych
export function applyPreset(p, preset) {
  const L = p.layout;
  p.items.push(...preset.items.map((it) => ({ ...clone(it), id: uid('i') })));
  p.extras = [...(p.extras || []), ...(preset.extras || []).map((x) => ({ ...clone(x), id: uid('x') }))];
  Object.assign(p.finishes, preset.finishes || {});
  for (const [rid, fl] of Object.entries(preset.floors || {})) {
    const r = L.rooms.find((x) => x.id === rid);
    if (r) r.floor = fl;
  }
  Object.assign(p.settings, preset.settings || {});
  // układ może zamienić wannę na prysznic (lub odwrotnie)
  const alt = preset.settings && preset.settings.bath && L.bathAlt && L.bathAlt[preset.settings.bath];
  const bathIt = p.items.find((i) => i.id === 'fx-bath');
  if (alt && bathIt && bathIt.type !== alt.type) Object.assign(bathIt, clone(alt), { params: {}, mat: preset.settings.bath === 'shower' ? 'metal_black' : 'white' });
  for (const it of p.items) {
    const fm = it.fixed && preset.fixedMats && preset.fixedMats[it.type];
    if (fm) [it.mat, it.mat2] = fm;
  }
  if (preset.id) p.arrangement = preset.id;
  return p;
}

export const isOurs = (p) => (p.layoutId || (p.layout && p.layout.id)) === LAYOUT_ID;

// Uzupełnienie brakujących pól (projekty z wcześniejszych wersji / import)
// Każdy projekt przechodzi tędy: także z pliku, z linku i ze wspólnej bazy, więc adresy w nim mogą być cudze
export function migrate(p) {
  p.layoutId = LAYOUT_ID;
  if (!p.layout) p.layout = freshLayout();
  if (!p.layout.elec) p.layout.elec = freshLayout().elec;
  if (!p.layout.height) p.layout.height = 256;
  const { underlay } = freshLayout();
  p.layout.underlay = { ...underlay, ...p.layout.underlay, src: underlay.src };
  p.items = (p.items || []).map((i) => ({ elev: 0, rot: 0, params: {}, mat: 'grey', mat2: 'grey', ...i, id: i.id || uid('i'), ...(i.link && { link: safeUrl(i.link) }) }));
  p.extras = (p.extras || []).map((x) => ({ qty: 1, price: 0, ...x, id: x.id || uid('x'), link: safeUrl(x.link) }));
  p.finishes = p.finishes || {};
  p.settings = { ...defaultSettings(p.layout), ...(p.settings || {}) };
  return p;
}
