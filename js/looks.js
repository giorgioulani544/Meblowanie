// Wygląd konkretnych produktów w widoku 3D, odczytany ze zdjęć w sklepie. Czyste dane – bez DOM i three.js.
// Klucz = produkt z products-data.js. Pola trafiają do params modelu, więc zmiana tutaj działa też na meble zapisane w projektach.
//
// grid – podział bryły od frontu: C(…) = kolumny od lewej, R(…) = rzędy od góry; liczba = waga następnego elementu.
//   'd' drzwi lub szuflada, 'o' wnęka, 'g' szyba mleczna, 'm' siatka, '_' puste miejsce
// edge – grubość zewnętrznych ścianek [cm], inset – fronty między ściankami, lift – wysokość podstawy [cm]
// base – podstawa: 'plinth' cokół, 'sled' płozy, 'frame' stelaż, inaczej cztery nogi; legMat – ich materiał
// grip – uchwyt: 'cut' wycięcie, 'slot' szczelina, 'knob' gałka, 'bar' listwa, 'tab' zaczep na krawędzi

const C = (...a) => ['|', ...a];
const R = (...a) => ['/', ...a];
const rep = (n, e) => Array(n).fill(e);

const HASVIK = { rail: true };
const PAX = { grip: 'none', plinth: 'body' };
const PAX_FRAME = { ...PAX, panel: true };
const KALLAX = { edge: 3.8 };
const BILLY = { base: 'plinth', lift: 7 };
const WHITE_PLINTH = { plinth: 'white' };
const FOLD = { chair: 'fold' };
const FOLD_SLATS = { chair: 'fold', slats: true };

export const LOOKS = {
  // regały
  kallax77: { ...KALLAX, grid: C(...rep(2, R('o', 'o'))) },
  kallax112: { ...KALLAX, grid: C(...rep(3, R(...rep(4, 'o')))) },
  kallax42: { ...KALLAX, grid: R(...rep(4, 'o')) },
  billy80: { ...BILLY, grid: R(...rep(6, 'o')) },
  billy40: { ...BILLY, grid: R(...rep(6, 'o')) },
  billy80n: { ...BILLY, grid: R(...rep(3, 'o')) },
  // szafki RTV
  besta180w: { grid: C('d', R(1, 'o', 1.6, 'd'), 'd') },
  besta180o: { grid: C('d', R(1, 'o', 1.6, 'd'), 'd') },
  besta180b: { grid: C('d', R(1, 'o', 1.6, 'd'), 'd') },
  vihals176: { grid: C(...rep(2, R(1, 'o', 1.6, 'o')), R(1, 'd', 2, 'd')), lift: 2 },
  vihals146: { grid: C(...rep(2, R(1, 'o', 1.6, 'o')), R(1, 'd', 2, 'd')), lift: 2 },
  brimnes180: { grid: C(...rep(3, R(1, 'o', 1.3, 'g'))), base: 'plinth', lift: 5, grip: 'bar' },
  brimnes120: { grid: C(...rep(2, R(1, 'o', 1.3, 'g'))), base: 'plinth', lift: 5, grip: 'bar' },
  byas160: { grid: C('d', R('o', 'o'), 'd'), base: 'plinth', lift: 4 },
  tonstad178: { grid: C('d', 'd'), base: 'plinth', lift: 6 },
  stockholm179: { grid: C(...rep(4, 'd')), base: 'sled', lift: 14 },
  jattesta160: { grid: C(R('o', 'o'), R(1.6, 'd', 1, 'o'), R('o', 'o')), lift: 5, legMat: 'white' },
  radmanso176: { grid: C('d', R('d', 'd', 'd'), 'd'), lift: 15, legMat: 'metal_black' },
  lack120: { grid: 'o', edge: 5, lift: 9, leg: 2.5 },
  lack90: { grid: 'o', edge: 5, lift: 9, leg: 2.5 },
  eket175: { grid: C(1, 'o', 2, R(1.1, 'o', 1, 'd'), 1, 'o', 1, 'o') },
  kallax147: { ...KALLAX, grid: R(1, C('o', 'o'), 1.5, C(...rep(4, 'o'))) },
  // komody i słupki
  hauga70: { grid: R(0.8, 'd', 1, 'd', 1, 'd'), inset: true, base: 'plinth', lift: 6, grip: 'knob' },
  nordli_k160: { grid: C('d', R('d', 'd'), R('d', 'd'), 'd'), base: 'plinth', lift: 6, grip: 'cut' },
  vihals140: { grid: C(...rep(2, R(1, 'd', 1, 'd', 1.6, 'd'))), lift: 2, grip: 'tab' },
  gursken69: { grid: R('d', 'd', 'd'), base: 'plinth', lift: 5, grip: 'knob' },
  vihals105: { grid: C(2.4, R(3.2, C('d', 'd'), 0.8, 'd', 1.5, 'd'), 1.7, R(1.8, 'o', 0.6, 'o', 1.4, 'o', 1.5, 'o')), lift: 2 },
  nysjon30: { grid: 'd', lift: 12 },
  nysjon40: { grid: 'd', lift: 12, holes: 2 },
  enhet30: { grid: 'd' },
  lettan60: { doors: 2 },
  faxalven60: { doors: 2, niche: 16 },
  nysjon_um: { grid: 'd', lift: 13 },
  nysjon_pr: { grid: R(1.1, C('d', 'd'), 1, '_'), sides: true, grip: 'knob' },
  // szafki nocne
  hauga_n: { grid: R(1, 'o', 1.1, 'd', 2.3, 'o'), base: 'plinth', lift: 5, grip: 'knob' },
  vikhammer: { grid: R(1, 'd', 1.2, 'o'), base: 'frame', lift: 33 },
  nordli_n: { grid: R('d', 'd'), base: 'plinth', lift: 6, grip: 'cut' },
  knarrevik: { model: 'side', leg: 1.5, shelf: 22 },
  tonstad_n: { model: 'side', leg: 1.9, shelf: 11, drawer: 13 },
  // szafki na buty, ławki, wieszaki
  bissa: { grid: R('d', 'd'), inset: true, base: 'plinth', lift: 6, grip: 'slot' },
  trones: { grid: 'd', edge: 1 },
  stall: { grid: R('d', 'd', 'd'), inset: true, lift: 8, leg: 1.8, grip: 'cut' },
  mackapar_b: { grid: C('d', 'd'), inset: true, lift: 10, leg: 0.9 },
  mackapar_l: { grid: C('m', 'm'), lift: 13, leg: 0.9 },
  mackapar_w: { model: 'rack' },
  tjusig_l: { shelves: 2 },
  perjohan: { bin: true },
  // szafy
  pax200: HASVIK, pax200gb: HASVIK, pax200dg: HASVIK, pax200o: HASVIK, pax150: HASVIK, pax150l: { ...HASVIK, mirror: 'all' },
  hall150: HASVIK, hall150w: HASVIK, hall150n: HASVIK, hall150g: HASVIK, kleppstad117p: { ...HASVIK, plinth: 'body' },
  forsand100: PAX, forsand150: PAX, forsand200: PAX, forsand250: PAX, bergsbo150: PAX_FRAME, bergsbo200o: PAX_FRAME, gullaberg250: PAX_FRAME,
  kleppstad79: { grip: 'knob', plinth: 'body' }, kleppstad117: { grip: 'knob', plinth: 'body' }, brimnes78: { grip: 'bar', plinth: 'body', panel: true }, gursken49: { grip: 'knob', plinth: 'body' },
  pax_o150: { grid: C(2, R(1, 'o', 4.5, 'o', 0.7, 'd'), 1, R(...rep(5, 'o'), 0.8, 'd', 0.8, 'd')), base: 'plinth', lift: 6 },
  // biurka: left/right = podpora z lewej i z prawej, apron = szuflady pod blatem [cm]
  lagalex120: { left: 'drawers', right: 'legs' },
  lagalex140: { left: 'drawers', right: 'drawers' },
  lagadils120: { left: 'legs', right: 'legs' },
  linnmon100: { left: 'legs', right: 'legs' },
  micke105: { left: 'cabinet', right: 'frame', apron: 12 },
  micke73: { left: 'panel', right: 'frame', apron: 12 },
  micke142: { left: 'panel', right: 'frame', apron: 9, fronts: 2 },
  malm_b140: { left: 'panel', right: 'cabinet' },
  torald65: { left: 'panel', right: 'panel', shelf: 12 },
  trotten120: { left: 'trestle', right: 'trestle' },
  idasen120: { left: 'trestle', right: 'trestle' },
  tonstad120: { left: 'posts', right: 'posts', apron: 11 },
  tonstad75: { left: 'posts', right: 'posts', apron: 11 },
  // stoły i stoliki
  norden: { gate: true },
  djupon: { tier: 73 },
  sandsberg110: { leg: 1.6 }, sandsberg67: { leg: 1.6 }, fejan: { leg: 1.2 }, danderyd130: { leg: 2.4 }, nasinge80: { leg: 2.2 },
  tingby: { model: 'side', leg: 2.4, shelf: 9, castors: true },
  lack55: { leg: 2.5, th: 5 }, lack35: { leg: 2.5, th: 5 },
  tonstad84: { apron: 11, leg: 2 },
  // krzesła, hokery, fotele
  teodores: { chair: 'shell' }, odger: { chair: 'shell' }, lisabo_k: { chair: 'slim' }, krylbo: { chair: 'slim', soft: true },
  frosvi: FOLD_SLATS, tarno_k: FOLD_SLATS, askholmen_k: FOLD_SLATS, nammaro_k: FOLD_SLATS, gunde: FOLD, fejan_k: FOLD,
  bergmund62: { seat: 62 }, franklin63: { seat: 63, thin: true },
  poang: { frame: true, headrest: true }, bondholmen_f: { frame: true },
  flintan: { base: 'beige' }, langfjall: { base: 'white' }, hattefjall: { base: 'white', arms: true },
  markus: { headrest: true, arms: true }, jarvfjallet: { headrest: true, arms: true }, renberget: { arms: true },
  // łóżka: lift = prześwit pod ramą
  neiden140: { lift: 20, head: 'rails' }, kleppstad140: { lift: 20 }, radmanso160: { lift: 20 }, sagesund160: { lift: 20 }, tufjord160: { lift: 20 }, slattum140: { lift: 20 }, tonstad160: { lift: 14 },
  gulliver: { model: 'cot' },
  // kuchnia i AGD
  ...Object.fromEntries('m_sz40 m_sz60 m_sz80 m_pie60 m_zl60 m_p20 m_p30 m_nar88 m_nar_p k_120 k_120n k_nar k_sz40 zm60 zm45'.split(' ').map((k) => [k, WHITE_PLINTH])),
  zm60w: { plinth: 'white', panel: true },
  lagan_l: { grip: 'none' }, alingsas: { grip: 'none' }, fortoft: { grip: 'none' },
  // lampy: shade = kształt klosza
  skurup: { shade: 'dome' }, sinnerlig: { shade: 'tiers', glow: true }, misterhult: { shade: 'bell', glow: true }, regnskur: { shade: 'globe', glow: true }, simrishamn: { shade: 'arms', glow: true }, frihult_s: { shade: 'ball', glow: true },
  hektar: { lamp: 'head' }, ranarp: { lamp: 'arm' }, nymane3: { lamp: 'spots' }, tagarp: { lamp: 'up' }, arstid: { top: 0.55, sh: 26 }, stockholm_l: { top: 1, sh: 24 },
  // rośliny i dywan w kształcie skóry
  ficus: { leaf: 'big' }, dracaena: { leaf: 'spiky' },
  toftlund: { shape: 'skin' },
};

// params modelu: zapisane przy meblu + wygląd produktu
export const lookOf = (it) => (it.prod && LOOKS[it.prod]) || null;
// opcje z panelu mebla, które przy znanym wyglądzie nic by nie zmieniały
export const fixedByLook = (it, key) => !!lookOf(it)?.grid && ['fronts', 'cols', 'rows', 'levels', 'legs'].includes(key);
