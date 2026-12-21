// Przykładowe aranżacje (punkt startowy) dla każdego mieszkania.

import { findTemplate, itemFromTemplate } from './catalog.js';

function I(k, x, y, rot = 0, over = {}) {
  const t = findTemplate(k);
  const it = itemFromTemplate(t, x, y, rot);
  if (over.params) {
    it.params = { ...it.params, ...over.params };
    delete over.params;
  }
  return Object.assign(it, over);
}

export function sampleItems(layoutId) {
  if (layoutId === 'wyl') {
    // tak jak na rzucie dewelopera
    return {
      items: [
        // --- Salon ---
        I('rug160', 225, 138, 90),
        I('sofa3', 344.5, 138, 90, { w: 200, name: 'Sofa 3-os. 200' }),
        I('coffee_oak', 230, 138, 90, { w: 110 }),
        I('slats_oak_led', 1.5, 138, 270, { w: 200, name: 'Lamele dąb za TV' }),
        I('rtv200', 24.5, 138, 270, { w: 180, name: 'Szafka RTV 180' }),
        I('tv65w', 5.5, 138, 270),
        I('floorlamp', 24, 20, 0),
        I('curtain', 173, 7, 0, { w: 210, params: { open: true } }),
        I('curtain', 506, 7, 0, { w: 150, params: { open: true } }),
        // --- Jadalnia ---
        I('pendant', 58, 327, 0),
        I('table_r100', 58, 327, 0, { name: 'Stół okrągły Ø100' }),
        I('chair_b', 58, 271, 0),
        I('chair_b', 58, 383, 180),
        I('chair_b', 114, 327, 90),
        // --- Aneks kuchenny (ciąg przy lewej ścianie + lodówka przy ściance) ---
        I('kb40', 30, 452, 270, { w: 48, name: 'Szafka dolna 48' }),
        I('kbdw', 30, 558.5, 270),
        I('kw60', 17.5, 452, 270, { w: 48, name: 'Szafka górna 48' }),
        I('hood', 25, 506, 270),
        I('kw40', 17.5, 558.5, 270, { w: 45, name: 'Szafka górna 45' }),
        I('kw80', 17.5, 621, 270),
        I('fridge', 198, 459.5, 0),
        // --- Przedpokój ---
        I('hallward', 271, 544, 270, { w: 224, name: 'Szafa przesuwna z lustrem 224×60' }),
        I('shoecab', 417, 466, 90, { w: 74, name: 'Szafka na buty 74×30' }),
        I('bmirror_r', 430.5, 466, 90, { elev: 125, name: 'Lustro okrągłe Ø60' }),
        // --- Sypialnia ---
        I('bed160', 559, 136, 90),
        I('night', 644, 26.5, 90),
        I('night', 644, 245.5, 90),
        I('picture', 664.5, 136, 90, { elev: 125, w: 80, h: 60, name: 'Grafika nad łóżkiem' }),
        I('ward250s', 535, 379.5, 180),
        I('rug_stripe', 522, 136, 90, { w: 200, d: 140 }),
        // --- Łazienka ---
        I('washer', 477, 458, 0),
        I('bmirror', 562, 659.5, 180),
        I('rug_bath', 540, 560, 0),
        // --- Balkon ---
        I('balc_table', 215, -145, 0),
        I('balc_chair', 170, -145, 270),
        I('balc_chair', 260, -145, 90),
        I('balc_planter', 80, -213, 0),
      ],
      finishes: {},
      floors: {},
    };
  }
  if (layoutId === 'm39') {
    return {
      items: [
        // --- Salon ---
        I('rug160', 400, 515, 0),
        I('sofa3', 297, 512, 270, { w: 190, name: 'Sofa 3-os. 190' }),
        I('coffee_oak', 410, 512, 90, { w: 110 }),
        I('slats_oak_led', 616.5, 512, 90, { w: 160, name: 'Lamele dąb za TV' }),
        I('rtv200', 594, 512, 90, { w: 180, name: 'Szafka RTV 180' }),
        I('tv65w', 611, 512, 90),
        I('floorlamp', 370, 598, 0),
        I('plant_l', 585, 360, 0),
        I('curtain', 327, 615, 180, { w: 145, params: { open: true } }),
        I('curtain', 510, 615, 180, { w: 120, params: { open: true } }),
        I('pendant', 430, 290, 0),
        // --- Jadalnia ---
        I('table120', 430, 290, 0),
        I('chair_b', 400, 236, 0),
        I('chair_b', 460, 236, 0),
        I('chair_b', 400, 344, 180),
        I('chair_b', 460, 344, 180),
        // --- Kuchnia (ciąg przy ścianie szczytowej) ---
        I('fridge', 585.5, -74, 90),
        I('kb40', 588, -19, 90, { w: 50 }),
        I('kbdw', 588, 108.5, 90),
        I('kb40', 588, 211, 90),
        I('kw60', 600.5, -14, 90, { w: 60 }),
        I('kw60', 600.5, 46, 90, { w: 60 }),
        I('hood', 593, 161, 90),
        I('kw40', 600.5, 211, 90),
        I('kwopen', 603, 108.5, 90, { w: 45, elev: 150 }),
        // --- Przedpokój ---
        I('hallward40', 333, 308, 270, { w: 160, name: 'Szafa w przedpokoju 160×40' }),
        // --- Sypialnia ---
        I('ward200s', 100, 258.5, 0, { mat2: 'white' }),
        I('bed160', 107, 485, 270, { w: 172, d: 214 }),
        I('night', 20, 376, 270),
        I('night', 20, 594, 270),
        I('rug_r160', 205, 330, 0, { w: 110, d: 110, name: 'Dywanik okrągły Ø110' }),
        I('picture', 2, 485, 270, { elev: 115, w: 80, h: 60, name: 'Grafika nad łóżkiem' }),
        // --- Łazienka ---
        I('washer', 177, 184, 180),
        I('bmirror', 167, 1.5, 0),
      ],
      finishes: {},
      floors: {},
    };
  }
  // m45
  return {
    items: [
      // --- Kuchnia ---
      I('kb80', 40, 30, 0),
      I('kbdw', 182.5, 30, 0),
      I('kb40', 290, 30, 0, { w: 50 }),
      I('fridge', 32.5, 100, 270),
      I('kw80', 40, 17.5, 0),
      I('kw80', 120, 17.5, 0),
      I('hood', 235, 25, 0),
      I('kw40', 290, 17.5, 0, { w: 50 }),
      I('kwopen', 182.5, 15, 0, { w: 45 }),
      // --- Jadalnia ---
      I('table140', 175, 245, 0),
      I('chair_g', 140, 191, 0),
      I('chair_g', 210, 191, 0),
      I('chair_g', 140, 299, 180),
      I('chair_g', 210, 299, 180),
      I('pendant', 175, 245, 0),
      // --- Salon ---
      I('rug200', 150, 475, 90, { w: 230, d: 180 }),
      I('sofa3', 47.5, 485, 270, { w: 210 }),
      I('coffee_round', 160, 470, 0),
      I('concrete_p240', 314, 470, 90, { w: 200, name: 'Beton dekoracyjny za TV' }),
      I('rtv180h', 293, 470, 90),
      I('tv75w', 311, 470, 90),
      I('floorlamp_arc', 30, 355, 0),
      I('curtain', 100, 607, 180, { w: 140, params: { open: true } }),
      I('curtain', 227, 607, 180, { w: 110, params: { open: true } }),
      // --- Przedpokój ---
      I('hallward', 370, 70, 270, { w: 135, name: 'Szafa wnękowa 135' }),
      I('shoecab', 385, 253, 180),
      I('hallmirror', 552, 225, 90),
      I('plant_s', 535, 245, 0),
      // --- Sypialnia ---
      I('ward250s', 372.5, 445, 270),
      I('bed160', 662, 450, 90),
      I('night', 749, 341, 90),
      I('night', 749, 559, 90),
      I('slats_black', 770.5, 450, 90, { w: 260, name: 'Lamele czarne za łóżkiem' }),
      I('desk120', 480, 587, 180, { w: 110 }),
      I('officechair', 480, 545, 0),
      I('rug_stripe', 600, 455, 90, { w: 200, d: 140 }),
      // --- Łazienka ---
      I('washer', 742, 238, 180),
      I('bmirror_r', 657, 1.5, 0),
    ],
    finishes: {},
    floors: {},
  };
}
