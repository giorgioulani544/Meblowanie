// Materiały mebli, podłóg i wykończeń ścian.
// c  – kolor bazowy (sRGB), r – chropowatość, m – metaliczność, tex – tekstura proceduralna

export const MATS = {
  // --- Kolory (czerń / biel / szarości) ---
  white: { n: 'Biały mat', c: '#f1f1ef', r: 0.7, g: 'Kolory' },
  white_gloss: { n: 'Biały połysk', c: '#f7f7f6', r: 0.15, g: 'Kolory' },
  cream: { n: 'Złamana biel', c: '#ebe6dc', r: 0.75, g: 'Kolory' },
  light_grey: { n: 'Jasnoszary', c: '#cdcdcb', r: 0.7, g: 'Kolory' },
  grey: { n: 'Szary', c: '#9b9c9b', r: 0.7, g: 'Kolory' },
  dark_grey: { n: 'Ciemnoszary', c: '#6a6b6d', r: 0.7, g: 'Kolory' },
  graphite: { n: 'Grafit', c: '#46484b', r: 0.65, g: 'Kolory' },
  black: { n: 'Czarny mat', c: '#1d1d1f', r: 0.65, g: 'Kolory' },
  black_gloss: { n: 'Czarny połysk', c: '#151517', r: 0.15, g: 'Kolory' },
  beige: { n: 'Beż piaskowy', c: '#d6c8b2', r: 0.7, g: 'Kolory' },
  greige: { n: 'Greige', c: '#bab2a6', r: 0.7, g: 'Kolory' },
  taupe: { n: 'Taupe', c: '#8c8075', r: 0.7, g: 'Kolory' },
  sage: { n: 'Szałwiowy', c: '#98a38c', r: 0.7, g: 'Kolory' },
  green_dark: { n: 'Butelkowa zieleń', c: '#2f4a3e', r: 0.65, g: 'Kolory' },
  navy: { n: 'Granat', c: '#26324a', r: 0.65, g: 'Kolory' },
  terracotta: { n: 'Terakota', c: '#b46a4b', r: 0.75, g: 'Kolory' },
  // --- Drewno ---
  oak_artisan: { n: 'Dąb artisan', c: '#b6875a', r: 0.55, tex: 'oak_artisan', g: 'Drewno' },
  oak_natural: { n: 'Dąb naturalny', c: '#cfae84', r: 0.55, tex: 'oak_natural', g: 'Drewno' },
  oak_black: { n: 'Dąb czarny', c: '#2a2724', r: 0.6, tex: 'oak_black', g: 'Drewno' },
  oak_white: { n: 'Dąb bielony', c: '#dccfbb', r: 0.6, tex: 'oak_white', g: 'Drewno' },
  walnut: { n: 'Orzech amerykański', c: '#6a4a34', r: 0.5, tex: 'walnut', g: 'Drewno' },
  rattan: { n: 'Rattan / plecionka', c: '#c39b67', r: 0.85, tex: 'rattan', g: 'Drewno' },
  // --- Tkaniny ---
  fab_light: { n: 'Tkanina jasnoszara', c: '#c6c5c2', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  fab_grey: { n: 'Tkanina szara', c: '#8b8c8d', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  fab_graphite: { n: 'Tkanina grafitowa', c: '#4a4b4e', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  fab_black: { n: 'Tkanina czarna', c: '#262628', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  boucle: { n: 'Bouclé ecru', c: '#e6e1d6', r: 1, tex: 'boucle', g: 'Tkaniny' },
  boucle_grey: { n: 'Bouclé szare', c: '#b9b5ae', r: 1, tex: 'boucle', g: 'Tkaniny' },
  fab_beige: { n: 'Tkanina beżowa', c: '#cdbfa8', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  fab_taupe: { n: 'Tkanina taupe', c: '#8e8276', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  fab_sage: { n: 'Tkanina szałwiowa', c: '#8c9882', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  velvet_green: { n: 'Welur butelkowa zieleń', c: '#2e4d41', r: 0.55, g: 'Tkaniny' },
  velvet_navy: { n: 'Welur granatowy', c: '#283552', r: 0.55, g: 'Tkaniny' },
  leather_cognac: { n: 'Skóra koniak', c: '#8a5430', r: 0.45, g: 'Tkaniny' },
  velvet_grey: { n: 'Welur szary', c: '#77797c', r: 0.55, g: 'Tkaniny' },
  leather_black: { n: 'Skóra czarna', c: '#1f1f20', r: 0.4, g: 'Tkaniny' },
  linen_white: { n: 'Pościel biała', c: '#f3f2ee', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  linen_grey: { n: 'Pościel szara', c: '#b5b4b1', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  // --- Kamień / beton ---
  concrete: { n: 'Beton dekoracyjny', c: '#a8a6a2', r: 0.9, tex: 'concrete', g: 'Kamień' },
  concrete_dark: { n: 'Beton ciemny', c: '#6e6d6b', r: 0.9, tex: 'concrete_dark', g: 'Kamień' },
  travertine: { n: 'Trawertyn', c: '#d8c8ae', r: 0.6, tex: 'travertine', g: 'Kamień' },
  marble_white: { n: 'Spiek marmur biały', c: '#eeeeec', r: 0.25, tex: 'marble', g: 'Kamień' },
  stone_black: { n: 'Spiek czarny', c: '#2a2a2b', r: 0.35, tex: 'stone_dark', g: 'Kamień' },
  // --- Metal / szkło / inne ---
  metal_black: { n: 'Metal czarny', c: '#222224', r: 0.45, m: 0.6, g: 'Inne' },
  steel: { n: 'Stal szczotkowana', c: '#b4b6b8', r: 0.35, m: 0.9, g: 'Inne' },
  chrome: { n: 'Chrom', c: '#dcdcdc', r: 0.08, m: 1, g: 'Inne' },
  gold: { n: 'Złoty / mosiądz', c: '#c8a45c', r: 0.3, m: 1, g: 'Inne' },
  glass: { n: 'Szkło', c: '#dfeaee', r: 0.05, o: 0.25, g: 'Inne' },
  glass_smoke: { n: 'Szkło grafitowe', c: '#3a3d40', r: 0.05, o: 0.45, g: 'Inne' },
  mirror: { n: 'Lustro', c: '#eef2f4', r: 0.02, m: 1, g: 'Inne' },
  ceramic: { n: 'Ceramika biała', c: '#f7f7f5', r: 0.2, g: 'Inne' },
  plant: { n: 'Zieleń', c: '#3e6a3a', r: 0.8, g: 'Inne' },
};

export const MAT_GROUPS = ['Kolory', 'Drewno', 'Tkaniny', 'Kamień', 'Inne'];

// Podłogi (pomieszczenia i strefy podłogi)
export const FLOORS = {
  oak_planks: { n: 'Panele dąb naturalny', c: '#d9bf9a', c2d: '#efe4d4', tex: 'floor_oak', size: [2, 2] },
  oak_artisan_planks: { n: 'Deska dąb artisan', c: '#c39a6b', c2d: '#e8d7c0', tex: 'floor_oak_artisan', size: [2, 2] },
  herringbone: { n: 'Jodełka dąb', c: '#cfb08a', c2d: '#ecdcc6', tex: 'floor_herring', size: [1.2, 1.2] },
  grey_planks: { n: 'Panele dąb szary', c: '#b9b6b0', c2d: '#e3e2df', tex: 'floor_greyoak', size: [2, 2] },
  microcement: { n: 'Mikrocement / beton', c: '#bdbab5', c2d: '#e1dfdb', tex: 'floor_concrete', size: [2, 2] },
  tiles_grey: { n: 'Płytki szare 60×60', c: '#a9aaab', c2d: '#dfe1e3', tex: 'floor_tiles_grey', size: [1.2, 1.2] },
  tiles_light: { n: 'Płytki jasne 120×60', c: '#dedcd7', c2d: '#eeedea', tex: 'floor_tiles_light', size: [2.4, 1.2] },
  tiles_black: { n: 'Płytki grafitowe 60×60', c: '#3b3c3e', c2d: '#c4c6c9', tex: 'floor_tiles_black', size: [1.2, 1.2] },
  terrazzo: { n: 'Lastryko jasne', c: '#e0ddd6', c2d: '#efede8', tex: 'floor_terrazzo', size: [1, 1] },
  white_oak_planks: { n: 'Panele dąb bielony', c: '#e2d7c6', c2d: '#f3ede4', tex: 'floor_whiteoak', size: [2, 2] },
  walnut_planks: { n: 'Deska orzech', c: '#7a5a42', c2d: '#d9c6b4', tex: 'floor_walnut', size: [2, 2] },
  herringbone_dark: { n: 'Jodełka dąb wędzony', c: '#8e6b4c', c2d: '#dccab6', tex: 'floor_herring_dark', size: [1.2, 1.2] },
  herringbone_white: { n: 'Jodełka dąb bielony', c: '#ddd2bf', c2d: '#f1ebe1', tex: 'floor_herring_white', size: [1.2, 1.2] },
  tiles_concrete: { n: 'Płytki beton 120×120', c: '#a19f9b', c2d: '#dddcd9', tex: 'floor_tiles_concrete', size: [2.4, 2.4] },
  tiles_beige: { n: 'Płytki beżowe 60×120', c: '#d3c7b4', c2d: '#ede6dc', tex: 'floor_tiles_beige', size: [2.4, 1.2] },
};

// Wykończenia ścian
export const FINISHES = {
  paint_white: { n: 'Farba biała', c: '#f1f0ed', g: 'Farby' },
  paint_warm: { n: 'Farba złamana biel', c: '#e9e4da', g: 'Farby' },
  paint_light_grey: { n: 'Farba jasnoszara', c: '#d3d3d0', g: 'Farby' },
  paint_grey: { n: 'Farba szara', c: '#a3a4a3', g: 'Farby' },
  paint_graphite: { n: 'Farba grafitowa', c: '#4b4d50', g: 'Farby' },
  paint_black: { n: 'Farba czarna', c: '#252527', g: 'Farby' },
  paint_beige: { n: 'Farba beżowa', c: '#e1d5c2', g: 'Farby' },
  paint_greige: { n: 'Farba greige', c: '#cac2b6', g: 'Farby' },
  paint_taupe: { n: 'Farba taupe', c: '#a39587', g: 'Farby' },
  paint_mocha: { n: 'Farba mokka', c: '#7c6859', g: 'Farby' },
  paint_sage: { n: 'Farba szałwiowa', c: '#b3bba6', g: 'Farby' },
  paint_green: { n: 'Farba butelkowa zieleń', c: '#3a5246', g: 'Farby' },
  paint_navy: { n: 'Farba granatowa', c: '#2f3b53', g: 'Farby' },
  paint_terracotta: { n: 'Farba terakota', c: '#c08566', g: 'Farby' },
  concrete_panels: { n: 'Beton dekoracyjny – płyty', c: '#a9a7a3', tex: 'concrete_panels', size: [2.4, 1.2], g: 'Beton i kamień' },
  concrete: { n: 'Beton architektoniczny gładki', c: '#aeaca8', tex: 'concrete', size: [2, 2], g: 'Beton i kamień' },
  concrete_light: { n: 'Beton jasny (mikrocement)', c: '#cfccc6', tex: 'concrete_light', size: [2, 2], g: 'Beton i kamień' },
  concrete_dark: { n: 'Beton ciemny (antracyt)', c: '#6e6d6b', tex: 'concrete_dark', size: [2, 2], g: 'Beton i kamień' },
  concrete_panels_dark: { n: 'Beton dekoracyjny – płyty ciemne', c: '#7a7976', tex: 'concrete_panels_dark', size: [2.4, 1.2], g: 'Beton i kamień' },
  limewash: { n: 'Tynk wapienny / stiuk beżowy', c: '#ddd2c2', tex: 'limewash', size: [2, 2], g: 'Beton i kamień' },
  travertine: { n: 'Spiek trawertyn', c: '#d8c8ae', tex: 'travertine', size: [1.2, 2.4], g: 'Beton i kamień' },
  brick_red: { n: 'Cegła rozbiórkowa', c: '#a8644a', tex: 'brick_red', size: [1, 1], g: 'Beton i kamień' },
  brick_white: { n: 'Cegła biała', c: '#ece9e3', tex: 'brick_white', size: [1, 1], g: 'Beton i kamień' },
  marble: { n: 'Spiek marmur', c: '#ecebe8', tex: 'marble', size: [1.2, 2.4], g: 'Beton i kamień' },
  slats_oak: { n: 'Lamele dąb artisan (czarny filc)', c: '#9c7350', slats: { mat: 'oak_artisan', back: '#151515' }, g: 'Lamele' },
  slats_black: { n: 'Lamele czarne', c: '#1d1d1d', slats: { mat: 'black', back: '#0d0d0d' }, g: 'Lamele' },
  slats_grey: { n: 'Lamele grafitowe', c: '#4a4b4e', slats: { mat: 'graphite', back: '#1a1a1a' }, g: 'Lamele' },
  slats_white: { n: 'Lamele białe', c: '#e9e9e7', slats: { mat: 'white', back: '#cfcfcc' }, g: 'Lamele' },
  slats_walnut: { n: 'Lamele orzech (czarny filc)', c: '#5a3f2c', slats: { mat: 'walnut', back: '#141414' }, g: 'Lamele' },
  slats_oak_nat: { n: 'Lamele dąb naturalny (szary filc)', c: '#b89a76', slats: { mat: 'oak_natural', back: '#3d3d3f' }, g: 'Lamele' },
  slats_white_oak: { n: 'Lamele dąb bielony (biały filc)', c: '#d8ccb8', slats: { mat: 'oak_white', back: '#e4e2dd' }, g: 'Lamele' },
  slats_sage: { n: 'Lamele szałwiowe', c: '#8f9a84', slats: { mat: 'sage', back: '#5e6658' }, g: 'Lamele' },
  tiles_white: { n: 'Płytki białe 30×60', c: '#f2f2f1', tex: 'tiles_wall_white', size: [1.2, 1.2], g: 'Płytki' },
  tiles_grey: { n: 'Płytki jasnoszare 60×120', c: '#cfcfcc', tex: 'tiles_wall_grey', size: [1.2, 2.4], g: 'Płytki' },
  tiles_graphite: { n: 'Płytki grafitowe 60×120', c: '#4b4c4e', tex: 'tiles_wall_graphite', size: [1.2, 2.4], g: 'Płytki' },
  tiles_black_hex: { n: 'Płytki czarne heksagon', c: '#2b2b2d', tex: 'tiles_hex_black', size: [0.6, 0.6], g: 'Płytki' },
  tiles_beige: { n: 'Płytki beżowe 60×120', c: '#d6cab7', tex: 'tiles_wall_beige', size: [1.2, 2.4], g: 'Płytki' },
  tiles_zellige_green: { n: 'Płytki zellige zielone 10×10', c: '#4f6b5c', tex: 'tiles_zellige_green', size: [0.6, 0.6], g: 'Płytki' },
  tiles_concrete: { n: 'Płytki beton 120×120', c: '#a4a29e', tex: 'floor_tiles_concrete', size: [2.4, 2.4], g: 'Płytki' },
};
export const FINISH_GROUPS = ['Farby', 'Beton i kamień', 'Lamele', 'Płytki'];

export const RUG_PATTERNS = {
  plain: 'Gładki',
  berber: 'Berber (romby)',
  stripes: 'Paski',
  geo: 'Geometryczny',
  border: 'Z obwódką',
  shaggy: 'Shaggy',
};

export function matColor(id) {
  return (MATS[id] && MATS[id].c) || (FINISHES[id] && FINISHES[id].c) || (FLOORS[id] && FLOORS[id].c) || '#999999';
}
