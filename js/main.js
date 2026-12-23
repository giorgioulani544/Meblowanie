// Start aplikacji: połączenie stanu, rzutu 2D, widoku 3D i interfejsu + skróty klawiszowe.

import { store } from './store.js';
import { Plan2D } from './plan2d.js';
import { View3D } from './view3d.js';
import { UI } from './ui.js';
import { db } from './db.js';
import { ask, tell, embedded } from './host.js';
import { startSync } from './sync.js';

async function main() {
  const plan = new Plan2D(document.getElementById('plan'));
  let view3d;
  try {
    view3d = new View3D(document.getElementById('view3d'));
  } catch (e) {
    console.error(e);
    view3d = stub3D();
    document.getElementById('view3d').append(Object.assign(document.createElement('p'), { className: 'no3d', textContent: 'Widok 3D niedostępny – przeglądarka nie obsługuje WebGL.' }));
  }
  const ui = new UI({ plan, view3d });
  window.app = { store, plan, view3d, ui };

  // połączenia
  store.on('project', (info) => {
    if (info.reset) {
      plan.setUnderlay(plan.opts.underlay);
      plan.autoFit = true;
      plan.fit();
      view3d.sync(true);
      return;
    }
    plan.render();
    view3d.sync();
  });
  store.on('selection', () => {
    plan.render();
    view3d.updateSelection();
  });
  store.on('mode', () => plan.render());
  plan.onAfterDraw = () => ui.renderStatus();
  plan.onDropTemplate = (k, wx, wy) => ui.addTemplate(k, Math.round(wx), Math.round(wy));
  plan.onPlaceElec = (type, pt) => ui.placeElec(type, pt);
  view3d.onPick = (hit) => {
    if (!hit) {
      store.select([]);
      store.selectOther(null);
      return;
    }
    if (hit.elecId) {
      if (store.mode !== 'install') ui.setTab('install');
      store.selectOther('elec', hit.elecId);
      return;
    }
    if (store.mode === 'finish') {
      if (hit.faceKey) store.selectOther('face', hit.faceKey);
      else if (hit.roomId) store.selectOther('room', hit.roomId);
      return;
    }
    if (store.mode === 'layout') return;
    if (hit.itemId) store.select([hit.itemId]);
    else {
      store.select([]);
      store.selectOther(null);
    }
  };

  ui.init();
  await store.init();
  document.getElementById('boot').remove();
  const synced = startSync(ui);
  // na nowym urządzeniu projekty mogą dopiero przyjść z bazy
  if (embedded && !store.project) {
    ui.toast('Szukam zapisanych projektów…');
    await Promise.race([synced, new Promise((r) => setTimeout(r, 5000))]);
    document.querySelector('.toast')?.remove();
  }
  // projekt udostępniony linkiem (#p=…)
  let shared = null;
  if (/[#&]p=/.test(location.hash)) {
    try {
      const { projectFromHash } = await import('./gallery.js');
      shared = await projectFromHash(location.hash);
    } catch (e) {
      console.error(e);
      ui.toast('Nie udało się odczytać projektu z linku.');
    }
    history.replaceState(null, '', location.pathname + location.search);
  }
  if (shared && (await ask(`Otworzyć udostępniony projekt „${shared.name}”? Zostanie dodany jako kopia do Twoich projektów.`, { ok: 'Otwórz' }))) {
    try {
      await store.importProject(shared);
      ui.toast('Dodano udostępniony projekt.');
    } catch (e) {
      await tell(e.message === 'other-flat' ? 'Ten link prowadzi do projektu innego mieszkania. Aplikacja obsługuje teraz tylko mieszkanie nr 16.' : 'Nie udało się otworzyć projektu z linku.');
    }
  }
  if (!store.project) ui.showWelcome();
  if (db.isFallback) ui.toast('Uwaga: IndexedDB niedostępne – dane zapisują się w pamięci lokalnej przeglądarki.');

  // skróty klawiszowe
  window.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))) return;
    if (document.querySelector('.modal-bg')) {
      const m = document.querySelector('.modal-bg');
      if (e.key === 'Escape' && m.dataset.closable) m.remove();
      return;
    }
    if (!store.project) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    const walking = view3d.opts.mode === 'walk' && ui.view !== '2d';
    if (ctrl && k === 'z' && !e.shiftKey) {
      e.preventDefault();
      store.undo();
    } else if (ctrl && (k === 'y' || (k === 'z' && e.shiftKey))) {
      e.preventDefault();
      store.redo();
    } else if (ctrl && k === 'd') {
      e.preventDefault();
      store.duplicateSelected();
    } else if (ctrl && k === 'c') {
      store.copy();
    } else if (ctrl && k === 'v') {
      store.paste();
    } else if (ctrl && k === 'a' && store.mode === 'furnish') {
      e.preventDefault();
      store.select(store.project.items.filter((i) => !i.fixed).map((i) => i.id));
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      const el = store.other?.kind === 'elec' && store.elec(store.other.id);
      if (el && el.custom) {
        e.preventDefault();
        store.change((p) => (p.layout.elec = p.layout.elec.filter((x) => x.id !== el.id)));
        store.selectOther(null);
      } else if (store.deleteSelected()) e.preventDefault();
    } else if (e.key === 'Escape') {
      plan.placing = null;
      ui.setHot(null);
      store.select([]);
      store.selectOther(null);
      plan.opts.measure = false;
      plan.measureLine = null;
      ui.syncPlanToggles();
      plan.render();
    } else if (!ctrl && (k === 'r' || k === 'e' || k === 'q')) {
      const its = store.selectedItems().filter((i) => store.canMove(i));
      if (!its.length) return;
      const step = (e.shiftKey ? 15 : 90) * (k === 'q' ? -1 : 1);
      store.change(() => its.forEach((i) => (i.rot = ((((i.rot || 0) + step) % 360) + 360) % 360)));
    } else if (e.key.startsWith('Arrow') && !walking) {
      const its = store.selectedItems().filter((i) => store.canMove(i));
      if (!its.length) return;
      e.preventDefault();
      const s = e.shiftKey ? 10 : 1;
      const dx = e.key === 'ArrowLeft' ? -s : e.key === 'ArrowRight' ? s : 0;
      const dy = e.key === 'ArrowUp' ? -s : e.key === 'ArrowDown' ? s : 0;
      store.change(() => its.forEach((i) => {
        i.x = Math.round((i.x + dx) * 10) / 10;
        i.y = Math.round((i.y + dy) * 10) / 10;
      }));
    } else if (!ctrl && !walking && (k === '1' || k === '2' || k === '3')) {
      ui.setView({ 1: '2d', 2: 'split', 3: '3d' }[k]);
    } else if (!ctrl && k === 'f' && !walking) {
      plan.fit();
    }
  });

  // ostrzeżenie przed zamknięciem, gdy zapis trwa
  window.addEventListener('beforeunload', (e) => {
    if (store.saveState === 'saving') {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && store.project) store.saveNow();
  });
}

function stub3D() {
  const noop = () => {};
  return { opts: { mode: 'orbit', lighting: 'day', hour: 9 }, walk: { keys: {} }, setActive: noop, sync: noop, resize: noop, updateSelection: noop, setMode: noop, topView: noop, goToRoom: noop, applyLighting: noop, resetCamera: noop, screenshot: () => '' };
}

main().catch((e) => {
  console.error(e);
  document.getElementById('boot')?.remove();
  document.body.append(Object.assign(document.createElement('div'), { className: 'fatal', textContent: `Błąd uruchomienia: ${e.message || e}` }));
});
