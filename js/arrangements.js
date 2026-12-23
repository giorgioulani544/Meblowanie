// Gotowe układy mebli dla mieszkania 16: prawdziwe produkty (IKEA, Philips i inne) ustawione pod gniazdka,
// wodę, wentylację i drzwi z projektu. Do tego palety: ściany, podłogi, łazienka, stolarka.
// Układ = plan + paleta + telewizor. Paleta „Stan po odbiorze” niczego nie przemalowuje.

import { itemFromProduct, extraFromProduct, product, GROUPS } from './products.js';
import { LAYOUTS, LAYOUT_ID } from './layouts.js';
import { computeFaces } from './faces.js';
import { FINISHES, FLOORS, MATS } from './materials.js';
import { moveItems } from './scale.js';

// ------------------------------------------------------------------ palety
// walls/floor/bath/bathFloor – wykończenia, tvWall/bedWall/sofaWall – ściany akcentowe, set – stolarka i sufit,
// m – kolory mebli (używane tylko wtedy, gdy ktoś chce przemalować meble „na próbę”).
export const PALETTES = {
  standard: {
    n: 'Stan po odbiorze',
    d: 'Białe ściany, jasne panele i płytki w łazience – tak zwykle wygląda mieszkanie SIM w dniu odbioru. Bez malowania.',
    walls: 'paint_white', floor: 'oak_planks', bath: 'tiles_white', bathFloor: 'tiles_grey',
    tvWall: null, bedWall: null, sofaWall: null,
    set: { doorColor: 'white', frameColor: 'graphite', skirting: 'white', ceilingColor: '#f6f6f4' },
    m: { sofa: 'fab_graphite', leg: 'metal_black', wood: 'oak_natural', metal: 'metal_black', rtv2: 'white', front: 'white', top: 'oak_natural', upper: 'white', ward: 'white', ward2: 'white', bed: 'white', linen: 'linen_white', night: ['white', 'white'], rug: ['cream', 'cream', 'plain'], curtain: 'linen_white' },
  },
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
  blue: {
    n: 'Niebieskoszary + dąb bielony',
    d: 'Biel i dąb bielony, niebieskoszara ściana za sofą i w sypialni, niebieskie fronty kuchni, lamele w jasnym dębie za TV.',
    walls: 'paint_white', floor: 'white_oak_planks', bath: 'tiles_white', bathFloor: 'terrazzo',
    tvWall: 'slats_white_oak', bedWall: 'paint_blue', sofaWall: 'paint_blue',
    set: { doorColor: 'white', frameColor: 'white', skirting: 'white', ceilingColor: '#f6f6f4' },
    m: { sofa: 'fab_light', leg: 'oak_white', wood: 'oak_white', metal: 'white', rtv2: 'white', front: 'blue', top: 'oak_white', upper: 'white', ward: 'white', ward2: 'white', bed: 'fab_blue', linen: 'linen_white', night: ['white', 'oak_white'], chair: 'chair_wood', arm: 'armchair_rattan', rug: ['cream', 'blue', 'stripes'], curtain: 'linen_white', pendant: 'pendant_w', lamp: 'floorlamp', plant: 'plant_l', fridge: 'ktallfridge', mirror: 'bmirror_r', balc: 'lounge' },
  },
  olive: {
    n: 'Oliwka + trawertyn',
    d: 'Ciepła biel, oliwkowa ściana za sofą i łóżkiem, trawertyn za TV i w łazience, oliwkowa kuchnia z trawertynowym blatem, jodełka dębowa.',
    walls: 'paint_warm', floor: 'herringbone', bath: 'travertine', bathFloor: 'tiles_beige',
    tvWall: 'travertine', bedWall: 'paint_olive', sofaWall: 'paint_olive',
    set: { doorColor: 'oak_natural', frameColor: 'graphite', skirting: 'white', ceilingColor: '#f4f1ec' },
    m: { sofa: 'boucle', leg: 'oak_natural', wood: 'oak_natural', metal: 'metal_black', rtv2: 'oak_natural', front: 'olive', top: 'travertine', upper: 'cream', ward: 'white', ward2: 'oak_natural', bed: 'velvet_olive', linen: 'linen_white', night: ['oak_natural', 'oak_natural'], chair: 'chair_rattan', arm: 'armchair_cognac', rug: ['beige', 'olive', 'border'], curtain: 'linen_white', pendant: 'pendant_brass', lamp: 'floorlamp', plant: 'plant_tall', fridge: 'ktallfridge', mirror: 'mirror_r80', balc: 'lounge' },
  },
  blush: {
    n: 'Pudrowy róż + biel',
    d: 'Biel, pudroworóżowa ściana za sofą i łóżkiem, białe lamele za TV, jodełka w bielonym dębie, biała kuchnia z marmurem i złote dodatki.',
    walls: 'paint_white', floor: 'herringbone_white', bath: 'tiles_white', bathFloor: 'tiles_light',
    tvWall: 'slats_white', bedWall: 'paint_blush', sofaWall: 'paint_blush',
    set: { doorColor: 'white', frameColor: 'white', skirting: 'white', ceilingColor: '#f7f6f4' },
    m: { sofa: 'boucle', leg: 'gold', wood: 'oak_white', metal: 'gold', rtv2: 'white', front: 'white', top: 'marble_white', upper: 'white', ward: 'white', ward2: 'white', bed: 'velvet_blush', linen: 'linen_white', night: ['white', 'white'], chair: 'chair_boucle', arm: 'armchair', rug: ['cream', 'blush', 'plain'], curtain: 'linen_white', pendant: 'pendant_brass', lamp: 'floorlamp', plant: 'plant_l', fridge: 'ktallfridge', mirror: 'mirror_r80', balc: 'lounge' },
  },
  ochre: {
    n: 'Musztarda + grafit',
    d: 'Jasna szarość, grafitowa ściana za sofą i łóżkiem, musztardowa sofa, czarne lamele za TV, grafitowa kuchnia z dębowym blatem.',
    walls: 'paint_light_grey', floor: 'oak_artisan_planks', bath: 'tiles_graphite', bathFloor: 'tiles_grey',
    tvWall: 'slats_black', bedWall: 'paint_graphite', sofaWall: 'paint_graphite',
    set: { doorColor: 'graphite', frameColor: 'black', skirting: 'graphite', ceilingColor: '#f3f3f1' },
    m: { sofa: 'velvet_ochre', leg: 'metal_black', wood: 'oak_artisan', metal: 'metal_black', rtv2: 'black', front: 'graphite', top: 'oak_artisan', upper: 'graphite', ward: 'white', ward2: 'graphite', bed: 'fab_grey', linen: 'linen_white', night: ['black', 'oak_artisan'], chair: 'chair_b', arm: 'armchair_cognac', rug: ['light_grey', 'ochre', 'geo'], curtain: 'fab_graphite', pendant: 'pendant', lamp: 'floorlamp_arc', plant: 'plant_l', fridge: 'fridge_b', mirror: 'bmirror', balc: 'bistro' },
  },
  taupe: {
    n: 'Taupe + orzech',
    d: 'Złamana biel, ściany taupe za sofą i łóżkiem, lamele orzechowe za TV, deska orzech na podłodze, kuchnia taupe z białym marmurem.',
    walls: 'paint_warm', floor: 'walnut_planks', bath: 'tiles_beige', bathFloor: 'tiles_beige',
    tvWall: 'slats_walnut', bedWall: 'paint_taupe', sofaWall: 'paint_taupe',
    set: { doorColor: 'white', frameColor: 'graphite', skirting: 'white', ceilingColor: '#f4f2ee' },
    m: { sofa: 'fab_beige', leg: 'walnut', wood: 'walnut', metal: 'black', rtv2: 'walnut', front: 'taupe', top: 'marble_white', upper: 'cream', ward: 'white', ward2: 'taupe', bed: 'fab_taupe', linen: 'linen_white', night: ['walnut', 'walnut'], chair: 'chair_beige', arm: 'armchair_cognac', rug: ['cream', 'taupe', 'berber'], curtain: 'fab_beige', pendant: 'pendant_brass', lamp: 'floorlamp', plant: 'plant_tall', fridge: 'ktallfridge', mirror: 'mirror_r80', balc: 'bistro' },
  },
};

// ------------------------------------------------------------------ pomocnicze
function P(k, x, y, rot = 0, over = {}) {
  const it = itemFromProduct(k, x, y, rot, over);
  if (it.stage === undefined) it.stage = GROUPS[product(k).g]?.later ? 'later' : 'now';
  return it;
}
// ściana → [współrzędna lica, oś prostopadła, kierunek do pokoju, obrót mebla stojącego tyłem do ściany]
const WALLS = {
  livL: [280, 'x', 1, 270], livR: [694, 'x', -1, 90], livT: [0, 'y', 1, 0], livB: [373, 'y', -1, 180],
  bedL: [0, 'x', 1, 270], bedR: [270, 'x', -1, 90], bedT: [0, 'y', 1, 0], bedB: [373, 'y', -1, 180],
  kitL: [452, 'x', 1, 270], kitR: [694, 'x', -1, 90], kitB: [568, 'y', -1, 180],
  hallL: [245, 'x', 1, 270], hallR: [442, 'x', -1, 90],
  bathT: [391, 'y', 1, 0], bathB: [585, 'y', -1, 180],
};
// mebel tyłem do ściany: along – środek wzdłuż ściany (x albo y rzutu), gap – odstęp od ściany
function at(wall, k, along, gap = 0, over = {}) {
  const [c, axis, n, rot] = WALLS[wall];
  const d = over.d ?? product(k).d;
  const v = Math.round((c + n * (d / 2 + gap)) * 10) / 10;
  return axis === 'x' ? P(k, v, along, rot, over) : P(k, along, v, rot, over);
}
const X = (k, over = {}) => ({ stage: 'now', ...extraFromProduct(k, over) });
const later = { stage: 'later' };
const now = { stage: 'now' };

// Szafka RTV 4 cm od ściany (tam są wtyczki) i telewizor: na nóżkach na środku szafki albo na uchwycie.
// Gdy nogi telewizora są rozstawione szerzej niż szafka (77OLED761/811: 147 cm), telewizor idzie na ścianę.
const CABLE_GAP = 4;
function tvSet(cabK, y, o, tvK) {
  const cab = at('livR', cabK, y, CABLE_GAP);
  const t = product(o.tv || tvK);
  const top = (cab.elev || 0) + cab.h;
  const stand = o.mount !== 'wall' && t.stand.legs + 4 <= cab.w;
  if (stand) return { items: [cab, P(t.k, cab.x, y, 90, { elev: top })], extras: [] };
  const elev = Math.max(top + 6, Math.round(104 - t.h / 2));
  return { items: [cab, P(t.k, 694 - 2.5 - t.d / 2, y, 90, { params: { stand: false }, elev })], extras: [X('uchwyt_tv')] };
}
const join = (...parts) => ({
  items: parts.flatMap((p) => (Array.isArray(p) ? p : p.items)),
  extras: parts.flatMap((p) => (Array.isArray(p) ? [] : p.extras)),
});
// dywan długim bokiem wzdłuż sofy; kończy się przed skrzydłem drzwi balkonowych (x = 505)
const rug = (k, y = 118, over = {}) => P(k, 505 - product(k).d / 2, y, 90, over);
const E = (...extras) => ({ items: [], extras });

// Kuchenka z piekarnikiem jest zwykle w standardzie SIM – cena 0, do potwierdzenia w umowie
const STD_STOVE = { price: 0, std: true, name: 'Kuchenka z piekarnikiem 60 cm' };

const livCurtain = (k) => at('livT', k, 500, 0, { w: 262 });
const LIV_LIGHT = (k = 'skurup3') => P(k, 485.5, 262.5, 90);
const FOLD = (n, over = {}) => X('frosvi', { qty: n, name: 'FRÖSVI krzesło składane', ...over });
const MARKER = [X('szyna'), X('koppla4')];
const DESK_KIT = [X('nymane_b'), X('signum', later)];

// ------------------------------------------------------------------ warianty pokoi
// Każdy pokój ma kilka wariantów; układ to po jednym z każdego pokoju. build(o): o.tv – klucz telewizora, o.mount – 'stand' | 'wall'
export const ROOM_VARIANTS = {
  living: {
    n: 'Salon', v: {
      klasyk: {
        n: 'Sofa 3-os., stół 80 rozkładany', tv: 'tv65_761',
        build: (o) => join(
          [at('livL', 'landskrona3', 109), rug('arende160'), P('vittsjo75', 445, 110, 0), P('hektar', 389, 20, 0)],
          tvSet('besta180w', 100, o, 'tv65_761'),
          [at('livR', 'tonstad80', 285, 1), P('teodores', 658, 226, 0), P('teodores', 658, 345, 180), P('teodores', 601, 285, 270),
            at('livB', 'kallax77', 446), livCurtain('merete'), LIV_LIGHT(), P('ficus', 626, 24, 0)],
          E(...MARKER),
        ),
      },
      kino: {
        n: 'Szezlong, ekran 77", stolik barowy', tv: 'tv77_811',
        build: (o) => join(
          [at('livL', 'soderhamn_sz', 104), rug('stoense170', 122), P('tingby', 478, 152, 0)],
          tvSet('besta180b', 100, o, 'tv77_811'),
          [P('stensele_bar', 655, 300, 0), P('bergmund62', 655, 243, 0), P('bergmund62', 598, 300, 270),
            at('livB', 'kallax77', 446), livCurtain('rosenmandel'), LIV_LIGHT('barometer')],
          E(...MARKER, X('soundbar', later)),
        ),
      },
      strefy: {
        n: 'Sofa na środku, biurko za nią', tv: 'tv65_811',
        build: (o) => join(
          [P('ekholma3', 462.5, 112, 270), P('morum120', 562, 150, 0), P('tingby', 556, 140, 0)],
          tvSet('vihals176', 100, o, 'tv65_811'),
          [at('livL', 'lagalex120', 72, 1), P('langfjall', 366, 72, 90), at('livL', 'billy40', 153),
            at('livR', 'nasinge80', 285, 1), P('stefan', 663, 230, 0), P('stefan', 663, 340, 180), P('stefan', 612, 285, 270),
            at('livB', 'kallax77', 446), livCurtain('gjertrud'), LIV_LIGHT()],
          E(...MARKER, ...DESK_KIT),
        ),
      },
      praca: {
        n: 'Biurko przy RJ45, stół składany', tv: 'tv65_811',
        build: (o) => join(
          [at('livL', 'ekholma3', 107), rug('brevbarare133', 107), P('lack55', 440, 107, 0)],
          tvSet('vihals176', 92, o, 'tv65_811'),
          [at('livR', 'trotten120', 250, 1), P('markus', 602, 250, 270),
            at('livB', 'norden', 446), livCurtain('annakajsa'), LIV_LIGHT(), P('dracaena', 622, 20, 0)],
          E(...MARKER, FOLD(4), ...DESK_KIT),
        ),
      },
      goscie: {
        n: 'Sofa z łóżkiem 140, stół 120–170', tv: 'tv65_761',
        build: (o) => join(
          [at('livL', 'nyhamn', 107), rug('tiphede155', 113), P('tingby', 445, 107, 0)],
          tvSet('vihals146', 98, o, 'tv65_761'),
          [at('livR', 'alhult', 287, 1), P('odger', 589, 260, 270), P('odger', 589, 314, 270), P('odger', 652, 212, 0), P('odger', 494, 345, 180),
            at('livB', 'kallax77', 430), livCurtain('ritva'), LIV_LIGHT()],
          E(...MARKER, FOLD(2, { name: 'FRÖSVI krzesło składane (dla gości)', ...later })),
        ),
      },
      budzet: {
        n: 'Mała sofa, stół dla dwojga', tv: 'tv65_761',
        build: (o) => join(
          [at('livL', 'glostad3', 105), rug('tiphede120', 105), P('lack55', 440, 105, 0)],
          tvSet('kallax147', 98, o, 'tv65_761'),
          [at('livR', 'sandsberg67', 282, 1), P('teodores', 658, 226, 0), P('teodores', 601, 282, 270), livCurtain('gjertrud'), LIV_LIGHT()],
          E(...MARKER, X('gunde', { qty: 2, name: 'GUNDE krzesło składane (zapas)', ...later })),
        ),
      },
      rodzina: {
        n: 'Sofa z materacem na co dzień, komoda', tv: 'tv65_761',
        build: (o) => join(
          [at('livL', 'hyltarp', 104), rug('morum160'), P('tingby', 440, 104, 0)],
          tvSet('besta180w', 100, o, 'tv65_761'),
          [at('livR', 'gaperhult', 284, 1), P('odger', 648, 222, 0), P('odger', 648, 346, 180), P('odger', 587, 284, 270),
            at('livB', 'vihals140', 444, 0, now), livCurtain('majgull'), LIV_LIGHT()],
          E(...MARKER),
        ),
      },
      schowki: {
        n: 'Ściana regałów wokół TV', tv: 'tv77_811',
        build: (o) => join(
          [at('livL', 'kivik2', 108), rug('stoense170', 122), P('lack55', 445, 112, 0), at('livR', 'billy40', 21, CABLE_GAP, now)],
          tvSet('besta180w', 132, o, 'tv77_811'),
          [at('livR', 'billy80', 263, 0, now), at('livB', 'norden', 446), livCurtain('merete'), LIV_LIGHT('barometer')],
          E(...MARKER, FOLD(4)),
        ),
      },
      stol: {
        n: 'Stół 130–190 dla sześciu osób, fotel', tv: 'tv65_911',
        build: (o) => join(
          [at('livL', 'soderhamn3', 109), rug('kanariepalm160'), P('vittsjo75', 455, 124, 0), P('poang', 447, 42, 270)],
          tvSet('besta180o', 98, o, 'tv65_911'),
          [at('livR', 'nasinge130r', 288, 1), P('odger', 589, 260, 270), P('odger', 589, 316, 270), P('odger', 653, 216, 0),
            at('livB', 'kallax77', 446), livCurtain('sanela'), LIV_LIGHT('barometer')],
          E(...MARKER, FOLD(3, { name: 'FRÖSVI krzesło składane (do rozłożonego stołu)', ...later })),
        ),
      },
      premium: {
        n: 'Dąb i lamele, kolekcja STOCKHOLM', tv: 'tv77_911',
        build: (o) => join(
          [at('livR', 'lamele', 95, 0, { w: 181.5, price: 944.94, name: 'Lamele na filcu, 3 panele 60×240 (Stegu)', ...now }),
            at('livL', 'stockholm2', 107), rug('geolog160'), P('stockholm90', 456, 124, 0), P('stockholm_l', 408, 40, 0)],
          tvSet('stockholm179', 95, o, 'tv77_911'),
          [at('livR', 'lisabo88', 281, 1), P('marenas', 655, 218, 0), P('marenas', 655, 345, 180), P('marenas', 591, 281, 270),
            livCurtain('sanela'), LIV_LIGHT('barometer'), P('ficus', 626, 24, 0)],
          E(...MARKER, X('soundbar', later)),
        ),
      },
    },
  },

  kitchen: {
    n: 'Kuchnia', v: {
      // KNOXHULT w L – najtaniej, białe fronty, blat w komplecie
      knox: { n: 'KNOXHULT w L (najtańsza)', build: () => knoxhult(true) },
      knoxmini: { n: 'KNOXHULT w L, mniej szafek górnych', build: () => knoxhult(false) },
      metod: { n: 'METOD w L, białe fronty i blat', build: () => metod({ top: 'white' }) },
      metoddab: { n: 'METOD w L, blat jak dąb', build: () => metod({ top: 'oak_natural' }) },
      metodu: { n: 'METOD w U (najwięcej blatu)', build: () => metodU() },
      premium: { n: 'METOD w L ze sprzętem w zabudowie', build: () => metod({ top: 'oak_natural', fridge: 'fortoft', built: true, premium: true }) },
    },
  },

  bed: {
    n: 'Sypialnia', v: {
      malm: { n: 'Łóżko 160 z pojemnikiem, szafa 200', build: () => bedroom({ bed: 'malm160' }) },
      tapicer: { n: 'Łóżko 160 tapicerowane z szufladami, szafa 200', build: () => bedroom({}) },
      prosta: { n: 'Lekkie łóżko 160, szafa 200', build: () => bedroom({ bed: 'ramnefjall160', ward: 'pax200gb' }) },
      schowki: { n: 'Łóżko z szufladami, szafa z drzwiami 200', build: () => bedroom({ bed: 'brimnes160', ward: 'forsand200', night: 'hauga_n', curtain: 'annakajsa' }) },
      premium: { n: 'Dębowe łóżko, szafa 250 na całą ścianę', build: () => bedroom({ bed: 'tonstad160', mat: 'mat160c', night: 'tonstad_n', ward: 'gullaberg250', shelf: null, curtain: 'annakajsa', lamp: 'sinnerlig' }) },
      budzet: {
        n: 'Łóżko 140 i szafy wolnostojące',
        build: () => join(bedroom({ bed: 'neiden140', mat: 'mat140a', ward: 'kleppstad117', wardX: 60, shelf: null, curtain: 'rosenmandel', lamp: 'skurup' }), [at('bedB', 'kleppstad79', 159)]),
      },
      biurko: {
        n: 'Łóżko 140 i biurko z własnym gniazdkiem',
        build: () => join(
          [P('kleppstad140', 79, 108, 0), at('bedR', 'micke105', 92), P('jarvfjallet', 190, 92, 270),
            at('bedB', 'pax200', 100), at('bedB', 'billy40', 222, 0, later), P('fridans80', 125, 2, 0), P('fridans80', 206, 2, 0), P('regnskur', 127.5, 157, 0)],
          E(X('mat140b'), ...DESK_KIT),
        ),
      },
      dziecko: {
        n: 'Pokój dziecka: łóżko z dolnym spaniem, biurko',
        build: () => join(
          [P('slakt90', 49, 104, 180), at('bedT', 'micke105', 170), P('flintan', 170, 80, 180), at('bedR', 'kallax77', 152), at('bedB', 'pax200', 100), at('bedB', 'billy40', 222, 0, later),
            P('fridans80', 125, 2, 0), P('fridans80', 206, 2, 0), P('regnskur', 127.5, 157, 0), P('tiphede120', 165, 210, 90)],
          E(X('mat90a'), X('skurup_b'), X('skubb', { qty: 2, ...later })),
        ),
      },
      niemowle: {
        n: 'Łóżko 160 i łóżeczko dziecięce',
        build: () => join(
          bedroom({ ward: 'forsand100', wardX: 178, shelf: null }),
          [P('gulliver', 64, 339.5, 90), at('bedB', 'billy40', 249, 0, later)],
        ),
      },
    },
  },

  hall: {
    n: 'Przedpokój', v: {
      szafa: { n: 'Szafa 150 o głębokości 43 cm', build: () => hall({}) },
      ciemna: { n: 'Szafa 150 ciemnoszara', build: () => hall({ ward: 'hall150g' }) },
      niska: { n: 'Szafa 150 o wysokości 201 cm, walizki na górze', build: () => hall({ ward: 'hall150n' }) },
      wieszak: {
        n: 'Wieszak, ławka i TRONES (tanio)',
        build: () => ({
          items: [
            at('hallR', 'mackapar_w', 440), at('hallR', 'tjusig_l', 440, 0, now),
            at('hallR', 'trones', 530, 0, { elev: 20, note: 'w paczce są 2 sztuki' }), at('hallR', 'trones', 530, 0, { elev: 61, price: 0, partOf: 'trones', link: '' }),
            at('hallL', 'lindbyn40', 415), P('frihult_s', 324.5, 484, 0),
          ],
          extras: [],
        }),
      },
    },
  },

  bath: {
    n: 'Łazienka', v: {
      std: { n: 'Pralka, regał nad nią, szafka z lustrem', build: () => bath({}) },
      slupek: { n: 'Z dodatkowym słupkiem na kosmetyki', build: () => bath({ tall: 'nysjon40' }) },
      tanio: { n: 'Pralka i wąska półka (tanio)', build: () => bath({ budget: true, mirror: 'enhet40l' }) },
      premium: { n: 'Pralko-suszarka, FAXÄLVEN, słupek', build: () => bath({ washer: 'uddarp_ps', mirror: 'faxalven60', tall: 'nysjon40' }) },
    },
  },

  balcony: {
    n: 'Balkon', v: {
      fejan: { n: 'Stolik i dwa krzesła', build: () => ({ items: [P('fejan', 430, -118, 0), P('fejan_k', 384, -118, 270, { price: 0, partOf: 'fejan', link: '' }), P('fejan_k', 476, -118, 90, { price: 0, partOf: 'fejan', link: '' })], extras: [] }) },
      djupon: { n: 'Drewniany komplet i lampka solarna', build: () => ({ items: [P('djupon', 393, -158, 0), P('askholmen_k', 374, -112, 180, { price: 0, partOf: 'djupon', link: '' }), P('askholmen_k', 412, -112, 180, { price: 0, partOf: 'djupon', link: '' })], extras: [X('solarvet', later)] }) },
      lounge: { n: 'Dwa fotele, deski na podłodze', build: () => ({ items: [P('bondholmen_f', 391, -86, 180), P('bondholmen_f', 469, -86, 180), P('gladom', 430, -160, 0, later)], extras: [X('runnen', { qty: 5, ...later }), X('solarvet', later)] }) },
      pusty: { n: 'Bez mebli', build: () => ({ items: [], extras: [] }) },
    },
  },
};

// ---- kuchnie
function knoxhult(upper) {
  return {
    items: [
      at('kitL', 'lagan_l', 412, 5),
      at('kitB', 'k_120n', 482, 0, { w: 60, params: { sink: true }, name: 'KNOXHULT szafka 120 z wnęką na zmywarkę (tu: część ze zlewem)' }),
      at('kitB', 'zm60w', 542),
      at('kitB', 'k_nar', 633),
      at('kitR', 'k_sz40', 426.9),
      at('kitR', 'kuchenka', 476.9, 0, STD_STOVE),
      at('kitR', 'okap_juno', 476.9),
      at('kitB', 'k_g120', 512),
      ...(upper ? [at('kitB', 'k_g60', 602), at('kitR', 'k_g40', 426.9)] : []),
      P('skurup3', 556, 433, 0),
    ],
    extras: [X('fyndig'), X('lagan_b')],
  };
}
// wąska maskownica albo pusty narożnik pod blatem: docina się ją z panelu, nie jest osobną szafką
const blenda = (x, y, w, d, o = {}) => ({ ...P('m_p30', x, y, 180), prod: undefined, price: 0, link: '', partOf: 'panel', name: `Blenda ${w} cm przy ścianie`, w, d, ...o });
function metod({ top = 'white', fridge = 'alingsas', built = false, premium = false }) {
  const T = { mat2: top };
  const wood = top !== 'white';
  return {
    items: [
      at('kitL', fridge, 413.5, 4.5),
      blenda(454, 537, 4, 62, T),
      at('kitB', 'm_p30', 471, 0, T),
      at('kitB', 'm_zl60', 516, 0, T),
      at('kitB', 'zm60', 576, 0, T),
      P('m_nar88', 650, 524, 180, T),
      built ? at('kitR', 'm_pie60', 450, 0, T) : at('kitR', 'kuchenka', 449.8, 0, STD_STOVE),
      at('kitR', 'm_p30', 405, 0, T),
      premium ? at('kitR', 'okap_szafka', 450, 0, { name: 'METOD szafka okapowa 60×80' }) : at('kitR', 'okap_juno', 450),
      { ...blenda(454, 548.5, 4, 39, { h: 80, elev: 145 }), type: 'kwall' }, at('kitB', 'm_g60', 486), at('kitB', 'm_g60', 546), at('kitB', 'm_g60', 606),
      P('skurup3', 556, 433, 0),
    ],
    extras: [
      X('front_zm60'), X(wood ? 'blat246d' : 'blat246'), X(wood ? 'blat186d' : 'blat186'), X('nozki8', { qty: built ? 9 : 8 }), X('szyna_m', { qty: 3 }), X('cokol', { qty: 2 }), X('panel_m', { note: 'na blendy przy ścianie' }),
      X(premium ? 'kilsviken' : 'boholmen'), X('lagan_b'),
      ...(premium ? [X('okap_un', { name: 'UNDERVERK okap do szafki 60' })] : []),
      ...(built ? [X('piekarnik_s'), X('plyta')] : []),
      ...(premium ? [X('mittled60', { qty: 3, ...later })] : []),
    ],
  };
}
function metodU() {
  const T = { mat2: 'white' };
  const corner = (x, y, w, d) => blenda(x, y, w, d, { ...T, name: 'Narożnik: blat i blenda (bez szafki)' });
  return {
    items: [
      at('kitL', 'alingsas', 413.4, 4.5), at('kitL', 'm_sz60', 473.6, 0, T), corner(486, 535.8, 68, 64.4),
      at('kitB', 'm_zl60', 550, 0, T), at('kitB', 'zm45', 602.5, 0, T), corner(659.5, 534.5, 69, 67),
      at('kitR', 'kuchenka', 471, 0, STD_STOVE), at('kitR', 'm_sz40', 421, 0, T), at('kitR', 'm_p20', 391, 0, T), at('kitR', 'okap_juno', 471),
      at('kitL', 'm_g60', 474), at('kitB', 'm_g80', 531.5), at('kitB', 'm_g60', 601.5), at('kitR', 'm_g40', 421),
      P('skurup3', 573, 433, 0),
    ],
    extras: [X('front_zm45'), X('blat246', { qty: 2 }), X('nozki8', { qty: 7 }), X('szyna_m', { qty: 3 }), X('cokol', { qty: 2 }), X('panel_m', { note: 'na blendy w narożnikach' }), X('boholmen'), X('lagan_b')],
  };
}

// ---- sypialnia: łóżko na środku lewej ściany, dokładnie między gniazdkami (y = 34 i 218)
function bedroom({ bed = 'gladstad160s', mat = 'mat160a', night = 'knarrevik', ward = 'pax200', wardX = null, shelf = 'billy40', curtain = 'majgull', lamp = 'regnskur', rod = 'hugad' }) {
  const b = product(bed), n = product(night), w = product(ward);
  const cy = 126;
  const wx = wardX ?? w.w / 2;
  const items = [
    at('bedL', bed, cy),
    at('bedL', night, cy - b.w / 2 - n.w / 2 - 0.5), at('bedL', night, cy + b.w / 2 + n.w / 2 + 0.5),
    at('bedB', ward, wx),
    at('bedT', curtain, 165, 0, { w: 210 }),
    P(lamp, 127.5, 157, 0),
  ];
  if (shelf && w.w + product(shelf).w <= 266) items.push(at('bedB', shelf, wx + w.w / 2 + product(shelf).w / 2 + 2, 0, later));
  return { items, extras: [X(mat), X(rod)] };
}

// ---- przedpokój: szafa 43 cm (zwykła 60 zabrałaby przejście), tablica bezpieczników zostaje odsłonięta
function hall({ ward = 'hall150', shoe = 'bissa', mirror = 'lindbyn40' }) {
  const s = product(shoe);
  return { items: [at('hallR', ward, 459), at('hallR', shoe, 535.5 + s.w / 2), at('hallL', mirror, 415), P('frihult_s', 324.5, 484, 0)], extras: [] };
}

// ---- łazienka: pralka pod swoim gniazdkiem, półka nad nią, szafka z lustrem nad umywalką
function bath({ washer = 'uddarp7', mirror = 'lettan60', tall = null, budget = false }) {
  return {
    items: [
      at('bathT', washer, 200, 5),
      at('bathT', 'nysjon_pr', 200, 1, { elev: 95, h: 95, name: 'NYSJÖN regał nad pralkę 65×190' }),
      at('bathB', mirror, 178.5),
      tall ? at('bathT', tall, 146) : at('bathT', budget ? 'vesken' : 'branas', 142, 1),
      P('frihult_s', 153, 491, 0),
      P('toftlund', 118, 500, 90),
    ],
    extras: [X('parawan')],
  };
}

// ------------------------------------------------------------------ gotowe układy
// Układ = po jednym wariancie z każdego pokoju. pros/cons – plusy i minusy, who – dla kogo.
export const PLANS = {
  klasyk: {
    n: 'Klasyk', d: 'Trzyosobowa sofa naprzeciw telewizora, rozkładany stół przy wejściu do kuchni.', who: 'para, bez kombinowania',
    rooms: { living: 'klasyk', kitchen: 'knox', bed: 'malm', hall: 'szafa', bath: 'std', balcony: 'fejan' },
    pros: ['Telewizor stoi przy gniazdach 230 V, internetu i anteny', 'Stół 80×70 rozkłada się do 120 cm', 'Szerokie przejście na balkon i do kuchni'],
    cons: ['Nie ma stałego miejsca do pracy', 'Goście śpią na zwykłej sofie', 'Szafki kuchenne na styk: zmierz wnękę przed zakupem'],
  },
  kino: {
    n: 'Kino domowe 77"', d: 'Największy ekran, sofa z szezlongiem i zasłony zaciemniające. Zamiast stołu – stolik barowy.', who: 'filmy, sport i konsola',
    rooms: { living: 'kino', kitchen: 'knox', bed: 'tapicer', hall: 'ciemna', bath: 'std', balcony: 'lounge' },
    pros: ['77" z tej odległości wypełnia widok prawie jak w kinie', 'Zaciemnienie, bo rano słońce świeci prosto w okna', 'Szezlong stoi od strony okna, przejście zostaje wolne'],
    cons: ['Je się przy stoliku barowym, najwyżej we dwoje', 'Sofa bez funkcji spania', 'Szafki kuchenne na styk: zmierz wnękę przed zakupem'],
  },
  strefy: {
    n: 'Sofa na środku', d: 'Sofa odsunięta od ściany dzieli salon: z przodu telewizor, z tyłu biurko przy własnym gniazdku.', who: 'praca w domu i filmy z bliska',
    rooms: { living: 'strefy', kitchen: 'knox', bed: 'prosta', hall: 'szafa', bath: 'std', balcony: 'fejan' },
    pros: ['Biurko ma gniazdko tuż obok i światło dzienne z boku', '65" z 2 m wygląda jak znacznie większy ekran', 'Oparcie sofy oddziela pracę od odpoczynku'],
    cons: ['Salon jest gęściej zastawiony', 'Internet przy biurku tylko przez Wi-Fi', '77" byłby już za blisko', 'Szafki kuchenne na styk: zmierz wnękę przed zakupem'],
  },
  praca: {
    n: 'Biurko z internetem po kablu', d: 'Duże biurko przy prawej ścianie, pół metra od gniazda RJ45. Stół składa się do 26 cm.', who: 'praca zdalna, granie, duże pliki',
    rooms: { living: 'praca', kitchen: 'metod', bed: 'tapicer', hall: 'szafa', bath: 'std', balcony: 'fejan' },
    pros: ['Komputer działa na kablu, bez Wi-Fi', 'Biurko 120×70 z regulacją wysokości i wygodne krzesło', 'Środek pokoju zostaje wolny'],
    cons: ['Stół trzeba rozkładać przed posiłkiem', 'Biurko widać z sofy'],
  },
  goscie: {
    n: 'Spanie dla gości', d: 'Sofa rozkładana 140×200 i stół dla czterech osób, a po rozłożeniu dla sześciu.', who: 'rodzina i znajomi zostają na noc',
    rooms: { living: 'goscie', kitchen: 'knox', bed: 'tapicer', hall: 'szafa', bath: 'std', balcony: 'djupon' },
    pros: ['Dodatkowe łóżko 140×200 dla dwóch osób', 'Stół 120 cm rozkłada się do 170 cm', 'Stolik na kółkach odjeżdża, gdy rozkładasz sofę'],
    cons: ['Większy stół zwęża wejście do kuchni', 'Szafka 146 cm: telewizor 77" (761, 811) trzeba powiesić', 'Szafki kuchenne na styk: zmierz wnękę przed zakupem'],
  },
  budzet: {
    n: 'Najtaniej na start', d: 'Wszystko, co potrzebne od pierwszej nocy, z najtańszych serii. Resztę dokupisz później.', who: 'przeprowadzka z małym budżetem',
    rooms: { living: 'budzet', kitchen: 'knoxmini', bed: 'budzet', hall: 'wieszak', bath: 'tanio', balcony: 'fejan' },
    pros: ['Najniższa kwota ze wszystkich układów', 'Kompletna kuchnia ze zmywarką', 'Szafki KNOXHULT kupujesz z blatem, bez projektowania'],
    cons: ['Mniejsza sofa i łóżko 140', 'Mało szaf', 'Meble mniej trwałe', 'Szafki kuchenne na styk: zmierz wnękę przed zakupem'],
  },
  rodzina: {
    n: 'Rodzina 2+1', d: 'Sypialnia staje się pokojem dziecka, a rodzice śpią na rozkładanej sofie w salonie.', who: 'z dzieckiem w wieku szkolnym',
    rooms: { living: 'rodzina', kitchen: 'metod', bed: 'dziecko', hall: 'szafa', bath: 'slupek', balcony: 'fejan' },
    pros: ['Dziecko ma własny pokój z biurkiem przy oknie i zapasowym spaniem', 'Sofa HYLTARP ma prawdziwy materac 140×200', 'Komoda w salonie na rzeczy rodziców'],
    cons: ['Rodzice rozkładają łóżko co wieczór', 'Rozłożona sofa sięga prawie do drzwi balkonowych'],
  },
  schowki: {
    n: 'Maksimum schowków', d: 'Regały po obu stronach telewizora, kuchnia w kształcie U, łóżko z szufladami i szafa do sufitu.', who: 'dużo książek, ubrań i sprzętu',
    rooms: { living: 'schowki', kitchen: 'metodu', bed: 'schowki', hall: 'szafa', bath: 'slupek', balcony: 'fejan' },
    pros: ['Najwięcej miejsca na rzeczy ze wszystkich układów', '77" mieści się między regałami, a gniazda są za szafką', 'W kuchni o jedną trzecią więcej blatu'],
    cons: ['Pełna ściana mebli po stronie telewizora', 'Stół składany, zmywarka tylko 45 cm'],
  },
  biurko: {
    n: 'Biurko w sypialni, duży stół', d: 'Praca za zamkniętymi drzwiami, a w salonie stół dla sześciu osób i fotel przy oknie.', who: 'dwie osoby, jedna pracuje z domu',
    rooms: { living: 'stol', kitchen: 'metoddab', bed: 'biurko', hall: 'szafa', bath: 'std', balcony: 'djupon' },
    pros: ['Biurko ma własne gniazdko i ciszę', 'Stół 130 cm rozkłada się do 190 cm', 'Gniazdko jest też przy poduszce'],
    cons: ['Łóżko 140 stoi w rogu – wchodzi się z jednej strony', 'Jeśli pod oknem będzie grzejnik, łóżko trzeba odsunąć'],
  },
  premium: {
    n: 'Premium: dąb i lamele', d: 'Kolekcja STOCKHOLM, 77" z Ambilightem z czterech stron na tle lameli, kuchnia z blatem jak dąb i sprzętem w zabudowie.', who: 'raz, a porządnie',
    rooms: { living: 'premium', kitchen: 'premium', bed: 'premium', hall: 'szafa', bath: 'premium', balcony: 'lounge' },
    pros: ['Ambilight z czterech stron podświetla lamele', 'Szafka, stolik i stół w tym samym drewnie', 'Szafa GULLABERG 250 cm na całą szerokość ściany'],
    cons: ['Najdroższy układ', 'W lamelach trzeba wyciąć otwory na gniazda', 'Sofa dwuosobowa'],
  },
};

const FACES = { tv: 'prawa:W:living', bed: 'lewa:E:bed', sofa: 'syp:E:living' };
export const DEFAULT_PALETTE = 'standard';
export const ROOM_KEYS = Object.keys(ROOM_VARIANTS);
// domyślny telewizor układu zależy od wariantu salonu
export const defaultTv = (rooms) => ROOM_VARIANTS.living.v[rooms.living]?.tv || 'tv65_761';

// Meble i dodatki jednego pokoju
export function buildRoom(room, variant, o = {}) {
  const v = ROOM_VARIANTS[room]?.v[variant];
  if (!v) return { items: [], extras: [] };
  const r = v.build(o);
  return { items: r.items, extras: r.extras.map((x) => ({ ...x, room })) };
}
const cost = (r) => Math.round([...r.items, ...r.extras].reduce((a, x) => a + (Number(x.price) || 0) * (x.qty || 1), 0));
const roomCache = new Map();
// koszt wariantu pokoju (salon – bez telewizora)
export function roomCost(room, variant) {
  const key = room + '/' + variant;
  if (!roomCache.has(key)) {
    const r = buildRoom(room, variant);
    roomCache.set(key, cost({ items: r.items.filter((i) => i.type !== 'tv'), extras: r.extras }));
  }
  return roomCache.get(key);
}

// plan: klucz z PLANS; opcje: palette, tv (klucz telewizora), mount ('stand' | 'wall'), rooms (podmiany wariantów pokoi)
export function buildArrangement(planId, { palette = DEFAULT_PALETTE, tv = null, mount = 'stand', rooms = {} } = {}) {
  const plan = PLANS[planId];
  if (!plan) return null;
  const R = { ...plan.rooms, ...rooms };
  const changed = ROOM_KEYS.filter((k) => R[k] !== plan.rooms[k]);
  const Pal = PALETTES[palette] || PALETTES[DEFAULT_PALETTE];
  const L = LAYOUTS[LAYOUT_ID];
  const parts = ROOM_KEYS.map((k) => buildRoom(k, R[k], { tv, mount }));
  const { finishes, floors } = paletteFinishes(L, Pal);
  const id = [planId, palette, tv || '', mount === 'wall' ? 'w' : '', ...changed.map((k) => k + '=' + R[k])].join('__');
  return {
    id, plan: planId, palette, tv: tv || defaultTv(R), mount, rooms: R, layoutId: LAYOUT_ID, name: plan.n + (changed.length ? ' (zmieniony)' : ''),
    items: parts.flatMap((p) => p.items), extras: parts.flatMap((p) => p.extras), finishes, floors,
    settings: { ...Pal.set, palette, mix: { plan: planId, tv, mount, rooms: R } }, fixedMats: {},
  };
}
// „Projekt” do policzenia analizy i kosztów bez zapisywania
export function arrangementProject(A) {
  const L = LAYOUTS[LAYOUT_ID];
  const fixed = L.fixed.map((f) => ({ elev: 0, mat: 'white', mat2: 'white', params: {}, ...f, fixed: true }));
  return { layout: L, items: [...fixed, ...A.items.map((it, i) => ({ ...it, id: 'a' + i }))], extras: A.extras, settings: A.settings };
}

// Czy ktoś poprawił wymiary pokoi (np. po pomiarze przy odbiorze)
export function layoutChanged(L) {
  const L0 = LAYOUTS[LAYOUT_ID];
  return L.height !== L0.height || L0.rooms.some((r) => {
    const q = L.rooms.find((x) => x.id === r.id);
    return !q || q.poly.length !== r.poly.length || q.poly.some(([x, y], i) => Math.abs(x - r.poly[i][0]) > 0.5 || Math.abs(y - r.poly[i][1]) > 0.5);
  });
}
// Układy są ustawione co do centymetra w wymiarach z projektu. Gdy pokoje mają inne wymiary, meble idą za ścianami.
export const fitToLayout = (items, L) => (layoutChanged(L) ? moveItems(LAYOUTS[LAYOUT_ID], L, items) : items);

// wykończenia ścian i podłóg według palety
export function paletteFinishes(L, Pal) {
  const finishes = {};
  const floors = {};
  for (const f of computeFaces(L)) {
    const r = L.rooms.find((x) => x.id === f.room);
    if (!r) continue;
    finishes[f.key] = r.kind === 'bath' ? Pal.bath : Pal.walls;
  }
  for (const [role, key] of Object.entries(FACES)) {
    const fin = Pal[role + 'Wall'];
    if (fin && key in finishes) finishes[key] = fin;
  }
  for (const r of L.rooms) floors[r.id] = r.kind === 'bath' ? Pal.bathFloor : Pal.floor;
  return { finishes, floors };
}

// Nałożenie samej palety na istniejący projekt: ściany, podłogi, stolarka. Meble „na próbę” – tylko na życzenie,
// bo produkty ze sklepu mają swoje prawdziwe kolory.
export function applyPalette(p, palId, { furniture = false } = {}) {
  const Pal = PALETTES[palId];
  const L = p.layout;
  const { finishes, floors } = paletteFinishes(L, Pal);
  p.finishes = finishes;
  for (const r of L.rooms) if (floors[r.id]) r.floor = floors[r.id];
  Object.assign(p.settings, Pal.set, { palette: palId });
  if (!furniture) return;
  const m = Pal.m;
  const set = (it, a, b) => {
    it.mat = a;
    if (b) it.mat2 = b;
  };
  for (const it of p.items) {
    if (it.type === 'kbase') set(it, m.front, m.top);
    else if (it.type === 'kwall' && !it.params?.open) set(it, m.upper);
    else if (it.type === 'ktall') set(it, m.front);
    else if (it.type === 'wardrobe') set(it, m.ward, m.ward2);
    else if (it.type === 'sofa' || it.type === 'corner') set(it, m.sofa, m.leg);
    else if (it.type === 'bed') set(it, m.bed, m.linen);
    else if (it.type === 'coffeetable' || it.type === 'table') set(it, m.wood, m.metal);
    else if (it.type === 'tvstand') set(it, m.wood, m.rtv2);
    else if (it.type === 'rug' && !it.params?.round) set(it, m.rug[0], m.rug[1]);
    else if (it.type === 'curtain') set(it, m.curtain);
  }
}

// kolory do podglądu palety: tylko to, co paleta zmienia – ściany, podłogi, łazienka, drzwi
export function paletteSwatches(P) {
  const fc = (k) => (k && FINISHES[k] ? FINISHES[k].c : null);
  return [
    [fc(P.walls), 'Ściany: ' + FINISHES[P.walls]?.n],
    [fc(P.sofaWall || P.bedWall), 'Akcent: ' + (FINISHES[P.sofaWall || P.bedWall]?.n || '')],
    [fc(P.tvWall), 'Za TV: ' + (FINISHES[P.tvWall]?.n || '')],
    [FLOORS[P.floor]?.c, 'Podłoga: ' + FLOORS[P.floor]?.n],
    [fc(P.bath), 'Łazienka: ' + (FINISHES[P.bath]?.n || '')],
    [MATS[P.set?.doorColor]?.c, 'Drzwi: ' + (MATS[P.set?.doorColor]?.n || '')],
  ].filter(([c]) => c);
}
