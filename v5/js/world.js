/* World: one continuous flight in three sets, driven by story time t (0..10).
   Set A, the rooftop (t 0-3): five first-years launch the drone they built.
   Set B, over India (t 3-6): a night map of light, 35+ campus cities glowing.
   Set C, the climb (t 6-10): the drone spirals up a tower of light, year by year, to sunrise.
   The rooftop part below came from v2's hero:
   Everything is a pure function of scroll progress p (0..1), so scrolling back rewinds the flight.
   0.00-0.15  wide shot, drone on the pad, the pilot checks the controller
   0.15-0.30  props spin up, the drone lifts to eye level, everyone looks up
   0.30-0.70  climb: the camera rises with it, the crew cheers below, the city opens up
   0.70-0.90  the camera swings round and dives into the drone's lens
   0.90-1.00  the lens feed becomes the site (HUD handled in site.js) */
(() => {
'use strict';
const T = window.THREE;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new T.Vector3(x, y, z);

const World = {
  t: 0, ts: 0, ready: false, active: true, mouse: { x: 0, y: 0, sx: 0, sy: 0 },
  telemetry: { alt: 0, spd: 0, rpm: 0 }, labels: [], set: 'A',
};
window.World = World;
const Hero = World;

/* ---------- textures drawn on canvas (no image files) ---------- */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}
function noise(g, w, h, n, a, b) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = Math.random() < .5 ? a : b;
    g.globalAlpha = Math.random() * .08;
    const s = Math.random() * 3 + .5; g.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
  g.globalAlpha = 1;
}
const roofTex = () => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#6d6460'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 60000, '#000', '#fff');
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2;               // slab joints
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 8); g.lineTo(w, i * h / 8); g.stroke(); }
  const cx = w / 2, cy = h / 2;                                    // landing pad
  g.fillStyle = '#5a1414'; g.beginPath(); g.arc(cx, cy, 150, 0, 7); g.fill();
  g.strokeStyle = '#FFB218'; g.lineWidth = 9; g.beginPath(); g.arc(cx, cy, 138, 0, 7); g.stroke();
  g.setLineDash([22, 16]); g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 175, 0, 7); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#f3e9dc'; g.font = '700 64px "Space Grotesk", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('NIAT', cx, cy + 4);
  g.font = '500 18px "JetBrains Mono", monospace'; g.fillStyle = '#FFB218';
  g.fillText('PAD 01', cx, cy + 62);
  noise(g, w, h, 20000, '#000', '#fff');
});
const windowsTex = () => canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#120a0c'; g.fillRect(0, 0, w, h);
  for (let y = 10; y < h; y += 22) for (let x = 8; x < w; x += 20) {
    const r = Math.random();
    if (r < .38) { g.fillStyle = r < .1 ? '#ffd28a' : r < .25 ? '#ffb45c' : '#f7e3c4'; g.globalAlpha = .5 + Math.random() * .5; g.fillRect(x, y, 12, 13); }
  }
  g.globalAlpha = 1;
});

/* ---------- the drone ---------- */
function makeDrone() {
  const g = new T.Group();
  const carbon = new T.MeshStandardMaterial({ color: 0x1c1a1d, roughness: .42, metalness: .35 });
  const shell = new T.MeshPhysicalMaterial({ color: 0x991B1B, roughness: .3, metalness: .1, clearcoat: 1, clearcoatRoughness: .12 });
  const metal = new T.MeshStandardMaterial({ color: 0xc9c3bd, roughness: .28, metalness: 1 });
  const amber = new T.MeshBasicMaterial({ color: 0xFFB218 });
  const red = new T.MeshBasicMaterial({ color: 0xff3b30 });
  const add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };

  add(new T.BoxGeometry(.2, .06, .34), carbon, 0, 0, 0);
  const top = add(new T.SphereGeometry(.15, 40, 20), shell, 0, .03, 0); top.scale.set(.95, .3, 1.3);
  add(new T.BoxGeometry(.12, .02, .08), new T.MeshStandardMaterial({ color: 0x2a2629, roughness: .6 }), 0, .075, -.06); // battery
  const props = [], discs = [];
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz], i) => {
    const x = sx * .27, z = sz * .25;
    const arm = add(new T.CylinderGeometry(.012, .016, Math.hypot(x, z), 12), carbon, x / 2, .005, z / 2);
    arm.rotation.z = Math.PI / 2; arm.rotation.y = -Math.atan2(z, x);
    add(new T.CylinderGeometry(.032, .036, .05, 24), metal, x, .03, z);
    add(new T.SphereGeometry(.011, 10, 8), sz > 0 ? amber : red, x, -.004, z + sz * .03);
    const pg = new T.Group(); pg.position.set(x, .062, z); g.add(pg);
    const bladeMat = new T.MeshStandardMaterial({ color: 0x2d2a2e, roughness: .5 });
    for (let b = 0; b < 2; b++) {
      const bl = new T.Mesh(new T.BoxGeometry(.25, .004, .026), bladeMat);
      bl.rotation.y = b * Math.PI; bl.position.x = (b ? -1 : 1) * .0; bl.rotation.x = .12 * (b ? -1 : 1);
      bl.castShadow = true; pg.add(bl);
    }
    pg.userData.dir = (i === 0 || i === 3) ? 1 : -1;
    props.push(pg);
    const disc = new T.Mesh(new T.CircleGeometry(.135, 40), new T.MeshBasicMaterial({ color: 0xd8cfc6, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
    disc.rotation.x = -Math.PI / 2; disc.position.set(x, .064, z); g.add(disc); discs.push(disc);
  });
  // camera gimbal at the front
  add(new T.SphereGeometry(.042, 24, 16), carbon, 0, -.045, .17);
  const lens = add(new T.CircleGeometry(.026, 32), new T.MeshPhysicalMaterial({ color: 0x0b1020, roughness: .05, metalness: .2, clearcoat: 1 }), 0, -.045, .2125);
  const ring = add(new T.TorusGeometry(.028, .004, 8, 32), amber, 0, -.045, .212);
  ring.castShadow = false;
  // skids
  for (const sx of [-1, 1]) {
    const leg = add(new T.CylinderGeometry(.006, .006, .3, 8), carbon, sx * .085, -.09, 0); leg.rotation.x = Math.PI / 2;
    for (const sz of [-1, 1]) { const l = add(new T.CylinderGeometry(.006, .006, .07, 8), carbon, sx * .085, -.06, sz * .1); l.rotation.z = sx * .3; }
  }
  const glow = new T.PointLight(0xFFB218, 0, 3.5, 2); glow.position.set(0, -.15, 0); g.add(glow);
  g.scale.setScalar(1.7);
  g.userData = { props, discs, lens, glow };
  return g;
}

/* ---------- scene ---------- */
let renderer, scene, cam, drone, people = [], pilot, clock, canvas, sun, roofMat;
const CREW = [
  { name: 'Male_Adult_04', a: -2.35, r: 2.3, idle: 'phone', pilot: true },
  { name: 'Female_Adult_07', a: -1.2, r: 2.15, idle: 'talk' },
  { name: 'Male_Adult_09', a: -.35, r: 2.4, idle: 'look' },
  { name: 'Female_Adult_12', a: .55, r: 2.25, idle: 'idle' },
  { name: 'Male_Adult_06', a: 2.65, r: 2.3, idle: 'nod' },
];
const CHEER = ['phone', 'cheer', 'clap', 'cheer', 'clap'];

function buildScene() {
  scene = new T.Scene();
  const horizon = new T.Color(0xf0a36a), fogC = new T.Color(0x6d3a3a);
  scene.fog = new T.FogExp2(fogC, .012);
  // sky dome
  const sky = new T.Mesh(new T.SphereGeometry(400, 48, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new T.Color(0x2a0b10) }, mid: { value: new T.Color(0x6b1f24) }, hor: { value: horizon }, sunDir: { value: V(-.55, .08, -.83).normalize() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top, mid, hor, sunDir; varying vec3 vP;
      void main(){ vec3 n = normalize(vP); float h = n.y; vec3 c = mix(hor, mid, smoothstep(-.02, .18, h)); c = mix(c, top, smoothstep(.18, .65, h));
        float s = max(dot(n, sunDir), 0.); c += vec3(1., .72, .4) * (pow(s, 600.) * 3. + pow(s, 12.) * .35);
        c = mix(c, vec3(.18,.07,.08), smoothstep(.0, -.25, h));
        gl_FragColor = vec4(c, 1.); }`,
  }));
  scene.add(sky);

  scene.add(new T.HemisphereLight(0xffc9a1, 0x2a1416, .75));
  sun = new T.DirectionalLight(0xffb27a, 2.6);
  sun.position.set(-14, 6, -20); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 60 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
  scene.add(sun);
  const rim = new T.DirectionalLight(0x9db3ff, .5); rim.position.set(10, 8, 12); scene.add(rim);

  // rooftop
  roofMat = new T.MeshStandardMaterial({ map: roofTex(), roughness: .92, metalness: 0 });
  const roof = new T.Mesh(new T.BoxGeometry(26, .6, 26), [roofMat, roofMat, roofMat, roofMat, roofMat, roofMat].map((m, i) => i === 2 ? m : new T.MeshStandardMaterial({ color: 0x4a403d, roughness: .9 })));
  roof.position.y = -.3; roof.receiveShadow = true; scene.add(roof);
  const wallMat = new T.MeshStandardMaterial({ color: 0x5c524e, roughness: .9 });
  for (const [x, z, w, d] of [[0, 13, 26, .4], [0, -13, 26, .4], [13, 0, .4, 26], [-13, 0, .4, 26]]) {
    const m = new T.Mesh(new T.BoxGeometry(w, 1.1, d), wallMat); m.position.set(x, .55, z); m.receiveShadow = m.castShadow = true; scene.add(m);
  }
  // rooftop props: a lab cart and a cable reel so it reads as a real test session
  const cart = new T.Mesh(new T.BoxGeometry(1.2, .8, .6), new T.MeshStandardMaterial({ color: 0x2b2b30, roughness: .6, metalness: .3 }));
  cart.position.set(-4.2, .4, -1.8); cart.rotation.y = .4; cart.castShadow = cart.receiveShadow = true; scene.add(cart);
  const laptop = new T.Mesh(new T.BoxGeometry(.38, .02, .26), new T.MeshStandardMaterial({ color: 0x9a9aa2, metalness: .8, roughness: .3 }));
  laptop.position.set(-4.2, .81, -1.8); laptop.rotation.y = .4; scene.add(laptop);
  const scr = new T.Mesh(new T.PlaneGeometry(.36, .23), new T.MeshBasicMaterial({ color: 0xffb46a }));
  scr.position.set(-4.27, .93, -1.93); scr.rotation.set(-.25, .4, 0); scene.add(scr);
  const tank = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 2.4, 24), new T.MeshStandardMaterial({ color: 0x7d7370, roughness: .7 }));
  tank.position.set(8.5, 1.2, -8); tank.castShadow = true; scene.add(tank);
  for (let i = 0; i < 6; i++) {                                    // solar panels
    const sp = new T.Mesh(new T.BoxGeometry(2, .06, 1.1), new T.MeshStandardMaterial({ color: 0x1a2240, roughness: .25, metalness: .6 }));
    sp.position.set(-8 + (i % 3) * 2.3, .55, 7 + Math.floor(i / 3) * 1.6); sp.rotation.x = -.35; sp.castShadow = true; scene.add(sp);
  }

  // the city below
  const wt = windowsTex();
  const bMat = new T.MeshStandardMaterial({ color: 0x241417, roughness: .85, emissive: 0xffffff, emissiveMap: wt, emissiveIntensity: .9, map: wt });
  const N = 420, inst = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), bMat, N);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), s = V(1, 1, 1), pos = V(0, 0, 0);
  let k = 0;
  while (k < N) {
    const a = Math.random() * Math.PI * 2, r = 24 + Math.pow(Math.random(), .7) * 190;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const hgt = 6 + Math.random() * (r < 60 ? 22 : 34);
    s.set(5 + Math.random() * 9, hgt, 5 + Math.random() * 9);
    pos.set(x, -26 + hgt / 2, z);
    q.setFromAxisAngle(V(0, 1, 0), Math.random() * .3);
    m4.compose(pos, q, s); inst.setMatrixAt(k++, m4);
  }
  scene.add(inst);
  const ground = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshStandardMaterial({ color: 0x1a0d0e, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -26; scene.add(ground);
  // the building we stand on
  const tower = new T.Mesh(new T.BoxGeometry(25.6, 26, 25.6), bMat); tower.position.y = -13.6; scene.add(tower);
  // street-light specks
  const lg = new T.BufferGeometry(), lp = [];
  for (let i = 0; i < 1600; i++) { const a = Math.random() * 6.283, r = 20 + Math.random() * 260; lp.push(Math.cos(a) * r, -25.6, Math.sin(a) * r); }
  lg.setAttribute('position', new T.Float32BufferAttribute(lp, 3));
  scene.add(new T.Points(lg, new T.PointsMaterial({ color: 0xffc27a, size: .55, sizeAttenuation: true, fog: true })));

  drone = makeDrone(); drone.position.set(0, .26, 0); scene.add(drone);
}

function addPeople() {
  for (const c of CREW) {
    if (!window.People.BASE[c.name]) continue;
    const x = Math.sin(c.a) * c.r, z = Math.cos(c.a) * c.r;
    const p = new window.People.Person(c.name, { clip: c.idle, pos: [x, 0, z], ry: Math.atan2(-x, -z) });
    p.cfg = c; scene.add(p.root); people.push(p);
    if (c.pilot) pilot = p;
  }
}

/* ---------- flight path: pure functions of p ---------- */
function droneState(p, t) {
  const lift = easeOut(seg(p, .16, .3)), climb = ease(seg(p, .3, .7)), hold = seg(p, .7, 1);
  const y = .26 + lift * 1.35 + climb * 26 + hold * 1.5;
  const x = climb * 2.4, z = -climb * 3.2;
  const air = seg(p, .15, .2);
  const bob = air * (Math.sin(t * 2.1) * .035 + Math.sin(t * 3.7) * .015);
  const yaw = .5 + climb * 2.1;
  return { pos: V(x, y + bob, z), yaw, tilt: (seg(p, .3, .4) - seg(p, .6, .7)) * .12, air };
}
function lensWorld(out) { return drone.userData.lens.getWorldPosition(out); }
function droneFwd(yaw) { return V(Math.sin(yaw), 0, Math.cos(yaw)); }
function camState(p, d) {
  const k0 = ease(seg(p, 0, .16)), k1 = ease(seg(p, .16, .3)), k2 = ease(seg(p, .3, .7));
  let pos = V(6.4, 1.8, 8.2).lerp(V(4.8, 1.15, 6.4), k0);
  pos.lerp(V(4.85, .5, 1.9), k1);
  const climbPos = V(4.85 + k2 * 3, .5 + (d.pos.y - 1.6) * k2 + k2 * .3, 1.9 + k2 * 7);
  if (p > .3) pos = pos.lerp(climbPos, Math.min(1, k2 * 6));
  let tgt = V(0, .95, 0).lerp(V(0, .75, 0), k0).lerp(d.pos.clone().add(V(0, .25, 0)), k1);
  if (p > .3) tgt = d.pos.clone().add(V(0, -3.2 * k2, 0));
  // dive into the lens
  const k3 = ease(seg(p, .7, .9));
  if (k3 > 0) {
    const f = droneFwd(d.yaw), lens = lensWorld(V(0, 0, 0));
    const p0 = climbPosAt(.7), p1 = d.pos.clone().addScaledVector(f, 3.4).add(V(0, .7, 0)), p2 = lens.clone().addScaledVector(f, .045);
    const a = p0.clone().lerp(p1, k3), b = p1.clone().lerp(p2, k3);
    pos = a.lerp(b, k3);
    tgt = d.pos.clone().add(V(0, -3.2 * (1 - k3), 0)).lerp(lens, Math.min(1, k3 * 1.6));
  }
  return { pos, tgt };
}
function climbPosAt(p) {
  const d = droneState(p, 0), k2 = ease(seg(p, .3, .7));
  return V(4.85 + k2 * 3, .5 + (d.pos.y - 1.6) * k2 + k2 * .3, 1.9 + k2 * 7);
}

/* ================= set B: over India ================= */
// a stylised outline of India (lon, lat), clockwise from Kutch
const INDIA = [[68.2,23.7],[68.9,22.4],[69.6,21.6],[70.4,20.9],[71,20.7],[72.1,21.7],[72.6,22.2],[72.8,21.1],[72.85,20.4],[72.85,19],[73.3,17],[73.8,15.4],[74.1,14.8],[74.85,12.9],[75.8,11.25],[76.25,9.95],[76.95,8.5],[77.55,8.08],[78.15,8.8],[79.3,9.3],[79.85,10.3],[79.85,11.9],[80.3,13.1],[80.1,14.4],[80.2,15.5],[81.15,16.2],[82.3,16.95],[83.3,17.7],[84.1,18.3],[84.9,19.3],[85.85,19.8],[86.7,20.3],[87,21.5],[87.5,21.6],[88.8,21.6],[89,22],[88.7,23.2],[88.6,24.3],[88,24.6],[88.4,25.2],[89,25.3],[89.8,25.8],[90,25.2],[92,25],[92.4,24.2],[91.6,23],[92.2,23.6],[92.6,21.95],[93.2,22.3],[93.4,23.9],[94.15,23.85],[94.7,25],[95.2,26.6],[96,27.3],[97.3,27.9],[96.2,29.2],[94.6,29.3],[92.5,27.8],[91.6,27.8],[91.6,26.8],[89.8,26.7],[88.8,27.3],[88.9,27.9],[88.2,27.9],[88.1,26.4],[87,26.4],[85,26.9],[84,27.4],[83.3,27.4],[81.9,27.9],[80.9,28.9],[80.1,28.8],[80.2,29.8],[81.1,30.2],[79,31.4],[78.8,31.9],[78.7,32.6],[79.3,32.6],[79.5,34],[78,35.5],[77,35.8],[75.5,36.6],[74.2,35],[73.8,34.3],[74.1,33],[74.6,32.6],[75.3,32.2],[74.5,31],[73.9,30],[73.4,29.9],[72.9,29],[71.9,27.9],[70.6,28],[69.6,27.2],[70.1,26.6],[70.2,25.7],[71.1,24.7],[69.6,24.3],[68.8,24.3]];
// partner-university cities (from the universities list); big = labelled on the map
const CITIES = [
  ['Hyderabad',78.47,17.38,1],['Bengaluru',77.59,12.97,1],['Chennai',80.27,13.08,1],['Pune',73.86,18.52,1],['Delhi NCR',77.2,28.6,1],
  ['Jaipur',75.79,26.91,1],['Lucknow',80.95,26.85,1],['Bhopal',77.41,23.26,1],['Visakhapatnam',83.22,17.69,1],['Cuttack',85.88,20.46,1],['Coimbatore',76.96,11,1],
  ['Vizianagaram',83.4,18.1],['Kolhapur',74.24,16.7],['Vijayawada',80.65,16.5],['Meerut',77.7,28.98],['Panipat',76.97,29.39],['Mangalore',74.86,12.91],
  ['Kadapa',78.82,14.47],['Nashik',73.79,20],['Tirunelveli',77.7,8.71],['Anantapur',77.6,14.68],['Guntur',80.44,16.3],['Mathura',77.67,27.49],['Puducherry',79.8,11.94],['Faridabad',77.3,28.4],['Gurugram',77.03,28.46],
];
const MAPK = 1.15;
const mapXZ = (lon, lat) => [(lon - 81) * MAPK, -(lat - 22) * MAPK];
function inPoly(x, y, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
  }
  return c;
}
let sceneB, mapPts, mapU, beacons = [], droneB, ringB;
function buildMap() {
  sceneB = new T.Scene();
  sceneB.background = new T.Color(0x0c0306);
  sceneB.fog = new T.FogExp2(0x0c0306, .018);
  const pos = [], rnd = [], hot = [];
  const cityXZ = CITIES.map(c => mapXZ(c[1], c[2]));
  for (let lat = 6.5; lat < 37; lat += .2) for (let lon = 67.5; lon < 98; lon += .2) {
    const jl = lon + (Math.random() - .5) * .08, jt = lat + (Math.random() - .5) * .08;
    if (!inPoly(jl, jt, INDIA)) continue;
    const [x, z] = mapXZ(jl, jt);
    // brighter near the campus cities, like towns at night
    let h = 0; for (const [cx, cz] of cityXZ) h = Math.max(h, Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) * 3.2));
    pos.push(x, 0, z); rnd.push(Math.random()); hot.push(h);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('rnd', new T.Float32BufferAttribute(rnd, 1));
  g.setAttribute('hot', new T.Float32BufferAttribute(hot, 1));
  mapU = { time: { value: 0 }, mouse: { value: V(999, 0, 999) }, reveal: { value: 0 }, px: { value: Math.min(devicePixelRatio, 1.75) } };
  mapPts = new T.Points(g, new T.ShaderMaterial({
    uniforms: mapU, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute float rnd; attribute float hot; uniform float time, reveal, px; uniform vec3 mouse; varying float vA; varying vec3 vC;
      void main(){
        vec3 p = position;
        float th = 21. - reveal * 44.;
        float sweep = smoothstep(th - 2.5, th + 2.5, p.z);   // lights come on from the south up
        vec2 d = p.xz - mouse.xz; float r = length(d);
        float push = exp(-r * r * .35);
        p.xz += normalize(d + 1e-4) * push * 1.4;
        p.y += push * 1.2 + hot * .15 + sin(time * 1.3 + rnd * 40.) * .03;
        float tw = .55 + .45 * sin(time * (1. + rnd * 2.) + rnd * 60.);
        vA = sweep * (.42 + hot * .9 * tw + push * .8);
        vC = mix(vec3(1., .55, .25), vec3(1., .86, .55), hot) + push * vec3(.4, .2, .1);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = (2.6 + hot * 3. + push * 2.) * px * (60. / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, d); gl_FragColor = vec4(vC * a * vA, a * vA); }`,
  }));
  sceneB.add(mapPts);
  // faint survey grid
  const grid = new T.GridHelper(80, 80, 0x5a1a1c, 0x2a0c0e); grid.position.y = -.05; grid.material.transparent = true; grid.material.opacity = .35; sceneB.add(grid);
  // campus beacons: a glow and a beam of light
  const glowTex = canvasTex(128, 128, (g2, w, h) => { const gr = g2.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,230,170,1)'); gr.addColorStop(.25, 'rgba(255,178,24,.55)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, w, h); });
  const beamMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: { op: { value: 1 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float op; varying vec2 vU; void main(){ float a = (1. - vU.y) * (1. - abs(vU.x - .5) * 2.); gl_FragColor = vec4(1., .72, .25, a * a * .55 * op); }' });
  CITIES.forEach((c, i) => {
    const [x, z] = mapXZ(c[1], c[2]);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    sp.position.set(x, .2, z); sp.scale.setScalar(c[3] ? 2.4 : 1.4); sceneB.add(sp);
    const bm = new T.Mesh(new T.PlaneGeometry(c[3] ? .5 : .3, 1, 1, 1), beamMat.clone());
    bm.geometry.translate(0, .5, 0); bm.position.set(x, 0, z); sceneB.add(bm);
    beacons.push({ name: c[0], big: !!c[3], sp, bm, x, z, at: (c[2] - 6) / 32 + Math.random() * .04 });
  });
  // scan ring
  ringB = new T.Mesh(new T.RingGeometry(.96, 1, 96), new T.MeshBasicMaterial({ color: 0xFFB218, transparent: true, opacity: .4, side: T.DoubleSide, depthWrite: false }));
  ringB.rotation.x = -Math.PI / 2; sceneB.add(ringB);
  droneB = makeDrone(); droneB.scale.setScalar(1.6); sceneB.add(droneB);
  const amb = new T.HemisphereLight(0xffd2a8, 0x200608, 1.2); sceneB.add(amb);
  const key = new T.DirectionalLight(0xffb27a, 1.5); key.position.set(-10, 20, 10); sceneB.add(key);
}
const HYD = mapXZ(78.47, 17.38);
function camB(k) {
  // glide in from high over the south, drift north, then drop towards Hyderabad's beam
  const a = ease(seg(k, 0, .55)), b = ease(seg(k, .55, 1));
  const pos = V(lerp(4, -1, a), lerp(46, 24, a), lerp(30, 16, a));
  const tgt = V(lerp(2, -1, a), 0, lerp(8, -2, a));
  pos.lerp(V(HYD[0] + 2.5, 5.5, HYD[1] + 9), b); tgt.lerp(V(HYD[0], 2.5, HYD[1]), b);
  return { pos, tgt };
}

/* ================= set C: the climb ================= */
let sceneC, spire, ringsC = [], riseC, droneC, sunC, crestC, skyC;
const RING_Y = [8, 20, 32, 44];
const SPIRE_H = 52;
function buildClimb() {
  sceneC = new T.Scene();
  sceneC.fog = new T.FogExp2(0x1a0709, .02);
  skyC = new T.Mesh(new T.SphereGeometry(300, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float k; varying vec3 vP; void main(){ vec3 n = normalize(vP); float h = n.y;
      vec3 night = mix(vec3(.10,.025,.04), vec3(.03,.01,.02), smoothstep(-.1,.6,h));
      vec3 dawn = mix(vec3(1.,.55,.22), mix(vec3(.6,.13,.16), vec3(.16,.04,.08), smoothstep(.1,.6,h)), smoothstep(-.05,.25,h));
      gl_FragColor = vec4(mix(night, dawn, k), 1.); }` }));
  sceneC.add(skyC);
  // the spire: a tall column wrapped in circuit traces
  const trace = canvasTex(512, 2048, (g, w, h) => {
    g.fillStyle = '#1a0a0c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#FFB218'; g.lineCap = 'round';
    for (let i = 0; i < 110; i++) {
      let x = Math.random() * w, y = Math.random() * h; g.lineWidth = Math.random() < .25 ? 6 : 3; g.globalAlpha = .55 + Math.random() * .45;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 6; s++) { if (Math.random() < .5) y -= 40 + Math.random() * 160; else x += (Math.random() < .5 ? -1 : 1) * (20 + Math.random() * 60); g.lineTo(x, y); }
      g.stroke(); g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = '#ffd27a'; g.fill();
    }
    g.globalAlpha = 1;
  });
  trace.wrapS = trace.wrapT = T.RepeatWrapping; trace.repeat.set(3, 1);
  spire = new T.Mesh(new T.CylinderGeometry(1.1, 1.8, SPIRE_H, 48, 1, true), new T.MeshStandardMaterial({ color: 0x2a1013, roughness: .5, metalness: .4, emissive: 0xffffff, emissiveMap: trace, emissiveIntensity: 1.4, map: trace }));
  spire.position.y = SPIRE_H / 2; sceneC.add(spire);
  const base = new T.Mesh(new T.CylinderGeometry(9, 11, 1, 64), new T.MeshStandardMaterial({ color: 0x2a1416, roughness: .8 }));
  base.position.y = -.5; sceneC.add(base);
  RING_Y.forEach(y => {
    const r = new T.Mesh(new T.TorusGeometry(4.2, .06, 8, 128), new T.MeshBasicMaterial({ color: 0xFFB218, transparent: true, opacity: .25 }));
    r.rotation.x = Math.PI / 2; r.position.y = y; sceneC.add(r);
    const halo = new T.Mesh(new T.RingGeometry(1.9, 4.2, 96), new T.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = y; sceneC.add(halo);
    ringsC.push({ r, halo, y });
  });
  // rising data motes
  const n = 1400, pp = new Float32Array(n * 3), sp = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, rr = 2 + Math.random() * 14; pp[i * 3] = Math.cos(a) * rr; pp[i * 3 + 1] = Math.random() * 70; pp[i * 3 + 2] = Math.sin(a) * rr; sp[i] = .5 + Math.random(); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pp, 3)); g.userData.sp = sp;
  riseC = new T.Points(g, new T.PointsMaterial({ color: 0xffc26a, size: .09, transparent: true, opacity: .8, depthWrite: false, blending: T.AdditiveBlending }));
  sceneC.add(riseC);
  // sunrise and the crest at the top
  const sunTex = canvasTex(256, 256, (g2, w, h) => { const gr = g2.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, '#fff1c8'); gr.addColorStop(.35, '#ff8a3a'); gr.addColorStop(.6, 'rgba(230,60,40,.5)'); gr.addColorStop(1, 'rgba(200,40,40,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, w, h); });
  sunC = new T.Sprite(new T.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, fog: false }));
  sunC.scale.setScalar(40); sunC.position.set(0, SPIRE_H - 30, -120); sceneC.add(sunC);
  const crestTex = canvasTex(512, 600, (g2, w, h) => {
    g2.beginPath(); g2.moveTo(40, 30); g2.lineTo(472, 30); g2.lineTo(472, 330); g2.quadraticCurveTo(472, 520, 256, 580); g2.quadraticCurveTo(40, 520, 40, 330); g2.closePath();
    g2.fillStyle = '#991B1B'; g2.fill(); g2.lineWidth = 14; g2.strokeStyle = '#FFB218'; g2.stroke();
    g2.fillStyle = '#FEF7F1'; g2.font = '700 150px "Space Grotesk", sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('NIAT', 256, 270);
    g2.font = '500 30px "JetBrains Mono", monospace'; g2.fillStyle = '#FFB218'; g2.fillText('INDUSTRY-READY', 256, 380);
  });
  crestC = new T.Mesh(new T.PlaneGeometry(4.2, 4.9), new T.MeshBasicMaterial({ map: crestTex, transparent: true, side: T.DoubleSide }));
  crestC.position.set(0, SPIRE_H + 3.2, 0); sceneC.add(crestC);
  droneC = makeDrone(); droneC.scale.setScalar(2.2); sceneC.add(droneC);
  sceneC.add(new T.HemisphereLight(0xffc9a1, 0x200608, 1));
  const k = new T.DirectionalLight(0xffa060, 1.6); k.position.set(0, 40, -60); sceneC.add(k);
}
function droneCState(k, time) {
  const a = ease(seg(k, 0, .86));
  const ang = a * Math.PI * 4.5 + .4, r = 5.6 - a * 1.2;
  const y = 1.5 + a * (SPIRE_H + 1);
  const top = ease(seg(k, .86, 1));
  const pos = V(Math.sin(ang) * r * (1 - top), y + top * 1.5 + Math.sin(time * 2) * .05, Math.cos(ang) * r * (1 - top) + top * 3.5);
  return { pos, yaw: ang + Math.PI / 2, a, top };
}
function camC(d, k) {
  const ang = Math.atan2(d.pos.x, d.pos.z) + .55;
  const top = d.top;
  const pos = V(Math.sin(ang) * 15, d.pos.y + 2.5, Math.cos(ang) * 15);
  pos.lerp(V(0, SPIRE_H + 4, 13), top);
  const tgt = V(0, d.pos.y + 1, 0).lerp(V(0, SPIRE_H + 2.6, 0), top);
  return { pos, tgt };
}

/* ================= loop ================= */
const v3a = V(0, 0, 0), ray = new T.Raycaster(), plane = new T.Plane(V(0, 1, 0), 0), ndc = new T.Vector2();
function spinProps(dr, spin, dt) {
  const { props, discs } = dr.userData;
  props.forEach(pg => { pg.rotation.y += pg.userData.dir * dt * (spin * 70 + 2); pg.visible = spin < .85; });
  discs.forEach(dc => { dc.material.opacity = spin * .22; });
}
function frame() {
  requestAnimationFrame(frame);
  if (!World.active) return;
  const dt = Math.min(clock.getDelta(), .05), time = clock.elapsedTime;
  World.ts += (World.t - World.ts) * Math.min(1, dt * 5);
  const t = World.ts;
  const m = World.mouse; m.sx += (m.x - m.sx) * dt * 3; m.sy += (m.y - m.sy) * dt * 3;
  World.labels.length = 0;

  if (t < 3) {                                   // ---------- set A: rooftop
    World.set = 'A';
    const p = clamp(t / 3) * .66;
    const d = droneState(p, time);
    drone.position.copy(d.pos);
    drone.rotation.set(d.tilt, d.yaw, Math.sin(time * 1.3) * .02 * d.air);
    const spin = seg(p, .1, .17);
    spinProps(drone, spin, dt);
    drone.userData.glow.intensity = spin * 2.2 * (1 - seg(p, .5, .7) * .6);
    drone.updateMatrixWorld(true);
    const lookW = .35 + seg(p, .12, .2) * .65;
    people.forEach((pp, i) => {
      pp.play(p < .17 ? pp.cfg.idle : p < .27 ? (pp.cfg.pilot ? 'phone' : 'look') : CHEER[i]);
      pp.lookAt(d.pos, lookW); pp.update(dt);
    });
    const c = camState(p, d);
    c.pos.x += m.sx * .35; c.pos.y += m.sy * .18;
    cam.position.copy(c.pos); cam.lookAt(c.tgt);
    cam.fov = lerp(38, 46, seg(p, .3, .66));
    scene.fog.density = .012 - seg(p, .3, .66) * .006;
    World.telemetry.alt = Math.max(0, d.pos.y - .26);
    World.telemetry.rpm = Math.round(spin * 8400 + (spin > 0 ? Math.sin(time * 9) * 60 : 0));
    fitFov(); renderer.render(scene, cam);
  } else if (t < 6) {                            // ---------- set B: over India
    World.set = 'B';
    const k = seg(t, 3, 6);
    mapU.time.value = time; mapU.reveal.value = seg(k, 0, .4);
    const c = camB(k);
    c.pos.x += m.sx * 1.2 * (1 - k); c.pos.z -= m.sy * .8 * (1 - k);
    cam.position.copy(c.pos); cam.lookAt(c.tgt); cam.fov = 42; fitFov();
    // pointer onto the map plane, so the lights part around it
    ndc.set(m.x, m.y); ray.setFromCamera(ndc, cam);
    if (ray.ray.intersectPlane(plane, v3a)) mapU.mouse.value.lerp(v3a, .25);
    // the drone flies ahead of the camera
    const dp = c.tgt.clone().add(V(Math.sin(time * .6) * .6, 3.2 - seg(k, .55, 1) * .8, 1.5));
    droneB.position.lerp(dp, .08); droneB.rotation.set(.15, Math.PI + Math.sin(time * .5) * .2, Math.sin(time) * .05);
    spinProps(droneB, 1, dt);
    const rv = mapU.reveal.value;
    beacons.forEach(b => {
      const on = clamp((rv - b.at * .9) * 6);
      b.sp.material.opacity = on * (.75 + .25 * Math.sin(time * 3 + b.x));
      b.bm.scale.y = on * (b.big ? 7 : 3.5) * (b.name === 'Hyderabad' ? 1 + seg(k, .6, 1) * 4 : 1);
      b.bm.lookAt(cam.position.x, b.bm.position.y, cam.position.z);
      if (b.big && on > .5) {
        v3a.set(b.x, .4, b.z).project(cam);
        if (v3a.z < 1) World.labels.push({ name: b.name, x: (v3a.x * .5 + .5) * innerWidth, y: (-v3a.y * .5 + .5) * innerHeight, o: on });
      }
    });
    const rr = (time * 4) % 12; ringB.scale.setScalar(rr); ringB.material.opacity = .5 * (1 - rr / 12) * seg(k, .55, .7);
    ringB.position.set(HYD[0], .02, HYD[1]);
    World.telemetry.alt = 1200 + (1 - k) * 2400;
    renderer.render(sceneB, cam);
  } else {                                       // ---------- set C: the climb
    World.set = 'C';
    const k = seg(t, 6, 9.6);
    const d = droneCState(k, time);
    droneC.position.copy(d.pos); droneC.rotation.set(.12 * (1 - d.top), d.yaw, -.15 * (1 - d.top));
    spinProps(droneC, 1, dt);
    const c = camC(d, k);
    c.pos.x += m.sx * 1.4; c.pos.y += m.sy * .8;
    cam.position.copy(c.pos); cam.lookAt(c.tgt); cam.fov = 48; fitFov();
    ringsC.forEach((r, i) => {
      const lit = clamp((d.pos.y - r.y) * .6);
      r.r.material.opacity = .25 + lit * .75; r.r.scale.setScalar(1 + lit * .08);
      r.halo.material.opacity = lit * (.25 + .1 * Math.sin(time * 3 + i));
    });
    spire.material.emissiveMap.offset.y = -time * .03;
    const pa = riseC.geometry.attributes.position, sp = riseC.geometry.userData.sp;
    for (let i = 0; i < sp.length; i++) { let y = pa.array[i * 3 + 1] + dt * sp[i] * 3; if (y > 70) y = 0; pa.array[i * 3 + 1] = y; }
    pa.needsUpdate = true;
    skyC.material.uniforms.k.value = seg(k, .55, .95);
    sunC.position.y = SPIRE_H - 34 + seg(k, .6, 1) * 34;
    crestC.material.opacity = seg(k, .82, .95); crestC.rotation.y = Math.sin(time * .5) * .15;
    sceneC.fog.color.setRGB(lerp(.1, .55, seg(k, .55, .95)), lerp(.03, .2, seg(k, .55, .95)), lerp(.04, .14, seg(k, .55, .95)));
    World.telemetry.alt = d.pos.y / SPIRE_H;
    World.climb = d.a; World.summit = d.top;
    renderer.render(sceneC, cam);
  }
}
function fitFov() { if (cam.aspect < 1) cam.fov = Math.min(80, cam.fov * (1.1 + (1 - cam.aspect) * .9)); cam.updateProjectionMatrix(); }

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
}

World.init = async function (cv, onProgress) {
  canvas = cv;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  cam = new T.PerspectiveCamera(38, 1, .03, 900);
  clock = new T.Clock();
  await document.fonts.ready;
  buildScene(); buildMap(); buildClimb();
  const keep = new Set(CREW.map(c => c.name));
  for (const k of Object.keys(window.NIAT_AVATARS || {})) if (!keep.has(k)) delete window.NIAT_AVATARS[k];
  if (window.People) { await window.People.load(onProgress); addPeople(); }
  addEventListener('resize', resize); resize();
  addEventListener('pointermove', e => { World.mouse.x = e.clientX / innerWidth * 2 - 1; World.mouse.y = -(e.clientY / innerHeight * 2 - 1); }, { passive: true });
  for (const s of [scene, sceneB, sceneC]) renderer.compile(s, cam);
  World.ready = true;
  frame();
  return true;
};
})();
