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
  // --- Drewno ---
  oak_artisan: { n: 'Dąb artisan', c: '#b6875a', r: 0.55, tex: 'oak_artisan', g: 'Drewno' },
  oak_natural: { n: 'Dąb naturalny', c: '#cfae84', r: 0.55, tex: 'oak_natural', g: 'Drewno' },
  oak_black: { n: 'Dąb czarny', c: '#2a2724', r: 0.6, tex: 'oak_black', g: 'Drewno' },
  // --- Tkaniny ---
  fab_light: { n: 'Tkanina jasnoszara', c: '#c6c5c2', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  fab_grey: { n: 'Tkanina szara', c: '#8b8c8d', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  fab_graphite: { n: 'Tkanina grafitowa', c: '#4a4b4e', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  fab_black: { n: 'Tkanina czarna', c: '#262628', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  boucle: { n: 'Bouclé ecru', c: '#e6e1d6', r: 1, tex: 'boucle', g: 'Tkaniny' },
  velvet_grey: { n: 'Welur szary', c: '#77797c', r: 0.55, g: 'Tkaniny' },
  leather_black: { n: 'Skóra czarna', c: '#1f1f20', r: 0.4, g: 'Tkaniny' },
  linen_white: { n: 'Pościel biała', c: '#f3f2ee', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  linen_grey: { n: 'Pościel szara', c: '#b5b4b1', r: 0.95, tex: 'fabric', g: 'Tkaniny' },
  // --- Kamień / beton ---
  concrete: { n: 'Beton dekoracyjny', c: '#a8a6a2', r: 0.9, tex: 'concrete', g: 'Kamień' },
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
};

// Wykończenia ścian
export const FINISHES = {
  paint_white: { n: 'Farba biała', c: '#f1f0ed', g: 'Farby' },
  paint_warm: { n: 'Farba złamana biel', c: '#e9e4da', g: 'Farby' },
  paint_light_grey: { n: 'Farba jasnoszara', c: '#d3d3d0', g: 'Farby' },
  paint_grey: { n: 'Farba szara', c: '#a3a4a3', g: 'Farby' },
  paint_graphite: { n: 'Farba grafitowa', c: '#4b4d50', g: 'Farby' },
  paint_black: { n: 'Farba czarna', c: '#252527', g: 'Farby' },
  concrete_panels: { n: 'Beton dekoracyjny – płyty', c: '#a9a7a3', tex: 'concrete_panels', size: [2.4, 1.2], g: 'Beton i kamień' },
  concrete: { n: 'Beton architektoniczny gładki', c: '#aeaca8', tex: 'concrete', size: [2, 2], g: 'Beton i kamień' },
  brick_white: { n: 'Cegła biała', c: '#ece9e3', tex: 'brick_white', size: [1, 1], g: 'Beton i kamień' },
  marble: { n: 'Spiek marmur', c: '#ecebe8', tex: 'marble', size: [1.2, 2.4], g: 'Beton i kamień' },
  slats_oak: { n: 'Lamele dąb artisan (czarny filc)', c: '#9c7350', slats: { mat: 'oak_artisan', back: '#151515' }, g: 'Lamele' },
  slats_black: { n: 'Lamele czarne', c: '#1d1d1d', slats: { mat: 'black', back: '#0d0d0d' }, g: 'Lamele' },
  slats_grey: { n: 'Lamele grafitowe', c: '#4a4b4e', slats: { mat: 'graphite', back: '#1a1a1a' }, g: 'Lamele' },
  slats_white: { n: 'Lamele białe', c: '#e9e9e7', slats: { mat: 'white', back: '#cfcfcc' }, g: 'Lamele' },
  tiles_white: { n: 'Płytki białe 30×60', c: '#f2f2f1', tex: 'tiles_wall_white', size: [1.2, 1.2], g: 'Płytki' },
  tiles_grey: { n: 'Płytki jasnoszare 60×120', c: '#cfcfcc', tex: 'tiles_wall_grey', size: [1.2, 2.4], g: 'Płytki' },
  tiles_graphite: { n: 'Płytki grafitowe 60×120', c: '#4b4c4e', tex: 'tiles_wall_graphite', size: [1.2, 2.4], g: 'Płytki' },
  tiles_black_hex: { n: 'Płytki czarne heksagon', c: '#2b2b2d', tex: 'tiles_hex_black', size: [0.6, 0.6], g: 'Płytki' },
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
