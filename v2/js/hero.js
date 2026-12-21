/* Hero: five first-years launch the drone they built on a campus rooftop at dusk.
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

const Hero = {
  p: 0, ps: 0, ready: false, active: true, mouse: { x: 0, y: 0, sx: 0, sy: 0 },
  telemetry: { alt: 0, spd: 0, rpm: 0 },
};
window.Hero = Hero;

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

/* ---------- loop ---------- */
const tmp = V(0, 0, 0);
function frame() {
  requestAnimationFrame(frame);
  if (!Hero.active) return;
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  Hero.ps += (Hero.p - Hero.ps) * Math.min(1, dt * 5);
  const p = Hero.ps;
  const m = Hero.mouse; m.sx += (m.x - m.sx) * dt * 3; m.sy += (m.y - m.sy) * dt * 3;

  // drone
  const d = droneState(p, t);
  drone.position.copy(d.pos);
  drone.rotation.set(d.tilt, d.yaw, Math.sin(t * 1.3) * .02 * d.air);
  const spin = seg(p, .1, .17);
  const { props, discs, glow } = drone.userData;
  props.forEach(pg => { pg.rotation.y += pg.userData.dir * dt * (spin * 70 + (spin > 0 ? 2 : 0)); pg.visible = spin < .85; });
  discs.forEach(dc => { dc.material.opacity = spin * .22; });
  glow.intensity = spin * 2.2 * (1 - seg(p, .5, .7) * .6);
  drone.updateMatrixWorld(true);

  // crew
  const lookW = .35 + seg(p, .12, .2) * .65;
  people.forEach((pp, i) => {
    const want = p < .17 ? pp.cfg.idle : p < .27 ? (pp.cfg.pilot ? 'phone' : 'look') : CHEER[i];
    pp.play(want);
    pp.lookAt(d.pos, lookW);
    pp.update(dt);
  });

  // camera
  const c = camState(p, d);
  const par = 1 - seg(p, .7, .85);
  c.pos.x += m.sx * .35 * par; c.pos.y += m.sy * .18 * par;
  cam.position.copy(c.pos); cam.lookAt(c.tgt);
  cam.fov = lerp(38, 46, seg(p, .3, .7)) - seg(p, .8, .9) * 16;
  if (cam.aspect < 1) cam.fov = Math.min(75, cam.fov * (1.1 + (1 - cam.aspect) * .9));
  cam.updateProjectionMatrix();
  scene.fog.density = .012 - seg(p, .3, .7) * .006;

  Hero.telemetry.alt = Math.max(0, d.pos.y - .26);
  Hero.telemetry.rpm = Math.round(spin * 8400 + (spin > 0 ? Math.sin(t * 9) * 60 : 0));
  Hero.telemetry.spd = (seg(p, .3, .7) > 0 && seg(p, .3, .7) < 1) ? 4.2 + Math.sin(t * 2) * .3 : (d.air ? .3 : 0);
  renderer.render(scene, cam);
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
}

Hero.init = async function (cv, onProgress) {
  canvas = cv;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  cam = new T.PerspectiveCamera(38, 1, .03, 900);
  clock = new T.Clock();
  await document.fonts.ready;
  buildScene();
  // load only the five crew members (the bundle has twelve)
  const keep = new Set(CREW.map(c => c.name));
  for (const k of Object.keys(window.NIAT_AVATARS || {})) if (!keep.has(k)) delete window.NIAT_AVATARS[k];
  if (window.People) { await window.People.load(onProgress); addPeople(); }
  addEventListener('resize', resize); resize();
  addEventListener('pointermove', e => { Hero.mouse.x = e.clientX / innerWidth * 2 - 1; Hero.mouse.y = -(e.clientY / innerHeight * 2 - 1); });
  renderer.compile(scene, cam);
  Hero.ready = true;
  frame();
  return true;
};
})();
