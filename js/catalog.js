// Katalog szablonów mebli i elementów wyposażenia.
import { toWorld } from './util.js';

// Wymiary w cm: w – szerokość (oś lokalna X), d – głębokość (oś lokalna Y, przód = +Y), h – wysokość.
// elev – wysokość montażu nad podłogą (np. TV na ścianie, szafki wiszące).

export const CATEGORIES = [
  ['salon', 'Salon'],
  ['tv', 'TV i RTV'],
  ['sypialnia', 'Sypialnia'],
  ['jadalnia', 'Jadalnia'],
  ['kuchnia', 'Kuchnia'],
  ['lazienka', 'Łazienka'],
  ['przedpokoj', 'Przedpokój'],
  ['dywany', 'Dywany'],
  ['dekor', 'Dekoracje i światło'],
  ['sciany', 'Lamele i beton'],
  ['balkon', 'Balkon'],
  ['zestawy', 'Gotowe zestawy'],
  ['inne', 'Własne kształty'],
];

const yesNo = (k, label) => ({ k, label, type: 'bool' });

// Opis typów: sloty materiałów, parametry, warstwa
export const TYPES = {
  box: { label: 'Prostokąt', slots: [['mat', 'Kolor']], layer: 'floor' },
  cylinder: { label: 'Okrąg / walec', slots: [['mat', 'Kolor']], layer: 'floor', round: true },
  partition: { label: 'Ścianka', slots: [['mat', 'Wykończenie']], layer: 'floor' },
  sofa: {
    label: 'Sofa',
    slots: [['mat', 'Tapicerka'], ['mat2', 'Nogi']],
    params: [{ k: 'seats', label: 'Liczba siedzisk', type: 'select', options: [[1, '1'], [2, '2'], [3, '3'], [4, '4']] }, yesNo('arms', 'Podłokietniki')],
    layer: 'floor',
  },
  corner: {
    label: 'Narożnik',
    slots: [['mat', 'Tapicerka'], ['mat2', 'Nogi']],
    params: [
      { k: 'shape', label: 'Kształt', type: 'select', options: [['L', 'L (narożnik)'], ['U', 'U (wokół stolika)']] },
      { k: 'side', label: 'Strona rogu', type: 'select', options: [['L', 'Lewa'], ['R', 'Prawa']] },
      { k: 'md', label: 'Głęb. części głównej (cm)', type: 'number' },
      { k: 'cw', label: 'Szer. boku (cm)', type: 'number' },
      { k: 'cw2', label: 'Szer. 2. boku (cm)', type: 'number', when: (p) => p.shape === 'U' },
      { k: 'rd', label: 'Dł. 2. boku (cm)', type: 'number', when: (p) => p.shape === 'U' },
    ],
    layer: 'floor',
  },
  armchair: { label: 'Fotel', slots: [['mat', 'Tapicerka'], ['mat2', 'Nogi']], layer: 'floor' },
  pouf: { label: 'Pufa', slots: [['mat', 'Tapicerka']], layer: 'floor', round: true },
  coffeetable: {
    label: 'Stolik',
    slots: [['mat', 'Blat'], ['mat2', 'Nogi']],
    params: [yesNo('round', 'Okrągły'), yesNo('shelf', 'Półka dolna')],
    layer: 'floor',
  },
  tvstand: {
    label: 'Szafka RTV',
    slots: [['mat', 'Korpus'], ['mat2', 'Fronty']],
    params: [yesNo('legs', 'Nóżki'), { k: 'fronts', label: 'Liczba frontów', type: 'number' }],
    layer: 'floor',
  },
  tv: {
    label: 'Telewizor',
    slots: [['mat', 'Obudowa']],
    params: [
      { k: 'inch', label: 'Przekątna', type: 'select', options: [[55, '55"'], [65, '65"'], [75, '75"'], [77, '77"'], [83, '83"'], [85, '85"']] },
      yesNo('stand', 'Na nóżkach (nie na ścianie)'),
      yesNo('on', 'Włączony'),
    ],
    layer: 'wall',
  },
  shelf: { label: 'Regał', slots: [['mat', 'Półki'], ['mat2', 'Stelaż']], params: [{ k: 'levels', label: 'Liczba półek', type: 'number' }, yesNo('decor', 'Książki i dekoracje')], layer: 'floor' },
  dresser: { label: 'Komoda', slots: [['mat', 'Korpus'], ['mat2', 'Fronty']], params: [{ k: 'cols', label: 'Kolumny szuflad', type: 'number' }, { k: 'rows', label: 'Rzędy szuflad', type: 'number' }, yesNo('legs', 'Nóżki')], layer: 'floor' },
  wallshelf: { label: 'Półka wisząca', slots: [['mat', 'Kolor']], layer: 'wall' },
  floorlamp: { label: 'Lampa podłogowa', slots: [['mat', 'Abażur'], ['mat2', 'Stelaż']], layer: 'floor', round: true, light: true },
  pendant: { label: 'Lampa wisząca', slots: [['mat', 'Klosz']], layer: 'ceiling', round: true, light: true },
  plant: { label: 'Roślina', slots: [['mat', 'Donica']], layer: 'floor', round: true },
  picture: { label: 'Obraz / plakat', slots: [['mat', 'Rama']], params: [{ k: 'art', label: 'Motyw', type: 'select', options: [[0, 'Jasny 1'], [1, 'Jasny 2'], [2, 'Ciemny']] }], layer: 'wall' },
  mirror: { label: 'Lustro', slots: [['mat', 'Rama']], params: [yesNo('round', 'Okrągłe')], layer: 'wall' },
  curtain: { label: 'Zasłona', slots: [['mat', 'Tkanina']], params: [yesNo('open', 'Rozsunięta (po bokach okna)'), yesNo('rail', 'Szyna sufitowa')], layer: 'wall' },
  wallpanel: {
    label: 'Panel ścienny',
    slots: [['mat', 'Lamele / okładzina'], ['mat2', 'Tło (filc)']],
    params: [
      { k: 'style', label: 'Rodzaj', type: 'select', options: [['slats', 'Lamele'], ['flat', 'Płyta (beton/kamień)'], ['uph', 'Panele tapicerowane']] },
      { k: 'slatW', label: 'Szer. lameli / panelu (cm)', type: 'number', when: (p) => p.style !== 'flat' },
      { k: 'gap', label: 'Odstęp (cm)', type: 'number', when: (p) => p.style === 'slats' },
      { k: 'back', label: 'Tło (filc)', type: 'bool', when: (p) => p.style === 'slats' },
      yesNo('led', 'Podświetlenie LED'),
    ],
    layer: 'wall',
  },
  walllamp: { label: 'Kinkiet', slots: [['mat', 'Klosz'], ['mat2', 'Oprawa']], layer: 'wall', light: true },
  tracklight: { label: 'Szynoprzewód z reflektorami', slots: [['mat', 'Kolor']], params: [{ k: 'spots', label: 'Liczba reflektorów', type: 'number' }], layer: 'ceiling', light: true },
  blind: { label: 'Roleta / plisa', slots: [['mat', 'Tkanina']], params: [yesNo('up', 'Podniesiona')], layer: 'wall' },
  coatrack: { label: 'Wieszak stojący', slots: [['mat', 'Kolor']], layer: 'floor', round: true },
  bed: {
    label: 'Łóżko',
    slots: [['mat', 'Rama i zagłówek'], ['mat2', 'Pościel']],
    params: [{ k: 'mw', label: 'Materac szer. (cm)', type: 'select', options: [[90, '90'], [120, '120'], [140, '140'], [160, '160'], [180, '180'], [200, '200']] }, yesNo('storage', 'Pojemnik (bez nóżek)')],
    layer: 'floor',
  },
  nightstand: { label: 'Szafka nocna', slots: [['mat', 'Korpus'], ['mat2', 'Front']], params: [yesNo('hanging', 'Wisząca')], layer: 'floor' },
  wardrobe: {
    label: 'Szafa',
    slots: [['mat', 'Korpus'], ['mat2', 'Fronty']],
    params: [{ k: 'doors', label: 'Liczba drzwi', type: 'number' }, yesNo('sliding', 'Drzwi przesuwne'), yesNo('mirror', 'Lustro na froncie')],
    layer: 'floor',
  },
  desk: { label: 'Biurko', slots: [['mat', 'Blat'], ['mat2', 'Nogi']], layer: 'floor' },
  chair: { label: 'Krzesło', slots: [['mat', 'Siedzisko'], ['mat2', 'Nogi']], params: [yesNo('arms', 'Podłokietniki')], layer: 'floor' },
  stool: { label: 'Hoker', slots: [['mat', 'Siedzisko'], ['mat2', 'Nogi']], layer: 'floor' },
  officechair: { label: 'Krzesło biurowe', slots: [['mat', 'Tapicerka']], layer: 'floor' },
  table: { label: 'Stół', slots: [['mat', 'Blat'], ['mat2', 'Nogi']], params: [yesNo('round', 'Okrągły')], layer: 'floor' },
  bench: { label: 'Ławka', slots: [['mat', 'Siedzisko'], ['mat2', 'Nogi']], layer: 'floor' },
  kbase: {
    label: 'Szafka kuchenna dolna',
    slots: [['mat', 'Fronty'], ['mat2', 'Blat']],
    params: [yesNo('sink', 'Zlewozmywak'), yesNo('cooktop', 'Płyta grzewcza'), yesNo('oven', 'Piekarnik'), yesNo('dishwasher', 'Zmywarka'), yesNo('drawers', 'Szuflady')],
    layer: 'floor',
  },
  kwall: { label: 'Szafka górna', slots: [['mat', 'Fronty']], params: [yesNo('glass', 'Witryna szklana'), yesNo('open', 'Otwarta półka')], layer: 'wall' },
  ktall: { label: 'Słupek kuchenny', slots: [['mat', 'Fronty']], params: [yesNo('oven', 'Piekarnik + mikrofala')], layer: 'floor' },
  fridge: { label: 'Lodówka', slots: [['mat', 'Obudowa']], layer: 'floor' },
  hood: { label: 'Okap', slots: [['mat', 'Kolor']], layer: 'wall' },
  stove: { label: 'Kuchenka', slots: [['mat', 'Obudowa']], layer: 'floor' },
  toilet: { label: 'WC', slots: [], layer: 'floor' },
  washbasin: { label: 'Umywalka', slots: [['mat', 'Szafka pod umywalką']], params: [yesNo('cabinet', 'Szafka podumywalkowa')], layer: 'floor' },
  bathtub: { label: 'Wanna', slots: [], layer: 'floor' },
  shower: { label: 'Prysznic', slots: [['mat', 'Profile']], params: [yesNo('walkin', 'Walk-in (bez drzwi)')], layer: 'floor' },
  washer: { label: 'Pralka', slots: [['mat', 'Obudowa']], layer: 'floor' },
  radiator: { label: 'Grzejnik', slots: [['mat', 'Kolor']], layer: 'wall' },
  shoecab: { label: 'Szafka na buty', slots: [['mat', 'Korpus'], ['mat2', 'Fronty']], layer: 'floor' },
  rug: {
    label: 'Dywan',
    slots: [['mat', 'Kolor tła'], ['mat2', 'Kolor wzoru']],
    params: [{ k: 'pattern', label: 'Wzór', type: 'pattern' }, yesNo('round', 'Okrągły')],
    layer: 'rug',
  },
  floorzone: { label: 'Strefa podłogi', slots: [], params: [{ k: 'floor', label: 'Podłoga', type: 'floor' }], layer: 'rug' },
};

export const CATALOG = [
  // ---------------- Salon ----------------
  { k: 'sofa3', cat: 'salon', n: 'Sofa 3-osobowa', t: 'sofa', w: 220, d: 95, h: 85, mat: 'fab_grey', mat2: 'metal_black', p: { seats: 3, arms: true } },
  { k: 'sofa3d', cat: 'salon', n: 'Sofa 3-os. grafitowa', t: 'sofa', w: 230, d: 100, h: 80, mat: 'fab_graphite', mat2: 'oak_artisan', p: { seats: 3, arms: true } },
  { k: 'sofa2', cat: 'salon', n: 'Sofa 2-osobowa', t: 'sofa', w: 175, d: 90, h: 82, mat: 'fab_light', mat2: 'metal_black', p: { seats: 2, arms: true } },
  { k: 'sofa_boucle', cat: 'salon', n: 'Sofa bouclé 200', t: 'sofa', w: 200, d: 95, h: 78, mat: 'boucle', mat2: 'oak_artisan', p: { seats: 2, arms: true } },
  { k: 'sofa_beige', cat: 'salon', n: 'Sofa 3-os. beżowa 220', t: 'sofa', w: 220, d: 98, h: 82, mat: 'fab_beige', mat2: 'oak_natural', p: { seats: 3, arms: true } },
  { k: 'sofa_green', cat: 'salon', n: 'Sofa welurowa zieleń 210', t: 'sofa', w: 210, d: 95, h: 80, mat: 'velvet_green', mat2: 'gold', p: { seats: 3, arms: true } },
  { k: 'sofa_bed', cat: 'salon', n: 'Sofa rozkładana 200 (spanie 140×200)', t: 'sofa', w: 200, d: 100, h: 90, mat: 'fab_graphite', mat2: 'metal_black', p: { seats: 2, arms: true } },
  { k: 'cornerL', cat: 'salon', n: 'Narożnik lewy 270×175', t: 'corner', w: 270, d: 175, h: 85, mat: 'fab_grey', mat2: 'metal_black', p: { side: 'L', cw: 95 } },
  { k: 'cornerR', cat: 'salon', n: 'Narożnik prawy 270×175', t: 'corner', w: 270, d: 175, h: 85, mat: 'fab_grey', mat2: 'metal_black', p: { side: 'R', cw: 95 } },
  { k: 'cornerXL', cat: 'salon', n: 'Narożnik duży 300×200', t: 'corner', w: 300, d: 200, h: 88, mat: 'fab_graphite', mat2: 'metal_black', p: { side: 'L', cw: 100 } },
  { k: 'cornerS', cat: 'salon', n: 'Narożnik mały 240×160', t: 'corner', w: 240, d: 160, h: 82, mat: 'fab_light', mat2: 'metal_black', p: { side: 'R', cw: 90 } },
  { k: 'cornerU', cat: 'salon', n: 'Narożnik U 300×200 (wokół stolika)', t: 'corner', w: 300, d: 200, h: 85, mat: 'fab_grey', mat2: 'metal_black', p: { shape: 'U', side: 'L', cw: 95, cw2: 95, rd: 160 } },
  { k: 'cornerU_s', cat: 'salon', n: 'Narożnik U mały 270×170', t: 'corner', w: 270, d: 170, h: 82, mat: 'boucle', mat2: 'oak_artisan', p: { shape: 'U', side: 'L', cw: 90, cw2: 90, md: 90, rd: 170 } },
  { k: 'corner_chaise', cat: 'salon', n: 'Sofa z szezlongiem 250×155', t: 'corner', w: 250, d: 155, h: 84, mat: 'fab_graphite', mat2: 'oak_artisan', p: { side: 'R', cw: 85, md: 92 } },
  { k: 'armchair', cat: 'salon', n: 'Fotel', t: 'armchair', w: 80, d: 85, h: 80, mat: 'boucle', mat2: 'oak_artisan' },
  { k: 'armchair_b', cat: 'salon', n: 'Fotel skórzany czarny', t: 'armchair', w: 85, d: 88, h: 78, mat: 'leather_black', mat2: 'metal_black' },
  { k: 'armchair_cognac', cat: 'salon', n: 'Fotel skóra koniak', t: 'armchair', w: 78, d: 85, h: 76, mat: 'leather_cognac', mat2: 'walnut' },
  { k: 'armchair_rattan', cat: 'salon', n: 'Fotel rattanowy', t: 'armchair', w: 75, d: 80, h: 78, mat: 'rattan', mat2: 'oak_natural' },
  { k: 'pouf', cat: 'salon', n: 'Pufa Ø50', t: 'pouf', w: 50, d: 50, h: 42, mat: 'fab_graphite' },
  { k: 'coffee_oak', cat: 'salon', n: 'Stolik kawowy dąb artisan 120×60', t: 'coffeetable', w: 120, d: 60, h: 40, mat: 'oak_artisan', mat2: 'metal_black', p: { round: false, shelf: true } },
  { k: 'coffee_round', cat: 'salon', n: 'Stolik okrągły dąb Ø80', t: 'coffeetable', w: 80, d: 80, h: 38, mat: 'oak_artisan', mat2: 'metal_black', p: { round: true } },
  { k: 'coffee_black', cat: 'salon', n: 'Stolik kawowy czarny 100×55', t: 'coffeetable', w: 100, d: 55, h: 35, mat: 'black', mat2: 'black', p: { round: false } },
  { k: 'side_oak', cat: 'salon', n: 'Stolik boczny Ø45', t: 'coffeetable', w: 45, d: 45, h: 50, mat: 'oak_artisan', mat2: 'metal_black', p: { round: true } },
  { k: 'coffee_walnut', cat: 'salon', n: 'Stolik kawowy orzech 110×60', t: 'coffeetable', w: 110, d: 60, h: 38, mat: 'walnut', mat2: 'black', p: { round: false } },
  { k: 'coffee_marble', cat: 'salon', n: 'Stolik marmur Ø70', t: 'coffeetable', w: 70, d: 70, h: 40, mat: 'marble_white', mat2: 'gold', p: { round: true } },
  { k: 'coffee_trav', cat: 'salon', n: 'Stolik trawertyn 100×60', t: 'coffeetable', w: 100, d: 60, h: 35, mat: 'travertine', mat2: 'travertine', p: { round: false } },
  { k: 'coffee_white', cat: 'salon', n: 'Stolik biały Ø80', t: 'coffeetable', w: 80, d: 80, h: 38, mat: 'white', mat2: 'white', p: { round: true } },
  { k: 'shelf', cat: 'salon', n: 'Regał 80×35×180', t: 'shelf', w: 80, d: 35, h: 180, mat: 'oak_artisan', mat2: 'metal_black', p: { levels: 5, decor: true } },
  { k: 'shelf_w', cat: 'salon', n: 'Regał biały 100×35×200', t: 'shelf', w: 100, d: 35, h: 200, mat: 'white', mat2: 'white', p: { levels: 6, decor: true } },
  { k: 'bookcase', cat: 'salon', n: 'Biblioteczka 120×35×220 orzech', t: 'shelf', w: 120, d: 35, h: 220, mat: 'walnut', mat2: 'black', p: { levels: 6, decor: true } },
  { k: 'sideboard', cat: 'salon', n: 'Komoda niska 180 orzech', t: 'dresser', w: 180, d: 45, h: 70, mat: 'walnut', mat2: 'walnut', p: { cols: 4, rows: 1, legs: true } },
  { k: 'console', cat: 'salon', n: 'Konsola 120×35', t: 'desk', w: 120, d: 35, h: 78, mat: 'oak_artisan', mat2: 'metal_black' },
  { k: 'dresser150', cat: 'salon', n: 'Komoda 150×45', t: 'dresser', w: 150, d: 45, h: 80, mat: 'black', mat2: 'oak_artisan', p: { cols: 3, rows: 1, legs: true } },
  { k: 'wallshelf', cat: 'salon', n: 'Półka wisząca 120', t: 'wallshelf', w: 120, d: 22, h: 4, elev: 140, mat: 'oak_artisan' },
  { k: 'desk120', cat: 'salon', n: 'Biurko 120×60', t: 'desk', w: 120, d: 60, h: 75, mat: 'oak_artisan', mat2: 'metal_black' },
  { k: 'officechair', cat: 'salon', n: 'Krzesło biurowe', t: 'officechair', w: 62, d: 62, h: 110, mat: 'black' },

  // ---------------- TV ----------------
  { k: 'tv65w', cat: 'tv', n: 'TV 65" na ścianie', t: 'tv', w: 145, d: 4, h: 84, elev: 78, mat: 'black', p: { inch: 65, stand: false, on: true } },
  { k: 'tv75w', cat: 'tv', n: 'TV 75" na ścianie', t: 'tv', w: 168, d: 4, h: 97, elev: 70, mat: 'black', p: { inch: 75, stand: false, on: true } },
  { k: 'tv55w', cat: 'tv', n: 'TV 55" na ścianie', t: 'tv', w: 124, d: 4, h: 72, elev: 85, mat: 'black', p: { inch: 55, stand: false, on: true } },
  { k: 'tv85w', cat: 'tv', n: 'TV 85" na ścianie', t: 'tv', w: 190, d: 4, h: 109, elev: 65, mat: 'black', p: { inch: 85, stand: false, on: true } },
  { k: 'tv65s', cat: 'tv', n: 'TV 65" na nóżkach', t: 'tv', w: 145, d: 30, h: 90, elev: 50, mat: 'black', p: { inch: 65, stand: true, on: true } },
  { k: 'tv75s', cat: 'tv', n: 'TV 75" na nóżkach', t: 'tv', w: 168, d: 35, h: 103, elev: 50, mat: 'black', p: { inch: 75, stand: true, on: true } },
  { k: 'rtv160', cat: 'tv', n: 'Szafka RTV 160 biała/dąb', t: 'tvstand', w: 160, d: 40, h: 50, mat: 'oak_artisan', mat2: 'white', p: { legs: true, fronts: 3 } },
  { k: 'rtv180h', cat: 'tv', n: 'Szafka RTV 180 wisząca czarna', t: 'tvstand', w: 180, d: 40, h: 35, elev: 25, mat: 'black', mat2: 'black', p: { legs: false, fronts: 3 } },
  { k: 'rtv200', cat: 'tv', n: 'Szafka RTV 200 grafit/dąb', t: 'tvstand', w: 200, d: 42, h: 45, mat: 'oak_artisan', mat2: 'graphite', p: { legs: true, fronts: 4 } },
  { k: 'rtv240h', cat: 'tv', n: 'Szafka RTV 240 wisząca biała', t: 'tvstand', w: 240, d: 40, h: 32, elev: 30, mat: 'white', mat2: 'white', p: { legs: false, fronts: 4 } },
  { k: 'rtv200w', cat: 'tv', n: 'Szafka RTV 200 orzech', t: 'tvstand', w: 200, d: 40, h: 48, mat: 'walnut', mat2: 'walnut', p: { legs: true, fronts: 4 } },
  { k: 'rtv180b', cat: 'tv', n: 'Szafka RTV 180 czarna/dąb', t: 'tvstand', w: 180, d: 40, h: 45, mat: 'black', mat2: 'oak_artisan', p: { legs: true, fronts: 3 } },
  { k: 'soundbar', cat: 'tv', n: 'Soundbar', t: 'box', w: 100, d: 12, h: 7, elev: 52, mat: 'black' },

  // ---------------- Sypialnia ----------------
  { k: 'bed140', cat: 'sypialnia', n: 'Łóżko 140×200', t: 'bed', w: 152, d: 212, h: 100, mat: 'fab_graphite', mat2: 'linen_white', p: { mw: 140 } },
  { k: 'bed160', cat: 'sypialnia', n: 'Łóżko 160×200', t: 'bed', w: 172, d: 214, h: 105, mat: 'fab_grey', mat2: 'linen_white', p: { mw: 160 } },
  { k: 'bed180', cat: 'sypialnia', n: 'Łóżko 180×200', t: 'bed', w: 192, d: 214, h: 110, mat: 'fab_light', mat2: 'linen_grey', p: { mw: 180 } },
  { k: 'bed160b', cat: 'sypialnia', n: 'Łóżko 160 z pojemnikiem, czarne', t: 'bed', w: 176, d: 216, h: 110, mat: 'velvet_grey', mat2: 'linen_white', p: { mw: 160, storage: true } },
  { k: 'bed160w', cat: 'sypialnia', n: 'Łóżko 160 orzech', t: 'bed', w: 172, d: 212, h: 95, mat: 'walnut', mat2: 'linen_white', p: { mw: 160 } },
  { k: 'bed160beige', cat: 'sypialnia', n: 'Łóżko 160 tapicerowane beżowe', t: 'bed', w: 176, d: 216, h: 110, mat: 'fab_beige', mat2: 'linen_white', p: { mw: 160, storage: true } },
  { k: 'bed140b', cat: 'sypialnia', n: 'Łóżko 140 czarne', t: 'bed', w: 150, d: 210, h: 95, mat: 'black', mat2: 'linen_grey', p: { mw: 140 } },
  { k: 'night', cat: 'sypialnia', n: 'Szafka nocna 45×40', t: 'nightstand', w: 45, d: 40, h: 50, mat: 'black', mat2: 'oak_artisan', p: {} },
  { k: 'night_h', cat: 'sypialnia', n: 'Szafka nocna wisząca', t: 'nightstand', w: 40, d: 32, h: 18, elev: 40, mat: 'oak_artisan', mat2: 'white', p: { hanging: true } },
  { k: 'ward100', cat: 'sypialnia', n: 'Szafa 2-drzwiowa 100', t: 'wardrobe', w: 100, d: 60, h: 220, mat: 'white', mat2: 'white', p: { doors: 2 } },
  { k: 'ward150', cat: 'sypialnia', n: 'Szafa 3-drzwiowa 150', t: 'wardrobe', w: 150, d: 60, h: 220, mat: 'white', mat2: 'oak_artisan', p: { doors: 3 } },
  { k: 'ward200s', cat: 'sypialnia', n: 'Szafa przesuwna 200', t: 'wardrobe', w: 200, d: 65, h: 240, mat: 'white', mat2: 'black', p: { doors: 2, sliding: true } },
  { k: 'ward250s', cat: 'sypialnia', n: 'Szafa przesuwna 250 do sufitu', t: 'wardrobe', w: 250, d: 65, h: 252, mat: 'white', mat2: 'white', p: { doors: 3, sliding: true, mirror: true } },
  { k: 'ward180b', cat: 'sypialnia', n: 'Szafa przesuwna 180 czarna', t: 'wardrobe', w: 180, d: 62, h: 240, mat: 'black', mat2: 'black', p: { doors: 2, sliding: true } },
  { k: 'ward200w', cat: 'sypialnia', n: 'Szafa 200 orzech (4 drzwi)', t: 'wardrobe', w: 200, d: 60, h: 240, mat: 'white', mat2: 'walnut', p: { doors: 4 } },
  { k: 'ward230oak', cat: 'sypialnia', n: 'Szafa przesuwna 230 dąb bielony', t: 'wardrobe', w: 230, d: 65, h: 252, mat: 'white', mat2: 'oak_white', p: { doors: 3, sliding: true } },
  { k: 'dresser120', cat: 'sypialnia', n: 'Komoda 120×45', t: 'dresser', w: 120, d: 45, h: 85, mat: 'white', mat2: 'white', p: { cols: 2, rows: 3, legs: true } },
  { k: 'vanity', cat: 'sypialnia', n: 'Toaletka / konsola 100', t: 'desk', w: 100, d: 45, h: 76, mat: 'oak_artisan', mat2: 'metal_black' },

  // ---------------- Jadalnia ----------------
  { k: 'table120', cat: 'jadalnia', n: 'Stół 120×80 dąb artisan', t: 'table', w: 120, d: 80, h: 76, mat: 'oak_artisan', mat2: 'metal_black', p: { round: false } },
  { k: 'table140', cat: 'jadalnia', n: 'Stół 140×80 dąb artisan', t: 'table', w: 140, d: 80, h: 76, mat: 'oak_artisan', mat2: 'metal_black', p: { round: false } },
  { k: 'table160', cat: 'jadalnia', n: 'Stół 160×90 dąb artisan', t: 'table', w: 160, d: 90, h: 76, mat: 'oak_artisan', mat2: 'metal_black', p: { round: false } },
  { k: 'table_r100', cat: 'jadalnia', n: 'Stół okrągły Ø100', t: 'table', w: 100, d: 100, h: 76, mat: 'oak_artisan', mat2: 'black', p: { round: true } },
  { k: 'table_r90w', cat: 'jadalnia', n: 'Stół okrągły biały Ø90', t: 'table', w: 90, d: 90, h: 76, mat: 'white', mat2: 'white', p: { round: true } },
  { k: 'chair_b', cat: 'jadalnia', n: 'Krzesło czarne', t: 'chair', w: 46, d: 52, h: 82, mat: 'black', mat2: 'metal_black' },
  { k: 'chair_g', cat: 'jadalnia', n: 'Krzesło tapicerowane szare', t: 'chair', w: 48, d: 55, h: 84, mat: 'fab_grey', mat2: 'metal_black' },
  { k: 'chair_boucle', cat: 'jadalnia', n: 'Krzesło bouclé', t: 'chair', w: 52, d: 56, h: 80, mat: 'boucle', mat2: 'oak_artisan', p: { arms: true } },
  { k: 'chair_rattan', cat: 'jadalnia', n: 'Krzesło z plecionką', t: 'chair', w: 46, d: 52, h: 82, mat: 'rattan', mat2: 'oak_natural' },
  { k: 'chair_wood', cat: 'jadalnia', n: 'Krzesło drewniane dąb', t: 'chair', w: 45, d: 50, h: 80, mat: 'oak_natural', mat2: 'oak_natural' },
  { k: 'chair_beige', cat: 'jadalnia', n: 'Krzesło tapicerowane beżowe', t: 'chair', w: 48, d: 55, h: 84, mat: 'fab_beige', mat2: 'black' },
  { k: 'table_r110w', cat: 'jadalnia', n: 'Stół okrągły orzech Ø110', t: 'table', w: 110, d: 110, h: 76, mat: 'walnut', mat2: 'walnut', p: { round: true } },
  { k: 'table140b', cat: 'jadalnia', n: 'Stół 140×80 czarny', t: 'table', w: 140, d: 80, h: 76, mat: 'black', mat2: 'black', p: { round: false } },
  { k: 'table160m', cat: 'jadalnia', n: 'Stół 160×90 spiek marmur', t: 'table', w: 160, d: 90, h: 76, mat: 'marble_white', mat2: 'metal_black', p: { round: false } },
  { k: 'stool', cat: 'jadalnia', n: 'Hoker', t: 'stool', w: 42, d: 42, h: 75, mat: 'black', mat2: 'metal_black' },
  { k: 'bench', cat: 'jadalnia', n: 'Ławka 120', t: 'bench', w: 120, d: 38, h: 45, mat: 'oak_artisan', mat2: 'metal_black' },

  // ---------------- Kuchnia ----------------
  { k: 'kb30', cat: 'kuchnia', n: 'Szafka dolna 30', t: 'kbase', w: 30, d: 60, h: 90, mat: 'white', mat2: 'oak_artisan', p: {} },
  { k: 'kb40', cat: 'kuchnia', n: 'Szafka dolna 40', t: 'kbase', w: 40, d: 60, h: 90, mat: 'white', mat2: 'oak_artisan', p: {} },
  { k: 'kb60', cat: 'kuchnia', n: 'Szafka dolna 60 (szuflady)', t: 'kbase', w: 60, d: 60, h: 90, mat: 'white', mat2: 'oak_artisan', p: { drawers: true } },
  { k: 'kb80', cat: 'kuchnia', n: 'Szafka dolna 80', t: 'kbase', w: 80, d: 60, h: 90, mat: 'white', mat2: 'oak_artisan', p: {} },
  { k: 'kbdw', cat: 'kuchnia', n: 'Zmywarka 45 (zabudowa)', t: 'kbase', w: 45, d: 60, h: 90, mat: 'white', mat2: 'oak_artisan', p: { dishwasher: true } },
  { k: 'kbdw60', cat: 'kuchnia', n: 'Zmywarka 60 (zabudowa)', t: 'kbase', w: 60, d: 60, h: 90, mat: 'white', mat2: 'oak_artisan', p: { dishwasher: true } },
  { k: 'kbov', cat: 'kuchnia', n: 'Szafka 60 z piekarnikiem', t: 'kbase', w: 60, d: 60, h: 90, mat: 'white', mat2: 'oak_artisan', p: { oven: true } },
  { k: 'kbcook', cat: 'kuchnia', n: 'Szafka 60 z płytą indukcyjną', t: 'kbase', w: 60, d: 60, h: 90, mat: 'white', mat2: 'oak_artisan', p: { cooktop: true, drawers: true } },
  { k: 'kw40', cat: 'kuchnia', n: 'Szafka górna 40', t: 'kwall', w: 40, d: 35, h: 72, elev: 145, mat: 'white', p: {} },
  { k: 'kw60', cat: 'kuchnia', n: 'Szafka górna 60', t: 'kwall', w: 60, d: 35, h: 72, elev: 145, mat: 'white', p: {} },
  { k: 'kw80', cat: 'kuchnia', n: 'Szafka górna 80', t: 'kwall', w: 80, d: 35, h: 72, elev: 145, mat: 'white', p: {} },
  { k: 'kwopen', cat: 'kuchnia', n: 'Półka otwarta 60 dąb', t: 'kwall', w: 60, d: 30, h: 36, elev: 150, mat: 'oak_artisan', p: { open: true } },
  { k: 'ktall', cat: 'kuchnia', n: 'Słupek z piekarnikiem 60', t: 'ktall', w: 60, d: 60, h: 217, mat: 'white', p: { oven: true } },
  { k: 'ktall2', cat: 'kuchnia', n: 'Słupek (cargo) 40', t: 'ktall', w: 40, d: 60, h: 217, mat: 'white', p: { oven: false } },
  { k: 'fridge', cat: 'kuchnia', n: 'Lodówka 60 wolnostojąca', t: 'fridge', w: 60, d: 65, h: 185, mat: 'steel' },
  { k: 'fridge_b', cat: 'kuchnia', n: 'Lodówka czarna 70', t: 'fridge', w: 70, d: 68, h: 200, mat: 'black' },
  { k: 'hood', cat: 'kuchnia', n: 'Okap 60', t: 'hood', w: 60, d: 50, h: 70, elev: 150, mat: 'black' },
  { k: 'island', cat: 'kuchnia', n: 'Wyspa / półwysep 120×60', t: 'kbase', w: 120, d: 60, h: 90, mat: 'black', mat2: 'oak_artisan', p: { drawers: true } },
  { k: 'stove', cat: 'kuchnia', n: 'Kuchenka wolnostojąca', t: 'stove', w: 60, d: 60, h: 85, mat: 'white' },
  { k: 'sink', cat: 'kuchnia', n: 'Szafka ze zlewozmywakiem 80', t: 'kbase', w: 80, d: 60, h: 90, mat: 'white', mat2: 'oak_artisan', p: { sink: true } },
  { k: 'kw60tall', cat: 'kuchnia', n: 'Szafka górna 60 do sufitu (90)', t: 'kwall', w: 60, d: 35, h: 90, elev: 150, mat: 'white', p: {} },
  { k: 'ktallfridge', cat: 'kuchnia', n: 'Słupek z lodówką w zabudowie 60', t: 'ktall', w: 60, d: 60, h: 217, mat: 'white', p: { oven: false } },
  { k: 'bar140', cat: 'kuchnia', n: 'Blat barowy 140×40 (wys. 105)', t: 'table', w: 140, d: 40, h: 105, mat: 'oak_artisan', mat2: 'metal_black', p: { round: false } },
  { k: 'stool_bar', cat: 'kuchnia', n: 'Hoker barowy wys. 75', t: 'stool', w: 42, d: 42, h: 75, mat: 'fab_graphite', mat2: 'metal_black' },

  // ---------------- Łazienka ----------------
  { k: 'washer', cat: 'lazienka', n: 'Pralka 60×60', t: 'washer', w: 60, d: 60, h: 85, mat: 'white' },
  { k: 'washer_s', cat: 'lazienka', n: 'Pralka slim 60×45', t: 'washer', w: 60, d: 45, h: 85, mat: 'white' },
  { k: 'bvanity', cat: 'lazienka', n: 'Szafka podumywalkowa 60', t: 'dresser', w: 60, d: 45, h: 45, elev: 35, mat: 'oak_artisan', mat2: 'oak_artisan', p: { cols: 1, rows: 2, legs: false } },
  { k: 'bvanity80', cat: 'lazienka', n: 'Szafka podumywalkowa 80 wisząca', t: 'dresser', w: 80, d: 46, h: 50, elev: 30, mat: 'walnut', mat2: 'walnut', p: { cols: 2, rows: 1, legs: false } },
  { k: 'bmirror_led', cat: 'lazienka', n: 'Lustro LED 80×70', t: 'mirror', w: 80, d: 3, h: 70, elev: 115, mat: 'white', p: {} },
  { k: 'washcol', cat: 'lazienka', n: 'Słupek na pralkę + suszarkę 65', t: 'dresser', w: 65, d: 65, h: 200, mat: 'white', mat2: 'white', p: { cols: 1, rows: 2, legs: false } },
  { k: 'bmirror', cat: 'lazienka', n: 'Lustro łazienkowe 60×80', t: 'mirror', w: 60, d: 3, h: 80, elev: 110, mat: 'black', p: {} },
  { k: 'bmirror_r', cat: 'lazienka', n: 'Lustro okrągłe Ø60', t: 'mirror', w: 60, d: 3, h: 60, elev: 120, mat: 'black', p: { round: true } },
  { k: 'bcol', cat: 'lazienka', n: 'Słupek łazienkowy 35', t: 'dresser', w: 35, d: 30, h: 160, elev: 20, mat: 'white', mat2: 'white', p: { cols: 1, rows: 1, legs: false } },
  { k: 'rad', cat: 'lazienka', n: 'Grzejnik drabinkowy czarny', t: 'radiator', w: 50, d: 8, h: 120, elev: 30, mat: 'black' },
  { k: 'tub', cat: 'lazienka', n: 'Wanna 170×75 (dodatkowa)', t: 'bathtub', w: 170, d: 75, h: 56 },
  { k: 'shower90', cat: 'lazienka', n: 'Prysznic 90×90', t: 'shower', w: 90, d: 90, h: 200, mat: 'metal_black', p: {} },
  { k: 'showerwi', cat: 'lazienka', n: 'Prysznic walk-in 120×80', t: 'shower', w: 120, d: 80, h: 200, mat: 'metal_black', p: { walkin: true } },

  // ---------------- Przedpokój ----------------
  { k: 'hallward', cat: 'przedpokoj', n: 'Szafa wnękowa przesuwna 120', t: 'wardrobe', w: 120, d: 60, h: 250, mat: 'white', mat2: 'white', p: { doors: 2, sliding: true, mirror: true } },
  { k: 'hallward40', cat: 'przedpokoj', n: 'Szafa płytka 160×40', t: 'wardrobe', w: 160, d: 40, h: 230, mat: 'white', mat2: 'oak_artisan', p: { doors: 4 } },
  { k: 'shoecab', cat: 'przedpokoj', n: 'Szafka na buty 80×30', t: 'shoecab', w: 80, d: 30, h: 100, mat: 'white', mat2: 'oak_artisan' },
  { k: 'hallbench', cat: 'przedpokoj', n: 'Ławka 80 z siedziskiem', t: 'bench', w: 80, d: 35, h: 45, mat: 'fab_graphite', mat2: 'metal_black' },
  { k: 'hallmirror', cat: 'przedpokoj', n: 'Lustro wiszące 50×150', t: 'mirror', w: 50, d: 3, h: 150, elev: 40, mat: 'black', p: {} },
  { k: 'coatrack', cat: 'przedpokoj', n: 'Wieszak stojący', t: 'coatrack', w: 45, d: 45, h: 175, mat: 'black' },
  { k: 'hallpanel', cat: 'przedpokoj', n: 'Panel z lameli przy wejściu 100', t: 'wallpanel', w: 100, d: 3, h: 254, mat: 'oak_artisan', mat2: 'black', p: { style: 'slats', slatW: 3, gap: 1.5 } },
  { k: 'shoebench', cat: 'przedpokoj', n: 'Szafka na buty z siedziskiem 100', t: 'shoecab', w: 100, d: 35, h: 48, mat: 'oak_artisan', mat2: 'white' },

  // ---------------- Dywany ----------------
  { k: 'rug120', cat: 'dywany', n: 'Dywan 120×170', t: 'rug', w: 170, d: 120, h: 1.2, mat: 'light_grey', mat2: 'graphite', p: { pattern: 'plain' } },
  { k: 'rug160', cat: 'dywany', n: 'Dywan 160×230 berber', t: 'rug', w: 230, d: 160, h: 1.5, mat: 'cream', mat2: 'black', p: { pattern: 'berber' } },
  { k: 'rug200', cat: 'dywany', n: 'Dywan 200×290 szary', t: 'rug', w: 290, d: 200, h: 1.5, mat: 'grey', mat2: 'graphite', p: { pattern: 'border' } },
  { k: 'rug_geo', cat: 'dywany', n: 'Dywan 160×230 geometryczny', t: 'rug', w: 230, d: 160, h: 1.2, mat: 'light_grey', mat2: 'black', p: { pattern: 'geo' } },
  { k: 'rug_stripe', cat: 'dywany', n: 'Dywan 140×200 paski', t: 'rug', w: 200, d: 140, h: 1.2, mat: 'cream', mat2: 'dark_grey', p: { pattern: 'stripes' } },
  { k: 'rug_shag', cat: 'dywany', n: 'Dywan shaggy 160×230 grafit', t: 'rug', w: 230, d: 160, h: 3, mat: 'graphite', mat2: 'graphite', p: { pattern: 'shaggy' } },
  { k: 'rug_r160', cat: 'dywany', n: 'Dywan okrągły Ø160', t: 'rug', w: 160, d: 160, h: 1.2, mat: 'cream', mat2: 'grey', p: { pattern: 'plain', round: true } },
  { k: 'rug_r200', cat: 'dywany', n: 'Dywan okrągły Ø200', t: 'rug', w: 200, d: 200, h: 1.2, mat: 'light_grey', mat2: 'black', p: { pattern: 'border', round: true } },
  { k: 'rug_bath', cat: 'dywany', n: 'Dywanik łazienkowy 50×80', t: 'rug', w: 80, d: 50, h: 1.2, mat: 'grey', mat2: 'grey', p: { pattern: 'plain' } },

  // ---------------- Dekoracje i światło ----------------
  { k: 'floorlamp', cat: 'dekor', n: 'Lampa podłogowa', t: 'floorlamp', w: 40, d: 40, h: 160, mat: 'white', mat2: 'metal_black' },
  { k: 'floorlamp_arc', cat: 'dekor', n: 'Lampa podłogowa czarna', t: 'floorlamp', w: 35, d: 35, h: 150, mat: 'black', mat2: 'metal_black' },
  { k: 'pendant', cat: 'dekor', n: 'Lampa wisząca czarna Ø40', t: 'pendant', w: 40, d: 40, h: 30, elev: 180, mat: 'black' },
  { k: 'pendant_w', cat: 'dekor', n: 'Lampa wisząca biała Ø50', t: 'pendant', w: 50, d: 50, h: 25, elev: 190, mat: 'white' },
  { k: 'plant_l', cat: 'dekor', n: 'Roślina duża (monstera)', t: 'plant', w: 60, d: 60, h: 150, mat: 'graphite' },
  { k: 'plant_s', cat: 'dekor', n: 'Roślina mała', t: 'plant', w: 30, d: 30, h: 60, mat: 'white' },
  { k: 'picture', cat: 'dekor', n: 'Obraz 70×100', t: 'picture', w: 70, d: 3, h: 100, elev: 120, mat: 'black', p: { art: 0 } },
  { k: 'picture2', cat: 'dekor', n: 'Plakat 50×70 w ramie dąb', t: 'picture', w: 50, d: 3, h: 70, elev: 135, mat: 'oak_artisan', p: { art: 1 } },
  { k: 'mirror', cat: 'dekor', n: 'Lustro podłogowe 60×170', t: 'mirror', w: 60, d: 4, h: 170, elev: 0, mat: 'black', p: {} },
  { k: 'curtain', cat: 'dekor', n: 'Zasłona 150 (do sufitu)', t: 'curtain', w: 150, d: 12, h: 250, elev: 3, mat: 'linen_white', p: { rail: true } },
  { k: 'curtain_g', cat: 'dekor', n: 'Zasłona 150 grafitowa', t: 'curtain', w: 150, d: 12, h: 250, elev: 3, mat: 'fab_graphite', p: { rail: true } },
  { k: 'curtain_b', cat: 'dekor', n: 'Zasłona 150 beżowa', t: 'curtain', w: 150, d: 12, h: 250, elev: 3, mat: 'fab_beige', p: { rail: true } },
  { k: 'blind', cat: 'dekor', n: 'Roleta / plisa 120 (na okno)', t: 'blind', w: 125, d: 4, h: 150, elev: 85, mat: 'linen_white', p: {} },
  { k: 'walllamp', cat: 'dekor', n: 'Kinkiet czarny', t: 'walllamp', w: 18, d: 20, h: 25, elev: 150, mat: 'white', mat2: 'metal_black' },
  { k: 'walllamp_b', cat: 'dekor', n: 'Kinkiet mosiężny (przy łóżku)', t: 'walllamp', w: 15, d: 22, h: 22, elev: 110, mat: 'cream', mat2: 'gold' },
  { k: 'track', cat: 'dekor', n: 'Szynoprzewód 150 + 4 reflektory', t: 'tracklight', w: 150, d: 6, h: 18, elev: 236, mat: 'black', p: { spots: 4 } },
  { k: 'pendant_brass', cat: 'dekor', n: 'Lampa wisząca mosiądz Ø35', t: 'pendant', w: 35, d: 35, h: 28, elev: 180, mat: 'gold' },
  { k: 'plant_tall', cat: 'dekor', n: 'Roślina wysoka (strelicja)', t: 'plant', w: 70, d: 70, h: 190, mat: 'terracotta' },
  { k: 'picture3', cat: 'dekor', n: 'Grafika ciemna 60×90', t: 'picture', w: 60, d: 3, h: 90, elev: 125, mat: 'oak_natural', p: { art: 2 } },
  { k: 'mirror_r80', cat: 'dekor', n: 'Lustro okrągłe Ø80 mosiądz', t: 'mirror', w: 80, d: 3, h: 80, elev: 110, mat: 'gold', p: { round: true } },

  // ---------------- Lamele i beton ----------------
  { k: 'slats_oak', cat: 'sciany', n: 'Lamele dąb artisan 120 cm', t: 'wallpanel', w: 120, d: 3, h: 254, mat: 'oak_artisan', mat2: 'black', p: { style: 'slats', slatW: 3, gap: 1.5 } },
  { k: 'slats_black', cat: 'sciany', n: 'Lamele czarne 120 cm', t: 'wallpanel', w: 120, d: 3, h: 254, mat: 'black', mat2: 'black', p: { style: 'slats', slatW: 3, gap: 1.5 } },
  { k: 'slats_oak_led', cat: 'sciany', n: 'Lamele dąb za TV z LED 200', t: 'wallpanel', w: 200, d: 3, h: 254, mat: 'oak_artisan', mat2: 'black', p: { style: 'slats', slatW: 3, gap: 1.5, led: true } },
  { k: 'slats_grey', cat: 'sciany', n: 'Lamele grafitowe 80 cm', t: 'wallpanel', w: 80, d: 3, h: 254, mat: 'graphite', mat2: 'black', p: { style: 'slats', slatW: 4, gap: 2 } },
  { k: 'concrete_p', cat: 'sciany', n: 'Panel beton dekoracyjny 120', t: 'wallpanel', w: 120, d: 2, h: 254, mat: 'concrete', mat2: 'concrete', p: { style: 'flat' } },
  { k: 'concrete_p240', cat: 'sciany', n: 'Ściana beton dekoracyjny 240', t: 'wallpanel', w: 240, d: 2, h: 254, mat: 'concrete', mat2: 'concrete', p: { style: 'flat' } },
  { k: 'marble_p', cat: 'sciany', n: 'Panel spiek marmur 120', t: 'wallpanel', w: 120, d: 2, h: 254, mat: 'marble_white', mat2: 'marble_white', p: { style: 'flat' } },
  { k: 'stone_p', cat: 'sciany', n: 'Panel spiek czarny 120', t: 'wallpanel', w: 120, d: 2, h: 254, mat: 'stone_black', mat2: 'stone_black', p: { style: 'flat' } },
  { k: 'panel_paint', cat: 'sciany', n: 'Pas farby grafit (akcent) 100', t: 'wallpanel', w: 100, d: 0.5, h: 254, mat: 'graphite', mat2: 'graphite', p: { style: 'flat' } },
  { k: 'slats_walnut', cat: 'sciany', n: 'Lamele orzech 120 cm', t: 'wallpanel', w: 120, d: 3, h: 254, mat: 'walnut', mat2: 'black', p: { style: 'slats', slatW: 3, gap: 1.5 } },
  { k: 'slats_white', cat: 'sciany', n: 'Lamele białe 120 cm', t: 'wallpanel', w: 120, d: 3, h: 254, mat: 'white', mat2: 'white', p: { style: 'slats', slatW: 3, gap: 1.5 } },
  { k: 'slats_woak', cat: 'sciany', n: 'Lamele dąb bielony 160 cm', t: 'wallpanel', w: 160, d: 3, h: 254, mat: 'oak_white', mat2: 'light_grey', p: { style: 'slats', slatW: 3, gap: 1.5 } },
  { k: 'slats_divider', cat: 'sciany', n: 'Ścianka ażurowa z lameli 120 (wolnostojąca)', t: 'wallpanel', w: 120, d: 6, h: 254, mat: 'oak_artisan', mat2: 'black', p: { style: 'slats', slatW: 4, gap: 4, back: false } },
  { k: 'slats_divider_b', cat: 'sciany', n: 'Ścianka ażurowa czarna 90', t: 'wallpanel', w: 90, d: 6, h: 254, mat: 'black', mat2: 'black', p: { style: 'slats', slatW: 4, gap: 4, back: false } },
  { k: 'concrete_dark_p', cat: 'sciany', n: 'Panel beton ciemny 120', t: 'wallpanel', w: 120, d: 2, h: 254, mat: 'concrete_dark', mat2: 'concrete_dark', p: { style: 'flat' } },
  { k: 'trav_p', cat: 'sciany', n: 'Panel spiek trawertyn 120', t: 'wallpanel', w: 120, d: 2, h: 254, mat: 'travertine', mat2: 'travertine', p: { style: 'flat' } },
  { k: 'uph_panel', cat: 'sciany', n: 'Panel tapicerowany za łóżkiem 200×120', t: 'wallpanel', w: 200, d: 5, h: 120, elev: 40, mat: 'fab_beige', mat2: 'fab_beige', p: { style: 'uph', slatW: 25 } },
  { k: 'uph_panel_g', cat: 'sciany', n: 'Panel tapicerowany grafit 180×110', t: 'wallpanel', w: 180, d: 5, h: 110, elev: 45, mat: 'velvet_grey', mat2: 'velvet_grey', p: { style: 'uph', slatW: 30 } },

  // ---------------- Balkon ----------------
  { k: 'balc_table', cat: 'balkon', n: 'Stolik balkonowy Ø60', t: 'table', w: 60, d: 60, h: 72, mat: 'metal_black', mat2: 'metal_black', p: { round: true } },
  { k: 'balc_chair', cat: 'balkon', n: 'Krzesło balkonowe', t: 'chair', w: 46, d: 50, h: 80, mat: 'metal_black', mat2: 'metal_black' },
  { k: 'balc_chair_r', cat: 'balkon', n: 'Fotel balkonowy rattan', t: 'armchair', w: 68, d: 70, h: 72, mat: 'rattan', mat2: 'metal_black' },
  { k: 'balc_bench', cat: 'balkon', n: 'Ławka balkonowa 120', t: 'bench', w: 120, d: 40, h: 45, mat: 'oak_natural', mat2: 'metal_black' },
  { k: 'balc_lounger', cat: 'balkon', n: 'Leżak 60×160', t: 'box', w: 60, d: 160, h: 35, mat: 'fab_light' },
  { k: 'balc_planter', cat: 'balkon', n: 'Donica z trawami 80×30', t: 'plant', w: 80, d: 30, h: 90, mat: 'graphite' },
  { k: 'balc_rug', cat: 'balkon', n: 'Dywan zewnętrzny 120×180', t: 'rug', w: 180, d: 120, h: 1, mat: 'greige', mat2: 'black', p: { pattern: 'stripes' } },
  { k: 'balc_deck', cat: 'balkon', n: 'Deski tarasowe (strefa)', t: 'floorzone', w: 300, d: 120, h: 0.3, p: { floor: 'walnut_planks' } },

  // ---------------- Własne ----------------
  { k: 'box', cat: 'inne', n: 'Prostokąt (własny)', t: 'box', w: 100, d: 50, h: 75, mat: 'light_grey' },
  { k: 'boxtall', cat: 'inne', n: 'Prostokąt wysoki (własny)', t: 'box', w: 60, d: 60, h: 200, mat: 'white' },
  { k: 'cyl', cat: 'inne', n: 'Okrąg (własny)', t: 'cylinder', w: 60, d: 60, h: 75, mat: 'grey' },
  { k: 'partition', cat: 'inne', n: 'Ścianka / przegroda', t: 'partition', w: 120, d: 10, h: 254, mat: 'white' },
  { k: 'zone', cat: 'inne', n: 'Strefa podłogi (np. płytki)', t: 'floorzone', w: 200, d: 120, h: 0.3, p: { floor: 'tiles_light' } },
];

// Gotowe zestawy – kilka elementów naraz (pozycje względem punktu wstawienia, rot zestawu = 0)
export const SETS = [
  {
    k: 'set_dining4',
    cat: 'zestawy',
    n: 'Jadalnia: stół 140 + 4 krzesła',
    items: [
      { k: 'table140', x: 0, y: 0 },
      { k: 'chair_b', x: -35, y: -55, rot: 0 },
      { k: 'chair_b', x: 35, y: -55, rot: 0 },
      { k: 'chair_b', x: -35, y: 55, rot: 180 },
      { k: 'chair_b', x: 35, y: 55, rot: 180 },
    ],
  },
  {
    k: 'set_dining2',
    cat: 'zestawy',
    n: 'Jadalnia: stół Ø90 + 2 krzesła',
    items: [
      { k: 'table_r90w', x: 0, y: 0 },
      { k: 'chair_boucle', x: 0, y: -58, rot: 0 },
      { k: 'chair_boucle', x: 0, y: 58, rot: 180 },
    ],
  },
  {
    k: 'set_bed160',
    cat: 'zestawy',
    n: 'Sypialnia: łóżko 160 + 2 szafki nocne',
    items: [
      { k: 'bed160', x: 0, y: 0 },
      { k: 'night', x: -110, y: -86 },
      { k: 'night', x: 110, y: -86 },
    ],
  },
  {
    k: 'set_tv65',
    cat: 'zestawy',
    n: 'Ściana TV: lamele + RTV 200 + TV 65"',
    items: [
      { k: 'slats_oak_led', x: 0, y: -18.5 },
      { k: 'rtv200', x: 0, y: 4 },
      { k: 'tv65w', x: 0, y: -15 },
    ],
  },
  {
    k: 'set_tv75',
    cat: 'zestawy',
    n: 'Ściana TV: beton + RTV 240 + TV 75"',
    items: [
      { k: 'concrete_p240', x: 0, y: -19 },
      { k: 'rtv240h', x: 0, y: 2 },
      { k: 'tv75w', x: 0, y: -16 },
    ],
  },
  {
    k: 'set_lounge',
    cat: 'zestawy',
    n: 'Salon: narożnik + stolik w narożniku + dywan',
    items: [
      { k: 'rug200', x: -5, y: 35 },
      { k: 'cornerR', x: 0, y: 0 },
      { k: 'coffee_oak', x: -45, y: 60 },
    ],
  },
  {
    k: 'set_loungeU',
    cat: 'zestawy',
    n: 'Salon: narożnik U owinięty wokół stolika',
    items: [
      { k: 'rug200', x: 0, y: 30 },
      { k: 'cornerU', x: 0, y: 0 },
      { k: 'coffee_round', x: 0, y: 45 },
    ],
  },
  {
    k: 'set_bed_slats',
    cat: 'zestawy',
    n: 'Sypialnia: łóżko 160 + lamele za zagłówkiem + kinkiety',
    items: [
      { k: 'slats_black', x: 0, y: -109, o: { w: 240, name: 'Lamele czarne 240' } },
      { k: 'bed160', x: 0, y: 0 },
      { k: 'night', x: -110, y: -86 },
      { k: 'night', x: 110, y: -86 },
      { k: 'walllamp_b', x: -110, y: -96.5 },
      { k: 'walllamp_b', x: 110, y: -96.5 },
    ],
  },
  {
    k: 'set_hall',
    cat: 'zestawy',
    n: 'Przedpokój: ławka na buty + lustro + wieszak',
    items: [
      { k: 'shoebench', x: 0, y: 0 },
      { k: 'hallmirror', x: 0, y: -19 },
      { k: 'coatrack', x: 82, y: 0 },
    ],
  },
  {
    k: 'set_divider',
    cat: 'zestawy',
    n: 'Strefa wejścia: ażurowa ścianka z lamel + wieszak',
    items: [
      { k: 'slats_divider', x: 0, y: 0 },
      { k: 'coatrack', x: 0, y: 45 },
    ],
  },
  {
    k: 'set_office',
    cat: 'zestawy',
    n: 'Kącik do pracy: biurko 120 + krzesło + półka',
    items: [
      { k: 'desk120', x: 0, y: 0 },
      { k: 'officechair', x: 0, y: 45, rot: 180 },
      { k: 'wallshelf', x: 0, y: -19, o: { w: 100 } },
    ],
  },
  {
    k: 'set_balcony',
    cat: 'zestawy',
    n: 'Balkon: stolik + 2 krzesła + donica',
    items: [
      { k: 'balc_table', x: 0, y: 0 },
      { k: 'balc_chair', x: -45, y: 0, rot: 270 },
      { k: 'balc_chair', x: 45, y: 0, rot: 90 },
      { k: 'balc_planter', x: 0, y: 55 },
    ],
  },
  {
    k: 'set_kitchen',
    cat: 'zestawy',
    n: 'Kuchnia: ciąg 240 (dolne + górne)',
    items: [
      { k: 'kb60', x: -90, y: 0 },
      { k: 'kbdw60', x: -30, y: 0 },
      { k: 'kbcook', x: 30, y: 0 },
      { k: 'kb60', x: 90, y: 0 },
      { k: 'kw60', x: -90, y: -12.5 },
      { k: 'kw60', x: -30, y: -12.5 },
      { k: 'hood', x: 30, y: -5 },
      { k: 'kw60', x: 90, y: -12.5 },
    ],
  },
];

export function findTemplate(k) {
  return CATALOG.find((c) => c.k === k);
}

// Tworzy obiekt elementu z szablonu
export function itemFromTemplate(tpl, x, y, rot = 0) {
  return {
    type: tpl.t,
    tpl: tpl.k,
    name: tpl.n,
    x,
    y,
    w: tpl.w,
    d: tpl.d,
    h: tpl.h,
    elev: tpl.elev || 0,
    rot,
    mat: tpl.mat || 'grey',
    mat2: tpl.mat2 || tpl.mat || 'grey',
    params: { ...(tpl.p || {}) },
    price: 0,
  };
}

// Wymiary narożnika (wspólne dla 2D, 3D i kolizji). Układ lokalny przed odbiciem strony:
// część główna wzdłuż tyłu (oparcie po stronie -Y), bok wzdłuż lewej krawędzi, w kształcie U także bok prawy.
export function cornerDims(it) {
  const p = it.params || {};
  const U = p.shape === 'U';
  const w = it.w, d = it.d;
  const md = Math.max(40, Math.min(p.md || 95, d - 20));
  const cw = Math.max(40, Math.min(p.cw || 95, w - (U ? 100 : 40)));
  const cw2 = U ? Math.max(40, Math.min(p.cw2 || cw, w - cw - 40)) : 0;
  const rd = U ? Math.max(md + 20, Math.min(p.rd || d, d)) : 0;
  return { U, w, d, md, cw, cw2, rd, mirror: p.side === 'R' };
}
// Prostokąty zajmowane przez element w układzie lokalnym [{x0,y0,x1,y1}] – narożnik to 2–3 prostokąty,
// dzięki czemu stolik może stać w „zatoce” narożnika bez kolizji.
export function footprintRects(it) {
  const hw = it.w / 2, hd = it.d / 2;
  if (it.type !== 'corner') return [{ x0: -hw, y0: -hd, x1: hw, y1: hd }];
  const c = cornerDims(it);
  const rects = [
    { x0: -hw, y0: -hd, x1: hw, y1: -hd + c.md },
    { x0: -hw, y0: -hd + c.md, x1: -hw + c.cw, y1: hd },
  ];
  if (c.U) rects.push({ x0: hw - c.cw2, y0: -hd + c.md, x1: hw, y1: -hd + c.rd });
  if (c.mirror) for (const r of rects) [r.x0, r.x1] = [-r.x1, -r.x0];
  return rects;
}
// Wielokąty (świat) zajmowane przez element
export function footprintPolys(it) {
  return footprintRects(it).map((r) => [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]].map(([lx, ly]) => toWorld(lx, ly, it.x, it.y, it.rot || 0)));
}
// Obrys (wielokąt lokalny) narożnika – do rysowania
export function cornerOutline(it) {
  const c = cornerDims(it);
  const hw = it.w / 2, hd = it.d / 2;
  let pts = c.U
    ? [[-hw, -hd], [hw, -hd], [hw, -hd + c.rd], [hw - c.cw2, -hd + c.rd], [hw - c.cw2, -hd + c.md], [-hw + c.cw, -hd + c.md], [-hw + c.cw, hd], [-hw, hd]]
    : [[-hw, -hd], [hw, -hd], [hw, -hd + c.md], [-hw + c.cw, -hd + c.md], [-hw + c.cw, hd], [-hw, hd]];
  if (c.mirror) pts = pts.map(([x, y]) => [-x, y]);
  return pts;
}

// Obrys dywanika w kształcie skóry; w = dłuższy bok. Połowa szerokości w kolejnych miejscach długości, wygładzona.
const SKIN = [0.3, 0.62, 0.84, 0.97, 0.93, 0.84, 0.82, 0.9, 1, 0.98, 0.93, 0.99, 0.86, 0.5];
export function skinOutline(w, d, n = 40) {
  const half = (t) => {
    const x = t * (SKIN.length - 1), i = Math.min(SKIN.length - 2, Math.floor(x)), f = (1 - Math.cos((x - i) * Math.PI)) / 2;
    return SKIN[i] * (1 - f) + SKIN[i + 1] * f;
  };
  const side = (s) => Array.from({ length: n }, (_, i) => [(i / (n - 1) - 0.5) * w, (s * half(i / (n - 1)) * d) / 2]);
  return [...side(-1), ...side(1).reverse()];
}

export function typeLayer(type) {
  return (TYPES[type] && TYPES[type].layer) || 'floor';
}
export function isRound(it) {
  const T = TYPES[it.type];
  return !!((T && T.round) || (it.params && it.params.round && ['coffeetable', 'table', 'rug', 'mirror'].includes(it.type)));
}
