/* NIAT "Walk In": a first-person, section-by-section scroll story with realistic people.
   You are the camera. Each scene is a pinned (sticky) section with its own 3D set; scroll progress p (0..1)
   inside a scene moves you through it and drives every scripted moment, so scrolling up plays it backwards.
   Two moments are hands-on: assembling a rover at the build bench, and a VR game at the fest.
   Opaque info slides between scenes carry the key facts and wipe one set into the next. */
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
  else if (s.moving) person.play('idle', { fade: .25 });       // stand while walking, so a paused scroll never leaves someone sitting in mid-air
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
function seatOnRound(group, list, cx, cz, r, ang, name, clip = 'sitIdle', laptopColor) {
  const x = cx + Math.sin(ang) * (r + .3), z = cz + Math.cos(ang) * (r + .3), ry = ang + Math.PI;
  const per = P(name, { clip, pos: [x, 0, z], ry, offset: Math.abs(ang * 3.1) });
  group.add(per.root); list.push(per);
  chair(group, x - Math.sin(ry) * -.02, z - Math.cos(ry) * -.02, ry);
  if (laptopColor !== null) laptop(group, cx + Math.sin(ang) * (r - .28), .745, cz + Math.cos(ang) * (r - .28), ang, laptopColor);
  return per;
}
function stand(group, list, name, x, z, ry, clip = 'idle', opts = {}) {
  const per = P(name, Object.assign({ clip, pos: [x, 0, z], ry, offset: (x * 7 + z * 3) % 5 }, opts));
  group.add(per.root); list.push(per); return per;
}
function roundTable(g, x, z, r = .8, top = 0xE8DCCB) {
  cyl(g, r, r, .05, top, x, .72, z, 40, { r: .5 });
  cyl(g, .07, .07, .72, 0x475569, x, 0, z, 10, { m: .6, r: .4 });
  cyl(g, .4, .4, .02, 0x475569, x, 0, z, 20, { m: .6 });
}

/* ------------------------------------------------------------ chapters */
const CH = [];
const EYE = 1.62;                      // your eye height
const ME = V();                        // where you are this frame (the camera)
function chapter(def) { def.group = new T.Group(); def.group.visible = false; def.people = []; def.bubbles = []; def.you = []; def.fx = []; scene.add(def.group); CH.push(def); return def; }
function bubble(ch, person, text, a, b, cls = '', dy = .42) { const o = { person, text, a, b, cls, dy }; ch.bubbles.push(o); return o; }
function you(ch, a, b, text) { ch.you.push({ a, b, text }); }
/* first-person keys: [p, [x,z] or [x,y,z], look-at [x,y,z]] */
function walkRig(keys) { return camRig(keys.map(([p, pos, tgt]) => [p, pos.length === 2 ? [pos[0], EYE, pos[1]] : pos, tgt])); }

/* ===== 1 · ARRIVAL ===== */
function buildArrival() {
  const ch = chapter({ id: 'ch-arrive', light: { bg: 0xF1E4D4, fog: [30, 90], sun: [10, 16, 12], sunI: 2.6, sunC: 0xFFE9CF, hemiI: .9, env: .5, exp: 1.02 } });
  const g = ch.group;
  const ground = box(g, 160, .04, 160, 0xD9D0C4, 0, -.04, -10, { r: .95 }); ground.castShadow = false;
  box(g, 5, .02, 30, 0xC9BDAE, 0, 0, 7, { r: .9 });
  for (let z = -6; z < 22; z += 1.2) box(g, 5, .022, .03, 0xBCAF9F, 0, 0, z);
  box(g, 10, 9, 22, 0xF5F0EA, -9.5, 0, -19, { r: .9 });
  box(g, 10, 9, 22, 0xF5F0EA, 9.5, 0, -19, { r: .9 });
  box(g, 9, 2.6, 22, 0xF5F0EA, 0, 6.4, -19, { r: .9 });
  box(g, 29, .5, 23, 0xE9E2DA, 0, 9, -19, { r: .9 });
  box(g, 9.2, 1.9, .3, 0x991B1B, 0, 6.5, -7.85, { r: .6 });
  label(g, ['NIAT'], 3.6, 1.3, -2.1, 7.45, -7.68, 0, '#FFFFFF');
  label(g, ['INDUSTRY-READY FROM DAY ONE'], 4.2, .3, -2.1, 6.72, -7.68, 0, '#FFB218', 700);
  const glass = new T.MeshPhysicalMaterial({ color: 0xBFD6DD, roughness: .05, metalness: 0, transparent: true, opacity: .26 });
  box(g, 9, 6.4, .06, glass, 0, 0, -8).castShadow = false;
  for (let x = -4.5; x <= 4.5; x += 2.25) box(g, .08, 6.4, .1, 0x1E293B, x, 0, -7.98, { r: .4, m: .4 });
  box(g, 9, .1, .12, 0x1E293B, 0, 3.1, -7.98, { r: .4, m: .4 });
  const doors = [];
  for (const s of [-1, 1]) {
    const d = box(g, 1.1, 2.95, .05, new T.MeshPhysicalMaterial({ color: 0xA9C4CF, roughness: .05, transparent: true, opacity: .4 }), s * .56, 0, -7.86);
    d.castShadow = false; d.userData = { x0: s * .56, s }; doors.push(d);
    box(d, .04, 2.95, .07, 0x1E293B, s * .53, -1.47, 0);
  }
  const inner = new T.Group(); g.add(inner);
  box(inner, 8.6, .02, 14, 0xD8C3A5, 0, .01, -15, { r: .7 });
  box(inner, 8.6, 6, .2, 0xF5F0EA, 0, 0, -21.9, { r: .9 });
  box(inner, 8.6, 1.1, .05, 0x991B1B, 0, 3.6, -21.78, { r: .6 });
  for (let z = -10; z > -21; z -= 3) box(inner, 6, .05, .6, glow(0xFFF3DD, 1.6), 0, 6.2, z).castShadow = false;
  label(inner, ['BUILD · SHIP · REPEAT'], 5, .46, 0, 4.15, -21.74, 0, '#FFFFFF');
  // studio doorway straight ahead: warm light spilling out
  box(inner, 2.2, 2.6, .05, glow(0xFFE7B0, 1.2), 0, 0, -21.76).castShadow = false;
  box(inner, 2.4, .1, .1, 0x1E293B, 0, 2.6, -21.72);
  label(inner, ['STUDIO 3 · ROBOTICS + AI'], 3, .22, 0, 2.95, -21.72, 0, '#1E293B', 800);
  plant(inner, -3.6, -21.2, 1.2); plant(inner, 3.6, -21.2, 1.2);
  [[-6, 6], [-9, 12], [7, 5], [10, 12], [-13, 1], [13, 0], [-7, 18], [8, 19]].forEach(([x, z], i) => tree(g, x, z, .9 + (i % 3) * .15));
  for (const s of [-1, 1]) {
    box(g, 2, .08, .5, 0x8B5A3C, s * 4.2, .45, 3, { r: .7 }); box(g, .1, .45, .5, 0x1E293B, s * 4.2 - .9, 0, 3); box(g, .1, .45, .5, 0x1E293B, s * 4.2 + .9, 0, 3);
    cyl(g, .05, .05, 3.4, 0x1E293B, s * 3, 0, 9, 8, { m: .5 }); box(g, .3, .12, .3, glow(0xFFE7B0, 1), s * 3, 3.4, 9);
  }
  // people: you walk past them; nobody walks in with you
  const L = ch.people;
  const a = stand(g, L, 'Female_Adult_07', -4.4, 4.0, .9, 'talk');
  const b = stand(g, L, 'Male_Adult_09', -3.5, 4.7, -2.3, 'nod');
  const c = stand(g, L, 'Female_Adult_03', 3.6, 1.4, -.9, 'phone');
  const d = stand(g, L, 'Male_Adult_06', 4.4, 3.0, -2.2, 'talk');
  const host = stand(g, L, 'Female_Adult_17', -1.6, -10.4, .5, 'idle');      // inside, by the door
  stand(g, L, 'Male_Adult_08', 2.6, -13.5, -.4, 'talk');
  stand(g, L, 'Male_Adult_12', 3.3, -12.8, -2.6, 'nod');
  const sign = V(-.4, 7.0, -8);
  ch.cam = walkRig([
    [0, [.9, 17.5], [0, 3.2, -8]],
    [.3, [.5, 6.5], [0, 3.0, -8]],
    [.5, [.3, -2.6], [-.2, 4.6, -8]],
    [.62, [.2, -4.6], [-.1, 2.2, -12]],
    [.82, [.1, -8.4], [-1.3, 1.55, -10.6]],
    [1, [.2, -10.4], [.4, 1.5, -21]]
  ]);
  bubble(ch, c, 'Hi! First day visiting?', .3, .44, 'q');
  bubble(ch, host, 'Welcome in! Studio 3 is just ahead.', .78, .97);
  you(ch, .5, .64, 'So this is NIAT…');
  ch.update = (p) => {
    a.lookAt(b.headPos(V())); b.lookAt(a.headPos(V()));
    c.lookAt(inR(p, .26, .5) ? ME : null); c.play(inR(p, .3, .46) ? 'wave' : 'phone');
    d.lookAt(inR(p, .3, .48) ? ME : null);
    host.lookAt(p > .7 ? ME : null); host.play(inR(p, .76, .9) ? 'wave' : 'idle');
    const open = easeIO(lin(p, .55, .68));
    doors.forEach(dd => dd.position.x = dd.userData.x0 + dd.userData.s * open * 1.15);
  };
  return ch;
}

/* ===== 2 · CLASSROOM (+ the build bench) ===== */
function buildClass() {
  const ch = chapter({ id: 'ch-class', light: { bg: 0xEFE6DB, fog: [25, 60], sun: [-14, 11, 4], sunI: 2.0, sunC: 0xFFF1DE, hemiI: .85, env: .8, exp: 1.0 } });
  const g = ch.group;
  room(g, { x0: -8, x1: 8.5, z0: -10, z1: 4.5, h: 3.5 });
  for (let z = -8; z < 4; z += 3) { const w = box(g, .05, 1.9, 2.2, glow(0xFFFBF2, 1.3), -7.92, .9, z); w.castShadow = false; box(g, .1, .08, 2.3, 0x1E293B, -7.9, .86, z); }
  g.children.filter(o => o.isMesh && Math.abs(o.position.x + 8.1) < .01).forEach(o => o.castShadow = false);
  plant(g, 7.7, -3.0, 1.2); plant(g, -7.3, -9.2, 1.0); plant(g, 7.7, 3.6, 1.1);
  box(g, 8, 3.5, .06, 0x991B1B, .8, 0, -9.88, { r: .9 });
  const scrTex = canvasTex(1600, 900, drawProblem(0));
  screen(g, scrTex, 4.6, 2.6, .8, 1.9, -9.8);
  label(g, ['STUDIO 3 · AI & DATA'], 3, .28, -3, 3.1, -9.82, 0, '#FFB218', 800);
  const wb = canvasTex(1200, 700, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    txt(c, 'WEEK 3 · SPRINT', 40, 60, F(800, 46), '#991B1B');
    ['☐ clean the dataset', '☑ baseline model', '☐ fix overfitting', '☐ demo on Friday'].forEach((s, i) => txt(c, s, 40, 160 + i * 110, F(500, 54), '#1E293B'));
  });
  screen(g, wb, 2.2, 1.3, -6.2, 1.2, -9.85, 0, 0xCBD5E1, .15);
  box(g, .22, 2.4, 1.4, 0x3F2A1E, 8.55, 0, 1.6, { r: .6 });             // the door you came in by
  const pods = [[-3.6, -4.3], [.8, -6.3], [4.0, -3.4]];
  pods.forEach(([x, z]) => roundTable(g, x, z, .85));
  const L = ch.people;
  // left side: the mentor checks a team's work
  const s1 = seatOnRound(g, L, ...pods[0], .85, Math.PI, 'Male_Adult_10');
  const checked = seatOnRound(g, L, ...pods[0], .85, 1.4, 'Female_Adult_08', 'sitThink');
  seatOnRound(g, L, ...pods[0], .85, -1.4, 'Male_Adult_04');
  const ca = 1.4 + Math.PI, cs = checked.root.position;
  const mentor = stand(g, L, 'Male_Adult_08', cs.x + Math.sin(1.4) * .5 + .28, cs.z + Math.cos(1.4) * .5 - .32, ca - .35, 'bench');
  // middle: the team that solves it in front of the room
  const solver = seatOnRound(g, L, ...pods[1], .85, Math.PI, 'Female_Adult_12');
  seatOnRound(g, L, ...pods[1], .85, -1.4, 'Male_Adult_09', 'sitThink');
  // right: a pod with a doubt, and people talking in the corner
  const s3 = seatOnRound(g, L, ...pods[2], .85, Math.PI, 'Male_Adult_06');
  seatOnRound(g, L, ...pods[2], .85, 1.5, 'Female_Adult_07', 'sitThink');
  const t1 = stand(g, L, 'Male_Adult_17', 5.9, -7.4, -2.2, 'talk');
  const t2 = stand(g, L, 'Female_Adult_17', 5.0, -8.1, .4, 'nod');
  const t3 = stand(g, L, 'Male_Adult_12', 6.4, -8.5, -.7, 'think');
  // the build bench by the windows, with the rover you will finish
  const BX = -6.6, BZ = .8, BY = .92;
  box(g, .9, .06, 2.4, 0xE5E7EB, BX, BY - .06, BZ, { r: .45, m: .1 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, .06, BY - .06, .06, 0x334155, BX + sx * .38, 0, BZ + sz * 1.12, { m: .5 });
  box(g, .8, .05, 2.2, 0x475569, BX, .28, BZ, { m: .3 });
  const crew = stand(g, L, 'Female_Adult_03', BX - .95, BZ + .55, Math.PI / 2, 'bench');
  const benchLap = canvasTex(800, 500, drawRoverScreen(0));
  const lapG = new T.Group(); lapG.position.set(BX - .22, BY, BZ + .95); lapG.rotation.y = Math.PI / 2 + .35; g.add(lapG);
  box(lapG, .34, .018, .24, 0xCBD5E1, 0, 0, 0, { m: .6, r: .3 });
  const lid = new T.Group(); lid.position.set(0, .018, -.12); lid.rotation.x = -.3; lapG.add(lid);
  box(lid, .34, .23, .012, 0x94A3B8, 0, 0, 0, { m: .6, r: .3 });
  const lapS = new T.Mesh(new T.PlaneGeometry(.31, .2), new T.MeshBasicMaterial({ map: benchLap, toneMapped: false })); lapS.position.set(0, .13, .008); lid.add(lapS);
  const bench = buildRover(g, BX, BY, BZ);
  ch.task = bench;
  // camera: through the door, past the mentor, the hands, the solver, then to the bench
  ch.cam = walkRig([
    [0, [7.4, 1.6], [0, 1.4, -5]],
    [.1, [5.6, .6], [4.8, 1.5, -7.8]],
    [.2, [.2, -1.2], [-3.0, 1.05, -4.4]],
    [.3, [-.6, -1.6], [-3.4, 1.1, -4.2]],
    [.38, [.4, -2.4], [.6, 1.3, -6.4]],
    [.47, [1.3, -3.2], [.8, 1.75, -9.6]],
    [.58, [1.3, -3.3], [.9, 1.8, -9.6]],
    [.64, [-2.4, .2], [-6.6, 1.3, 1.2]],
    [.7, [-5.55, 1.98, .45], [-6.62, .82, .45]],
    [.93, [-5.55, 1.98, .45], [-6.62, .82, .45]],
    [1, [-4.3, 1.1], [-6.6, 1.0, .7]]
  ]);
  // on a tall phone screen, look along the bench instead of across it so the rover and the tray both fit
  const deskCam = ch.cam, PP = V(-6.1, 2.3, 1.9), PT = V(-6.78, .86, .2);
  ch.cam = p => {
    const c = deskCam(p);
    if (camera.aspect < .8) { const k = easeIO(lin(p, .64, .7) * (1 - lin(p, .94, 1))); if (k > 0) { c.pos.lerp(PP, k); c.tgt.lerp(PT, k); c.portrait = true; } }
    return c;
  };
  bubble(ch, t1, 'Demo day is Friday. Who’s presenting?', .05, .14);
  bubble(ch, t2, 'Not it!', .1, .16, 'q');
  bubble(ch, mentor, 'Good. Now plot the test loss too.', .17, .26);
  bubble(ch, checked, 'On it.', .22, .28, 'q');
  bubble(ch, s1, 'Why is my model overfitting?', .25, .34, 'q', .55);
  bubble(ch, s3, 'Can we test it on real data?', .29, .37, 'q', .55);
  bubble(ch, solver, 'I think I’ve got it. Can I show?', .33, .42, 'q', .55);
  bubble(ch, mentor, 'Go for it. Walk us through it.', .38, .45);
  bubble(ch, solver, 'Dropout + more data → loss 0.08', .5, .57);
  bubble(ch, mentor, 'That’s the build. Ship it Friday.', .55, .61);
  bubble(ch, crew, 'Hey, you! Help us finish the rover?', .6, .7, 'q');
  const doneB = bubble(ch, crew, 'It’s alive! Nice hands.', 2, 2, 'win');
  you(ch, .44, .5, 'Wait, first-years are doing this?');
  you(ch, .66, .7, 'Sure, show me.');
  let stage = -1;
  ch.update = (p, dt, t) => {
    // left: the mentor checks work, then turns to the solver
    mentor.play(p < .34 ? 'bench' : inR(p, .58, .64) ? 'clap' : 'nod');
    mentor.lookAt(p < .3 ? checked.headPos(V()).add(V(0, -.25, 0)) : p < .44 ? solver.headPos(V()) : V(1.9, 1.6, -8.7));
    checked.lookAt(inR(p, .22, .3) ? mentor.headPos(V()) : null);
    s1.raiseTarget = inR(p, .25, .36) ? 1 : 0; s1.waving = false;
    s3.raiseTarget = inR(p, .29, .38) ? 1 : 0; s3.waving = true; s3.raiseSide = 'R';
    solver.raiseTarget = inR(p, .33, .44) ? 1 : 0; solver.waving = true;
    if (p < .45) { solver.play('sitIdle'); solver.root.position.copy(solverSeat); solver.root.rotation.y = 0; solver.lastDist = null; }
    else drive(solver, sPath, p, dt);
    // right: the corner chat
    t1.lookAt(t2.headPos(V())); t2.lookAt(p < .1 ? t1.headPos(V()) : t3.headPos(V())); t3.lookAt(t1.headPos(V()));
    s1.lookAt(inR(p, .18, .3) ? ME : null);
    // the bench crew
    crew.lookAt(p > .58 ? (bench.done ? bench.rover.position : ME) : null);
    crew.play(inR(p, .6, .69) ? 'wave' : bench.done ? 'clap' : 'bench');
    doneB.a = bench.done ? bench.doneAt : 2; doneB.b = bench.done ? 1.01 : 2;
    bench.update(p, dt, t);
    benchLap.userData.redraw(drawRoverScreen(bench.count, bench.done));
    const st = p < .51 ? 0 : p < .55 ? 1 : p < .58 ? 2 : 3;
    if (st !== stage) { stage = st; scrTex.userData.redraw(drawProblem(st)); }
  };
  const solverSeat = solver.root.position.clone();
  const sPath = makePath([{ p: 0, x: solverSeat.x, z: solverSeat.z - .45, clip: 'idle' }, { p: .45, x: solverSeat.x, z: solverSeat.z - .45, clip: 'idle' }, { p: .52, x: 1.9, z: -8.7, clip: 'present', ry: .15 }]);
  return ch;
}
function drawRoverScreen(n, done) {
  return (g, w, h) => {
    g.fillStyle = '#0F172A'; g.fillRect(0, 0, w, h);
    txt(g, 'rover.py', 30, 40, F(700, 30), '#94A3B8');
    txt(g, done ? 'ROVER ONLINE ✓' : `parts ${n}/3`, 30, 140, F(800, 70), done ? '#4ADE80' : '#FFB218');
    ['sensor', 'brain', 'power'].forEach((s, i) => txt(g, (i < n || done ? '● ' : '○ ') + s, 30, 250 + i * 70, F(500, 44), i < n || done ? '#E2E8F0' : '#64748B'));
  };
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
    const x0 = 60, y0 = 820, cw = w - 120, chh = 340;
    g.strokeStyle = '#334155'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0 - chh); g.lineTo(x0, y0); g.lineTo(x0 + cw, y0); g.stroke();
    txt(g, 'validation loss', x0 + 10, y0 - chh - 26, F(600, 30), '#94A3B8');
    const curve = (k, col) => { g.strokeStyle = col; g.lineWidth = 7; g.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60, y = k(u); i ? g.lineTo(x0 + u * cw, y0 - y * chh) : g.moveTo(x0 + u * cw, y0 - y * chh); } g.stroke(); };
    curve(u => .9 - .55 * u + (u > .45 ? (u - .45) * 1.2 : 0), '#FCA5A5');
    if (stage >= 2) curve(u => .9 * Math.exp(-u * 3.5) + .05, '#4ADE80');
    if (stage >= 2) txt(g, 'loss 0.42 → 0.08', x0 + cw - 20, y0 - 60, F(800, 44), '#4ADE80', 'right');
  };
}

/* ------------------------------------------------------------ hands-on: assemble the rover
   Pick a part (click/tap or drag), drop it in its bay on the chassis, or put it down anywhere on the bench.
   Scroll on without finishing and the parts slide in by themselves; scroll back up and they go back. */
function buildRover(g, BX, BY, BZ) {
  const T0 = BY;
  const rover = new T.Group(); rover.position.set(BX - .02, T0, BZ + .1); g.add(rover);
  box(rover, .36, .05, .62, 0x991B1B, 0, .04, 0, { r: .45 });
  box(rover, .33, .012, .58, 0x7F1D1D, 0, .09, 0, { r: .6 });
  const wheels = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = cyl(rover, .06, .06, .045, 0x111827, sx * .205, .0, sz * .2, 18, { r: .8 }); w.rotation.z = Math.PI / 2; w.position.y = .06; wheels.push(w); }
  const led = box(rover, .06, .02, .02, glow(0x334155, 1), 0, .08, -.32); led.castShadow = false;
  // bays (slots): sensor at the front, brain in the middle, power at the back
  const bayDefs = [
    { key: 'sensor', name: 'Sensor', z: -.2, w: .15, d: .08 },
    { key: 'brain', name: 'Brain (MCU)', z: 0, w: .16, d: .12 },
    { key: 'power', name: 'Battery', z: .19, w: .18, d: .1 }
  ];
  const bays = bayDefs.map(bd => {
    const bg = new T.Group(); bg.position.set(0, .104, bd.z); rover.add(bg);
    const m = new T.MeshBasicMaterial({ color: 0xFFB218, transparent: true, opacity: .9, toneMapped: false });
    const t = .014;
    [[bd.w, t, 0, -bd.d / 2], [bd.w, t, 0, bd.d / 2], [t, bd.d, -bd.w / 2, 0], [t, bd.d, bd.w / 2, 0]].forEach(([w, d, x, z]) => { const e = new T.Mesh(new T.BoxGeometry(w, .006, d), m); e.position.set(x, 0, z); bg.add(e); });
    const lt = canvasTex(256, 64, (c, w, h) => txt(c, bd.name.toUpperCase(), w / 2, h / 2, F(800, 30), '#FFB218', 'center', 3));
    const lab = new T.Mesh(new T.PlaneGeometry(.2, .05), new T.MeshBasicMaterial({ map: lt, transparent: true, toneMapped: false })); lab.position.y = -.1;
    lab.rotation.x = -Math.PI / 2; lab.rotation.z = Math.PI / 2; lab.position.set(.3, -.1, 0); bg.add(lab);
    return Object.assign(bd, { g: bg, m });
  });
  // parts on a tray to the right
  box(g, .5, .02, .62, 0x1E293B, BX + .02, T0, BZ - .85, { r: .5 });
  const partDefs = {
    sensor: (p) => { box(p, .14, .012, .05, 0x1D4ED8, 0, 0, 0, { r: .5 }); for (const s of [-1, 1]) { const c = cyl(p, .02, .02, .03, 0xCBD5E1, s * .035, .0, -.02, 16, { m: .8, r: .25 }); c.rotation.x = Math.PI / 2; c.position.y = .025; } },
    brain: (p) => { box(p, .15, .012, .11, 0x15803D, 0, 0, 0, { r: .5 }); box(p, .05, .012, .05, 0x111827, 0, .012, 0, { r: .4 }); for (let i = 0; i < 6; i++) box(p, .008, .01, .02, 0xD4D4D8, -.06 + i * .024, .012, .045, { m: .9 }); },
    power: (p) => { box(p, .17, .05, .09, 0x111827, 0, 0, 0, { r: .5 }); box(p, .17, .012, .09, 0xFFB218, 0, .05, 0, { r: .5 }); box(p, .02, .02, .03, 0x991B1B, .09, .015, 0); }
  };
  const homes = { sensor: V(BX + .08, T0 + .02, BZ - 1.07), brain: V(BX - .06, T0 + .02, BZ - .85), power: V(BX + .08, T0 + .02, BZ - .63) };
  const parts = bayDefs.map(bd => {
    const p = new T.Group(); partDefs[bd.key](p); p.rotation.y = Math.PI / 2; g.add(p);
    p.traverse(o => { if (o.isMesh) o.userData.part = bd.key; });
    // a slightly larger invisible box makes small parts easy to grab on a phone
    const hit = new T.Mesh(new T.BoxGeometry(.24, .1, .2), new T.MeshBasicMaterial({ visible: false })); hit.userData.part = bd.key; p.add(hit);
    return { key: bd.key, name: bd.name, g: p, home: homes[bd.key].clone(), at: homes[bd.key].clone(), placed: false, bay: bd };
  });
  const byKey = Object.fromEntries(parts.map(x => [x.key, x]));
  const S = {
    rover, parts, bays, count: 0, done: false, doneAt: 2, held: null, lastP: 0, auto: 0, hint: '',
    reset() { parts.forEach(x => { x.placed = false; x.at.copy(x.home); }); S.done = false; S.count = 0; S.held = null; S.hint = ''; },
    bayWorld(bd, out = V()) { return bd.g.getWorldPosition(out); },
    tryDrop(x) {
      const pos = x.g.position;
      let best = null, bd = Infinity;
      for (const b of bays) { const w = S.bayWorld(b); const d = Math.hypot(w.x - pos.x, w.z - pos.z); if (d < bd) { bd = d; best = b; } }
      if (best && bd < .13) {
        if (best.key === x.key) { x.placed = true; S.hint = ''; }
        else { S.hint = `That’s the ${best.name.toLowerCase()} bay. Try another spot.`; x.at.copy(x.home); }
      } else {
        // put it down wherever you dropped it on the bench
        x.at.set(clamp(pos.x, BX - .4, BX + .4), T0 + .02, clamp(pos.z, BZ - 1.15, BZ + 1.15));
      }
      S.count = parts.filter(q => q.placed).length;
    },
    update(p, dt, t) {
      if (p < .64 && (S.count || S.done)) S.reset();
      S.lastP = p;
      // auto-finish if you scroll on
      const auto = lin(p, .93, .975);
      parts.forEach(x => {
        let target;
        if (x.placed || auto > 0) target = S.bayWorld(x.bay, V()).add(V(0, x.key === 'power' ? .005 : -.004, 0));
        else target = x.at;
        if (S.held === x) return;
        if (auto > 0 && !x.placed) { x.g.position.lerpVectors(x.at, target, easeIO(auto)); if (auto >= 1) { x.placed = true; } }
        else x.g.position.lerp(target, Math.min(1, dt * 14));
        x.g.rotation.y = angLerp(x.g.rotation.y, x.placed || auto > 0 ? 0 : Math.PI / 2, Math.min(1, dt * 10));
      });
      S.count = parts.filter(q => q.placed).length;
      if (S.count === 3 && !S.done) { S.done = true; S.doneAt = Math.min(p, .975); }
      // bays pulse while waiting; the matching one glows when you hold a part
      bays.forEach(b => { const filled = byKey[b.key].placed; b.g.visible = !filled; b.m.opacity = .45 + .45 * (0.5 + .5 * Math.sin(t * 5)) * (S.held && S.held.key === b.key ? 1.6 : 1); });
      // rover comes alive
      const on = S.done ? 1 : 0;
      led.material = on ? glow(0x4ADE80, 3) : glow(0x334155, 1);
      wheels.forEach(w => w.rotation.x += dt * 8 * on);
      rover.position.z = BZ + .1 + (on ? Math.sin(t * 1.4) * .08 : 0);
    }
  };
  // interaction: works with mouse, pen and touch (tap a part, then tap where it goes)
  const plane = new T.Plane(V(0, 1, 0), -(T0 + .12)), hitP = V();
  const pickables = []; parts.forEach(x => x.g.traverse(o => { if (o.isMesh) pickables.push(o); }));
  let downAt = null, dragMoved = false, clickHold = false;
  S.interact = {
    active: p => p > .695 && p < .935 && !S.done,
    hover(ray) { return !S.held && ray.intersectObjects(pickables, false).length > 0; },
    down(ray, e) {
      if (S.held) { S.interact.move(ray, e); downAt = [e.clientX, e.clientY]; return true; }     // second tap: place it there
      const hit = ray.intersectObjects(pickables, false)[0];
      if (!hit) return false;
      const x = byKey[hit.object.userData.part];
      if (x.placed) return false;
      S.held = x; x.placed = false; downAt = [e.clientX, e.clientY]; dragMoved = false; clickHold = false;
      if (ray.ray.intersectPlane(plane, hitP)) x.g.position.set(hitP.x, T0 + .12, hitP.z);
      return true;
    },
    move(ray, e) {
      if (!S.held) return;
      if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) dragMoved = true;
      if (ray.ray.intersectPlane(plane, hitP)) S.held.g.position.set(clamp(hitP.x, BX - .45, BX + .45), T0 + .12, clamp(hitP.z, BZ - 1.2, BZ + 1.2));
    },
    up() {
      if (!S.held) return;
      if (!dragMoved && !clickHold) { clickHold = true; downAt = null; return; }   // it was a tap: keep holding until the next tap
      const x = S.held; S.held = null; clickHold = false; downAt = null;
      S.tryDrop(x);
    }
  };
  return S;
}

/* ===== 3 · OFFER WALL ===== */
const PHOTO = {};                                   // key -> loaded HTMLImageElement
function drawCover(c, img, x, y, w, h, fy = .25) {
  const s = Math.max(w / img.width, h / img.height), sw = w / s, sh = h / s;
  c.drawImage(img, (img.width - sw) / 2, (img.height - sh) * fy, sw, sh, x, y, w, h);
}
function offerCard(o) {
  return canvasTex(640, 480, (c, w, h) => {
    c.fillStyle = o.isNew ? '#FFB218' : '#FFFFFF'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#991B1B'; c.fillRect(0, 0, w, 14);
    const img = o.photo && PHOTO[o.photo];
    if (img) { drawCover(c, img, 0, 14, w, 250, o.fy ?? .2); }
    else {
      // company tile: initials on a coloured block, like a logo
      c.fillStyle = o.tint || '#1E293B'; c.fillRect(0, 14, w, 250);
      c.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(w * (.15 + i * .17), 140 + (i % 2) * 40, 90, 0, 7); c.fill(); }
      txt(c, o.company.split(/[\s.]/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase(), w / 2, 140, F(900, 120), '#FFFFFF', 'center', 4);
    }
    txt(c, o.top || (o.isNew ? 'JUST SIGNED · 2ND YEAR' : 'NIATIAN INTERN'), 26, 296, F(800, 24), o.isNew ? '#450A0A' : '#991B1B', 'left', 3);
    txt(c, o.title || o.company, 26, 350, F(800, (o.title || o.company).length > 16 ? 40 : 50), '#1E293B');
    c.fillStyle = o.medal ? '#FFB218' : '#16A34A'; c.beginPath(); c.arc(36, 420, 11, 0, 7); c.fill();
    txt(c, o.sub || 'Paid internship', 58, 422, F(600, 28), '#475569');
  });
}
function buildOffers() {
  const ch = chapter({ id: 'ch-offers', light: { bg: 0xF0E6DA, fog: [25, 60], sun: [10, 12, 6], sunI: 1.9, sunC: 0xFFEFD9, hemiI: .85, env: .8, exp: 1.0 } });
  const g = ch.group;
  room(g, { x0: -9, x1: 9, z0: -9, z1: 4, h: 3.6, floor: 0xC9A98A });
  box(g, 18, 3.6, .05, 0xFBF5EE, 0, 0, -8.97);
  label(g, ['THE OFFER WALL'], 6.4, .62, -6.9, 3.15, -8.9, 0, '#991B1B', 900);
  label(g, ['PAID INTERNSHIPS · AWARDS · PINNED BY NIATIANS'], 6.4, .22, -6.9, 2.72, -8.9, 0, '#475569', 700);
  const tints = ['#1E293B', '#7F1D1D', '#0F766E', '#1D4ED8', '#9A3412', '#4C1D95', '#334155', '#B45309'];
  const companies = ['Pavaman Aviation', 'Digantara', 'Decentro', 'Shopflo', 'Blurgs AI', 'Kushi Baby', 'Mage Data', 'Fresh Bus', 'Neurosensum',
    'Platform Commons', 'Wendor', 'Indrones', 'Capserv', '2care.ai', 'Param AI', 'Donatekart', 'Saleassist', 'Zudu.Ai', 'Phosphene AI', 'Vadoo', 'Eventbee', 'Leher', 'TynyBay'];
  const featured = {
    '0,1': { photo: 'vedant', top: 'VEDANT MALODE · 2ND YEAR', title: '₹1.2L US stipend', sub: 'SDE intern · OpenTelemetry' },
    '1,2': { photo: 'vaibhavi', top: 'VAIBHAVI · 2ND YEAR', title: '₹50,000 stipend', sub: 'SDE intern · Deccan AI' }
  };
  // GRIT Awards 2026: real awardees and campuses from niatindia.com/student-achievers
  const grit = [['0,3', 0, 'Anubhav', 'NIU'], ['0,5', 4, 'G Tejaswi', 'NIAT Annamacharya'], ['1,0', 2, 'Mayank Dwivedi', 'NIAT CDU'],
    ['1,4', 6, 'Harshitha Shreeraj', 'NIAT S-VYASA'], ['2,1', 8, 'Kolla Indhu', 'NIAT Aurora'], ['2,3', 3, 'Dhanush Shenoy', 'NIAT Yenepoya'],
    ['2,5', 9, 'Malyala Mounika', 'NIAT CIET'], ['0,6', 11, 'Lokare Harshawardhan', 'NIAT ADYPU']];
  for (const [at, i, name, campus] of grit) featured[at] = { photo: 'grit' + i, fy: .12, top: 'GRIT AWARDEE · ' + campus.toUpperCase(), title: name, sub: 'GRIT Awards 2026', medal: true };
  const cols = 7, cw = .92, chh = .69, gx = 1.04, gy = .8, x0 = -3.6;
  let k = 0, slot = null; const cardsAt = {};
  for (let r = 0; r < 3; r++) for (let cI = 0; cI < cols; cI++) {
    const x = x0 + cI * gx, y = 2.05 - r * gy;
    if (r === 1 && cI === 5) { slot = V(x, y, -8.9); box(g, cw + .04, chh + .04, .01, 0xE2D5C5, x, y - chh / 2 - .02, -8.93); continue; }
    const f = featured[r + ',' + cI];
    const o = f ? Object.assign({ company: '' }, f) : { company: companies[k % companies.length], tint: tints[k % tints.length] };
    if (!f) k++;
    const m = new T.Mesh(new T.PlaneGeometry(cw, chh), new T.MeshStandardMaterial({ map: offerCard(o), roughness: .7 }));
    m.position.set(x, y, -8.9); m.rotation.z = Math.sin((r * 7 + cI) * 7) * .02; m.castShadow = true; g.add(m);
    box(g, .04, .04, .02, 0x991B1B, x, y + chh / 2 - .07, -8.88);
    cardsAt[r + ',' + cI] = V(x, y, -8.9);
  }
  const newCard = new T.Mesh(new T.PlaneGeometry(cw, chh), new T.MeshStandardMaterial({ map: offerCard({ isNew: true, company: 'SDE Intern', title: 'SDE Intern', sub: 'Paid · offer accepted' }), roughness: .6, emissive: 0xFFB218, emissiveIntensity: .12 }));
  newCard.position.copy(slot).add(V(0, 0, .02)); g.add(newCard);
  const stats = canvasTex(1400, 800, (c, w, h) => {
    c.fillStyle = '#0F172A'; c.fillRect(0, 0, w, h);
    txt(c, 'STIPENDS EARNED BY NIATIANS', 60, 90, F(800, 44), '#FFB218', 'left', 3);
    txt(c, '₹2.92 Cr', 60, 280, F(900, 210), '#FFFFFF', 'left', -4);
    txt(c, '200+ NIATians in paid internships', 60, 470, F(600, 56), '#E2E8F0');
    txt(c, 'during the 1st and 2nd year', 60, 560, F(500, 48), '#94A3B8');
  });
  screen(g, stats, 3.4, 1.95, -8.85, 1.25, -4.2, Math.PI / 2);
  const sofa = (x, z, ry) => { const s = new T.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s); box(s, 2.2, .42, .9, 0x7F1D1D, 0, 0, 0, { r: .9 }); box(s, 2.2, .5, .22, 0x7F1D1D, 0, .42, -.34, { r: .9 }); box(s, .2, .3, .9, 0x7F1D1D, -1.1, .42, 0, { r: .9 }); box(s, .2, .3, .9, 0x7F1D1D, 1.1, .42, 0, { r: .9 }); };
  sofa(7.2, -2.2, -Math.PI / 2); cyl(g, .5, .5, .4, 0xE7DCCB, 5.7, 0, -2.2, 28, { r: .5 });
  plant(g, 8.2, -8.2, 1.2); plant(g, -8.2, 2.4, 1.1);
  const L = ch.people;
  const hero = stand(g, L, 'Female_Adult_12', 2.4, -4.6, -.5, 'phone');
  const f1 = stand(g, L, 'Male_Adult_10', 3.3, -3.9, -2.1, 'talk');
  const f2 = stand(g, L, 'Female_Adult_08', 3.4, -5.4, -1.6, 'nod');
  const r1 = stand(g, L, 'Female_Adult_17', -5.3, -7.5, Math.PI + .5, 'look');
  const r2 = stand(g, L, 'Male_Adult_04', -6.3, -7.2, Math.PI + .2, 'photo');
  const sit = P('Male_Adult_12', { clip: 'sitThink', pos: [7.05, 0, -1.6], ry: -Math.PI / 2 }); g.add(sit.root); L.push(sit);
  const hPath = makePath([{ p: 0, x: 2.4, z: -4.6 }, { p: .5, x: 2.4, z: -4.6 }, { p: .6, x: slot.x + .45, z: -8.25, clip: 'present', ry: Math.PI - .3 }, { p: .7, x: slot.x + .45, z: -8.25, clip: 'present', ry: Math.PI - .3 }, { p: .78, x: slot.x + .6, z: -7.4, clip: 'idle', ry: .5 }]);
  const v = cardsAt['0,1'], vb = cardsAt['1,2'];
  ch.cam = walkRig([
    [0, [-5.4, 2.6], [-1.2, 1.7, -8.9]],
    [.12, [-3.0, -4.6], [v.x, 1.75, -8.9]],
    [.2, [v.x + .1, -6.6], [v.x, v.y - .05, -8.9]],
    [.27, [vb.x + .2, -6.8], [vb.x, vb.y, -8.9]],
    [.33, [-.6, -6.2], [2.4, 1.45, -4.4]],
    [.48, [-.3, -6.1], [2.6, 1.45, -4.6]],
    [.6, [.4, -5.6], [slot.x + .2, 1.55, -8.9]],
    [.7, [.6, -5.8], [slot.x, 1.45, -8.9]],
    [.8, [.7, -5.4], [slot.x + .5, 1.5, -7.4]],
    [1, [-2.2, -.6], [.6, 1.6, -8.9]]
  ]);
  bubble(ch, r1, 'That’s Vedant. US stipend, 2nd year.', .12, .22);
  bubble(ch, hero, 'Wait… WAIT.', .3, .36, 'q');
  bubble(ch, hero, 'I GOT THE INTERNSHIP OFFER!', .36, .5, 'win');
  bubble(ch, f1, 'Pin it! Pin it!', .48, .58);
  bubble(ch, hero, 'Your card’s next. See you here.', .78, .92);
  you(ch, .2, .27, 'A US stipend… in 2nd year?');
  you(ch, .66, .74, 'Okay. I want my card on this wall.');
  ch.update = (p, dt) => {
    if (p < .5) { hero.root.position.set(2.4, 0, -4.6); hero.root.rotation.y = -.5; hero.lastDist = null; hero.play(p < .36 ? 'phone' : 'cheer'); }
    else drive(hero, hPath, p, dt);
    hero.raiseSide = 'R'; hero.waving = true; hero.raiseTarget = inR(p, .38, .5) ? 1 : 0;
    hero.lookAt(p > .76 ? ME : null);
    f1.play(p > .37 ? (p > .5 ? 'clap' : 'cheer2') : 'talk');
    f2.play(p > .38 ? 'clap' : 'nod');
    f1.lookAt(p > .32 ? hero.headPos(V()) : null); f2.lookAt(p > .32 ? hero.headPos(V()) : null);
    r1.lookAt(inR(p, .1, .24) ? ME : p > .34 ? hero.headPos(V()) : null);
    r2.lookAt(p > .34 ? hero.headPos(V()) : null);
    const k = easeOut(lin(p, .62, .68));
    newCard.visible = k > .01; newCard.scale.setScalar(.3 + .7 * k);
    newCard.position.z = slot.z + .02 + (1 - k) * .4;
  };
  return ch;
}

/* ===== 4 · HACKATHON ===== */
function buildHack() {
  const ch = chapter({ id: 'ch-hack', light: { bg: 0x070B18, fog: [18, 50], fogC: 0x070B18, sun: [4, 12, 6], sunI: .55, sunC: 0x93C5FD, hemiI: .35, hemiC: [0x6B7FBF, 0x0B1020], env: .25, exp: 1.15 } });
  const g = ch.group;
  room(g, { x0: -11, x1: 11, z0: -15, z1: 6, h: 6, floor: 0x1E2433, wall: 0x111827, ceiling: false });
  for (const s of [-1, 1]) for (let y = 1; y < 6; y += 1.6) box(g, .04, .06, 20, glow(y > 3 ? 0x3B82F6 : 0x991B1B, 2), s * 10.95, y, -4.5).castShadow = false;
  box(g, 9, .6, 3, 0x0F172A, 0, 0, -13.4, { r: .5 }); box(g, 9, .04, .05, glow(0xFFB218, 2.2), 0, .6, -11.9);
  const clock = canvasTex(1800, 900, drawClock('59:59', 0));
  screen(g, clock, 8.4, 4.2, 0, 3.6, -14.85, 0, 0x020617, 1.1);
  box(g, .7, 1.05, .5, 0x1E293B, 3.2, .6, -13.2, { r: .5 });
  const trophy = new T.Group(); trophy.position.set(3.2, 1.65, -13.2); g.add(trophy);
  cyl(trophy, .14, .1, .05, 0xD4A017, 0, 0, 0, 16, { m: .9, r: .25 }); cyl(trophy, .04, .04, .18, 0xD4A017, 0, .05, 0, 12, { m: .9, r: .25 }); cyl(trophy, .16, .06, .2, 0xD4A017, 0, .23, 0, 20, { m: .9, r: .25 });
  // round tables, teams of four and five
  const L = ch.people, teams = [];
  const names = ['Male_Adult_04', 'Female_Adult_03', 'Male_Adult_09', 'Female_Adult_07', 'Male_Adult_06', 'Female_Adult_17', 'Male_Adult_12', 'Female_Adult_08', 'Male_Adult_10', 'Female_Adult_12', 'Male_Adult_08', 'Male_Adult_17'];
  const layout = [[-6.2, -3.2, 5], [0, -2.6, 4], [6.2, -3.2, 5], [-3.2, -8.0, 4], [3.2, -8.0, 5]];
  let n = 0;
  layout.forEach(([x, z, k], ti) => {
    roundTable(g, x, z, .8, 0x334155);
    const team = [];
    for (let i = 0; i < k; i++) {
      const ang = Math.PI + (i - (k - 1) / 2) * (Math.PI * 2 / k);
      team.push(seatOnRound(g, L, x, z, .8, ang, names[(n++ * 5 + ti) % names.length], i % 3 ? 'sitIdle' : 'sitThink', [0x93C5FD, 0xFCA5A5, 0x86EFAC][i % 3]));
    }
    // a whiteboard stand per team
    teams.push(team);
  });
  const win = teams[4].slice(0, 3);                        // three of the team at the back-right table
  const winSeats = win.map(s => s.root.position.clone());
  const stageX = [-.9, .3, 1.5];
  const wPaths = win.map((s, i) => makePath([{ p: 0, x: winSeats[i].x, z: winSeats[i].z }, { p: .64, x: winSeats[i].x, z: winSeats[i].z }, { p: .66, x: winSeats[i].x + (winSeats[i].x > 3.2 ? .5 : -.5), z: winSeats[i].z + .3 }, { p: .76, x: stageX[i], z: -11.4, clip: 'cheer', ry: 0 }]));
  const amber = new T.PointLight(0xFFB218, 30, 14, 2); amber.position.set(0, 4, -11); g.add(amber);
  const blue = new T.PointLight(0x60A5FA, 24, 18, 2); blue.position.set(0, 3.5, -3); g.add(blue);
  const N = 380, conf = new T.InstancedMesh(new T.PlaneGeometry(.06, .1), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), N);
  const cdat = [], cols = [0xFFB218, 0x991B1B, 0xFFFFFF, 0x16A34A, 0x3B82F6].map(c => new T.Color(c));
  for (let i = 0; i < N; i++) { cdat.push({ x: (Math.random() - .5) * 10, z: -10 + (Math.random() - .5) * 7, y0: 6 + Math.random() * 5, s: .6 + Math.random() * .8, r: Math.random() * 6 }); conf.setColorAt(i, cols[i % cols.length]); }
  conf.visible = false; g.add(conf);
  const dm = new T.Object3D();
  const demo = teams[1][0];                                // the team that shows you their demo
  ch.cam = walkRig([
    [0, [8.6, 4.4], [0, 1.6, -6]],
    [.16, [4.0, .2], [.2, 1.0, -2.6]],
    [.3, [1.6, -.4], [0, 1.05, -2.6]],
    [.42, [1.3, -3.4], [0, 3.0, -14]],
    [.6, [.9, -5.2], [0, 2.7, -14]],
    [.8, [.9, -6.9], [.3, 1.8, -12]],
    [1, [.6, -8.3], [.3, 1.9, -13]]
  ]);
  bubble(ch, teams[0][2], 'Push it, push it, we’re live!', .1, .2, 'q');
  bubble(ch, demo, 'Want to see? It triages patients from a voice note.', .2, .32);
  bubble(ch, teams[2][1], 'Ten minutes! TEN!', .36, .46, 'q');
  bubble(ch, win[1], 'WE WON!!!', .76, .92, 'win');
  you(ch, .28, .36, 'They haven’t slept, have they?');
  let lastLabel = '';
  ch.update = (p, dt, t) => {
    demo.lookAt(inR(p, .16, .34) ? ME : null);
    teams[1].forEach((s, i) => { if (i) s.lookAt(inR(p, .18, .34) ? ME : null); });
    const left = Math.round((1 - lin(p, .08, .54)) * 3599);
    const lbl = p < .54 ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` : p < .62 ? 'TIME' : 'WIN';
    if (lbl !== lastLabel) { lastLabel = lbl; clock.userData.redraw(drawClock(lbl, p)); }
    win.forEach((s, i) => { if (p < .64) { s.root.position.copy(winSeats[i]); s.lastDist = null; s.play('sitIdle'); s.root.rotation.y = Math.atan2(3.2 - winSeats[i].x, -8.0 - winSeats[i].z); } else drive(s, wPaths[i], p, dt); s.raiseSide = i % 2 ? 'L' : 'R'; s.waving = true; s.raiseTarget = p > .76 ? 1 : 0; });
    teams.flat().forEach((s, i) => { if (win.includes(s)) return; s.raiseTarget = p > .68 ? 1 : 0; s.waving = true; s.raiseSide = i % 2 ? 'L' : 'R'; });
    const showC = p > .68; conf.visible = showC;
    if (showC) {
      const tt = (p - .68) * 30 + t * .6;
      cdat.forEach((c, i) => { const y = c.y0 - ((tt * c.s + c.r) % 7); dm.position.set(c.x + Math.sin(tt + c.r) * .3, y, c.z); dm.rotation.set(tt * 2 + c.r, tt + c.r, 0); dm.updateMatrix(); conf.setMatrixAt(i, dm.matrix); });
      conf.instanceMatrix.needsUpdate = true;
    }
    amber.intensity = p > .62 ? 60 + Math.sin(t * 6) * 15 : 25;
  };
  return ch;
}
function drawClock(label) {
  return (g, w, h) => {
    g.fillStyle = '#020617'; g.fillRect(0, 0, w, h);
    g.fillStyle = label === 'WIN' ? '#991B1B' : '#1E293B'; g.fillRect(0, 0, w, 150);
    txt(g, label === 'WIN' ? 'RESULTS' : '24-HR HACKATHON · LIVE', 60, 78, F(800, 64), '#fff', 'left', 3);
    if (label === 'WIN') {
      txt(g, 'WINNER', w / 2, 300, F(800, 90), '#FFB218', 'center', 10);
      txt(g, 'TEAM 5', w / 2, 510, F(900, 230), '#FFFFFF', 'center', -4);
      txt(g, 'AI triage for rural clinics', w / 2, 730, F(500, 64), '#CBD5E1', 'center');
    } else if (label === 'TIME') {
      txt(g, "TIME'S UP", w / 2, 520, F(900, 280), '#FFB218', 'center', -4);
    } else {
      txt(g, '23:' + label, w / 2, 520, F(800, 330), '#FFB218', 'center', 4);
      txt(g, 'LEFT TO SHIP  ·  42 TEAMS  ·  1 STAGE', w / 2, 790, F(600, 58), '#94A3B8', 'center', 6);
    }
  };
}

/* ===== 5 · LIFE: Dandiya night + the VR zone ===== */
function headset(color = 0x111827) {
  const g = new T.Group();
  box(g, .2, .1, .12, color, 0, -.05, 0, { r: .35, m: .2 });
  const s = box(g, .16, .02, .005, glow(0x7DF9FF, 2), 0, -.01, .062); s.castShadow = false;
  box(g, .22, .025, .2, 0x1f2937, 0, .02, -.08, { r: .6 });
  return g;
}
const _hq = new T.Quaternion(), _rq = new T.Quaternion(), _hp = V();
function placeOnHead(per, obj) {
  const head = per.b.Bip01_Head; if (!head) return;
  if (!per._hOff) { head.getWorldQuaternion(_hq); per.root.getWorldQuaternion(_rq); per._hOff = _hq.clone().invert().multiply(_rq); }
  head.getWorldQuaternion(_hq).multiply(per._hOff);
  head.getWorldPosition(_hp);
  obj.position.copy(_hp).add(V(0, .1, .09).applyQuaternion(_hq));
  obj.quaternion.copy(_hq);
}
function buildFest() {
  const ch = chapter({ id: 'ch-fest', light: { bg: 0x120E2A, fog: [16, 55], fogC: 0x120E2A, sun: [-6, 14, 8], sunI: .45, sunC: 0x9FB2FF, hemiI: .4, hemiC: [0x7F6FD0, 0x1A1424], env: .3, exp: 1.1 } });
  const g = ch.group;
  const ground = box(g, 80, .04, 80, 0x3B3430, 0, -.04, -6, { r: .95 }); ground.castShadow = false;
  box(g, 14, .02, 12, 0x5A4A3F, 0, 0, -5, { r: .9 }).castShadow = false;
  box(g, 10, .8, 4, 0x4A2C1F, 0, 0, -13, { r: .7 });
  for (const s of [-1, 1]) box(g, .3, 5, .3, 0x111827, s * 4.8, .8, -14.6);
  box(g, 10, .35, .35, 0x111827, 0, 5.6, -14.6);
  const banner = canvasTex(1600, 400, (c, w, h) => { c.fillStyle = '#991B1B'; c.fillRect(0, 0, w, h); txt(c, 'DANDIYA NIGHT', w / 2, h * .45, F(900, 170), '#FFB218', 'center', 4); txt(c, 'LIVE STAGE · FOOD · MUSIC', w / 2, h * .83, F(700, 50), '#fff', 'center', 10); });
  screen(g, banner, 8.4, 2.1, 0, 3.9, -14.5, 0, 0x111827, .9);
  const lamps = []; for (let i = 0; i < 7; i++) { const l = box(g, .3, .3, .3, new T.MeshBasicMaterial({ color: 0xFFB218, toneMapped: false }), -4.2 + i * 1.4, 5.2, -14.4); l.castShadow = false; lamps.push(l); }
  ch.fx.push(t => lamps.forEach((l, i) => l.material.color.setHSL((t * .12 + i * .14) % 1, .9, .6)));
  const bulbM = new T.MeshBasicMaterial({ color: 0xFFE3A3, toneMapped: false });
  for (const z of [-2, -5, -8]) { for (let i = 0; i <= 28; i++) { const x = -7 + i * .5; const y = 4.2 - Math.sin(i / 28 * Math.PI) * .8; mesh(g, new T.SphereGeometry(.06, 8, 6), bulbM, x, y, z, false); } for (const s of [-1, 1]) cyl(g, .06, .06, 4.3, 0x111827, s * 7.1, 0, z, 8); }
  // food stall on the left
  const stall = new T.Group(); stall.position.set(-8.6, 0, -6); stall.rotation.y = Math.PI / 2; g.add(stall);
  box(stall, 3, 1.1, 1.2, 0x7F1D1D, 0, 0, 0, { r: .8 }); box(stall, 3.2, .12, 1.6, 0xFFB218, 0, 2.5, 0); for (const s of [-1, 1]) box(stall, .08, 1.4, .08, 0x111827, s * 1.5, 1.1, .6);
  label(stall, ['CHAI · MAGGI · MOMOS'], 2.8, .3, -1.4, 1.55, .62, 0, '#FFFFFF', 800);
  const warm3 = new T.PointLight(0xFFD27D, 18, 10, 2); warm3.position.set(-8.4, 2.6, -6); g.add(warm3);
  [[-10, -11], [-11.5, -1], [11, -11], [11.5, 3], [-9, 4], [12, -6]].forEach(([x, z], i) => tree(g, x, z, 1 + (i % 2) * .2, true));
  const warm1 = new T.PointLight(0xFFB86B, 40, 16, 2); warm1.position.set(0, 4, -5); g.add(warm1);
  const warm2 = new T.PointLight(0xFF6B8B, 30, 12, 2); warm2.position.set(0, 3.5, -12); g.add(warm2);
  // the VR zone on the right
  const VX = 7.4, VZ = -3.2;
  box(g, 3.4, .03, 3.4, glow(0x0E7490, .5), VX, .01, VZ).receiveShadow = true;
  for (const s of [-1, 1]) box(g, .14, 3, .14, 0x111827, VX + s * 1.7, 0, VZ + 1.7);
  box(g, 3.54, .5, .14, 0x0F172A, VX, 3, VZ + 1.7);
  label(g, ['VR ZONE · BUILT BY 2ND YEARS'], 3.2, .24, VX - 1.6, 3.25, VZ + 1.78, 0, '#7DF9FF', 800);
  const vrScr = canvasTex(1400, 800, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1E1B4B'); gr.addColorStop(1, '#0E7490'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(125,249,255,.5)'; c.lineWidth = 3; for (let i = 0; i < 14; i++) { c.beginPath(); c.moveTo(w / 2, h * .55); c.lineTo(i / 13 * w * 2 - w / 2, h); c.stroke(); }
    [[.3, .3, '#F0ABFC'], [.6, .22, '#7DF9FF'], [.75, .42, '#FFB218'], [.45, .45, '#7DF9FF']].forEach(([x, y, col]) => { c.fillStyle = col; c.beginPath(); c.arc(x * w, y * h, 34, 0, 7); c.fill(); });
    txt(c, 'ORB RUSH · HIGH SCORE 41', 50, 60, F(800, 44), '#FFB218', 'left', 2);
  });
  screen(g, vrScr, 3.2, 1.8, VX + 2.1, 1.3, VZ - .2, -Math.PI / 2, 0x020617, 1);
  const cyan = new T.PointLight(0x38BDF8, 16, 8, 2); cyan.position.set(VX, 2.6, VZ); g.add(cyan);
  // people
  const L = ch.people, ring = [];
  const dn = ['Female_Adult_03', 'Male_Adult_10', 'Female_Adult_17', 'Male_Adult_04', 'Female_Adult_07', 'Male_Adult_09', 'Female_Adult_08', 'Male_Adult_06'];
  dn.forEach((nm, i) => { const per = stand(g, L, nm, 0, -6, 0, i % 2 ? 'dance' : 'dance2', { offset: i * 2.3 }); ring.push({ per, a: i / dn.length * Math.PI * 2 }); });
  stand(g, L, 'Male_Adult_12', -4.6, -9.6, .6, 'clap');
  stand(g, L, 'Male_Adult_08', -4.4, -2.4, 2.2, 'photo');
  const p1 = stand(g, L, 'Male_Adult_17', VX + .9, VZ + .9, 1.9, 'wave');       // VR players
  const p2 = stand(g, L, 'Female_Adult_17', VX + .6, VZ - 1.1, 1.2, 'look', { offset: 3 });
  const sets = [p1, p2].map(per => ({ per, h: headset() })); sets.forEach(o => g.add(o.h));
  const friend = stand(g, L, 'Female_Adult_12', 2.2, -3.6, .6, 'dance');
  const fPath = makePath([
    { p: 0, x: 2.2, z: -3.6, clip: 'dance' }, { p: .26, x: 2.2, z: -3.6 },
    { p: .33, x: 4.3, z: .2, clip: 'wave', ry: .9 }, { p: .44, x: 4.3, z: .2, clip: 'talk', ry: .9 },
    { p: .5, x: VX - 1.2, z: VZ + 1.0, clip: 'idle', ry: -1.8 }, { p: .86, x: VX - 1.2, z: VZ + 1.0, clip: 'idle' },
    { p: .9, x: VX - 1.3, z: VZ + 1.1, clip: 'clap', ry: -2.2 }
  ]);
  // the game world you step into (far away from the courtyard)
  const vr = buildVRWorld(g, V(300, 0, 0));
  ch.task = vr;
  const W = vr.origin;
  ch.cam = walkRig([
    [0, [6.0, 7.2], [0, 1.7, -6]],
    [.14, [5.4, 3.4], [0, 1.5, -6.4]],
    [.26, [5.2, 1.8], [.6, 1.5, -6]],
    [.33, [5.1, 1.6], [4.3, 1.55, .2]],
    [.44, [5.2, 1.4], [4.4, 1.55, .1]],
    [.52, [VX - .1, VZ + .2], [VX + 2.1, 1.4, VZ - .2]],
    [.545, [VX, VZ], [VX + 2.1, 1.5, VZ - .2]],
    [.5451, [W.x, W.z], [W.x, 1.8, W.z - 6]],
    [.7, [W.x, W.z], [W.x + 2.6, 1.9, W.z - 6]],
    [.8699, [W.x, W.z], [W.x - 2.4, 1.9, W.z - 6]],
    [.87, [VX - .1, VZ - .3], [VX - 1.2, 1.5, VZ + 1.0]],
    [.93, [VX - .3, VZ - .5], [VX - 1.3, 1.5, VZ + 1.1]],
    [1, [6.2, .8], [0, 1.4, -6.4]]
  ]);
  ch.iris = p => Math.max(lin(p, .515, .545) * (1 - lin(p, .545, .57)), lin(p, .845, .87) * (1 - lin(p, .87, .9)));
  ch.vrOn = p => p > .545 && p < .87;
  bubble(ch, friend, 'Come on, join us!', .33, .41, 'q');
  bubble(ch, friend, 'We built a VR game. Try it!', .41, .49);
  const result = bubble(ch, friend, 'Not bad for day one!', .9, .98, 'win');
  you(ch, .44, .5, 'Okay, okay. One round!');
  you(ch, .96, 1.01, 'Best. Day. Ever.');
  ch.update = (p, dt, t) => {
    drive(friend, fPath, p, dt);
    friend.lookAt(inR(p, .3, .5) || p > .88 ? ME : null);
    ring.forEach((r) => { const a = r.a + t * .18; r.per.root.position.set(Math.cos(a) * 2.6, 0, -6.4 + Math.sin(a) * 2.6); r.per.root.rotation.y = -a + Math.PI; });
    warm1.intensity = 36 + Math.sin(t * 3) * 6;
    vr.update(p, dt, t);
    result.text = vr.score > 0 ? `You popped ${vr.score}! Not bad for day one.` : 'You’ll get them next time!';
    if (result.el && result.el.textContent !== result.text) result.el.textContent = result.text;
  };
  ch.late = () => sets.forEach(o => placeOnHead(o.per, o.h));
  return ch;
}
function buildVRWorld(parent, origin) {
  const g = new T.Group(); g.position.copy(origin); parent.add(g);
  const sky = new T.Mesh(new T.SphereGeometry(60, 32, 16), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, toneMapped: false,
    map: canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#04010C'); gr.addColorStop(.38, '#1E0B4B'); gr.addColorStop(.49, '#7C1D6F'); gr.addColorStop(.5, '#0B0620'); gr.addColorStop(1, '#020617'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }) }));
  g.add(sky);
  // neon floor: a canvas grid that glows and fades into the distance
  const floorTex = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#05030F'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7DF9FF'; c.lineWidth = 3; c.globalAlpha = .55; for (let i = 0; i <= 16; i++) { const u = i / 16 * w; c.beginPath(); c.moveTo(u, 0); c.lineTo(u, h); c.stroke(); c.beginPath(); c.moveTo(0, u); c.lineTo(w, u); c.stroke(); } });
  floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(12, 12);
  const floor = new T.Mesh(new T.PlaneGeometry(120, 120), new T.MeshBasicMaterial({ map: floorTex, toneMapped: false, fog: true }));
  floor.rotation.x = -Math.PI / 2; g.add(floor);
  const sunM = new T.Mesh(new T.CircleGeometry(6, 48), new T.MeshBasicMaterial({ color: 0xFF5FA2, fog: false, toneMapped: false })); sunM.position.set(0, 4.5, -58); g.add(sunM);
  for (let i = 0; i < 4; i++) { const arch = new T.Mesh(new T.TorusGeometry(5, .06, 8, 80, Math.PI), new T.MeshBasicMaterial({ color: i % 2 ? 0xF0ABFC : 0x7DF9FF, toneMapped: false })); arch.position.set(0, 0, -16 - i * 9); g.add(arch); }
  const glowTex = canvasTex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const cols = [0x7DF9FF, 0xF0ABFC, 0xFFB218, 0x86EFAC];
  const orbs = [];
  const place = (o, first) => {
    const a = (Math.random() - .5) * 1.4, d = 4.5 + Math.random() * 3.5;
    o.base.set(Math.sin(a) * d, 1.0 + Math.random() * 2.0, -Math.cos(a) * d);
    o.ph = Math.random() * 6; o.alive = true; o.pop = 0; o.m.scale.setScalar(first ? 1 : .01);
    o.m.material.opacity = 1; o.halo.material.opacity = .8;
  };
  for (let i = 0; i < 10; i++) {
    const col = cols[i % cols.length];
    const m = new T.Mesh(new T.SphereGeometry(.24, 24, 16), new T.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true }));
    const halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: col, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending }));
    halo.scale.setScalar(1.3); m.add(halo); g.add(m);
    const o = { m, halo, base: V(), ph: 0, alive: true, pop: 0 }; m.userData.orb = o; place(o, true); orbs.push(o);
  }
  const scoreEl = document.getElementById('vrscore');
  const S = {
    origin, score: 0, orbs,
    update(p, dt, t) {
      if (p < .5 && S.score) { S.score = 0; scoreEl.textContent = '0'; }
      g.visible = p > .52 && p < .9;
      if (!g.visible) return;
      orbs.forEach(o => {
        if (o.alive) {
          o.m.position.set(o.base.x + Math.sin(t * .7 + o.ph) * .35, o.base.y + Math.sin(t * 1.3 + o.ph) * .2, o.base.z);
          o.m.scale.setScalar(Math.min(1, o.m.scale.x + dt * 3));
          o.halo.material.opacity = .65 + .2 * Math.sin(t * 4 + o.ph);
        } else {
          o.pop += dt;
          const k = Math.max(0, 1 - o.pop * 4);
          o.m.scale.setScalar(1 + o.pop * 3); o.m.material.opacity = k; o.halo.material.opacity = k * .8;
          if (o.pop > .9) place(o, false);
        }
      });
    },
    interact: {
      active: p => p > .565 && p < .85,
      hover(ray) { return ray.intersectObjects(orbs.filter(o => o.alive).map(o => o.m), false).length > 0; },
      down(ray) {
        const hit = ray.intersectObjects(orbs.filter(o => o.alive).map(o => o.m), false)[0];
        if (!hit) return false;
        const o = hit.object.userData.orb; o.alive = false; o.pop = 0;
        S.score++; scoreEl.textContent = S.score;
        return true;
      },
      move() {}, up() {}
    }
  };
  return S;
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
const covers = $$('.slide, .finale');
let geo = [];
function measure() { geo = chapterEls.map(el => ({ top: el.offsetTop, h: el.offsetHeight })); }

const bubbleLayer = $('#bubbles');
function makeBubbleEls(ch) { ch.bubbles.forEach(b => { b.el = document.createElement('div'); b.el.className = 'bub ' + b.cls; b.el.textContent = b.text; bubbleLayer.appendChild(b.el); }); }
const _v = V();
function updateBubbles(ch, p, show) {
  const W = innerWidth, H = innerHeight;
  CH.forEach(c => { if (c !== ch) c.bubbles.forEach(b => { if (b.el.style.opacity !== '0') b.el.style.opacity = 0; }); });
  if (!ch) return;
  const capR = capRect;
  for (const b of ch.bubbles) {
    const op = show ? (b.a <= 0 ? 1 : lin(p, b.a, b.a + .012)) * (1 - lin(p, b.b - .012, b.b)) : 0;
    if (op < .01) { b.el.style.opacity = 0; continue; }
    b.person.headPos(_v); _v.y += b.dy; _v.project(camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1.15 || Math.abs(_v.y) > 1.2) { b.el.style.opacity = 0; continue; }
    const bw = b.el.offsetWidth / 2 + 12, bh = b.el.offsetHeight;
    let x = clamp((_v.x * .5 + .5) * W, bw, W - bw - (W > 820 ? 60 : 0)), y = clamp((-_v.y * .5 + .5) * H, 100 + bh, H - 20);
    if (capR && y > capR.top - 8 && y - bh < capR.bottom && x - bw < capR.right && x + bw > capR.left) y = capR.top - 14;
    b.el.style.opacity = op;
    b.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%) scale(${(.85 + .15 * op).toFixed(3)})`;
  }
}
let capRect = null;
function updateBeats(i, p) {
  capRect = null;
  beats.forEach((list, ci) => list.forEach(bt => {
    const op = ci === i ? (bt.a <= 0 ? 1 : lin(p, bt.a, bt.a + .03)) * (bt.b >= 1 ? 1 : 1 - lin(p, bt.b - .03, bt.b)) : 0;
    if (bt.op === op) return; bt.op = op;
    bt.el.style.opacity = op;
    bt.el.style.visibility = op < .01 ? 'hidden' : 'visible';
    bt.el.style.transform = `translateY(${((1 - op) * 20).toFixed(1)}px)`;
  }));
  beats[i].forEach(bt => { if (bt.op > .3 && bt.el.classList.contains('cap')) capRect = bt.el.getBoundingClientRect(); });
}
const youEl = $('#youline'), youTxt = $('#youline span');
let youCur = null;
function updateYou(ch, p, show) {
  const y = show ? ch.you.find(o => p >= o.a && p < o.b) : null;
  const txt2 = y ? y.text : null;
  if (txt2 !== youCur) { youCur = txt2; if (txt2) youTxt.textContent = txt2; youEl.classList.toggle('on', !!txt2); }
}
const taskEl = $('#task'), taskH = $('.t-h'), taskS = $('.t-s'), taskDots = $('.t-dots');
taskDots.innerHTML = '<i></i><i></i><i></i>';
let taskState = '';
function updateTask(ch, p, show) {
  const b = ch.task && ch.id === 'ch-class' ? ch.task : null;
  const on = show && b && p > .69 && p < .985;
  let st = 'off';
  if (on) st = b.done ? 'done' : (b.held ? 'held:' + b.held.key : 'idle') + ':' + b.count + ':' + b.hint;
  if (st === taskState) return; taskState = st;
  taskEl.classList.toggle('on', on); taskEl.classList.toggle('done', !!(on && b.done));
  if (!on) return;
  if (b.done) { taskH.textContent = 'Rover online. You built that.'; taskS.textContent = 'Every week here ends with something that works.'; }
  else if (b.held) { taskH.textContent = `Holding: ${b.held.name}`; taskS.textContent = b.hint || `Drop it on the glowing ${b.held.bay.name.toLowerCase()} bay, or anywhere on the bench.`; }
  else { taskH.textContent = 'Finish the rover'; taskS.textContent = b.hint || 'Pick up a part from the tray (click or tap it), then put it in its bay on the rover.'; }
  [...taskDots.children].forEach((d, i) => d.classList.toggle('ok', b.done || i < b.count));
}

/* pointer: pick, drag and drop in the 3D scene, when a scene asks for it */
const ray = new T.Raycaster(), ndc = new T.Vector2();
let hot = null, grabbing = false;
function aim(e) { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); }
addEventListener('pointerdown', e => {
  if (!hot || e.button > 0 || e.target.closest('a,button,.nav')) return;
  aim(e);
  if (hot.down(ray, e)) { grabbing = true; e.preventDefault(); }
});
addEventListener('pointermove', e => {
  if (!hot) { document.body.classList.remove('canpick', 'picking'); return; }
  aim(e); hot.move(ray, e);
  const held = CH[active] && CH[active].task && CH[active].task.held;
  document.body.classList.toggle('picking', !!held);
  document.body.classList.toggle('canpick', !held && hot.hover(ray));
});
addEventListener('pointerup', e => { if (!hot) return; aim(e); hot.up(ray, e); grabbing = false; });

/* ------------------------------------------------------------ lighting per scene */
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
  camera.fov = camera.aspect < .8 ? 64 : camera.aspect < 1.2 ? 56 : 50;
  camera.updateProjectionMatrix();
  measure();
}
const _cp = V(), _prev = V(); let walked = 0, bobAmt = 0;
const irisEl = $('#iris'), vrEl = $('#vr');
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  sy = RM ? scrollY : sy + (scrollY - sy) * (1 - Math.exp(-dt * 8));
  if (Math.abs(scrollY - sy) < .5) sy = scrollY;
  const vh = innerHeight;
  let ai = 0;
  geo.forEach((gm, i) => { if (scrollY + vh * 1.15 >= gm.top) ai = i; });
  if (ai !== active) {
    if (active >= 0) CH[active].group.visible = false;
    active = ai; CH[ai].group.visible = true; applyLight(CH[ai]);
    railBtns.forEach((b, i) => b.classList.toggle('on', i === ai));
    navLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + CH[ai].id));
    _prev.set(1e9, 0, 0);
  }
  const ch = CH[active], gm = geo[active];
  const p = clamp((sy - gm.top) / Math.max(1, gm.h - vh));
  const inside = scrollY + vh * .5 > gm.top && scrollY < gm.top + gm.h - vh * .5;
  const covered = covers.some(el => { const r = el.getBoundingClientRect(); return r.top <= 0 && r.bottom >= vh; });
  // you: walk the rig, with a gentle step bob when moving
  const c = ch.cam(p);
  const step = Math.hypot(c.pos.x - _prev.x, c.pos.z - _prev.z);
  if (step < 1) walked += step;
  bobAmt += ((step > .0015 && step < 1 ? 1 : 0) - bobAmt) * Math.min(1, dt * 6);
  _prev.copy(c.pos);
  _cp.copy(c.pos);
  _cp.y += Math.sin(walked * Math.PI * 2 / .72) * .022 * bobAmt;
  if (camera.aspect < .8 && !c.portrait) { _cp.sub(c.tgt).multiplyScalar(1.08).add(c.tgt); _cp.y = c.pos.y; }
  if (!RM) { _cp.x += Math.sin(t * .5) * .012; _cp.y += Math.sin(t * .7) * .008; }
  camera.position.copy(_cp); camera.lookAt(c.tgt);
  ME.copy(camera.position);
  // world
  ch.update(p, dt, t);
  ch.fx.forEach(f => f(t));
  ch.people.forEach(per => per.update(dt));
  if (ch.late) ch.late();
  // overlays
  updateBeats(active, p);
  updateBubbles(ch, p, inside && !covered);
  updateYou(ch, p, inside && !covered);
  updateTask(ch, p, inside && !covered);
  const iris = ch.iris ? ch.iris(p) : 0;
  irisEl.style.opacity = iris.toFixed(3);
  vrEl.classList.toggle('on', !!(ch.vrOn && ch.vrOn(p)) && inside);
  const it = ch.task && ch.task.interact;
  hot = it && inside && !covered && it.active(p) ? it : null;
  if (!hot) document.body.classList.remove('canpick', 'picking');
  if (!covered) renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------ boot */
async function boot() {
  const bar = $('#lgbar');
  const ph = window.NIAT_PHOTOS || {};
  await Promise.all(Object.entries(ph).map(([k, o]) => new Promise(res => { const im = new Image(); im.onload = im.onerror = () => { PHOTO[k] = im; res(); }; im.src = o.src; })));
  $$('img[data-photo]').forEach(im => { const o = ph[im.dataset.photo]; if (o) im.src = o.src; });
  await Promise.race([Promise.all([document.fonts.load(F(800, 40)), document.fonts.load(F(600, 40)), document.fonts.load(F(900, 40))]), new Promise(r => setTimeout(r, 1500))]);
  await People.load(f => { bar.style.width = (f * 80) + '%'; });
  [buildArrival, buildClass, buildOffers, buildHack, buildFest].forEach(b => b());
  CH.forEach(makeBubbleEls);
  bar.style.width = '95%';
  resize();
  CH.forEach(ch => { ch.group.visible = true; ch.update(0, .016, 0); ch.people.forEach(x => x.update(.016)); applyLight(ch); const c = ch.cam(0); camera.position.copy(c.pos); camera.lookAt(c.tgt); renderer.compile(scene, camera); ch.group.visible = false; });
  litFor = null;
  addEventListener('resize', resize);
  $('#loader').classList.add('done');
  bar.style.width = '100%';
  window.__niat = { CH, camera };
  requestAnimationFrame(frame);
}
boot().catch(e => { console.error(e); $('.lg-txt').textContent = 'Could not load the 3D scene: ' + e.message; });
})();
