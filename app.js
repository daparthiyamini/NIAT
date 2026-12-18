/* NIAT "Walk In": section-by-section scroll story with realistic people.
   Every chapter is a pinned (sticky) section with its own 3D set. Scroll progress p (0..1) inside a chapter
   drives the camera, the guide student ("You") and every scripted moment, so scrolling up plays it backwards.
   Opaque title cards between chapters wipe one set into the next. */
(() => {
'use strict';
const T = THREE;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lin = (t, a, b) => clamp((t - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;
const easeIO = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const easeOut = x => 1 - Math.pow(1 - x, 3);
const inR = (p, a, b) => p >= a && p < b;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || location.search.includes('snap');
const angLerp = (a, b, t) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };

/* ------------------------------------------------------------ renderer */
const canvas = $('#gl');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

const scene = new T.Scene();
const pmrem = new T.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new T.RoomEnvironment(), .04).texture;
const camera = new T.PerspectiveCamera(42, 1, .05, 200);
const hemi = new T.HemisphereLight(0xffffff, 0xcbb9a6, 1);
const sun = new T.DirectionalLight(0xffffff, 2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: .5, far: 60 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
scene.add(hemi, sun, sun.target);

/* ------------------------------------------------------------ props */
const MC = new Map();
function mat(c, o = {}) {
  const k = c + JSON.stringify(o);
  if (!MC.has(k)) MC.set(k, new T.MeshStandardMaterial({ color: c, roughness: o.r ?? .85, metalness: o.m ?? 0,
    emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: !!o.op, opacity: o.op ?? 1 }));
  return MC.get(k);
}
function mesh(parent, geo, m, x, y, z, shadow = true) {
  const o = new T.Mesh(geo, m); o.position.set(x, y, z);
  o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
}
const box = (p, w, h, d, c, x, y, z, o) => mesh(p, new T.BoxGeometry(w, h, d), c && c.isMaterial ? c : mat(c, o), x, y + h / 2, z);
const cyl = (p, r1, r2, h, c, x, y, z, seg = 28, o) => mesh(p, new T.CylinderGeometry(r1, r2, h, seg), c && c.isMaterial ? c : mat(c, o), x, y + h / 2, z);
const glow = (c, i = 1.6) => mat(0x000000, { e: c, ei: i, r: 1 });

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  t.userData = { g, w, h, draw, redraw(fn) { fn(g, w, h); t.needsUpdate = true; } };
  return t;
}
function txt(g, s, x, y, font, color, align = 'left', ls = 0) {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = ls + 'px';
  g.fillText(s, x, y);
}
const F = (w, px) => `${w} ${Math.round(px)}px Inter, system-ui, sans-serif`;
function screen(parent, tex, w, h, x, y, z, ry = 0, frame = 0x111827, emissive = .9) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  box(g, w + .12, h + .12, .08, frame, 0, -h / 2 - .06, -.05, { r: .4, m: .3 });
  const m = new T.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: emissive, roughness: .5 });
  const s = new T.Mesh(new T.PlaneGeometry(w, h), m); s.position.z = .001; g.add(s);
  return g;
}
function label(parent, lines, w, h, x, y, z, ry, color = '#991B1B', weight = 900) {
  const tex = canvasTex(2048, Math.round(2048 * h / w), (g, W, H) => {
    const lh = H / lines.length;
    lines.forEach((l, i) => txt(g, l, 0, lh * (i + .55), F(weight, lh * .86), color, 'left', -lh * .02));
  });
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m;
}
function chair(p, x, z, ry, c = 0x1E293B) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; p.add(g);
  box(g, .46, .05, .44, c, 0, .43, -.05, { r: .6 });
  box(g, .46, .45, .05, c, 0, .48, -.27, { r: .6 });
  cyl(g, .025, .025, .43, 0x94A3B8, 0, 0, -.05, 8, { m: .7, r: .35 });
  cyl(g, .25, .25, .03, 0x94A3B8, 0, 0, -.05, 16, { m: .7, r: .35 });
  return g;
}
function laptop(p, x, y, z, ry, scr = 0x93C5FD) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  box(g, .34, .018, .24, 0xCBD5E1, 0, 0, 0, { m: .6, r: .3 });
  const lid = new T.Group(); lid.position.set(0, .018, -.12); lid.rotation.x = -.32; g.add(lid);
  box(lid, .34, .23, .012, 0x94A3B8, 0, 0, 0, { m: .6, r: .3 });
  const s = box(lid, .31, .2, .002, glow(scr, 1.2), 0, .015, .008); s.castShadow = false;
  return g;
}
function plant(p, x, z, s = 1) {
  cyl(p, .22 * s, .17 * s, .45 * s, 0xE7E0D6, x, 0, z, 16);
  for (let i = 0; i < 5; i++) {
    const l = mesh(p, new T.IcosahedronGeometry(.32 * s * (1 - i * .08), 0), mat(i % 2 ? 0x5E8A62 : 0x4D7A55, { r: .9 }),
      x + Math.sin(i * 2.4) * .12 * s, (.62 + i * .22) * s, z + Math.cos(i * 2.4) * .12 * s);
    l.rotation.set(i, i * 2, 0);
  }
}
function tree(p, x, z, s = 1, night = false) {
  cyl(p, .12 * s, .18 * s, 1.6 * s, 0x6B4F3A, x, 0, z, 8);
  for (let i = 0; i < 3; i++) {
    const c = mesh(p, new T.IcosahedronGeometry((1.2 - i * .25) * s, 1), mat(night ? 0x233a2b : (i % 2 ? 0x6E9B6A : 0x5B8A5C), { r: .95 }), x, (2.1 + i * .7) * s, z);
    c.scale.y = .85;
  }
}
function headset(color = 0x111827) {
  const g = new T.Group();
  box(g, .2, .1, .12, color, 0, -.05, 0, { r: .35, m: .2 });
  const s = box(g, .16, .02, .005, glow(0xFFB218, 2), 0, -.01, .062); s.castShadow = false;
  box(g, .22, .025, .2, 0x1f2937, 0, .02, -.08, { r: .6 });
  return g;
}

/* room shell: floor, back + side walls, ceiling with light panels. Open towards +z (camera side). */
function room(p, { x0, x1, z0, z1, h = 3.4, floor = 0xCDB596, wall = 0xF4EFE9, ceiling = true, lightsCol = 0xFFF4E0 }) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const f = box(p, w, .04, d, floor, cx, -.04, cz, { r: .7 }); f.castShadow = false;
  box(p, w, h, .2, wall, cx, 0, z0 - .1, { r: .95 });
  box(p, .2, h, d, wall, x0 - .1, 0, cz, { r: .95 });
  box(p, .2, h, d, wall, x1 + .1, 0, cz, { r: .95 });
  if (ceiling) {
    const c = box(p, w, .08, d, 0xFAF7F3, cx, h, cz, { r: 1 }); c.castShadow = false;
    for (let x = x0 + 2; x < x1 - 1; x += 4) for (let z = z0 + 2; z < z1 - 1; z += 3.5) {
      const l = box(p, 1.6, .03, .5, glow(lightsCol, 1.4), x, h - .03, z); l.castShadow = false;
    }
  }
  // skirting line
  box(p, w, .1, .02, 0xD6CCC0, cx, 0, z0 + .01, { r: .8 });
}

/* ------------------------------------------------------------ path helper for walkers */
function makePath(pts) {
  let acc = 0, lastRy = pts[0].ry ?? 0;
  pts.forEach((pt, i) => {
    if (i) { const a = pts[i - 1]; const d = Math.hypot(pt.x - a.x, pt.z - a.z); acc += d; if (d > 1e-4) lastRy = Math.atan2(pt.x - a.x, pt.z - a.z); }
    pt.dist = acc; pt.ryIn = lastRy;
  });
  return p => {
    let i = pts.findIndex(q => q.p > p);
    if (i === -1) i = pts.length;
    if (i === 0) { const a = pts[0]; return { pos: V(a.x, 0, a.z), ry: a.ry ?? a.ryIn, dist: 0, pt: a, moving: false }; }
    const a = pts[i - 1], b = pts[i];
    if (!b) return { pos: V(a.x, 0, a.z), ry: a.ry ?? a.ryIn, dist: a.dist, pt: a, moving: false };
    const u = lin(p, a.p, b.p), moving = b.dist - a.dist > 1e-4;
    return {
      pos: V(mix(a.x, b.x, u), 0, mix(a.z, b.z, u)),
      ry: moving ? Math.atan2(b.x - a.x, b.z - a.z) : (a.ry ?? a.ryIn),
      dist: mix(a.dist, b.dist, u), pt: a, moving
    };
  };
}
/* drive a Person along a path; standing clip comes from the waypoint passed */
function drive(person, path, p, dt) {
  const s = path(p);
  person.walkTo(s.pos, null, s.dist);
  const want = s.ry;
  person.root.rotation.y = angLerp(person.root.rotation.y, want, Math.min(1, dt * (s.moving ? 10 : 5)));
  if (!s.moving && s.pt.clip) person.play(s.pt.clip);
  return s;
}

/* ------------------------------------------------------------ camera keys */
function camRig(keys) {
  keys = keys.map(([p, pos, tgt]) => ({ p, pos: V(...pos), tgt: V(...tgt) }));
  const P = V(), L = V();
  return p => {
    let i = keys.findIndex(k => k.p > p);
    if (i === -1) i = keys.length - 1;
    if (i === 0) i = 1;
    const a = keys[i - 1], b = keys[i], u = easeIO(lin(p, a.p, b.p));
    P.lerpVectors(a.pos, b.pos, u); L.lerpVectors(a.tgt, b.tgt, u);
    return { pos: P, tgt: L };
  };
}

/* ------------------------------------------------------------ people helpers */
const P = (...a) => new People.Person(...a);
const GUIDE = 'Male_Adult_17';
function seatOnRound(group, list, cx, cz, r, ang, name, clip = 'sitIdle', laptopColor) {
  const x = cx + Math.sin(ang) * (r + .3), z = cz + Math.cos(ang) * (r + .3), ry = ang + Math.PI;
  const per = P(name, { clip, pos: [x, 0, z], ry });
  group.add(per.root); list.push(per);
  chair(group, x - Math.sin(ry) * -.02, z - Math.cos(ry) * -.02, ry);
  if (laptopColor !== null) laptop(group, cx + Math.sin(ang) * (r - .28), .745, cz + Math.cos(ang) * (r - .28), ang, laptopColor);
  return per;
}
function seatAtTable(group, list, x, z, ry, name, clip = 'sitIdle', scr) {
  const per = P(name, { clip, pos: [x, 0, z], ry });
  group.add(per.root); list.push(per);
  chair(group, x, z, ry);
  laptop(group, x + Math.sin(ry) * .5, .745, z + Math.cos(ry) * .5, ry + Math.PI, scr);
  return per;
}
function stand(group, list, name, x, z, ry, clip = 'idle', opts = {}) {
  const per = P(name, Object.assign({ clip, pos: [x, 0, z], ry }, opts));
  group.add(per.root); list.push(per); return per;
}

/* ------------------------------------------------------------ chapters */
const CH = [];
function chapter(def) { def.group = new T.Group(); def.group.visible = false; def.people = []; def.bubbles = []; def.fx = []; scene.add(def.group); CH.push(def); return def; }
function bubble(ch, person, text, a, b, cls = '', dy) { ch.bubbles.push({ person, text, a, b, cls, dy: dy ?? (cls === 'youtalk' ? .78 : .42) }); }

/* ===== 00 ARRIVAL ===== */
function buildArrival() {
  const ch = chapter({ id: 'ch-arrive', light: { bg: 0xF1E4D4, fog: [30, 90], sun: [10, 16, 12], sunI: 2.6, sunC: 0xFFE9CF, hemiI: 1.05, env: .55, exp: 1.05 } });
  const g = ch.group;
  const ground = box(g, 160, .04, 160, 0xD9D0C4, 0, -.04, -10, { r: .95 }); ground.castShadow = false;
  box(g, 5, .02, 30, 0xC9BDAE, 0, 0, 7, { r: .9 });                     // path
  for (let z = -6; z < 22; z += 1.2) box(g, 5, .022, .03, 0xBCAF9F, 0, 0, z);
  // building
  box(g, 10, 9, 22, 0xF5F0EA, -9.5, 0, -19, { r: .9 });
  box(g, 10, 9, 22, 0xF5F0EA, 9.5, 0, -19, { r: .9 });
  box(g, 9, 2.6, 22, 0xF5F0EA, 0, 6.4, -19, { r: .9 });
  box(g, 29, .5, 23, 0xE9E2DA, 0, 9, -19, { r: .9 });
  box(g, 9.2, 1.9, .3, 0x991B1B, 0, 6.5, -7.85, { r: .6 });             // maroon band
  label(g, ['NIAT'], 3.6, 1.3, -2.1, 7.45, -7.68, 0, '#FFFFFF');
  label(g, ['INDUSTRY-READY FROM DAY ONE'], 4.2, .3, -2.1, 6.72, -7.68, 0, '#FFB218', 700);
  // glass front + mullions
  const glass = new T.MeshPhysicalMaterial({ color: 0xBFD6DD, roughness: .05, metalness: 0, transmission: 0, transparent: true, opacity: .28 });
  box(g, 9, 6.4, .06, glass, 0, 0, -8).castShadow = false;
  for (let x = -4.5; x <= 4.5; x += 2.25) box(g, .08, 6.4, .1, 0x1E293B, x, 0, -7.98, { r: .4, m: .4 });
  box(g, 9, .1, .12, 0x1E293B, 0, 3.1, -7.98, { r: .4, m: .4 });
  const doors = [];
  for (const s of [-1, 1]) {
    const d = box(g, 1.1, 2.95, .05, new T.MeshPhysicalMaterial({ color: 0xA9C4CF, roughness: .05, transparent: true, opacity: .4 }), s * .56, 0, -7.86);
    d.castShadow = false; d.userData = { x0: s * .56, s }; doors.push(d);
    box(d, .04, 2.95, .07, 0x1E293B, s * .53, -1.47, 0);
  }
  // interior glimpse
  const inner = new T.Group(); g.add(inner);
  box(inner, 8.6, .02, 14, 0xD8C3A5, 0, .01, -15, { r: .7 });
  box(inner, 8.6, 6, .2, 0x991B1B, 0, 0, -21.9, { r: .9 });
  for (let z = -10; z > -21; z -= 3) box(inner, 6, .05, .6, glow(0xFFF3DD, 1.6), 0, 6.2, z).castShadow = false;
  label(inner, ['BUILD. SHIP. REPEAT.'], 6, .9, -3, 3.6, -21.75, 0, '#FFFFFF');
  // greenery, benches, lamps
  [[-6, 6], [-9, 12], [7, 5], [10, 12], [-13, 1], [13, 0], [-7, 18], [8, 19]].forEach(([x, z], i) => tree(g, x, z, .9 + (i % 3) * .15));
  for (const s of [-1, 1]) {
    box(g, 2, .08, .5, 0x8B5A3C, s * 4.2, .45, 3, { r: .7 }); box(g, .1, .45, .5, 0x1E293B, s * 4.2 - .9, 0, 3); box(g, .1, .45, .5, 0x1E293B, s * 4.2 + .9, 0, 3);
    cyl(g, .05, .05, 3.4, 0x1E293B, s * 3, 0, 9, 8, { m: .5 }); box(g, .3, .12, .3, glow(0xFFE7B0, 1), s * 3, 3.4, 9);
  }
  // people outside
  const L = ch.people;
  const a = stand(g, L, 'Female_Adult_07', -4.6, 4.3, .9, 'talk');
  const b = stand(g, L, 'Male_Adult_09', -3.7, 5.0, -2.3, 'nod');
  const c = stand(g, L, 'Female_Adult_03', 5.2, 1.4, -.5, 'phone');
  stand(g, L, 'Male_Adult_06', 4.4, 3.2, -2.2, 'talk');
  stand(g, L, 'Male_Adult_08', -3, -12, 0, 'talk');                    // inside, through the glass
  stand(g, L, 'Female_Adult_17', -2.2, -12.6, -2.4, 'nod');
  const friend = stand(g, L, 'Female_Adult_12', 3.9, 9.4, Math.PI, 'idle');
  const guide = stand(g, L, GUIDE, 5.0, 12, Math.PI, 'idle');
  const fPath = makePath([{ p: 0, x: 3.9, z: 9.4 }, { p: .4, x: -1.0, z: -6.4, clip: 'idle', ry: Math.PI }, { p: .6, x: -1.0, z: -6.4 }, { p: .82, x: -1.2, z: -13, clip: 'idle' }]);
  const gPath = makePath([{ p: 0, x: 5.0, z: 12 }, { p: .44, x: .6, z: -5.6, clip: 'look', ry: Math.PI }, { p: .64, x: .6, z: -5.6 }, { p: .98, x: .4, z: -13.5, clip: 'idle' }]);
  const sign = V(-.4, 7.3, -8);
  ch.cam = camRig([
    [0, [4.6, 2.3, 18.5], [0, 2.9, -6]],
    [.3, [2.4, 1.85, 4.8], [0, 2.4, -8]],
    [.5, [2.4, 1.45, .2], [.1, 3.3, -8]],
    [.63, [2.2, 1.45, -.2], [.1, 3.2, -8]],
    [.8, [1.0, 1.75, -4.4], [.3, 1.5, -14]],
    [1, [.8, 1.75, -8.8], [.2, 1.4, -18]]
  ]);
  bubble(ch, guide, 'You', 0, .99, 'you', .32);
  bubble(ch, friend, 'Come on, it starts at 9!', .12, .3);
  bubble(ch, guide, 'So this is NIAT…', .48, .62, 'youtalk');
  ch.update = (p, dt) => {
    drive(guide, gPath, p, dt); drive(friend, fPath, p, dt);
    guide.lookAt(inR(p, .42, .66) ? sign : null);
    a.lookAt(b.headPos(V())); b.lookAt(a.headPos(V()));
    const open = easeIO(lin(p, .55, .68));
    doors.forEach(d => d.position.x = d.userData.x0 + d.userData.s * open * 1.15);
  };
  return ch;
}

/* ===== 01 CLASSROOM ===== */
function buildClass() {
  const ch = chapter({ id: 'ch-class', light: { bg: 0xEFE6DB, fog: [25, 60], sun: [-14, 11, 4], sunI: 2.0, sunC: 0xFFF1DE, hemiI: .95, env: .9, exp: 1.02 } });
  const g = ch.group;
  room(g, { x0: -8, x1: 8.5, z0: -10, z1: 4, h: 3.5 });
  // windows on left wall (light panels) + plants
  for (let z = -8; z < 3; z += 3) { const w = box(g, .05, 1.9, 2.2, glow(0xFFFBF2, 1.3), -7.92, .9, z); w.castShadow = false; box(g, .1, .08, 2.3, 0x1E293B, -7.9, .86, z); }
  // big hole in left wall so sun comes through: remove shadow from left wall by making it not cast
  g.children.filter(o => o.isMesh && Math.abs(o.position.x + 8.1) < .01).forEach(o => o.castShadow = false);
  plant(g, -7.2, 2.6, 1.2); plant(g, 7.6, -9.2, 1.1); plant(g, -7.2, -9.2, 1.0);
  // accent wall + main screen
  box(g, 8, 3.5, .06, 0x991B1B, .8, 0, -9.88, { r: .9 });
  const scrTex = canvasTex(1600, 900, drawProblem(0));
  screen(g, scrTex, 4.6, 2.6, .8, 1.9, -9.8);
  label(g, ['STUDIO 3 · AI & DATA'], 3, .28, -3, 3.1, -9.82, 0, '#FFB218', 800);
  // side whiteboard
  const wb = canvasTex(1200, 700, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    txt(c, 'WEEK 3 · SPRINT', 40, 60, F(800, 46), '#991B1B');
    ['☐ clean the dataset', '☑ baseline model', '☐ fix overfitting', '☐ demo on Friday'].forEach((s, i) => txt(c, s, 40, 160 + i * 110, F(500, 54), '#1E293B'));
  });
  screen(g, wb, 2.2, 1.3, -6.2, 1.2, -9.85, 0, 0xCBD5E1, .15);
  // door on the right wall
  box(g, .22, 2.4, 1.4, 0x3F2A1E, 8.55, 0, .9, { r: .6 });
  // pods
  const pods = [[-3.6, -4.3], [.8, -6.3], [4.3, -3.6]];
  pods.forEach(([x, z]) => { cyl(g, .85, .85, .05, 0xE8DCCB, x, .72, z, 40, { r: .5 }); cyl(g, .07, .07, .72, 0x475569, x, 0, z, 10, { m: .6, r: .4 }); cyl(g, .4, .4, .02, 0x475569, x, 0, z, 20, { m: .6 }); });
  const L = ch.people;
  const s1 = seatOnRound(g, L, ...pods[0], .85, Math.PI, 'Male_Adult_10');
  seatOnRound(g, L, ...pods[0], .85, 1.4, 'Female_Adult_08', 'sitThink');
  seatOnRound(g, L, ...pods[0], .85, -1.4, 'Male_Adult_04');
  const solver = seatOnRound(g, L, ...pods[1], .85, Math.PI, 'Female_Adult_12');
  seatOnRound(g, L, ...pods[1], .85, 1.4, 'Male_Adult_09', 'sitThink');
  seatOnRound(g, L, ...pods[1], .85, -1.4, 'Female_Adult_03');
  const s3 = seatOnRound(g, L, ...pods[2], .85, Math.PI, 'Male_Adult_12');
  seatOnRound(g, L, ...pods[2], .85, -1.4, 'Female_Adult_17', 'sitThink');
  seatOnRound(g, L, ...pods[2], .85, 1.4, 'Male_Adult_06');
  const mentor = stand(g, L, 'Male_Adult_08', -2.4, -8.5, .35, 'present');
  const guide = stand(g, L, GUIDE, 9, .8, -Math.PI / 2, 'idle');
  // solver: seated -> stands -> walks to the screen
  const solverSeat = solver.root.position.clone();
  const sPath = makePath([{ p: 0, x: solverSeat.x, z: solverSeat.z - .45, clip: 'idle' }, { p: .44, x: solverSeat.x, z: solverSeat.z - .45, clip: 'idle' }, { p: .54, x: 1.9, z: -8.7, clip: 'present', ry: .15 }]);
  const gPath = makePath([{ p: 0, x: 9, z: .8 }, { p: .1, x: 6.4, z: .4, clip: 'look', ry: -2.3 }, { p: .7, x: 6.4, z: .4 }, { p: .78, x: 4.8, z: -2.3, clip: 'nod' }]);
  const focus = { board: V(.8, 1.9, -9.8) };
  ch.cam = camRig([
    [0, [-6.4, 2.7, 6.2], [1.0, 1.0, -4.5]],
    [.13, [-5.4, 2.3, 4.0], [.5, 1.1, -5]],
    [.26, [-1.6, 1.7, .4], [-3.0, 1.3, -4.8]],
    [.38, [1.2, 1.75, .6], [.2, 1.35, -5.8]],
    [.52, [3.8, 1.8, -2.0], [.6, 1.7, -9.2]],
    [.66, [3.3, 1.7, -2.8], [.8, 1.8, -9.4]],
    [.76, [7.2, 1.9, 1.8], [4.3, 1.1, -3.6]],
    [.9, [6.7, 1.62, -.5], [4.4, 1.2, -3.3]],
    [1, [6.5, 1.6, -1.0], [4.4, 1.2, -3.4]]
  ]);
  bubble(ch, guide, 'You', 0, .99, 'you', .32);
  bubble(ch, s1, 'Why is my model overfitting?', .16, .3, 'q', .55);
  bubble(ch, s3, 'Can we test it on real data?', .21, .34, 'q', .55);
  bubble(ch, solver, 'I think I’ve got it. Can I show?', .27, .41, 'q', .55);
  bubble(ch, mentor, 'Go for it. Walk us through it.', .38, .46);
  bubble(ch, solver, 'Dropout + more data → loss 0.08', .56, .64);
  bubble(ch, mentor, "That's the build. Ship it Friday.", .63, .7);
  bubble(ch, guide, 'Wait, first-years built this?', .78, .87, 'youtalk');
  bubble(ch, s3, 'Week 3. It goes live on Friday.', .87, .97);
  let stage = -1;
  ch.update = (p, dt) => {
    drive(guide, gPath, p, dt);
    s1.raiseTarget = inR(p, .16, .33) ? 1 : 0; s1.waving = false;
    s3.raiseTarget = inR(p, .21, .36) ? 1 : 0; s3.waving = true; s3.raiseSide = 'R';
    solver.raiseTarget = inR(p, .27, .42) ? 1 : 0; solver.waving = true;
    if (p < .44) { solver.play('sitIdle'); solver.root.position.copy(solverSeat); solver.root.rotation.y = 0; solver.lastDist = null; }
    else drive(solver, sPath, p, dt);
    mentor.play(inR(p, .62, .72) ? 'clap' : 'present');
    mentor.lookAt(p < .2 ? s1.headPos(V()) : p < .44 ? (p < .27 ? s3.headPos(V()) : solver.headPos(V())) : V(1.9, 1.6, -8.7));
    guide.lookAt(p < .2 ? s1.headPos(V()) : p < .44 ? solver.headPos(V()) : p < .72 ? focus.board : s3.headPos(V()));
    s3.play(p > .8 ? 'sitThink' : 'sitIdle');
    const st = p < .5 ? 0 : p < .57 ? 1 : p < .62 ? 2 : 3;
    if (st !== stage) { stage = st; scrTex.userData.redraw(drawProblem(st)); }
  };
  return ch;
}
function drawProblem(stage) {
  return (g, w, h) => {
    g.fillStyle = '#0F172A'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#991B1B'; g.fillRect(0, 0, w, 110);
    txt(g, 'SPAM DETECTOR · TEAM POD 2', 50, 56, F(800, 50), '#fff', 'left', 2);
    txt(g, stage < 3 ? 'LIVE' : 'SHIPPED ✓', w - 50, 56, F(800, 40), stage < 3 ? '#FFB218' : '#4ADE80', 'right');
    const lines = ['model = train(emails, labels)', 'acc_train = 0.99   acc_test = 0.71', '# why the gap? ↓'];
    const fix = ['model = train(emails, labels,', '              dropout=0.3, more_data=True)', 'acc_train = 0.95   acc_test = 0.93'];
    (stage >= 1 ? fix : lines).forEach((l, i) => txt(g, l, 60, 190 + i * 70, F(500, 40), i === 2 ? (stage >= 1 ? '#4ADE80' : '#FCA5A5') : '#E2E8F0'));
    // loss chart
    const x0 = 60, y0 = 820, cw = w - 120, chh = 340;
    g.strokeStyle = '#334155'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0 - chh); g.lineTo(x0, y0); g.lineTo(x0 + cw, y0); g.stroke();
    txt(g, 'validation loss', x0 + 10, y0 - chh - 26, F(600, 30), '#94A3B8');
    const curve = (k, col) => { g.strokeStyle = col; g.lineWidth = 7; g.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60, y = k(u); i ? g.lineTo(x0 + u * cw, y0 - y * chh) : g.moveTo(x0 + u * cw, y0 - y * chh); } g.stroke(); };
    curve(u => .9 - .55 * u + (u > .45 ? (u - .45) * 1.2 : 0), '#FCA5A5');
    if (stage >= 2) curve(u => .9 * Math.exp(-u * 3.5) + .05, '#4ADE80');
    if (stage >= 2) txt(g, 'loss 0.42 → 0.08', x0 + cw - 20, y0 - 60, F(800, 44), '#4ADE80', 'right');
  };
}

/* ===== 02 LABS ===== */
function robotArm(p, x, y, z, ph = 0, col = 0xF8FAFC) {
  const g = new T.Group(); g.position.set(x, y, z); p.add(g);
  cyl(g, .16, .2, .08, 0x1E293B, 0, 0, 0, 24, { m: .5, r: .4 });
  const j1 = new T.Group(); j1.position.y = .08; g.add(j1);
  cyl(j1, .1, .12, .12, 0x991B1B, 0, 0, 0, 20, { r: .5 });
  const j2 = new T.Group(); j2.position.y = .12; j1.add(j2);
  box(j2, .09, .42, .09, col, 0, 0, 0, { r: .35, m: .2 });
  const j3 = new T.Group(); j3.position.y = .42; j2.add(j3);
  cyl(j3, .06, .06, .1, 0x991B1B, 0, -.05, 0, 16).rotation.z = Math.PI / 2;
  box(j3, .07, .34, .07, col, 0, 0, 0, { r: .35, m: .2 });
  const j4 = new T.Group(); j4.position.y = .34; j3.add(j4);
  box(j4, .1, .05, .05, 0x1E293B, 0, 0, 0); box(j4, .02, .08, .04, 0x1E293B, -.04, -.07, 0); box(j4, .02, .08, .04, 0x1E293B, .04, -.07, 0);
  return { g, tip: j4, anim: t => { j1.rotation.y = Math.sin(t * .6 + ph) * 1.1; j2.rotation.z = .45 + Math.sin(t * .9 + ph) * .35; j3.rotation.z = 1.0 + Math.sin(t * 1.3 + ph) * .4; } };
}
function buildLab() {
  const ch = chapter({ id: 'ch-lab', light: { bg: 0xE7E4E0, fog: [25, 60], sun: [8, 14, 8], sunI: 1.9, sunC: 0xFFFFFF, hemiI: .95, env: .95, exp: 1.02 } });
  const g = ch.group;
  room(g, { x0: -10, x1: 10, z0: -12, z1: 4, h: 4.4, floor: 0xBFBAB3, wall: 0xF1F0EE, lightsCol: 0xF8FAFC });
  for (let x = -8; x <= 8; x += 4) box(g, .25, .35, 16, 0x475569, x, 3.9, -4, { m: .5, r: .4 });           // trusses
  box(g, 20, .9, .06, 0x991B1B, 0, 3.2, -11.86); label(g, ['BUILD LAB · ROBOTICS · VR'], 9, .5, -9.5, 3.65, -11.8, 0, '#FFFFFF', 800);
  // floor zone lines
  box(g, 9.4, .012, 7.6, 0xD7D1C8, -5, 0, -5.2).castShadow = false;
  box(g, 7.4, .012, 7.6, 0x2B3442, 5.6, 0, -5.4).castShadow = false;
  // benches
  const bench = (x, z, w = 2.4) => { box(g, w, .06, 1, 0xE5E7EB, x, .9, z, { r: .4, m: .1 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, .06, .9, .06, 0x334155, x + sx * (w / 2 - .1), 0, z + sz * .4, { m: .5 }); box(g, w, .05, .9, 0x475569, x, .25, z, { m: .3 }); };
  bench(-5.2, -3.4); bench(-5.2, -7.6);
  const arm1 = robotArm(g, -5.1, .96, -3.5, 0); const arm2 = robotArm(g, -4.2, .96, -7.6, 2, 0xFFB218);
  ch.fx.push(t => { arm1.anim(t); arm2.anim(t); });
  // parts bins on bench
  [0x991B1B, 0xFFB218, 0x16A34A].forEach((c, i) => box(g, .2, .08, .2, c, -6.1 + i * .25, .96, -3.2));
  laptop(g, -6.0, .96, -7.5, 0, 0x93C5FD);
  // rover on the floor
  const rover = new T.Group(); g.add(rover);
  box(rover, .5, .14, .7, 0x991B1B, 0, .08, 0, { r: .4 }); box(rover, .3, .1, .3, 0x1E293B, 0, .22, -.1); box(rover, .1, .06, .02, glow(0x38BDF8, 2), 0, .26, .06);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(rover, .09, .09, .07, 0x111827, sx * .28, .02, sz * .24, 14).rotation.z = Math.PI / 2;
  ch.fx.push(t => { const a = t * .5; rover.position.set(-2.4 + Math.cos(a) * 1.3, 0, -5.4 + Math.sin(a) * 1.0); rover.rotation.y = -a; });
  // drone hovering
  const drone = new T.Group(); g.add(drone);
  box(drone, .32, .06, .32, 0x1E293B, 0, 0, 0, { m: .4 }); const props = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const pr = box(drone, .26, .008, .03, 0x94A3B8, sx * .22, .05, sz * .22); props.push(pr); }
  ch.fx.push(t => { drone.position.set(-5.4 + Math.sin(t * .4) * .5, 2.1 + Math.sin(t * 1.3) * .12, -7.6); drone.rotation.y = t * .3; props.forEach((pr, i) => pr.rotation.y = t * 40 + i); });
  // VR studio
  const vrTex = canvasTex(1600, 900, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1E1B4B'); gr.addColorStop(1, '#7F1D1D'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#FFB218'; c.beginPath(); c.arc(w * .76, h * .28, 80, 0, 7); c.fill();
    c.fillStyle = '#450A0A'; c.beginPath(); c.moveTo(0, h); [[.12, .58], [.3, .72], [.46, .48], [.64, .7], [.82, .52], [1, .64], [1, 1]].forEach(([a, b]) => c.lineTo(a * w, b * h)); c.fill();
    c.fillStyle = '#FEF7F1'; for (let i = 0; i < 7; i++) c.fillRect(w * (.08 + i * .13), h * .8, 50, 22);
    txt(c, 'LEVEL 2 · BUILT BY 2ND YEARS', 50, 60, F(800, 44), '#FFB218', 'left', 2);
  });
  screen(g, vrTex, 5, 2.8, 9.85, 2.1, -6.2, -Math.PI / 2);
  [[4.6, -3.8], [7.0, -6.6]].forEach(([x, z]) => { const pad = box(g, 1.7, .02, 1.7, glow(0xFFB218, .35), x, .012, z); pad.receiveShadow = true; });
  box(g, 2.2, .06, .8, 0xE5E7EB, 7.6, .74, -10.2, { r: .4 }); for (const sx of [-1, 1]) box(g, .06, .74, .7, 0x334155, 7.6 + sx * 1, 0, -10.2);
  laptop(g, 7.3, .8, -10.2, 0, 0x93C5FD); laptop(g, 8.0, .8, -10.2, 0, 0xFCA5A5);
  const L = ch.people;
  const a = stand(g, L, 'Female_Adult_07', -5.6, -2.6, Math.PI, 'bench');
  stand(g, L, 'Male_Adult_04', -4.5, -2.65, Math.PI + .2, 'think');
  stand(g, L, 'Male_Adult_09', -6.0, -6.8, Math.PI - .3, 'bench');
  stand(g, L, 'Female_Adult_03', -4.0, -6.6, -2.4, 'talk');
  const vr1 = stand(g, L, 'Male_Adult_06', 4.6, -3.8, -.4, 'wave');
  const vr2 = stand(g, L, 'Female_Adult_17', 7.0, -6.6, -.9, 'look');
  stand(g, L, 'Male_Adult_10', 7.6, -9.5, Math.PI, 'bench');
  stand(g, L, 'Female_Adult_08', 2.4, -9.2, .6, 'phone');
  const guide = stand(g, L, GUIDE, 1.2, 3, Math.PI, 'idle');
  const hsets = [vr1, vr2].map(per => ({ per, h: headset() }));
  const gHead = { per: guide, h: headset(0x991B1B) };
  [...hsets, gHead].forEach(o => g.add(o.h));
  const gPath = makePath([{ p: 0, x: 1.2, z: 3.2 }, { p: .16, x: -3.2, z: -2.1, clip: 'look', ry: -2.1 }, { p: .46, x: -3.2, z: -2.1 }, { p: .58, x: 3.6, z: -2.4, clip: 'idle', ry: 2.2 }, { p: .66, x: 3.6, z: -2.4, clip: 'wave' }]);
  ch.cam = camRig([
    [0, [-.4, 2.6, 7.2], [-1.6, 1.2, -4]],
    [.16, [-1.3, 1.75, .9], [-5.0, 1.15, -3.4]],
    [.44, [-2.2, 1.55, -.2], [-5.2, 1.1, -3.5]],
    [.58, [1.3, 2.1, 3.0], [5.0, 1.4, -4.6]],
    [.72, [.9, 1.75, .6], [4.6, 1.5, -3.6]],
    [1, [.7, 1.7, -.1], [4.7, 1.5, -3.9]]
  ]);
  bubble(ch, guide, 'You', 0, .99, 'you', .32);
  bubble(ch, a, 'It sorts parts by colour. Took us two weeks.', .2, .32);
  bubble(ch, guide, 'Can it learn new parts?', .32, .4, 'youtalk');
  bubble(ch, a, "That's next week's build.", .4, .47);
  bubble(ch, vr1, 'Try the level we built!', .55, .65, 'q');
  bubble(ch, guide, 'Whoa. I am IN the game.', .72, .86, 'youtalk');
  const tipW = V();
  ch.update = (p, dt) => {
    drive(guide, gPath, p, dt);
    arm1.tip.getWorldPosition(tipW);
    guide.lookAt(inR(p, .14, .5) ? tipW : inR(p, .5, .66) ? vr1.headPos(V()) : null);
    a.lookAt(inR(p, .2, .47) ? guide.headPos(V()) : null);
    gHead.h.visible = p > .64;
    gHead.h.scale.setScalar(p > .64 ? easeOut(lin(p, .64, .68)) : 0);
  };
  ch.late = () => [...hsets, gHead].forEach(o => placeOnHead(o.per, o.h));
  return ch;
}
/* keep a prop on a character's face, following the head */
const _hq = new T.Quaternion(), _rq = new T.Quaternion(), _hp = V();
function placeOnHead(per, obj) {
  const head = per.b.Bip01_Head; if (!head) return;
  if (!per._hOff) { head.getWorldQuaternion(_hq); per.root.getWorldQuaternion(_rq); per._hOff = _hq.clone().invert().multiply(_rq); }
  head.getWorldQuaternion(_hq).multiply(per._hOff);
  head.getWorldPosition(_hp);
  obj.position.copy(_hp).add(V(0, .1, .09).applyQuaternion(_hq));
  obj.quaternion.copy(_hq);
}

/* ===== 03 OFFER WALL ===== */
function buildOffers() {
  const ch = chapter({ id: 'ch-offers', light: { bg: 0xF0E6DA, fog: [25, 60], sun: [10, 12, 6], sunI: 1.9, sunC: 0xFFEFD9, hemiI: .95, env: .9, exp: 1.02 } });
  const g = ch.group;
  room(g, { x0: -9, x1: 9, z0: -9, z1: 4, h: 3.6, floor: 0xC9A98A });
  box(g, 18, 3.6, .05, 0xFBF5EE, 0, 0, -8.97);
  label(g, ['THE OFFER WALL'], 6.4, .62, -6.9, 3.05, -8.9, 0, '#991B1B', 900);
  label(g, ['WHERE NIATIANS PIN THEIR INTERNSHIPS'], 6.4, .22, -6.9, 2.6, -8.9, 0, '#475569', 700);
  const companies = ['Pavaman Aviation', 'Digantara', 'Decentro', 'Shopflo', 'Blurgs AI', 'Kushi Baby', 'Mage Data', 'Fresh Bus', 'Neurosensum',
    'Platform Commons', 'Wendor', 'Indrones', 'Capserv', '2care.ai', 'Param AI', 'Donatekart', 'Saleassist', 'Zudu.Ai', 'Phosphene AI', 'Vadoo', 'Eventbee', 'Leher', 'TynyBay'];
  const cardTex = (name, isNew) => canvasTex(512, 340, (c, w, h) => {
    c.fillStyle = isNew ? '#FFB218' : '#FFFFFF'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#991B1B'; c.fillRect(0, 0, w, 26);
    txt(c, isNew ? 'JUST SIGNED · 2ND YEAR' : 'NIATIAN INTERN', 28, 72, F(800, 26), isNew ? '#450A0A' : '#991B1B', 'left', 3);
    txt(c, name, 28, 160, F(800, name.length > 12 ? 44 : 56), '#1E293B');
    c.fillStyle = '#16A34A'; c.beginPath(); c.arc(40, 270, 12, 0, 7); c.fill();
    txt(c, 'Paid internship', 64, 272, F(500, 28), '#475569');
  });
  const cols = 8, cw = .86, chh = .58, gx = .98, gy = .7;
  let k = 0, slot = null;
  for (let r = 0; r < 3; r++) for (let cI = 0; cI < cols; cI++) {
    const x = -3.4 + cI * gx, y = 2.1 - r * gy;
    if (r === 1 && cI === 5) { slot = V(x, y, -8.9); box(g, cw + .04, chh + .04, .01, 0xE2D5C5, x, y - chh / 2 - .02, -8.93); continue; }
    const m = new T.Mesh(new T.PlaneGeometry(cw, chh), new T.MeshStandardMaterial({ map: cardTex(companies[k++ % companies.length]), roughness: .7 }));
    m.position.set(x, y, -8.9); m.rotation.z = (Math.sin(k * 7) * .025); g.add(m);
    box(g, .04, .04, .02, 0x991B1B, x, y + chh / 2 - .06, -8.88);
  }
  const newCard = new T.Mesh(new T.PlaneGeometry(cw, chh), new T.MeshStandardMaterial({ map: cardTex('SDE Intern', true), roughness: .6, emissive: 0xFFB218, emissiveIntensity: .15 }));
  newCard.position.copy(slot).add(V(0, 0, .02)); g.add(newCard);
  // stats screen on the left wall
  const stats = canvasTex(1400, 800, (c, w, h) => {
    c.fillStyle = '#0F172A'; c.fillRect(0, 0, w, h);
    txt(c, 'STIPENDS EARNED BY NIATIANS', 60, 90, F(800, 44), '#FFB218', 'left', 3);
    txt(c, '₹2.92 Cr', 60, 280, F(900, 210), '#FFFFFF', 'left', -4);
    txt(c, '200+ NIATians in paid internships', 60, 470, F(600, 56), '#E2E8F0');
    txt(c, 'during the 1st and 2nd year', 60, 560, F(500, 48), '#94A3B8');
  });
  screen(g, stats, 3.4, 1.95, -8.85, 1.25, -4.2, Math.PI / 2);
  // lounge furniture
  const sofa = (x, z, ry) => { const s = new T.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s); box(s, 2.2, .42, .9, 0x7F1D1D, 0, 0, 0, { r: .9 }); box(s, 2.2, .5, .22, 0x7F1D1D, 0, .42, -.34, { r: .9 }); box(s, .2, .3, .9, 0x7F1D1D, -1.1, .42, 0, { r: .9 }); box(s, .2, .3, .9, 0x7F1D1D, 1.1, .42, 0, { r: .9 }); };
  sofa(7.2, -2.2, -Math.PI / 2); cyl(g, .5, .5, .4, 0xE7DCCB, 5.7, 0, -2.2, 28, { r: .5 });
  plant(g, 8.2, -8.2, 1.2); plant(g, -8.2, 2.4, 1.1);
  const L = ch.people;
  const hero = stand(g, L, 'Female_Adult_12', 2.3, -3.3, -.5, 'phone');
  const f1 = stand(g, L, 'Male_Adult_10', 3.4, -2.6, -2.1, 'talk');
  const f2 = stand(g, L, 'Female_Adult_08', 3.2, -4.2, -2.4, 'nod');
  stand(g, L, 'Female_Adult_17', -3.2, -7.6, Math.PI, 'look');
  stand(g, L, 'Male_Adult_04', -5.2, -5.6, -1.9, 'phone');
  const sit = P('Male_Adult_12', { clip: 'sitThink', pos: [7.05, 0, -1.6], ry: -Math.PI / 2 }); g.add(sit.root); L.push(sit);
  const guide = stand(g, L, GUIDE, -6, 3.2, Math.PI, 'idle');
  const gPath = makePath([{ p: 0, x: -6, z: 3.2 }, { p: .2, x: -1.4, z: -6.4, clip: 'look', ry: Math.PI }, { p: .32, x: -1.4, z: -6.4, clip: 'clap', ry: 2.1 }, { p: .62, x: -1.4, z: -6.4, clip: 'clap', ry: 2.4 }, { p: .7, x: -.2, z: -6.8, clip: 'idle', ry: 2.8 }]);
  const hPath = makePath([{ p: 0, x: 2.3, z: -3.3 }, { p: .5, x: 2.3, z: -3.3 }, { p: .6, x: slot.x + .35, z: -8.3, clip: 'present', ry: Math.PI - .3 }]);
  ch.cam = camRig([
    [0, [-4.6, 2.2, 6.4], [-1, 1.6, -7]],
    [.2, [-2.8, 1.65, -2.8], [-.8, 2.0, -9]],
    [.31, [-.6, 1.7, .7], [2.6, 1.4, -3.4]],
    [.46, [0, 1.7, .2], [2.6, 1.5, -3.4]],
    [.6, [-.5, 1.72, -3.7], [1.5, 1.75, -8.8]],
    [.74, [-.3, 1.68, -4.2], [1.4, 1.8, -8.8]],
    [1, [-1.0, 2.3, 3.6], [.4, 1.9, -8.5]]
  ]);
  bubble(ch, guide, 'You', 0, .99, 'you', .32);
  bubble(ch, hero, 'Wait… WAIT.', .27, .33, 'q');
  bubble(ch, hero, 'I GOT THE INTERNSHIP OFFER!', .33, .47, 'win');
  bubble(ch, f1, 'Pin it! Pin it!', .47, .56);
  bubble(ch, guide, 'In 2nd year? That’s wild.', .62, .72, 'youtalk');
  ch.update = (p, dt) => {
    drive(guide, gPath, p, dt);
    if (p < .5) { hero.root.position.set(2.3, 0, -3.3); hero.root.rotation.y = -.5; hero.lastDist = null; hero.play(p < .33 ? 'phone' : 'cheer'); }
    else drive(hero, hPath, p, dt);
    hero.raiseSide = 'R'; hero.waving = true; hero.raiseTarget = inR(p, .35, .5) ? 1 : 0;
    f1.play(p > .34 ? (p > .48 ? 'clap' : 'cheer2') : 'talk');
    f2.play(p > .35 ? 'clap' : 'nod');
    f1.lookAt(p > .3 ? hero.headPos(V()) : null); f2.lookAt(p > .3 ? hero.headPos(V()) : null);
    guide.lookAt(p < .3 ? V(-1, 1.8, -8.9) : hero.headPos(V()));
    const k = easeOut(lin(p, .6, .66));
    newCard.visible = k > .01; newCard.scale.setScalar(.3 + .7 * k);
    newCard.position.z = slot.z + .02 + (1 - k) * .4;
  };
  return ch;
}

/* ===== 04 HACKATHON ===== */
function buildHack() {
  const ch = chapter({ id: 'ch-hack', light: { bg: 0x070B18, fog: [18, 50], fogC: 0x070B18, sun: [4, 12, 6], sunI: .55, sunC: 0x93C5FD, hemiI: .35, hemiC: [0x6B7FBF, 0x0B1020], env: .25, exp: 1.15 } });
  const g = ch.group;
  room(g, { x0: -11, x1: 11, z0: -14, z1: 5, h: 6, floor: 0x1E2433, wall: 0x111827, ceiling: false });
  // LED strips
  for (const s of [-1, 1]) for (let y = 1; y < 6; y += 1.6) box(g, .04, .06, 18, glow(y > 3 ? 0x3B82F6 : 0x991B1B, 2), s * 10.95, y, -4.5).castShadow = false;
  // stage + countdown screen
  box(g, 9, .6, 3, 0x0F172A, 0, 0, -12.4, { r: .5 }); box(g, 9, .04, .05, glow(0xFFB218, 2.2), 0, .6, -10.9);
  const clock = canvasTex(1800, 900, drawClock('59:59', 0));
  screen(g, clock, 8.4, 4.2, 0, 3.6, -13.85, 0, 0x020617, 1.1);
  box(g, .7, 1.05, .5, 0x1E293B, 2.8, .6, -12.2, { r: .5 }); // podium
  const trophy = new T.Group(); trophy.position.set(2.8, 1.65, -12.2); g.add(trophy);
  cyl(trophy, .14, .1, .05, 0xD4A017, 0, 0, 0, 16, { m: .9, r: .25 }); cyl(trophy, .04, .04, .18, 0xD4A017, 0, .05, 0, 12, { m: .9, r: .25 }); cyl(trophy, .16, .06, .2, 0xD4A017, 0, .23, 0, 20, { m: .9, r: .25 });
  // tables
  const L = ch.people, seats = [];
  const tbl = (x, z) => { box(g, 2.0, .05, .9, 0x334155, x, .72, z, { r: .4, m: .2 }); for (const sx of [-1, 1]) box(g, .05, .72, .8, 0x111827, x + sx * .92, 0, z); };
  const layout = [[-6, -2.6], [0, -2.6], [6, -2.6], [-6, -6.8], [0, -6.8], [6, -6.8]];
  const names = ['Male_Adult_04', 'Female_Adult_03', 'Male_Adult_09', 'Female_Adult_07', 'Male_Adult_06', 'Female_Adult_17', 'Male_Adult_12', 'Female_Adult_08', 'Male_Adult_10', 'Female_Adult_12', 'Male_Adult_08', 'Female_Adult_03'];
  layout.forEach(([x, z], i) => {
    tbl(x, z);
    for (const sx of [-.45, .45]) {
      const nm = names[seats.length % names.length];
      seats.push(seatAtTable(g, L, x + sx, z + .78, Math.PI, nm, seats.length % 3 ? 'sitIdle' : 'sitThink', [0x93C5FD, 0xFCA5A5, 0x86EFAC][seats.length % 3]));
    }
  });
  const win = [seats[8], seats[9]];          // the team at table (0,-6.8)
  const winSeats = win.map(s => s.root.position.clone());
  const wPaths = win.map((s, i) => makePath([{ p: 0, x: winSeats[i].x, z: winSeats[i].z + .4 }, { p: .62, x: winSeats[i].x, z: winSeats[i].z + .4 }, { p: .64, x: winSeats[i].x + (i ? 1.2 : -1.2), z: winSeats[i].z + .4 }, { p: .74, x: (i ? 1.3 : -.1), z: -10.3, clip: 'cheer', ry: 0 }]));
  // stage lights
  const amber = new T.PointLight(0xFFB218, 30, 14, 2); amber.position.set(0, 4, -10); g.add(amber);
  const blue = new T.PointLight(0x60A5FA, 20, 16, 2); blue.position.set(0, 3.5, -2); g.add(blue);
  // confetti
  const N = 380, conf = new T.InstancedMesh(new T.PlaneGeometry(.06, .1), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), N);
  const cdat = [], cols = [0xFFB218, 0x991B1B, 0xFFFFFF, 0x16A34A, 0x3B82F6].map(c => new T.Color(c));
  for (let i = 0; i < N; i++) { cdat.push({ x: (Math.random() - .5) * 10, z: -11 + (Math.random() - .5) * 6, y0: 6 + Math.random() * 5, s: .6 + Math.random() * .8, r: Math.random() * 6 }); conf.setColorAt(i, cols[i % cols.length]); }
  conf.visible = false; g.add(conf);
  const dm = new T.Object3D();
  const guide = stand(g, L, GUIDE, 8.5, 2.6, Math.PI, 'idle');
  const gPath = makePath([{ p: 0, x: 8.6, z: 2.8 }, { p: .26, x: 3.4, z: -4.6, clip: 'look', ry: -2.4 }, { p: .5, x: 3.4, z: -4.6 }, { p: .56, x: 3.0, z: -5.0, clip: 'idle', ry: Math.PI - .4 }, { p: .64, x: 3.0, z: -5.0, clip: 'clap' }]);
  ch.cam = camRig([
    [0, [9.5, 3.2, 8.5], [0, 1.4, -6]],
    [.26, [5.6, 1.75, -1.6], [2.2, .9, -5.8]],
    [.44, [2.4, 2.0, 3.6], [0, 3.0, -13]],
    [.6, [.6, 1.8, .6], [0, 2.4, -12]],
    [.8, [1.6, 1.7, -6.0], [.6, 1.7, -12.2]],
    [1, [1.4, 1.65, -6.6], [.6, 1.7, -12.4]]
  ]);
  bubble(ch, guide, 'You', 0, .99, 'you', .32);
  bubble(ch, seats[4], 'Push it, push it, we’re live!', .22, .34, 'q');
  bubble(ch, guide, 'They haven’t slept?', .34, .44, 'youtalk');
  bubble(ch, win[0], 'WE WON!!!', .72, .9, 'win');
  let lastLabel = '';
  ch.update = (p, dt, t) => {
    drive(guide, gPath, p, dt);
    guide.lookAt(p < .5 ? seats[4].headPos(V()) : V(0, 2, -12));
    // scroll-driven countdown
    const left = Math.round((1 - lin(p, .1, .52)) * 3599);
    const lbl = p < .52 ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` : p < .6 ? 'TIME' : 'WIN';
    if (lbl !== lastLabel) { lastLabel = lbl; clock.userData.redraw(drawClock(lbl, p)); }
    win.forEach((s, i) => { if (p < .62) { s.root.position.copy(winSeats[i]); s.root.rotation.y = Math.PI; s.lastDist = null; s.play('sitIdle'); } else drive(s, wPaths[i], p, dt); s.raiseSide = i ? 'L' : 'R'; s.waving = true; s.raiseTarget = p > .74 ? 1 : 0; });
    seats.forEach((s, i) => { if (win.includes(s)) return; s.raiseTarget = p > .66 ? 1 : 0; s.waving = true; s.raiseSide = i % 2 ? 'L' : 'R'; });
    const showC = p > .66; conf.visible = showC;
    if (showC) {
      const tt = (p - .66) * 30 + t * .6;
      cdat.forEach((c, i) => { const y = c.y0 - ((tt * c.s + c.r) % 7); dm.position.set(c.x + Math.sin(tt + c.r) * .3, y, c.z); dm.rotation.set(tt * 2 + c.r, tt + c.r, 0); dm.updateMatrix(); conf.setMatrixAt(i, dm.matrix); });
      conf.instanceMatrix.needsUpdate = true;
    }
    amber.intensity = p > .6 ? 60 + Math.sin(t * 6) * 15 : 25;
  };
  return ch;
}
function drawClock(label, p) {
  return (g, w, h) => {
    g.fillStyle = '#020617'; g.fillRect(0, 0, w, h);
    g.fillStyle = label === 'WIN' ? '#991B1B' : '#1E293B'; g.fillRect(0, 0, w, 150);
    txt(g, label === 'WIN' ? 'RESULTS' : '24-HR HACKATHON · LIVE', 60, 78, F(800, 64), '#fff', 'left', 3);
    if (label === 'WIN') {
      txt(g, 'WINNER', w / 2, 330, F(800, 90), '#FFB218', 'center', 10);
      txt(g, 'TEAM POD 5', w / 2, 540, F(900, 230), '#FFFFFF', 'center', -4);
      txt(g, 'AI triage for rural clinics', w / 2, 750, F(500, 64), '#CBD5E1', 'center');
    } else if (label === 'TIME') {
      txt(g, "TIME'S UP", w / 2, 520, F(900, 280), '#FFB218', 'center', -4);
    } else {
      txt(g, '23:' + label, w / 2, 520, F(800, 330), '#FFB218', 'center', 4);
      txt(g, 'LEFT TO SHIP  ·  42 TEAMS  ·  1 STAGE', w / 2, 790, F(600, 58), '#94A3B8', 'center', 6);
    }
  };
}

/* ===== 05 FEST ===== */
function buildFest() {
  const ch = chapter({ id: 'ch-fest', light: { bg: 0x120E2A, fog: [16, 55], fogC: 0x120E2A, sun: [-6, 14, 8], sunI: .45, sunC: 0x9FB2FF, hemiI: .4, hemiC: [0x7F6FD0, 0x1A1424], env: .3, exp: 1.1 } });
  const g = ch.group;
  const ground = box(g, 80, .04, 80, 0x3B3430, 0, -.04, -6, { r: .95 }); ground.castShadow = false;
  box(g, 14, .02, 12, 0x5A4A3F, 0, 0, -5, { r: .9 }).castShadow = false;
  // stage
  box(g, 10, .8, 4, 0x4A2C1F, 0, 0, -13, { r: .7 });
  for (const s of [-1, 1]) box(g, .3, 5, .3, 0x111827, s * 4.8, .8, -14.6);
  box(g, 10, .35, .35, 0x111827, 0, 5.6, -14.6);
  const banner = canvasTex(1600, 400, (c, w, h) => { c.fillStyle = '#991B1B'; c.fillRect(0, 0, w, h); txt(c, 'DANDIYA NIGHT', w / 2, h * .45, F(900, 170), '#FFB218', 'center', 4); txt(c, 'LIVE STAGE · FOOD · MUSIC', w / 2, h * .83, F(700, 50), '#fff', 'center', 10); });
  screen(g, banner, 8.4, 2.1, 0, 3.9, -14.5, 0, 0x111827, .9);
  const lamps = []; for (let i = 0; i < 7; i++) { const l = box(g, .3, .3, .3, new T.MeshBasicMaterial({ color: 0xFFB218, toneMapped: false }), -4.2 + i * 1.4, 5.2, -14.4); l.castShadow = false; lamps.push(l); }
  ch.fx.push(t => lamps.forEach((l, i) => l.material.color.setHSL((t * .12 + i * .14) % 1, .9, .6)));
  // string lights
  const bulbM = new T.MeshBasicMaterial({ color: 0xFFE3A3, toneMapped: false });
  for (const z of [-2, -5, -8]) { for (let i = 0; i <= 28; i++) { const x = -7 + i * .5; const y = 4.2 - Math.sin(i / 28 * Math.PI) * .8; mesh(g, new T.SphereGeometry(.06, 8, 6), bulbM, x, y, z, false); } for (const s of [-1, 1]) cyl(g, .06, .06, 4.3, 0x111827, s * 7.1, 0, z, 8); }
  // food stall
  box(g, 3, 1.1, 1.2, 0x7F1D1D, 8.6, 0, -6, { r: .8 }); box(g, 3.2, .12, 1.6, 0xFFB218, 8.6, 2.5, -6); for (const s of [-1, 1]) box(g, .08, 1.4, .08, 0x111827, 8.6 + s * 1.5, 1.1, -5.4);
  label(g, ['CHAI · MAGGI · MOMOS'], 2.8, .3, 7.2, 1.55, -5.38, 0, '#FFFFFF', 800);
  [[-10, -10], [-11, -3], [10.5, -11], [11.5, 1], [-9, 4], [9.5, 5]].forEach(([x, z], i) => tree(g, x, z, 1 + (i % 2) * .2, true));
  const warm1 = new T.PointLight(0xFFB86B, 40, 16, 2); warm1.position.set(0, 4, -5); g.add(warm1);
  const warm2 = new T.PointLight(0xFF6B8B, 30, 12, 2); warm2.position.set(0, 3.5, -12); g.add(warm2);
  const warm3 = new T.PointLight(0xFFD27D, 18, 10, 2); warm3.position.set(8.6, 2.6, -5); g.add(warm3);
  // dancers in a ring
  const L = ch.people, ring = [];
  const dn = ['Female_Adult_03', 'Male_Adult_10', 'Female_Adult_17', 'Male_Adult_04', 'Female_Adult_07', 'Male_Adult_09', 'Female_Adult_08', 'Male_Adult_06'];
  dn.forEach((nm, i) => { const per = stand(g, L, nm, 0, -6, 0, i % 2 ? 'dance' : 'dance2', { offset: i * 2.3 }); ring.push({ per, a: i / dn.length * Math.PI * 2 }); });
  stand(g, L, 'Male_Adult_12', 4.6, -9.6, -.6, 'clap');
  stand(g, L, 'Male_Adult_08', -4.4, -2.2, 2.2, 'photo');
  stand(g, L, 'Female_Adult_03', 7.4, -4.6, -1.9, 'talk');
  const friend = stand(g, L, 'Female_Adult_12', 2.2, -4.6, .6, 'dance');
  const guide = stand(g, L, GUIDE, 6.5, 4.4, Math.PI, 'idle');
  const gPath = makePath([{ p: 0, x: 6.4, z: 4.6 }, { p: .26, x: 3.6, z: -1.2, clip: 'clap', ry: -2.5 }, { p: .62, x: 3.6, z: -1.2 }, { p: .7, x: 2.4, z: -3.2, clip: 'dance', ry: -2.6 }]);
  const fPath = makePath([{ p: 0, x: 1.2, z: -5.2, clip: 'dance' }, { p: .46, x: 1.2, z: -5.2 }, { p: .54, x: 3.0, z: -2.2, clip: 'wave', ry: .8 }, { p: .64, x: 3.0, z: -2.2 }, { p: .72, x: 1.6, z: -3.8, clip: 'dance', ry: 2.6 }]);
  ch.cam = camRig([
    [0, [8.5, 3.6, 9.5], [0, 1.4, -5]],
    [.26, [6.6, 1.8, 2.2], [2.6, 1.4, -3.4]],
    [.5, [5.4, 1.7, .9], [2.6, 1.55, -2.0]],
    [.72, [3.0, 2.4, 3.8], [.8, 1.3, -4.4]],
    [1, [-3.4, 3.1, 4.6], [.4, 1.3, -5.2]]
  ]);
  bubble(ch, guide, 'You', 0, .99, 'you', .32);
  bubble(ch, friend, 'Come on, join us!', .52, .62, 'q');
  bubble(ch, guide, 'Okay, okay. One song!', .64, .74, 'youtalk');
  bubble(ch, guide, 'Best. Day. Ever.', .86, .98, 'youtalk');
  ch.update = (p, dt, t) => {
    drive(guide, gPath, p, dt); drive(friend, fPath, p, dt);
    guide.lookAt(p < .62 ? V(0, 1.5, -6) : null);
    ring.forEach((r, i) => { const a = r.a + t * .18; r.per.root.position.set(Math.cos(a) * 2.6, 0, -6.4 + Math.sin(a) * 2.6); r.per.root.rotation.y = -a + Math.PI; });
    warm1.intensity = 36 + Math.sin(t * 3) * 6;
  };
  return ch;
}

/* ------------------------------------------------------------ scroll + DOM */
const chapterEls = $$('.chapter');
const railEl = $('#rail');
chapterEls.forEach((el, i) => {
  const b = document.createElement('button');
  b.innerHTML = `<span>${el.dataset.name}</span><i></i>`;
  b.onclick = () => scrollTo({ top: el.offsetTop + (i ? 2 : 0), behavior: 'smooth' });
  railEl.appendChild(b);
});
const railBtns = [...railEl.children];
const navLinks = $$('.links a');
const beats = chapterEls.map(el => [...el.querySelectorAll('.beat')].map(b => ({ el: b, a: +b.dataset.a, b: +b.dataset.b })));
let geo = [];
function measure() { geo = chapterEls.map(el => ({ top: el.offsetTop, h: el.offsetHeight })); }

const bubbleLayer = $('#bubbles');
function makeBubbleEls(ch) { ch.bubbles.forEach(b => { b.el = document.createElement('div'); b.el.className = 'bub ' + b.cls; b.el.textContent = b.text; bubbleLayer.appendChild(b.el); }); }
const _v = V();
function updateBubbles(ch, p, show) {
  const W = innerWidth, H = innerHeight;
  CH.forEach(c => { if (c !== ch) c.bubbles.forEach(b => { if (b.el.style.opacity !== '0') b.el.style.opacity = 0; }); });
  if (!ch) return;
  for (const b of ch.bubbles) {
    const op = show ? (b.a <= 0 ? 1 : lin(p, b.a, b.a + .015)) * (1 - lin(p, b.b - .015, b.b)) : 0;
    if (op < .01) { b.el.style.opacity = 0; continue; }
    b.person.headPos(_v); _v.y += b.dy; _v.project(camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) { b.el.style.opacity = 0; continue; }
    const bw = b.el.offsetWidth / 2 + 12;
    const x = clamp((_v.x * .5 + .5) * W, bw, W - bw - (W > 820 ? 60 : 0)), y = Math.max(110 + b.el.offsetHeight, (-_v.y * .5 + .5) * H);
    let bx = x;
    for (const r of sideRects) if (y > r.top && y - b.el.offsetHeight < r.bottom && bx + bw > r.left && bx - bw < r.right)
      bx = (r.left + r.right) / 2 < W / 2 ? r.right + bw : r.left - bw;
    b.el.style.opacity = op;
    b.el.style.transform = `translate(${bx.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%) scale(${(.85 + .15 * op).toFixed(3)})`;
  }
}
const sideRects = [];
function updateBeats(i, p) {
  sideRects.length = 0;
  beats.forEach((list, ci) => list.forEach(bt => {
    const op = ci === i ? (bt.a <= 0 ? 1 : lin(p, bt.a, bt.a + .04)) * (bt.b >= 1 ? 1 : 1 - lin(p, bt.b - .04, bt.b)) : 0;
    bt.el.style.opacity = op;
    bt.el.style.visibility = op < .01 ? 'hidden' : 'visible';
    const extra = bt.el.classList.contains('proof') ? 'translateX(-50%) ' : '';
    bt.el.style.transform = extra + `translateY(${((1 - op) * 24).toFixed(1)}px)`;
    if (op > .3 && bt.el.classList.contains('side')) sideRects.push(bt.el.getBoundingClientRect());
  }));
}

/* ------------------------------------------------------------ lighting per chapter */
let litFor = null;
function applyLight(ch) {
  if (litFor === ch) return; litFor = ch;
  const L = ch.light;
  scene.background = new T.Color(L.bg);
  scene.fog = new T.Fog(L.fogC ?? L.bg, L.fog[0], L.fog[1]);
  sun.position.set(...L.sun); sun.target.position.set(0, 0, -4); sun.intensity = L.sunI; sun.color.set(L.sunC);
  hemi.intensity = L.hemiI;
  if (L.hemiC) { hemi.color.set(L.hemiC[0]); hemi.groundColor.set(L.hemiC[1]); } else { hemi.color.set(0xffffff); hemi.groundColor.set(0xcbb9a6); }
  scene.environmentIntensity = L.env;
  renderer.toneMappingExposure = L.exp;
  document.body.classList.toggle('night', !!L.fogC);
}

/* ------------------------------------------------------------ loop */
let sy = scrollY, last = performance.now(), active = -1;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < .8 ? 58 : camera.aspect < 1.2 ? 50 : 42;
  camera.updateProjectionMatrix();
  measure();
}
const _cp = V();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  sy = RM ? scrollY : sy + (scrollY - sy) * (1 - Math.exp(-dt * 9));
  if (Math.abs(scrollY - sy) < .5) sy = scrollY;
  const vh = innerHeight;
  // which chapter's set is on screen: switch while the opaque card covers the screen
  let ai = 0;
  geo.forEach((gm, i) => { if (scrollY + vh * 1.15 >= gm.top) ai = i; });
  const finTop = $('#apply').offsetTop;
  const covered = scrollY >= finTop;
  if (ai !== active) {
    if (active >= 0) CH[active].group.visible = false;
    active = ai; CH[ai].group.visible = true; applyLight(CH[ai]);
    railBtns.forEach((b, i) => b.classList.toggle('on', i === ai));
    navLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + CH[ai].id));
  }
  const ch = CH[active], gm = geo[active];
  const p = clamp((sy - gm.top) / Math.max(1, gm.h - vh));
  const inside = scrollY + vh > gm.top && scrollY < gm.top + gm.h;
  // world
  ch.update(p, dt, t);
  ch.fx.forEach(f => f(t));
  ch.people.forEach(per => per.update(dt));
  if (ch.late) ch.late();
  // camera, with a small handheld drift; pull back on tall screens
  const c = ch.cam(p);
  _cp.copy(c.pos);
  if (camera.aspect < 1) _cp.sub(c.tgt).multiplyScalar(1 + (1 / camera.aspect - 1) * .45).add(c.tgt);
  if (!RM) { _cp.x += Math.sin(t * .5) * .025; _cp.y += Math.sin(t * .7) * .018; }
  camera.position.copy(_cp); camera.lookAt(c.tgt);
  updateBeats(active, p);
  updateBubbles(ch, p, inside);
  if (!covered) renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------ boot */
async function boot() {
  const bar = $('#lgbar');
  await Promise.race([Promise.all([document.fonts.load(F(800, 40)), document.fonts.load(F(600, 40)), document.fonts.load(F(900, 40))]), new Promise(r => setTimeout(r, 1500))]);
  await People.load(f => { bar.style.width = (f * 80) + '%'; });
  [buildArrival, buildClass, buildLab, buildOffers, buildHack, buildFest].forEach(b => b());
  CH.forEach(makeBubbleEls);
  bar.style.width = '95%';
  resize();
  // pre-compile every set once so switching chapters doesn't stutter
  CH.forEach(ch => { ch.group.visible = true; ch.update(0, .016, 0); ch.people.forEach(x => x.update(.016)); applyLight(ch); const c = ch.cam(0); camera.position.copy(c.pos); camera.lookAt(c.tgt); renderer.compile(scene, camera); ch.group.visible = false; });
  litFor = null;
  addEventListener('resize', resize);
  $('#loader').classList.add('done');
  bar.style.width = '100%';
  requestAnimationFrame(frame);
}
boot().catch(e => { console.error(e); $('.lg-txt').textContent = 'Could not load the 3D scene: ' + e.message; });
})();
