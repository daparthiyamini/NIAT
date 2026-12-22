/* World: one continuous flight in three sets, driven by story time t (0..10).
   Set A, the rooftop (t 0-3): five first-years launch the drone they built.
   Set B, over India (t 3-6): a night map of light, 35+ campus cities glowing.
   Set C, the climb (t 6-10): the drone spirals up a tower of light, year by year, to sunrise.
   The rooftop part below came from v2's hero (set A now climbs towards the sun and ends in the drone's lens):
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

/* ---------- flight path: pure functions of p (0..0.9 over set A) ----------
   0.00-0.16  wide shot, drone on the pad
   0.16-0.30  rotors spin up, it lifts to eye level, the crew looks up
   0.30-0.66  it turns to the sun and climbs away over the city; the camera chases it
   0.66-0.90  the camera swings round in front and dives into its lens */
const SUN = V(-.55, .08, -.83).normalize();
const SUNYAW = Math.atan2(SUN.x, SUN.z);
const FWD = V(SUN.x, 0, SUN.z).normalize();
const SIDE = V(-FWD.z, 0, FWD.x);
function droneState(p, t) {
  const lift = easeOut(seg(p, .16, .3)), go = seg(p, .3, .9), climb = ease(seg(p, .3, .66));
  const y = .26 + lift * 1.35 + climb * 12 + seg(p, .66, .9) * 2;
  const dist = go * go * 26;
  const air = seg(p, .15, .2);
  const bob = air * (Math.sin(t * 2.1) * .035 + Math.sin(t * 3.7) * .015);
  const turn = ease(seg(p, .26, .4));
  const yaw = lerp(.5, SUNYAW + Math.PI * 2 * (SUNYAW < .5 ? 1 : 0), turn);
  const pos = FWD.clone().multiplyScalar(dist); pos.y = y + bob;
  return { pos, yaw, tilt: (seg(p, .32, .42) - seg(p, .6, .7)) * .16, air };
}
function lensWorld(out) { return drone.userData.lens.getWorldPosition(out); }
function chase(d) {
  return { pos: d.pos.clone().addScaledVector(FWD, -6.5).addScaledVector(SIDE, 1.6).add(V(0, 1.1, 0)), tgt: d.pos.clone().addScaledVector(FWD, 12).add(V(0, .9, 0)) };
}
function camState(p, d) {
  const k0 = ease(seg(p, 0, .16)), k1 = ease(seg(p, .16, .3)), k2 = ease(seg(p, .3, .44));
  let pos = V(6.4, 1.8, 8.2).lerp(V(4.8, 1.15, 6.4), k0);
  pos.lerp(V(4.85, .5, 1.9), k1);
  let tgt = V(0, .95, 0).lerp(V(0, .75, 0), k0).lerp(d.pos.clone().add(V(0, .25, 0)), k1);
  if (p > .3) { const c = chase(d); pos.lerp(c.pos, k2); tgt.lerp(c.tgt, k2); }
  const k3 = ease(seg(p, .66, .9));
  if (k3 > 0) {
    const lens = lensWorld(V(0, 0, 0)), c = chase(d);
    const p1 = d.pos.clone().addScaledVector(FWD, 3.2).addScaledVector(SIDE, 2.2).add(V(0, .6, 0));
    const p2 = lens.clone().addScaledVector(FWD, .35);
    const a = c.pos.clone().lerp(p1, k3), b = p1.clone().lerp(p2, k3);
    pos = a.lerp(b, k3);
    tgt = c.tgt.clone().lerp(lens, Math.min(1, k3 * 1.5));
  }
  return { pos, tgt };
}

/* ================= set B: over India, on paper ================= */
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
let sceneB, mapPts, mapU, beacons = [], droneB, ringB, edgeB, landTop = 0;
function buildMap() {
  // India at night: every dot a town light, brighter around NIAT campus cities, with a beam of light at each campus
  sceneB = new T.Scene();
  const bg = new T.Color(0x1c0406);
  sceneB.background = bg.clone();
  sceneB.fog = new T.FogExp2(bg, .012);
  const pos = [], rnd = [], hot = [];
  const cityXZ = CITIES.map(c => mapXZ(c[1], c[2]));
  for (let lat = 6.5; lat < 37; lat += .18) for (let lon = 67.5; lon < 98; lon += .18) {
    const jl = lon + (Math.random() - .5) * .07, jt = lat + (Math.random() - .5) * .07;
    if (!inPoly(jl, jt, INDIA)) continue;
    const [x, z] = mapXZ(jl, jt);
    let h = 0; for (const [cx, cz] of cityXZ) h = Math.max(h, Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) * 2.6));
    pos.push(x, 0, z); rnd.push(Math.random()); hot.push(h);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('rnd', new T.Float32BufferAttribute(rnd, 1));
  g.setAttribute('hot', new T.Float32BufferAttribute(hot, 1));
  mapU = { time: { value: 0 }, mouse: { value: V(999, 0, 999) }, reveal: { value: 0 }, px: { value: Math.min(devicePixelRatio, 1.75) }, pulse: { value: 0 } };
  mapPts = new T.Points(g, new T.ShaderMaterial({
    uniforms: mapU, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute float rnd; attribute float hot; uniform float time, reveal, px, pulse; uniform vec3 mouse; varying float vA; varying vec3 vC;
      void main(){
        vec3 p = position;
        float th = 21. - reveal * 44.;
        float sweep = smoothstep(th - 2.5, th + 2.5, p.z);   // lights come on from the south up
        vec2 d = p.xz - mouse.xz; float r = length(d);
        float push = exp(-r * r * .35);
        p.xz += normalize(d + 1e-4) * push * 1.4;
        p.y += push * 1.2 + hot * .15 + sin(time * 1.3 + rnd * 40.) * .03;
        float tw = .6 + .4 * sin(time * (1. + rnd * 2.) + rnd * 60.);
        vA = sweep * (.62 + hot * 1.1 * tw + push * .9 + pulse * hot * .8);
        vC = mix(vec3(1., .78, .62), vec3(1., .9, .6), hot) + push * vec3(.3, .15, .05);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = (3.1 + hot * 3.4 + push * 2.2) * px * (60. / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .05, d); gl_FragColor = vec4(vC * a * vA, a * vA); }`,
  }));
  sceneB.add(mapPts);
  // a soft coastline so the country reads at a glance
  const pts = INDIA.map(([lo, la]) => { const [x, z] = mapXZ(lo, la); return V(x, .02, z); });
  edgeB = new T.LineLoop(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0xff9a6a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
  sceneB.add(edgeB);
  const grid = new T.GridHelper(90, 90, 0x6b1a1c, 0x3a0c0e); grid.position.y = -.05; grid.material.transparent = true; grid.material.opacity = .45; sceneB.add(grid);
  // campus beacons: a glow and a beam of light
  const glowTex = canvasTex(128, 128, (g2, w, h) => { const gr = g2.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(.25, 'rgba(255,178,24,.6)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, w, h); });
  const beamMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: { op: { value: 1 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float op; varying vec2 vU; void main(){ float a = (1. - vU.y) * (1. - abs(vU.x - .5) * 2.); gl_FragColor = vec4(1., .78, .35, a * a * .7 * op); }' });
  CITIES.forEach(c => {
    const [x, z] = mapXZ(c[1], c[2]);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    sp.position.set(x, .2, z); sp.scale.setScalar(c[3] ? 2.8 : 1.6); sceneB.add(sp);
    const bm = new T.Mesh(new T.PlaneGeometry(c[3] ? .55 : .32, 1, 1, 1), beamMat.clone());
    bm.geometry.translate(0, .5, 0); bm.position.set(x, 0, z); sceneB.add(bm);
    beacons.push({ name: c[0], big: !!c[3], sp, bm, x, z, at: (c[2] - 6) / 32 + Math.random() * .04 });
  });
  ringB = new T.Mesh(new T.RingGeometry(.96, 1, 96), new T.MeshBasicMaterial({ color: 0xFFB218, transparent: true, opacity: .4, side: T.DoubleSide, depthWrite: false }));
  ringB.rotation.x = -Math.PI / 2; sceneB.add(ringB);
  droneB = makeDrone(); droneB.scale.setScalar(1.6); sceneB.add(droneB);
  sceneB.add(new T.HemisphereLight(0xffd2a8, 0x200608, 1.3));
  const key = new T.DirectionalLight(0xffb27a, 1.6); key.position.set(-10, 20, 10); sceneB.add(key);
}
const HYD = mapXZ(78.47, 17.38);
function camB(k) {
  // the whole country first, then a slow drift and a drop towards Hyderabad
  const a = ease(seg(k, .05, .55)), b = ease(seg(k, .55, 1));
  const wide = cam.aspect > 1.1 ? -7 : 2;   // on wide screens keep India to the right of the headline
  const pos = V(lerp(wide + 2, wide, a), lerp(44, 30, a), lerp(26, 20, a));
  const tgt = V(lerp(wide + 1, wide, a), 0, lerp(4, 0, a));
  pos.lerp(V(HYD[0] + 2.5, 5.5, HYD[1] + 9), b); tgt.lerp(V(HYD[0], 2.5, HYD[1]), b);
  return { pos, tgt };
}

/* ================= set C: the curriculum climb ================= */
let sceneC, spire, ringsC = [], riseC, droneC, sunC, crestC, skyC;
const RING_Y = [8, 20, 32, 44];
const SPIRE_H = 52;
// tools from each phase of the NIAT curriculum (niatindia.com), orbiting their ring
const TOOLS = [
  ['Python', 'ChatGPT', 'Claude', 'Gemini', 'OpenAI API', 'n8n', 'DSA', 'DBMS'],
  ['LangChain', 'LangGraph', 'RAG', 'CrewAI', 'ChromaDB', 'Hugging Face', 'Gradio', 'APIs'],
  ['PyTorch', 'OpenCV', 'scikit-learn', 'Docker', 'FastAPI', 'MLOps', 'NLP', 'AWS'],
  ['ROS2', 'Gazebo', 'Fusion 360', 'LiDAR', 'IMU', 'SLAM', 'MQTT', 'Drones'],
];
let chips = [];
function chipTex(txt) {
  return canvasTex(512, 128, (g, w, h) => {
    g.font = '700 54px "Space Grotesk", sans-serif';
    const tw = Math.min(w - 20, g.measureText(txt).width + 70), x = (w - tw) / 2;
    g.fillStyle = 'rgba(254,247,241,.96)'; g.beginPath(); g.roundRect(x, 18, tw, 92, 46); g.fill();
    g.fillStyle = '#991B1B'; g.beginPath(); g.arc(x + 36, 64, 9, 0, 7); g.fill();
    g.fillStyle = '#1E293B'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(txt, w / 2 + 12, 66);
  });
}
function crestTex(img) {
  return canvasTex(512, 640, (g, w, h) => {
    const s = 11.2;
    g.save(); g.translate((w - 44.2 * s) / 2, 10); g.scale(s, s);
    g.fillStyle = '#fff'; g.fill(new Path2D('M0 0h44.211v33.84c0 12.208-9.897 22.16-22.106 22.16C9.897 56 0 46.048 0 33.84Z'));
    if (img) { g.beginPath(); g.rect(0, 0, 44.3, 56); g.clip(); g.drawImage(img, 0, 0, 237, 56); }
    g.restore();
  });
}
function buildClimb(logo) {
  sceneC = new T.Scene();
  sceneC.fog = new T.FogExp2(0x2a0606, .006);
  skyC = new T.Mesh(new T.SphereGeometry(300, 48, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { k: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float k, time; varying vec3 vP; void main(){ vec3 n = normalize(vP);
      vec3 sunDir = normalize(vec3(0., .02, -1.));
      float a = acos(clamp(dot(n, sunDir), -1., 1.));            // angle from the sun, behind the crest
      vec3 deep = vec3(.05,.004,.008), maroon = vec3(.17,.012,.014), red = vec3(.42,.03,.025), amber = vec3(.95,.36,.04), gold = vec3(1.,.74,.3);
      vec3 c = mix(gold, amber, smoothstep(.0, .22, a));
      c = mix(c, red, smoothstep(.1, .42, a));
      c = mix(c, maroon, smoothstep(.38, .85, a));
      c = mix(c, deep, smoothstep(.8, 1.6, a));
      // soft rays turning slowly around the sun
      vec3 q = n - sunDir * dot(n, sunDir); float ang = atan(q.y, q.x);
      float rays = pow(.5 + .5 * sin(ang * 14. + time * .08), 6.) * smoothstep(1.2, .15, a) * .18;
      c += vec3(1., .55, .2) * rays * .7;
      c = mix(c * .8, c, k);
      gl_FragColor = vec4(c, 1.); }` }));
  sceneC.add(skyC);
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
  spire = new T.Mesh(new T.CylinderGeometry(1.1, 1.8, SPIRE_H, 48, 1, true), new T.MeshStandardMaterial({ color: 0x2a1013, roughness: .5, metalness: .4, emissive: 0xffffff, emissiveMap: trace, emissiveIntensity: 1.2, map: trace }));
  spire.position.y = SPIRE_H / 2; sceneC.add(spire);
  const base = new T.Mesh(new T.CylinderGeometry(9, 11, 1, 64), new T.MeshStandardMaterial({ color: 0x2a1416, roughness: .8 }));
  base.position.y = -.5; sceneC.add(base);
  if (false) RING_Y.forEach((y, i) => {
    const r = new T.Mesh(new T.TorusGeometry(4.2, .06, 8, 128), new T.MeshBasicMaterial({ color: 0xFFB218, transparent: true, opacity: .25 }));
    r.rotation.x = Math.PI / 2; r.position.y = y; sceneC.add(r);
    const halo = new T.Mesh(new T.RingGeometry(1.9, 4.2, 96), new T.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = y; sceneC.add(halo);
    ringsC.push({ r, halo, y });
    TOOLS[i].forEach((name, j) => {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: chipTex(name), transparent: true, depthWrite: false, opacity: 0 }));
      sp.scale.set(2.4, .6, 1); sceneC.add(sp);
      chips.push({ sp, ring: i, a: j / TOOLS[i].length * Math.PI * 2, y: y + (j % 2 ? .7 : -.4) });
    });
  });
  const n = 1400, pp = new Float32Array(n * 3), sp = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, rr = 2 + Math.random() * 14; pp[i * 3] = Math.cos(a) * rr; pp[i * 3 + 1] = Math.random() * 70; pp[i * 3 + 2] = Math.sin(a) * rr; sp[i] = .5 + Math.random(); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pp, 3)); g.userData.sp = sp;
  riseC = new T.Points(g, new T.PointsMaterial({ color: 0xffc26a, size: .08, transparent: true, opacity: .7, depthWrite: false, blending: T.AdditiveBlending }));
  sceneC.add(riseC);
  const sunTex = canvasTex(256, 256, (g2, w, h) => { const gr = g2.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, '#fff1c8'); gr.addColorStop(.35, '#ff8a3a'); gr.addColorStop(.6, 'rgba(230,60,40,.5)'); gr.addColorStop(1, 'rgba(200,40,40,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, w, h); });
  sunC = new T.Sprite(new T.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, fog: false }));
  sunC.scale.setScalar(34); sunC.position.set(0, SPIRE_H + 3.5, -120); sceneC.add(sunC);
  crestC = new T.Mesh(new T.PlaneGeometry(3.6, 4.5), new T.MeshBasicMaterial({ map: crestTex(logo), transparent: true, side: T.DoubleSide }));
  crestC.position.set(0, SPIRE_H + 3, 0); sceneC.add(crestC);
  droneC = makeDrone(); droneC.scale.setScalar(2.2); sceneC.add(droneC);
  sceneC.add(new T.HemisphereLight(0xffc9a1, 0x200608, 1));
  const k = new T.DirectionalLight(0xffa060, 1.6); k.position.set(0, 40, -60); sceneC.add(k);
}
function droneCState(k, time) {
  const a = ease(seg(k, 0, .86));
  const ang = a * Math.PI * 4.5 + .4, r = 6.4 - a * 1.4;
  const y = 1.5 + a * (SPIRE_H + 1);
  const top = ease(seg(k, .86, 1));
  const pos = V(Math.sin(ang) * r * (1 - top), y + top * 1.5 + Math.sin(time * 2) * .05, Math.cos(ang) * r * (1 - top) + top * 3.5);
  return { pos, yaw: ang + Math.PI / 2, a, top };
}
function camC(d) {
  const ang = Math.atan2(d.pos.x, d.pos.z) + .55;
  const pos = V(Math.sin(ang) * 16, d.pos.y + 2.5, Math.cos(ang) * 16);
  pos.lerp(V(0, SPIRE_H + 4, 13), d.top);
  const tgt = V(0, d.pos.y + .6, 0).lerp(V(0, SPIRE_H + 2.6, 0), d.top);
  return { pos, tgt };
}

/* ================= post: motion blur trail from the cursor, and the lens window ================= */
let rtScene, trailA, trailB, trailMat, finalMat, quadScene, quadCam;
const ptr = { x: -1, y: -1, px: -1, py: -1, vx: 0, vy: 0, on: false };
function buildPost() {
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  rtScene = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: 4 });
  const o = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
  trailA = new T.WebGLRenderTarget(128, 128, o); trailB = new T.WebGLRenderTarget(128, 128, o);
  trailMat = new T.ShaderMaterial({
    uniforms: { prev: { value: null }, pos: { value: new T.Vector2(-1, -1) }, vel: { value: new T.Vector2() }, aspect: { value: 1 } },
    vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D prev; uniform vec2 pos, vel; uniform float aspect; varying vec2 vUv;
      void main(){ vec2 p = texture2D(prev, vUv - texture2D(prev, vUv).xy * .004).xy * .95;
        vec2 d = vUv - pos; d.x *= aspect; float g = exp(-dot(d, d) / .004);
        gl_FragColor = vec4(p + vel * g, 0., 1.); }`,
  });
  finalMat = new T.ShaderMaterial({
    uniforms: { scene: { value: null }, trail: { value: null }, iris: { value: 9 }, aspect: { value: 1 } },
    vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D scene, trail; uniform float iris, aspect; varying vec2 vUv;
      void main(){
        vec2 vel = texture2D(trail, vUv).xy; float vl = min(length(vel), 1.);
        vec2 uv = vUv - vel * .012;
        // motion blur: smear the image along the cursor's wake
        vec3 c = vec3(0.);
        for (int i = 0; i < 10; i++) { float f = float(i) / 9. - .5; c += texture2D(scene, uv + vel * .035 * f).rgb; }
        c /= 10.;
        c.r = mix(c.r, texture2D(scene, uv + vel * .01).r, vl * .3);
        c.b = mix(c.b, texture2D(scene, uv - vel * .01).b, vl * .3);
        // the drone's lens: a dark glass ring that opens onto the next scene
        if (iris < 2.) {
          vec2 q = (vUv - .5) * vec2(aspect, 1.); float r = length(q);
          float out_ = smoothstep(iris - .004, iris + .004, r);
          vec3 glass = mix(vec3(.004,.004,.008), vec3(.02,.008,.01), smoothstep(iris, iris + .6, r));
          c = mix(c, glass, out_);
          c += vec3(1., .7, .35) * smoothstep(.012, 0., abs(r - iris)) * .9;
          c *= 1. - smoothstep(iris - .02, iris, r) * .0;
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  quadScene = new T.Scene(); quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quadScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), finalMat));
  addEventListener('pointermove', e => {
    const x = e.clientX / innerWidth, y = 1 - e.clientY / innerHeight;
    if (ptr.px >= 0) { ptr.vx = (x - ptr.px) * 9; ptr.vy = (y - ptr.py) * 9; }
    ptr.px = ptr.x = x; ptr.py = ptr.y = y; ptr.on = true;
  }, { passive: true });
}
function blit(mat, target) { quadScene.children[0].material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }
function present(sc, iris) {
  renderer.setRenderTarget(rtScene); renderer.render(sc, cam);
  trailMat.uniforms.prev.value = trailA.texture;
  trailMat.uniforms.pos.value.set(ptr.x, ptr.y);
  trailMat.uniforms.vel.value.set(ptr.vx, ptr.vy);
  ptr.vx *= .5; ptr.vy *= .5;
  blit(trailMat, trailB); [trailA, trailB] = [trailB, trailA];
  finalMat.uniforms.scene.value = rtScene.texture; finalMat.uniforms.trail.value = trailA.texture;
  finalMat.uniforms.iris.value = iris; finalMat.uniforms.aspect.value = cam.aspect;
  blit(finalMat, null);
}

/* ================= loop ================= */
const v3a = V(0, 0, 0), ray = new T.Raycaster(), plane = new T.Plane(V(0, 1, 0), -landTop), ndc = new T.Vector2();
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

  if (t < 3) {                                   // ---------- set A: the rooftop and the climb to the sun
    World.set = 'A';
    const p = clamp((t - .45) / 2.55) * .9;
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
    const par = 1 - seg(p, .6, .7);
    c.pos.x += m.sx * .35 * par; c.pos.y += m.sy * .18 * par;
    cam.position.copy(c.pos); cam.lookAt(c.tgt);
    cam.fov = lerp(38, 50, seg(p, .3, .5)) - seg(p, .74, .9) * 22;
    const vw = World.view, cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (vw && (Math.abs(vw.x) > .5 || Math.abs(vw.y) > .5)) cam.setViewOffset(cw, ch, -vw.x, -vw.y, cw, ch); else cam.clearViewOffset();
    scene.fog.density = .012 - seg(p, .3, .6) * .005;
    World.telemetry.alt = Math.max(0, d.pos.y - .26);
    fitFov(); present(scene, t > 2.55 ? lerp(1.6, 0, ease(seg(t, 2.55, 2.98))) : 9);
  } else if (t < 6) {                            // ---------- set B: India, seen through the lens
    World.set = 'B';
    const k = seg(t, 3, 6);
    cam.clearViewOffset();
    mapU.time.value = time; mapU.reveal.value = seg(k, 0, .28);
    const c = camB(k);
    c.pos.x += m.sx * 1.2 * (1 - k); c.pos.z -= m.sy * .8 * (1 - k);
    cam.position.copy(c.pos); cam.lookAt(c.tgt); cam.fov = 42; fitFov();
    ndc.set(m.x, m.y); ray.setFromCamera(ndc, cam);
    if (ray.ray.intersectPlane(plane, v3a)) mapU.mouse.value.lerp(v3a, .25);
    const dp = c.tgt.clone().add(V(Math.sin(time * .6) * .8, 4.2 - seg(k, .55, 1) * 1.6, 2.2));
    droneB.position.lerp(dp, .06); droneB.rotation.set(.12, Math.PI + Math.sin(time * .5) * .2, Math.sin(time) * .04);
    spinProps(droneB, 1, dt);
    const rv = mapU.reveal.value;
    edgeB.material.opacity = seg(rv, .2, .8) * .55;
    mapU.pulse.value = World.mapPulse || 0;
    beacons.forEach(b => {
      const on = clamp((rv - b.at * .9) * 6);
      b.sp.material.opacity = on * (.8 + .2 * Math.sin(time * 3 + b.x)) * (1 + (World.mapPulse || 0) * .5);
      b.bm.scale.y = on * (b.big ? 7 : 3.5) * (b.name === 'Hyderabad' ? 1 + seg(k, .6, 1) * 4 : 1) * (1 + (World.mapPulse || 0) * .4);
      b.bm.lookAt(cam.position.x, b.bm.position.y, cam.position.z);
      if (b.big && on > .5) {
        v3a.set(b.x, .4, b.z).project(cam);
        if (v3a.z < 1) World.labels.push({ name: b.name, x: (v3a.x * .5 + .5) * innerWidth, y: (-v3a.y * .5 + .5) * innerHeight, o: on });
      }
    });
    const rr = (time * 4) % 12; ringB.scale.setScalar(rr); ringB.material.opacity = .5 * (1 - rr / 12) * seg(k, .55, .7);
    ringB.position.set(HYD[0], .02, HYD[1]);
    present(sceneB, k < .2 ? ease(seg(k, 0, .16)) * 1.6 : 9);
  } else {                                       // ---------- set C: the summit (the curriculum sheet covers 6.1 to 9.1)
    World.set = 'C';
    if (t < 9) return;
    cam.clearViewOffset();
    const s = ease(seg(t, 9, 10));
    droneC.position.set(2.6 - s * .4, SPIRE_H + 3.6 + Math.sin(time * 2) * .08, 1.2);
    droneC.rotation.set(.08, -.6 + Math.sin(time * .5) * .1, 0);
    spinProps(droneC, 1, dt);
    cam.position.set(m.sx * 1.2, SPIRE_H + 3.3 - s * .4 + m.sy * .5, 17 - s * 4.5);
    cam.lookAt(0, SPIRE_H + 1.9, 0); cam.fov = 46; fitFov();
    spire.material.emissiveMap.offset.y = -time * .03;
    const pa = riseC.geometry.attributes.position, sp = riseC.geometry.userData.sp;
    for (let i = 0; i < sp.length; i++) { let y = pa.array[i * 3 + 1] + dt * sp[i] * 3; if (y > 70) y = 0; pa.array[i * 3 + 1] = y; }
    pa.needsUpdate = true;
    skyC.material.uniforms.k.value = s; skyC.material.uniforms.time.value = time;
    crestC.material.opacity = 1; crestC.rotation.y = Math.sin(time * .5) * .12;
    World.summit = s;
    present(sceneC, 9);
  }
}
function fitFov() { if (cam.aspect < 1) cam.fov = Math.min(80, cam.fov * (1.1 + (1 - cam.aspect) * .9)); cam.updateProjectionMatrix(); }

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  const pr = renderer.getPixelRatio();
  rtScene.setSize(Math.round(w * pr), Math.round(h * pr));
  trailMat.uniforms.aspect.value = w / h;
}
const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

World.init = async function (cv, onProgress) {
  canvas = cv;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  cam = new T.PerspectiveCamera(38, 1, .03, 900);
  clock = new T.Clock();
  await document.fonts.ready;
  const logo = await loadImg('img/logo.svg');
  buildScene(); buildMap(); buildClimb(logo); buildPost();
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
