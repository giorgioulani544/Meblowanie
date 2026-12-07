// Katalog szablonów mebli i elementów wyposażenia.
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
      { k: 'side', label: 'Strona rogu', type: 'select', options: [['L', 'Lewa'], ['R', 'Prawa']] },
      { k: 'cw', label: 'Szer. boku (cm)', type: 'number' },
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
      { k: 'inch', label: 'Przekątna', type: 'select', options: [[55, '55"'], [65, '65"'], [75, '75"'], [85, '85"']] },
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
  curtain: { label: 'Zasłona', slots: [['mat', 'Tkanina']], params: [yesNo('rail', 'Szyna sufitowa')], layer: 'wall' },
  wallpanel: {
    label: 'Panel ścienny',
    slots: [['mat', 'Lamele / okładzina'], ['mat2', 'Tło (filc)']],
    params: [{ k: 'style', label: 'Rodzaj', type: 'select', options: [['slats', 'Lamele'], ['flat', 'Płyta (beton/kamień)']] }, { k: 'slatW', label: 'Szer. lameli (cm)', type: 'number' }, { k: 'gap', label: 'Odstęp (cm)', type: 'number' }, yesNo('led', 'Podświetlenie LED')],
    layer: 'wall',
  },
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

// Skróty materiałów
const fab = 'fab_grey';

export const CATALOG = [
  // ---------------- Salon ----------------
  { k: 'sofa3', cat: 'salon', n: 'Sofa 3-osobowa', t: 'sofa', w: 220, d: 95, h: 85, mat: 'fab_grey', mat2: 'metal_black', p: { seats: 3, arms: true } },
  { k: 'sofa3d', cat: 'salon', n: 'Sofa 3-os. grafitowa', t: 'sofa', w: 230, d: 100, h: 80, mat: 'fab_graphite', mat2: 'oak_artisan', p: { seats: 3, arms: true } },
  { k: 'sofa2', cat: 'salon', n: 'Sofa 2-osobowa', t: 'sofa', w: 175, d: 90, h: 82, mat: 'fab_light', mat2: 'metal_black', p: { seats: 2, arms: true } },
  { k: 'sofa_boucle', cat: 'salon', n: 'Sofa bouclé 200', t: 'sofa', w: 200, d: 95, h: 78, mat: 'boucle', mat2: 'oak_artisan', p: { seats: 2, arms: true } },
  { k: 'cornerL', cat: 'salon', n: 'Narożnik lewy 270×175', t: 'corner', w: 270, d: 175, h: 85, mat: 'fab_grey', mat2: 'metal_black', p: { side: 'L', cw: 95 } },
  { k: 'cornerR', cat: 'salon', n: 'Narożnik prawy 270×175', t: 'corner', w: 270, d: 175, h: 85, mat: 'fab_grey', mat2: 'metal_black', p: { side: 'R', cw: 95 } },
  { k: 'cornerXL', cat: 'salon', n: 'Narożnik duży 300×200', t: 'corner', w: 300, d: 200, h: 88, mat: 'fab_graphite', mat2: 'metal_black', p: { side: 'L', cw: 100 } },
  { k: 'cornerS', cat: 'salon', n: 'Narożnik mały 240×160', t: 'corner', w: 240, d: 160, h: 82, mat: 'fab_light', mat2: 'metal_black', p: { side: 'R', cw: 90 } },
  { k: 'armchair', cat: 'salon', n: 'Fotel', t: 'armchair', w: 80, d: 85, h: 80, mat: 'boucle', mat2: 'oak_artisan' },
  { k: 'armchair_b', cat: 'salon', n: 'Fotel skórzany czarny', t: 'armchair', w: 85, d: 88, h: 78, mat: 'leather_black', mat2: 'metal_black' },
  { k: 'pouf', cat: 'salon', n: 'Pufa Ø50', t: 'pouf', w: 50, d: 50, h: 42, mat: 'fab_graphite' },
  { k: 'coffee_oak', cat: 'salon', n: 'Stolik kawowy dąb artisan 120×60', t: 'coffeetable', w: 120, d: 60, h: 40, mat: 'oak_artisan', mat2: 'metal_black', p: { round: false, shelf: true } },
  { k: 'coffee_round', cat: 'salon', n: 'Stolik okrągły dąb Ø80', t: 'coffeetable', w: 80, d: 80, h: 38, mat: 'oak_artisan', mat2: 'metal_black', p: { round: true } },
  { k: 'coffee_black', cat: 'salon', n: 'Stolik kawowy czarny 100×55', t: 'coffeetable', w: 100, d: 55, h: 35, mat: 'black', mat2: 'black', p: { round: false } },
  { k: 'side_oak', cat: 'salon', n: 'Stolik boczny Ø45', t: 'coffeetable', w: 45, d: 45, h: 50, mat: 'oak_artisan', mat2: 'metal_black', p: { round: true } },
  { k: 'shelf', cat: 'salon', n: 'Regał 80×35×180', t: 'shelf', w: 80, d: 35, h: 180, mat: 'oak_artisan', mat2: 'metal_black', p: { levels: 5, decor: true } },
  { k: 'shelf_w', cat: 'salon', n: 'Regał biały 100×35×200', t: 'shelf', w: 100, d: 35, h: 200, mat: 'white', mat2: 'white', p: { levels: 6, decor: true } },
  { k: 'dresser150', cat: 'salon', n: 'Komoda 150×45', t: 'dresser', w: 150, d: 45, h: 80, mat: 'black', mat2: 'oak_artisan', p: { cols: 3, rows: 1, legs: true } },
  { k: 'wallshelf', cat: 'salon', n: 'Półka wisząca 120', t: 'wallshelf', w: 120, d: 22, h: 4, elev: 140, mat: 'oak_artisan' },
  { k: 'desk120', cat: 'salon', n: 'Biurko 120×60', t: 'desk', w: 120, d: 60, h: 75, mat: 'oak_artisan', mat2: 'metal_black' },
  { k: 'officechair', cat: 'salon', n: 'Krzesło biurowe', t: 'officechair', w: 62, d: 62, h: 110, mat: 'black' },

  // ---------------- TV ----------------
  { k: 'tv65w', cat: 'tv', n: 'TV 65" na ścianie', t: 'tv', w: 145, d: 4, h: 84, elev: 78, mat: 'black', p: { inch: 65, stand: false, on: true } },
  { k: 'tv75w', cat: 'tv', n: 'TV 75" na ścianie', t: 'tv', w: 168, d: 4, h: 97, elev: 70, mat: 'black', p: { inch: 75, stand: false, on: true } },
  { k: 'tv65s', cat: 'tv', n: 'TV 65" na nóżkach', t: 'tv', w: 145, d: 30, h: 90, elev: 50, mat: 'black', p: { inch: 65, stand: true, on: true } },
  { k: 'tv75s', cat: 'tv', n: 'TV 75" na nóżkach', t: 'tv', w: 168, d: 35, h: 103, elev: 50, mat: 'black', p: { inch: 75, stand: true, on: true } },
  { k: 'rtv160', cat: 'tv', n: 'Szafka RTV 160 biała/dąb', t: 'tvstand', w: 160, d: 40, h: 50, mat: 'oak_artisan', mat2: 'white', p: { legs: true, fronts: 3 } },
  { k: 'rtv180h', cat: 'tv', n: 'Szafka RTV 180 wisząca czarna', t: 'tvstand', w: 180, d: 40, h: 35, elev: 25, mat: 'black', mat2: 'black', p: { legs: false, fronts: 3 } },
  { k: 'rtv200', cat: 'tv', n: 'Szafka RTV 200 grafit/dąb', t: 'tvstand', w: 200, d: 42, h: 45, mat: 'oak_artisan', mat2: 'graphite', p: { legs: true, fronts: 4 } },
  { k: 'rtv240h', cat: 'tv', n: 'Szafka RTV 240 wisząca biała', t: 'tvstand', w: 240, d: 40, h: 32, elev: 30, mat: 'white', mat2: 'white', p: { legs: false, fronts: 4 } },
  { k: 'soundbar', cat: 'tv', n: 'Soundbar', t: 'box', w: 100, d: 12, h: 7, elev: 52, mat: 'black' },

  // ---------------- Sypialnia ----------------
  { k: 'bed140', cat: 'sypialnia', n: 'Łóżko 140×200', t: 'bed', w: 152, d: 212, h: 100, mat: 'fab_graphite', mat2: 'linen_white', p: { mw: 140 } },
  { k: 'bed160', cat: 'sypialnia', n: 'Łóżko 160×200', t: 'bed', w: 172, d: 214, h: 105, mat: 'fab_grey', mat2: 'linen_white', p: { mw: 160 } },
  { k: 'bed180', cat: 'sypialnia', n: 'Łóżko 180×200', t: 'bed', w: 192, d: 214, h: 110, mat: 'fab_light', mat2: 'linen_grey', p: { mw: 180 } },
  { k: 'bed160b', cat: 'sypialnia', n: 'Łóżko 160 z pojemnikiem, czarne', t: 'bed', w: 176, d: 216, h: 110, mat: 'velvet_grey', mat2: 'linen_white', p: { mw: 160, storage: true } },
  { k: 'night', cat: 'sypialnia', n: 'Szafka nocna 45×40', t: 'nightstand', w: 45, d: 40, h: 50, mat: 'black', mat2: 'oak_artisan', p: {} },
  { k: 'night_h', cat: 'sypialnia', n: 'Szafka nocna wisząca', t: 'nightstand', w: 40, d: 32, h: 18, elev: 40, mat: 'oak_artisan', mat2: 'white', p: { hanging: true } },
  { k: 'ward100', cat: 'sypialnia', n: 'Szafa 2-drzwiowa 100', t: 'wardrobe', w: 100, d: 60, h: 220, mat: 'white', mat2: 'white', p: { doors: 2 } },
  { k: 'ward150', cat: 'sypialnia', n: 'Szafa 3-drzwiowa 150', t: 'wardrobe', w: 150, d: 60, h: 220, mat: 'white', mat2: 'oak_artisan', p: { doors: 3 } },
  { k: 'ward200s', cat: 'sypialnia', n: 'Szafa przesuwna 200', t: 'wardrobe', w: 200, d: 65, h: 240, mat: 'white', mat2: 'black', p: { doors: 2, sliding: true } },
  { k: 'ward250s', cat: 'sypialnia', n: 'Szafa przesuwna 250 do sufitu', t: 'wardrobe', w: 250, d: 65, h: 263, mat: 'white', mat2: 'white', p: { doors: 3, sliding: true, mirror: true } },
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

  // ---------------- Łazienka ----------------
  { k: 'washer', cat: 'lazienka', n: 'Pralka 60×60', t: 'washer', w: 60, d: 60, h: 85, mat: 'white' },
  { k: 'washer_s', cat: 'lazienka', n: 'Pralka slim 60×45', t: 'washer', w: 60, d: 45, h: 85, mat: 'white' },
  { k: 'bvanity', cat: 'lazienka', n: 'Szafka podumywalkowa 60', t: 'dresser', w: 60, d: 45, h: 45, elev: 35, mat: 'oak_artisan', mat2: 'oak_artisan', p: { cols: 1, rows: 2, legs: false } },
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
  { k: 'curtain', cat: 'dekor', n: 'Zasłona 150 (do sufitu)', t: 'curtain', w: 150, d: 12, h: 260, elev: 3, mat: 'linen_white', p: { rail: true } },
  { k: 'curtain_g', cat: 'dekor', n: 'Zasłona 150 grafitowa', t: 'curtain', w: 150, d: 12, h: 260, elev: 3, mat: 'fab_graphite', p: { rail: true } },

  // ---------------- Lamele i beton ----------------
  { k: 'slats_oak', cat: 'sciany', n: 'Lamele dąb artisan 120 cm', t: 'wallpanel', w: 120, d: 3, h: 265, mat: 'oak_artisan', mat2: 'black', p: { style: 'slats', slatW: 3, gap: 1.5 } },
  { k: 'slats_black', cat: 'sciany', n: 'Lamele czarne 120 cm', t: 'wallpanel', w: 120, d: 3, h: 265, mat: 'black', mat2: 'black', p: { style: 'slats', slatW: 3, gap: 1.5 } },
  { k: 'slats_oak_led', cat: 'sciany', n: 'Lamele dąb za TV z LED 200', t: 'wallpanel', w: 200, d: 3, h: 265, mat: 'oak_artisan', mat2: 'black', p: { style: 'slats', slatW: 3, gap: 1.5, led: true } },
  { k: 'slats_grey', cat: 'sciany', n: 'Lamele grafitowe 80 cm', t: 'wallpanel', w: 80, d: 3, h: 265, mat: 'graphite', mat2: 'black', p: { style: 'slats', slatW: 4, gap: 2 } },
  { k: 'concrete_p', cat: 'sciany', n: 'Panel beton dekoracyjny 120', t: 'wallpanel', w: 120, d: 2, h: 265, mat: 'concrete', mat2: 'concrete', p: { style: 'flat' } },
  { k: 'concrete_p240', cat: 'sciany', n: 'Ściana beton dekoracyjny 240', t: 'wallpanel', w: 240, d: 2, h: 265, mat: 'concrete', mat2: 'concrete', p: { style: 'flat' } },
  { k: 'marble_p', cat: 'sciany', n: 'Panel spiek marmur 120', t: 'wallpanel', w: 120, d: 2, h: 265, mat: 'marble_white', mat2: 'marble_white', p: { style: 'flat' } },
  { k: 'stone_p', cat: 'sciany', n: 'Panel spiek czarny 120', t: 'wallpanel', w: 120, d: 2, h: 265, mat: 'stone_black', mat2: 'stone_black', p: { style: 'flat' } },
  { k: 'panel_paint', cat: 'sciany', n: 'Pas farby grafit (akcent) 100', t: 'wallpanel', w: 100, d: 0.5, h: 265, mat: 'graphite', mat2: 'graphite', p: { style: 'flat' } },

  // ---------------- Własne ----------------
  { k: 'box', cat: 'inne', n: 'Prostokąt (własny)', t: 'box', w: 100, d: 50, h: 75, mat: 'light_grey' },
  { k: 'boxtall', cat: 'inne', n: 'Prostokąt wysoki (własny)', t: 'box', w: 60, d: 60, h: 200, mat: 'white' },
  { k: 'cyl', cat: 'inne', n: 'Okrąg (własny)', t: 'cylinder', w: 60, d: 60, h: 75, mat: 'grey' },
  { k: 'partition', cat: 'inne', n: 'Ścianka / przegroda', t: 'partition', w: 120, d: 10, h: 265, mat: 'white' },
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
      { k: 'chair_b', x: -35, y: -55, rot: 180 },
      { k: 'chair_b', x: 35, y: -55, rot: 180 },
      { k: 'chair_b', x: -35, y: 55, rot: 0 },
      { k: 'chair_b', x: 35, y: 55, rot: 0 },
    ],
  },
  {
    k: 'set_dining2',
    cat: 'zestawy',
    n: 'Jadalnia: stół Ø90 + 2 krzesła',
    items: [
      { k: 'table_r90w', x: 0, y: 0 },
      { k: 'chair_boucle', x: 0, y: -58, rot: 180 },
      { k: 'chair_boucle', x: 0, y: 58, rot: 0 },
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
    n: 'Salon: narożnik + dywan + stolik',
    items: [
      { k: 'rug200', x: 10, y: 30 },
      { k: 'cornerR', x: 0, y: 0 },
      { k: 'coffee_oak', x: -20, y: 135 },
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

export function typeLayer(type) {
  return (TYPES[type] && TYPES[type].layer) || 'floor';
}
export function isRound(it) {
  const T = TYPES[it.type];
  return !!((T && T.round) || (it.params && it.params.round && ['coffeetable', 'table', 'rug', 'mirror'].includes(it.type)));
}
