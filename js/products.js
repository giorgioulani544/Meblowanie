// Produkty: IKEA (products-data.js), telewizory Philips OLED i kilka rzeczy z innych sklepów.
// Tutaj: adresy, zdjęcia, tworzenie mebla z produktu, paczki i szukanie zamienników, które się zmieszczą.

import { IKEA, PRICE_DATE } from './products-data.js';
import { collisionsOf } from './collisions.js';

export { PRICE_DATE };

const IKEA_P = 'https://www.ikea.com/pl/pl/p/';
const IKEA_IMG = 'https://www.ikea.com/pl/pl/images/products/';
export const allegroSearch = (q) => 'https://allegro.pl/listing?string=' + encodeURIComponent(q).replace(/%20/g, '+');

// ------------------------------------------------------------------ telewizory Philips OLED
// Wymiary, waga, VESA i karton: karty produktów philips.pl. Ceny „od”: Ceneo, 23.12.2026.
// Philips nie robi OLED-a 75" – są 65", 77" i 83", dlatego większy wariant to 77".
const tv = (k, inch, model, pr, w, h, d, st, legs, vesa, kg, box, amb, hz, ceneo, page) => ({
  k, g: 'tv', t: 'tv', inch, model, n: `Philips ${model} OLED ${inch}"`, pr, w, h, d, stand: { d: st[0], h: st[1], legs }, vesa, kg,
  amb, hz, pk: [...box, kg + 8, 1], elev: 50, mat: 'black', p: { inch, stand: true, on: true, legs, ph: h, amb },
  s: 'Ceneo', url: ceneo || page, page, d2: `Ambilight ${amb}-stronny, ${hz} Hz, VESA ${vesa}, ${String(kg).replace('.', ',')} kg`,
});
const PH = (m, s) => `https://www.philips.pl/c-p/${m.replace('/', '_')}/${s}`;
export const TVS = [
  tv('tv65_761', 65, '65OLED761/12', 5894, 144.9, 82.6, 5.8, [31.1, 89.4], 78.5, '300×300', 22.8, [166, 100, 17], 3, 120, 'https://www.ceneo.pl/200866084', PH('65OLED761/12', 'oled-telewizor-4k-oled-ambilight')),
  tv('tv65_811', 65, '65OLED811/12', 7456, 144.4, 82.4, 4, [28.7, 89.6], 54.9, '300×300', 20.1, [160, 105, 17], 3, 165, 'https://www.ceneo.pl/198850153', PH('65OLED811/12', 'oled-telewizor-4k-oled-z-technologi-ambilight')),
  tv('tv65_911', 65, '65OLED911/12', 10490, 144.3, 86.5, 4.5, [29.6, 88.8], 86.8, '300×300', 21.4, [164, 103.5, 16], 4, 165, 'https://www.ceneo.pl/198850194', PH('65OLED911/12', 'oled-telewizor-4k-ambilight')),
  tv('tv77_761', 77, '77OLED761/12', 8500, 171.4, 97.8, 4, [36.8, 104.8], 146.6, '400×300', 27, [192.5, 117, 19], 3, 120, 'https://www.ceneo.pl/202195422'),
  tv('tv77_811', 77, '77OLED811/12', 10995, 171.4, 97.8, 4, [36.8, 104.8], 146.6, '400×300', 27.4, [192.5, 117, 19], 3, 165, 'https://www.ceneo.pl/200316442'),
  tv('tv77_911', 77, '77OLED911/12', 15995, 171.4, 101.9, 4, [35.5, 104.3], 87.1, '400×300', 28.6, [192.5, 119, 19], 4, 165, 'https://www.ceneo.pl/198850219'),
];

// ------------------------------------------------------------------ inne sklepy
// Ceny z wyników wyszukiwania (23.12.2026); „~” oznacza orientacyjną.
export const OTHER = [
  { k: 'parawan', g: 'dodatek', n: 'Parawan nawannowy 80×140 Rea Lagos, czarna rama', pr: 389, s: 'Allegro', url: 'https://allegro.pl/produkt/parawan-nawannowy-szklany-80x140-cm-staly-czarna-rama-rea-lagos-uniwersalny-c59a97e5-90d8-475c-bd52-490b289b8b8a' },
  { k: 'uchwyt_tv', g: 'dodatek', n: 'Uchwyt ścienny do TV 32–77", płaski, do 50 kg (Vogel’s TVM 1403)', pr: 159.6, s: 'Allegro', url: 'https://allegro.pl/produkt/vogels-tvm-1403-plaski-uchwyt-do-tv-od-32-do-77-cali-01135d8f-fa31-4658-b57e-eb4382b1d6c0' },
  { k: 'lamele', g: 'panel', t: 'wallpanel', n: 'Panel lamelowy na filcu 240×60 (Stegu), dąb', pr: 314.98, s: 'Allegro', url: 'https://allegro.pl/produkt/lamele-scienne-stegu-na-filcu-3d-plyta-mdf-240-cm-x-60-cm-brazowo-bezowe-b68b8561-7923-44fc-ba7e-f5a461746792', w: 60.5, d: 2, h: 240, mat: 'oak_natural', mat2: 'black', p: { style: 'slats', slatW: 3, gap: 1.8, back: true } },
  { k: 'okap_juno', g: 'hood', t: 'hood', n: 'Okap przyścienny Akpo WK-4 Juno 60, czarny', pr: 359.99, s: 'RTV Euro AGD', url: 'https://www.euro.com.pl/okapy/akpo-wk-4-juno-60-czarny_1.bhtml', w: 60, d: 31, h: 75, elev: 150, mat: 'black' },
  { k: 'okap_wk7', g: 'hood', t: 'hood', n: 'Okap teleskopowy Akpo WK-7 Light Eco 60, biały', pr: 354, s: 'Neonet', url: 'https://www.neonet.pl/p/1350130-okap-podszafkowy-akpo-wk-7-light-eco-rk-60-bialy.html', w: 60, d: 31, h: 18, elev: 150, mat: 'white' },
  { k: 'kuchenka', g: 'stove', t: 'stove', n: 'Kuchnia ceramiczna Amica 618CE3.332HTaQ(W), biała', pr: 1599, s: 'MediaMarkt', url: 'https://mediamarkt.pl/pl/product/_kuchnia-ceramiczna-amica-618ce3332htaqw-bialy-186000919.html', w: 60, d: 60, h: 85, mat: 'white' },
  { k: 'soundbar', g: 'dodatek', n: 'Soundbar Philips TAB5601', pr: 899, s: 'Neonet', url: 'https://www.neonet.pl/p/1619879-soundbar-philips-tab5601.html' },
  { k: 'soundbar_s', g: 'dodatek', n: 'Soundbar Philips TAB5201', pr: 389, s: 'Neonet', url: 'https://www.neonet.pl/p/1619880-soundbar-philips-tab5201.html' },
];

const MAP = new Map([...IKEA, ...TVS, ...OTHER].map((p) => [p.k, p]));
export const PRODUCTS = [...MAP.values()];
export const product = (k) => MAP.get(k) || null;

// Grupy: nazwa, kategoria w katalogu, „później” = można dokupić po przeprowadzce
export const GROUPS = {
  tv: { n: 'Telewizory', cat: 'salon' }, sofa: { n: 'Sofy', cat: 'salon' }, armchair: { n: 'Fotele', cat: 'salon', later: 1 }, rtv: { n: 'Szafki RTV', cat: 'salon' },
  coffee: { n: 'Stoliki', cat: 'salon' }, shelf: { n: 'Regały', cat: 'salon', later: 1 }, dresser: { n: 'Komody', cat: 'salon', later: 1 }, panel: { n: 'Lamele', cat: 'salon', later: 1 },
  table: { n: 'Stoły', cat: 'jadalnia' }, bar: { n: 'Stoły barowe', cat: 'jadalnia' }, chair: { n: 'Krzesła', cat: 'jadalnia' }, stool: { n: 'Hokery', cat: 'jadalnia' },
  desk: { n: 'Biurka', cat: 'praca' }, ochair: { n: 'Krzesła biurowe', cat: 'praca' },
  bed: { n: 'Łóżka', cat: 'sypialnia' }, crib: { n: 'Dla dziecka', cat: 'sypialnia' }, night: { n: 'Szafki nocne', cat: 'sypialnia', later: 1 }, ward: { n: 'Szafy', cat: 'sypialnia' },
  kbase: { n: 'Szafki dolne', cat: 'kuchnia' }, kwall: { n: 'Szafki górne', cat: 'kuchnia' }, fridge: { n: 'Lodówki', cat: 'kuchnia' }, dishw: { n: 'Zmywarki', cat: 'kuchnia' }, stove: { n: 'Kuchenki', cat: 'kuchnia' }, hood: { n: 'Okapy', cat: 'kuchnia' },
  shoe: { n: 'Szafki na buty', cat: 'przedpokoj', later: 1 }, hallbench: { n: 'Ławki', cat: 'przedpokoj', later: 1 }, hooks: { n: 'Wieszaki', cat: 'przedpokoj' }, mirror: { n: 'Lustra', cat: 'przedpokoj', later: 1 },
  washer: { n: 'Pralki', cat: 'lazienka' }, vanity: { n: 'Umywalki z szafką', cat: 'lazienka', later: 1 }, bathmirror: { n: 'Szafki z lustrem', cat: 'lazienka' }, washshelf: { n: 'Nad pralkę', cat: 'lazienka', later: 1 }, bathcab: { n: 'Słupki', cat: 'lazienka', later: 1 }, undersink: { n: 'Pod umywalkę', cat: 'lazienka', later: 1 }, basket: { n: 'Kosze', cat: 'lazienka', later: 1 },
  rug: { n: 'Dywany', cat: 'dodatki', later: 1 }, curtain: { n: 'Zasłony', cat: 'dodatki' }, blind: { n: 'Rolety', cat: 'dodatki' }, pendant: { n: 'Lampy wiszące', cat: 'dodatki' }, floorlamp: { n: 'Lampy stojące', cat: 'dodatki', later: 1 }, ceil: { n: 'Lampy sufitowe', cat: 'dodatki' }, plant: { n: 'Rośliny', cat: 'dodatki', later: 1 },
  balcset: { n: 'Zestawy', cat: 'balkon', later: 1 }, balcchair: { n: 'Krzesła', cat: 'balkon', later: 1 }, balcarm: { n: 'Fotele', cat: 'balkon', later: 1 },
  dodatek: { n: 'Dodatki', cat: 'inne' },
};
export const PRODUCT_CATS = [['salon', 'Salon i TV'], ['jadalnia', 'Jadalnia'], ['sypialnia', 'Sypialnia'], ['praca', 'Praca'], ['kuchnia', 'Kuchnia i AGD'], ['przedpokoj', 'Przedpokój'], ['lazienka', 'Łazienka'], ['dodatki', 'Światło i tekstylia'], ['balkon', 'Balkon']];

// Cena z bezpłatną kartą IKEA Family; po ostatnim dniu promocji znika
export function familyPrice(p, day = new Date().toLocaleDateString('sv')) {
  return p && p.fam && day <= p.fam[1] ? { price: p.fam[0], till: p.fam[1].split('-').reverse().join('.') } : null;
}
export const shopOf = (p) => (p ? p.s || 'IKEA' : '');
export function productUrl(p) {
  return p ? p.url || IKEA_P + p.u + '/' : '';
}
export function productImg(p) {
  return p && p.im ? IKEA_IMG + p.im : null;
}
// „LANDSKRONA Sofa 3-osobowa - Gunnared ciemnoszar” → [„LANDSKRONA sofa 3-osobowa”, „Gunnared ciemnoszar”]
export function productName(p) {
  if (!p) return ['', ''];
  if (p.s) return [p.n, p.d2 || ''];
  const i = p.n.indexOf(' - ');
  const head = i > 0 ? p.n.slice(0, i) : p.n;
  const m = /^((?:[^a-ząćęłńóśźż]+\s)+)(.+)$/.exec(head);
  return [m ? m[1].trim() + ' ' + m[2][0].toLowerCase() + m[2].slice(1) : head, i > 0 ? p.n.slice(i + 3) : ''];
}
const QUERY = {
  sofa: (w) => `sofa ${w} cm`, corner: (w) => `sofa z szezlongiem ${w} cm`, armchair: () => 'fotel', tvstand: (w) => `szafka rtv ${w} cm`, coffeetable: () => 'stolik kawowy', shelf: (w) => `regał ${w} cm`, dresser: (w) => `komoda ${w} cm`,
  table: (w, d) => `stół ${w}x${d}`, chair: () => 'krzesło', stool: () => 'hoker', desk: (w, d) => `biurko ${w}x${d}`, officechair: () => 'krzesło biurowe', bed: (w, d, it) => `łóżko ${it.params?.mw || 160}x200`, nightstand: () => 'szafka nocna',
  wardrobe: (w) => `szafa przesuwna ${w} cm`, fridge: () => 'lodówka 60 cm', washer: () => 'pralka 60 cm', hood: () => 'okap 60 cm', shoecab: () => 'szafka na buty', mirror: (w, d, it) => `lustro ${w}x${Math.round(it.h)}`, rug: (w, d) => `dywan ${d}x${w}`, curtain: () => 'zasłony 250 cm', pendant: () => 'lampa wisząca', floorlamp: () => 'lampa podłogowa', stove: () => 'kuchnia indukcyjna wolnostojąca 60', wallpanel: () => 'lamele na filcu 240x60',
  bathtub: () => 'wanna akrylowa 170x70', shower: () => 'kabina walk-in 120', toilet: () => 'wc podwieszane', washbasin: () => 'umywalka 55 cm',
};
// Odnośniki do pokazania przy meblu: produkt + podobne na Allegro
export function itemLinks(it) {
  const p = product(it.prod);
  const out = [];
  if (it.link) out.push([shopLabel(it.link), it.link]);
  if (p && p.page && p.page !== it.link) out.push(['Philips – karta', p.page]);
  if (p && p.t === 'tv') out.push(['Allegro', allegroSearch('Philips ' + p.model)]);
  else {
    const q = QUERY[it.type];
    if (q && !/allegro/.test(it.link || '')) out.push(['Allegro – podobne', allegroSearch(q(Math.round(it.w), Math.round(it.d), it))]);
  }
  return out;
}
export function shopLabel(url) {
  const m = /^https?:\/\/(?:www\.)?([^/]+)/.exec(url || '');
  if (!m) return 'Link';
  const host = m[1];
  if (host.includes('ikea')) return 'IKEA';
  if (host.includes('allegro')) return 'Allegro';
  if (host.includes('ceneo')) return 'Ceneo';
  if (host.includes('euro.com.pl')) return 'RTV Euro AGD';
  if (host.includes('mediamarkt')) return 'MediaMarkt';
  if (host.includes('philips')) return 'Philips';
  return host.replace(/\.(com|net|org)?\.?[a-z]+$/, '').split('.').pop().replace(/^./, (c) => c.toUpperCase());
}

// ------------------------------------------------------------------ mebel z produktu
export function itemFromProduct(k, x = 0, y = 0, rot = 0, over = {}) {
  const p = product(k);
  if (!p || !p.t) throw new Error('Brak produktu: ' + k);
  const { params, ...rest } = over;
  const it = {
    type: p.t, tpl: '', prod: k, name: productName(p)[0], x, y, w: p.w, d: p.d, h: p.h, elev: p.elev || 0, rot,
    mat: p.mat || 'grey', mat2: p.mat2 || p.mat || 'grey', params: { ...(p.p || {}), ...(params || {}) }, price: p.pr, link: productUrl(p),
  };
  if (p.t === 'tv') Object.assign(it, tvDims(p, it.params.stand));
  for (const [key, v] of Object.entries(rest)) if (v !== undefined && v !== null) it[key] = v;
  return it;
}
export function tvDims(p, stand) {
  return stand ? { w: p.w, d: p.stand.d, h: p.stand.h, name: `TV ${p.n}` } : { w: p.w, d: p.d, h: p.h, name: `TV ${p.n} na ścianie`, elev: 65 };
}
export function extraFromProduct(k, over = {}) {
  const p = product(k);
  if (!p) throw new Error('Brak produktu: ' + k);
  return { prod: k, name: productName(p)[0], price: p.pr, link: productUrl(p), qty: 1, ...over };
}

// Największa paczka: czy przejdzie przez drzwi (80 cm w świetle ościeżnicy ok. 78) – na sztorc liczą się dwa mniejsze boki
export function packInfo(p) {
  if (!p || !p.pk) return null;
  const [l, w, h, kg, n] = p.pk;
  const ok = h <= 78 && w <= 200 && l <= 250;
  return { l, w, h, kg, n, ok };
}

// ------------------------------------------------------------------ zamienniki
// Ten sam rodzaj produktu ustawiony tyłem w tym samym miejscu; próbujemy przesunąć go wzdłuż ściany, żeby nie było kolizji.
export function findAlternatives(project, it) {
  const cur = product(it.prod);
  const g = cur ? cur.g : Object.entries({ sofa: 'sofa', corner: 'sofa', armchair: 'armchair', tvstand: 'rtv', tv: 'tv', coffeetable: 'coffee', bed: 'bed', nightstand: 'night', wardrobe: 'ward', desk: 'desk', officechair: 'ochair', chair: 'chair', stool: 'stool', table: 'table', shelf: 'shelf', dresser: 'dresser', shoecab: 'shoe', mirror: 'mirror', rug: 'rug', curtain: 'curtain', blind: 'blind', pendant: 'pendant', floorlamp: 'floorlamp', washer: 'washer', fridge: 'fridge', plant: 'plant' }).find(([t]) => t === it.type)?.[1];
  if (!g) return [];
  const others = project.items.filter((i) => i.id !== it.id && !i.hidden);
  const base = collisionsOf(project.layout, [...others]).size;
  const out = [];
  for (const p of PRODUCTS) {
    if (p.g !== g || p.k === it.prod || !p.t) continue;
    const c = itemFromProduct(p.k, it.x, it.y, it.rot || 0, p.t === 'tv' ? { params: { stand: !!it.params?.stand }, elev: it.elev } : ['mirror', 'kwall'].includes(p.t) ? { elev: it.elev } : {});
    if (p.t === 'corner') c.params.side = it.params?.side || 'R';
    c.id = '_alt';
    // tył mebla zostaje w tej samej linii
    const r = ((it.rot || 0) * Math.PI) / 180;
    const back = (it.d - c.d) / 2;
    const bx = it.x + back * Math.sin(r), by = it.y - back * Math.cos(r);
    let best = null;
    for (const s of [0, 5, -5, 10, -10, 15, -15, 20, -20, 30, -30, 40, -40, 50, -50, 60, -60]) {
      c.x = Math.round((bx + s * Math.cos(r)) * 10) / 10;
      c.y = Math.round((by + s * Math.sin(r)) * 10) / 10;
      if (collisionsOf(project.layout, [...others, c]).size <= base) {
        best = s;
        break;
      }
    }
    out.push({ p, item: { ...c, id: undefined }, fits: best !== null, shift: best || 0, diff: p.pr - (Number(it.price) || 0) });
  }
  return out.sort((a, b) => b.fits - a.fits || a.p.pr - b.p.pr);
}
