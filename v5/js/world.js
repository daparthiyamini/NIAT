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
  g.fillStyle = '#f3e9dc'; g.font = '700 64px "Inter", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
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

/* ---------- facades: glass bands, mullions and lit rooms, computed in world space ---------- */
function facadeMat() {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .85, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vSeed; varying float vKind;\n#ifdef USE_INSTANCING\nattribute float kindA;\n#endif')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 wpI = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          wpI = instanceMatrix * wpI; vSeed = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453); vKind = kindA;
        #else
          vSeed = .5; vKind = .62;
        #endif
        vWP = (modelMatrix * wpI).xyz;
        vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN; varying float vSeed; varying float vKind;
      float hsh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float side = step(.5, abs(vWN.x));
        float u = mix(vWP.x, vWP.z, side), v = vWP.y + 26.;
        float roofTop = step(.6, vWN.y);
        float kind = vKind;                 // < .45 glass tower, < .8 concrete with balconies, else ribbon windows
        float fh = 3.4 + fract(vSeed * 5.) * .3, fw = 1.4 + fract(vSeed * 7.) * .5;
        vec2 cell = vec2(u / fw, v / fh); vec2 f = fract(cell); vec2 id = floor(cell);
        float n = hsh(vec3(id, floor(vSeed * 50.)));
        float podium = 1. - step(5., v);
        vec3 wall = diffuseColor.rgb;
        vec3 tint = mix(vec3(.3, .48, .56), vec3(.36, .48, .64), fract(vSeed * 11.));   // blue-green glass
        float win = 0., gl = 0.;
        vec3 c;
        if (kind < .45) {                                     // curtain wall
          float spandrel = step(.86, f.y);
          float mull = step(.96, f.x);
          gl = 1. - max(spandrel, mull);
          c = mix(wall * .55, tint * (.75 + .5 * n * .3) , gl);
          c = mix(c, wall * .9, max(spandrel * .6, mull * .3));
        } else if (kind < .8) {                               // concrete: punched windows and balcony slabs
          float w2 = step(.18, f.x) * step(f.x, .82) * step(.22, f.y) * step(f.y, .84);
          float slab = step(.9, f.y);
          gl = w2;
          vec3 recess = mix(vec3(.12, .13, .14), tint * .7, .5 + .3 * n);
          c = mix(wall, recess, w2);
          c = mix(c, wall * 1.12, slab);
          c *= 1. - step(.84, f.y) * step(f.y, .9) * .35;          // shadow under the slab
        } else {                                              // ribbon windows
          float rib = step(.3, f.y) * step(f.y, .78);
          gl = rib * (1. - step(.97, f.x));
          c = mix(wall, tint * .85, gl);
        }
        win = gl * (1. - roofTop) * (1. - podium * .5);
        c = mix(c, mix(wall * .7, vec3(.1, .12, .14), .5), podium * (1. - roofTop) * step(.2, f.y) * .6);   // shopfronts
        c *= mix(.62, 1., smoothstep(0., 9., v));            // ground-level occlusion
        c *= .93 + .07 * hsh(vec3(floor(u * .25), floor(v * .3), vSeed));   // weathering
        c = mix(c, vec3(.58, .57, .54) * (.9 + .1 * n), roofTop);
        diffuseColor.rgb = c;
        vec3 roomLight = vec3(0.);
        float roomV = 0.;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += roomLight;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .06, win);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, .85, win);`);
  };
  return m;
}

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
  // a clear Hyderabad afternoon: blue sky, light haze on the horizon, white sun
  const horizon = new T.Color(0xdde7ee), fogC = new T.Color(0xc5d3de);
  scene.fog = new T.FogExp2(fogC, .0055);
  // sky dome
  const sky = new T.Mesh(new T.SphereGeometry(400, 48, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new T.Color(0x3f7fc4) }, mid: { value: new T.Color(0x8dbbe3) }, hor: { value: horizon }, sunDir: { value: V(-.55, .55, -.63).normalize() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top, mid, hor, sunDir; varying vec3 vP;
      void main(){ vec3 n = normalize(vP); float h = n.y; vec3 c = mix(hor, mid, smoothstep(-.02, .18, h)); c = mix(c, top, smoothstep(.18, .65, h));
        float s = max(dot(n, sunDir), 0.); c += vec3(1., .97, .9) * (pow(s, 900.) * 3. + pow(s, 16.) * .25);
        c = mix(c, vec3(.62,.66,.68), smoothstep(.0, -.25, h));
        gl_FragColor = vec4(c, 1.); }`,
  }));
  scene.add(sky);
  { // the sky as the environment, so glass reflects it the way real towers do
    const pm = new T.PMREMGenerator(renderer), es = new T.Scene(); es.add(sky.clone());
    scene.environment = pm.fromScene(es, .02).texture; scene.environmentIntensity = .9; pm.dispose();
  }
  scene.add(new T.HemisphereLight(0xdcecff, 0x7a7266, .7));
  sun = new T.DirectionalLight(0xfff3e2, 3.1);
  sun.position.set(-14, 22, -16); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 60 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
  scene.add(sun);
  const rim = new T.DirectionalLight(0xffffff, .35); rim.position.set(10, 8, 12); scene.add(rim);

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
  cart.position.set(-4.2, .4, -1.8); cart.rotation.y = .4; cart.castShadow = cart.receiveShadow = true; scene.add(cart); window.__cart = [cart];
  const laptop = new T.Mesh(new T.BoxGeometry(.38, .02, .26), new T.MeshStandardMaterial({ color: 0x9a9aa2, metalness: .8, roughness: .3 }));
  laptop.position.set(-4.2, .81, -1.8); laptop.rotation.y = .4; scene.add(laptop);
  const scr = new T.Mesh(new T.PlaneGeometry(.36, .23), new T.MeshBasicMaterial({ color: 0xffb46a }));
  scr.position.set(-4.27, .93, -1.93); scr.rotation.set(-.25, .4, 0); scene.add(scr); window.__cart.push(laptop, scr);
  const tank = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 2.4, 24), new T.MeshStandardMaterial({ color: 0x7d7370, roughness: .7 }));
  tank.position.set(8.5, 1.2, -8); tank.castShadow = true; scene.add(tank);
  for (let i = 0; i < 6; i++) {                                    // solar panels
    const sp = new T.Mesh(new T.BoxGeometry(2, .06, 1.1), new T.MeshStandardMaterial({ color: 0x1a2240, roughness: .25, metalness: .6 }));
    sp.position.set(-8 + (i % 3) * 2.3, .55, 7 + Math.floor(i / 3) * 1.6); sp.rotation.x = -.35; sp.castShadow = true; scene.add(sp);
  }

  // the city below: towers with real floors, glass bands, lit rooms, set-backs and rooftop kit
  const cityMat = facadeMat();
  const box = new T.BoxGeometry(1, 1, 1);
  const towers = [];
  for (let i = 0; i < 520; i++) {
    const a = Math.random() * Math.PI * 2, r = 30 + Math.pow(Math.random(), .7) * 210;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 24 && Math.abs(z) < 24) continue;
    const tall = r > 80 && Math.random() < .22;
    const hgt = r < 60 ? 10 + Math.random() * 14 : (tall ? 30 : 10) + Math.random() * (tall ? 34 : 22);
    const w = 6 + Math.random() * 8, d = 6 + Math.random() * 8;
    towers.push([x, z, w, d, hgt, Math.random() * .4]);
    if (tall && Math.random() < .7) towers.push([x, z, w * .68, d * .68, hgt + 6 + Math.random() * 10, 0]);  // set-back crown
  }
  // the skyline ahead: a dense cluster of tall glass towers, like Hyderabad's Financial District
  for (let i = 0; i < 30; i++) {
    const ang = Math.atan2(-.83, -.55) + (Math.random() - .5) * 1.3, r = 120 + Math.random() * 130;
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r, w = 10 + Math.random() * 10, d = 10 + Math.random() * 10;
    const hgt = 50 + Math.random() * 70;
    towers.push([x, z, w, d, hgt, Math.random() * .5, .1]);                         // glass
    towers.push([x, z, w * 1.8, d * 1.6, 7 + Math.random() * 4, Math.random() * .5, .62]);   // podium
    if (Math.random() < .5) towers.push([x, z, w * .7, d * .7, hgt + 5 + Math.random() * 8, 0, .1]);
  }
  const inst = new T.InstancedMesh(box, cityMat, towers.length + 1);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = V(1, 1, 1), pos = V(0, 0, 0), col = new T.Color();
  const kinds = new Float32Array(towers.length + 1);
  const WALLS = [0xe8e2d8, 0xcfc8bd, 0xf2efe9, 0xb9c0c8, 0xd9cfc2, 0xa9b4be, 0xe0d6c6];   // Hyderabad's pale concrete, beige and glass
  towers.forEach(([x, z, w, d, h, rot, kind], i) => {
    sc.set(w, h, d); pos.set(x, -26 + h / 2, z); q.setFromAxisAngle(V(0, 1, 0), rot);
    m4.compose(pos, q, sc); inst.setMatrixAt(i, m4);
    col.setHex(WALLS[Math.random() * WALLS.length | 0]); inst.setColorAt(i, col);
    kinds[i] = kind ?? (h > 40 ? .1 : Math.random());
  });
  kinds[towers.length] = .62;
  inst.geometry = box.clone(); inst.geometry.setAttribute('kindA', new T.InstancedBufferAttribute(kinds, 1));
  // the building we stand on, same skin
  sc.set(25.6, 26, 25.6); pos.set(0, -13.6, 0); q.identity(); m4.compose(pos, q, sc); inst.setMatrixAt(towers.length, m4); inst.setColorAt(towers.length, col.setHex(0x8a7c74));
  inst.receiveShadow = true; scene.add(inst);
  // rooftop kit: water tanks, plant rooms, antennas
  const kitMat = new T.MeshStandardMaterial({ color: 0xbdb7ae, roughness: .85 });
  const tankMat = new T.MeshStandardMaterial({ color: 0x2a2d33, roughness: .6 });
  const kits = new T.InstancedMesh(box, kitMat, towers.length), tanks = new T.InstancedMesh(new T.CylinderGeometry(.5, .5, 1, 12), tankMat, towers.length);
  const mast = new T.InstancedMesh(new T.CylinderGeometry(.06, .06, 1, 4), new T.MeshBasicMaterial({ color: 0x1a1214 }), towers.length);
  towers.forEach(([x, z, w, d, h], i) => {
    const top = -26 + h;
    sc.set(w * .35, 2.2, d * .3); pos.set(x + w * .15, top + 1.1, z - d * .1); m4.compose(pos, q.identity(), sc); kits.setMatrixAt(i, m4);
    sc.set(1.6, 1.8, 1.6); pos.set(x - w * .25, top + .9, z + d * .2); m4.compose(pos, q, sc); tanks.setMatrixAt(i, m4);
    const mh = h > 35 ? 5 + Math.random() * 6 : .01;
    sc.set(1, mh, 1); pos.set(x - w * .1, top + mh / 2, z - d * .2); m4.compose(pos, q, sc); mast.setMatrixAt(i, m4);
  });
  scene.add(kits, tanks, mast);
  // red aviation lights on the tall ones
  const av = []; towers.forEach(([x, z, w, d, h]) => { if (h > 35) av.push(x - w * .1, -26 + h + (h > 35 ? 8 : 0), z - d * .2); });
  const ag = new T.BufferGeometry(); ag.setAttribute('position', new T.Float32BufferAttribute(av, 3));
  // (aviation lights are invisible by day)
  const ground = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshStandardMaterial({ color: 0x7d806e, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -26; scene.add(ground);
  // roads: lines of warm street lights between the blocks
  const lg = new T.BufferGeometry(), lp = [];
  for (let i = 0; i < 2400; i++) {
    const along = (Math.random() - .5) * 520, lane = Math.round((Math.random() - .5) * 18) * 28 + (Math.random() < .5 ? -1.6 : 1.6);
    if (Math.random() < .5) lp.push(along, -25.7, lane); else lp.push(lane, -25.7, along);
  }
  lg.setAttribute('position', new T.Float32BufferAttribute(lp, 3));
  // (street lights are off by day) — instead, trees: lots of green between the blocks, as in Hyderabad's tech districts
  {
    const trunkG = new T.CylinderGeometry(.18, .26, 1, 6), crownG = new T.IcosahedronGeometry(1, 2);
    const N = 1400, trunks = new T.InstancedMesh(trunkG, new T.MeshStandardMaterial({ color: 0x5b4636, roughness: 1 }), N);
    const crowns = new T.InstancedMesh(crownG, new T.MeshStandardMaterial({ color: 0xffffff, roughness: .95 }), N * 2);
    const GREENS = [0x4f7a3a, 0x5d8a43, 0x3f6b33, 0x6f9650, 0x557d3c];
    let k = 0;
    for (let i = 0; i < N; i++) {
      let x, z; do { x = (Math.random() - .5) * 460; z = (Math.random() - .5) * 460; } while (Math.abs(x) < 26 && Math.abs(z) < 26);
      const h = 2.5 + Math.random() * 3;
      sc.set(1, h, 1); pos.set(x, -26 + h / 2, z); m4.compose(pos, q.identity(), sc); trunks.setMatrixAt(i, m4);
      for (let j = 0; j < 2; j++) {
        const r = 1.6 + Math.random() * 1.8;
        sc.set(r, r * (.75 + Math.random() * .3), r); pos.set(x + (Math.random() - .5) * 1.4, -26 + h + r * .55 + j * r * .45, z + (Math.random() - .5) * 1.4);
        m4.compose(pos, q, sc); crowns.setMatrixAt(k, m4); crowns.setColorAt(k, col.setHex(GREENS[Math.random() * GREENS.length | 0])); k++;
      }
    }
    trunks.castShadow = crowns.castShadow = false; scene.add(trunks, crowns);
  }

  drone = makeDrone(); drone.position.set(0, .26, 0); scene.add(drone);
}

// the previous layout, made real: one group of four NIATians round the pad (cut-out photos), always facing the camera, casting shadows.
// Aastha flies the drone from the lab cart beside them (her photo ends at the thighs; the cart hides that)
const ROOF_PEOPLE = [
  // file, size in px, angle round the pad, distance, height of the photo in metres
  { f: 'p1', w: 184, h: 670, a: -1.15, r: 2.35, H: 1.74 },
  { f: 'p2', w: 164, h: 732, a: -.3, r: 2.45, H: 1.78 },
  { f: 'p3', w: 235, h: 833, a: .6, r: 2.3, H: 1.8 },
];
let cutouts = []; const CREW_C = { x: 0, z: 0 };
function addPeople() {
  const L = new T.TextureLoader();
  const make = (c, x, y, z, H) => {
    const tex = L.load(`img/roof/${c.f}.webp`); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const Wm = H * c.w / c.h;
    const geo = new T.PlaneGeometry(Wm, H); geo.translate(0, H / 2, 0);
    // a warm sunset grade so studio photos sit in the evening light
    const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .45, color: 0xffffff, side: T.DoubleSide, fog: true });
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true;
    m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tex, alphaTest: .45 });
    scene.add(m); cutouts.push(m);
    return m;
  };
  ROOF_PEOPLE.forEach(c => make(c, Math.sin(c.a) * c.r, 0, Math.cos(c.a) * c.r, c.H));
  // the pilot: Aastha behind the lab cart, on the group's left
  const cx = Math.sin(-2.2) * 2.5, cz = Math.cos(-2.2) * 2.5, dx = cx - 6.4, dz = cz - 8.2, dl = Math.hypot(dx, dz);
  if (window.__cart) { window.__cart.forEach(o => { o.position.x += cx + 4.2; o.position.z += cz + 1.8; }); }
  make({ f: 'aa', w: 279, h: 569 }, cx + dx / dl * .5, .5, cz + dz / dl * .5, 1.12);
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
// India, full official outline (all of Jammu & Kashmir and Ladakh), traced from the Wikimedia "India-map-en" map
const INDIA = [[75.08,37.22],[75.04,37.11],[74.97,37.1],[74.8,37.16],[74.69,37.06],[74.56,37.06],[74.43,36.98],[74.17,37.07],[74.15,37.01],[74.3,36.91],[74.28,36.84],[74.2,36.81],[73.89,36.89],[73.65,36.83],[73.5,36.85],[73.38,36.67],[73.25,36.65],[73.21,36.51],[72.98,36.35],[72.87,36.33],[72.83,36.24],[72.92,36.09],[72.9,35.98],[72.97,35.91],[73.4,35.94],[73.75,35.69],[73.82,35.58],[73.95,35.64],[74.01,35.62],[74.06,35.43],[74.19,35.31],[74.41,35.26],[74.49,35.19],[74.48,35.09],[74.27,34.89],[74.05,34.85],[73.87,34.66],[73.74,34.62],[73.81,34.53],[73.77,34.41],[73.84,34.3],[73.8,34.04],[73.89,33.94],[73.94,33.69],[73.88,33.53],[73.87,33.14],[74.12,33.01],[74.38,32.98],[74.65,32.77],[74.97,32.74],[75.01,32.69],[74.97,32.58],[75.12,32.46],[75.18,32.48],[75.63,32.36],[75.71,32.25],[75.71,32.16],[75.55,32.04],[75.32,32.04],[75.11,31.89],[74.97,31.87],[74.8,31.69],[74.93,31.41],[74.93,31.32],[74.81,31.18],[74.88,31.04],[74.67,30.91],[74.61,30.73],[74.21,30.35],[74.22,30.07],[74.0,29.94],[73.69,29.9],[73.57,29.66],[73.54,29.45],[73.2,28.98],[72.95,28.74],[72.66,28.7],[72.63,28.59],[72.45,28.46],[72.34,28.17],[72.04,27.97],[72.05,27.88],[71.95,27.75],[71.11,27.67],[70.91,27.55],[70.83,27.58],[70.76,27.72],[70.75,27.94],[70.55,27.93],[70.35,27.85],[69.99,27.39],[69.47,26.95],[69.53,26.67],[69.64,26.53],[69.94,26.44],[70.12,26.46],[70.22,26.4],[70.24,26.2],[70.09,25.94],[70.12,25.76],[70.37,25.47],[70.65,25.5],[70.75,25.43],[70.7,25.3],[70.73,25.14],[70.94,24.85],[70.99,24.61],[71.11,24.46],[71.02,24.28],[71.09,24.19],[71.07,24.12],[70.94,24.07],[70.88,23.96],[70.71,23.94],[70.63,23.97],[70.6,24.13],[70.54,24.17],[70.39,24.07],[70.13,24.06],[70.08,23.91],[69.94,23.87],[69.71,23.91],[69.44,24.06],[69.17,23.96],[69.05,24.03],[68.89,24.0],[68.64,24.06],[68.64,23.73],[68.5,23.67],[68.13,23.74],[68.06,23.61],[68.09,23.47],[68.01,23.36],[68.08,23.33],[68.27,23.37],[68.31,23.32],[68.28,23.19],[68.7,22.79],[69.32,22.49],[69.65,22.49],[69.66,22.58],[69.74,22.62],[70.03,22.6],[70.08,22.71],[70.28,22.7],[70.45,22.87],[70.59,22.8],[70.61,22.73],[70.56,22.62],[70.4,22.56],[70.15,22.28],[69.91,22.25],[69.84,22.18],[69.67,22.15],[69.54,22.07],[69.4,22.1],[69.19,22.0],[69.07,22.05],[69.01,22.19],[68.85,22.15],[68.82,22.04],[68.91,21.81],[69.68,21.15],[69.97,20.75],[70.25,20.56],[70.41,20.39],[70.63,20.36],[70.76,20.28],[70.95,20.38],[71.16,20.37],[71.43,20.45],[71.54,20.54],[71.82,20.62],[71.88,20.7],[72.07,20.74],[72.15,20.96],[72.32,21.14],[72.24,21.28],[72.31,21.43],[72.25,21.52],[72.24,21.66],[72.34,21.81],[72.35,21.93],[72.47,21.97],[72.7,21.91],[72.7,21.8],[72.55,21.74],[72.56,21.62],[72.67,21.62],[72.73,21.55],[72.7,21.44],[72.58,21.35],[72.85,21.32],[72.9,21.23],[72.84,21.16],[72.73,21.12],[72.71,20.98],[72.6,20.9],[72.74,20.67],[72.93,20.14],[72.77,19.92],[72.7,19.52],[72.63,19.41],[72.77,19.2],[72.72,19.07],[72.81,19.01],[72.76,18.88],[72.79,18.66],[72.9,18.77],[73.01,18.76],[73.05,18.71],[73.03,18.64],[72.94,18.58],[72.94,18.45],[72.81,18.4],[72.9,18.22],[72.84,18.06],[73.0,17.9],[72.99,17.76],[73.13,17.47],[73.15,17.12],[73.23,17.05],[73.21,16.96],[73.27,16.85],[73.26,16.6],[73.35,16.05],[73.49,15.82],[73.51,15.65],[73.63,15.54],[73.74,15.22],[73.82,15.17],[73.8,15.06],[73.9,14.98],[74.0,14.73],[74.11,14.64],[74.15,14.52],[74.28,14.49],[74.31,14.43],[74.28,14.31],[74.41,14.21],[74.41,14.08],[74.49,14.01],[74.45,13.87],[74.68,13.45],[74.67,13.16],[74.73,12.85],[74.94,12.44],[75.14,11.92],[75.27,11.86],[75.58,11.53],[75.67,11.25],[75.76,11.17],[75.87,10.94],[75.99,10.43],[76.11,10.22],[76.18,10.2],[76.27,10.08],[76.26,9.99],[76.17,9.97],[76.3,9.64],[76.35,9.28],[76.44,9.15],[76.42,8.98],[76.51,8.91],[76.58,8.72],[76.92,8.42],[77.04,8.39],[77.08,8.28],[77.24,8.13],[77.4,8.13],[77.5,8.02],[77.69,8.02],[78.06,8.3],[78.26,8.35],[78.3,8.82],[78.46,8.99],[78.55,9.03],[78.72,9.01],[78.87,9.1],[79.25,9.13],[79.1,9.3],[79.08,9.48],[79.42,9.89],[79.39,10.02],[79.52,10.16],[79.64,10.19],[79.84,10.13],[80.12,10.2],[80.07,10.27],[80.07,10.97],[79.98,11.24],[80.04,11.41],[79.99,11.57],[80.08,11.87],[80.38,12.18],[80.31,12.36],[80.48,12.47],[80.66,12.83],[80.6,13.14],[80.38,13.28],[80.42,13.39],[80.48,13.4],[80.59,13.35],[80.59,13.42],[80.38,13.92],[80.4,14.03],[80.49,14.08],[80.49,14.18],[80.34,14.81],[80.34,14.93],[80.53,15.11],[80.61,15.32],[80.76,15.44],[80.95,15.51],[81.1,15.49],[81.2,15.36],[81.3,15.39],[81.6,15.78],[81.65,15.99],[81.76,16.06],[81.89,16.05],[82.0,15.94],[82.58,16.1],[82.68,16.21],[82.79,16.24],[82.88,16.18],[82.87,16.42],[82.93,16.5],[82.89,16.56],[82.8,16.51],[82.71,16.58],[82.73,16.69],[83.02,16.84],[83.17,16.98],[83.53,17.07],[83.78,17.29],[83.79,17.49],[83.85,17.59],[84.2,17.83],[84.53,17.98],[85.01,18.49],[85.1,18.7],[85.67,19.1],[85.67,19.14],[85.52,19.18],[85.53,19.29],[85.76,19.42],[85.84,19.38],[85.83,19.26],[85.88,19.2],[86.72,19.51],[87.15,19.88],[87.12,20.03],[87.32,20.23],[87.31,20.37],[87.36,20.44],[87.23,20.58],[87.19,20.74],[87.48,21.01],[87.85,21.11],[88.14,21.13],[88.15,21.24],[88.27,21.28],[88.36,21.26],[88.4,21.2],[88.29,21.03],[88.34,20.97],[88.42,20.98],[88.57,20.92],[88.69,20.98],[88.8,20.9],[88.92,20.99],[89.04,20.89],[89.15,20.97],[89.34,20.92],[89.34,21.01],[89.22,21.14],[89.22,21.31],[89.3,21.62],[89.22,21.77],[89.2,22.06],[89.13,22.18],[89.18,22.44],[89.13,22.57],[89.24,22.71],[89.18,22.77],[88.99,22.82],[89.04,23.08],[88.8,23.3],[88.85,23.44],[89.02,23.59],[89.01,23.91],[88.72,23.95],[88.58,24.01],[88.49,24.11],[88.41,24.33],[88.48,24.47],[88.68,24.51],[88.78,24.76],[89.05,24.83],[89.22,24.8],[89.29,24.92],[89.26,25.01],[89.13,25.05],[89.1,25.18],[88.82,25.2],[88.77,25.31],[88.45,25.55],[88.44,25.64],[88.5,25.69],[88.56,25.85],[88.89,26.04],[88.97,26.0],[88.98,25.89],[89.11,25.78],[89.15,25.79],[89.14,25.92],[89.37,25.97],[89.75,25.62],[89.89,25.65],[89.96,25.71],[90.12,25.7],[90.19,25.55],[90.13,25.36],[90.2,25.25],[90.19,25.17],[90.1,25.09],[90.09,24.93],[90.16,24.89],[90.26,24.9],[90.41,24.81],[90.84,24.74],[91.01,24.84],[91.2,24.75],[91.46,24.82],[91.99,24.68],[92.09,24.76],[92.31,24.74],[92.53,24.63],[92.56,24.54],[92.45,24.44],[92.52,24.29],[92.39,24.2],[92.35,24.02],[92.19,24.02],[92.19,23.85],[92.15,23.8],[91.97,23.82],[91.78,23.69],[91.52,23.62],[91.37,23.17],[91.52,22.87],[91.53,22.6],[91.66,22.69],[91.75,22.61],[91.73,22.49],[91.87,22.46],[91.97,22.54],[91.97,22.85],[92.12,22.99],[92.16,23.22],[92.37,23.28],[92.44,23.24],[92.45,23.14],[92.55,23.01],[92.53,22.83],[92.65,22.62],[92.63,22.46],[92.56,22.36],[92.72,22.05],[92.68,21.91],[92.73,21.46],[92.69,21.3],[92.77,21.26],[92.87,21.34],[93.05,21.23],[93.11,21.39],[93.24,21.53],[93.28,21.84],[93.19,22.41],[93.3,22.5],[93.52,22.54],[93.54,22.71],[93.48,22.87],[93.58,23.07],[93.55,23.13],[93.59,23.47],[93.8,23.57],[93.94,23.47],[94.08,23.49],[94.21,23.42],[94.32,23.48],[94.31,23.63],[94.41,23.75],[94.45,23.94],[94.6,24.05],[94.62,24.19],[94.78,24.36],[94.83,24.6],[94.74,24.67],[94.71,24.87],[95.04,25.1],[95.16,25.27],[95.16,25.45],[95.28,25.62],[95.21,26.11],[95.33,26.23],[95.57,26.27],[95.72,26.44],[96.07,26.63],[96.24,26.87],[96.46,26.88],[96.57,26.94],[96.65,26.91],[96.85,27.0],[96.94,26.93],[97.02,26.78],[97.25,26.73],[97.24,26.82],[97.04,27.06],[97.0,27.25],[97.27,27.4],[97.49,27.64],[97.41,27.76],[97.48,27.86],[97.36,27.87],[97.21,27.96],[97.03,27.95],[96.8,28.08],[96.59,28.03],[96.5,28.08],[96.51,28.19],[96.79,28.41],[96.65,28.69],[96.56,28.68],[96.49,28.59],[96.35,28.62],[96.39,28.79],[96.6,28.91],[96.42,28.97],[96.36,29.1],[96.28,29.13],[96.11,29.08],[95.58,28.72],[95.08,28.9],[94.91,29.06],[94.55,28.81],[94.21,28.4],[93.97,28.38],[93.86,28.32],[93.66,28.38],[93.52,28.25],[93.49,28.03],[93.16,27.99],[93.14,27.92],[92.9,27.8],[92.97,27.71],[92.87,27.55],[92.62,27.49],[92.42,27.52],[92.12,27.4],[91.88,27.59],[91.88,27.23],[92.31,27.12],[92.4,27.0],[92.35,26.88],[92.35,26.58],[92.31,26.53],[92.03,26.55],[91.86,26.48],[91.42,26.48],[91.23,26.39],[90.97,26.42],[90.7,26.57],[90.52,26.53],[90.45,26.43],[90.27,26.46],[90.12,26.37],[89.98,26.39],[89.76,26.55],[89.57,26.5],[89.47,26.52],[89.29,26.66],[89.11,26.91],[89.2,27.08],[89.12,27.23],[89.12,27.32],[89.24,27.49],[89.25,27.61],[89.14,27.78],[89.01,27.83],[88.77,27.7],[88.49,27.68],[88.59,27.44],[88.43,27.27],[88.36,26.83],[88.53,26.5],[88.46,26.12],[88.33,26.04],[88.18,26.11],[87.95,26.03],[87.84,26.08],[87.59,26.05],[87.35,26.23],[87.14,26.12],[86.82,26.17],[86.69,26.3],[86.55,26.28],[86.4,26.36],[86.27,26.31],[86.07,26.54],[85.78,26.48],[85.68,26.5],[85.59,26.6],[85.16,26.74],[85.06,27.09],[84.78,27.13],[84.68,27.25],[84.32,27.23],[84.22,27.16],[83.98,27.2],[83.83,27.1],[83.73,27.16],[83.33,27.23],[83.28,27.3],[83.28,27.41],[83.02,27.4],[82.69,27.61],[82.55,27.65],[82.3,27.64],[82.19,27.75],[82.03,27.81],[81.93,27.97],[81.79,28.01],[81.58,28.21],[81.19,28.31],[81.02,28.51],[80.89,28.4],[80.49,28.63],[80.45,28.73],[80.49,28.79],[80.6,28.8],[80.6,28.91],[80.7,29.05],[80.69,29.28],[80.8,29.4],[80.84,29.6],[81.01,29.69],[81.05,29.79],[81.2,29.81],[81.35,30.0],[81.51,30.03],[81.51,30.12],[81.27,30.16],[81.19,30.32],[81.03,30.31],[80.74,30.4],[80.7,30.46],[80.72,30.6],[80.19,30.86],[80.07,30.8],[79.97,30.84],[79.78,31.04],[79.72,31.2],[79.58,31.33],[79.5,31.33],[79.41,31.19],[79.29,31.19],[79.19,31.38],[79.29,31.51],[79.19,31.68],[79.22,31.91],[79.11,31.99],[79.07,32.13],[78.95,32.22],[78.99,32.31],[78.95,32.52],[79.02,32.59],[79.23,32.57],[79.33,32.34],[79.49,32.28],[79.79,32.53],[79.96,32.51],[80.06,32.59],[80.09,32.73],[79.86,32.98],[79.93,33.23],[79.53,33.31],[79.43,33.38],[79.39,33.59],[79.54,33.8],[79.5,33.89],[79.39,33.91],[79.37,33.99],[79.42,34.1],[79.5,34.13],[79.95,34.04],[79.97,34.13],[80.08,34.2],[80.17,34.47],[80.4,34.54],[80.39,34.65],[80.43,34.7],[80.69,34.73],[80.78,35.13],[80.96,35.39],[80.95,35.55],[80.57,35.81],[80.42,35.82],[80.12,35.94],[80.03,36.05],[79.62,35.86],[79.41,35.94],[79.36,35.88],[78.89,35.8],[78.74,35.65],[78.59,35.59],[78.28,35.56],[78.18,35.51],[77.98,35.53],[77.96,35.65],[77.83,35.82],[77.32,35.84],[77.23,35.95],[77.17,36.21],[76.97,36.28],[76.84,36.43],[76.63,36.45],[76.52,36.54],[76.41,36.55],[76.37,36.66],[76.1,36.81],[75.77,37.17],[75.71,37.19],[75.67,37.14],[75.47,37.14],[75.32,37.08],[75.14,37.22]];
// Lakshadweep and the Andaman & Nicobar Islands
const ISLES = [[[92.93,13.18],[92.84,13.19],[92.74,13.15],[92.72,13.11],[92.7,12.95],[92.72,12.81],[92.68,12.76],[92.59,12.75],[92.6,12.66],[92.51,12.56],[92.57,12.43],[92.56,12.35],[92.58,12.33],[92.56,12.26],[92.5,12.23],[92.56,12.12],[92.54,11.91],[92.46,11.65],[92.41,11.6],[92.36,11.59],[92.4,11.49],[92.39,11.41],[92.38,11.39],[92.42,11.33],[92.43,11.22],[92.46,11.2],[92.48,11.13],[92.43,11.08],[92.34,11.07],[92.34,11.04],[92.36,11.02],[92.43,11.05],[92.5,11.01],[92.51,10.97],[92.48,10.87],[92.51,10.81],[92.51,10.76],[92.45,10.71],[92.38,10.59],[92.22,10.57],[92.15,10.46],[92.18,10.4],[92.17,10.24],[92.36,10.15],[92.39,10.15],[92.39,10.27],[92.45,10.34],[92.42,10.57],[92.46,10.62],[92.51,10.63],[92.57,10.61],[92.56,10.73],[92.6,10.78],[92.55,10.86],[92.58,10.96],[92.55,10.97],[92.52,11.02],[92.55,11.12],[92.59,11.17],[92.62,11.17],[92.63,11.22],[92.57,11.33],[92.63,11.45],[92.64,11.54],[92.56,11.64],[92.57,11.74],[92.64,11.81],[92.69,11.82],[92.76,11.79],[92.81,11.7],[92.81,11.61],[92.88,11.57],[92.9,11.53],[92.92,11.57],[92.89,11.62],[92.9,11.73],[92.98,11.84],[92.96,11.92],[92.9,11.9],[92.83,11.95],[92.78,11.93],[92.72,11.96],[92.69,12.01],[92.72,12.08],[92.78,12.11],[92.84,12.23],[92.85,12.3],[92.8,12.38],[92.82,12.5],[92.75,12.59],[92.78,12.66],[92.91,12.7],[92.94,12.84],[92.91,12.9],[92.92,12.95],[92.96,13.0],[92.95,13.02],[92.96,13.16]],[[93.28,7.41],[93.24,7.35],[93.3,7.27],[93.32,7.29],[93.38,7.24],[93.39,7.14],[93.44,7.01],[93.44,6.98],[93.38,6.91],[93.41,6.86],[93.4,6.79],[93.53,6.67],[93.54,6.6],[93.57,6.56],[93.68,6.55],[93.72,6.6],[93.75,6.75],[93.64,6.9],[93.66,7.04],[93.68,7.05],[93.58,7.12],[93.56,7.24],[93.47,7.29],[93.46,7.32]],[[72.57,10.54],[72.48,10.55],[72.45,10.5],[72.47,10.44],[72.45,10.37],[72.38,10.34],[72.33,10.35],[72.31,10.28],[72.21,10.16],[72.07,10.12],[72.09,10.08],[72.05,9.99],[72.08,9.89],[72.15,9.92],[72.18,10.01],[72.28,10.07],[72.44,10.06],[72.41,10.14],[72.4,10.21],[72.45,10.29],[72.43,10.36],[72.49,10.43],[72.54,10.45]],[[93.31,8.02],[93.23,7.98],[93.2,7.86],[93.16,7.83],[93.09,7.82],[93.1,7.71],[93.2,7.63],[93.25,7.66],[93.29,7.72],[93.4,7.73],[93.39,7.8],[93.45,7.86],[93.45,7.9],[93.35,7.93]],[[73.53,10.79],[73.5,10.76],[73.46,10.65],[73.55,10.56],[73.61,10.55],[73.64,10.58],[73.68,10.69]],[[71.85,11.23],[71.8,11.16],[71.89,11.08],[71.93,10.99],[71.97,10.97],[72.02,10.99],[72.01,11.15],[71.96,11.17],[71.88,11.23]],[[72.24,10.89],[72.13,10.91],[72.1,10.82],[72.04,10.8],[71.97,10.81],[71.94,10.78],[71.98,10.66],[72.01,10.62],[72.07,10.68],[72.11,10.8],[72.26,10.84]],[[93.23,13.83],[93.22,13.83],[93.16,13.64],[93.08,13.61],[93.06,13.54],[93.07,13.45],[93.1,13.45],[93.14,13.48],[93.13,13.52],[93.16,13.62],[93.23,13.65],[93.27,13.63],[93.33,13.66]],[[92.83,8.23],[92.83,8.17],[92.87,8.1],[92.88,8.01],[92.91,7.97],[92.98,7.97],[93.04,8.03],[92.95,8.13],[92.92,8.22]],[[72.97,11.48],[72.83,11.35],[72.84,11.25],[72.85,11.23],[72.94,11.23],[72.99,11.32],[72.99,11.46]],[[71.55,11.89],[71.52,11.82],[71.54,11.75],[71.63,11.7],[71.74,11.71],[71.72,11.79],[71.63,11.88]],[[72.62,8.94],[72.55,8.89],[72.52,8.82],[72.63,8.8],[72.7,8.74],[72.73,8.77],[72.73,8.82],[72.68,8.93]],[[72.68,11.21],[72.57,11.19],[72.57,11.12],[72.61,11.03],[72.57,10.98],[72.54,10.97],[72.54,10.9],[72.63,10.91],[72.67,10.94],[72.64,11.07]],[[71.81,12.29],[71.76,12.22],[71.7,12.2],[71.71,12.07],[71.75,12.01],[71.83,12.06]],[[92.71,8.89],[92.63,8.98],[92.56,8.97],[92.52,8.94],[92.51,8.84],[92.65,8.84]],[[93.36,8.38],[93.37,8.31],[93.35,8.26],[93.44,8.15],[93.53,8.24],[93.5,8.3]],[[73.41,9.96],[73.41,9.88],[73.57,9.86],[73.55,9.95],[73.51,10.0]],[[71.98,11.54],[72.0,11.41],[72.09,11.4],[72.11,11.44],[72.09,11.52],[72.07,11.54]],[[72.37,10.78],[72.33,10.69],[72.44,10.64],[72.48,10.73]],[[72.87,8.39],[72.82,8.39],[72.77,8.34],[72.84,8.25],[72.89,8.34]],[[91.98,10.72],[91.98,10.69],[92.05,10.64],[92.1,10.66],[92.12,10.69],[92.06,10.75],[92.02,10.75]],[[72.54,11.61],[72.54,11.52],[72.61,11.51],[72.65,11.54],[72.65,11.58]],[[93.6,14.49],[93.57,14.52],[93.53,14.53],[93.49,14.5],[93.48,14.43],[93.6,14.45]],[[93.74,11.98],[93.63,11.95],[93.57,11.91],[93.62,11.88],[93.7,11.89]],[[94.06,13.13],[94.03,13.08],[94.08,13.01],[94.1,13.02],[94.11,13.13]],[[92.16,11.27],[92.15,11.29],[92.06,11.28],[92.07,11.21],[92.1,11.19]],[[92.75,8.59],[92.68,8.61],[92.65,8.53]],[[92.91,11.5],[92.89,11.44],[92.93,11.39],[92.96,11.42]]];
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
  const bg = new T.Color(0x0c0306);
  sceneB.background = bg.clone();
  sceneB.fog = new T.FogExp2(bg, .016);
  const pos = [], rnd = [], hot = [];
  const cityXZ = CITIES.map(c => mapXZ(c[1], c[2]));
  const dot = (jl, jt) => {
    const [x, z] = mapXZ(jl, jt);
    let h = 0; for (const [cx, cz] of cityXZ) h = Math.max(h, Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) * 2.6));
    pos.push(x, 0, z); rnd.push(Math.random()); hot.push(h);
  };
  for (let lat = 6.4; lat < 37.4; lat += .18) for (let lon = 67.8; lon < 97.7; lon += .18) {
    const jl = lon + (Math.random() - .5) * .07, jt = lat + (Math.random() - .5) * .07;
    if (inPoly(jl, jt, INDIA)) dot(jl, jt);
  }
  // the islands are small, so they get a finer grid, and at least one light each
  ISLES.forEach(P => {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0;
    P.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    for (let lat = y0; lat <= y1; lat += .09) for (let lon = x0; lon <= x1; lon += .09) if (inPoly(lon, lat, P)) { dot(lon, lat); n++; }
    if (!n) dot((x0 + x1) / 2, (y0 + y1) / 2);
  });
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
  edgeB = new T.LineLoop(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ transparent: true, opacity: 0 }));   // kept, never shown: the dots draw the country
  const grid = new T.GridHelper(80, 80, 0x5a1a1c, 0x2a0c0e); grid.position.y = -.05; grid.material.transparent = true; grid.material.opacity = .3; sceneB.add(grid);
  // campus beacons: a glow and a beam of light
  const glowTex = canvasTex(128, 128, (g2, w, h) => { const gr = g2.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(.25, 'rgba(255,178,24,.6)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, w, h); });
  const beamMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: { op: { value: 1 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float op; varying vec2 vU; void main(){ float r = abs(vU.x - .5) * 2.; float a = pow(1. - vU.y, 1.6) * (1. - r * r) * (.35 + .65 * (1. - vU.y)); gl_FragColor = vec4(1., .86, .56, a * .32 * op); }' });
  CITIES.forEach(c => {
    const [x, z] = mapXZ(c[1], c[2]);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    sp.position.set(x, .2, z); sp.scale.setScalar(c[3] ? 2.8 : 1.6); sceneB.add(sp);
    // a cone of light coming down from the sky, wide where it lands
    const bm = new T.Mesh(new T.CylinderGeometry(c[3] ? .03 : .02, c[3] ? .42 : .24, 1, 32, 1, true), beamMat.clone());
    bm.geometry.translate(0, .5, 0); bm.position.set(x, 0, z); sceneB.add(bm);
    const pool = new T.Mesh(new T.CircleGeometry(c[3] ? .9 : .5, 40), new T.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(x, .03, z); sceneB.add(pool); bm.userData.pool = pool;
    beacons.push({ name: c[0], big: !!c[3], sp, bm, x, z, at: (c[2] - 6) / 32 + Math.random() * .04 });
  });
  ringB = new T.Mesh(new T.RingGeometry(.96, 1, 96), new T.MeshBasicMaterial({ color: 0xFFB218, transparent: true, opacity: .4, side: T.DoubleSide, depthWrite: false }));
  ringB.rotation.x = -Math.PI / 2; sceneB.add(ringB);
  droneB = makeDrone(); droneB.scale.setScalar(1.6); sceneB.add(droneB);
  sceneB.add(new T.HemisphereLight(0xffd2a8, 0x200608, 1.3));
  const key = new T.DirectionalLight(0xffb27a, 1.6); key.position.set(-10, 20, 10); sceneB.add(key);
}
const HYD = mapXZ(78.47, 17.38);
// the whole of India (Ladakh to the islands) always fits on screen, at any size: the overview camera is solved
// from the map's real bounds, the field of view and the free part of the screen (right of the headline on
// wide screens; under the header and above the copy on phones)
let BB = null, fitKey = '', fitRes = null;
const fitCam = new T.PerspectiveCamera(42, 1, .03, 900);
const FIT_DIR = V(0, 38, 13).normalize();
function mapBounds() {
  if (BB) return BB;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  const take = ([lon, lat]) => { const [x, z] = mapXZ(lon, lat); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); };
  INDIA.forEach(take); ISLES.forEach(poly => poly.forEach(take));
  return (BB = { x0, x1, z0, z1 });
}
function fitB(aspect, W) {
  const key = aspect.toFixed(3);
  if (key === fitKey) return fitRes;
  const bb = mapBounds();
  let fov = 42; if (aspect < 1) fov = Math.min(80, fov * (1.1 + (1 - aspect) * .9));
  fitCam.fov = fov; fitCam.aspect = aspect; fitCam.updateProjectionMatrix();
  // the free part of the screen, in NDC: [left, right, bottom, top]
  // tablets (portrait, square): the headline sits in the top half, so India fits in the space below it
  const R = W ? [-.02, .94, -.86, .76] : aspect > .7 ? [-.9, .9, -.9, .06] : [-.92, .92, -.42, .66];
  const rw = R[1] - R[0], rh = R[3] - R[2], rcx = (R[0] + R[1]) / 2, rcy = (R[2] + R[3]) / 2;
  const pts = [[bb.x0, bb.z0], [bb.x1, bb.z0], [bb.x0, bb.z1], [bb.x1, bb.z1], [(bb.x0 + bb.x1) / 2, bb.z0], [(bb.x0 + bb.x1) / 2, bb.z1], [bb.x0, (bb.z0 + bb.z1) / 2], [bb.x1, (bb.z0 + bb.z1) / 2]];
  const tgt = V((bb.x0 + bb.x1) / 2, 0, (bb.z0 + bb.z1) / 2);
  let d = 60;
  const v = new T.Vector3();
  for (let it = 0; it < 14; it++) {
    fitCam.position.copy(tgt).addScaledVector(FIT_DIR, d); fitCam.lookAt(tgt); fitCam.updateMatrixWorld();
    let nx0 = 9, nx1 = -9, ny0 = 9, ny1 = -9;
    for (const [x, z] of pts) { v.set(x, 0, z).project(fitCam); nx0 = Math.min(nx0, v.x); nx1 = Math.max(nx1, v.x); ny0 = Math.min(ny0, v.y); ny1 = Math.max(ny1, v.y); }
    const sc = Math.max((nx1 - nx0) / rw, (ny1 - ny0) / rh);
    const vh = 2 * d * Math.tan(fov * Math.PI / 360), vw = vh * aspect;
    tgt.x -= (rcx - (nx0 + nx1) / 2) / 2 * vw;
    tgt.z += (rcy - (ny0 + ny1) / 2) / 2 * vh;
    d *= sc;
  }
  fitKey = key; fitRes = { tgt, d };
  return fitRes;
}
function camB(k) {
  // the whole country first (fitted to the screen), then a slow drift and a drop towards Hyderabad
  const W = cam.aspect > 1.1;
  const a = ease(seg(k, .05, .45)), b = ease(seg(k, W ? .46 : .5, .98));
  const F = fitB(cam.aspect, W);
  // arriving: a little higher and further back, then it settles into the fitted view
  const tgt = F.tgt.clone().add(V(lerp(1, 0, a), 0, lerp(2, 0, a)));
  const pos = tgt.clone().addScaledVector(FIT_DIR, F.d * lerp(1.18, 1, a));
  pos.lerp(V(HYD[0] + 2, 13, HYD[1] + 8), b); tgt.lerp(V(HYD[0], 0, HYD[1]), b);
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
    g.font = '700 54px "Inter", sans-serif';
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
  sceneC.fog = new T.FogExp2(0x070405, .01);
  skyC = new T.Mesh(new T.SphereGeometry(300, 48, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { k: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float k, time; varying vec3 vP; void main(){ vec3 n = normalize(vP);
      vec3 sunDir = normalize(vec3(0., .06, -1.));
      float a = acos(clamp(dot(n, sunDir), -1., 1.));
      // near-black, with one quiet maroon halo behind the crest: the crest's red and white do the talking
      vec3 c = vec3(.028, .016, .02);
      c += vec3(.45, .06, .06) * exp(-a * a * 14.) * .22;
      c += vec3(1., .62, .25) * exp(-a * a * 120.) * .05;
      vec3 q = n - sunDir * dot(n, sunDir); float ang = atan(q.y, q.x);
      c += vec3(.5, .1, .08) * pow(.5 + .5 * sin(ang * 10. + time * .06), 8.) * exp(-a * 3.) * .08;
      c = mix(c * .7, c, k);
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
  spire.position.y = SPIRE_H / 2; spire.visible = false; sceneC.add(spire);   // no pillar: the crest floats on black
  const base = new T.Mesh(new T.CylinderGeometry(9, 11, 1, 64), new T.MeshStandardMaterial({ color: 0x2a1416, roughness: .8 }));
  base.position.y = -.5; base.visible = false; sceneC.add(base);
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
  riseC = new T.Points(g, new T.PointsMaterial({ color: 0xffd6a0, size: .06, transparent: true, opacity: .45, depthWrite: false, blending: T.AdditiveBlending }));
  sceneC.add(riseC);
  const sunTex = canvasTex(256, 256, (g2, w, h) => { const gr = g2.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, '#fff1c8'); gr.addColorStop(.35, '#ff8a3a'); gr.addColorStop(.6, 'rgba(230,60,40,.5)'); gr.addColorStop(1, 'rgba(200,40,40,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, w, h); });
  sunC = new T.Sprite(new T.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, fog: false }));
  sunC.scale.setScalar(34); sunC.position.set(0, SPIRE_H + 3.5, -120); sunC.visible = false; sceneC.add(sunC);
  crestC = new T.Mesh(new T.PlaneGeometry(3.6, 4.5), new T.MeshBasicMaterial({ map: crestTex(logo), transparent: true, side: T.DoubleSide }));
  crestC.position.set(0, SPIRE_H + 3, 0); sceneC.add(crestC);
  droneC = makeDrone(); droneC.scale.setScalar(2.2); sceneC.add(droneC);
  sceneC.add(new T.HemisphereLight(0xfff0e6, 0x100608, .7));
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
  trailMat.uniforms.vel.value.set(0, 0);   // no cursor smear: the motion blur is off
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
    { const fy = Math.atan2(cam.position.x - CREW_C.x, cam.position.z - CREW_C.z); cutouts.forEach(m => { m.rotation.y = fy; }); }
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
    scene.fog.density = .0055 - seg(p, .3, .6) * .002;
    World.telemetry.alt = Math.max(0, d.pos.y - .26);
    fitFov(); present(scene, t > 2.55 ? lerp(1.6, 0, ease(seg(t, 2.55, 2.98))) : 9);
  } else if (t < 6) {                            // ---------- set B: India, seen through the lens
    World.set = 'B';
    const k = seg(t, 3, 6);
    cam.clearViewOffset();
    mapU.time.value = time; mapU.reveal.value = seg(k, 0, .28);
    const c = camB(k);
    c.pos.x += m.sx * .35 * (1 - k); c.pos.z -= m.sy * .25 * (1 - k);
    cam.position.copy(c.pos); cam.lookAt(c.tgt); cam.fov = 42; fitFov();
    ndc.set(m.x, m.y); ray.setFromCamera(ndc, cam);
    if (ray.ray.intersectPlane(plane, v3a)) mapU.mouse.value.lerp(v3a, .25);
    const dp = c.tgt.clone().add(V(Math.sin(time * .6) * .8, 4.2 - seg(k, .55, 1) * 1.6, 2.2));
    droneB.position.lerp(dp, .06); droneB.rotation.set(.12, Math.PI + Math.sin(time * .5) * .2, Math.sin(time) * .04);
    spinProps(droneB, 1, dt);
    const rv = mapU.reveal.value;
        mapU.pulse.value = World.mapPulse || 0;
    beacons.forEach(b => {
      const on = clamp((rv - b.at * .9) * 6);
      b.sp.material.opacity = on * (.8 + .2 * Math.sin(time * 3 + b.x)) * (1 + (World.mapPulse || 0) * .5);
      b.bm.scale.y = Math.max(.001, on) * (b.big ? 14 : 9);
      const lightsOut = 1 - seg(k, .42, .6);   // the shafts of light belong to the overview: gone once you scroll in
      b.bm.material.uniforms.op.value = on * lightsOut * (1 + (World.mapPulse || 0) * .5);
      b.bm.visible = lightsOut > .001;
      b.bm.userData.pool.material.opacity = on * (.4 + .2 * Math.sin(time * 2 + b.x)) * (1 + (World.mapPulse || 0) * .6) * lightsOut;
      b.sp.material.opacity *= .35 + .65 * lightsOut;
      if (b.big && on > .5) {
        v3a.set(b.x, .4, b.z).project(cam);
        if (v3a.z < 1) World.labels.push({ name: b.name, x: (v3a.x * .5 + .5) * innerWidth, y: (-v3a.y * .5 + .5) * innerHeight, o: on });
      }
    });
    const rr = (time * 4) % 12; ringB.scale.setScalar(rr); ringB.material.opacity = 0;
    ringB.position.set(HYD[0], .02, HYD[1]);
    present(sceneB, k < .2 ? ease(seg(k, 0, .16)) * 1.6 : 9);
  } else {                                       // ---------- set C: the summit (the curriculum sheet covers 6.1 to 9.1)
    World.set = 'C';
    if (t < 9) return;
    cam.clearViewOffset();
    const s = ease(seg(t, 9, 10));
    // as the next section slides up, the drone dives down towards it and slips behind it
    const ex = World.exit || 0, ex2 = ex;
    droneC.position.set(2.6 - s * .4 - ex * 1.6, SPIRE_H + 3.6 + Math.sin(time * 2) * .08 * (1 - ex) - ex2 * 7.5, 1.2 + ex * 5.5);
    droneC.rotation.set(.08 + ex * .55, -.6 + Math.sin(time * .5) * .1 * (1 - ex) + ex * .5, -ex * .25);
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
  addPeople();
  addEventListener('resize', resize); resize();
  addEventListener('pointermove', e => { World.mouse.x = e.clientX / innerWidth * 2 - 1; World.mouse.y = -(e.clientY / innerHeight * 2 - 1); }, { passive: true });
  for (const s of [scene, sceneB, sceneC]) renderer.compile(s, cam);
  World.ready = true;
  frame();
  return true;
};
})();
