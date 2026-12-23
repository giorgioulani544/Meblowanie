// Te same projekty na wszystkich urządzeniach. Działa tylko tam, gdzie strona ma wspólną bazę (host.js).
// Każdy projekt to jeden dokument: { updatedAt, project } albo { updatedAt, deleted: true }. Wygrywa późniejsza zmiana.
// Kopia w przeglądarce zostaje, więc bez połączenia wszystko działa dalej, a różnice wyrównują się później.

import { store, isOurs } from './store.js';
import { db } from './db.js';
import { capability } from './host.js';
import { clone } from './util.js';

const DELAY = 1000; // przerwa w zmianach, po której projekt idzie do bazy
const RETRY = 6000;
const MAX = 250000; // dokument w bazie może mieć 256 kB

export const sync = { state: 'off' }; // off | on | readonly (cudza strona, bez prawa zapisu) | lost

let col = null, ui = null, chain = Promise.resolve(), waiting = null, lastKey = -1e9, noticed = -1e9;
const cloud = new Map(); // id → updatedAt ostatniej wersji, o której wiadomo, że jest w bazie
const removed = new Map(); // id → kiedy usunięto tutaj (dopóki baza tego nie potwierdzi)
const jobs = new Map(); // id → { timer, busy, again }

function setState(s) {
  sync.state = s;
  store.emit('save');
}
function forget(id) {
  if (removed.delete(id)) db.setKV('removed', [...removed]);
}
// w trakcie przeciągania, zapisu albo pisania w polu nie podmieniaj projektu pod ręką
const busy = () => store.pending || store.unsaved || (performance.now() - lastKey < 3000 && document.activeElement?.matches('input, textarea'));

// ---- wysyłanie
function queue(id, delay = DELAY) {
  const j = jobs.get(id) || {};
  jobs.set(id, j);
  clearTimeout(j.timer);
  j.timer = setTimeout(() => send(id), delay);
}
async function send(id) {
  const j = jobs.get(id);
  j.timer = 0;
  if (sync.state !== 'on') return;
  if (j.busy) {
    j.again = true;
    return;
  }
  j.busy = true;
  let wait = 0;
  try {
    const p = await db.getProject(id);
    const at = p ? p.updatedAt : removed.get(id);
    // brak zmian albo w bazie jest już nowsza wersja, którą za chwilę przyniesie merge()
    if (at && !(cloud.get(id) >= at)) {
      const body = p ? { updatedAt: at, project: clone(p) } : { updatedAt: at, deleted: true };
      if (new Blob([JSON.stringify(body)]).size > MAX) ui.toast(`Projekt „${p.name}” jest za duży na konto. Zapisuje się tylko na tym urządzeniu.`);
      else {
        await col.doc(id).set(body);
        cloud.set(id, at);
      }
    }
  } catch (e) {
    if (e?.code === 'invalid_argument') setState('readonly');
    else if (e?.code === 'quota_exceeded') ui.toast('Na koncie brakuje miejsca na projekty. Ten zapisuje się tylko na tym urządzeniu.');
    else if (['unavailable', 'resource_exhausted'].includes(e?.code)) wait = RETRY;
    else setState('lost');
  }
  j.busy = false;
  if (j.again || wait) {
    j.again = false;
    if (!j.timer) queue(id, wait || DELAY);
  }
}

// ---- odbieranie: snap to wszystkie dokumenty w bazie
async function merge(snap) {
  if (busy()) {
    waiting = snap;
    setTimeout(() => {
      if (waiting !== snap) return;
      waiting = null;
      chain = chain.then(() => merge(snap));
    }, 1000);
    return;
  }
  const mine = new Map((await db.allProjects()).filter(isOurs).map((p) => [p.id, p]));
  let changed = false, seen = false;
  for (const d of snap.docs) {
    const { updatedAt = 0, deleted, project } = d.data() || {};
    const local = mine.get(d.id);
    mine.delete(d.id);
    if (!(cloud.get(d.id) > updatedAt)) cloud.set(d.id, updatedAt);
    if (deleted) {
      forget(d.id);
      if (local && local.updatedAt > updatedAt) queue(d.id);
      else if (local) {
        if (store.project?.id === d.id) ui.toast(`Projekt „${local.name}” usunięto na innym urządzeniu.`);
        await store.deleteProject(d.id, { quiet: true });
        changed = true;
      }
    } else if (local ? local.updatedAt > updatedAt : removed.get(d.id) >= updatedAt) queue(d.id);
    else if ((!local || local.updatedAt < updatedAt) && project?.layout && isOurs(project)) {
      forget(d.id);
      if (await store.receive({ ...clone(project), id: d.id, updatedAt })) seen = true;
      changed = true;
    }
  }
  for (const id of mine.keys()) queue(id); // tych jeszcze nie ma w bazie
  if (!changed) return;
  await store.reload();
  if (!store.project && store.projects.length) {
    document.querySelectorAll('.modal-bg').forEach((e) => e.remove());
    await store.openProject(store.projects[0].id);
  } else store.emit('projects');
  if (!store.project) ui.showWelcome();
  if (seen && performance.now() - noticed > 60000) {
    noticed = performance.now();
    ui.toast('Wczytano zmiany z innego urządzenia.');
  }
}

// Obietnica spełnia się, gdy projekty z bazy są już na miejscu albo wiadomo, że bazy nie ma.
export async function startSync(theUi) {
  ui = theUi;
  const base = await capability('db');
  if (!base) return;
  col = base.collection('projects');
  db.onChange = (id, gone) => {
    if (gone) {
      removed.set(id, Date.now());
      db.setKV('removed', [...removed]);
    }
    queue(id);
  };
  for (const [id, at] of await db.getKV('removed', [])) removed.set(id, at);
  window.addEventListener('keydown', () => (lastKey = performance.now()), true);
  // przed zamknięciem wyślij od razu to, co czeka
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) for (const [id, j] of jobs) if (j.timer) {
      clearTimeout(j.timer);
      send(id);
    }
  });
  await new Promise((resolve) => {
    col.onSnapshot((snap) => {
      // kopia z poprzedniej wizyty może być stara, a pusta nie znaczy, że w bazie nic nie ma
      if (snap.metadata.fromCache) return;
      if (sync.state === 'off') setState('on');
      waiting = null;
      chain = chain.then(() => merge(snap)).catch(console.error).then(resolve);
    }, () => {
      setState('lost');
      resolve();
    });
  });
}
