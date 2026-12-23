// Widok 3D: ściany z otworami i wykończeniami (farba, beton, lamele, płytki), podłogi, okna, drzwi,
// balkon, meble; tryby kamery: orbita, spacer (pierwsza osoba), z góry; dzień / wieczór.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { store } from './store.js';
import { computeFaces, faceFinish, faceRects, OUTSIDE } from './faces.js';
import { buildItem, disposeObject, M, floorMat, finishMat, SPECIAL, slatGeometries, mergeInto, setMaxAnisotropy, LAMP_MATS, GLOW_MATS } from './models3d.js';
import { FINISHES } from './materials.js';
import { wallIsHoriz, wallStart, wallThick, layoutBounds, doorSwing, HEAT_GUESS } from './layouts.js';
import { ELEC, WALL_ELEC } from './installations.js';
import { pointInPoly, polyLabelPoint, polyBounds, rad, clamp, rectCorners, distToPolyEdges, distToSeg } from './util.js';
import { typeLayer } from './catalog.js';

const S = 0.01;
const EYE = 160;

export class View3D {
  constructor(container) {
    this.container = container;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    this.renderer = renderer;
    setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#dfe6ec');
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.05, 300);
    this.camera.position.set(3, 9, 11);

    const pmrem = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;

    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 0.5;
    this.controls.maxDistance = 40;
    this.controls.addEventListener('change', () => (this.dirty = true));
    this.controls.addEventListener('start', () => (this.framed = null));

    this.hemi = new THREE.HemisphereLight(0xf4f7ff, 0xb9a88f, 1.1);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff3e0, 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = 3;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.15);
    this.scene.add(this.ambient);

    this.layoutGroup = new THREE.Group();
    this.itemsGroup = new THREE.Group();
    this.helpers = new THREE.Group();
    this.lightsGroup = new THREE.Group();
    this.scene.add(this.layoutGroup, this.itemsGroup, this.helpers, this.lightsGroup);
    this.itemObjs = new Map();
    this.wallGroups = [];

    this.opts = { mode: 'orbit', lighting: 'day', hour: 9, ceiling: false, autoHide: true, doorsOpen: true, elec: true };
    this.walk = { yaw: 0, pitch: 0, keys: {}, pos: new THREE.Vector3() };
    this.active = false;
    this.dirty = true;
    this.layoutSig = '';
    this.raycaster = new THREE.Raycaster();
    this.onPick = null;
    this.bindEvents();
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    this.clock = new THREE.Clock();
    const loop = () => {
      requestAnimationFrame(loop);
      this.tick();
    };
    loop();
  }

  resize() {
    const r = this.container.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    this.renderer.setSize(r.width, r.height, false);
    this.renderer.domElement.style.width = r.width + 'px';
    this.renderer.domElement.style.height = r.height + 'px';
    this.camera.aspect = r.width / r.height;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
    if (this.framed && this.opts.mode === 'orbit' && store.project) this.frame(this.framed);
  }
  setActive(a) {
    this.active = a;
    if (a) {
      this.resize();
      this.sync(true);
    }
  }

  tick() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    if (!this.active) return;
    if (this.opts.mode === 'walk') this.updateWalk(dt);
    else if (this.controls.enabled) this.controls.update();
    if (this.opts.autoHide && this.opts.mode !== 'walk') this.updateWallVisibility();
    if (this.dirty) {
      this.dirty = false;
      this.renderer.render(this.scene, this.camera);
    }
  }

  // ------------------------------------------------------------------ synchronizacja
  sync(force = false) {
    const p = store.project;
    if (!p || !this.active) return;
    const sig = JSON.stringify([p.layout, p.finishes, p.settings, this.opts.ceiling, this.opts.doorsOpen, this.opts.elec]);
    if (force || sig !== this.layoutSig) {
      const first = !this.layoutSig || this.layoutId !== p.id;
      this.layoutSig = sig;
      this.layoutId = p.id;
      this.buildLayout();
      if (first) this.resetCamera();
    }
    this.syncItems();
    this.updateSelection();
    this.applyLighting();
    this.dirty = true;
  }

  clearGroup(g) {
    for (const c of [...g.children]) {
      g.remove(c);
      disposeObject(c);
    }
  }

  // ------------------------------------------------------------------ układ
  buildLayout() {
    const p = store.project;
    const L = p.layout;
    const H = L.height;
    this.clearGroup(this.layoutGroup);
    this.wallGroups = [];
    this.H = H;
    const g = this.layoutGroup;

    // podłogi i sufity
    const ceilMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.settings.ceilingColor || '#f4f4f2'), roughness: 0.95, side: THREE.BackSide });
    this.ceilings = [];
    for (const r of L.rooms) {
      const shape = new THREE.Shape(r.poly.map(([x, y]) => new THREE.Vector2(x * S, -y * S)));
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      const floor = new THREE.Mesh(geo, floorMat(r.floor));
      floor.receiveShadow = true;
      floor.userData = { kind: 'room', id: r.id };
      g.add(floor);
      const cgeo = geo.clone();
      const ceil = new THREE.Mesh(cgeo, ceilMat);
      ceil.position.y = H * S;
      ceil.castShadow = true;
      ceil.visible = this.opts.ceiling || this.opts.mode === 'walk';
      this.ceilings.push(ceil);
      g.add(ceil);
    }

    // ściany – lica
    const faces = computeFaces(L);
    const wallMap = new Map();
    for (const w of L.walls) {
      const wg = new THREE.Group();
      wg.userData = { wall: w };
      wallMap.set(w.id, wg);
      g.add(wg);
      this.wallGroups.push(wg);
    }
    const facadeMat = new THREE.MeshStandardMaterial({ color: 0xd9d8d4, roughness: 0.95 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x3b3b3b, roughness: 0.9 });
    const revealMat = finishMat('paint_white');
    const skirtMat = p.settings.skirting === 'none' ? null : M(p.settings.skirting || 'white');
    for (const f of faces) {
      const wg = wallMap.get(f.wallId);
      const rects = faceRects(f.u0, f.u1, H, f.holes);
      const finId = f.room === OUTSIDE ? null : faceFinish(p, f);
      const mat = finId ? finishMat(finId) : facadeMat;
      const mesh = new THREE.Mesh(faceGeometry(f, rects, 0), mat);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      mesh.userData = { kind: 'face', key: f.key, room: f.room };
      wg.add(mesh);
      if (f.room !== OUTSIDE && finId) {
        const F = FINISHES[finId];
        if (F && F.slats) this.addSlats(wg, f, H, F);
        const room = L.rooms.find((r) => r.id === f.room);
        if (skirtMat && !(F && F.slats) && room && room.kind !== 'bath' && !finId.startsWith('tiles')) {
          for (const r of rects) {
            if (r.v0 > 0.01) continue;
            const len = r.u1 - r.u0;
            if (len < 3) continue;
            const sk = boxAlongFace(f, r.u0, r.u1, 0, 7, 0, 1.4, skirtMat);
            sk.castShadow = false;
            wg.add(sk);
          }
        }
      }
    }
    // korony ścian
    for (const w of L.walls) {
      const wg = wallMap.get(w.id);
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(w.w * S, w.h * S), capMat);
      cap.rotation.x = -Math.PI / 2;
      cap.position.set((w.x + w.w / 2) * S, H * S + 0.001, (w.y + w.h / 2) * S);
      wg.add(cap);
      const stub = new THREE.Mesh(new THREE.BoxGeometry(w.w * S, 0.06, w.h * S), capMat);
      stub.position.set((w.x + w.w / 2) * S, 0.03, (w.y + w.h / 2) * S);
      stub.visible = false;
      stub.userData.stub = true;
      wg.add(stub);
    }
    // otwory: ościeża, okna, drzwi
    this.doorLeaves = [];
    for (const o of L.openings) {
      const w = L.walls.find((x) => x.id === o.wall);
      if (!w) continue;
      this.buildOpening(wallMap.get(w.id), w, o, L, p.settings, revealMat);
    }
    // gniazdka, łączniki, tablica
    if (this.opts.elec) this.buildElec(wallMap, g, L);
    // przypuszczalne grzejniki (rysunku ogrzewania nie było w dokumentach)
    if (p.settings.heat) {
      for (const h of HEAT_GUESS) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(h.w * S, 0.6, (h.h - 3) * S), M('white'));
        m.position.set((h.x + h.w / 2) * S, 0.45, (h.y + h.h / 2 + 1) * S);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
    }
    // balkony
    for (const b of L.balconies || []) this.buildBalcony(g, b, L);
    // grunt
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0xc3c8bb, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -(L.floorLevel || 330) * S - 0.2;
    ground.receiveShadow = true;
    g.add(ground);

    // światła pomieszczeń (wieczór)
    this.clearGroup(this.lightsGroup);
    this.roomLights = [];
    for (const r of L.rooms) {
      const [lx, ly] = polyLabelPoint(r.poly);
      const l = new THREE.PointLight(0xfff0e0, 0, 0, 2);
      l.position.set(lx * S, (H - 25) * S, ly * S);
      this.lightsGroup.add(l);
      this.roomLights.push(l);
    }
    this.applyLighting();
  }

  buildElec(wallMap, g, L) {
    const plate = M('white');
    for (const e of L.elec || []) {
      if (!WALL_ELEC.has(e.t)) continue;
      const T = ELEC[e.t];
      const [w, h, d] = e.t === 'board' ? [e.w || 32, 62, 3] : e.t === 'bell' ? [10, 13, 4] : [8.4, 8.4, 1];
      const wall = L.walls.find((q) => e.x - e.nx * 2 >= q.x && e.x - e.nx * 2 <= q.x + q.w && e.y - e.ny * 2 >= q.y && e.y - e.ny * 2 <= q.y + q.h);
      const grp = new THREE.Group();
      grp.position.set(e.x * S, e.h * S, e.y * S);
      grp.rotation.y = Math.atan2(e.nx, e.ny);
      const p = new THREE.Mesh(new THREE.BoxGeometry(w * S, h * S, d * S), plate);
      p.position.z = (d / 2) * S;
      grp.add(p);
      if (e.t !== 'board' && e.t !== 'bell') {
        // kolorowy środek – ten sam kolor co na rzucie
        const c = new THREE.Mesh(e.t === 'sw' ? new THREE.PlaneGeometry(0.052, 0.052) : new THREE.CircleGeometry(0.028, 24), new THREE.MeshStandardMaterial({ color: e.t === 'sw' ? 0xe9ecef : T.c, roughness: 0.6 }));
        c.position.z = (d + 0.12) * S;
        grp.add(c);
      }
      grp.traverse((o) => {
        o.userData.kind = 'elec';
        o.userData.id = e.id;
      });
      (wall ? wallMap.get(wall.id) : g).add(grp);
    }
  }

  addSlats(wg, f, H, F) {
    const width = f.u1 - f.u0;
    const reverse = (f.along === 'x' && f.ny < 0) || (f.along === 'y' && f.nx > 0);
    const holes = f.holes.map((h) => (reverse ? { u0: f.u1 - h.u1, u1: f.u1 - h.u0, v0: h.v0 - 2, v1: h.v1 + 2 } : { u0: h.u0 - f.u0, u1: h.u1 - f.u0, v0: h.v0 - 2, v1: h.v1 + 2 }));
    for (const h of holes) {
      h.u0 -= 2;
      h.u1 += 2;
    }
    const geos = slatGeometries(width, H, 2, 3, 1.5, holes, 0);
    const grp = new THREE.Group();
    mergeInto(grp, geos, M(F.slats.mat));
    if (f.along === 'x') {
      grp.position.set((reverse ? f.u1 : f.u0) * S, 0, (f.coord + f.ny * 1.0) * S);
      grp.rotation.y = f.ny > 0 ? 0 : Math.PI;
    } else {
      grp.position.set((f.coord + f.nx * 1.0) * S, 0, (reverse ? f.u1 : f.u0) * S);
      grp.rotation.y = f.nx > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    wg.add(grp);
  }

  buildOpening(wg, w, o, L, settings, revealMat) {
    const horiz = wallIsHoriz(w);
    const a = wallStart(w) + o.off, b = a + o.len;
    const t0 = horiz ? w.y : w.x, t1 = horiz ? w.y + w.h : w.x + w.w;
    const y0 = o.sill, y1 = o.sill + o.ht;
    // która strona to wnętrze
    const mid = (a + b) / 2;
    const inRoom = (c) => L.rooms.some((r) => pointInPoly(horiz ? mid : c, horiz ? c : mid, r.poly));
    const inPlus = inRoom(t1 + 5), inMinus = inRoom(t0 - 5);
    const inside = inPlus && !inMinus ? 1 : !inPlus && inMinus ? -1 : 1;
    // pomocnik: prostopadłościan w układzie (wzdłuż, w poprzek, wysokość)
    const B = (u0, u1, c0, c1, v0, v1, mat, shadow = true) => {
      const geo = new THREE.BoxGeometry(Math.max(0.1, horiz ? u1 - u0 : c1 - c0) * S, Math.max(0.1, v1 - v0) * S, Math.max(0.1, horiz ? c1 - c0 : u1 - u0) * S);
      const m = new THREE.Mesh(geo, mat);
      const cu = (u0 + u1) / 2, cc = (c0 + c1) / 2;
      m.position.set((horiz ? cu : cc) * S, ((v0 + v1) / 2) * S, (horiz ? cc : cu) * S);
      m.castShadow = shadow;
      m.receiveShadow = true;
      wg.add(m);
      return m;
    };
    // ościeża (ościeżnica w otworze)
    const thick = t1 - t0;
    B(a - 0.01, a + 0.01, t0, t1, y0, y1, revealMat);
    B(b - 0.01, b + 0.01, t0, t1, y0, y1, revealMat);
    B(a, b, t0, t1, y1 - 0.01, y1 + 0.01, revealMat);
    const frameMat = M(settings.frameColor || 'graphite');
    if (o.type === 'window' || o.type === 'balcony') {
      // rama w 1/3 grubości od zewnątrz
      const fc = inside > 0 ? t0 + thick * 0.4 : t1 - thick * 0.4;
      const fd = 7, fw = 6;
      const c0 = fc - fd / 2, c1 = fc + fd / 2;
      if (o.sill > 0) B(a, b, t0, t1, y0 - 0.01, y0 + 0.01, revealMat);
      B(a, a + fw, c0, c1, y0, y1, frameMat);
      B(b - fw, b, c0, c1, y0, y1, frameMat);
      B(a, b, c0, c1, y1 - fw, y1, frameMat);
      B(a, b, c0, c1, y0, y0 + fw, frameMat);
      if (o.fixed) {
        // część stała zestawu: sama szyba w ramie
        B(a + fw, b - fw, fc - 0.4, fc + 0.4, y0 + fw, y1 - fw, SPECIAL.glass, false);
        if (o.sill === 0) B(a, b, t0, t1, 0, 1.5, M('graphite'));
        return;
      }
      const n = o.len > 110 && o.type === 'window' ? 2 : 1;
      const pw = (o.len - 2 * fw) / n;
      for (let i = 0; i < n; i++) {
        const u0 = a + fw + i * pw, u1 = u0 + pw;
        if (i > 0) B(u0 - 3, u0 + 3, c0, c1, y0 + fw, y1 - fw, frameMat);
        // skrzydło
        B(u0 + 0.5, u0 + 5, c0 + 1, c1 - 1, y0 + fw, y1 - fw, frameMat);
        B(u1 - 5, u1 - 0.5, c0 + 1, c1 - 1, y0 + fw, y1 - fw, frameMat);
        B(u0 + 0.5, u1 - 0.5, c0 + 1, c1 - 1, y1 - fw - 5, y1 - fw, frameMat);
        B(u0 + 0.5, u1 - 0.5, c0 + 1, c1 - 1, y0 + fw, y0 + fw + 5, frameMat);
        B(u0 + 5, u1 - 5, fc - 0.4, fc + 0.4, y0 + fw + 5, y1 - fw - 5, SPECIAL.glass, false);
        // klamka od środka
        const hu = i === n - 1 ? u1 - 3 : u0 + 3;
        const hc = inside > 0 ? c1 + 1.5 : c0 - 1.5;
        B(hu - 1, hu + 1, hc - 1.5, hc + 1.5, (y0 + y1) / 2 - 1, (y0 + y1) / 2 + 12, M('white'));
      }
      if (o.type === 'window') {
        // parapet wewnętrzny
        const s0 = inside > 0 ? fc + fd / 2 : t0 - 4;
        const s1 = inside > 0 ? t1 + 4 : fc - fd / 2;
        B(a - 3, b + 3, s0, s1, y0 - 2.5, y0, M('light_grey'));
        // parapet zewnętrzny
        const e0 = inside > 0 ? t0 - 4 : fc + fd / 2;
        const e1 = inside > 0 ? fc - fd / 2 : t1 + 4;
        B(a - 2, b + 2, e0, e1, y0 - 4, y0 - 2, M('graphite'));
      } else {
        // próg
        B(a, b, t0, t1, 0, 1.5, M('graphite'));
      }
      return;
    }
    // drzwi
    const isEntry = o.type === 'entry';
    const doorMat = isEntry ? M('graphite') : M(settings.doorColor || 'white');
    const frame = isEntry ? M('graphite') : doorMat;
    // ościeżnica (opaska po obu stronach)
    for (const side of [t0 - 1.2, t1]) {
      B(a - 6, a, side, side + 1.2, 0, y1 + 6, frame);
      B(b, b + 6, side, side + 1.2, 0, y1 + 6, frame);
      B(a - 6, b + 6, side, side + 1.2, y1, y1 + 6, frame);
    }
    B(a, a + 1.5, t0, t1, 0, y1, frame);
    B(b - 1.5, b, t0, t1, 0, y1, frame);
    B(a, b, t0, t1, y1 - 1.5, y1, frame);
    // skrzydło
    const swing = o.swing || 1;
    const hingeU = o.hinge === 'b' ? b - 1.5 : a + 1.5;
    const otherU = o.hinge === 'b' ? a + 1.5 : b - 1.5;
    const face = swing > 0 ? t1 : t0;
    const leafW = Math.abs(otherU - hingeU);
    const hx = horiz ? hingeU : face, hz = horiz ? face : hingeU;
    const cdx = horiz ? Math.sign(otherU - hingeU) : 0, cdz = horiz ? 0 : Math.sign(otherU - hingeU);
    const odx = horiz ? 0 : swing, odz = horiz ? swing : 0;
    const t = this.opts.doorsOpen ? (isEntry ? 0 : 0.92) : 0;
    const ang = (t * Math.PI) / 2;
    const dx = cdx * Math.cos(ang) + odx * Math.sin(ang);
    const dz = cdz * Math.cos(ang) + odz * Math.sin(ang);
    if (t > 0) this.doorLeaves.push([hx, hz, hx + dx * leafW, hz + dz * leafW]);
    const pivot = new THREE.Group();
    pivot.position.set(hx * S, 0, hz * S);
    pivot.rotation.y = Math.atan2(-dz, dx);
    const leafT = 4;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW * S, (y1 - 1) * S, leafT * S), doorMat);
    leaf.position.set((leafW / 2) * S, ((y1 - 1) / 2) * S, -swing * (leafT / 2) * S * (horiz ? 1 : -1) * (Math.abs(dx) > 0.5 || !horiz ? 1 : 1));
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    pivot.add(leaf);
    for (const sgn of [-1, 1]) {
      const hnd = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.02), isEntry ? SPECIAL.steelDark : M('metal_black'));
      hnd.position.set((leafW - 7) * S, 1.02, leaf.position.z + sgn * (leafT / 2 + 3) * S);
      pivot.add(hnd);
    }
    wg.add(pivot);
  }

  buildBalcony(g, b, L) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(b.w * S, 0.18, b.h * S), floorMat('tiles_grey'));
    slab.position.set((b.x + b.w / 2) * S, -0.09 - 0.02, (b.y + b.h / 2) * S);
    slab.receiveShadow = true;
    slab.castShadow = true;
    g.add(slab);
    const rail = M('metal_black');
    const glass = SPECIAL.glass;
    const H = 110;
    const out = b.y < 0 ? b.y : b.y + b.h; // krawędź od strony ulicy
    const segs = [
      [b.x, out, b.x + b.w, out],
      [b.x, b.y, b.x, b.y + b.h],
      [b.x + b.w, b.y, b.x + b.w, b.y + b.h],
    ];
    for (const [x0, y0, x1, y1] of segs) {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const horiz = Math.abs(y1 - y0) < 0.1;
      const mk = (w, h, d, mat, y) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry((horiz ? len : w) * S, h * S, (horiz ? w : len) * S), mat);
        m.position.set(((x0 + x1) / 2) * S, y * S, ((y0 + y1) / 2) * S);
        m.castShadow = mat !== glass;
        g.add(m);
      };
      mk(4, 4, 0, rail, H - 2);
      mk(1, H - 12, 0, glass, (H - 12) / 2 + 4);
    }
  }

  // ------------------------------------------------------------------ meble
  syncItems() {
    const p = store.project;
    const seen = new Set();
    for (const it of p.items) {
      seen.add(it.id);
      const geoSig = JSON.stringify({ ...it, x: 0, y: 0, rot: 0, elev: 0, name: '', price: 0, note: '', link: '', prod: 0, stage: 0, bought: 0, std: 0, partOf: 0, hidden: 0, locked: 0 }) + (it.type === 'pendant' ? this.H : '');
      let rec = this.itemObjs.get(it.id);
      if (!rec || rec.geoSig !== geoSig) {
        if (rec) {
          this.itemsGroup.remove(rec.group);
          disposeObject(rec.group);
        }
        const grp = buildItem(it, { H: this.H || 256 });
        grp.traverse((o) => (o.userData.itemId = it.id));
        rec = { group: grp, geoSig };
        this.itemObjs.set(it.id, rec);
        this.itemsGroup.add(grp);
      }
      rec.group.position.set(it.x * S, (it.elev || 0) * S, it.y * S);
      rec.group.rotation.y = -rad(it.rot || 0);
      rec.group.visible = !it.hidden;
    }
    for (const [id, rec] of this.itemObjs) {
      if (!seen.has(id)) {
        this.itemsGroup.remove(rec.group);
        disposeObject(rec.group);
        this.itemObjs.delete(id);
      }
    }
    this.dirty = true;
  }
  updateSelection() {
    this.clearGroup(this.helpers);
    for (const id of store.sel) {
      const rec = this.itemObjs.get(id);
      if (!rec) continue;
      const box = new THREE.Box3().setFromObject(rec.group);
      const h = new THREE.Box3Helper(box, 0x2f7cf6);
      this.helpers.add(h);
    }
    // zaznaczone lico ściany
    for (const wg of this.wallGroups) {
      wg.traverse((m) => {
        if (m.userData.kind === 'face') {
          const sel = store.other?.kind === 'face' && store.other.id === m.userData.key;
          if (sel && !m.userData.origMat) {
            m.userData.origMat = m.material;
            m.material = m.material.clone();
            m.material.emissive = new THREE.Color(0x2f7cf6);
            m.material.emissiveIntensity = 0.25;
          } else if (!sel && m.userData.origMat) {
            m.material.dispose();
            m.material = m.userData.origMat;
            delete m.userData.origMat;
          }
        }
      });
    }
    this.dirty = true;
  }

  // ------------------------------------------------------------------ oświetlenie
  applyLighting() {
    const p = store.project;
    if (!p) return;
    const evening = this.opts.lighting === 'evening';
    const b = layoutBounds(p.layout);
    const cx = ((b.x0 + b.x1) / 2) * S, cz = ((b.y0 + b.y1) / 2) * S;
    const h = clamp(this.opts.hour, 5, 20);
    const { az, el } = sunPosition(h);
    const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    this.sun.position.set(cx + dir.x * 20, dir.y * 20, cz + dir.z * 20);
    this.sun.target.position.set(cx, 0, cz);
    const sc = this.sun.shadow.camera;
    const ext = Math.max(b.w, b.h) * S * 0.75 + 1;
    sc.left = -ext;
    sc.right = ext;
    sc.top = ext;
    sc.bottom = -ext;
    sc.near = 1;
    sc.far = 45;
    sc.updateProjectionMatrix();
    this.sun.intensity = evening ? 0 : 2.4 + Math.sin(el) * 1.2;
    this.sun.color.set(h < 8 || h > 17 ? 0xffd8a8 : 0xfff3e0);
    this.hemi.intensity = evening ? 0.26 : 1.45;
    this.ambient.intensity = evening ? 0.06 : 0.3;
    this.scene.environmentIntensity = evening ? 0.08 : 0.5;
    this.scene.background.set(evening ? '#1d2433' : '#dfe6ec');
    for (const l of this.roomLights || []) l.intensity = evening ? 2.1 : 0;
    for (const m of LAMP_MATS) m.emissiveIntensity = evening ? 0.85 : 0;
    for (const m of GLOW_MATS) m.visible = evening;
    // lampy z elementów
    for (const c of [...this.lightsGroup.children]) if (c.userData.itemLight) this.lightsGroup.remove(c);
    if (evening) {
      for (const it of p.items) {
        const rec = this.itemObjs.get(it.id);
        const lg = rec?.group.userData.light;
        if (!lg) continue;
        const l = new THREE.PointLight(0xffe2c2, lg.power / 46, 0, 2);
        const v = new THREE.Vector3(lg.x * S, lg.y * S, lg.z * S);
        rec.group.updateMatrixWorld();
        v.applyMatrix4(rec.group.matrixWorld);
        l.position.copy(v);
        l.userData.itemLight = true;
        this.lightsGroup.add(l);
      }
    }
    this.dirty = true;
  }

  // ------------------------------------------------------------------ kamera
  resetCamera() {
    this.frame('orbit');
  }
  topView() {
    this.frame('top');
  }
  // Kadr z całym mieszkaniem: narożniki brył rzutowane na ekran mają się zmieścić i leżeć na środku,
  // także w wąskim panelu. Dopóki nikt nie ruszy kamery, kadr dopasowuje się po zmianie wielkości okna.
  frame(kind) {
    if (this.opts.mode === 'walk') this.setMode('orbit');
    const cam = this.camera;
    cam.fov = 55;
    cam.updateProjectionMatrix();
    const L = store.project.layout;
    const b = layoutBounds(L);
    const y1 = (L.height || 260) * S;
    const pts = [];
    for (const x of [b.x0, b.x1]) for (const z of [b.y0, b.y1]) for (const y of [0, y1]) pts.push(new THREE.Vector3(x * S, y, z * S));
    const dir = (kind === 'top' ? new THREE.Vector3(0, 1, 0.001) : new THREE.Vector3(-0.18, 1.0, 0.85)).normalize();
    const t = new THREE.Vector3(((b.x0 + b.x1) / 2) * S, kind === 'top' ? 0 : 0.4, ((b.y0 + b.y1) / 2) * S);
    const v = new THREE.Vector3(), right = new THREE.Vector3(), fwd = new THREE.Vector3(0, 0, -1);
    let dist = 14;
    for (let i = 0; i < 14; i++) {
      cam.position.copy(t).addScaledVector(dir, dist);
      cam.lookAt(t);
      cam.updateMatrixWorld();
      let ax = Infinity, bx = -Infinity, ay = Infinity, by = -Infinity;
      for (const p of pts) {
        v.copy(p).project(cam);
        ax = Math.min(ax, v.x);
        bx = Math.max(bx, v.x);
        ay = Math.min(ay, v.y);
        by = Math.max(by, v.y);
      }
      const hh = Math.tan(rad(cam.fov / 2)) * dist;
      right.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
      fwd.set(right.z, 0, -right.x);
      // u góry zostaje miejsce na przyciski
      t.addScaledVector(right, ((ax + bx) / 2) * hh * cam.aspect).addScaledVector(fwd, (((ay + by) / 2 + 0.05) * hh) / dir.y);
      dist *= Math.max((bx - ax) / 2 / 0.94, (by - ay) / 2 / 0.84);
    }
    cam.position.copy(t).addScaledVector(dir, dist);
    this.controls.target.copy(t);
    this.controls.update();
    this.framed = kind;
    this.dirty = true;
  }
  // Punkt widokowy w pokoju: wolne miejsce (bez mebli), możliwie daleko od środka, patrzymy na środek
  // Skąd i dokąd patrzeć na pokój: sprawdzamy miejsca, w których da się stanąć (także w progu, a w otwartej kuchni
  // również z salonu), i wybieramy kadr, w którym widać najwięcej mebli i okien z rozsądnej odległości.
  roomView(id) {
    const p = store.project;
    const L = p.layout;
    const room = L.rooms.find((r) => r.id === id);
    if (!room) return null;
    const poly = (i, g = 0) => rectCorners(i.x, i.y, i.w + g, i.d + g, i.rot || 0);
    const flat = ['rug', 'floorzone', 'pendant', 'curtain'];
    const solid = p.items.filter((i) => !i.hidden && (i.elev || 0) < 150 && i.h > 25 && !flat.includes(i.type));
    const top = (i) => (i.elev || 0) + i.h;
    // siatka co 6 cm: 1 – zasłania widok (ściana, skrzydło drzwi, wysoka szafa), 2 – przeszkadza tylko z bliska (np. telewizor)
    const B = layoutBounds(L), C = 6, nx = Math.ceil((B.x1 - B.x0) / C) + 1, ny = Math.ceil((B.y1 - B.y0) / C) + 1;
    const grid = new Uint8Array(nx * ny);
    const mark = (x0, y0, x1, y1, v, test) => {
      for (let a = Math.max(0, Math.floor((x0 - B.x0) / C)); a <= Math.min(nx - 1, Math.floor((x1 - B.x0) / C)); a++)
        for (let b = Math.max(0, Math.floor((y0 - B.y0) / C)); b <= Math.min(ny - 1, Math.floor((y1 - B.y0) / C)); b++) {
          const x = B.x0 + (a + 0.5) * C, y = B.y0 + (b + 0.5) * C;
          if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && test(x, y) && (v === 1 || !grid[b * nx + a])) grid[b * nx + a] = v;
        }
    };
    for (const i of solid) {
      if (top(i) <= 100) continue;
      const q = poly(i), bb = polyBounds(q);
      mark(bb.x0, bb.y0, bb.x1, bb.y1, top(i) > 145 ? 1 : 2, (x, y) => pointInPoly(x, y, q));
    }
    for (const w of L.walls) {
      const gaps = L.openings.filter((o) => o.wall === w.id && o.sill < 5), h = wallIsHoriz(w), s0 = wallStart(w);
      mark(w.x, w.y, w.x + w.w, w.y + w.h, 1, (x, y) => !gaps.some((o) => (h ? x : y) - s0 > o.off && (h ? x : y) - s0 < o.off + o.len));
    }
    for (const [x0, y0, x1, y1] of this.doorLeaves || []) mark(Math.min(x0, x1) - 5, Math.min(y0, y1) - 5, Math.max(x0, x1) + 5, Math.max(y0, y1) + 5, 1, (x, y) => distToSeg(x, y, x0, y0, x1, y1) < 5);
    const at = (x, y) => grid[Math.floor((y - B.y0) / C) * nx + Math.floor((x - B.x0) / C)] || 0;
    const sees = (x0, y0, x1, y1) => {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / C);
      for (let k = 1; k < n - 1; k++) if (at(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n) === 1) return false;
      return true;
    };
    // na co patrzymy: meble i okna tego pokoju; punkt celowania to przód mebla, nie środek szafy
    const targets = [];
    for (const i of p.items) {
      if (i.hidden || flat.includes(i.type) || !pointInPoly(i.x, i.y, room.poly)) continue;
      const a = rad(i.rot || 0), q = i.d / 2 + 6;
      targets.push([i.x - Math.sin(a) * q, i.y + Math.cos(a) * q, clamp((i.w * Math.max(i.d, i.h)) / 9000, 0.35, 2)]);
    }
    const spots = [];
    for (const o of L.openings) {
      const w = L.walls.find((v) => v.id === o.wall);
      if (!w) continue;
      const h = wallIsHoriz(w), m = wallStart(w) + o.off + o.len / 2, door = o.type === 'door' || o.type === 'entry';
      const pt = (t) => (h ? [m, w.y + w.h / 2 + t] : [w.x + w.w / 2 + t, m]);
      const e = wallThick(w) / 2;
      for (const s of [-1, 1]) {
        if (!pointInPoly(...pt(s * (e + 8)), room.poly)) continue;
        if (!door) targets.push([...pt(s * (e + 8)), 1.2]);
        else if (o.type === 'door') spots.push(pt(-s * e), pt(0), pt(s * (e + 14)));
        else spots.push(pt(s * (e + 25)), pt(s * (e + 45)));
      }
    }
    const [lx, ly] = polyLabelPoint(room.poly);
    if (!targets.length) targets.push([lx, ly, 1]);
    const open = { kitchen: 'living', living: 'kitchen' }[room.kind];
    const rooms = L.rooms.filter((r) => r === room || r.kind === open);
    const swings = L.openings.map((o) => doorSwing(L, o)?.poly).filter(Boolean);
    const half = Math.min(Math.atan(Math.tan(rad(35)) * this.camera.aspect), rad(52)) * 0.92;
    const cone = Math.max(1, Math.round(half / (Math.PI / 12)));
    let best = null;
    const tryAt = (x, y) => {
      const seen = [];
      for (const [tx, ty, w] of targets) {
        const d = Math.hypot(tx - x, ty - y);
        // z bliska mebel wychodzi z kadru, z daleka robi się mały
        if (d > 25 && sees(x, y, tx, ty)) seen.push([Math.atan2(ty - y, tx - x), w * clamp((d - 25) / 130, 0.1, 1) * clamp(1.5 - d / 900, 0.6, 1)]);
      }
      // ile wolnego miejsca jest tuż przed kamerą
      const near = Array.from({ length: 24 }, (_, k) => {
        for (let d = 12; d < 132; d += C) if (at(x + Math.cos((k * Math.PI) / 12) * d, y + Math.sin((k * Math.PI) / 12) * d)) return 1 - d / 132;
        return 0;
      });
      for (let k = 0; k < 24; k++) {
        const a = (k * Math.PI) / 12;
        let score = 0;
        for (const [b, w] of seen) {
          const off = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
          if (off < half) score += w * (1 - 0.35 * (off / half));
        }
        for (let q = -cone; q <= cone; q++) score -= near[(k + q + 24) % 24] * 0.45;
        if (!best || score > best.score) best = { score, pos: [x, y], look: [x + Math.cos(a) * 100, y + Math.sin(a) * 100] };
      }
    };
    for (const [x, y] of spots) if (!at(x, y)) tryAt(x, y);
    for (const gap of [52, 30, 14]) {
      const block = solid.map((i) => poly(i, gap));
      for (const r of rooms) {
        const bb = polyBounds(r.poly);
        for (let x = bb.x0 + 24; x < bb.x1; x += 18) for (let y = bb.y0 + 24; y < bb.y1; y += 18) {
          if (!pointInPoly(x, y, r.poly) || distToPolyEdges(x, y, r.poly) < 22) continue;
          if (block.some((b) => pointInPoly(x, y, b)) || swings.some((b) => pointInPoly(x, y, b))) continue;
          tryAt(x, y);
        }
      }
      if (best && best.score > 1.5) break;
    }
    return best || { pos: [lx, ly], look: [lx, ly + 100] };
  }
  goToRoom(id) {
    const v = this.roomView(id);
    if (!v) return;
    this.setMode('walk');
    this.walk.pos.set(v.pos[0] * S, EYE * S, v.pos[1] * S);
    const dx = v.look[0] - v.pos[0], dz = v.look[1] - v.pos[1];
    this.walk.yaw = Math.atan2(-dx, -dz);
    this.walk.pitch = -0.2;
    this.applyWalkCamera();
  }
  setMode(m) {
    const prev = this.opts.mode;
    this.opts.mode = m;
    if (m === 'walk') {
      this.controls.enabled = false;
      this.camera.fov = 70;
      this.camera.updateProjectionMatrix();
      if (prev !== 'walk') {
        const L = store.project.layout;
        const e = L.entry || [polyLabelPoint(L.rooms[0].poly)];
        this.walk.pos.set(e[0] * S, EYE * S, e[1] * S);
        const r = L.rooms.find((x) => x.kind === 'living') || L.rooms[0];
        const [lx, ly] = polyLabelPoint(r.poly);
        this.walk.yaw = Math.atan2(-(lx - e[0]), -(ly - e[1]));
        this.walk.pitch = -0.1;
      }
      for (const wg of this.wallGroups) this.setWallHidden(wg, false);
      this.applyWalkCamera();
    } else {
      this.controls.enabled = true;
      this.camera.fov = 55;
      this.camera.updateProjectionMatrix();
      if (prev === 'walk') this.resetCamera();
    }
    for (const c of this.ceilings || []) c.visible = this.opts.ceiling || m === 'walk';
    this.dirty = true;
  }
  applyWalkCamera() {
    const w = this.walk;
    this.camera.position.copy(w.pos);
    const dir = new THREE.Vector3(-Math.sin(w.yaw) * Math.cos(w.pitch), Math.sin(w.pitch), -Math.cos(w.yaw) * Math.cos(w.pitch));
    this.camera.lookAt(w.pos.clone().add(dir));
    this.dirty = true;
  }
  updateWalk(dt) {
    const w = this.walk;
    const k = w.keys;
    let f = (k.KeyW || k.ArrowUp || k.fwd ? 1 : 0) - (k.KeyS || k.ArrowDown || k.back ? 1 : 0);
    let s = (k.KeyD || k.right ? 1 : 0) - (k.KeyA || k.left ? 1 : 0);
    const turn = (k.ArrowLeft || k.turnL ? 1 : 0) - (k.ArrowRight || k.turnR ? 1 : 0);
    if (k.ArrowLeft && !k.KeyA) s += 0;
    if (turn) {
      w.yaw += turn * dt * 1.6;
      this.dirty = true;
    }
    if (!f && !s) {
      if (turn) this.applyWalkCamera();
      return;
    }
    const speed = (k.ShiftLeft || k.ShiftRight ? 2.6 : 1.4) * dt;
    const fx = -Math.sin(w.yaw), fz = -Math.cos(w.yaw);
    const rx = Math.cos(w.yaw), rz = -Math.sin(w.yaw);
    const dx = (fx * f + rx * s) * speed, dz = (fz * f + rz * s) * speed;
    const nx = w.pos.x + dx, nz = w.pos.z + dz;
    if (!this.collides(nx, nz)) {
      w.pos.x = nx;
      w.pos.z = nz;
    } else if (!this.collides(nx, w.pos.z)) w.pos.x = nx;
    else if (!this.collides(w.pos.x, nz)) w.pos.z = nz;
    this.applyWalkCamera();
  }
  collides(x, z) {
    const L = store.project.layout;
    const px = x / S, py = z / S;
    const r = 18;
    for (const w of L.walls) {
      if (px < w.x - r || px > w.x + w.w + r || py < w.y - r || py > w.y + w.h + r) continue;
      // otwory drzwiowe przepuszczają
      const horiz = wallIsHoriz(w);
      const along = horiz ? px : py;
      const pass = L.openings.some((o) => o.wall === w.id && o.sill < 5 && !o.fixed && along > wallStart(w) + o.off + r * 0.6 && along < wallStart(w) + o.off + o.len - r * 0.6);
      if (!pass) return true;
    }
    // otwarte skrzydła drzwi
    for (const [x0, y0, x1, y1] of this.doorLeaves || []) if (distToSeg(px, py, x0, y0, x1, y1) < r * 0.7) return true;
    // poza mieszkaniem i balkonem – nie wychodzimy
    const inRoom = L.rooms.some((rm) => pointInPoly(px, py, rm.poly));
    const inBalc = (L.balconies || []).some((b) => px > b.x + 10 && px < b.x + b.w - 10 && (b.y < 0 ? py > b.y + 10 && py < b.y + b.h + 50 : py > b.y - 50 && py < b.y + b.h - 10));
    const inWall = L.walls.some((w) => px >= w.x && px <= w.x + w.w && py >= w.y && py <= w.y + w.h);
    return !(inRoom || inBalc || inWall);
  }

  // ukrywanie ścian zewnętrznych zasłaniających widok w trybie orbity
  updateWallVisibility() {
    if (!store.project) return;
    const cam = this.camera.position;
    const L = store.project.layout;
    for (const wg of this.wallGroups) {
      const w = wg.userData.wall;
      if ((w.kind === 'part' || w.kind === 'shaft') && !w.hide) {
        this.setWallHidden(wg, false);
        continue;
      }
      const cx = (w.x + w.w / 2) * S, cz = (w.y + w.h / 2) * S;
      // kierunek „na zewnątrz” – strona bez pomieszczenia
      const horiz = wallIsHoriz(w);
      let out = 0;
      const mid = horiz ? w.x + w.w / 2 : w.y + w.h / 2;
      const test = (c) => L.rooms.some((r) => pointInPoly(horiz ? clampToRooms(mid, r, 'x') : c, horiz ? c : clampToRooms(mid, r, 'y'), r.poly));
      const plus = test(horiz ? w.y + w.h + 10 : w.x + w.w + 10);
      const minus = test(horiz ? w.y - 10 : w.x - 10);
      if (plus && !minus) out = -1;
      else if (minus && !plus) out = 1;
      let hide = false;
      if (out) {
        const v = horiz ? cam.z - cz : cam.x - cx;
        hide = v * out > 0.3 && cam.y < 30;
      }
      this.setWallHidden(wg, hide);
    }
  }
  setWallHidden(wg, hide) {
    if (wg.userData.hidden === hide) return;
    wg.userData.hidden = hide;
    for (const c of wg.children) c.visible = c.userData.stub ? hide : !hide;
    this.dirty = true;
  }

  // ------------------------------------------------------------------ zdarzenia
  bindEvents() {
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';
    let down = null;
    el.addEventListener('pointerdown', (e) => {
      el.focus?.();
      down = { x: e.clientX, y: e.clientY, id: e.pointerId, yaw: this.walk.yaw, pitch: this.walk.pitch, drag: null };
      if (this.opts.mode !== 'walk' && store.mode === 'furnish' && e.button === 0) {
        const hit = this.pick(e, true);
        if (hit && hit.itemId) {
          const it = store.item(hit.itemId);
          if (it && store.canMove(it)) {
            if (!store.sel.includes(it.id)) store.select([it.id]);
            this.controls.enabled = false;
            const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(typeLayer(it.type) === 'floor' || typeLayer(it.type) === 'rug' ? 0 : 0));
            const p0 = this.rayPlane(e, plane);
            down.drag = { id: it.id, ox: it.x, oy: it.y, p0, plane, started: false };
            el.setPointerCapture(e.pointerId);
          }
        }
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (!down || down.id !== e.pointerId) return;
      if (this.opts.mode === 'walk') {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        this.walk.yaw = down.yaw + dx * 0.005;
        this.walk.pitch = clamp(down.pitch + dy * 0.004, -1.2, 1.2);
        this.applyWalkCamera();
        return;
      }
      const d = down.drag;
      if (d && d.p0) {
        const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
        if (!d.started && moved < 4) return;
        if (!d.started) {
          d.started = true;
          store.begin();
        }
        const p1 = this.rayPlane(e, d.plane);
        if (!p1) return;
        const it = store.item(d.id);
        store.live(() => {
          it.x = Math.round((d.ox + (p1.x - d.p0.x) / S) * 10) / 10;
          it.y = Math.round((d.oy + (p1.z - d.p0.z) / S) * 10) / 10;
        }, { ids: [d.id] });
      }
    });
    const up = (e) => {
      if (!down || down.id !== e.pointerId) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      if (down.drag) {
        if (down.drag.started) store.end();
        this.controls.enabled = this.opts.mode !== 'walk';
      }
      if (moved < 5 && !(down.drag && down.drag.started)) {
        const hit = this.pick(e, false, store.mode !== 'furnish');
        if (this.onPick) this.onPick(hit, e);
      }
      down = null;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('dblclick', (e) => {
      if (this.opts.mode === 'walk') return;
      const hit = this.pick(e);
      if (hit && hit.point) {
        this.framed = null;
        this.controls.target.copy(hit.point);
        this.dirty = true;
      }
    });
    window.addEventListener('keydown', (e) => {
      if (!this.active || this.opts.mode !== 'walk') return;
      if (e.target.closest && e.target.closest('input,textarea,select,dialog')) return;
      this.walk.keys[e.code] = true;
      if (e.code.startsWith('Arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.walk.keys[e.code] = false;
    });
    window.addEventListener('blur', () => (this.walk.keys = {}));
  }
  ndc(e) {
    const r = this.renderer.domElement.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }
  rayPlane(e, plane) {
    this.raycaster.setFromCamera(this.ndc(e), this.camera);
    const v = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(plane, v) ? v : null;
  }
  pick(e, itemsOnly = false, layoutOnly = false) {
    this.raycaster.setFromCamera(this.ndc(e), this.camera);
    const targets = itemsOnly ? [this.itemsGroup] : layoutOnly ? [this.layoutGroup] : [this.itemsGroup, this.layoutGroup];
    const hits = this.raycaster.intersectObjects(targets, true).filter((h) => h.object.visible && isVisible(h.object) && !(h.object.material && h.object.material.transparent && h.object.material.opacity < 0.5));
    for (const h of hits) {
      if (h.object.userData.itemId) return { itemId: h.object.userData.itemId, point: h.point };
      if (h.object.userData.kind === 'elec') {
        if (itemsOnly) continue;
        return { elecId: h.object.userData.id, point: h.point };
      }
      if (h.object.userData.kind === 'face') return { faceKey: h.object.userData.key, point: h.point };
      if (h.object.userData.kind === 'room') return { roomId: h.object.userData.id, point: h.point };
      if (itemsOnly) continue;
      return { point: h.point };
    }
    return null;
  }

  renderNow() {
    this.renderer.render(this.scene, this.camera);
  }
}

// Położenie słońca (połowa kwietnia / sierpnia, czas letni) dla szerokości ok. 52°N.
// Góra rzutu (−Y) patrzy na azymut 83°, czyli prawie dokładnie na wschód; w lewo jest północ.
function sunPosition(hour) {
  const lat = rad(51.8), decl = rad(12);
  const H = rad((hour - 1 - 12) * 15); // zegar letni wyprzedza słońce o ok. godzinę
  const sinEl = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H);
  const el = Math.max(rad(4), Math.asin(sinEl));
  const azN = Math.atan2(-Math.sin(H), Math.tan(decl) * Math.cos(lat) - Math.sin(lat) * Math.cos(H)); // od północy, zgodnie z zegarem
  return { az: azN - rad(83 + 90), el };
}

function isVisible(o) {
  while (o) {
    if (!o.visible) return false;
    o = o.parent;
  }
  return true;
}
function clampToRooms(v) {
  return v;
}

// Geometria lica (zbiór prostokątów) w przestrzeni świata
function faceGeometry(f, rects, offset = 0) {
  const pos = [], nor = [], uv = [], idx = [];
  const flip = (f.along === 'x' && f.ny < 0) || (f.along === 'y' && f.nx > 0);
  for (const r of rects) {
    const base = pos.length / 3;
    for (const [u, v] of [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]]) {
      if (f.along === 'x') {
        pos.push(u * S, v * S, (f.coord + f.ny * offset) * S);
        nor.push(0, 0, f.ny);
      } else {
        pos.push((f.coord + f.nx * offset) * S, v * S, u * S);
        nor.push(f.nx, 0, 0);
      }
      uv.push(u * S, v * S);
    }
    if (!flip) idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
// Prostopadłościan przy licu (np. listwa przypodłogowa)
function boxAlongFace(f, u0, u1, v0, v1, d0, d1, mat) {
  const len = u1 - u0, h = v1 - v0, d = d1 - d0;
  const geo = new THREE.BoxGeometry((f.along === 'x' ? len : d) * S, h * S, (f.along === 'x' ? d : len) * S);
  const m = new THREE.Mesh(geo, mat);
  const off = (d0 + d1) / 2;
  if (f.along === 'x') m.position.set(((u0 + u1) / 2) * S, ((v0 + v1) / 2) * S, (f.coord + f.ny * off) * S);
  else m.position.set((f.coord + f.nx * off) * S, ((v0 + v1) / 2) * S, ((u0 + u1) / 2) * S);
  m.receiveShadow = true;
  return m;
}
