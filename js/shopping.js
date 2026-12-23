// Lista zakupów: wiersze (meble + dodatki), sumy, numery artykułów IKEA, CSV. Czyste funkcje – bez DOM.

import { product, productName, familyPrice, shopLabel, GROUPS } from './products.js';
import { itemRoom } from './analysis.js';
import { MATS } from './materials.js';
import { TYPES } from './catalog.js';

export const ROOM_ORDER = ['living', 'kitchen', 'bed', 'hall', 'bath', 'balcony', 'other'];
export const roomName = (L, id) => L.rooms.find((r) => r.id === id)?.name || (id === 'balcony' ? 'Balkon' : 'Inne');

// Numer artykułu IKEA z adresu produktu: …-s59270306 → 592.703.06 (tego numeru szuka się w sklepie i na magazynie)
export function ikeaNo(p) {
  const m = p && p.u && /-s?(\d{8})$/.exec(p.u);
  return m ? `${m[1].slice(0, 3)}.${m[1].slice(3, 6)}.${m[1].slice(6)}` : '';
}
const defaultStage = (x) => (x.stage ? x.stage : GROUPS[product(x.prod)?.g]?.later ? 'later' : 'now');

// Wiersze listy; takie same sztuki w jednym pokoju łączą się w jeden wiersz (np. 3 × krzesło).
export function shoppingRows(p) {
  const L = p.layout;
  const rows = new Map();
  const add = (src, kind, room, qty) => {
    const prod = product(src.prod);
    const price = Number(src.price) || 0;
    const stage = defaultStage(src);
    const key = [kind, src.prod || src.name, room, price, stage, src.name, src.partOf || '', src.std ? 1 : 0].join('|');
    let r = rows.get(key);
    if (!r) {
      const size = kind === 'item' ? `${Math.round(src.w)}×${Math.round(src.d)}${src.h > 3 ? '×' + Math.round(src.h) : ''} cm` : prod && prod.w ? `${prod.w}×${prod.d}${prod.h ? '×' + prod.h : ''} cm` : '';
      r = {
        key, kind, room, roomName: roomName(L, room), ids: [], refs: [], qty: 0, price, stage, prod, name: src.name || TYPES[src.type]?.label || 'Bez nazwy',
        sub: prod ? productName(prod)[1] : kind === 'item' ? MATS[src.mat]?.n || '' : '', size, link: src.link || '', shop: src.link ? shopLabel(src.link) : '', no: ikeaNo(prod),
        std: !!src.std, partOf: src.partOf || '', tv: src.type === 'tv' || prod?.t === 'tv', type: src.type || '', note: '', boughtQty: 0, inStore: prod?.av === 'InStoreOnly',
        // cena klubowa ma sens tylko przy cenie ze sklepu, nie przy wpisanej ręcznie
        fam: prod && price === prod.pr ? familyPrice(prod) : null,
      };
      rows.set(key, r);
    }
    r.ids.push(src.id);
    r.refs.push(src);
    r.qty += qty;
    if (src.bought) r.boughtQty += qty;
    if (src.note && !r.note.includes(src.note)) r.note += (r.note ? '; ' : '') + src.note;
  };
  // blendy docina się z panelu, który jest na liście osobno
  for (const it of p.items) if (!it.fixed && it.partOf !== 'panel') add(it, 'item', itemRoom(L, it) || 'other', 1);
  for (const x of p.extras || []) add(x, 'extra', ROOM_ORDER.includes(x.room) ? x.room : 'other', Number(x.qty) || 1);
  const out = [...rows.values()];
  for (const r of out) {
    r.total = r.price * r.qty;
    r.bought = r.boughtQty > 0 && r.boughtQty >= r.qty;
  }
  const rank = (r) => ROOM_ORDER.indexOf(r.room);
  return out.sort((a, b) => rank(a) - rank(b) || (a.kind === b.kind ? 0 : a.kind === 'item' ? -1 : 1) || b.total - a.total);
}

export function shoppingTotals(p, rows = shoppingRows(p)) {
  const sum = (f) => Math.round(rows.filter(f).reduce((a, r) => a + r.total, 0));
  const boughtSum = Math.round(rows.reduce((a, r) => a + r.price * r.boughtQty, 0));
  const all = sum(() => true), tv = sum((r) => r.tv);
  return {
    all, tv, noTv: all - tv,
    start: sum((r) => !r.tv && r.stage !== 'later'),
    later: sum((r) => !r.tv && r.stage === 'later'),
    bought: boughtSum, left: all - boughtSum,
    pcs: rows.reduce((a, r) => a + r.qty, 0),
    fam: Math.round(rows.reduce((a, r) => a + (r.fam ? (r.price - r.fam.price) * (r.qty - r.boughtQty) : 0), 0)),
    noPrice: rows.filter((r) => !r.price && !r.std && !r.partOf).length,
    byRoom: ROOM_ORDER.map((id) => ({ id, name: roomName(p.layout, id), total: sum((r) => r.room === id), n: rows.filter((r) => r.room === id).length })).filter((r) => r.n),
  };
}

export function shoppingCSV(p) {
  const head = ['Pomieszczenie', 'Nazwa', 'Wersja / kolor', 'Wymiary', 'Ilość', 'Cena szt. [zł]', 'Razem [zł]', 'Kiedy', 'Kupione', 'Sklep', 'Nr artykułu IKEA', 'Link', 'Uwagi'];
  const num = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
  const lines = shoppingRows(p).map((r) => [
    r.roomName, r.name, r.sub, r.size, r.qty, num(r.price), num(r.total), r.stage === 'later' ? 'później' : 'na wprowadzenie', r.bought ? 'tak' : '', r.shop, r.no, r.link,
    [r.std ? 'prawdopodobnie w standardzie – sprawdź w umowie' : '', r.partOf ? 'w komplecie' : '', r.inStore ? 'tylko w sklepie stacjonarnym' : '', r.fam ? `z kartą IKEA Family ${num(r.fam.price)} zł do ${r.fam.till}` : '', r.note].filter(Boolean).join('; '),
  ]);
  const t = shoppingTotals(p);
  lines.push([], ['RAZEM', '', '', '', t.pcs, '', num(t.all)], ['w tym telewizor', '', '', '', '', '', num(t.tv)], ['na wprowadzenie (bez TV)', '', '', '', '', '', num(t.start)]);
  const cell = (c) => `"${String(c ?? '').replace(/"/g, '""')}"`;
  return '\ufeff' + [head, ...lines].map((r) => r.map(cell).join(';')).join('\r\n');
}
