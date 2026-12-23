// To, co zależy od miejsca, w którym działa aplikacja: okna z pytaniami, zapisywanie plików, wspólna baza.
// Osadzona jako strona w Claude nie może używać confirm/prompt/alert ani sama pobierać plików. Ma za to bazę
// widoczną na wszystkich urządzeniach (sync.js). Wszędzie indziej działa jak zwykła strona.

import { h } from './util.js';

const host = typeof window !== 'undefined' && typeof window.claude?.use === 'function' ? window.claude : null;
export const embedded = !!host;
// null = tej funkcji tu nie ma
export const capability = (name) => (host ? host.use(name).catch(() => null) : Promise.resolve(null));

// ---- okna: <dialog> leży nad wszystkimi oknami aplikacji i sam pilnuje fokusu
function dialog(text, { ok, cancel = null, danger = false, value = null }) {
  return new Promise((resolve) => {
    const no = value === null ? false : null;
    const done = (v) => {
      d.close();
      d.remove();
      resolve(v);
    };
    const inp = value === null ? null : h('input', { type: 'text', value, 'aria-label': text, onkeydown: (e) => e.key === 'Enter' && yes() });
    const yes = () => done(inp ? inp.value.trim() || null : true);
    const okBtn = h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: yes }, ok);
    const cancelBtn = cancel ? h('button', { class: 'btn', onclick: () => done(no) }, cancel) : null;
    const d = h('dialog', { class: 'ask', 'aria-label': text, oncancel: (e) => {
      e.preventDefault();
      done(no);
    } }, h('p', {}, text), inp, h('div', { class: 'btn-row end' }, cancelBtn, okBtn));
    document.body.append(d);
    d.showModal();
    // przy usuwaniu Enter nie może potwierdzać przypadkiem
    (inp || (danger && cancelBtn) || okBtn).focus();
    if (inp) inp.select();
  });
}
export const ask = (text, { ok = 'Tak', danger = false } = {}) => dialog(text, { ok, cancel: 'Anuluj', danger });
export const askText = (text, value = '') => dialog(text, { ok: 'Zapisz', cancel: 'Anuluj', value });
export const tell = (text) => dialog(text, { ok: 'OK' });

// ---- zapis pliku
const files = capability('downloads');
export async function download(filename, blobOrText, type = 'application/json') {
  const blob = blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type });
  // cudzysłowy (77"), pauzy i znaki zakazane w nazwach plików psują pobieranie
  const name = filename.replace(/[–—]/g, '-').replace(/["\\/:*?<>|]+/g, '').replace(/\s+/g, ' ').trim();
  if (host) {
    const api = await Promise.race([files, new Promise((r) => setTimeout(r, 8000, null))]);
    const err = api ? await api.save({ filename: name, data: blob }).then(() => null, (e) => e?.code || 'unavailable') : 'unavailable';
    if (err === 'rate_limited') await tell('Poprzednie pobieranie jeszcze czeka na potwierdzenie. Spróbuj za chwilę.');
    else if (err && err !== 'declined') await tell('W tym widoku nie da się zapisać pliku. Otwórz stronę w przeglądarce na komputerze.');
    return;
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
}
