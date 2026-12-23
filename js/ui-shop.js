// Zakupy: zakładka z listą i sumami, karta produktu i zamienniki w panelu mebla, katalog produktów ze sklepów.

import { store } from './store.js';
import { TYPES } from './catalog.js';
import {
  PRODUCTS, PRODUCT_CATS, GROUPS, PRICE_DATE, product, productName, familyPrice, productUrl, itemLinks, itemFromProduct, extraFromProduct, tvDims, packInfo, findAlternatives, allegroSearch,
} from './products.js';
import { shoppingRows, shoppingTotals, shoppingCSV, ikeaNo, roomName, ROOM_ORDER } from './shopping.js';
import { itemRoom, measureFirst } from './analysis.js';
import { h, add, clone, uid, fmtMoney, pointInPoly } from './util.js';
import { download } from './host.js';
import { numInput, selectOf, segmented, productPhoto, isPhone } from './ui-kit.js';

export const priceDate = PRICE_DATE.split('-').reverse().join('.');
export const fmtPrice = (v) => (Number.isInteger(Number(v)) ? fmtMoney(v) : (Number(v) || 0).toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł');
const extLink = (label, url, cls = 'lnk') => h('a', { class: cls, href: url, target: '_blank', rel: 'noopener noreferrer' }, label, h('span', { 'aria-hidden': 'true' }, ' ↗'));
const cm = (v) => String(v >= 10 ? Math.round(v) : Math.round(v * 10) / 10).replace('.', ',');
const dimsText = (p) => (p.w ? `${cm(p.w)}×${cm(p.d)}${p.h > 3 ? '×' + cm(p.h) : ''} cm` : '');

// ------------------------------------------------------------------ zakładka „Zakupy”
const FILTERS = [['all', 'Wszystko'], ['now', 'Na start'], ['later', 'Później'], ['todo', 'Do kupienia']];

// podświetla na rzucie meble, których dotyczy pomiar; drugie kliknięcie gasi
function showOnPlan(ui, q) {
  const id = 'pomiar|' + q.title;
  if (ui.hotId === id) return ui.setHot(null);
  if (ui.view === '3d') ui.setView('2d');
  document.body.classList.remove('show-side');
  ui.setHot({ items: new Set(q.items), elec: new Set() }, id);
}

export function renderShopTab(ui, body) {
  const p = store.project;
  const rows = shoppingRows(p);
  const t = shoppingTotals(p, rows);
  const budget = Number(p.settings.budget) || 0;
  const line = (l, v, cls) => h('div', { class: cls }, h('span', {}, l), h('span', {}, fmtMoney(v)));
  const sum = h('div', { class: 'sum' },
    h('div', { class: 'sum-main' }, h('span', {}, 'Razem'), h('b', {}, fmtMoney(t.all))),
    h('div', { class: 'sum-list' },
      t.tv ? line('telewizor', t.tv) : null,
      line('na wprowadzenie (bez TV)', t.start),
      line('do dokupienia później', t.later),
      t.bought ? line('już kupione', t.bought) : null,
      t.bought ? line('zostało do kupienia', t.left, 'strong') : null,
    ),
    t.fam ? h('p', { class: 'fam-note small' }, `Z bezpłatną kartą IKEA Family zapłacisz teraz o ${fmtMoney(t.fam)} mniej. Ceny klubowe i ich terminy są przy produktach.`) : null,
    h('label', { class: 'row' }, h('span', {}, 'Mój budżet [zł]'), numInput(budget || '', (v) => store.change(() => (p.settings.budget = Math.max(0, v))), { step: 500, placeholder: 'wpisz', title: 'Mój budżet [zł]' })),
  );
  if (budget) {
    const over = t.all > budget;
    add(sum,
      h('div', { class: 'meter' + (over ? ' over' : ''), role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': budget, 'aria-valuenow': t.all, 'aria-label': 'Wykorzystanie budżetu' }, h('i', { style: { width: Math.min(100, (t.all / budget) * 100) + '%' } })),
      h('div', { class: 'small ' + (over ? 'bad-txt' : 'muted') }, over ? `✕ Ponad budżet o ${fmtMoney(t.all - budget)}` : `Zostaje ${fmtMoney(budget - t.all)} (${Math.round((t.all / budget) * 100)}% wykorzystane)`),
    );
  }
  add(body, sum);
  const first = measureFirst(p);
  if (first.length) {
    add(body, h('details', { class: 'fold measure-first', open: ui.measureOpen !== false, ontoggle: (e) => (ui.measureOpen = e.target.open) },
      h('summary', {}, `Zmierz przed zamówieniem (${first.length})`),
      h('ul', { class: 'tips' }, ...first.map((q) => h('li', { class: q.bad ? 'bad-txt' : '' },
        h('button', { class: 'linkish', title: 'Pokaż na rzucie', onclick: () => showOnPlan(ui, q) }, q.title), ` ${q.text}`))),
    ));
  }

  const f = ui.shopFilter || 'all';
  add(body, segmented(FILTERS, f, (v) => {
    ui.shopFilter = v;
    ui.renderSidebar();
  }, 'seg sm full'));
  const show = rows.filter((r) => f === 'all' || (f === 'todo' ? !r.bought && (r.price || !r.std) && !r.partOf : r.stage === f));
  if (!show.length) add(body, h('p', { class: 'muted small' }, rows.length ? 'Nic nie pasuje do tego filtra.' : 'Lista jest pusta. Dodaj meble z zakładki „Meble”.'));
  for (const id of ROOM_ORDER) {
    const list = show.filter((r) => r.room === id);
    if (!list.length) continue;
    add(body, h('h3', { class: 'with-sum' }, h('span', {}, roomName(p.layout, id)), h('span', {}, fmtMoney(list.reduce((a, r) => a + r.total, 0)))));
    for (const r of list) add(body, shopRow(ui, r));
  }
  add(body,
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn', onclick: () => addExtraDialog(ui) }, '+ Dodaj pozycję'),
      h('button', { class: 'btn', onclick: () => download(`${p.name} – zakupy.csv`, shoppingCSV(p), 'text/csv;charset=utf-8') }, 'Pobierz CSV (Excel)'),
      h('button', { class: 'btn', title: 'Numery do wpisania na ikea.com lub w sklepie', onclick: () => copyIkea(ui, rows) }, 'Kopiuj numery IKEA'),
    ),
    h('p', { class: 'muted small' }, `Ceny z ${priceDate}. Przed zakupem kliknij link i sprawdź, czy się nie zmieniły. Ceny telewizorów to najniższe oferty z Ceneo, pozostałe pochodzą ze stron sklepów.`),
  );
}

function shopRow(ui, r) {
  const sel = r.kind === 'item' && r.ids.some((id) => store.sel.includes(id));
  const open = ui.shopOpen === r.key;
  const all = (fn) => store.change(() => r.refs.forEach(fn));
  const pick = () => {
    if (r.kind === 'item') {
      if (isPhone()) document.body.classList.remove('show-side');
      store.select(r.ids);
    } else {
      ui.shopOpen = open ? null : r.key;
      ui.renderSidebar();
    }
  };
  const el = h('div', { class: 'shop-row' + (sel ? ' sel' : '') + (r.bought ? ' done' : '') },
    productPhoto(r.prod, r.kind === 'item' ? r.refs[0] : null, 'xxs'),
    h('button', { class: 'shop-name', title: r.kind === 'item' ? 'Pokaż na rzucie' : 'Edytuj pozycję', onclick: pick },
      h('span', {}, r.name),
      r.sub ? h('small', {}, r.sub) : null,
      r.size || r.no ? h('small', { title: r.no ? 'Wymiary i numer artykułu IKEA' : 'Wymiary' }, [r.size, r.no].filter(Boolean).join(' · ')) : null,
      r.std ? h('small', { class: 'tag' }, 'zwykle w standardzie – sprawdź umowę') : null,
      r.partOf ? h('small', { class: 'tag' }, 'w komplecie') : null,
      r.inStore ? h('small', { class: 'tag' }, 'tylko w sklepie stacjonarnym') : null,
      r.fam ? h('small', { class: 'tag fam' }, `z kartą IKEA Family ${fmtPrice(r.fam.price)} do ${r.fam.till}`) : null,
      r.note ? h('small', { class: 'tag' }, r.note) : null,
    ),
    h('div', { class: 'shop-price' }, h('b', {}, r.total ? fmtMoney(r.total) : r.std || r.partOf ? '0 zł' : 'brak ceny'), r.qty > 1 && r.price ? h('small', {}, `${r.qty} × ${fmtPrice(r.price)}`) : r.qty > 1 ? h('small', {}, `${r.qty} szt.`) : null),
    h('div', { class: 'shop-act' },
      h('label', {}, h('input', { type: 'checkbox', checked: r.bought, onchange: (e) => all((x) => (x.bought = e.target.checked)) }), ' kupione'),
      h('button', { class: 'pill' + (r.stage === 'later' ? '' : ' on'), title: 'Kliknij, aby zmienić termin zakupu', onclick: () => all((x) => (x.stage = r.stage === 'later' ? 'now' : 'later')) }, r.stage === 'later' ? 'później' : 'na start'),
      r.link ? extLink(r.shop, r.link) : null,
    ),
  );
  if (open && r.kind === 'extra') add(el, extraEditor(ui, r));
  return el;
}

function extraEditor(ui, r) {
  const x = r.refs[0];
  const set = (fn) => store.change(() => fn(x));
  const L = store.project.layout;
  return h('div', { class: 'shop-edit' },
    h('div', { class: 'grid2' },
      h('label', { class: 'fld' }, h('span', {}, 'Ilość'), numInput(x.qty || 1, (v) => set((e) => (e.qty = Math.max(1, Math.round(v)))), { min: 1 })),
      h('label', { class: 'fld' }, h('span', {}, 'Cena za sztukę [zł]'), numInput(x.price || 0, (v) => set((e) => (e.price = Math.max(0, v))), { step: 1 })),
    ),
    h('label', { class: 'fld' }, h('span', {}, 'Link'), h('input', { type: 'url', value: x.link || '', placeholder: 'https://…', onchange: (e) => set((q) => (q.link = safeUrl(e.target.value))) })),
    h('label', { class: 'fld' }, h('span', {}, 'Pomieszczenie'), selectOf(ROOM_ORDER.map((id) => [id, roomName(L, id)]), x.room || 'other', (v) => set((q) => (q.room = v)))),
    h('div', { class: 'btn-row' }, h('button', { class: 'btn sm danger', onclick: () => {
      const ids = new Set(r.ids);
      store.change((p) => (p.extras = p.extras.filter((e) => !ids.has(e.id))));
    } }, 'Usuń z listy')),
  );
}
export const safeUrl = (s) => {
  const v = String(s || '').trim();
  if (!v) return '';
  return /^https?:\/\//i.test(v) ? v : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(v) ? 'https://' + v : '';
};

async function copyIkea(ui, rows) {
  const L = rows.filter((r) => r.no && !r.bought);
  const m = new Map();
  for (const r of L) {
    const q = m.get(r.no) || { n: 0, name: r.name };
    q.n += r.qty;
    m.set(r.no, q);
  }
  const txt = [...m].map(([no, q]) => `${no} × ${q.n}  ${q.name}`).join('\n');
  if (!txt) return ui.toast('Na liście nie ma produktów IKEA do kupienia.');
  try {
    await navigator.clipboard.writeText(txt);
    ui.toast(`Skopiowano ${m.size} numerów artykułów IKEA.`);
  } catch (e) {
    const ta = h('textarea', { rows: 14, readonly: true }, txt);
    ui.modal('Numery artykułów IKEA', h('div', {}, h('p', { class: 'small muted' }, 'Zaznacz i skopiuj:'), ta));
    ta.select();
  }
}

export function addExtraDialog(ui, room = 'living') {
  const L = store.project.layout;
  let q = '';
  let r = room;
  const list = h('div', { class: 'pick-list' });
  const fill = () => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const found = PRODUCTS.filter((p) => (words.length ? words.every((w) => (productName(p).join(' ') + ' ' + (GROUPS[p.g]?.n || '')).toLowerCase().includes(w)) : p.g === 'dodatek')).slice(0, 40);
    list.replaceChildren(...found.map((p) => {
      const [n, d] = productName(p);
      return h('div', { class: 'pick' }, productPhoto(p, null, 'xxs'), h('div', {}, h('b', {}, n), h('small', { class: 'muted' }, [d, dimsText(p)].filter(Boolean).join(' · '))), h('span', {}, fmtPrice(p.pr)),
        h('button', { class: 'btn sm', onclick: () => {
          store.addExtra(extraFromProduct(p.k, { room: r, stage: GROUPS[p.g]?.later ? 'later' : 'now', own: true }));
          ui.toast(`Dodano do listy: ${n}`);
        } }, 'Dodaj'));
    }));
    if (!found.length) add(list, h('p', { class: 'muted small' }, 'Nie ma takiego produktu w katalogu. Wpisz własną pozycję poniżej.'));
  };
  fill();
  const name = h('input', { type: 'text', placeholder: 'np. mikrofalówka, suszarka, garnki' });
  const price = h('input', { type: 'number', min: 0, placeholder: '0' });
  const qty = h('input', { type: 'number', min: 1, value: 1 });
  const link = h('input', { type: 'url', placeholder: 'https://…' });
  const content = h('div', { class: 'extra-dlg' },
    h('label', { class: 'row' }, h('span', {}, 'Pomieszczenie'), selectOf(ROOM_ORDER.map((id) => [id, roomName(L, id)]), r, (v) => (r = v))),
    h('input', { type: 'search', class: 'search', placeholder: 'Szukaj w katalogu: materac, karnisz, listwa…', oninput: (e) => {
      q = e.target.value;
      fill();
    } }),
    list,
    h('h3', {}, 'Własna pozycja'),
    h('div', { class: 'own-form' },
      h('label', { class: 'fld wide' }, h('span', {}, 'Nazwa'), name),
      h('label', { class: 'fld' }, h('span', {}, 'Cena [zł]'), price),
      h('label', { class: 'fld' }, h('span', {}, 'Ilość'), qty),
      h('label', { class: 'fld wide' }, h('span', {}, 'Link do sklepu'), link),
    ),
    h('div', { class: 'btn-row end' }, h('button', { class: 'btn primary', onclick: () => {
      const n = name.value.trim();
      if (!n) return name.focus();
      store.addExtra({ name: n, price: Math.max(0, parseFloat(price.value) || 0), qty: Math.max(1, parseInt(qty.value, 10) || 1), link: safeUrl(link.value), room: r, stage: 'now', own: true });
      ui.toast(`Dodano do listy: ${n}`);
      name.value = price.value = link.value = '';
      qty.value = 1;
    } }, 'Dodaj własną pozycję')),
  );
  ui.modal('Dodaj do listy zakupów', content, { wide: true });
}

// ------------------------------------------------------------------ karta produktu w panelu mebla
export function productSection(ui, panel, it) {
  const prod = product(it.prod);
  const links = itemLinks(it);
  const card = h('div', { class: 'prod-card' });
  if (prod) {
    const pk = packInfo(prod);
    const fam = Number(it.price) === prod.pr ? familyPrice(prod) : null;
    const [, sub] = productName(prod);
    add(card,
      productPhoto(prod, it, 's', 'pphoto big'),
      sub ? h('div', { class: 'small in2' }, sub) : null,
      h('div', { class: 'prod-price in2' }, h('b', {}, it.std ? '0 zł' : fmtPrice(it.price)), prod.was && Number(it.price) === prod.pr ? h('s', { class: 'muted' }, fmtPrice(prod.was)) : null, prod.r ? h('span', { class: 'muted small' }, `★ ${String(prod.r[0]).replace('.', ',')} (${prod.r[1]})`) : null),
      fam ? h('div', { class: 'small fam-txt in2' }, `Z bezpłatną kartą IKEA Family: ${fmtPrice(fam.price)} (do ${fam.till})`) : null,
      it.partOf ? h('div', { class: 'small muted in2' }, 'Cena wliczona w komplet.') : null,
      h('div', { class: 'prod-links in2' }, ...links.map(([l, u]) => extLink(l, u, 'btn sm'))),
      ikeaNo(prod) ? h('div', { class: 'small muted' }, `Nr artykułu ${ikeaNo(prod)}`) : null,
      prod.av === 'InStoreOnly' ? h('div', { class: 'small' }, 'Do kupienia tylko w sklepie stacjonarnym, bez wysyłki.') : null,
      pk ? h('div', { class: 'small muted' }, `Największa paczka: ${pk.l}×${pk.w}×${pk.h} cm, ${String(pk.kg).replace('.', ',')} kg${pk.n > 1 ? ` (paczek: ${pk.n})` : ''} – ${pk.ok ? 'przejdzie przez drzwi, zmierz jeszcze windę i schody' : 'może nie przejść przez drzwi 80 cm'}.`) : null,
    );
  } else {
    if (it.std) add(card, h('p', { class: 'small' }, 'Zwykle jest w standardzie wykończenia mieszkań SIM, dlatego w sumie jest 0 zł. Sprawdź to w umowie. Gdyby standard jej nie obejmował, niżej są zamienniki z cenami.'));
    else if (it.type === 'kbase' || it.partOf) add(card, h('p', { class: 'small muted' }, it.partOf === 'panel' ? 'Docina się to z panelu maskującego i blatu, które są na liście zakupów. Osobno nic nie kosztuje.' : it.partOf ? 'Element w komplecie z innym meblem.' : 'Element bez przypisanego produktu.'));
    if (links.length) add(card, h('div', { class: 'prod-links' }, ...links.map(([l, u]) => extLink(l, u, 'btn sm'))));
  }
  if (it.partOf === 'panel') return void add(panel, card);
  const alt = h('details', { class: 'alts' }, h('summary', {}, prod ? 'Zamienniki' : 'Dobierz produkt ze sklepu'));
  alt.addEventListener('toggle', () => {
    if (!alt.open || alt._done) return;
    alt._done = true;
    add(alt, altList(ui, it));
  });
  add(card, alt);
  if (card.childNodes.length) add(panel, card);
}
function altList(ui, it) {
  const list = findAlternatives(store.project, it);
  if (!list.length) return h('p', { class: 'small muted' }, 'W katalogu nie ma zamienników dla tego elementu.');
  const fit = list.filter((a) => a.fits).length;
  return h('div', { class: 'pick-list' },
    h('p', { class: 'small muted' }, fit === list.length ? `Wszystkie (${fit}) zmieszczą się w tym miejscu.` : `W tym miejscu zmieści się ${fit} z ${list.length}. Resztę możesz wstawić, ale trzeba będzie przestawić inne meble.`),
    ...list.map((a) => {
      const [n, d] = productName(a.p);
      const diff = Math.round(a.diff);
      return h('div', { class: 'pick' + (a.fits ? '' : ' nofit') },
        productPhoto(a.p, a.item, 'xxs'),
        h('div', {}, h('b', {}, n), h('small', { class: 'muted' }, [d, `${Math.round(a.item.w)}×${Math.round(a.item.d)}×${Math.round(a.item.h)} cm`, a.fits ? '' : 'nie zmieści się'].filter(Boolean).join(' · '))),
        h('span', {}, fmtMoney(a.p.pr), it.price ? h('small', { class: 'muted' }, diff ? `${diff > 0 ? '+' : '−'}${fmtMoney(Math.abs(diff))}` : 'tyle samo') : null),
        h('button', { class: 'btn sm', onclick: () => replaceItem(ui, it, a) }, 'Zamień'));
    }),
  );
}
function replaceItem(ui, it, a) {
  if (a.p.t === 'tv') {
    setTv(ui, it, a.p.k, !!it.params?.stand);
    return;
  }
  const msg = [];
  store.change((p) => {
    const keep = { id: it.id, stage: it.stage, note: it.note, locked: it.locked };
    const mw = it.params?.mw;
    for (const k of Object.keys(it)) delete it[k];
    Object.assign(it, clone(a.item), JSON.parse(JSON.stringify(keep)));
    if (it.type === 'bed' && mw && it.params?.mw !== mw) msg.push(swapMattress(p, it));
  });
  ui.renderProps(true);
  ui.toast([`Zamieniono na ${productName(a.p)[0]}.`, ...msg.filter(Boolean)].join(' '));
}
// po zmianie szerokości łóżka materac na liście też musi mieć inny rozmiar
function swapMattress(p, bed) {
  const mw = bed.params.mw;
  const x = (p.extras || []).find((e) => /^mat\d+/.test(e.prod || '') || /^Materac \d+/.test(e.name || ''));
  if (!x) return '';
  const letter = /([a-c])$/.exec(x.prod || '')?.[1] || 'a';
  const np = product(`mat${mw}${letter}`) || product(`mat${mw}a`);
  if (np) Object.assign(x, extraFromProduct(np.k), { qty: x.qty });
  else Object.assign(x, { prod: undefined, name: `Materac ${mw}×200`, price: 0, link: allegroSearch(`materac ${mw}x200`) });
  return np ? `Materac na liście ma teraz rozmiar ${mw}×200.` : `Materac ${mw}×200 dobierz osobno (cena na liście: 0 zł).`;
}

// cena, link, termin i notatka – dla każdego mebla
export function purchaseSection(ui, panel, it) {
  const set = (fn) => store.change(() => fn(it));
  const stage = it.stage || (GROUPS[product(it.prod)?.g]?.later ? 'later' : 'now');
  add(panel,
    h('h4', {}, 'Zakup'),
    h('div', { class: 'row' }, h('span', {}, 'Kiedy'), segmented([['now', 'Na start'], ['later', 'Później']], stage, (v) => set((i) => (i.stage = v)), 'seg sm')),
    h('label', { class: 'row chk' }, h('span', {}, 'Już kupione'), h('input', { type: 'checkbox', checked: !!it.bought, onchange: (e) => set((i) => (i.bought = e.target.checked)) })),
    h('label', { class: 'row' }, h('span', {}, 'Cena [zł]'), numInput(it.price || 0, (v) => set((i) => (i.price = Math.max(0, v))), { step: 10, title: 'Cena [zł]' })),
    h('label', { class: 'row' }, h('span', {}, 'Link'), h('input', { type: 'url', value: it.link || '', placeholder: 'https://…', onchange: (e) => set((i) => (i.link = safeUrl(e.target.value))) })),
    h('label', { class: 'col' }, h('span', {}, 'Notatka'), h('textarea', { rows: 2, onchange: (e) => set((i) => (i.note = e.target.value)) }, it.note || '')),
  );
}

// ------------------------------------------------------------------ telewizor: model i montaż
const cabinetFor = (p, tv) => p.items.filter((i) => i.type === 'tvstand' && !i.hidden).map((i) => ({ i, d: Math.hypot(i.x - tv.x, i.y - tv.y) })).filter((q) => q.d < 130).sort((a, b) => a.d - b.d)[0]?.i || null;

// Ustawia telewizor na szafce albo na ścianie za nią; zwraca uwagę do pokazania
export function placeTv(ui, p, tv, stand) {
  const prod = product(tv.prod);
  const inch = tv.params?.inch || 65;
  const cab = cabinetFor(p, tv);
  let msg = '';
  if (stand && cab && prod && prod.stand.legs + 4 > cab.w) {
    stand = false;
    msg = `Nogi tego telewizora (${Math.round(prod.stand.legs)} cm) są szersze niż szafka, więc wisi teraz na ścianie.`;
  }
  tv.params = { ...(tv.params || {}), stand };
  if (prod) {
    Object.assign(tv.params, prod.p, { stand, on: tv.params.on ?? true });
    Object.assign(tv, tvDims(prod, stand));
  } else {
    tv.w = Math.round(inch * 2.54 * 0.8716 + 1.5);
    const sh = Math.round(inch * 2.54 * 0.4903 + 2.5);
    tv.h = stand ? sh + 7 : sh;
    tv.d = stand ? Math.round(22 + inch * 0.15) : 4;
    tv.name = `TV ${inch}"${stand ? ' na nóżkach' : ' na ścianie'}`;
  }
  const top = cab ? (cab.elev || 0) + cab.h : 50;
  if (stand) {
    tv.elev = Math.round(top * 10) / 10;
    if (cab) {
      const horiz = Math.abs(Math.sin(((cab.rot || 0) * Math.PI) / 180)) < 0.5;
      if (horiz) tv.y = cab.y;
      else tv.x = cab.x;
      tv.rot = cab.rot || 0;
    }
  } else {
    tv.elev = Math.max(cab ? top + 6 : 60, Math.round(104 - tv.h / 2));
    const pl = ui.wallPlacement(tv, tv.x, tv.y, 160);
    if (pl) Object.assign(tv, pl);
  }
  // uchwyt na liście zakupów
  const has = (p.extras || []).some((x) => x.prod === 'uchwyt_tv');
  if (!stand && !has) p.extras = [...(p.extras || []), { ...extraFromProduct('uchwyt_tv'), id: uid('x'), stage: 'now', room: itemRoom(p.layout, tv) || 'living' }];
  if (stand && has && p.items.filter((i) => i.type === 'tv' && !i.params?.stand).length === 0) p.extras = p.extras.filter((x) => x.prod !== 'uchwyt_tv');
  if (p.settings.mix) p.settings.mix = { ...p.settings.mix, mount: stand ? 'stand' : 'wall' };
  return msg;
}
export function setTv(ui, tv, key, stand) {
  const prod = product(key);
  let msg = '';
  store.change((p) => {
    Object.assign(tv, { prod: key, price: prod.pr, link: productUrl(prod), mat: prod.mat });
    tv.params = { ...prod.p, stand, on: tv.params?.on ?? true };
    msg = placeTv(ui, p, tv, stand);
    if (p.settings.mix) p.settings.mix = { ...p.settings.mix, tv: key };
  });
  ui.renderProps(true);
  ui.toast([`${prod.n}: ${fmtMoney(prod.pr)}.`, msg].filter(Boolean).join(' '));
}
// zmiana przekątnej w opcjach: jeśli ten sam model jest w innym rozmiarze, podstaw jego wymiary i cenę
export function onTvParam(ui, p, tv, key, value) {
  if (key === 'inch') {
    const cur = product(tv.prod);
    if (cur && cur.inch !== value) {
      const next = product(`tv${value}_${tv.prod.split('_')[1]}`);
      if (next) Object.assign(tv, { prod: next.k, price: next.pr, link: productUrl(next) });
      else {
        delete tv.prod;
        Object.assign(tv, { price: 0, link: '' });
      }
    }
  }
  const msg = placeTv(ui, p, tv, !!tv.params.stand);
  if (msg) ui.toast(msg);
}

// ------------------------------------------------------------------ katalog produktów
export function renderProductCatalog(ui, body) {
  const search = h('input', { type: 'search', class: 'search', placeholder: 'Szukaj: sofa, 77", PAX, dąb…', value: ui.search, oninput: (e) => {
    ui.search = e.target.value;
    fill();
  } });
  const chips = h('div', { class: 'chips' });
  for (const [k, l] of PRODUCT_CATS) {
    add(chips, h('button', { class: 'chip' + (ui.prodCat === k ? ' on' : ''), onclick: (e) => {
      ui.prodCat = k;
      ui.search = '';
      search.value = '';
      chips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === e.currentTarget));
      fill();
    } }, l));
  }
  const out = h('div', {});
  const fill = () => {
    const words = ui.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const groups = Object.entries(GROUPS).filter(([, g]) => words.length || g.cat === ui.prodCat);
    out.replaceChildren();
    let n = 0;
    for (const [gk, g] of groups) {
      const list = PRODUCTS.filter((p) => p.g === gk && (!words.length || words.every((w) => `${productName(p).join(' ')} ${g.n} ${TYPES[p.t]?.label || ''}`.toLowerCase().includes(w)))).sort((a, b) => a.pr - b.pr);
      if (!list.length) continue;
      n += list.length;
      add(out, h('h3', {}, g.n), h('div', { class: 'cards' }, ...list.map((p) => productCard(ui, p))));
    }
    if (!n) add(out, h('p', { class: 'muted small' }, 'Brak wyników. Mebel o dowolnych wymiarach dodasz w części „Dowolne”.'));
  };
  fill();
  add(body,
    search, chips, out,
    h('p', { class: 'muted small' }, `Kliknij, aby wstawić, albo przeciągnij na rzut. Ceny z ${priceDate}.`),
  );
}
function productCard(ui, p) {
  const [n, d] = productName(p);
  const el = h('button', { class: 'card prod', draggable: p.t ? 'true' : null, title: `${n}${d ? ' – ' + d : ''}`, onclick: () => addProduct(ui, p.k) },
    productPhoto(p, p.t ? itemFromProduct(p.k) : null, 'xs', 'pphoto card-ph'),
    h('span', { class: 'card-name' }, n),
    h('span', { class: 'card-dims' }, [d, dimsText(p)].filter(Boolean).join(' · ')),
    h('span', { class: 'card-price' }, fmtPrice(p.pr), p.was ? h('s', {}, fmtPrice(p.was)) : null, p.s ? h('small', {}, p.s) : null),
  );
  el.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/plain', 'prod:' + p.k);
    e.dataTransfer.effectAllowed = 'copy';
  });
  return el;
}

// Wstawienie produktu: kliknięciem – w najlepsze miejsce w pobliżu środka widoku, przeciągnięciem – tam, gdzie upuszczono
export function addProduct(ui, k, wx, wy) {
  const p = product(k);
  if (!p) return;
  const dropped = wx !== undefined;
  if (!dropped) [wx, wy] = ui.defaultInsertPoint();
  const L = store.project.layout;
  const room = L.rooms.find((r) => pointInPoly(wx, wy, r.poly))?.id || 'living';
  const stage = GROUPS[p.g]?.later ? 'later' : 'now';
  if (!p.t) {
    store.addExtra(extraFromProduct(k, { room, stage, own: true }));
    ui.toast(`Dodano do listy zakupów: ${productName(p)[0]}`);
    return;
  }
  if (p.t === 'tv' && !dropped) {
    const cur = store.project.items.find((i) => i.type === 'tv' && !i.hidden && !i.locked);
    if (cur) {
      store.select([cur.id]);
      setTv(ui, cur, k, !!cur.params?.stand);
      return;
    }
  }
  const it = { ...itemFromProduct(k, wx, wy, 0), stage };
  if (p.t === 'tv') {
    const cab = store.project.items.filter((i) => i.type === 'tvstand' && !i.hidden).sort((a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy))[0];
    if (cab && (!dropped || Math.hypot(cab.x - wx, cab.y - wy) < 130)) {
      Object.assign(it, { x: cab.x, y: cab.y, rot: cab.rot || 0 });
      let msg = '';
      store.change((pr) => {
        it.id = uid('i');
        pr.items.push(it);
        msg = placeTv(ui, pr, it, true);
      });
      store.select([it.id]);
      if (msg) ui.toast(msg);
      return ui.closeSideOnPhone();
    }
  }
  const pl = ui.snapsToWall(it.type) ? ui.wallPlacement(it, wx, wy, ui.isWallType(it.type) ? 400 : 60) : null;
  if (pl) Object.assign(it, pl);
  store.addItems([it]);
  ui.closeSideOnPhone();
}
