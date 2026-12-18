/* NIAT "Walk In": scroll-driven blockout fly-through.
   One reel-time value T (0..TMAX) drives the camera, the world states and every UI beat,
   so everything plays backwards when you scroll up. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lin = (t, a, b) => clamp((t - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;
const easeOut = x => 1 - Math.pow(1 - x, 3);
const easeIn = x => x * x * x;
const easeIO = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const flat = x => x;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

function show(el, op, tf, blur) {
  el.style.opacity = op;
  el.style.visibility = op < .01 ? 'hidden' : 'visible';
  if (tf != null) el.style.transform = tf;
  el.style.filter = blur > .05 ? `blur(${blur.toFixed(2)}px)` : 'none';
}

const TMAX = 15.6;
const CHAPTERS = [
  ['Entrance', 0], ['Proof bar', 2.4], ['Robotics lab', 4.9], ['VR studio', 7.0],
  ['Offer wall', 9.3], ['Hackathon', 11.4], ['Fests', 12.9], ['Overview', 14.7], ['Apply', 15.6]
];

/* ------------------------------------------------------------------ renderer */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const C = {
  cream: 0xFEF7F1, ground: 0xEDE4D8, floor: 0xE0D5C7, wall: 0xEFE7DE, wallOut: 0xE7DCCF,
  maroon: 0x991B1B, maroonD: 0x7F1D1D, deep: 0x450A0A, ink: 0x1E293B, slate: 0x475569,
  amber: 0xFFB218, green: 0x16A34A, wood: 0xC49A6C, woodD: 0x8B5A3C, steel: 0x9AA3AE,
  dark: 0x2B2F38, glass: 0xA9C4CF, leaf: 0x7FA37A, leafD: 0x5E8A62
};
const SHIRTS = [0x991B1B, 0x1E293B, 0xFFB218, 0xF8FAFC, 0x4B6A9B, 0x16A34A, 0xC2410C, 0x64748B, 0x7F1D1D];
const SKIN = [0xC68B59, 0x8D5524, 0xE0AC69, 0xA0663B, 0xD9A066];
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];

const scene = new THREE.Scene();
scene.background = new THREE.Color(C.cream);
scene.fog = new THREE.Fog(C.cream, 45, 130);
const camera = new THREE.PerspectiveCamera(55, 1, .1, 400);

scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c7b4, 1.35));
const sun = new THREE.DirectionalLight(0xfff0dd, 2.1);
sun.position.set(22, 34, 6);
sun.target.position.set(0, 0, -28);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 120 });
sun.shadow.bias = -.0006;
sun.shadow.normalBias = .02;
scene.add(sun, sun.target);

/* ------------------------------------------------------------------ helpers */
const geoCache = new Map(), matCache = new Map();
const G = (w, h, d) => { const k = `${w}|${h}|${d}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d)); return geoCache.get(k); };
const M = c => { if (!matCache.has(c)) matCache.set(c, new THREE.MeshLambertMaterial({ color: c })); return matCache.get(c); };
const glow = c => { const k = 'g' + c; if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial({ color: c })); return matCache.get(k); };

/* box with its BASE at y */
function box(w, h, d, c, x, y, z, parent = scene, mat) {
  const m = new THREE.Mesh(G(w, h, d), mat || M(c));
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cyl(r, h, c, x, y, z, seg = 7, parent = scene) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), M(c));
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
function tree(x, z, s = 1) {
  cyl(.18 * s, 1.2 * s, C.woodD, x, 0, z, 5);
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.3 * s, 2.8 * s, 6), M(rnd() > .5 ? C.leaf : C.leafD));
  top.position.set(x, 1.2 * s + 1.4 * s, z);
  top.castShadow = true;
  scene.add(top);
}
function makeTex(draw, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.userData = { g, w, h, draw };
  return t;
}
function txt(g, s, x, y, font, color, align = 'center', ls = 0) {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = ls + 'px';
  g.fillText(s, x, y);
}
const F = (w, px) => `${w} ${Math.round(px)}px Inter, system-ui, sans-serif`;
function plane(tex, w, h, x, y, z, ry = 0, opts = {}) {
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: opts.side || THREE.FrontSide, toneMapped: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  scene.add(m);
  return m;
}

/* ------------------------------------------------------------------ people */
const people = [];
function person(x, z, o = {}) {
  const g = new THREE.Group();
  const shirt = o.shirt ?? pick(SHIRTS), skin = o.skin ?? pick(SKIN);
  const legs = [];
  for (const s of [-1, 1]) {
    const lp = new THREE.Group(); lp.position.set(s * .11, .8, 0);
    box(.17, .8, .2, C.dark, 0, -.8, 0, lp);
    g.add(lp); legs.push(lp);
  }
  box(.5, .7, .28, shirt, 0, .8, 0, g);
  const head = new THREE.Group(); head.position.set(0, 1.52, 0); g.add(head);
  box(.3, .32, .3, skin, 0, 0, 0, head);
  box(.32, .09, .32, rnd() > .3 ? 0x1f1712 : 0x5b3a22, 0, .3, -.01, head);
  if (o.vr) {
    box(.36, .15, .16, 0x111827, 0, .1, .17, head);
    box(.3, .035, .01, 0, 0, .16, .255, head, glow(C.amber));
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * .32, 1.45, 0);
    box(.13, .62, .14, shirt, 0, -.62, 0, p);
    box(.12, .12, .12, skin, 0, -.76, 0, p);
    if (o.sticks) { const st = box(.04, .5, .04, o.sticks, 0, -1.2, 0, p); st.castShadow = false; }
    g.add(p); arms.push(p);
  }
  g.position.set(x, 0, z);
  g.rotation.y = o.ry ?? 0;
  scene.add(g);
  const P = { g, arms, legs, head, mode: o.mode || 'idle', ph: rnd() * 6.28, ry: g.rotation.y, ring: o.ring };
  people.push(P);
  return P;
}
function animPeople(t) {
  for (const P of people) {
    const { g, arms, head, legs, ph } = P;
    const s = Math.sin(t * 2 + ph);
    switch (P.mode) {
      case 'type':
        arms[0].rotation.x = -1.05 + Math.sin(t * 14 + ph) * .06;
        arms[1].rotation.x = -1.05 + Math.sin(t * 13 + ph + 1) * .06;
        head.rotation.x = .18 + s * .03;
        break;
      case 'build':
        arms[0].rotation.x = -1.3 + Math.sin(t * 3 + ph) * .35;
        arms[1].rotation.x = -.9 + Math.sin(t * 2.2 + ph) * .2;
        head.rotation.x = .3;
        g.position.y = Math.max(0, s) * .02;
        break;
      case 'vr': {
        const a = Math.sin(t * 1.6 + ph);
        arms[0].rotation.x = -1.6 - a * .9; arms[0].rotation.z = -.3;
        arms[1].rotation.x = -1.6 + a * .9; arms[1].rotation.z = .3;
        g.rotation.y = P.ry + Math.sin(t * .7 + ph) * .9;
        g.position.y = Math.abs(Math.sin(t * 3 + ph)) * .06;
        head.rotation.x = -.1 + a * .1;
        break;
      }
      case 'cheer': {
        const up = (Math.sin(t * 1.3 + ph) > .2) ? 1 : 0;
        arms[0].rotation.x = arms[1].rotation.x = mix(-.1, -2.9, up) + Math.sin(t * 9) * .1 * up;
        g.position.y = up * Math.abs(Math.sin(t * 8 + ph)) * .12;
        break;
      }
      case 'dance': {
        const r = P.ring, a = r.a + t * .45;
        g.position.set(r.cx + Math.cos(a) * r.r, Math.abs(Math.sin(t * 4 + ph)) * .14, r.cz + Math.sin(a) * r.r);
        g.rotation.y = -a + (r.dir > 0 ? 0 : Math.PI);
        const k = Math.sin(t * 4 + ph);
        arms[0].rotation.x = -2.2 + k * .5; arms[1].rotation.x = -2.2 - k * .5;
        arms[0].rotation.z = -.4; arms[1].rotation.z = .4;
        legs[0].rotation.x = k * .4; legs[1].rotation.x = -k * .4;
        break;
      }
      default: // idle / chat
        arms[0].rotation.x = s * .08; arms[1].rotation.x = -s * .1 + (P.mode === 'chat' ? -.5 + Math.sin(t * 3 + ph) * .3 : 0);
        head.rotation.y = Math.sin(t * .6 + ph) * .35;
    }
  }
}

/* ------------------------------------------------------------------ world */
const anims = [];          // (t, T) => void
const pins = [];           // projected HTML labels
let offerCards = [], doors = [], hackTex = null;

function buildWorld() {
  // ground + outside path
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), M(C.ground));
  ground.rotation.x = -Math.PI / 2; ground.position.z = -30; ground.receiveShadow = true; scene.add(ground);
  box(5, .02, 22, 0xD6C9B8, 0, 0, 11);
  box(24, .04, 46, C.floor, 0, 0, -23);                       // interior floor
  box(3.2, .01, 46, C.maroonD, 0, .04, -23);                  // maroon runway

  // shell (no roof: it reads as a cutaway from above)
  const H = 6;
  box(.4, H, 46, C.wall, -12, 0, -23); box(.4, H, 46, C.wall, 12, 0, -23);
  box(9.5, 7, .4, C.wallOut, -7.25, 0, 0); box(9.5, 7, .4, C.wallOut, 7.25, 0, 0); box(5, 3, .4, C.wallOut, 0, 4, 0);
  box(7, H, .4, C.wall, -8.5, 0, -46); box(7, H, .4, C.wall, 8.5, 0, -46); box(10, 1.6, .4, C.wall, 0, 4.4, -46);
  // ceiling beams + amber strip lights
  for (let z = -4; z > -46; z -= 6) {
    box(24, .3, .3, C.woodD, 0, H - .3, z);
    const l = box(18, .05, .1, 0, 0, H - .38, z, scene, glow(C.amber)); l.castShadow = false;
  }

  // entrance: glass doors that slide open
  const gm = new THREE.MeshLambertMaterial({ color: C.glass, transparent: true, opacity: .45 });
  for (const s of [-1, 1]) {
    const d = box(2.5, 4, .12, 0, s * 1.25, 0, .35, scene, gm);
    d.castShadow = false; d.userData.x0 = s * 1.25; d.userData.s = s; doors.push(d);
    box(.08, 4, .14, C.ink, s * 2.5, 0, .35).userData.static = true;
  }
  const facade = makeTex((g, w, h) => {
    txt(g, 'NIAT', w / 2, h * .42, F(900, h * .62), '#991B1B', 'center', -h * .02);
    txt(g, 'INDUSTRY-READY FROM DAY ONE', w / 2, h * .86, F(700, h * .12), '#1E293B', 'center', h * .03);
  }, 1024, 256);
  plane(facade, 8, 2, 0, 5.55, .22);
  // entrance greenery + people chatting outside
  [[-8, 6], [-11, 11], [9, 5], [12, 10], [-14, 3], [15, 3], [-6, 15], [7, 16]].forEach(([x, z]) => tree(x, z, .9 + rnd() * .4));
  person(-3.6, 4.5, { ry: .6, mode: 'chat' }); person(-2.9, 5.3, { ry: -2.4 });
  person(3.4, 6.2, { ry: -.8, mode: 'chat' }); person(4.1, 5.4, { ry: 2.1 });

  // hanging signs over the aisle
  hangSign(-3.2, 'BUILD FLOOR', 'HANDS-ON FROM DAY ONE');
  hangSign(-9.2, '←  ROBOTICS     VR STUDIO  →');
  hangSign(-19.5, 'NO LECTURE HALLS.', 'ONLY BUILD ROOMS');
  hangSign(-27.2, '←  OFFER WALL     ARENA  →');

  buildRobotics();
  buildVR();
  buildStudio();
  buildOfferWall();
  buildArena();
  buildCourtyard();
}

function hangSign(z, l1, l2, w = 6.4) {
  const h = 1.3, grp = new THREE.Group();
  grp.position.set(0, 4.25, z);
  box(w, h, .12, C.maroon, 0, -h / 2, 0, grp).castShadow = false;
  for (const s of [-1, 1]) box(.04, 6 - 4.25 - h / 2, .04, C.ink, s * w * .38, h / 2, 0, grp).castShadow = false;
  const tex = makeTex((g, W, Hh) => {
    if (l2) {
      txt(g, l1, W / 2, Hh * .4, F(800, Hh * .36), '#ffffff', 'center', -Hh * .01);
      txt(g, l2, W / 2, Hh * .8, F(700, Hh * .13), '#FFB218', 'center', Hh * .04);
    } else txt(g, l1, W / 2, Hh * .52, F(800, Hh * .34), '#ffffff', 'center', 0);
  }, 1280, Math.round(1280 * h / w));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w * .96, h * .92), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  p.position.z = .07; grp.add(p);
  scene.add(grp);
}

function wallText(lines, x, y, z, ry, w, h, color = '#991B1B') {
  const tex = makeTex((g, W, Hh) => {
    const n = lines.length, lh = Hh / n;
    lines.forEach((l, i) => txt(g, l, ry > 0 ? 0 : W, lh * (i + .55), F(900, lh * .9), color, ry > 0 ? 'left' : 'right', -lh * .02));
  }, 1600, Math.round(1600 * h / w));
  return plane(tex, w, h, x, y, z, ry);
}

function bench(x, z, w = 2.6, d = 1.2, rot = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  box(w, .08, d, C.wood, 0, .86, 0, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(.07, .86, .07, C.ink, sx * (w / 2 - .1), 0, sz * (d / 2 - .1), g);
  return g;
}
function laptop(parent, x, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, .94, z); g.rotation.y = ry; parent.add(g);
  box(.42, .02, .3, C.steel, 0, 0, 0, g);
  const scr = box(.42, .28, .02, C.ink, 0, 0, -.15, g); scr.rotation.x = -.25;
  const s = box(.38, .22, .005, 0, 0, .03, -.135, g, glow(0x93C5FD)); s.rotation.x = -.25; s.castShadow = false;
}
function robotArm(parent, x, z, ph) {
  const base = cyl(.22, .14, C.ink, x, .94, z, 8, parent);
  const p1 = new THREE.Group(); p1.position.set(x, 1.08, z); parent.add(p1);
  box(.14, .6, .14, C.amber, 0, 0, 0, p1);
  const p2 = new THREE.Group(); p2.position.set(0, .6, 0); p1.add(p2);
  box(.11, .5, .11, C.amber, 0, 0, 0, p2);
  const p3 = new THREE.Group(); p3.position.set(0, .5, 0); p2.add(p3);
  box(.2, .06, .06, C.ink, 0, 0, 0, p3);
  box(.04, .12, .06, C.ink, -.08, -.1, 0, p3); box(.04, .12, .06, C.ink, .08, -.1, 0, p3);
  anims.push(t => {
    p1.rotation.y = Math.sin(t * .7 + ph) * 1.3;
    p2.rotation.z = .5 + Math.sin(t * 1.1 + ph) * .55;
    p3.rotation.z = .9 + Math.sin(t * 1.7 + ph) * .4;
  });
  return base;
}

function buildRobotics() {
  box(9.4, .015, 13, 0xD3C6B6, -6.9, .045, -11.5);
  const tables = [[-6.8, -7.6], [-6.8, -12.4], [-6.8, -17]];
  tables.forEach(([x, z], i) => {
    const b = bench(x, z);
    robotArm(b, -.5, 0, i * 2);
    laptop(b, .7, .1, .2);
  });
  // teams at each bench
  const P1 = person(-6.2, -11.4, { ry: Math.PI, mode: 'build', shirt: C.maroon });
  person(-7.6, -11.5, { ry: Math.PI * .85, mode: 'build' });
  person(-5.1, -12.6, { ry: -Math.PI / 2, mode: 'type' });
  person(-7.2, -13.4, { ry: 0, mode: 'chat' });
  person(-6.5, -6.6, { ry: Math.PI, mode: 'type' }); person(-5.2, -7.8, { ry: -Math.PI / 2, mode: 'build' });
  person(-7.4, -16, { ry: Math.PI, mode: 'build' }); person(-6, -18, { ry: 0, mode: 'type' });
  pins.push({ text: 'Robotics club · <b>1st year</b>', obj: P1.g, dy: 2.35, t0: 4.15, t1: 5.85 });

  // rover circling on the floor
  const rover = new THREE.Group(); scene.add(rover);
  box(.7, .28, .9, C.maroon, 0, .12, 0, rover);
  box(.3, .12, .3, 0, 0, .4, .15, rover, glow(C.amber));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = cyl(.13, .1, C.ink, sx * .4, .06, sz * .3, 8, rover); w.rotation.z = Math.PI / 2; }
  anims.push(t => { const a = t * .6; rover.position.set(-9.6 + Math.cos(a) * 1.1, 0, -10.2 + Math.sin(a) * 1.6); rover.rotation.y = -a; });

  // humanoid robot on a stand, mid-assembly
  box(1.2, .4, 1.2, C.ink, -10.3, 0, -14.6);
  const hb = new THREE.Group(); hb.position.set(-10.3, .4, -14.6); hb.rotation.y = Math.PI / 2; scene.add(hb);
  box(.18, .7, .2, C.steel, -.14, 0, 0, hb); box(.18, .7, .2, C.steel, .14, 0, 0, hb);
  box(.62, .75, .36, C.steel, 0, .7, 0, hb);
  box(.3, .2, .02, 0, 0, 1.0, .19, hb, glow(C.amber));
  const hh = new THREE.Group(); hh.position.y = 1.5; hb.add(hh);
  box(.38, .34, .34, C.steel, 0, 0, 0, hh);
  box(.08, .05, .02, 0, -.08, .18, .18, hh, glow(0x38BDF8)); box(.08, .05, .02, 0, .08, .18, .18, hh, glow(0x38BDF8));
  box(.14, .6, .14, C.steel, -.42, .78, 0, hb);
  anims.push(t => { hh.rotation.y = Math.sin(t * .8) * .6; });

  // parts shelf on the wall
  for (let i = 0; i < 4; i++) {
    box(.5, .04, 4, C.woodD, -11.5, .6 + i * .75, -6.5);
    for (let k = 0; k < 5; k++) box(.36, .3, .6, pick([C.amber, C.maroon, C.slate, 0xF8FAFC]), -11.5, .64 + i * .75, -8.1 + k * .8);
  }
  wallText(['BUILT BY', '1ST YEARS.'], -11.78, 4.3, -12.4, Math.PI / 2, 5.4, 2);
}

function buildVR() {
  box(9.4, .015, 13, 0xD8CBBB, 6.9, .045, -11.5);
  const pads = [[5.2, -7.6], [8.4, -8.6], [5.6, -11.8], [8.8, -12.8], [6.2, -16.2]];
  pads.forEach(([x, z], i) => {
    const pad = box(1.8, .04, 1.8, i % 2 ? C.amber : C.maroon, x, .05, z);
    pad.material = new THREE.MeshLambertMaterial({ color: i % 2 ? C.amber : C.maroon, emissive: i % 2 ? 0x664400 : 0x330505 });
    const P = person(x, z, { vr: true, mode: 'vr', ry: -Math.PI / 2 + (rnd() - .5) });
    if (i === 2) pins.push({ text: 'Playtesting <b>their own game</b>', obj: P.g, dy: 2.4, t0: 6.35, t1: 7.65 });
  });
  // bystanders + dev station
  const b = bench(10.2, -16.8, 2.2, 1, 0);
  laptop(b, -.4, 0, 0); laptop(b, .5, 0, 0);
  person(10.6, -15.8, { ry: Math.PI, mode: 'type' }); person(9.6, -15.8, { ry: Math.PI, mode: 'type' });
  person(10.2, -9.6, { ry: -Math.PI / 2 - .3, mode: 'chat' });

  // game screen on the right wall
  const tex = makeTex((g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1E293B'); gr.addColorStop(1, '#7F1D1D');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#FFB218'; g.beginPath(); g.arc(w * .75, h * .3, h * .1, 0, 7); g.fill();
    g.fillStyle = '#450A0A';
    g.beginPath(); g.moveTo(0, h); [[.1, .55], [.25, .7], [.42, .45], [.6, .68], [.78, .5], [1, .62], [1, 1]].forEach(([a, b2]) => g.lineTo(a * w, b2 * h)); g.fill();
    g.fillStyle = '#FEF7F1'; for (let i = 0; i < 6; i++) g.fillRect(w * (.1 + i * .14), h * .8, w * .05, h * .05);
    g.fillStyle = '#16A34A'; g.fillRect(w * .3, h * .72, w * .04, h * .08);
    txt(g, 'BUILT BY 2ND YEARS', w * .05, h * .1, F(700, h * .07), '#FFB218', 'left', h * .01);
  }, 1024, 512);
  box(.2, 3.1, 5.8, C.ink, 11.7, 1.2, -13.6);
  plane(tex, 5.5, 2.8, 11.58, 2.75, -13.6, -Math.PI / 2);
  wallText(['PLAY IT.', 'THEN BUILD IT.'], 11.78, 4.75, -7.8, -Math.PI / 2, 6, 1.5);
}

function buildStudio() {
  // pods: round tables, no rows of desks
  [[-6.4, -21.6], [-8.8, -25]].forEach(([x, z], i) => {
    cyl(1.15, .07, C.wood, x, .86, z, 8);
    cyl(.1, .86, C.ink, x, 0, z, 6);
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + i * .4;
      laptop(g, Math.cos(a) * .7, Math.sin(a) * .7, -a - Math.PI / 2);
      person(x + Math.cos(a) * 1.45, z + Math.sin(a) * 1.45, { ry: -a - Math.PI / 2, mode: k === 3 ? 'chat' : 'type' });
    }
  });
  // mentor walking the floor
  const m = person(-3.6, -23, { shirt: C.ink, mode: 'chat' });
  anims.push(t => { m.g.position.z = -23 + Math.sin(t * .35) * 2.2; m.g.rotation.y = Math.cos(t * .35) > 0 ? 0 : Math.PI; });
  // whiteboard
  const wb = makeTex((g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    txt(g, 'DEMO DAY · FRIDAY', w * .06, h * .16, F(800, h * .12), '#991B1B', 'left');
    g.strokeStyle = '#1E293B'; g.lineWidth = 6;
    [[.08, .45, .3, .25], [.45, .45, .25, .25]].forEach(([a, b, c, d]) => g.strokeRect(a * w, b * h, c * w, d * h));
    g.beginPath(); g.moveTo(.38 * w, .57 * h); g.lineTo(.45 * w, .57 * h); g.stroke();
    txt(g, 'sensor → model → API', w * .08, h * .85, F(500, h * .07), '#475569', 'left');
  }, 1024, 600);
  box(.08, 1.6, .08, C.ink, -10.5, 0, -20.6); box(.08, 1.6, .08, C.ink, -10.5, 0, -23.2);
  plane(wb, 2.6, 1.5, -10.45, 2.1, -21.9, Math.PI / 2);
  wallText(['SHIP SOMETHING', 'EVERY WEEK.'], -11.78, 4.6, -23.2, Math.PI / 2, 6, 1.5);
  // lounge on the right with bean bags
  [[6, -21], [7.4, -22.4], [8.8, -21.2], [9.4, -24]].forEach(([x, z], i) => {
    const bb = new THREE.Mesh(new THREE.SphereGeometry(.55, 6, 4), M([C.maroon, C.amber, C.slate, C.maroonD][i]));
    bb.scale.y = .6; bb.position.set(x, .33, z); bb.castShadow = true; scene.add(bb);
  });
  person(7.3, -20.6, { ry: Math.PI, mode: 'chat' }); person(8.2, -23.4, { ry: .3 });
}

function buildOfferWall() {
  const companies = ['Pavaman Aviation', 'Digantara', 'Decentro', 'Shopflo', 'Blurgs AI', 'Kushi Baby', 'Mage Data', 'Fresh Bus',
    'Neurosensum', 'Platform Commons', 'Wendor', 'Indrones', 'Capserv', '2care.ai', 'Param AI', 'Donatekart', 'Saleassist', 'Zudu.Ai'];
  const title = makeTex((g, w, h) => {
    txt(g, 'THE OFFER WALL', 0, h * .38, F(900, h * .55), '#991B1B', 'left', -h * .01);
    txt(g, 'WHERE NIATIANS PIN THEIR INTERNSHIPS', 0, h * .86, F(700, h * .16), '#475569', 'left', h * .04);
  }, 1600, 280);
  plane(title, 8.4, 1.47, -11.78, 5.05, -33.9, Math.PI / 2);
  box(.12, 3.8, 11, C.ink, -11.84, .6, -34);
  companies.forEach((name, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    const tex = makeTex((g, w, h) => {
      g.fillStyle = '#FEF7F1'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#991B1B'; g.fillRect(0, 0, w, h * .08);
      txt(g, 'NIATIAN INTERN', w * .08, h * .3, F(700, h * .1), '#991B1B', 'left', h * .02);
      const fs = name.length > 12 ? h * .17 : h * .22;
      txt(g, name, w * .08, h * .58, F(800, fs), '#1E293B', 'left', -1);
      g.fillStyle = '#16A34A'; g.beginPath(); g.arc(w * .1, h * .84, h * .045, 0, 7); g.fill();
      txt(g, 'Paid internship', w * .16, h * .84, F(500, h * .09), '#475569', 'left');
    }, 512, 340);
    const m = plane(tex, 1.6, 1.06, -11.7, 1.35 + (2 - row) * 1.15, -34 - (col - 2.5) * 1.78, Math.PI / 2);
    m.material.color.set(0x777777);
    offerCards.push(m);
  });
  const P = person(-9.6, -34.6, { ry: -Math.PI / 2, mode: 'cheer', shirt: C.amber });
  person(-9, -32.4, { ry: -Math.PI / 2 - .4, mode: 'chat' }); person(-8.6, -36.6, { ry: -Math.PI / 2 + .5 });
  pins.push({ text: 'Just signed · <b>SDE Intern</b>', obj: P.g, dy: 2.4, t0: 8.7, t1: 10 });
}

function buildArena() {
  box(9.4, .015, 15, 0xD3C6B6, 6.9, .045, -35);
  // live screen
  hackTex = makeTex(drawHack, 1280, 560);
  box(.2, 3.9, 8.4, C.ink, 11.7, 1.1, -34.4);
  plane(hackTex, 8, 3.5, 11.58, 3.05, -34.4, -Math.PI / 2);
  // team tables
  [[6.4, -30.6], [6.4, -34.6], [6.4, -38.6]].forEach(([x, z], i) => {
    const b = bench(x, z, 2.4, 1.1, Math.PI / 2);
    laptop(b, -.6, 0, Math.PI); laptop(b, .6, 0, Math.PI); laptop(b, 0, 0, 0);
    person(x - 1.1, z - .5, { ry: Math.PI / 2, mode: 'type' });
    person(x - 1.1, z + .5, { ry: Math.PI / 2, mode: i === 1 ? 'cheer' : 'type' });
    person(x + 1.1, z, { ry: -Math.PI / 2, mode: 'type' });
  });
  // podium + trophy
  box(1.4, .6, 1, C.ink, 9.6, 0, -40.8); box(.4, .12, .4, C.amber, 9.6, .6, -40.8);
  box(.2, .5, .2, C.amber, 9.6, .72, -40.8); box(.5, .14, .2, C.amber, 9.6, 1.2, -40.8);
  const P = people.find(q => q.mode === 'cheer' && q.g.position.x > 4);
  pins.push({ text: 'Hour 19 · <b>still shipping</b>', obj: P.g, dy: 2.4, t0: 10.85, t1: 12 });
}
function drawHack(g, w, h) {
  g.fillStyle = '#1E293B'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#991B1B'; g.fillRect(0, 0, w, h * .2);
  txt(g, '24-HR HACKATHON · LIVE', w * .04, h * .1, F(800, h * .1), '#ffffff', 'left', h * .01);
  g.fillStyle = '#16A34A'; g.beginPath(); g.arc(w * .94, h * .1, h * .035, 0, 7); g.fill();
  const s = Math.floor(performance.now() / 1000), left = 5 * 3600 - (s % (5 * 3600));
  const hh = String(Math.floor(left / 3600)).padStart(2, '0'), mm = String(Math.floor(left / 60) % 60).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
  txt(g, `${hh}:${mm}:${ss}`, w / 2, h * .55, F(800, h * .38), '#FFB218', 'center', h * .01);
  txt(g, 'LEFT TO SHIP  ·  42 TEAMS  ·  1 STAGE', w / 2, h * .86, F(600, h * .07), '#CBD5E1', 'center', h * .02);
}

function buildCourtyard() {
  box(40, .02, 20, 0xE4D8C8, 0, 0, -56);
  // stage
  box(12, .8, 5, C.woodD, 0, 0, -61);
  for (const s of [-1, 1]) box(.3, 5, .3, C.ink, s * 5.8, .8, -62.8);
  box(12, .4, .4, C.ink, 0, 5.8, -62.8);
  const banner = makeTex((g, w, h) => {
    g.fillStyle = '#991B1B'; g.fillRect(0, 0, w, h);
    txt(g, 'DANDIYA NIGHT', w / 2, h * .45, F(900, h * .42), '#FFB218', 'center', h * .01);
    txt(g, 'LIVE STAGE · FOOD · MUSIC', w / 2, h * .82, F(700, h * .12), '#ffffff', 'center', h * .04);
  }, 1280, 320);
  plane(banner, 10, 2.5, 0, 4.4, -62.6);
  // stage lights
  const lamps = [];
  for (let i = 0; i < 6; i++) { const l = box(.35, .35, .35, 0, -4.4 + i * 1.75, 5.4, -62.6, scene, new THREE.MeshBasicMaterial({ color: C.amber })); lamps.push(l); }
  anims.push(t => lamps.forEach((l, i) => l.material.color.setHSL(((t * .15 + i * .17) % 1), .85, .6)));
  // band on stage
  person(-2, -60.5, { mode: 'cheer', shirt: C.ink }); person(2, -60.5, { mode: 'cheer', shirt: C.amber });
  // dandiya rings (two concentric circles, opposite directions)
  for (let i = 0; i < 10; i++) person(0, 0, { mode: 'dance', ring: { cx: 0, cz: -53, r: 3.1, a: i * Math.PI / 5, dir: 1 }, sticks: C.amber, shirt: pick([C.maroon, C.amber, 0xEC4899, 0x16A34A, 0x3B82F6]) });
  for (let i = 0; i < 6; i++) {
    const P = person(0, 0, { mode: 'dance', ring: { cx: 0, cz: -53, r: 1.6, a: i * Math.PI / 3, dir: -1 }, sticks: C.maroon, shirt: pick([C.maroon, C.amber, 0xEC4899, 0x3B82F6]) });
    P.ring.a = -P.ring.a; const r = P.ring; P.mode = 'dance';
    // inner ring goes the other way
    const base = r.a; Object.defineProperty(r, 'a', { get: () => base - performance.now() / 1000 * .9 });
  }
  pins.push({ text: 'Dandiya night · <b>every Navratri</b>', obj: people[people.length - 9].g, dy: 2.5, t0: 12.45, t1: 13.3 });
  // string lights
  for (const z of [-49, -51.5, -54]) {
    for (let i = 0; i <= 20; i++) {
      const x = -10 + i; const y = 4.4 - Math.sin(i / 20 * Math.PI) * .7;
      const b = box(.12, .12, .12, 0, x, y, z, scene, glow(i % 3 ? C.amber : 0xFDE68A)); b.castShadow = false;
    }
  }
  for (const s of [-1, 1]) for (const z of [-49, -51.5, -54]) box(.12, 4.5, .12, C.ink, s * 10.1, 0, z);
  // basketball hoop + trees
  box(.15, 3.2, .15, C.ink, 14, 0, -52); box(1.2, .8, .06, 0xffffff, 13.4, 3.0, -52).rotation.y = Math.PI / 2;
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(.25, .03, 4, 10), M(0xC2410C)); hoop.rotation.x = Math.PI / 2; hoop.position.set(13, 3.05, -52); scene.add(hoop);
  [[-16, -50], [-17, -57], [-14, -64], [16, -58], [17, -64], [-8, -68], [8, -69], [0, -71]].forEach(([x, z]) => tree(x, z, 1 + rnd() * .5));
}

/* ------------------------------------------------------------------ camera path
   Segments: each continues from the previous end. [tEnd, ease, [positions], [look targets]] */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const START = { p: V(0, 1.7, 17), l: V(0, 3, 0) };
const PATH = [
  [3.4,  easeIO, [V(0, 1.7, 7), V(0, 1.75, -4), V(0, 1.8, -14)], [V(0, 2.2, -12), V(0, 1.9, -24), V(-3, 1.7, -22)]],   // walk in, fly down the aisle
  [4.4,  easeIO, [V(1.4, 2.6, -12.6)], [V(-8, 1.2, -12.2)]],                                                          // turn left: robotics
  [5.6,  flat,   [V(1.1, 2.55, -12.1)], [V(-8, 1.2, -11.8)]],                                                       // hold
  [6.6,  easeIO, [V(-1.2, 2.5, -12.6)], [V(8, 1.3, -12)]],                                                            // pan right: VR
  [7.4,  flat,   [V(-.9, 2.45, -12.2)], [V(8, 1.3, -11.7)]],                                                         // hold
  [8.6,  easeIO, [V(1, 1.85, -22), V(-1.6, 2, -33)], [V(0, 1.8, -34), V(-11.8, 2.6, -34)]],                       // on to the offer wall
  [10,   flat,   [V(-1.9, 2, -33.5)], [V(-11.8, 2.6, -34.2)]],                                                       // hold
  [11,   easeIO, [V(-1.6, 2.8, -35.4)], [V(11.5, 2.2, -34.4)]],                                                       // turn right: arena
  [11.8, flat,   [V(-1.3, 2.75, -35.1)], [V(11.5, 2.2, -34)]],                                                         // hold
  [12.6, easeIO, [V(.6, 2.6, -41), V(0, 3.7, -43.6)], [V(2, 1.8, -50), V(0, 1.3, -57)]],                         // through to the courtyard
  [13.2, flat,   [V(0, 3.8, -44.2)], [V(0, 1.3, -57)]],                                                             // hold
  [14.4, easeIO, [V(0, 12, -40), V(20, 44, 6)], [V(0, 1, -44), V(0, 0, -30)]],                                   // rise to the overhead cutaway
  [TMAX, flat,   [V(15, 46, 9)], [V(0, 0, -30)]]                                                                     // slow drift
];
const SEGS = []; {
  let t0 = 0, p0 = START.p, l0 = START.l;
  for (const [t1, e, ps, ls] of PATH) {
    const pc = new THREE.CatmullRomCurve3([p0, ...ps], false, 'centripetal');
    const lc = new THREE.CatmullRomCurve3([l0, ...ls], false, 'centripetal');
    SEGS.push({ t0, t1, e, pc, lc });
    t0 = t1; p0 = ps[ps.length - 1]; l0 = ls[ls.length - 1];
  }
}
const _p = V(0, 0, 0), _l = V(0, 0, 0);
function updateCamera(T) {
  const s = SEGS.find(s => T <= s.t1) || SEGS[SEGS.length - 1];
  const u = s.e(lin(T, s.t0, s.t1));
  s.pc.getPoint(u, _p); s.lc.getPoint(u, _l);
  // overhead: pull back further on tall screens so the whole floor fits
  const w = lin(T, 13.2, 14.4), extra = Math.max(0, .8 / camera.aspect - 1);
  if (w > 0 && extra > 0) _p.sub(_l).multiplyScalar(1 + w * extra).add(_l);
  scene.fog.near = mix(45, 95, w); scene.fog.far = mix(130, 240, w);
  camera.position.copy(_p);
  camera.lookAt(_l);
}

/* ------------------------------------------------------------------ world states driven by T */
function updateWorld(t, T) {
  const open = easeIO(lin(T, .25, 1.1));
  doors.forEach(d => { d.position.x = d.userData.x0 + d.userData.s * open * 2.45; });
  const n = offerCards.length;
  offerCards.forEach((m, i) => {
    const k = lin(T, 8.0 + i * (1.5 / n), 8.0 + i * (1.5 / n) + .25);
    m.material.color.setScalar(mix(.47, 1, k));
  });
  animPeople(t);
  for (const a of anims) a(t, T);
}
let lastHack = -1;
function tickHack() {
  const s = Math.floor(performance.now() / 1000);
  if (s === lastHack || !hackTex) return;
  lastHack = s;
  const { g, w, h } = hackTex.userData; drawHack(g, w, h); hackTex.needsUpdate = true;
}

/* ------------------------------------------------------------------ UI beats */
const el = {
  hero: $('#hero'), proof: $('#proof'), zRobo: $('#zRobo'), zVR: $('#zVR'), zHack: $('#zHack'), zFest: $('#zFest'),
  offers: $('#offers'), cards: [...document.querySelectorAll('.offer')],
  s1: $('#s1'), s2: $('#s2'), over: $('#over'), arrows: $('#arrows'), dots: [...document.querySelectorAll('#dots i')], dotsWrap: $('#dots'),
  hud: $('#hud'), rail: $('#rail'), pins: $('#pins')
};
let slideManual = null, slideMix = 0;
$('#next').onclick = () => { slideManual = 1; };
$('#prev').onclick = () => { slideManual = 0; };

function zone(node, T, a, b, c, d, side) {
  const zIn = easeOut(lin(T, a, b)), zOut = lin(T, c, d), op = zIn * (1 - zOut);
  const dir = side === 'L' ? 1 : -1;
  show(node, op, `translateX(${dir * -zOut * 120}px) perspective(1000px) rotateY(${dir * 14}deg) scale(${.94 + .06 * zIn})`, (1 - zIn) * 10 + zOut * 12);
  node.style.pointerEvents = op > .5 ? 'auto' : 'none';
  if (op < .5) node.classList.remove('open');
}

function updateBeats(T) {
  // hero
  const hOut = easeIn(lin(T, .45, 1.2));
  show(el.hero, 1 - hOut, `translateY(${-hOut * 40}px)`, hOut * 8);
  el.hero.style.pointerEvents = hOut < .5 ? 'auto' : 'none';
  // proof bar
  const pIn = easeOut(lin(T, 1.5, 2.0)), pOut = lin(T, 3.1, 3.5);
  show(el.proof, pIn * (1 - pOut), `translateX(-50%) translateY(${(1 - pIn) * -16 - pOut * 20}px)`, (1 - pIn) * 8 + pOut * 8);
  // zone cards
  zone(el.zRobo, T, 4.1, 4.5, 5.5, 5.9, 'L');
  zone(el.zVR, T, 6.4, 6.8, 7.3, 7.65, 'R');
  zone(el.zHack, T, 10.8, 11.2, 11.65, 12.0, 'L');
  zone(el.zFest, T, 12.4, 12.75, 13.1, 13.4, 'R');
  // offer fan
  const oOut = easeIn(lin(T, 9.9, 10.35));
  el.offers.style.opacity = 1; el.offers.style.visibility = T > 8.3 && T < 10.4 ? 'visible' : 'hidden';
  el.offers.style.transform = `translate(${oOut * 40}px, ${oOut * 60}px) scale(${1 - oOut * .4})`;
  [8.4, 8.6, 8.95].forEach((t0, i) => {
    const k = easeOut(lin(T, t0, t0 + .3)), sc = [.8, .9, 1][i];
    show(el.cards[i], k * (1 - lin(T, 10, 10.35)), `perspective(1200px) rotateY(16deg) translateY(${(1 - k) * 30}px) scale(${sc})`, (1 - k) * 12);
  });
  const live = T > 8.9 && T < 9.9;
  el.offers.style.pointerEvents = live ? 'auto' : 'none';
  if (!live) el.cards.forEach(c => c.classList.remove('lift'));
  // overview slides
  const oIn = easeOut(lin(T, 14.2, 14.6)), autoSlide = lin(T, 15.0, 15.4);
  if (T < 14.9) slideManual = null;
  const goal = slideManual ?? autoSlide;
  slideMix += (goal - slideMix) * (slideManual === null ? 1 : .12);
  const sm = slideMix;
  el.over.style.setProperty('--scrim', oIn);
  show(el.s1, oIn * (1 - sm), `translateY(-50%) scale(${1.25 - .25 * oIn})`, (1 - oIn) * 14 + sm * 10);
  show(el.s2, oIn * sm, 'translateY(-50%)', (1 - sm) * 10);
  el.s1.style.pointerEvents = oIn * (1 - sm) > .5 ? 'auto' : 'none';
  el.s2.style.pointerEvents = oIn * sm > .5 ? 'auto' : 'none';
  const aOp = lin(T, 14.75, 15.0);
  el.arrows.style.opacity = aOp; el.arrows.style.pointerEvents = aOp > .5 ? 'auto' : 'none';
  el.arrows.querySelectorAll('button').forEach(b => b.style.pointerEvents = aOp > .5 ? 'auto' : 'none');
  el.dotsWrap.style.opacity = oIn;
  el.dots[0].classList.toggle('on', sm < .5); el.dots[1].classList.toggle('on', sm >= .5);
}

// hover behaviours
document.querySelectorAll('.zone').forEach(z => {
  z.addEventListener('mouseenter', () => z.classList.add('open'));
  z.addEventListener('mouseleave', () => z.classList.remove('open'));
  z.addEventListener('click', () => z.classList.toggle('open'));
});
el.cards.forEach(c => {
  c.addEventListener('mouseenter', () => c.classList.add('lift'));
  c.addEventListener('mouseleave', () => c.classList.remove('lift'));
});

/* ------------------------------------------------------------------ projected pins */
const _v = V(0, 0, 0);
function updatePins(T) {
  const W = innerWidth, H = innerHeight;
  for (const p of pins) {
    const op = easeOut(lin(T, p.t0, p.t0 + .3)) * (1 - lin(T, p.t1 - .3, p.t1));
    if (op < .01) { p.el.style.opacity = 0; continue; }
    p.obj.getWorldPosition(_v); _v.y += p.dy; _v.project(camera);
    if (_v.z > 1) { p.el.style.opacity = 0; continue; }
    const x = (_v.x * .5 + .5) * W, y = (-_v.y * .5 + .5) * H;
    p.el.style.opacity = op;
    p.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, calc(-100% - 18px)) scale(${.9 + .1 * op})`;
  }
}

/* ------------------------------------------------------------------ chapter rail + hud */
CHAPTERS.forEach(([name, t]) => {
  const b = document.createElement('button');
  b.innerHTML = `<span>${name}</span><i></i>`;
  b.onclick = () => scrollTo({ top: t / TMAX * (document.documentElement.scrollHeight - innerHeight), behavior: 'smooth' });
  el.rail.appendChild(b);
});
const railBtns = [...el.rail.children];
addEventListener('keydown', e => { if (e.key === 'd' || e.key === 'D') document.body.classList.toggle('nodebug'); });

/* ------------------------------------------------------------------ loop */
let target = 0, p = 0, last = performance.now(), fpsAcc = 0, fpsN = 0, fps = 0;
const readScroll = () => { target = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)); };
addEventListener('scroll', readScroll, { passive: true });

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = camera.aspect < .8 ? 70 : camera.aspect < 1.2 ? 62 : 55;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  p = RM ? target : p + (target - p) * (1 - Math.exp(-dt * 7));
  if (Math.abs(target - p) < 1e-5) p = target;
  const T = p * TMAX, t = now / 1000;
  updateCamera(T);
  updateWorld(RM ? 0 : t, T);
  tickHack();
  updateBeats(T);
  updatePins(T);
  renderer.render(scene, camera);
  // hud
  fpsAcc += dt; fpsN++; if (fpsAcc > .5) { fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  let ci = 0; CHAPTERS.forEach(([, ct], i) => { if (T >= ct - .9) ci = i; });
  railBtns.forEach((b, i) => b.classList.toggle('on', i === ci));
  el.hud.textContent = `T ${T.toFixed(2)} / ${TMAX} · ${CHAPTERS[ci][0]} · ${fps} fps · D hides`;
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ boot */
const fontsReady = Promise.race([
  Promise.all([document.fonts.load(F(800, 40)), document.fonts.load(F(600, 40))]),
  new Promise(r => setTimeout(r, 1500))
]);
fontsReady.then(() => {
  buildWorld();
  pins.forEach(pn => { pn.el = document.createElement('div'); pn.el.className = 'pin'; pn.el.innerHTML = pn.text; el.pins.appendChild(pn.el); });
  resize(); readScroll(); p = target;
  requestAnimationFrame(frame);
});
})();
