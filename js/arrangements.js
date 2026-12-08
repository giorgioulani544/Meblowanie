// Gotowe aranżacje: kilka planów rozmieszczenia mebli dla każdego mieszkania × palety
// (ściany, ściany akcentowe, podłogi, łazienka, stolarka, kolory mebli i kuchni).
// Każda aranżacja = plan + paleta. Z galerii można utworzyć z niej nowy projekt albo
// nałożyć samą paletę (ściany, podłogi, kuchnia, szafy) na bieżący projekt.

import { findTemplate, itemFromTemplate } from './catalog.js';
import { LAYOUTS } from './layouts.js';
import { computeFaces } from './faces.js';
import { FINISHES, FLOORS, MATS } from './materials.js';

// ------------------------------------------------------------------ palety
// m – role materiałów: sofa/leg (tapicerka, nogi), wood/metal (stoliki, stół, RTV),
// front/top/upper (kuchnia: fronty dolne, blat, fronty górne), ward/ward2 (szafy: korpus, fronty),
// bed/linen, night (szafki nocne), chair/arm (szablony krzeseł i fotela), rug [tło, wzór, wzór dywanu],
// curtain, pendant, lamp, plant, fridge (szablon lodówki), mirror (lustro w łazience), balc (zestaw balkonowy).
export const PALETTES = {
  skandi: {
    n: 'Jasny skandynawski',
    d: 'Biel, dąb bielony i lamele w jasnym dębie. Dużo światła, len i rattan.',
    walls: 'paint_white', floor: 'white_oak_planks', bath: 'tiles_white', bathFloor: 'terrazzo',
    tvWall: 'slats_white_oak', bedWall: 'slats_white_oak', sofaWall: null,
    set: { doorColor: 'white', frameColor: 'white', skirting: 'white', ceilingColor: '#f6f5f2' },
    m: { sofa: 'fab_light', leg: 'oak_natural', wood: 'oak_white', metal: 'white', rtv2: 'white', front: 'white', top: 'oak_white', upper: 'white', ward: 'white', ward2: 'white', bed: 'fab_light', linen: 'linen_white', night: ['white', 'oak_white'], chair: 'chair_wood', arm: 'armchair_rattan', rug: ['cream', 'light_grey', 'berber'], curtain: 'linen_white', pendant: 'pendant_w', lamp: 'floorlamp', plant: 'plant_l', fridge: 'ktallfridge', mirror: 'bmirror_r', balc: 'lounge' },
  },
  warm: {
    n: 'Ciepła biel + dąb artisan',
    d: 'Złamana biel, deska dąb artisan, lamele dębowe na czarnym filcu za TV, beżowa sofa.',
    walls: 'paint_warm', floor: 'oak_artisan_planks', bath: 'tiles_beige', bathFloor: 'tiles_beige',
    tvWall: 'slats_oak', bedWall: 'paint_beige', sofaWall: null,
    set: { doorColor: 'white', frameColor: 'graphite', skirting: 'white', ceilingColor: '#f4f2ee' },
    m: { sofa: 'fab_beige', leg: 'oak_artisan', wood: 'oak_artisan', metal: 'metal_black', rtv2: 'white', front: 'white', top: 'oak_artisan', upper: 'white', ward: 'white', ward2: 'oak_artisan', bed: 'fab_beige', linen: 'linen_white', night: ['white', 'oak_artisan'], chair: 'chair_boucle', arm: 'armchair', rug: ['cream', 'dark_grey', 'berber'], curtain: 'linen_white', pendant: 'pendant', lamp: 'floorlamp', plant: 'plant_l', fridge: 'ktallfridge', mirror: 'bmirror_led', balc: 'bistro' },
  },
  graphite_oak: {
    n: 'Grafit + dąb (lamele z LED)',
    d: 'Jasnoszare ściany, grafitowa ściana za sofą i w sypialni, lamele dębowe z LED za TV, grafitowa kuchnia z dębowym blatem.',
    walls: 'paint_light_grey', floor: 'oak_artisan_planks', bath: 'tiles_graphite', bathFloor: 'tiles_grey',
    tvWall: 'slats_oak', bedWall: 'paint_graphite', sofaWall: 'paint_graphite',
    set: { doorColor: 'graphite', frameColor: 'graphite', skirting: 'graphite', ceilingColor: '#f4f4f2' },
    m: { sofa: 'fab_light', leg: 'metal_black', wood: 'oak_artisan', metal: 'metal_black', rtv2: 'graphite', front: 'graphite', top: 'oak_artisan', upper: 'graphite', ward: 'white', ward2: 'graphite', bed: 'fab_grey', linen: 'linen_white', night: ['black', 'oak_artisan'], chair: 'chair_b', arm: 'armchair_b', rug: ['grey', 'graphite', 'geo'], curtain: 'fab_graphite', pendant: 'pendant', lamp: 'floorlamp_arc', plant: 'plant_l', fridge: 'ktallfridge', mirror: 'bmirror', balc: 'bistro' },
  },
  industrial: {
    n: 'Industrialny beton',
    d: 'Płyty betonu dekoracyjnego za sofą, ciemny beton za TV, mikrocement na podłodze, czarna kuchnia i koniakowa skóra.',
    walls: 'paint_white', floor: 'microcement', bath: 'concrete', bathFloor: 'tiles_concrete',
    tvWall: 'concrete_dark', bedWall: 'brick_white', sofaWall: 'concrete_panels',
    set: { doorColor: 'black', frameColor: 'black', skirting: 'black', ceilingColor: '#f1f1ef' },
    m: { sofa: 'fab_graphite', leg: 'metal_black', wood: 'oak_artisan', metal: 'metal_black', rtv2: 'black', front: 'black', top: 'oak_artisan', upper: 'black', ward: 'black', ward2: 'black', bed: 'fab_graphite', linen: 'linen_grey', night: ['black', 'black'], chair: 'chair_b', arm: 'armchair_cognac', rug: ['dark_grey', 'black', 'geo'], curtain: 'fab_graphite', pendant: 'pendant', lamp: 'floorlamp_arc', plant: 'plant_tall', fridge: 'fridge_b', mirror: 'bmirror', balc: 'bistro' },
  },
  moody: {
    n: 'Butelkowa zieleń + orzech',
    d: 'Ciepłe greige, ściana w butelkowej zieleni, lamele orzechowe, jodełka wędzona i mosiężne dodatki.',
    walls: 'paint_greige', floor: 'herringbone_dark', bath: 'tiles_zellige_green', bathFloor: 'terrazzo',
    tvWall: 'slats_walnut', bedWall: 'paint_green', sofaWall: 'paint_green',
    set: { doorColor: 'graphite', frameColor: 'graphite', skirting: 'graphite', ceilingColor: '#f2efe9' },
    m: { sofa: 'boucle', leg: 'gold', wood: 'walnut', metal: 'gold', rtv2: 'walnut', front: 'green_dark', top: 'walnut', upper: 'green_dark', ward: 'white', ward2: 'walnut', bed: 'velvet_green', linen: 'linen_white', night: ['walnut', 'walnut'], chair: 'chair_beige', arm: 'armchair_cognac', rug: ['cream', 'green_dark', 'border'], curtain: 'fab_beige', pendant: 'pendant_brass', lamp: 'floorlamp', plant: 'plant_tall', fridge: 'ktallfridge', mirror: 'mirror_r80', balc: 'lounge' },
  },
  japandi: {
    n: 'Japandi – tynk wapienny',
    d: 'Stiuk wapienny w odcieniu beżu, lamele z naturalnego dębu, greige w kuchni, rattan i bouclé.',
    walls: 'paint_warm', floor: 'oak_planks', bath: 'tiles_beige', bathFloor: 'tiles_beige',
    tvWall: 'slats_oak_nat', bedWall: 'limewash', sofaWall: 'limewash',
    set: { doorColor: 'oak_natural', frameColor: 'white', skirting: 'white', ceilingColor: '#f4f1ec' },
    m: { sofa: 'fab_taupe', leg: 'oak_natural', wood: 'oak_natural', metal: 'black', rtv2: 'oak_natural', front: 'greige', top: 'oak_natural', upper: 'greige', ward: 'white', ward2: 'oak_natural', bed: 'fab_beige', linen: 'linen_white', night: ['oak_natural', 'oak_natural'], chair: 'chair_rattan', arm: 'armchair_rattan', rug: ['beige', 'taupe', 'plain'], curtain: 'linen_white', pendant: 'pendant_w', lamp: 'floorlamp', plant: 'plant_tall', fridge: 'ktallfridge', mirror: 'bmirror_r', balc: 'lounge' },
  },
  sage: {
    n: 'Szałwia + dąb',
    d: 'Ściany w kolorze szałwii, szałwiowe lamele i fronty kuchni, jodełka dębowa, len i jasne drewno.',
    walls: 'paint_warm', floor: 'herringbone', bath: 'tiles_white', bathFloor: 'terrazzo',
    tvWall: 'slats_sage', bedWall: 'paint_sage', sofaWall: 'paint_sage',
    set: { doorColor: 'white', frameColor: 'white', skirting: 'white', ceilingColor: '#f5f4f0' },
    m: { sofa: 'fab_beige', leg: 'oak_natural', wood: 'oak_natural', metal: 'metal_black', rtv2: 'white', front: 'sage', top: 'oak_natural', upper: 'white', ward: 'white', ward2: 'white', bed: 'fab_sage', linen: 'linen_white', night: ['white', 'oak_natural'], chair: 'chair_wood', arm: 'armchair_rattan', rug: ['cream', 'sage', 'stripes'], curtain: 'linen_white', pendant: 'pendant_w', lamp: 'floorlamp', plant: 'plant_l', fridge: 'ktallfridge', mirror: 'bmirror_r', balc: 'lounge' },
  },
  white: {
    n: 'Total white + białe lamele',
    d: 'Wszystko w bieli: białe lamele, jodełka bielona, kuchnia w połysku z marmurowym blatem, bouclé. Bezlistwowo.',
    walls: 'paint_white', floor: 'herringbone_white', bath: 'tiles_white', bathFloor: 'tiles_light',
    tvWall: 'slats_white', bedWall: 'slats_white', sofaWall: null,
    set: { doorColor: 'white', frameColor: 'white', skirting: 'none', ceilingColor: '#f7f7f5' },
    m: { sofa: 'boucle', leg: 'oak_white', wood: 'oak_white', metal: 'white', rtv2: 'white', front: 'white_gloss', top: 'marble_white', upper: 'white_gloss', ward: 'white', ward2: 'white', bed: 'boucle', linen: 'linen_white', night: ['white', 'white'], chair: 'chair_boucle', arm: 'armchair', rug: ['cream', 'light_grey', 'border'], curtain: 'linen_white', pendant: 'pendant_w', lamp: 'floorlamp', plant: 'plant_l', fridge: 'ktallfridge', mirror: 'bmirror_led', balc: 'lounge' },
  },
  black_slats: {
    n: 'Czarne lamele + biel',
    d: 'Białe ściany, czarne lamele za TV i za łóżkiem, czarna kuchnia z dębowym blatem, szary dąb na podłodze.',
    walls: 'paint_white', floor: 'grey_planks', bath: 'tiles_grey', bathFloor: 'tiles_black',
    tvWall: 'slats_black', bedWall: 'slats_black', sofaWall: null,
    set: { doorColor: 'black', frameColor: 'black', skirting: 'black', ceilingColor: '#f4f4f2' },
    m: { sofa: 'fab_grey', leg: 'metal_black', wood: 'black', metal: 'metal_black', rtv2: 'black', front: 'black', top: 'oak_artisan', upper: 'black', ward: 'black', ward2: 'black', bed: 'fab_grey', linen: 'linen_white', night: ['black', 'black'], chair: 'chair_g', arm: 'armchair_b', rug: ['light_grey', 'black', 'geo'], curtain: 'linen_white', pendant: 'pendant', lamp: 'floorlamp_arc', plant: 'plant_l', fridge: 'fridge_b', mirror: 'bmirror', balc: 'bistro' },
  },
  navy: {
    n: 'Granat + mosiądz',
    d: 'Granatowa ściana za sofą i w sypialni, granatowa kuchnia z marmurem, jodełka dębowa i złote dodatki.',
    walls: 'paint_white', floor: 'herringbone', bath: 'tiles_white', bathFloor: 'tiles_black_hex',
    tvWall: 'paint_navy', bedWall: 'paint_navy', sofaWall: 'paint_navy',
    set: { doorColor: 'white', frameColor: 'graphite', skirting: 'white', ceilingColor: '#f5f5f3' },
    m: { sofa: 'fab_beige', leg: 'gold', wood: 'walnut', metal: 'gold', rtv2: 'walnut', front: 'navy', top: 'marble_white', upper: 'white', ward: 'white', ward2: 'navy', bed: 'velvet_navy', linen: 'linen_white', night: ['walnut', 'walnut'], chair: 'chair_beige', arm: 'armchair_cognac', rug: ['cream', 'navy', 'border'], curtain: 'fab_beige', pendant: 'pendant_brass', lamp: 'floorlamp', plant: 'plant_tall', fridge: 'ktallfridge', mirror: 'mirror_r80', balc: 'bistro' },
  },
  terracotta: {
    n: 'Terakota + trawertyn',
    d: 'Ciepły beż, terakotowa ściana za sofą, trawertyn za TV i w łazience, stiuk w sypialni, rattan i len.',
    walls: 'paint_beige', floor: 'oak_planks', bath: 'travertine', bathFloor: 'tiles_beige',
    tvWall: 'travertine', bedWall: 'limewash', sofaWall: 'paint_terracotta',
    set: { doorColor: 'oak_natural', frameColor: 'white', skirting: 'white', ceilingColor: '#f4f0ea' },
    m: { sofa: 'boucle', leg: 'oak_natural', wood: 'oak_natural', metal: 'black', rtv2: 'oak_natural', front: 'beige', top: 'travertine', upper: 'beige', ward: 'white', ward2: 'beige', bed: 'fab_beige', linen: 'linen_white', night: ['oak_natural', 'oak_natural'], chair: 'chair_rattan', arm: 'armchair_rattan', rug: ['beige', 'terracotta', 'stripes'], curtain: 'linen_white', pendant: 'pendant_w', lamp: 'floorlamp', plant: 'plant_tall', fridge: 'ktallfridge', mirror: 'mirror_r80', balc: 'lounge' },
  },
  walnut: {
    n: 'Orzech + koniak (retro modern)',
    d: 'Lamele orzechowe za sofą i TV, mokka w sypialni, skóra w kolorze koniaku, orzechowe meble i mosiądz.',
    walls: 'paint_warm', floor: 'oak_planks', bath: 'tiles_beige', bathFloor: 'terrazzo',
    tvWall: 'slats_walnut', bedWall: 'paint_mocha', sofaWall: 'slats_walnut',
    set: { doorColor: 'oak_artisan', frameColor: 'graphite', skirting: 'white', ceilingColor: '#f4f1ec' },
    m: { sofa: 'leather_cognac', leg: 'walnut', wood: 'walnut', metal: 'black', rtv2: 'walnut', front: 'walnut', top: 'marble_white', upper: 'beige', ward: 'white', ward2: 'walnut', bed: 'fab_beige', linen: 'linen_white', night: ['walnut', 'walnut'], chair: 'chair_beige', arm: 'armchair_cognac', rug: ['beige', 'taupe', 'berber'], curtain: 'fab_beige', pendant: 'pendant_brass', lamp: 'floorlamp_arc', plant: 'plant_l', fridge: 'ktallfridge', mirror: 'mirror_r80', balc: 'bistro' },
  },
  mono: {
    n: 'Monochrom – szarości + mikrocement',
    d: 'Jasna szarość, mikrocement za sofą, beton za TV, szara sypialnia, jasnoszara kuchnia z betonowym blatem.',
    walls: 'paint_light_grey', floor: 'grey_planks', bath: 'tiles_graphite', bathFloor: 'tiles_grey',
    tvWall: 'concrete', bedWall: 'paint_grey', sofaWall: 'concrete_light',
    set: { doorColor: 'light_grey', frameColor: 'graphite', skirting: 'white', ceilingColor: '#f3f3f2' },
    m: { sofa: 'fab_graphite', leg: 'metal_black', wood: 'oak_black', metal: 'metal_black', rtv2: 'graphite', front: 'light_grey', top: 'concrete', upper: 'light_grey', ward: 'white', ward2: 'light_grey', bed: 'velvet_grey', linen: 'linen_grey', night: ['graphite', 'graphite'], chair: 'chair_g', arm: 'armchair_b', rug: ['grey', 'graphite', 'plain'], curtain: 'fab_graphite', pendant: 'pendant', lamp: 'floorlamp_arc', plant: 'plant_l', fridge: 'fridge', mirror: 'bmirror', balc: 'bistro' },
  },
  dark: {
    n: 'Ciemny grafit (moody)',
    d: 'Grafitowe ściany w całym salonie, ciepłe lamele dębowe za TV i orzechowe za łóżkiem, jasna sofa dla kontrastu.',
    walls: 'paint_graphite', floor: 'oak_artisan_planks', bath: 'tiles_graphite', bathFloor: 'tiles_black',
    tvWall: 'slats_oak', bedWall: 'slats_walnut', sofaWall: null,
    set: { doorColor: 'graphite', frameColor: 'black', skirting: 'graphite', ceilingColor: '#efefed' },
    m: { sofa: 'fab_light', leg: 'metal_black', wood: 'oak_artisan', metal: 'metal_black', rtv2: 'black', front: 'black', top: 'oak_artisan', upper: 'black', ward: 'black', ward2: 'black', bed: 'fab_light', linen: 'linen_white', night: ['black', 'oak_artisan'], chair: 'chair_boucle', arm: 'armchair_cognac', rug: ['cream', 'black', 'berber'], curtain: 'fab_beige', pendant: 'pendant_brass', lamp: 'floorlamp', plant: 'plant_tall', fridge: 'fridge_b', mirror: 'bmirror', balc: 'lounge' },
  },
  loft: {
    n: 'Loft – cegła + czerń',
    d: 'Cegła rozbiórkowa za sofą, biała cegła w sypialni, ciemny beton za TV, wędzona jodełka i czarne dodatki.',
    walls: 'paint_white', floor: 'herringbone_dark', bath: 'tiles_graphite', bathFloor: 'tiles_concrete',
    tvWall: 'concrete_dark', bedWall: 'brick_white', sofaWall: 'brick_red',
    set: { doorColor: 'black', frameColor: 'black', skirting: 'black', ceilingColor: '#f1f1ef' },
    m: { sofa: 'fab_graphite', leg: 'metal_black', wood: 'oak_artisan', metal: 'metal_black', rtv2: 'black', front: 'black', top: 'oak_artisan', upper: 'black', ward: 'black', ward2: 'black', bed: 'fab_graphite', linen: 'linen_grey', night: ['black', 'oak_artisan'], chair: 'chair_b', arm: 'armchair_b', rug: ['dark_grey', 'black', 'border'], curtain: 'fab_graphite', pendant: 'pendant', lamp: 'floorlamp_arc', plant: 'plant_tall', fridge: 'fridge_b', mirror: 'bmirror', balc: 'bistro' },
  },
};

// ------------------------------------------------------------------ pomocnicze
function I(k, x, y, rot = 0, over = {}) {
  const t = findTemplate(k);
  if (!t) throw new Error('Brak szablonu: ' + k);
  const it = itemFromTemplate(t, x, y, rot);
  const { params, ...rest } = over;
  if (params) it.params = { ...it.params, ...params };
  for (const [key, v] of Object.entries(rest)) if (v !== undefined && v !== null) it[key] = v;
  return it;
}
const dims = (k) => findTemplate(k) || { w: 0, d: 0 };

// Panel ścienny odpowiadający wykończeniu (gdy akcent ma być tylko fragmentem ściany, np. za TV).
const PAINT_MAT = {
  paint_graphite: 'graphite', paint_black: 'black', paint_navy: 'navy', paint_green: 'green_dark', paint_sage: 'sage', paint_terracotta: 'terracotta',
  paint_beige: 'beige', paint_greige: 'greige', paint_taupe: 'taupe', paint_mocha: 'taupe', paint_grey: 'grey', paint_light_grey: 'light_grey', paint_warm: 'cream', paint_white: 'white',
};
function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
export function panelFromFinish(fin, { led = false } = {}) {
  const f = FINISHES[fin];
  if (!f) return null;
  if (f.slats) {
    const L = lum(f.slats.back);
    const back = L < 0.15 ? 'black' : L < 0.45 ? 'dark_grey' : L < 0.8 ? 'light_grey' : 'white';
    return { k: 'slats_oak', name: `${f.n.replace(/ \(.*\)$/, '')}`, mat: f.slats.mat, mat2: back, params: { style: 'slats', slatW: 3, gap: 1.5, back: true, led } };
  }
  const flat = { concrete: 'concrete', concrete_panels: 'concrete', concrete_light: 'concrete', concrete_dark: 'concrete_dark', concrete_panels_dark: 'concrete_dark', travertine: 'travertine', marble: 'marble_white' }[fin];
  if (flat) return { k: 'concrete_p', name: f.n, mat: flat, mat2: flat, params: { style: 'flat' } };
  if (PAINT_MAT[fin]) return { k: 'panel_paint', name: f.n, mat: PAINT_MAT[fin], mat2: PAINT_MAT[fin] };
  return null;
}
// panel na ścianie: (x, y) = punkt na licu ściany, rot = kierunek „frontu” panelu
function panelAt(fin, x, y, rot, w, opts) {
  const p = panelFromFinish(fin, opts);
  if (!p) return [];
  const d = dims(p.k).d;
  const nx = rot === 90 ? -1 : rot === 270 ? 1 : 0;
  const ny = rot === 0 ? 1 : rot === 180 ? -1 : 0;
  return [I(p.k, x + (nx * d) / 2, y + (ny * d) / 2, rot, { w, mat: p.mat, mat2: p.mat2, params: p.params, name: p.name + ` ${w}` })];
}
// mebel przy ścianie: (x, y) = punkt na licu ściany (środek wzdłuż ściany), rot = kierunek frontu mebla
function atWall(k, x, y, rot, over = {}, gap = 0) {
  const d = over.d ?? dims(k).d;
  const nx = rot === 90 ? -1 : rot === 270 ? 1 : 0;
  const ny = rot === 0 ? 1 : rot === 180 ? -1 : 0;
  return I(k, x + nx * (d / 2 + gap), y + ny * (d / 2 + gap), rot, over);
}

// ---- wspólne fragmenty: 39 m²
function kitchen39(m) {
  const fr = m.fridge === 'ktallfridge'
    ? I('ktallfridge', 588, -74, 90, { mat: m.front, mat2: m.front, name: 'Lodówka w zabudowie' })
    : I(m.fridge === 'fridge_b' ? 'fridge' : m.fridge, 585.5, -74, 90, { mat: m.fridge === 'fridge_b' ? 'black' : 'steel' });
  return [
    fr,
    I('kb40', 588, -19, 90, { w: 50, mat: m.front, mat2: m.top }),
    I('kbdw', 588, 108.5, 90, { mat: m.front, mat2: m.top }),
    I('kb40', 588, 211, 90, { mat: m.front, mat2: m.top }),
    I('kw60', 600.5, -14, 90, { w: 60, mat: m.upper }),
    I('kw60', 600.5, 46, 90, { w: 60, mat: m.upper }),
    I('hood', 593, 161, 90, { mat: m.upper === 'white' || m.upper === 'white_gloss' ? 'white' : 'black' }),
    I('kw40', 600.5, 211, 90, { mat: m.upper }),
    I('kwopen', 603, 108.5, 90, { w: 45, elev: 150, mat: m.wood }),
  ];
}
// zabudowa w L: dodatkowy ciąg w wnęce kuchennej (słupek + szafki pod ścianą północną)
function kitchenL39(m) {
  return [
    I('ktall', 523, -74, 180, { mat: m.front }),
    I('kb60', 463, -74, 180, { mat: m.front, mat2: m.top }),
    I('kb40', 414.5, -74, 180, { w: 37, mat: m.front, mat2: m.top, name: 'Szafka dolna 37' }),
    I('kw60', 463, -86.5, 180, { mat: m.upper }),
    I('kw40', 414.5, -86.5, 180, { w: 37, mat: m.upper, name: 'Szafka górna 37' }),
  ];
}
function tv39(P, m, y, { tv = 'tv65w', rtvW = 180 } = {}) {
  const out = [];
  if (P.tvWall) out.push(...panelAt(P.tvWall, 618, y, 90, 200, { led: true }));
  const rtvK = { walnut: 'rtv200w', black: 'rtv180b' }[m.wood] || 'rtv200';
  out.push(atWall(rtvK, 614.5, y, 90, { w: rtvW, mat: m.wood, mat2: m.rtv2 }));
  out.push(atWall(tv, 614.5, y, 90));
  return out;
}
function hall39(m) {
  return [
    I('hallward40', 333, 308, 270, { w: 160, mat: m.ward, mat2: m.ward2, name: 'Szafa w przedpokoju 160×40' }),
    I('hallmirror', 331.5, 48, 90, { mat: m.metal === 'gold' ? 'gold' : 'black' }),
  ];
}
function bath39(m) {
  return [
    I('washer', 177, 184, 180),
    I(m.mirror, 167, 1.5, 0, m.mirror === 'mirror_r80' ? { w: 60, d: 3, h: 60, elev: 115, name: 'Lustro okrągłe Ø60' } : {}),
    I('rug_bath', 150, 120, 0),
  ];
}
function bed39(m, { bedK = 'bed160', cy = 485, nights = 'both' } = {}) {
  const t = dims(bedK);
  const out = [I(bedK, t.d / 2, cy, 270, { mat: m.bed, mat2: m.linen })];
  const off = t.w / 2 + 23.5;
  if (nights !== 'none') out.push(I('night', 20, cy - off, 270, { mat: m.night[0], mat2: m.night[1] }));
  if (nights === 'both') out.push(I('night', 20, cy + off, 270, { mat: m.night[0], mat2: m.night[1] }));
  return out;
}
function balcony39(m) {
  if (m.balc === 'lounge') {
    return [
      I('balc_rug', 430, 735, 0, { w: 200, d: 120 }),
      I('balc_bench', 400, 684, 0, { mat: m.wood === 'walnut' ? 'walnut' : 'oak_natural' }),
      I('balc_chair_r', 510, 730, 90),
      I('balc_table', 440, 750, 0, { w: 50, d: 50 }),
      I('balc_planter', 300, 785, 0),
      I('balc_planter', 570, 785, 0, { w: 60, name: 'Donica 60' }),
    ];
  }
  return [
    I('balc_table', 450, 735, 0),
    I('balc_chair', 405, 735, 270),
    I('balc_chair', 495, 735, 90),
    I('balc_planter', 300, 785, 0),
    I('balc_planter', 570, 785, 0, { w: 60, name: 'Donica 60' }),
  ];
}
const OPEN = { params: { open: true } };
const curtains39 = (m) => [
  I(curtainK(m), 327, 615, 180, { w: 145, ...OPEN }),
  I(curtainK(m), 510, 615, 180, { w: 120, ...OPEN }),
  I(curtainK(m), 105, 615, 180, { w: 140, ...OPEN }),
];
const curtainK = (m) => ({ fab_graphite: 'curtain_g', fab_beige: 'curtain_b' }[m.curtain] || 'curtain');
const rugO = (m) => ({ mat: m.rug[0], mat2: m.rug[1], params: { pattern: m.rug[2] } });
const coffeeRect = (m) => ({ mat: m.wood, mat2: m.metal });

// ---- wspólne fragmenty: 45 m²
function kitchen45(m) {
  const fr = m.fridge === 'ktallfridge'
    ? I('ktallfridge', 30, 100, 270, { mat: m.front, mat2: m.front, name: 'Lodówka w zabudowie' })
    : I('fridge', 32.5, 100, 270, { mat: m.fridge === 'fridge_b' ? 'black' : 'steel' });
  return [
    I('kb80', 40, 30, 0, { mat: m.front, mat2: m.top }),
    I('kbdw', 182.5, 30, 0, { mat: m.front, mat2: m.top }),
    I('kb40', 290, 30, 0, { w: 50, mat: m.front, mat2: m.top }),
    fr,
    I('kw80', 40, 17.5, 0, { mat: m.upper }),
    I('kw80', 120, 17.5, 0, { mat: m.upper }),
    I('hood', 235, 25, 0, { mat: m.upper === 'white' || m.upper === 'white_gloss' ? 'white' : 'black' }),
    I('kw40', 290, 17.5, 0, { w: 50, mat: m.upper }),
    I('kwopen', 182.5, 15, 0, { w: 45, mat: m.wood }),
  ];
}
function hall45(m) {
  return [
    I('hallward', 370, 70, 270, { w: 135, mat: m.ward, mat2: m.ward2, name: 'Szafa wnękowa 135' }),
    I('shoebench', 395, 250, 180, { mat: m.wood, mat2: m.ward2 }),
    I('coatrack', 375, 180, 0),
    I('hallmirror', 552, 225, 90, { mat: m.metal === 'gold' ? 'gold' : 'black' }),
  ];
}
function bath45(m) {
  return [
    I('washer', 742, 238, 180),
    I(m.mirror, 657, 1.5, 0, m.mirror === 'mirror_r80' ? { w: 60, d: 3, h: 60, elev: 115, name: 'Lustro okrągłe Ø60' } : m.mirror === 'bmirror_led' ? { w: 60, name: 'Lustro LED 60×70' } : {}),
    I('rug_bath', 660, 120, 0),
  ];
}
function balcony45(m) {
  if (m.balc === 'lounge') {
    return [
      I('balc_rug', 175, 730, 0, { w: 180, d: 110 }),
      I('balc_bench', 150, 679, 0, { mat: m.wood === 'walnut' ? 'walnut' : 'oak_natural' }),
      I('balc_chair_r', 250, 740, 90),
      I('balc_planter', 90, 780, 0),
    ];
  }
  return [
    I('balc_table', 175, 730, 0),
    I('balc_chair', 130, 730, 270),
    I('balc_chair', 220, 730, 90),
    I('balc_planter', 270, 780, 0, { w: 60, name: 'Donica 60' }),
  ];
}
const curtains45 = (m) => [
  I(curtainK(m), 100, 607, 180, { w: 140, ...OPEN }),
  I(curtainK(m), 227, 607, 180, { w: 110, ...OPEN }),
  I(curtainK(m), 455, 607, 180, { w: 140, ...OPEN }),
  I(curtainK(m), 690, 607, 180, { w: 140, ...OPEN }),
];
function tv45(P, m, y, { tv = 'tv65w', rtvW = 180 } = {}) {
  const out = [];
  if (P.tvWall) out.push(...panelAt(P.tvWall, 315, y, 90, 220, { led: true }));
  const rtvK = { walnut: 'rtv200w', black: 'rtv180b' }[m.wood] || 'rtv200';
  out.push(atWall(rtvK, 311.5, y, 90, { w: rtvW, mat: m.wood, mat2: m.rtv2 }));
  out.push(atWall(tv, 311.5, y, 90));
  return out;
}

// ------------------------------------------------------------------ plany
// faces: role ścian akcentowych → klucz lica (całe lico dostaje wykończenie z palety)
export const PLANS = {
  m39_classic: {
    layoutId: 'm39',
    n: 'Sofa + stół 4-os.',
    d: 'Sofa 3-os. pod ścianą sypialni, TV z lamelami naprzeciwko, stół na 4 osoby między kuchnią a salonem, łóżko 160 z dwiema szafkami nocnymi.',
    faces: { sofa: 'bedR2:E:living', bed: 'west:E:bed' },
    build: (P, m) => [
      I('rug160', 400, 515, 0, rugO(m)),
      I('sofa3', 296.5, 512, 270, { w: 190, mat: m.sofa, mat2: m.leg, name: 'Sofa 3-os. 190' }),
      I('coffee_oak', 410, 512, 90, { w: 110, ...coffeeRect(m) }),
      ...tv39(P, m, 512),
      I(m.lamp, 370, 598, 0),
      I(m.plant, 580, 360, 0),
      ...curtains39(m),
      I(m.pendant, 430, 290, 0),
      I('table120', 430, 290, 0, { mat: m.wood, mat2: m.metal }),
      I(m.chair, 400, 236, 180), I(m.chair, 460, 236, 180), I(m.chair, 400, 344, 0), I(m.chair, 460, 344, 0),
      ...kitchen39(m),
      ...hall39(m),
      I('ward200s', 100, 258.5, 0, { mat: m.ward, mat2: m.ward2 }),
      ...bed39(m),
      I('rug_r160', 190, 330, 0, { w: 110, d: 110, mat: m.rug[0], mat2: m.rug[1], name: 'Dywanik okrągły Ø110' }),
      atWall('walllamp_b', 0, 380, 270, { elev: 120 }), atWall('walllamp_b', 0, 590, 270, { elev: 120 }),
      ...bath39(m),
      ...balcony39(m),
    ],
  },
  m39_corner: {
    layoutId: 'm39',
    n: 'Narożnik przy oknie + stół okrągły',
    d: 'Narożnik L w rogu przy oknie ze stolikiem w jego zatoce, TV na ścianie z lamelami, okrągły stół na 4 osoby przy kuchni.',
    faces: { sofa: 'bedR2:E:living', bed: 'west:E:bed' },
    build: (P, m) => [
      I('rug200', 385, 505, 0, { w: 240, d: 180, ...rugO(m) }),
      I('cornerS', 331.5, 513, 270, { w: 216, d: 165, mat: m.sofa, mat2: m.leg, name: 'Narożnik 216×165', params: { shape: 'L', side: 'L', md: 90, cw: 90 } }),
      I('coffee_round', 404, 466, 0, { mat: m.wood, mat2: m.metal }),
      ...tv39(P, m, 480),
      I(m.lamp, 440, 600, 0),
      I(m.plant, 580, 340, 0),
      ...curtains39(m),
      I(m.pendant, 440, 290, 0),
      I('table_r100', 440, 290, 0, { mat: m.wood, mat2: m.metal }),
      I(m.chair, 440, 234, 180), I(m.chair, 440, 346, 0), I(m.chair, 384, 290, 270), I(m.chair, 496, 290, 90),
      ...kitchen39(m),
      ...hall39(m),
      I('ward200s', 100, 258.5, 0, { mat: m.ward, mat2: m.ward2 }),
      ...bed39(m),
      I('picture', 2, 485, 270, { elev: 120, w: 80, h: 60, name: 'Grafika nad łóżkiem' }),
      ...bath39(m),
      ...balcony39(m),
    ],
  },
  m39_lkitchen: {
    layoutId: 'm39',
    n: 'Kuchnia w L + sofa z funkcją spania',
    d: 'Kuchnia rozszerzona o słupek i szafki we wnęce (więcej schowków), stół 140 na 4 osoby, rozkładana sofa dla gości i pufa.',
    faces: { sofa: 'bedR2:E:living', bed: 'west:E:bed' },
    build: (P, m) => [
      I('rug160', 395, 512, 0, rugO(m)),
      I('sofa_bed', 299, 512, 270, { mat: m.sofa, mat2: m.leg }),
      I('coffee_oak', 415, 512, 90, { w: 100, d: 55, ...coffeeRect(m) }),
      I('pouf', 470, 440, 0, { mat: m.sofa }),
      ...tv39(P, m, 512),
      I(m.lamp, 370, 598, 0),
      ...curtains39(m),
      I(m.pendant, 450, 300, 0),
      I('table140', 450, 300, 0, { mat: m.wood, mat2: m.metal }),
      I(m.chair, 415, 234, 180), I(m.chair, 485, 234, 180), I(m.chair, 415, 366, 0), I(m.chair, 485, 366, 0),
      ...kitchen39(m),
      ...kitchenL39(m),
      ...hall39(m),
      I('ward200s', 100, 258.5, 0, { mat: m.ward, mat2: m.ward2 }),
      ...bed39(m),
      I('rug_r160', 190, 330, 0, { w: 110, d: 110, mat: m.rug[0], mat2: m.rug[1], name: 'Dywanik okrągły Ø110' }),
      ...bath39(m),
      ...balcony39(m),
    ],
  },
  m39_office: {
    layoutId: 'm39',
    n: 'Praca zdalna – biurko w sypialni',
    d: 'Sypialnia z łóżkiem 140 i biurkiem pod oknem, w salonie sofa 2-os., fotel, regał na książki i okrągły stół.',
    faces: { sofa: 'bedR2:E:living', bed: 'west:E:bed' },
    build: (P, m) => [
      I('rug160', 395, 512, 0, { w: 200, d: 150, ...rugO(m) }),
      I('sofa2', 294, 512, 270, { mat: m.sofa, mat2: m.leg }),
      I(m.arm, 420, 575, 180),
      I('coffee_round', 420, 490, 0, { mat: m.wood, mat2: m.metal }),
      I('bookcase', 600.5, 300, 90, { mat: m.wood, mat2: m.metal === 'gold' ? 'walnut' : 'black' }),
      ...tv39(P, m, 500, { tv: 'tv55w', rtvW: 160 }),
      I(m.lamp, 360, 600, 0),
      ...curtains39(m),
      I(m.pendant, 440, 290, 0),
      I('table_r100', 440, 290, 0, { mat: m.wood, mat2: m.metal }),
      I(m.chair, 440, 234, 180), I(m.chair, 440, 346, 0), I(m.chair, 384, 290, 270),
      ...kitchen39(m),
      ...hall39(m),
      I('ward200s', 100, 258.5, 0, { mat: m.ward, mat2: m.ward2 }),
      ...bed39(m, { bedK: 'bed140', cy: 415, nights: 'one' }),
      I('desk120', 105, 592, 180, { mat: m.wood, mat2: m.metal }),
      I('officechair', 105, 528, 0),
      I('wallshelf', 105, 611, 180, { elev: 150, w: 110 }),
      atWall('walllamp', 0, 300, 270, { elev: 120 }),
      ...bath39(m),
      ...balcony39(m),
    ],
  },
  m45_classic: {
    layoutId: 'm45',
    n: 'Sofa + stół 4-os. + biurko',
    d: 'Sofa pod ścianą, TV na ścianie nośnej, stół 140 przy kuchni; w sypialni łóżko 160 przy ścianie szczytowej, szafa 250 i biurko pod oknem.',
    faces: { bed: 'east:W:bed' },
    build: (P, m) => [
      I('rug200', 150, 465, 90, { w: 230, d: 180, ...rugO(m) }),
      ...(P.sofaWall ? panelAt(P.sofaWall, 0, 470, 270, 240) : []),
      I('sofa3', 51.5, 470, 270, { w: 210, mat: m.sofa, mat2: m.leg, name: 'Sofa 3-os. 210' }),
      I('coffee_round', 160, 460, 0, { mat: m.wood, mat2: m.metal }),
      ...tv45(P, m, 445, { tv: 'tv75w', rtvW: 160 }),
      I(m.lamp, 30, 340, 0),
      I(m.plant, 275, 325, 0),
      ...curtains45(m),
      I('table140', 175, 245, 0, { mat: m.wood, mat2: m.metal }),
      I(m.chair, 140, 191, 180), I(m.chair, 210, 191, 180), I(m.chair, 140, 299, 0), I(m.chair, 210, 299, 0),
      I(m.pendant, 175, 245, 0),
      ...kitchen45(m),
      ...hall45(m),
      I('ward250s', 372.5, 445, 270, { mat: m.ward, mat2: m.ward2 }),
      I('bed160', 662, 450, 90, { mat: m.bed, mat2: m.linen }),
      I('night', 749, 341, 90, { mat: m.night[0], mat2: m.night[1] }),
      I('night', 749, 559, 90, { mat: m.night[0], mat2: m.night[1] }),
      I('desk120', 480, 587, 180, { w: 110, mat: m.wood, mat2: m.metal }),
      I('officechair', 480, 545, 0),
      I('rug_stripe', 600, 455, 90, { w: 200, d: 140, mat: m.rug[0], mat2: m.rug[1] }),
      ...bath45(m),
      ...balcony45(m),
    ],
  },
  m45_corner: {
    layoutId: 'm45',
    n: 'Narożnik L + stół okrągły',
    d: 'Duży narożnik L z szezlongiem pod oknem i stolikiem w zatoce, okrągły stół przy kuchni; łóżko zagłówkiem do ściany korytarza.',
    faces: {},
    build: (P, m) => [
      I('rug200', 165, 450, 90, { w: 230, d: 200, ...rugO(m) }),
      ...(P.sofaWall ? panelAt(P.sofaWall, 0, 475, 270, 260) : []),
      I('cornerL', 91.5, 475, 270, { w: 268, d: 175, mat: m.sofa, mat2: m.leg, name: 'Narożnik 268×175', params: { shape: 'L', side: 'L', md: 95, cw: 95 } }),
      I('coffee_oak', 154, 425, 90, { w: 110, ...coffeeRect(m) }),
      ...tv45(P, m, 445, { tv: 'tv75w', rtvW: 160 }),
      I(m.plant, 270, 310, 0),
      I(m.lamp, 30, 315, 0),
      ...curtains45(m),
      I('table_r100', 150, 230, 0, { mat: m.wood, mat2: m.metal }),
      I(m.chair, 150, 174, 180), I(m.chair, 150, 286, 0), I(m.chair, 94, 230, 270), I(m.chair, 206, 230, 90),
      I(m.pendant, 150, 230, 0),
      ...kitchen45(m),
      ...hall45(m),
      I('ward250s', 372.5, 445, 270, { mat: m.ward, mat2: m.ward2 }),
      ...(P.bedWall ? panelAt(P.bedWall, 648, 280, 0, 240) : []),
      I('bed140', 648, 283 + 106, 0, { mat: m.bed, mat2: m.linen, w: 152 }),
      I('night', 549, 303, 0, { mat: m.night[0], mat2: m.night[1] }),
      I('night', 747, 303, 0, { mat: m.night[0], mat2: m.night[1] }),
      I('desk120', 690, 587, 180, { w: 110, mat: m.wood, mat2: m.metal }),
      I('officechair', 690, 530, 0),
      I('rug_r200', 470, 470, 0, { w: 150, d: 150, mat: m.rug[0], mat2: m.rug[1], name: 'Dywan okrągły Ø150' }),
      ...bath45(m),
      ...balcony45(m),
    ],
  },
};

// ------------------------------------------------------------------ aranżacje
const COMBOS = [
  ['m39_classic', 'skandi'],
  ['m39_corner', 'warm'],
  ['m39_classic', 'graphite_oak'],
  ['m39_corner', 'industrial'],
  ['m39_lkitchen', 'moody'],
  ['m39_office', 'japandi'],
  ['m39_corner', 'sage'],
  ['m39_classic', 'white'],
  ['m39_lkitchen', 'black_slats'],
  ['m39_corner', 'navy'],
  ['m39_office', 'terracotta'],
  ['m39_classic', 'walnut'],
  ['m39_lkitchen', 'mono'],
  ['m39_corner', 'dark'],
  ['m39_classic', 'loft'],
  ['m45_classic', 'warm'],
  ['m45_corner', 'graphite_oak'],
  ['m45_classic', 'industrial'],
  ['m45_corner', 'japandi'],
  ['m45_classic', 'black_slats'],
  ['m45_corner', 'dark'],
  ['m45_corner', 'white'],
];
export const ARRANGEMENTS = COMBOS.map(([plan, pal]) => ({
  id: `${plan}__${pal}`,
  plan,
  palette: pal,
  layoutId: PLANS[plan].layoutId,
  name: `${PALETTES[pal].n} · ${PLANS[plan].n}`,
}));

// wykończenia ścian i podłóg według palety (dla danego układu i planu)
export function paletteFinishes(L, P, planFaces = {}) {
  const finishes = {};
  const floors = {};
  for (const f of computeFaces(L)) {
    const r = L.rooms.find((x) => x.id === f.room);
    if (!r) continue;
    finishes[f.key] = r.kind === 'bath' ? P.bath : P.walls;
  }
  for (const [role, key] of Object.entries(planFaces)) {
    const fin = P[role + 'Wall'];
    if (fin && key in finishes) finishes[key] = fin;
  }
  for (const r of L.rooms) floors[r.id] = r.kind === 'bath' ? P.bathFloor : P.floor;
  return { finishes, floors };
}

// nazwy bez materiału (materiał zależy od palety), z faktycznymi wymiarami
const NICE = {
  coffee_oak: (it) => `Stolik kawowy ${it.w}×${it.d}`,
  coffee_round: (it) => `Stolik okrągły Ø${it.w}`,
  table120: (it) => `Stół ${it.w}×${it.d}`,
  table140: (it) => `Stół ${it.w}×${it.d}`,
  table_r100: (it) => `Stół okrągły Ø${it.w}`,
  rtv200: (it) => `Szafka RTV ${it.w}`,
  rtv200w: (it) => `Szafka RTV ${it.w}`,
  rtv180b: (it) => `Szafka RTV ${it.w}`,
  bookcase: () => 'Biblioteczka 120×35×220',
  kwopen: (it) => `Półka otwarta ${it.w}`,
  wallshelf: (it) => `Półka wisząca ${it.w}`,
  floorlamp_arc: () => 'Lampa podłogowa łukowa',
  desk120: (it) => `Biurko ${it.w}×${it.d}`,
};

export function buildArrangement(id) {
  const a = ARRANGEMENTS.find((x) => x.id === id);
  if (!a) return null;
  const plan = PLANS[a.plan];
  const P = PALETTES[a.palette];
  const L = LAYOUTS[a.layoutId];
  const items = plan.build(P, P.m);
  for (const it of items) if (NICE[it.tpl]) it.name = NICE[it.tpl](it);
  const { finishes, floors } = paletteFinishes(L, P, plan.faces);
  return {
    ...a,
    items,
    finishes,
    floors,
    settings: { ...P.set },
    fixedMats: { kbase: [P.m.front, P.m.top] },
  };
}

// Nałożenie samej palety na istniejący projekt: ściany, podłogi, stolarka, kuchnia, szafy, tapicerka.
export function applyPalette(p, palId, { furniture = true } = {}) {
  const P = PALETTES[palId];
  const L = p.layout;
  const planFaces = Object.values(PLANS).find((x) => x.layoutId === p.layoutId)?.faces || {};
  const { finishes, floors } = paletteFinishes(L, P, planFaces);
  p.finishes = finishes;
  for (const r of L.rooms) if (floors[r.id]) r.floor = floors[r.id];
  Object.assign(p.settings, P.set);
  if (!furniture) return;
  const m = P.m;
  for (const it of p.items) {
    if (it.type === 'kbase') {
      it.mat = m.front;
      it.mat2 = m.top;
    } else if (it.type === 'kwall' && !it.params?.open) it.mat = m.upper;
    else if (it.type === 'ktall') it.mat = m.front;
    else if (it.type === 'wardrobe') {
      it.mat = m.ward;
      it.mat2 = m.ward2;
    } else if (it.type === 'sofa' || it.type === 'corner') {
      it.mat = m.sofa;
      it.mat2 = m.leg;
    } else if (it.type === 'bed') {
      it.mat = m.bed;
      it.mat2 = m.linen;
    } else if (it.type === 'coffeetable' || it.type === 'table' || it.type === 'tvstand') {
      it.mat = m.wood;
      if (it.type !== 'tvstand') it.mat2 = m.metal;
      else it.mat2 = m.rtv2;
    } else if (it.type === 'rug' && !it.params?.round) {
      it.mat = m.rug[0];
      it.mat2 = m.rug[1];
    } else if (it.type === 'curtain') it.mat = m.curtain;
  }
}

// kolory do podglądu palety: ściany, akcent, podłoga, sofa, drewno, kuchnia
export function paletteSwatches(P) {
  const fc = (k) => (k && FINISHES[k] ? FINISHES[k].c : null);
  return [
    [fc(P.walls), 'Ściany: ' + FINISHES[P.walls]?.n],
    [fc(P.sofaWall || P.bedWall), 'Akcent: ' + (FINISHES[P.sofaWall || P.bedWall]?.n || '')],
    [fc(P.tvWall), 'Za TV: ' + (FINISHES[P.tvWall]?.n || '')],
    [FLOORS[P.floor]?.c, 'Podłoga: ' + FLOORS[P.floor]?.n],
    [MATS[P.m.sofa]?.c, 'Sofa: ' + MATS[P.m.sofa]?.n],
    [MATS[P.m.front]?.c, 'Kuchnia: ' + MATS[P.m.front]?.n],
  ].filter(([c]) => c);
}
