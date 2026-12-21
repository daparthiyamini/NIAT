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
const NOLOCK = location.search.includes('nolock');
const angLerp = (a, b, t) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };

/* ------------------------------------------------------------ renderer */
const canvas = $('#gl');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const COARSE = matchMedia('(pointer: coarse)').matches;           // phones and tablets
renderer.setPixelRatio(Math.min(devicePixelRatio, COARSE ? 1.25 : 1.5));
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = COARSE ? T.PCFShadowMap : T.PCFSoftShadowMap;

const scene = new T.Scene();
const pmrem = new T.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new T.RoomEnvironment(), .04).texture;
const camera = new T.PerspectiveCamera(42, 1, .05, 200);
const hemi = new T.HemisphereLight(0xffffff, 0xcbb9a6, 1);
const sun = new T.DirectionalLight(0xffffff, 2);
sun.castShadow = true;
sun.shadow.mapSize.set(COARSE ? 1024 : 2048, COARSE ? 1024 : 2048);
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
  // a jump (teleport) splits the path into pieces; each piece is one smooth spline
  const pieces = []; let cur = [keys[0]];
  for (let i = 1; i < keys.length; i++) { if (keys[i].p - keys[i - 1].p < .002) { pieces.push(cur); cur = []; } cur.push(keys[i]); }
  pieces.push(cur);
  pieces.forEach(pc => {
    if (pc.length < 2) pc.push({ p: pc[0].p + 1e-6, pos: pc[0].pos.clone(), tgt: pc[0].tgt.clone() });
    pc.cp = new T.CatmullRomCurve3(pc.map(k => k.pos), false, 'centripetal', .5);
    pc.ct = new T.CatmullRomCurve3(pc.map(k => k.tgt), false, 'centripetal', .5);
  });
  const P = V(), L = V();
  return p => {
    let pc = pieces[0];
    for (const q of pieces) if (p >= q[0].p) pc = q;
    let i = pc.findIndex(k => k.p > p);
    if (i === -1) i = pc.length - 1;
    if (i === 0) i = 1;
    const a = pc[i - 1], b = pc[i], s = lin(p, a.p, b.p);
    // mostly constant speed, eased only at the very start and end of a piece
    let u = s;
    if (i === 1) u = mix(s, easeIO(s * .5) * 2, .6 * (1 - s));
    if (i === pc.length - 1) u = mix(s, 1 - easeIO((1 - s) * .5) * 2, .6 * s);
    const k = (i - 1 + clamp(u)) / (pc.length - 1);
    // a hold (two equal keys) must stay put: the spline can bulge there, so lerp instead
    if (a.pos.distanceToSquared(b.pos) < 1e-6) P.copy(a.pos); else pc.cp.getPoint(k, P);
    if (a.tgt.distanceToSquared(b.tgt) < 1e-6) L.copy(a.tgt); else pc.ct.getPoint(k, L);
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
const ME = V();                        // where your head is this frame: people look here when they talk to you
const YOU_AVATAR = 'Male_Adult_17';    // you, the visitor: seen from over your shoulder
function chapter(def) {
  def.group = new T.Group(); def.group.visible = false; def.people = []; def.bubbles = []; def.you = []; def.fx = [];
  scene.add(def.group); CH.push(def);
  // you are in every scene. By default you stand where the camera path's "eye" is and the camera sits behind your shoulder.
  def.me = stand(def.group, def.people, YOU_AVATAR, 0, 0, 0, 'idle');
  def.me.isMe = true; def.meWalked = 0; def.mePrev = null;
  return def;
}
function bubble(ch, person, text, a, b, cls = '', dy = .42) { const o = { person, text, a, b, cls, dy }; ch.bubbles.push(o); return o; }
/* something you say: a bubble over your head (or a subtitle when the camera is your eyes). clip: what your body does meanwhile */
/* ---------- sound effects. All made with Web Audio (no files, no voices). Browsers only allow sound
   after a tap or key press, so the first interaction starts it; the button turns it off. */
const SFX = (() => {
  let ctx = null, out = null, noise = null, startedAt = 0; const last = {};
  let want = true; try { want = localStorage.getItem('niat-sound') !== 'off'; } catch (e) {}
  const btn = document.getElementById('snd');
  const running = () => !!(ctx && ctx.state === 'running');
  function label() {
    if (!btn) return; const on = want && running();
    btn.textContent = !want ? '🔇 Sound off' : on ? '🔊 Sound on' : '🔊 Tap for sound';
    btn.setAttribute('aria-pressed', String(on)); btn.classList.toggle('wait', want && !on);
  }
  function start() {
    if (!want) return;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC(); out = ctx.createGain(); out.gain.value = .4; out.connect(ctx.destination);
      const L = Math.floor(ctx.sampleRate * 1.1), ir = ctx.createBuffer(2, L, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2); }
      const verb = ctx.createConvolver(); verb.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .22; out.connect(verb); verb.connect(wet); wet.connect(ctx.destination);
      const n = ctx.sampleRate; noise = ctx.createBuffer(1, n, n); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') { startedAt = performance.now(); ctx.resume().then(label, label); }
    label();
  }
  ['pointerdown', 'keydown', 'touchend'].forEach(e => addEventListener(e, start, { passive: true }));
  if (btn) btn.addEventListener('click', ev => {
    ev.stopPropagation();
    if (want && performance.now() - startedAt < 700) { label(); return; }   // this tap just switched it on
    want = !want; try { localStorage.setItem('niat-sound', want ? 'on' : 'off'); } catch (e) {}
    if (want) start(); else if (ctx) ctx.suspend().then(label, label);
    label();
  });
  function env(g, t, a, peak, dec) {
    a = Math.max(a, .0008); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dec); }
  function tone(f, t, dur, type, vol, f2) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    env(g, t, .008, vol, dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .05);
  }
  function burst(t, dur, vol, type, freq, q, f2, att) {
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur); f.Q.value = q || 1;
    const g = ctx.createGain(); env(g, t, att || .004, vol, dur); src.connect(f).connect(g).connect(out); src.start(t, Math.random() * .5); src.stop(t + dur + .05);
  }
  function clap(t, vol, fc) {
    fc = (fc || 1200) * (.94 + Math.random() * .12);
    for (let i = 0; i < 3; i++) burst(t + i * .0065 + Math.random() * .002, .006, vol * (.55 + i * .15), 'bandpass', fc * (1 + i * .08), 1.4, 0, .0008);
    burst(t + .019, .05 + Math.random() * .03, vol, 'bandpass', fc * 1.05, .9, fc * .8, .001);
    burst(t, .012, vol * .35, 'highpass', 3500, .7, 0, .0008);
  }
  /* a crowd: each person claps at their own pace and pitch; it swells, then thins out */
  function crowd(t, people, dur, vol) {
    for (let k = 0; k < people; k++) {
      const fc = 900 + Math.random() * 1300, rate = 3.6 + Math.random() * 2, start = t + Math.random() * .35, stop = t + dur * (.7 + Math.random() * .3);
      for (let tt = start; tt < stop; tt += (1 / rate) * (.9 + Math.random() * .2)) {
        const fade = Math.min(1, (tt - t) / .4) * Math.min(1, (stop - tt) / .6);
        clap(tt, vol * fade * (.6 + Math.random() * .4), fc);
      }
    }
  }
  // gentle on purpose: soft sine/triangle tones, low volume, no harsh buzzers
  const fx = {
    chime: t => { tone(784, t, .9, 'sine', .045); tone(1175, t + .09, 1.1, 'sine', .03); },
    door: t => burst(t, 1.2, .05, 'lowpass', 220, .6, 900),
    claps: t => crowd(t, 3, 1.6, .09),
    applause: t => crowd(t, 10, 2.6, .05),
    snap: t => tone(660, t, .12, 'sine', .05, 440),
    buzz: t => tone(247, t, .25, 'sine', .035, 220),
    click: t => tone(1046, t, .08, 'sine', .035),
    beep: t => tone(880, t, .12, 'sine', .03),
    success: t => [523, 659, 784].forEach((f, i) => tone(f, t + i * .12, .6, 'triangle', .045)),
    bell: t => { tone(523, t, 1.4, 'sine', .05); tone(659, t + .02, 1.4, 'sine', .035); },
    zap: t => tone(880, t, .1, 'sine', .02, 440),
    boom: t => burst(t, .3, .06, 'lowpass', 500, .7, 150),
    pin: t => tone(1318, t, .15, 'sine', .03),
    whoosh: t => burst(t, .8, .04, 'bandpass', 500, 1.2, 1600)
  };
  function play(name) {
    if (!want || !running() || !fx[name]) return;
    const now = performance.now(); if (now - (last[name] || 0) < (name === 'chime' ? 600 : 90)) return; last[name] = now;
    try { fx[name](ctx.currentTime + .01); } catch (e) {}
  }
  label();
  return { play };
})();
/* a sound at a point in a scene, played when you scroll forward past it */
function cue(ch, p, name) { (ch.cues || (ch.cues = [])).push({ p, name }); }
let sfxCh = null, sfxP = 0;
function sfxTick(ch, p, show) {
  if (!show || ch !== sfxCh) { sfxCh = show ? ch : null; sfxP = p; return; }
  const a = sfxP, b = p; sfxP = p;
  if (b <= a || b - a > .04) return;                 // only when moving forward, not on jumps
  const hit = x => x > a && x <= b;
  (ch.cues || []).forEach(c => { if (hit(c.p)) SFX.play(c.name); });
  (ch.vis || []).forEach(o => { if (hit(o.a)) SFX.play('chime'); });
}
/* the people who talk TO you: while they speak (and while you answer) they turn to you and you turn to them */
function toMe(ch, ...people) { ch.bubbles.forEach(b => { if (people.includes(b.person)) b.toMe = true; }); }
const _fp = V();
function partner(ch, p) {
  let sp = null;
  for (const b of ch.bubbles) if (b.toMe && p >= b.a - .04 && p < b.b + .04 && (!sp || b.a > sp.a)) sp = b;
  return sp ? sp.person : null;
}
/* the camera turns a little toward whoever is talking to you, so both of you are in the shot */
let camW = 0; const _cf = V();
function camToPartner(ch, p, c, dt) {
  const who = c.portrait || (ch.vrOn && ch.vrOn(p)) ? null : partner(ch, p);
  let front = false;
  if (who) { who.headPos(_cf); front = (_cf.x - _cp.x) * (_ct.x - _cp.x) + (_cf.z - _cp.z) * (_ct.z - _cp.z) > 0; }
  camW += ((who && front ? 1 : 0) - camW) * Math.min(1, dt * 2.5);
  if (camW > .01 && who) { _cf.y = Math.min(_cf.y, _ct.y + .4); _ct.lerp(_cf, .5 * camW); }
}
function faceTalk(ch, p, dt) {
  const who = partner(ch, p), k = Math.min(1, dt * 3);
  for (const per of ch.people) {
    if (per.isMe) continue;
    const pos = per.root.position, moving = per._lp ? Math.hypot(pos.x - per._lp.x, pos.z - per._lp.z) > .002 : false;
    if (!per._lp) per._lp = pos.clone(); else per._lp.copy(pos);
    per.faceW = (per.faceW || 0) + ((per === who && !moving ? 1 : 0) - (per.faceW || 0)) * k;
    if (per.faceW < .01 || (per.cur && per.cur.key.startsWith('sit'))) continue;
    per.root.rotation.y = angLerp(per.root.rotation.y, Math.atan2(ME.x - pos.x, ME.z - pos.z), per.faceW);
  }
  const me = ch.me, mp = me.root.position;
  const mMoving = me._lp ? Math.hypot(mp.x - me._lp.x, mp.z - me._lp.z) > .002 : false;
  if (!me._lp) me._lp = mp.clone(); else me._lp.copy(mp);
  me.faceW = (me.faceW || 0) + ((who && me.root.visible && !mMoving ? 1 : 0) - (me.faceW || 0)) * k;
  if (who && me.faceW > .01) { who.headPos(_fp); me.root.rotation.y = angLerp(me.root.rotation.y, Math.atan2(_fp.x - mp.x, _fp.z - mp.z), me.faceW); }
}
/* a fact card shown beside the conversation: { big, t, img } */
function vis(ch, a, b, o) { (ch.vis || (ch.vis = [])).push(Object.assign({ a, b }, o)); }
function you(ch, a, b, text, clip) { const o = { a, b, text, clip }; ch.you.push(o); o.bub = bubble(ch, ch.me, text, a, b, 'mine', .46); return o; }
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
  // people: a few students walk in ahead of you; a NIATian meets you inside
  const L = ch.people;
  const in1 = stand(g, L, 'Female_Adult_08', -.9, 12, Math.PI, 'idle');
  const in2 = stand(g, L, 'Female_Adult_12', -.3, 13.2, Math.PI, 'idle');
  const inPaths = [
    makePath([{ p: 0, x: -.9, z: 9 }, { p: .62, x: -.5, z: -7.2 }, { p: .8, x: -2.6, z: -15 }, { p: .92, x: -2.9, z: -19.4, clip: 'talk', ry: 2.4 }]),
    makePath([{ p: 0, x: -.1, z: 10.4 }, { p: .62, x: .4, z: -6.4 }, { p: .8, x: 2.2, z: -14.4 }, { p: .92, x: 2.4, z: -19, clip: 'nod', ry: -2.4 }])
  ];
  const a = stand(g, L, 'Female_Adult_07', -4.4, 4.0, .9, 'talk');
  const b = stand(g, L, 'Male_Adult_09', -3.5, 4.7, -2.3, 'nod');
  const c = stand(g, L, 'Female_Adult_03', 3.6, 1.4, -.9, 'phone');
  const d = stand(g, L, 'Male_Adult_06', 4.4, 3.0, -2.2, 'talk');
  const host = stand(g, L, 'Female_Adult_17', -.6, -12.4, .1, 'idle');       // inside, waiting for you
  stand(g, L, 'Male_Adult_08', 2.6, -13.5, -.4, 'talk');
  stand(g, L, 'Male_Adult_12', 3.3, -12.8, -2.6, 'nod');
  const sign = V(-.4, 7.0, -8);
  ch.cam = walkRig([
    [0, [.9, 17.5], [0, 3.2, -8]],
    [.3, [.5, 6.5], [0, 3.0, -8]],
    [.5, [.3, -2.6], [-.2, 4.6, -8]],
    [.62, [.2, -4.6], [-.1, 2.2, -12]],
    [.8, [.1, -8.6], [-.6, 1.55, -12.4]],
    [1, [.2, -9.7], [-.5, 1.5, -13.4]]
  ]);
  bubble(ch, c, 'Hi! First time here?', .24, .31, 'q');
  you(ch, .31, .37, 'Yes! Just visiting.', 'wave');
  bubble(ch, host, 'Hey! Welcome to NIAT.', .6, .66);
  you(ch, .66, .71, 'Is NIAT my university?', 'talk');
  bubble(ch, host, 'No. Your B.Tech is from a partner university.', .71, .79);
  vis(ch, .71, .87, { big: '35+', t: 'UGC-approved partner universities' });
  bubble(ch, host, 'NIAT is the upskilling alongside it.', .79, .87);
  you(ch, .87, .91, 'What will I learn?', 'talk');
  bubble(ch, host, 'AI/ML, Robotics and Data Science.', .91, 1.01);
  vis(ch, .91, 1.01, { big: 'AI/ML · Robotics · Data Science', t: 'built hands-on, from day one' });
  cue(ch, .55, 'door');
  toMe(ch, c, host);
  ch.bounds = [-30, 30, -21, 40];
  ch.dist = p => mix(5.2, 2.3, easeIO(lin(p, .06, .3)));
  ch.shoulder = p => lin(p, .06, .3);
  ch.meLook = p => inR(p, .22, .33) ? c.headPos(V()) : inR(p, .33, .4) ? d.headPos(V()) : inR(p, .44, .53) ? sign : p > .6 ? host.headPos(V()) : null;
  ch.update = (p, dt) => {
    drive(in1, inPaths[0], p, dt); drive(in2, inPaths[1], p, dt);
    in1.lookAt(p > .9 ? in2.headPos(V()) : null); in2.lookAt(p > .9 ? in1.headPos(V()) : null);
    a.lookAt(b.headPos(V())); b.lookAt(a.headPos(V()));
    c.lookAt(inR(p, .2, .4) ? ME : null); c.play(inR(p, .22, .3) ? 'wave' : 'phone');
    d.lookAt(inR(p, .3, .42) ? ME : null); d.play(inR(p, .33, .39) ? 'talk' : 'nod');
    host.lookAt(p > .6 ? ME : null); host.play(inR(p, .62, .67) ? 'wave' : p > .7 ? 'talk' : 'idle');
    const open = easeIO(lin(p, .55, .68));
    doors.forEach(dd => dd.position.x = dd.userData.x0 + dd.userData.s * open * 1.15);
  };
  return ch;
}

/* ===== 1b · HALL OF ACHIEVERS: an exhibition you walk through, one poster at a time ===== */
const POSTERS = [
  { photo: 'aastha', tag: '2ND YEAR → ISRO', big: 'BAH 2026', sub: 'Finalist', name: 'Aastha Gawas', cap: 'Selected by ISRO for the Bharatiya Antariksh Hackathon.' },
  { photo: 'vedant', tag: '2ND YEAR → OPENTELEMETRY', big: '₹1.2L', sub: 'US stipend', name: 'Vedant Malode', cap: 'SDE intern at OpenTelemetry.' },
  { glyph: 'ICPC', tint: '#1D4ED8', tag: 'COMPETITIVE PROGRAMMING', big: '12 · 4', sub: 'NIATians · teams', name: 'ICPC Regionals', cap: '12 NIATians in 4 teams qualified.' },
  { photo: 'vaibhavi', tag: '2ND YEAR → DECCAN AI', big: '₹50,000', sub: 'stipend', name: 'Vaibhavi', cap: 'SDE intern at Deccan AI.' },
  { glyph: 'GSoC', tint: '#0F766E', tag: 'OPEN SOURCE', big: 'Selected', sub: 'Google Summer of Code', name: 'Sonika Chowdary Gutha', cap: 'Selected for Google Summer of Code.' },
  { glyph: 'EditCo', tint: '#7F1D1D', tag: '2ND YEAR → FOUNDERS', big: '₹30L+', sub: 'revenue', name: 'EditCo', cap: 'A startup built by 2nd-year NIATians.' },
  { glyph: 'OpenAI', tint: '#111827', tag: 'BUILDATHON', big: '₹3.5L', sub: 'won by NIATians', name: 'OpenAI Academy × NxtWave', cap: 'Buildathon winners.' },
  { photo: 'ieeeWin', tag: 'HACKATHON', big: '₹45,000', sub: 'Winner + Runner-up', name: 'IEEE Ignite Hackathon', cap: 'Jaipur.' },
  { photo: 'itechno', tag: 'INNOVATION', big: '1st Prize', sub: 'ITECHNO ’26', name: 'ITECHNO ’26', cap: 'At Takshashila University.' },
  { photo: 'hacktober', tag: 'OPEN SOURCE', big: '2nd Prize', sub: 'Hacktoberfest', name: 'Varshini Pandi', cap: 'Hacktoberfest.' }
];
function drawPoster(o) {
  return (c, w, h) => {
    c.fillStyle = '#0F172A'; c.fillRect(0, 0, w, h);
    const ph = h * .62, img = o.photo && PHOTO[o.photo];
    if (img) drawCover(c, img, 0, 0, w, ph, .2);
    else {
      const gr = c.createLinearGradient(0, 0, w, ph); gr.addColorStop(0, o.tint); gr.addColorStop(1, '#0F172A'); c.fillStyle = gr; c.fillRect(0, 0, w, ph);
      c.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(w * (.1 + i * .22), ph * (.3 + (i % 2) * .35), 150, 0, 7); c.fill(); }
      txt(c, o.glyph, w / 2, ph * .55, F(900, o.glyph.length > 5 ? 150 : 200), '#FFFFFF', 'center', -2);
    }
    c.fillStyle = '#FFB218'; c.fillRect(0, ph, w, 10);
    txt(c, o.tag, 56, ph + 82, F(800, 34), '#FFB218', 'left', 3);
    txt(c, o.big, 52, ph + 230, F(900, o.big.length > 8 ? 120 : 150), '#FFFFFF', 'left', -3);
    txt(c, o.sub, 56, ph + 330, F(600, 44), '#CBD5E1', 'left');
  };
}
function buildHall() {
  const ch = chapter({ id: 'ch-hall', light: { bg: 0x1C1714, fog: [22, 60], fogC: 0x1C1714, sun: [3, 12, 8], sunI: .7, sunC: 0xFFE7C2, hemiI: .55, hemiC: [0xFFF1DE, 0x2A211C], env: .45, exp: 1.08 } });
  const g = ch.group;
  room(g, { x0: -4, x1: 4, z0: -44, z1: 7, h: 4.2, floor: 0x5B4636, wall: 0x3A2F2F, ceiling: true, lightsCol: 0xFFE9C7 });
  box(g, 2.2, .02, 50, 0x7F1D1D, 0, .005, -18.5, { r: .9 }).castShadow = false;            // a red runner down the middle
  label(g, ['HALL OF ACHIEVERS'], 6.4, .62, -.4, 3.1, -43.88, 0, '#FFB218', 900);
  label(g, ['NIATIANS · AND COUNTING'], 6.4, .26, -.4, 2.55, -43.88, 0, '#FFFFFF', 700);
  const poolTex = canvasTex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,214,150,.55)'); gr.addColorStop(1, 'rgba(255,214,150,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const poolM = new T.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, toneMapped: false });
  const posters = POSTERS.map((o, i) => {
    const side = i % 2 ? 1 : -1, z = -2 - i * 4, x = side * 3.93;
    const scr = screen(g, canvasTex(900, 1260, drawPoster(o)), 1.5, 2.1, x, 1.75, z, -side * Math.PI / 2, 0x0B0B0B, .5);
    const lamp = box(g, .5, .06, .16, glow(0xFFE2B0, 2.2), side * 3.4, 4.05, z); lamp.castShadow = false;
    const pool = new T.Mesh(new T.PlaneGeometry(2.4, 2.4), poolM); pool.rotation.x = -Math.PI / 2; pool.position.set(side * 3.1, .02, z); g.add(pool);
    return { o, side, z, at: V(x - side * .02, .55, z), look: V(x, 1.75, z), mat: scr.children[1].material };
  });
  // a NIATian meets you at the door; a few others are looking around
  const L = ch.people;
  const guide = stand(g, L, 'Female_Adult_07', -1.3, .6, .8, 'talk');
  stand(g, L, 'Male_Adult_04', 2.9, -8.3, Math.PI * .6, 'look');
  stand(g, L, 'Female_Adult_08', -2.9, -16.2, -Math.PI * .6, 'photo');
  stand(g, L, 'Male_Adult_10', 2.8, -24.4, Math.PI * .55, 'nod');
  stand(g, L, 'Female_Adult_03', -2.8, -32.3, -Math.PI * .55, 'look');
  const S0 = .14, STEP = .082, HOLD = .056;
  const keys = [[0, [0, 6.0], [0, 1.8, -10]], [.06, [.2, 3.0], [-1.3, 1.6, .6]], [.12, [.2, 2.8], [-1.3, 1.6, .6]]];
  posters.forEach((q, i) => {
    const s0 = S0 + i * STEP, eye = [q.side * 1.45, q.z], tgt = [q.look.x, 1.75, q.z];
    keys.push([s0, eye, tgt], [s0 + HOLD, eye, tgt]);
    q.a = s0 - .006; q.b = s0 + HOLD + .004;
  });
  keys.push([.975, [0, -39.5], [0, 2.4, -44]], [1, [0, -39.8], [0, 2.4, -44]]);
  ch.cam = walkRig(keys);
  const viewing = p => p > .13 && p < .97;
  ch.dist = p => viewing(p) ? 1.8 : 2.3;
  ch.shoulder = p => viewing(p) ? 1.45 : 1;
  bubble(ch, guide, 'Welcome to the Hall of Achievers!', .02, .065);
  you(ch, .065, .095, 'Are these all NIATians?', 'talk');
  bubble(ch, guide, 'Yes. Take a walk, one by one.', .095, .135);
  toMe(ch, guide);
  posters.forEach(q => vis(ch, q.a, q.b, { at: q.at, big: q.o.name, t: q.o.cap }));
  you(ch, .972, 1.01, 'One day, my poster goes here.', 'nod');
  ch.bounds = [-3.8, 3.8, -43.6, 8];
  ch.meLook = p => { if (p < .135) return guide.headPos(V()); const q = posters.find(q => p >= q.a - .012 && p < q.b + .012); return q ? q.look : V(0, 2.6, -44); };
  ch.update = (p, dt, t) => {
    posters.forEach(q => { const on = inR(p, q.a, q.b) ? 1 : 0; q.k = (q.k || 0) + (on - (q.k || 0)) * Math.min(1, dt * 5); q.mat.emissiveIntensity = .45 + .5 * q.k; });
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
  const t1 = stand(g, L, 'Male_Adult_04', 5.9, -7.4, -2.2, 'talk');
  const t2 = stand(g, L, 'Female_Adult_03', 5.0, -8.1, .4, 'nod');
  const intro = stand(g, L, 'Female_Adult_17', 4.4, -.9, 1.1, 'talk');            // meets you at the door
  const t3 = stand(g, L, 'Male_Adult_12', 6.4, -8.5, -.7, 'think');
  // the build bench by the windows, with the rover you will finish
  const BX = -6.6, BZ = .8, BY = .92;
  box(g, .9, .06, 2.4, 0xE5E7EB, BX, BY - .06, BZ, { r: .45, m: .1 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, .06, BY - .06, .06, 0x334155, BX + sx * .38, 0, BZ + sz * 1.12, { m: .5 });
  box(g, .8, .05, 2.2, 0x475569, BX, .28, BZ, { m: .3 });
  const crew = stand(g, L, 'Female_Adult_03', BX - .95, BZ + .55, Math.PI / 2, 'bench');
  const benchLap = canvasTex(800, 500, drawRoverScreen(null));
  const lapG = new T.Group(); lapG.position.set(BX - .1, BY, BZ + .68); lapG.rotation.y = Math.PI / 2; g.add(lapG);
  box(lapG, .34, .018, .24, 0xCBD5E1, 0, 0, 0, { m: .6, r: .3 });
  const lid = new T.Group(); lid.position.set(0, .018, -.12); lid.rotation.x = -.3; lapG.add(lid);
  box(lid, .34, .23, .012, 0x94A3B8, 0, 0, 0, { m: .6, r: .3 });
  const lapS = new T.Mesh(new T.PlaneGeometry(.31, .2), new T.MeshBasicMaterial({ map: benchLap, toneMapped: false })); lapS.position.set(0, .13, .008); lid.add(lapS);
  const lapHit = new T.Mesh(new T.BoxGeometry(.42, .34, .36), new T.MeshBasicMaterial({ visible: false })); lapHit.position.set(0, .12, -.04); lapG.add(lapHit);
  const lapRingM = new T.MeshBasicMaterial({ color: 0xFFB218, transparent: true, opacity: 0, toneMapped: false });
  [[.42, .012, 0, -.2], [.42, .012, 0, .14], [.012, .34, -.21, -.03], [.012, .34, .21, -.03]].forEach(([w, d, x, z]) => { const e = new T.Mesh(new T.BoxGeometry(w, .006, d), lapRingM); e.position.set(x, .004, z); lapG.add(e); });
  const lapObj = { hits: [lapHit], glow: 0 };
  const bench = buildRover(g, BX, BY, BZ - .05, lapObj);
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
    [.7, [-5.45, 2.12, .58], [-6.62, .82, .58]],
    [.93, [-5.45, 2.12, .58], [-6.62, .82, .58]],
    [1, [-4.3, 1.1], [-6.6, 1.0, .7]]
  ]);
  // on a tall phone screen, look along the bench instead of across it so the rover and the tray both fit
  const deskCam = ch.cam, PP = V(-6.0, 2.55, -1.0), PT = V(-6.75, .84, .62);
  ch.cam = p => {
    const c = deskCam(p);
    if (camera.aspect < .8) { const k = easeIO(Math.min(lin(p, .64, .7), 1 - lin(p, .94, 1))); if (k > 0) { c.pos.lerp(PP, k); c.tgt.lerp(PT, k); c.portrait = true; } }
    return c;
  };
  bubble(ch, intro, 'Welcome to Studio 3!', .02, .08);
  you(ch, .08, .13, 'What happens here?', 'talk');
  bubble(ch, intro, 'We build. Mentors walk the floor.', .13, .2);
  bubble(ch, intro, 'Year 1 is Decode. Year 2 is Develop.', .2, .27);
  vis(ch, .2, .33, { big: 'Decode → Develop → Architect → Launch', t: 'the 4-year path, alongside your B.Tech' });
  you(ch, .27, .33, 'And when do I earn?', 'talk');
  bubble(ch, intro, 'Your first stipend comes in Develop.', .33, .39);
  bubble(ch, s1, 'Why is my model overfitting?', .39, .45, 'q', .55);
  bubble(ch, solver, 'I think I’ve got it. Can I show?', .45, .51, 'q', .55);
  bubble(ch, mentor, 'Go for it. Then show it on Demo Day.', .51, .58);
  bubble(ch, crew, 'Hey! Help us finish the rover?', .6, .655, 'q');
  you(ch, .65, .69, 'Sure! Show me.', 'nod');
  toMe(ch, intro, crew);
  const crewB = bubble(ch, crew, 'Drag each part onto its glowing spot.', .7, .965);
  you(ch, .945, .985, 'I built that!', 'cheer2');
  bubble(ch, crew, 'Next: a paid industry project.', .965, 1.01);
  vis(ch, .955, 1.01, { big: 'Min. ₹30,000', t: 'paid real-world industry project' });
  cue(ch, .946, 'claps');
  ch.bounds = [-7.7, 8.2, -9.6, 4.2];
  ch.pull = p => 1 - lin(p, .62, .69) + lin(p, .94, .985);
  ch.meLook = p => p < .25 ? intro.headPos(V()) : p < .33 ? mentor.headPos(V()) : p < .38 ? s3.headPos(V()) : p < .6 ? solver.headPos(V()) : p < .7 ? crew.headPos(V()) : null;
  ch.meClip = p => p > .94 ? (bench.done ? 'cheer2' : 'idle') : inR(p, .555, .6) ? 'clap' : null;
  let stage = -1, lapKey = '';
  ch.update = (p, dt, t) => {
    // left: the mentor checks work, then turns to the solver
    mentor.play(p < .38 ? 'bench' : inR(p, .555, .62) ? 'clap' : 'nod');
    mentor.lookAt(p < .33 ? checked.headPos(V()).add(V(0, -.25, 0)) : p < .48 ? solver.headPos(V()) : V(1.9, 1.6, -8.7));
    checked.lookAt(inR(p, .25, .31) ? mentor.headPos(V()) : null);
    s1.raiseTarget = inR(p, .3, .37) ? 1 : 0; s1.waving = false;
    s3.raiseTarget = inR(p, .34, .4) ? 1 : 0; s3.waving = true; s3.raiseSide = 'R';
    solver.raiseTarget = inR(p, .38, .45) ? 1 : 0; solver.waving = true;
    if (p < .45) { solver.play('sitIdle'); solver.root.position.copy(solverSeat); solver.root.rotation.y = 0; solver.lastDist = null; }
    else drive(solver, sPath, p, dt);
    // right: the corner chat
    intro.lookAt(p < .26 ? ME : null); intro.play(inR(p, .02, .06) ? 'wave' : 'talk');
    t1.lookAt(t2.headPos(V())); t2.lookAt(p < .1 ? t1.headPos(V()) : t3.headPos(V())); t3.lookAt(t1.headPos(V()));
    s1.lookAt(inR(p, .26, .3) ? ME : null);
    // the bench crew
    crew.lookAt(p > .58 ? (bench.done ? bench.rover.position : ME) : null);
    crew.play(inR(p, .6, .69) ? 'wave' : bench.done ? 'clap' : 'bench');
    bench.update(p, dt, t);
    const lk = bench.stage + ':' + bench.count + ':' + (bench.upload > 0 ? Math.floor(bench.upload * 10) : 0);
    if (lk !== lapKey) { lapKey = lk; benchLap.userData.redraw(drawRoverScreen(bench)); }
    lapRingM.opacity = lapObj.glow;
    crewB.text = bench.done ? 'It’s alive! Nice hands.' : bench.stage === 2 ? 'Last step: send the code from the laptop!' : bench.stage === 1 ? 'All in! Now flip the power switch.' : bench.count >= 3 ? `${bench.count} down, ${6 - bench.count} to go. Wheels on the front!` : 'Drag each part onto its glowing spot.';
    if (crewB.el && crewB.el.textContent !== crewB.text) crewB.el.textContent = crewB.text;
    if (crewB.el) crewB.el.classList.toggle('win', bench.done);
    const st = p < .51 ? 0 : p < .55 ? 1 : p < .58 ? 2 : 3;
    if (st !== stage) { stage = st; scrTex.userData.redraw(drawProblem(st)); }
  };
  const solverSeat = solver.root.position.clone();
  const sPath = makePath([{ p: 0, x: solverSeat.x, z: solverSeat.z - .45, clip: 'idle' }, { p: .45, x: solverSeat.x, z: solverSeat.z - .45, clip: 'idle' }, { p: .52, x: 1.9, z: -8.7, clip: 'present', ry: .15 }]);
  return ch;
}
function drawRoverScreen(S) {
  return (g, w, h) => {
    g.fillStyle = '#0F172A'; g.fillRect(0, 0, w, h);
    txt(g, 'rover.py', 30, 40, F(700, 30), '#94A3B8');
    if (!S || S.stage === 0) { txt(g, `parts ${S ? S.count : 0}/6`, 30, 150, F(800, 80), '#FFB218'); txt(g, 'waiting for hardware…', 30, 260, F(500, 40), '#64748B'); }
    else if (S.stage === 1) { txt(g, 'NO POWER', 30, 150, F(800, 80), '#FCA5A5'); txt(g, 'flip the switch on the rover', 30, 260, F(500, 40), '#94A3B8'); }
    else if (!S.done) {
      txt(g, S.upload > 0 ? 'UPLOADING…' : '▶  UPLOAD', 30, 150, F(800, 80), '#FFB218');
      g.fillStyle = '#334155'; g.fillRect(30, 260, w - 60, 40); g.fillStyle = '#FFB218'; g.fillRect(30, 260, (w - 60) * Math.min(1, S.upload / 1.6), 40);
      txt(g, S.upload > 0 ? 'sending code to the rover' : 'click to upload', 30, 380, F(500, 40), '#94A3B8');
    } else { txt(g, 'ROVER ONLINE ✓', 30, 150, F(800, 80), '#4ADE80'); txt(g, 'all 6 parts · power · code', 30, 260, F(500, 40), '#E2E8F0'); }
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

/* ------------------------------------------------------------ hands-on: build the rover
   Three steps. 1) Drag six parts from the tray into their glowing spots (click-click works too).
   2) Flip the power switch. 3) Upload the code from the laptop.
   The page waits for you: you can't scroll past the bench until the rover runs.
   To add a part, add a line to PARTS (where it sits on the rover, and how it looks). */
function buildRover(g, BX, BY, BZ, laptop) {
  const T0 = BY;
  const rover = new T.Group(); rover.position.set(BX - .02, T0, BZ + .1); g.add(rover);
  box(rover, .36, .05, .62, 0x991B1B, 0, .04, 0, { r: .45 });
  box(rover, .33, .012, .58, 0x7F1D1D, 0, .09, 0, { r: .6 });
  const spin = [];
  const wheelMesh = p => { const w = cyl(p, .06, .06, .045, 0x111827, 0, 0, 0, 18, { r: .8 }); w.rotation.z = Math.PI / 2; w.position.y = 0; cyl(p, .025, .025, .05, 0x9CA3AF, 0, 0, 0, 12, { m: .8 }).rotation.z = Math.PI / 2; return w; };
  for (const sx of [-1, 1]) { const w = new T.Group(); w.position.set(sx * .205, .06, .2); rover.add(w); wheelMesh(w); spin.push(w); }     // rear wheels are on already
  const led = box(rover, .06, .02, .02, glow(0x334155, 1), 0, .08, -.32); led.castShadow = false;
  // the power switch at the back
  const sw = new T.Group(); sw.position.set(.1, .1, .27); rover.add(sw);
  box(sw, .06, .02, .04, 0x111827, 0, 0, 0, { r: .5 });
  const lever = box(sw, .02, .035, .02, 0xD4D4D8, 0, .01, 0, { m: .6 }); lever.rotation.x = -.5;
  const swHit = new T.Mesh(new T.BoxGeometry(.14, .1, .12), new T.MeshBasicMaterial({ visible: false })); sw.add(swHit);
  const swRing = new T.Mesh(new T.TorusGeometry(.055, .006, 8, 32), new T.MeshBasicMaterial({ color: 0xFFB218, toneMapped: false, transparent: true }));
  swRing.rotation.x = -Math.PI / 2; swRing.position.y = .02; sw.add(swRing);
  const PARTS = [
    { key: 'power', name: 'Battery', at: [0, .104, .16], w: .18, d: .1, look: p => { box(p, .17, .05, .09, 0x111827, 0, 0, 0, { r: .5 }); box(p, .17, .012, .09, 0xFFB218, 0, .05, 0, { r: .5 }); box(p, .02, .02, .03, 0x991B1B, .09, .015, 0); } },
    { key: 'brain', name: 'Brain (MCU)', at: [-.075, .104, -.05], w: .15, d: .12, look: p => { box(p, .14, .012, .11, 0x15803D, 0, 0, 0, { r: .5 }); box(p, .05, .012, .05, 0x111827, 0, .012, 0, { r: .4 }); for (let i = 0; i < 5; i++) box(p, .008, .01, .02, 0xD4D4D8, -.05 + i * .025, .012, .045, { m: .9 }); } },
    { key: 'motor', name: 'Motor driver', at: [.1, .104, -.05], w: .11, d: .12, look: p => { box(p, .1, .012, .11, 0x7C2D12, 0, 0, 0, { r: .5 }); box(p, .04, .03, .04, 0x111827, 0, .012, -.02, { r: .4 }); box(p, .03, .02, .02, 0x22C55E, 0, .012, .035); } },
    { key: 'sensor', name: 'Distance sensor', at: [0, .104, -.25], w: .15, d: .07, look: p => { box(p, .14, .012, .05, 0x1D4ED8, 0, 0, 0, { r: .5 }); for (const s of [-1, 1]) { const c = cyl(p, .02, .02, .03, 0xCBD5E1, s * .035, .0, -.02, 16, { m: .8, r: .25 }); c.rotation.x = Math.PI / 2; c.position.y = .025; } } },
    { key: 'wheelL', name: 'Left front wheel', at: [-.205, .06, -.2], wheel: true, look: p => wheelMesh(p) },
    { key: 'wheelR', name: 'Right front wheel', at: [.205, .06, -.2], wheel: true, look: p => wheelMesh(p) }
  ];
  // glowing spots on the rover where each part goes
  const bays = PARTS.map(pd => {
    const bg = new T.Group(); bg.position.set(...pd.at); rover.add(bg);
    const m = new T.MeshBasicMaterial({ color: 0xFFB218, transparent: true, opacity: .9, toneMapped: false });
    if (pd.wheel) { const r = new T.Mesh(new T.TorusGeometry(.065, .008, 8, 32), m); r.rotation.y = Math.PI / 2; bg.add(r); }
    else { const t = .014; [[pd.w, t, 0, -pd.d / 2], [pd.w, t, 0, pd.d / 2], [t, pd.d, -pd.w / 2, 0], [t, pd.d, pd.w / 2, 0]].forEach(([w, d, x, z]) => { const e = new T.Mesh(new T.BoxGeometry(w, .006, d), m); e.position.set(x, 0, z); bg.add(e); }); }
    return Object.assign(pd, { g: bg, m });
  });
  // parts tray: two columns of three
  box(g, .6, .02, .76, 0x1E293B, BX + .02, T0, BZ - .9, { r: .5 });
  const lt = canvasTex(512, 64, (c, w, h) => txt(c, 'PARTS TRAY', w / 2, h / 2, F(800, 34), '#FFB218', 'center', 6));
  const tl = new T.Mesh(new T.PlaneGeometry(.36, .045), new T.MeshBasicMaterial({ map: lt, transparent: true, toneMapped: false }));
  tl.rotation.x = -Math.PI / 2; tl.rotation.z = Math.PI / 2; tl.position.set(BX + .36, T0 + .012, BZ - .9); g.add(tl);
  const homeAt = i => V(BX + (i % 2 ? .14 : -.1), T0 + .02 + (PARTS[i].wheel ? .045 : 0), BZ - 1.15 + Math.floor(i / 2) * .25);
  const parts = PARTS.map((pd, i) => {
    const p = new T.Group(); const inner = new T.Group(); p.add(inner); pd.look(inner);
    if (!pd.wheel) p.rotation.y = Math.PI / 2; g.add(p);
    const hit = new T.Mesh(new T.BoxGeometry(.24, .14, .22), new T.MeshBasicMaterial({ visible: false })); hit.userData.part = pd.key; p.add(hit);
    p.traverse(o => { if (o.isMesh) o.userData.part = pd.key; });
    const home = homeAt(i);
    p.position.copy(home);
    return { key: pd.key, name: pd.name, g: p, home, at: home.clone(), placed: false, bay: pd };
  });
  const byKey = Object.fromEntries(parts.map(x => [x.key, x]));
  const bayW = (bd, out = V()) => bd.g.getWorldPosition(out);
  const S = {
    rover, parts, bays, swHit, laptop, count: 0, total: parts.length, stage: 0, done: false, doneAt: 2, held: null, hint: '', snap: false, upload: 0,
    reset() { parts.forEach(x => { x.placed = false; x.at.copy(x.home); }); Object.assign(S, { done: false, count: 0, held: null, hint: '', stage: 0, upload: 0 }); },
    status() {
      const n = S.count;
      if (S.done) return { h: 'Rover online. You built that.', s: 'Six parts, power, code. That’s a real build, start to finish.', step: 3 };
      if (S.stage === 2) return { h: 'Step 3 · Upload the code', s: S.upload > 0 ? 'Uploading rover.py…' : (COARSE ? 'Tap' : 'Click') + ' the laptop to send the code to the rover.', step: 2 };
      if (S.stage === 1) return { h: 'Step 2 · Power it on', s: (COARSE ? 'Tap' : 'Click') + ' the glowing switch at the back of the rover.', step: 1 };
      if (S.held) return { h: `Holding: ${S.held.name}`, s: S.hint || (S.snap ? 'That’s the spot. Let go!' : `Drag it to its glowing spot on the rover.`), step: 0 };
      return { h: `Step 1 · Fit the parts (${n}/6)`, s: S.hint || 'Drag a part from the tray onto its glowing spot. Or tap a part, then tap the spot.', step: 0 };
    },
    tryDrop(x) {
      const pos = x.g.position;
      let best = null, bd = Infinity;
      for (const b of bays) { if (byKey[b.key].placed) continue; const w = bayW(b); const d = Math.hypot(w.x - pos.x, w.z - pos.z); if (d < bd) { bd = d; best = b; } }
      if (best && best.key === x.key && bd < (COARSE ? .22 : .17)) { x.placed = true; S.hint = ''; SFX.play('snap'); }
      else if (best && bd < .09) { S.hint = `That spot is for the ${best.name.toLowerCase()}. Try the other glowing spot.`; x.at.copy(x.home); SFX.play('buzz'); }
      else x.at.set(clamp(pos.x, BX - .4, BX + .4), x.home.y, clamp(pos.z, BZ - 1.15, BZ + 1.15));
      S.count = parts.filter(q => q.placed).length;
      if (S.count === parts.length && S.stage === 0) { S.stage = 1; S.hint = ''; }
    },
    update(p, dt, t) {
      if (p < .64 && (S.count || S.stage)) S.reset();
      parts.forEach(x => {
        if (S.held === x) return;
        const target = x.placed ? bayW(x.bay, V()) : x.at;
        x.g.position.lerp(target, Math.min(1, dt * 14));
        if (!x.bay.wheel) x.g.rotation.y = angLerp(x.g.rotation.y, x.placed ? 0 : Math.PI / 2, Math.min(1, dt * 10));
      });
      const pulse = .5 + .5 * Math.sin(t * 5);
      bays.forEach(b => { b.g.visible = !byKey[b.key].placed && S.stage === 0; b.m.opacity = S.held ? (S.held.key === b.key ? .6 + .4 * pulse : .15) : .35 + .5 * pulse; b.g.scale.setScalar(S.held && S.held.key === b.key ? 1.15 + .1 * pulse : 1); });
      swRing.visible = S.stage === 1; swRing.material.opacity = .4 + .6 * pulse;
      lever.rotation.x = S.stage >= 2 ? .5 : -.5;
      laptop.glow = S.stage === 2 && !S.upload ? pulse : 0;
      if (S.upload > 0 && !S.done) { S.upload += dt; if (S.upload > 1.6) { S.done = true; S.stage = 3; S.doneAt = p; SFX.play('success'); } }
      led.material = S.done ? glow(0x4ADE80, 3) : S.stage >= 2 ? glow(0xFFB218, 2) : glow(0x334155, 1);
      const on = S.done ? 1 : 0;
      spin.forEach(w => w.rotation.x += dt * 8 * on);
      parts.forEach(x => { if (x.bay.wheel && x.placed && on) x.g.rotation.x += dt * 8; });
      rover.position.z = BZ + .1 + (on ? Math.sin(t * 1.4) * .08 : 0);
    }
  };
  // pointer: drag (mouse, pen, touch) or tap-tap. A finger only has to land near a part, the switch or the laptop.
  const _sp = V();
  const scr = o => { o.getWorldPosition(_sp); _sp.project(camera); return [(_sp.x * .5 + .5) * innerWidth, (-_sp.y * .5 + .5) * innerHeight]; };
  const tolOf = e => e.pointerType === 'mouse' ? 18 : 46;
  const nearPart = e => { let best = null, bd = tolOf(e); parts.forEach(x => { if (x.placed) return; const q = scr(x.g), d = Math.hypot(q[0] - e.clientX, q[1] - e.clientY); if (d < bd) { bd = d; best = x; } }); return best; };
  const nearObj = (o, e) => { const q = scr(o); return Math.hypot(q[0] - e.clientX, q[1] - e.clientY) < tolOf(e) + 10; };
  const plane = new T.Plane(V(0, 1, 0), -(T0 + .14)), hitP = V();
  const pickables = []; parts.forEach(x => x.g.traverse(o => { if (o.isMesh) pickables.push(o); }));
  let downAt = null, dragMoved = false, clickHold = false;
  const place = (x, ray) => {
    if (!ray.ray.intersectPlane(plane, hitP)) return;
    const w = bayW(x.bay), d = Math.hypot(w.x - hitP.x, w.z - hitP.z);
    S.snap = d < .17;                          // magnet: close enough and it jumps into its spot
    if (S.snap) x.g.position.set(w.x, w.y + .03, w.z);
    else x.g.position.set(clamp(hitP.x, BX - .45, BX + .45), T0 + .14, clamp(hitP.z, BZ - 1.2, BZ + 1.2));
  };
  S.interact = {
    active: p => p > .695 && !S.done,
    hover(ray) {
      if (S.stage === 0) return !S.held && ray.intersectObjects(pickables.filter(o => !byKey[o.userData.part].placed), false).length > 0;
      if (S.stage === 1) return ray.intersectObject(swHit, false).length > 0;
      if (S.stage === 2) return ray.intersectObjects(laptop.hits, false).length > 0;
      return false;
    },
    down(ray, e) {
      if (S.stage === 1) { if (ray.intersectObject(swHit, false).length || nearObj(swHit, e)) { S.stage = 2; SFX.play('click'); return true; } return false; }
      if (S.stage === 2) { if (!S.upload && (ray.intersectObjects(laptop.hits, false).length || nearObj(laptop.hits[0], e))) { S.upload = .001; SFX.play('beep'); return true; } return false; }
      if (S.stage !== 0) return false;
      if (S.held) { place(S.held, ray); downAt = [e.clientX, e.clientY]; return true; }     // second tap: put it there
      const hit = ray.intersectObjects(pickables.filter(o => !byKey[o.userData.part].placed), false)[0];
      const x = hit ? byKey[hit.object.userData.part] : nearPart(e);
      if (!x || x.placed) return false;
      S.held = x; downAt = [e.clientX, e.clientY]; dragMoved = false; clickHold = false; S.hint = '';
      place(x, ray);
      return true;
    },
    move(ray, e) {
      if (!S.held) return;
      if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) dragMoved = true;
      place(S.held, ray);
    },
    // would a press here grab something? (lets a finger drag without scrolling the page)
    wants(ray, e) {
      if (S.stage === 0) return !!S.held || ray.intersectObjects(pickables.filter(o => !byKey[o.userData.part].placed), false).length > 0 || !!nearPart(e);
      if (S.stage === 1) return ray.intersectObject(swHit, false).length > 0 || nearObj(swHit, e);
      if (S.stage === 2) return !S.upload && (ray.intersectObjects(laptop.hits, false).length > 0 || nearObj(laptop.hits[0], e));
      return false;
    },
    holding: () => !!S.held,
    cancel() { if (S.held && dragMoved) { const x = S.held; S.held = null; clickHold = false; downAt = null; S.snap = false; S.tryDrop(x); } },
    up() {
      if (!S.held) return;
      if (!dragMoved && !clickHold) { clickHold = true; downAt = null; return; }   // it was a tap: keep holding until the next tap
      const x = S.held; S.held = null; clickHold = false; downAt = null; S.snap = false;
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
    if (o.year) {   // the point of the wall: this happened in 1st / 2nd year
      c.font = F(900, 34); const tw = c.measureText(o.year).width + 40;
      c.fillStyle = '#FFB218'; c.beginPath(); c.roundRect(w - tw - 18, 30, tw, 58, 29); c.fill();
      txt(c, o.year, w - tw / 2 - 18, 60, F(900, 34), '#450A0A', 'center', 1);
    }
    txt(c, o.top || (o.isNew ? 'JUST SIGNED' : 'NIATIAN · PAID INTERN'), 26, 296, F(800, 24), o.isNew ? '#450A0A' : '#991B1B', 'left', 3);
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
  label(g, ['THE OFFER WALL'], 6.4, .62, -5.5, 3.15, -8.9, 0, '#991B1B', 900);
  label(g, ['PAID INTERNSHIPS · STARTUPS · WINS'], 6.4, .3, -5.5, 2.68, -8.9, 0, '#B45309', 900);
  label(g, ['+ GRIT AWARDS 2026 · PINNED BY NIATIANS'], 6.4, .18, -5.5, 2.3, -8.9, 0, '#475569', 700);
  const tints = ['#1E293B', '#7F1D1D', '#0F766E', '#1D4ED8', '#9A3412', '#4C1D95', '#334155', '#B45309'];
  const companies = ['Pavaman Aviation', 'Digantara', 'Decentro', 'Shopflo', 'Blurgs AI', 'Kushi Baby', 'Mage Data', 'Fresh Bus', 'Neurosensum',
    'Platform Commons', 'Wendor', 'Indrones', 'Capserv', '2care.ai', 'Param AI', 'Donatekart', 'Saleassist', 'Zudu.Ai', 'Phosphene AI', 'Vadoo', 'Eventbee', 'Leher', 'TynyBay'];
  const featured = {
    '0,1': { photo: 'vedant', year: '2ND YEAR', top: 'VEDANT MALODE', title: '₹1.2L US stipend', sub: 'SDE intern · OpenTelemetry' },
    '1,2': { photo: 'vaibhavi', year: '2ND YEAR', top: 'VAIBHAVI', title: '₹50,000 stipend', sub: 'SDE intern · Deccan AI' }
  };
  // GRIT Awards 2026: real awardees and campuses from niatindia.com/student-achievers
  const grit = [['0,3', 0, 'Anubhav', 'NIU'], ['0,5', 4, 'G Tejaswi', 'NIAT Annamacharya'], ['1,0', 2, 'Mayank Dwivedi', 'NIAT CDU'],
    ['1,4', 6, 'Harshitha Shreeraj', 'NIAT S-VYASA'], ['2,1', 8, 'Kolla Indhu', 'NIAT Aurora'], ['2,3', 3, 'Dhanush Shenoy', 'NIAT Yenepoya'],
    ['2,5', 9, 'Malyala Mounika', 'NIAT CIET'], ['0,6', 11, 'Lokare Harshawardhan', 'NIAT ADYPU']];
  for (const [at, i, name, campus] of grit) featured[at] = { photo: 'grit' + i, fy: .12, top: 'GRIT AWARDEE · ' + campus.toUpperCase(), title: name, sub: 'GRIT Awards 2026', medal: true };
  const cols = 7, cw = .92, chh = .69, gx = 1.04, gy = .8, x0 = -3.6;
  let k = 0, slot = null; const cardsAt = {}, cardM = {};
  for (let r = 0; r < 3; r++) for (let cI = 0; cI < cols; cI++) {
    const x = x0 + cI * gx, y = 2.05 - r * gy;
    if (r === 1 && cI === 5) { slot = V(x, y, -8.9); box(g, cw + .04, chh + .04, .01, 0xE2D5C5, x, y - chh / 2 - .02, -8.93); continue; }
    const f = featured[r + ',' + cI];
    const o = f ? Object.assign({ company: '' }, f) : { company: companies[k % companies.length], tint: tints[k % tints.length] };
    if (!f) k++;
    const tex = offerCard(o);
    const m = new T.Mesh(new T.PlaneGeometry(cw, chh), new T.MeshStandardMaterial({ map: tex, roughness: .7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 }));
    m.position.set(x, y, -8.9); m.rotation.z = Math.sin((r * 7 + cI) * 7) * .02; m.castShadow = true; g.add(m);
    m.userData.z0 = -8.9; cardM[r + ',' + cI] = m;
    box(g, .04, .04, .02, 0x991B1B, x, y + chh / 2 - .07, -8.88);
    cardsAt[r + ',' + cI] = V(x, y, -8.9);
  }
  const newCard = new T.Mesh(new T.PlaneGeometry(cw, chh), new T.MeshStandardMaterial({ map: offerCard({ isNew: true, company: 'SDE Intern', title: 'SDE Intern', sub: 'Paid · offer accepted' }), roughness: .6, emissive: 0xFFB218, emissiveIntensity: .12 }));
  newCard.position.copy(slot).add(V(0, 0, .02)); g.add(newCard);
  // highlight: the card you are looking at steps out of the wall and glows, with an amber frame behind it
  const halo = new T.Mesh(new T.PlaneGeometry(cw + .12, chh + .12), new T.MeshBasicMaterial({ color: 0xFFB218, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
  g.add(halo);
  const cardKeys = Object.keys(cardM);
  const bump = (p, a, b) => Math.min(lin(p, a, a + .025), 1 - lin(p, b - .025, b));
  function highlight(p, t) {
    const hl = {};
    // while the guide talks you through the wall, a light runs across the GRIT and company cards
    if (p < .17) { const i = Math.floor(lin(p, .0, .17) * 14); const kk = cardKeys[(i * 5) % cardKeys.length]; hl[kk] = 1; }
    hl['0,1'] = Math.max(hl['0,1'] || 0, bump(p, .17, .28));
    hl['1,2'] = Math.max(hl['1,2'] || 0, bump(p, .28, .36));
    if (p > .92) { const i = Math.floor((p - .92) / .08 * 12); hl[cardKeys[(i * 3) % cardKeys.length]] = 1; }
    let best = null, bk = 0;
    for (const kk of cardKeys) {
      const m = cardM[kk], want = hl[kk] || 0;
      m.userData.k = (m.userData.k || 0) + (want - (m.userData.k || 0)) * .18;
      const e = m.userData.k;
      m.position.z = m.userData.z0 + .16 * e; m.scale.setScalar(1 + .2 * e);
      m.material.emissiveIntensity = .32 * e;
      if (e > bk) { bk = e; best = m; }
    }
    halo.material.opacity = bk * (.75 + .25 * Math.sin(t * 6));
    if (best) { halo.position.copy(best.position); halo.position.z -= .01; halo.scale.copy(best.scale); halo.rotation.z = best.rotation.z; }
  }
  const stats = canvasTex(1400, 800, (c, w, h) => {
    c.fillStyle = '#0F172A'; c.fillRect(0, 0, w, h);
    txt(c, 'STIPENDS EARNED BY NIATIANS', 60, 90, F(800, 44), '#FFB218', 'left', 3);
    txt(c, '₹2.92 Cr', 60, 280, F(900, 210), '#FFFFFF', 'left', -4);
    txt(c, '200+ NIATians in paid internships', 60, 470, F(600, 56), '#E2E8F0');
    txt(c, '100+ startups launched', 60, 560, F(500, 48), '#94A3B8');
  });
  screen(g, stats, 3.4, 1.95, -8.85, 1.25, -4.2, Math.PI / 2);
  const sofa = (x, z, ry) => { const s = new T.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s); box(s, 2.2, .42, .9, 0x7F1D1D, 0, 0, 0, { r: .9 }); box(s, 2.2, .5, .22, 0x7F1D1D, 0, .42, -.34, { r: .9 }); box(s, .2, .3, .9, 0x7F1D1D, -1.1, .42, 0, { r: .9 }); box(s, .2, .3, .9, 0x7F1D1D, 1.1, .42, 0, { r: .9 }); };
  sofa(7.2, -2.2, -Math.PI / 2); cyl(g, .5, .5, .4, 0xE7DCCB, 5.7, 0, -2.2, 28, { r: .5 });
  plant(g, 8.2, -8.2, 1.2); plant(g, -8.2, 2.4, 1.1);
  const L = ch.people;
  const hero = stand(g, L, 'Female_Adult_12', 2.4, -4.6, -.5, 'phone');
  const f1 = stand(g, L, 'Male_Adult_10', 5.3, -1.3, -2.4, 'talk');            // runs over to congratulate her
  const f2 = stand(g, L, 'Female_Adult_08', 3.4, -5.4, -1.6, 'nod');
  const r1 = stand(g, L, 'Female_Adult_17', -5.3, -7.5, Math.PI + .5, 'look');
  const r2 = stand(g, L, 'Male_Adult_04', -6.3, -7.2, Math.PI + .2, 'photo');
  const sit = P('Male_Adult_12', { clip: 'sitThink', pos: [7.05, 0, -1.6], ry: -Math.PI / 2 }); g.add(sit.root); L.push(sit);
  const hPath = makePath([{ p: 0, x: 2.4, z: -4.6 }, { p: .65, x: 2.4, z: -4.6 }, { p: .71, x: slot.x + .45, z: -8.25, clip: 'present', ry: Math.PI - .3 }, { p: .79, x: slot.x + .45, z: -8.25, clip: 'present', ry: Math.PI - .3 }, { p: .84, x: slot.x + .6, z: -7.3, clip: 'talk', ry: -1.1 }]);
  const fPath = makePath([{ p: 0, x: 5.3, z: -1.3, clip: 'talk', ry: -2.4 }, { p: .54, x: 5.3, z: -1.3 }, { p: .585, x: 3.15, z: -3.95, clip: 'clap', ry: -2.3 }, { p: 1, x: 3.15, z: -3.95, clip: 'clap', ry: -2.3 }]);
  const v = cardsAt['0,1'], vb = cardsAt['1,2'];
  ch.cam = walkRig([
    [0, [-5.4, 2.6], [-1.2, 1.7, -8.9]],
    [.1, [-3.0, -4.6], [v.x, 1.75, -8.9]],
    [.18, [v.x + .1, -6.6], [v.x, v.y - .05, -8.9]],
    [.26, [v.x + .1, -6.6], [v.x, v.y - .05, -8.9]],
    [.3, [vb.x + .2, -6.8], [vb.x, vb.y, -8.9]],
    [.36, [vb.x + .2, -6.8], [vb.x, vb.y, -8.9]],
    [.41, [-.2, -1.4], [-7.0, 1.7, -6.3]],
    [.47, [-.6, -3.4], [2.4, 1.45, -4.6]],
    [.6, [-.6, -6.0], [2.6, 1.45, -4.4]],
    [.71, [.2, -6.3], [slot.x, 1.55, -8.9]],
    [.79, [.4, -6.4], [slot.x, 1.45, -8.9]],
    [.86, [.5, -6.2], [slot.x + .6, 1.5, -7.4]],
    [1, [.3, -6.6], [-.6, 1.7, -8.9]]
  ]);
  bubble(ch, r1, 'Welcome to the Offer Wall!', .02, .07);
  you(ch, .07, .11, 'All of these are NIATians?', 'talk');
  bubble(ch, r1, 'Yes! 200+ in paid internships.', .11, .17);
  vis(ch, .11, .17, { big: '200+', t: 'NIATians in paid internships' });
  bubble(ch, r1, '₹2.92 Cr in stipends so far.', .17, .22);
  vis(ch, .17, .22, { big: '₹2.92 Cr', t: 'earned in stipends by NIATians' });
  bubble(ch, r1, 'That’s Vedant, at OpenTelemetry.', .22, .27);
  vis(ch, .22, .3, { img: 'vedant', big: '₹1.2L US stipend', t: 'Vedant Malode · OpenTelemetry · 2nd year' });
  you(ch, .27, .3, 'In 2nd year?!', 'talk');
  bubble(ch, r1, 'And Vaibhavi, at Deccan AI.', .3, .36);
  vis(ch, .3, .36, { img: 'vaibhavi', big: '₹50,000 stipend', t: 'Vaibhavi · SDE intern · Deccan AI' });
  bubble(ch, r2, '100+ NIATian startups, too.', .37, .41);
  vis(ch, .37, .45, { big: '100+ startups', t: 'EditCo · Nyronix · Let Make It Happen · Innfill' });
  bubble(ch, r2, 'EditCo made ₹30L+.', .41, .45);
  bubble(ch, hero, 'Wait… WAIT.', .455, .5, 'q');
  bubble(ch, hero, 'I got a paid internship!', .5, .58, 'win');
  bubble(ch, f1, 'Congrats!! That’s huge!', .58, .63);
  bubble(ch, f2, 'Go pin it on the wall!', .625, .66, 'q');
  you(ch, .655, .695, 'Congratulations!', 'clap');
  bubble(ch, hero, 'Your card’s next. See you here.', .8, .86);
  you(ch, .86, .92, 'I want MY card on this wall.', 'nod');
  toMe(ch, r1, r2); ch.bubbles.forEach(b => { if (b.person === hero && b.a >= .8) b.toMe = true; });
  cue(ch, .5, 'success'); cue(ch, .505, 'applause'); cue(ch, .585, 'claps'); cue(ch, .74, 'pin');
  ch.bounds = [-8.7, 8.7, -8.6, 3.8];
  ch.meLook = p => p < .17 ? r1.headPos(V()) : p < .28 ? V(v.x, v.y, -8.9) : p < .36 ? V(vb.x, vb.y, -8.9) : p < .45 ? r2.headPos(V()) : p < .7 ? hero.headPos(V()) : p < .8 ? slot : hero.headPos(V());
  ch.meClip = p => inR(p, .5, .6) ? 'clap' : null;
  ch.update = (p, dt, t) => {
    highlight(p, t);
    if (p < .65) { hero.root.position.set(2.4, 0, -4.6); hero.root.rotation.y = -.5; hero.lastDist = null; hero.play(p < .5 ? 'phone' : 'cheer'); }
    else drive(hero, hPath, p, dt);
    hero.raiseSide = 'R'; hero.waving = true; hero.raiseTarget = inR(p, .5, .58) ? 1 : 0;
    hero.lookAt(p > .8 ? ME : inR(p, .58, .65) ? f1.headPos(V()) : null);
    drive(f1, fPath, p, dt);
    f1.lookAt(p > .5 ? hero.headPos(V()) : null);
    if (p > .585) f1.play(p < .63 ? 'cheer2' : 'clap');
    f2.play(p > .5 ? 'clap' : 'nod'); f2.lookAt(p > .46 ? hero.headPos(V()) : null);
    r1.lookAt(p < .36 ? ME : p > .46 ? hero.headPos(V()) : null); r1.play(p < .36 ? 'talk' : 'look');
    r2.lookAt(inR(p, .36, .45) ? ME : p > .46 ? hero.headPos(V()) : null); r2.play(inR(p, .36, .45) ? 'talk' : 'photo');
    const k = easeOut(lin(p, .72, .78));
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
  const names = ['Male_Adult_04', 'Female_Adult_03', 'Male_Adult_09', 'Female_Adult_07', 'Male_Adult_06', 'Female_Adult_17', 'Male_Adult_12', 'Female_Adult_08', 'Male_Adult_10', 'Female_Adult_12', 'Male_Adult_08', 'Male_Adult_09'];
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
  const host = stand(g, L, 'Female_Adult_03', 5.2, -.9, .43, 'talk');      // a volunteer at the entrance
  stand(g, L, 'Male_Adult_06', 5.9, -1.3, -.3, 'nod');
  ch.cam = walkRig([
    [0, [8.6, 4.4], [0, 1.6, -6]],
    [.08, [6.6, 1.9], [5.2, 1.55, -.9]],
    [.26, [6.4, 1.6], [5.0, 1.55, -.9]],
    [.32, [1.6, -.4], [0, 1.05, -2.6]],
    [.44, [1.6, -.4], [0, 1.05, -2.6]],
    [.52, [1.3, -3.4], [0, 3.0, -14]],
    [.6, [.9, -5.2], [0, 2.7, -14]],
    [.8, [.9, -6.9], [.3, 1.8, -12]],
    [1, [.6, -8.3], [.3, 1.9, -13]]
  ]);
  bubble(ch, host, 'Welcome to the 24-hour hackathon!', .02, .08);
  vis(ch, .02, .12, { big: '24 hours', t: 'build culture: hackathons, robotics labs, demo days' });
  you(ch, .08, .12, 'Everyone’s still coding?', 'talk');
  bubble(ch, host, 'Yes! We train for ICPC too.', .12, .18);
  bubble(ch, host, '4 of our teams made ICPC Regionals.', .18, .25);
  vis(ch, .18, .25, { big: '12 NIATians · 4 teams', t: 'qualified for ICPC Regionals' });
  bubble(ch, host, 'Go see Team 2’s build!', .25, .29);
  bubble(ch, demo, 'Hi! Want to see what we shipped?', .29, .34);
  you(ch, .34, .38, 'Yes, show me!', 'nod');
  bubble(ch, demo, 'NIATians have shipped 2,080+ projects.', .38, .45);
  vis(ch, .38, .45, { big: '2,080+ projects', t: 'NeuroNexas AI · AI Health Companion · Smart Helmet SOS' });
  bubble(ch, win[1], 'WE WON!!!', .76, .82, 'win');
  you(ch, .82, .86, 'Team 5!! Let’s go!', 'cheer2');
  bubble(ch, win[0], 'NIATians won the OpenAI Buildathon too!', .86, .93);
  vis(ch, .86, .93, { big: '₹3.5L', t: 'won at the OpenAI Academy × NxtWave Buildathon' });
  bubble(ch, win[2], 'And 1st prize at ITECHNO ’26!', .93, 1.01);
  vis(ch, .93, 1.01, { img: 'itechno', big: '1st Prize', t: 'ITECHNO ’26 · Takshashila University' });
  toMe(ch, host, demo);
  cue(ch, .54, 'bell'); cue(ch, .66, 'success'); cue(ch, .68, 'applause'); 
  ch.bounds = [-10.6, 10.6, -14.6, 5.6];
  ch.meLook = p => p < .27 ? host.headPos(V()) : p < .46 ? demo.headPos(V()) : V(0, 2.6, -13);
  ch.meClip = p => p > .68 && p < .8 ? 'clap' : null;
  let lastLabel = '';
  ch.update = (p, dt, t) => {
    demo.lookAt(inR(p, .26, .46) ? ME : null);
    host.lookAt(p < .29 ? ME : null);
    teams[1].forEach((s, i) => { if (i) s.lookAt(inR(p, .28, .45) ? ME : null); });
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
    } else if (label === 'TIME') {
      txt(g, "TIME'S UP", w / 2, 520, F(900, 280), '#FFB218', 'center', -4);
    } else {
      txt(g, '23:' + label, w / 2, 520, F(800, 330), '#FFB218', 'center', 4);
      txt(g, 'LEFT TO SHIP', w / 2, 790, F(600, 58), '#94A3B8', 'center', 6);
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
  label(g, ['VR ZONE'], 3.2, .24, VX - 1.6, 3.25, VZ + 1.78, 0, '#7DF9FF', 800);
  const vrScr = canvasTex(1400, 800, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1E1B4B'); gr.addColorStop(1, '#0E7490'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(125,249,255,.5)'; c.lineWidth = 3; for (let i = 0; i < 14; i++) { c.beginPath(); c.moveTo(w / 2, h * .55); c.lineTo(i / 13 * w * 2 - w / 2, h); c.stroke(); }
    [[.3, .3, '#F0ABFC'], [.6, .22, '#7DF9FF'], [.75, .42, '#FFB218'], [.45, .45, '#7DF9FF']].forEach(([x, y, col]) => { c.fillStyle = col; c.beginPath(); c.arc(x * w, y * h, 34, 0, 7); c.fill(); });
    txt(c, 'NEON DROP', 50, 60, F(800, 44), '#FFB218', 'left', 2);
  });
  screen(g, vrScr, 3.2, 1.8, VX + 2.1, 1.3, VZ - .2, -Math.PI / 2, 0x020617, 1);
  const cyan = new T.PointLight(0x38BDF8, 16, 8, 2); cyan.position.set(VX, 2.6, VZ); g.add(cyan);
  // people
  const L = ch.people, ring = [];
  const dn = ['Female_Adult_03', 'Male_Adult_10', 'Female_Adult_17', 'Male_Adult_04', 'Female_Adult_07', 'Male_Adult_09', 'Female_Adult_08', 'Male_Adult_06'];
  dn.forEach((nm, i) => { const per = stand(g, L, nm, 0, -6, 0, i % 2 ? 'dance' : 'dance2', { offset: i * 2.3 }); ring.push({ per, a: i / dn.length * Math.PI * 2 }); });
  stand(g, L, 'Male_Adult_12', -4.6, -9.6, .6, 'clap');
  const p1 = stand(g, L, 'Male_Adult_09', VX + .9, VZ + .9, 1.9, 'wave');       // VR players
  const p2 = stand(g, L, 'Female_Adult_17', VX + .6, VZ - 1.1, 1.2, 'look', { offset: 3 });
  const sets = [p1, p2].map(per => ({ per, h: headset() })); sets.forEach(o => g.add(o.h));
  const myHeadset = headset(0x991B1B); g.add(myHeadset);
  const friend = stand(g, L, 'Female_Adult_12', 2.2, -3.6, .6, 'dance');
  const fPath = makePath([
    { p: 0, x: 2.2, z: -3.6, clip: 'dance' }, { p: .22, x: 2.2, z: -3.6 },
    { p: .28, x: 4.4, z: .4, clip: 'wave', ry: .9 }, { p: .33, x: 4.4, z: .4, clip: 'talk', ry: .9 }, { p: .38, x: 4.4, z: .4, clip: 'talk', ry: .9 },
    { p: .44, x: .1, z: -5.0, clip: 'dance', ry: .9 }, { p: 1, x: .1, z: -5.0, clip: 'dance', ry: .9 }
  ]);
  // a NIATian from the VR booth comes over to invite you
  const builder = stand(g, L, 'Male_Adult_08', VX - 1.4, VZ + 1.2, -2, 'idle');
  const bPath = makePath([
    { p: 0, x: VX - 1.4, z: VZ + 1.2, clip: 'idle', ry: -2 }, { p: .49, x: VX - 1.4, z: VZ + 1.2 },
    { p: .525, x: 3.0, z: -3.0, clip: 'wave', ry: -2.3 }, { p: .56, x: 3.0, z: -3.0, clip: 'talk', ry: -2.3 },
    { p: .61, x: VX - 1.3, z: VZ + 1.3, clip: 'idle', ry: -1.2 }, { p: .885, x: VX - 1.3, z: VZ + 1.3, clip: 'idle', ry: -1.2 },
    { p: .89, x: VX - 1.3, z: VZ + 1.3, clip: 'clap', ry: -1.2 }
  ]);
  // where you go once the friend pulls you in: the ring, then the VR pad, then back to dance
  const RX = 1.1, RZ = -5.3;
  const mePath = makePath([
    { p: .38, x: 5.1, z: 1.6 }, { p: .44, x: RX, z: RZ, clip: 'dance', ry: .5 }, { p: .555, x: RX, z: RZ, clip: 'dance', ry: .5 },
    { p: .565, x: RX + .1, z: RZ + .1, clip: 'idle', ry: .9 },
    { p: .62, x: VX - .2, z: VZ + .2, clip: 'idle', ry: Math.PI / 2 }, { p: .885, x: VX - .2, z: VZ + .2, clip: 'idle', ry: Math.PI / 2 },
    { p: .9, x: VX - .25, z: VZ + .25, clip: 'cheer2', ry: -2.2 }, { p: .935, x: VX - .25, z: VZ + .25, clip: 'cheer2', ry: -2.2 },
    { p: .98, x: RX, z: RZ, clip: 'dance', ry: .5 }
  ]);
  // the game world you step into (far away from the courtyard)
  const vr = buildVRWorld(g, V(300, 0, 0));
  ch.task = vr;
  const W = vr.origin;
  ch.cam = walkRig([
    // walking in: these are your eyes (the camera sits over your shoulder)
    [0, [6.0, 7.2], [0, 1.7, -6]],
    [.14, [5.4, 3.4], [0, 1.5, -6.4]],
    [.24, [5.2, 1.8], [.6, 1.5, -6]],
    [.3, [5.1, 1.6], [4.4, 1.55, .4]],
    [.38, [5.1, 1.6], [3.0, 1.4, -3.0]],
    // from here the camera films you: into the ring, dancing, off to the VR booth
    [.42, [5.6, 2.1, 2.4], [2.6, 1.1, -3.4]],
    [.45, [4.8, 1.8, -1.0], [RX, 1.1, RZ]],
    [.5, [5.2, 1.8, -7.0], [RX, 1.2, RZ]],
    [.535, [5.0, 2.0, -.8], [1.8, 1.2, -4.4]],
    [.58, [3.4, 2.0, 1.6], [5.6, 1.1, -2.2]],
    [.625, [VX - 2.8, 1.9, VZ + 2.8], [VX - .2, 1.4, VZ + .2]],
    [.655, [VX - .3, 1.68, VZ + .3], [VX + 2.1, 1.55, VZ - .2]],
    // inside the game: you drop in from the sky, then fight
    [.6751, [W.x, 34, W.z + 3], [W.x, 0, W.z - 8]],
    [.715, [W.x, 1.7, W.z], [W.x, 1.6, W.z - 10]],
    [.8849, [W.x, 1.7, W.z], [W.x, 1.6, W.z - 10]],
    // headset off, back in the courtyard
    [.885, [VX - 3.4, 1.8, VZ + .2], [VX - .4, 1.3, VZ + .3]],
    [.935, [VX - 3.9, 1.9, VZ + 1.0], [VX - .8, 1.3, VZ + .5]],
    [1, [5.6, 2.6, 3.6], [.6, 1.1, -5.6]]
  ]);
  ch.pull = p => 1 - lin(p, .38, .42);
  ch.meVis = p => !(p > .662 && p < .887);
  ch.iris = p => Math.max(lin(p, .65, .672) * (1 - lin(p, .676, .7)), lin(p, .862, .884) * (1 - lin(p, .886, .91)));
  ch.vrOn = p => p > .674 && p < .886;
  ch.meAt = (p, dt) => {
    if (p < .38) return null;
    const s = drive(ch.me, mePath, p, dt);
    return { moving: s.moving, clip: s.pt.clip };
  };
  ch.meLook = p => p < .24 ? null : p < .4 ? friend.headPos(V()) : inR(p, .5, .58) ? builder.headPos(V()) : p > .885 && p < .94 ? builder.headPos(V()) : null;
  ch.look = (tgt, rt, dt) => vr.look(tgt, rt, dt);
  bubble(ch, friend, 'Hey! Come on, join us!', .27, .325, 'q');
  you(ch, .32, .355, 'Me? I can’t dance!', 'talk');
  bubble(ch, friend, 'Everyone can. Come!', .35, .4);
  you(ch, .44, .48, 'Okay… this is FUN!', 'dance');
  bubble(ch, friend, 'Life here isn’t only code.', .475, .52);
  vis(ch, .475, .56, { big: 'Clubs · Fests · Sports', t: 'AI, Robotics, ICPC, Startup Cell · Dandiya · live stage' });
  bubble(ch, builder, 'Hey! Try the VR game?', .52, .565, 'q');
  you(ch, .56, .6, 'I’m in!', 'nod');
  const result = bubble(ch, builder, 'Not bad for day one!', .893, .93, 'win');
  bubble(ch, builder, 'Want the real story? Call a NIATian.', .93, .965);
  vis(ch, .93, 1.01, { big: '15-min call', t: 'unfiltered, 1-on-1, with a current NIATian' });
  you(ch, .965, 1.01, 'Best. Day. Ever.', 'dance');
  toMe(ch, friend, builder);
  cue(ch, .3, 'claps'); cue(ch, .445, 'claps'); cue(ch, .66, 'whoosh'); cue(ch, .893, 'success');
  ch.update = (p, dt, t) => {
    drive(friend, fPath, p, dt);
    friend.lookAt(inR(p, .26, .42) || inR(p, .45, .53) || p > .97 ? ME : null);
    drive(builder, bPath, p, dt);
    builder.lookAt(inR(p, .5, .6) || p > .885 ? ME : null); if (p > .93) builder.play('talk');
    ring.forEach((r) => { const a = r.a + t * .18; r.per.root.position.set(Math.cos(a) * 2.6, 0, -6.4 + Math.sin(a) * 2.6); r.per.root.rotation.y = -a + Math.PI; });
    warm1.intensity = 36 + Math.sin(t * 3) * 6;
    vr.update(p, dt, t);
    result.text = vr.score > 0 ? `${vr.score} drones down! Not bad for day one.` : 'You’ll get them next time!';
    if (result.el && result.el.textContent !== result.text) result.el.textContent = result.text;
  };
  ch.late = (p) => {
    sets.forEach(o => placeOnHead(o.per, o.h));
    myHeadset.visible = ch.me.root.visible && p > .63 && p < .888;
    if (myHeadset.visible) placeOnHead(ch.me, myHeadset);
    vr.late(p);
  };
  return ch;
}
/* NEON DROP: an original VR arena shooter made for this page.
   You drop in from the sky, the zone closes in, hover-drones strafe between cover. Click or tap to shoot. */
function buildVRWorld(parent, origin) {
  const g = new T.Group(); g.position.copy(origin); parent.add(g); g.visible = false;
  const sky = new T.Mesh(new T.SphereGeometry(80, 32, 16), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, toneMapped: false,
    map: canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#060312'); gr.addColorStop(.36, '#23104F'); gr.addColorStop(.48, '#B4235F'); gr.addColorStop(.5, '#140A2A'); gr.addColorStop(1, '#020617'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }) }));
  g.add(sky);
  const floorTex = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#070512'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7DF9FF'; c.lineWidth = 3; c.globalAlpha = .5; for (let i = 0; i <= 16; i++) { const u = i / 16 * w; c.beginPath(); c.moveTo(u, 0); c.lineTo(u, h); c.stroke(); c.beginPath(); c.moveTo(0, u); c.lineTo(w, u); c.stroke(); } });
  floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(16, 16);
  const floor = new T.Mesh(new T.PlaneGeometry(160, 160), new T.MeshBasicMaterial({ map: floorTex, toneMapped: false }));
  floor.rotation.x = -Math.PI / 2; g.add(floor);
  const sunM = new T.Mesh(new T.CircleGeometry(9, 48), new T.MeshBasicMaterial({ color: 0xFF7A3D, fog: false, toneMapped: false })); sunM.position.set(0, 6, -76); g.add(sunM);
  // cover: neon-edged crates and two towers
  const neon = (obj, col) => { const e = new T.LineSegments(new T.EdgesGeometry(obj.geometry), new T.LineBasicMaterial({ color: col, toneMapped: false })); e.position.copy(obj.position); e.rotation.copy(obj.rotation); g.add(e); };
  const crateM = new T.MeshBasicMaterial({ color: 0x150F2E, toneMapped: false });
  [[-4.5, -9, 1.6], [3.8, -11, 1.4], [-1.2, -15, 2.2], [6.5, -17, 1.8], [-7, -18, 2], [1.6, -22, 1.6], [-3.8, -26, 2.4], [8.5, -9.5, 1.2]].forEach(([x, z, s], i) => {
    const m = new T.Mesh(new T.BoxGeometry(s, s, s), crateM); m.position.set(x, s / 2, z); m.rotation.y = i * .7; g.add(m); neon(m, i % 2 ? 0xF0ABFC : 0x7DF9FF);
  });
  for (const [x, z] of [[-11, -24], [12, -28]]) { const m = new T.Mesh(new T.BoxGeometry(2, 9, 2), crateM); m.position.set(x, 4.5, z); g.add(m); neon(m, 0xFFB218); }
  // the zone: a glowing wall that closes in while you play
  const zoneM = new T.MeshBasicMaterial({ color: 0x8B5CF6, transparent: true, opacity: .22, side: T.DoubleSide, depthWrite: false, toneMapped: false });
  const zone = new T.Mesh(new T.CylinderGeometry(1, 1, 14, 64, 1, true), zoneM); zone.position.y = 7; g.add(zone);
  // drop-in: a parachute canopy above you while you fall
  const chute = new T.Group(); g.add(chute);
  const canopy = new T.Mesh(new T.SphereGeometry(1.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), new T.MeshBasicMaterial({ color: 0xFFB218, side: T.DoubleSide, toneMapped: false }));
  canopy.position.y = 3.2; chute.add(canopy);
  const glowTex = canvasTex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const spr = (col, s) => { const m = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: col, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending })); m.scale.setScalar(s); return m; };
  // hover-drones
  const drones = [];
  const bodyM = new T.MeshStandardMaterial({ color: 0x1F2937, metalness: .7, roughness: .35 });
  const spots = () => { const a = (Math.random() - .5) * 1.5, d = 8 + Math.random() * 12; return V(Math.sin(a) * d, 1.2 + Math.random() * 2.2, -Math.cos(a) * d); };
  for (let i = 0; i < 7; i++) {
    const d = new T.Group(); g.add(d);
    const body = new T.Mesh(new T.SphereGeometry(.3, 20, 14), bodyM); body.scale.set(1, .62, 1); d.add(body);
    const band = new T.Mesh(new T.TorusGeometry(.33, .035, 8, 32), new T.MeshBasicMaterial({ color: i % 2 ? 0xF0ABFC : 0x7DF9FF, toneMapped: false })); band.rotation.x = Math.PI / 2; d.add(band);
    const eye = new T.Mesh(new T.SphereGeometry(.08, 12, 8), new T.MeshBasicMaterial({ color: 0xFF3355, toneMapped: false })); eye.position.set(0, 0, .27); d.add(eye);
    const rotors = [];
    for (const sx of [-1, 1]) { const arm = box(d, .5, .03, .05, 0x334155, sx * .3, .1, 0); arm.castShadow = false; const r = new T.Mesh(new T.CylinderGeometry(.2, .2, .01, 20), new T.MeshBasicMaterial({ color: 0x7DF9FF, transparent: true, opacity: .35, toneMapped: false })); r.position.set(sx * .55, .14, 0); d.add(r); rotors.push(r); }
    const halo = spr(0xFF3355, .7); halo.position.z = .3; d.add(halo);
    const hit = new T.Mesh(new T.SphereGeometry(.62, 8, 6), new T.MeshBasicMaterial({ visible: false })); d.add(hit);
    const o = { d, hit, rotors, base: spots(), ph: Math.random() * 6, alive: true, die: 0, fire: 1 + Math.random() * 3 };
    hit.userData.drone = o; d.position.copy(o.base); drones.push(o);
  }
  // sparks for hits
  const sparks = []; for (let i = 0; i < 24; i++) { const s = spr(0xFFB218, .5); s.visible = false; g.add(s); sparks.push({ s, v: V(), life: 0 }); }
  const burst = (at, col) => { let n = 0; for (const sp of sparks) { if (sp.life > 0) continue; sp.s.visible = true; sp.s.material.color.set(col); sp.s.position.copy(at); sp.v.set((Math.random() - .5) * 6, Math.random() * 5, (Math.random() - .5) * 6); sp.life = .6; if (++n > 9) break; } };
  // enemy bolts (they always miss, just)
  const bolts = []; for (let i = 0; i < 6; i++) { const b = spr(0xFF3355, .45); b.visible = false; g.add(b); bolts.push({ b, from: V(), to: V(), t: 1 }); }
  // your blaster: kept just below and right of the view
  const gun = new T.Group(); scene.add(gun); gun.visible = false;
  const gunIn = new T.Group(); gunIn.scale.setScalar(.7); gun.add(gunIn);
  box(gunIn, .09, .1, .42, 0x111827, 0, 0, 0, { m: .6, r: .3 });
  box(gunIn, .07, .14, .08, 0x1F2937, 0, -.11, .1, { m: .4, r: .5 });
  const barrel = cyl(gunIn, .022, .022, .26, 0x334155, 0, .02, -.3, 12, { m: .8, r: .25 }); barrel.rotation.x = Math.PI / 2; barrel.position.y = .02;
  const strip = box(gunIn, .095, .015, .3, new T.MeshBasicMaterial({ color: 0x7DF9FF, toneMapped: false }), 0, .05, -.02); strip.castShadow = false;
  const flash = spr(0xFFE7B0, .0); flash.position.set(0, .03, -.48); gunIn.add(flash);
  const tracerG = new T.BufferGeometry().setFromPoints([V(), V()]);
  const tracer = new T.Line(tracerG, new T.LineBasicMaterial({ color: 0xFFE7B0, transparent: true, opacity: 0, toneMapped: false })); scene.add(tracer);
  const scoreEl = $('#vrscore'), msgEl = $('#vrmsg'), ammoEl = $('#vrammo'), hitEl = $('#vrhit'), dmgEl = $('#vrdmg');
  let recoil = 0, flashT = 0, tracerT = 0, ammo = 30, reload = 0, msg = '';
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  const _a = V(), _b = V(), _q = new T.Quaternion();
  const setMsg = s => { if (s !== msg) { msg = s; msgEl.textContent = s; } };
  const S = {
    origin, score: 0, drones,
    look(tgt, rt, dt) {
      // move the mouse to look around a little while you play
      if (!(S.p > .715 && S.p < .885)) { look.x = look.y = 0; return; }
      look.x += (look.tx - look.x) * Math.min(1, dt * 5); look.y += (look.ty - look.y) * Math.min(1, dt * 5);
      tgt.addScaledVector(rt, look.x * 6); tgt.y += look.y * 3;
    },
    pointer(nx, ny) { look.tx = nx; look.ty = ny; },
    update(p, dt, t) {
      S.p = p;
      if (p < .6 && S.score) { S.score = 0; scoreEl.textContent = '0'; ammo = 30; }
      g.visible = p > .66 && p < .9;
      if (!g.visible) return;
      const drop = lin(p, .675, .715);
      chute.visible = drop > 0 && drop < 1; chute.position.set(0, mix(34, 1.7, easeIO(drop)), 3 * (1 - drop)); canopy.rotation.y = t;
      const zr = mix(34, 14, lin(p, .715, .885)); zone.scale.set(zr, 1, zr);
      zoneM.opacity = .18 + .06 * Math.sin(t * 3);
      setMsg(drop < 1 ? 'Dropping in…' : reload > 0 ? 'Reloading…' : p > .84 ? 'Zone closing! Last shots!' : (COARSE ? 'Tap' : 'Click') + ' the drones to shoot');
      for (const o of drones) {
        if (o.alive) {
          o.d.position.set(o.base.x + Math.sin(t * .8 + o.ph) * 2.2, o.base.y + Math.sin(t * 1.7 + o.ph) * .25, o.base.z + Math.cos(t * .5 + o.ph) * .8);
          o.d.lookAt(camera.position); o.d.rotation.z = Math.sin(t * .8 + o.ph) * .25;
          o.rotors.forEach(r => r.rotation.y += dt * 40);
          o.fire -= dt;
          if (o.fire < 0 && drop >= 1) { o.fire = 2 + Math.random() * 3; const b = bolts.find(q => q.t >= 1); if (b) { b.t = 0; b.from.copy(o.d.position); b.to.set((Math.random() - .5) * 2.4, 1.2 + Math.random() * .8, 1.5).add(V(0, 0, 0)); b.b.visible = true; } }
        } else {
          o.die += dt;
          o.d.position.y -= dt * (2 + o.die * 8); o.d.rotation.x += dt * 9; o.d.rotation.z += dt * 6;
          if (o.die > 1.4) { o.alive = true; o.base = spots(); o.d.rotation.set(0, 0, 0); o.d.visible = true; }
          if (o.d.position.y < .2) o.d.visible = false;
        }
      }
      for (const b of bolts) if (b.t < 1) {
        b.t += dt * 1.1; b.b.position.lerpVectors(b.from, b.to, b.t);
        if (b.t >= 1) { b.b.visible = false; dmgEl.classList.remove('on'); void dmgEl.offsetWidth; dmgEl.classList.add('on'); }
      }
      for (const sp of sparks) if (sp.life > 0) { sp.life -= dt; sp.v.y -= dt * 9; sp.s.position.addScaledVector(sp.v, dt); sp.s.material.opacity = sp.life / .6; if (sp.life <= 0) sp.s.visible = false; }
      if (reload > 0) { reload -= dt; if (reload <= 0) ammo = 30; }
      ammoEl.textContent = reload > 0 ? '— / 30' : `${ammo} / 30`;
      recoil = Math.max(0, recoil - dt * 6); flashT = Math.max(0, flashT - dt * 10); tracerT = Math.max(0, tracerT - dt * 6);
    },
    late(p) {
      const on = p > .715 && p < .885;
      gun.visible = on; tracer.visible = on && tracerT > 0;
      if (!on) return;
      gun.position.copy(camera.position); gun.quaternion.copy(camera.quaternion);
      gun.translateX(.26); gun.translateY(-.25 + recoil * .03); gun.translateZ(-.62 + recoil * .08);
      gun.rotateX(recoil * .25);
      flash.scale.setScalar(flashT * .5); tracer.material.opacity = tracerT;
    },
    shoot(ray) {
      if (reload > 0) return;
      ammo--; recoil = 1; flashT = 1; tracerT = 1; SFX.play('zap');
      if (ammo <= 0) reload = 1.1;
      const hits = ray.intersectObjects(drones.filter(o => o.alive).map(o => o.hit), false);
      flash.getWorldPosition(_a);
      if (hits[0]) {
        const o = hits[0].object.userData.drone;
        o.alive = false; o.die = 0; S.score++; scoreEl.textContent = S.score; SFX.play('boom');
        burst(o.d.getWorldPosition(_b), 0xFFB218); burst(_b, 0xFF3355);
        hitEl.classList.remove('on'); void hitEl.offsetWidth; hitEl.classList.add('on');
        _b.copy(hits[0].point);
      } else ray.ray.at(40, _b);
      tracerG.setFromPoints([_a.clone(), _b.clone()]);
    },
    interact: {
      active: p => p > .715 && p < .883,
      hover() { return false; },
      down(ray) { S.shoot(ray); return true; },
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
  const capR = capRect, taskR = taskEl.classList.contains('on') ? taskEl.getBoundingClientRect() : null;
  for (const b of ch.bubbles) {
    const mine = b.cls === 'mine', meOn = ch.me.root.visible;
    const op = show && (!mine || meOn) ? (b.a <= 0 ? 1 : lin(p, b.a, b.a + .012)) * (1 - lin(p, b.b - .012, b.b)) : 0;
    b.op = 0;
    if (op < .01) { b.el.style.opacity = 0; continue; }
    b.person.headPos(_v); _v.y += b.dy; _v.project(camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1.15 || Math.abs(_v.y) > 1.2) { b.el.style.opacity = 0; continue; }
    const bw = b.el.offsetWidth / 2 + 12, bh = b.el.offsetHeight;
    let x = clamp((_v.x * .5 + .5) * W, bw, W - bw - (W > 820 ? 60 : 0)), y = clamp((-_v.y * .5 + .5) * H, 100 + bh, H - 20);
    if (capR && y > capR.top - 8 && y - bh < capR.bottom && x - bw < capR.right && x + bw > capR.left) y = capR.top - 14;
    if (taskR && y > taskR.top - 8 && y - bh < taskR.bottom + 8 && x - bw < taskR.right && x + bw > taskR.left) y = taskR.bottom + bh + 18;
    b.op = op; b.sx = x; b.sy = y; b.sh = bh;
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
const visLayer = $('#vis');
function makeVisEls(ch) {
  (ch.vis || []).forEach(o => {
    o.el = document.createElement('div'); o.el.className = 'vcard' + (o.img ? ' ph' : '');
    if (o.img) { const im = new Image(); const src = (window.NIAT_PHOTOS || {})[o.img]; if (src) im.src = src.src; im.alt = ''; o.el.appendChild(im); }
    const d = document.createElement('div'); d.innerHTML = `<b></b><span></span>`; d.querySelector('b').textContent = o.big; d.querySelector('span').textContent = o.t;
    o.el.appendChild(d); visLayer.appendChild(o.el);
  });
}
function updateVis(ch, p, show) {
  const W = innerWidth, H = innerHeight, top0 = W > 820 ? 96 : 76;
  CH.forEach(c => (c.vis || []).forEach(o => {
    const op = show && c === ch ? lin(p, o.a, o.a + .015) * (1 - lin(p, o.b - .015, o.b)) : 0;
    if (op < .01) { if (o.op !== 0) { o.op = 0; o.el.style.opacity = 0; o.el.style.visibility = 'hidden'; } o.has = false; return; }
    o.op = op;
    // sit just above the bubble of whoever is speaking (not your own), so the fact belongs to that person
    let sp = null;
    if (!o.at) for (const b of c.bubbles) if (b.op > .3 && b.cls !== 'mine' && (!sp || b.a > sp.a)) sp = b;
    const cw = o.el.offsetWidth, chh = o.el.offsetHeight;
    if (o.at) {
      _v.copy(o.at).project(camera);
      const tx = clamp((_v.x * .5 + .5) * W - cw / 2, 12, W - cw - (W > 820 ? 72 : 12)), ty = clamp((-_v.y * .5 + .5) * H + 10, top0, H - chh - 12);
      if (!o.has) { o.x = tx; o.y = ty; o.has = true; } else { o.x += (tx - o.x) * .4; o.y += (ty - o.y) * .4; }
    } else if (sp) {
      const tx = clamp(sp.sx - cw / 2, 12, W - cw - (W > 820 ? 72 : 12));
      let ty = sp.sy - sp.sh - chh - 14;
      if (ty < top0) ty = sp.sy + 16;
      ty = clamp(ty, top0, H - chh - 12);
      if (!o.has) { o.x = tx; o.y = ty; o.has = true; } else { o.x += (tx - o.x) * .4; o.y += (ty - o.y) * .4; }
    } else if (!o.has) { o.x = W > 820 ? 40 : 12; o.y = top0 + 14; o.has = true; }
    o.el.style.opacity = op; o.el.style.visibility = 'visible';
    o.el.style.transform = `translate(${o.x.toFixed(1)}px, ${(o.y + (1 - op) * 12).toFixed(1)}px)`;
  }));
}
const youEl = $('#youline'), youTxt = $('#youline span');
let youCur = null;
function updateYou(ch, p, show) {
  const y = show && !ch.me.root.visible ? ch.you.find(o => p >= o.a && p < o.b) : null;
  const txt2 = y ? y.text : null;
  if (txt2 !== youCur) { youCur = txt2; if (txt2) youTxt.textContent = txt2; youEl.classList.toggle('on', !!txt2); }
}
const taskEl = $('#task'), taskH = $('.t-h'), taskS = $('.t-s'), taskDots = $('.t-dots');
taskDots.innerHTML = '<i></i>'.repeat(8);
let taskState = '';
function updateTask(ch, p, show) {
  const b = ch.task && ch.id === 'ch-class' ? ch.task : null;
  const on = show && b && p > .69 && p < .985;
  let st = 'off', S = null;
  if (on) { S = b.status(); st = S.h + '|' + S.s + '|' + b.count + b.stage + b.done; }
  if (st === taskState) return; taskState = st;
  taskEl.classList.toggle('on', on); taskEl.classList.toggle('done', !!(on && b.done));
  if (!on) return;
  taskH.textContent = S.h; taskS.textContent = S.s;
  [...taskDots.children].forEach((d, i) => d.classList.toggle('ok', b.done || (i < 6 ? i < b.count : b.stage > i - 5)));
}

/* the page waits for you at the bench: you can't scroll past until the rover runs (scrolling back is fine) */
let navJump = 0, lastY = scrollY;
addEventListener('click', e => { if (e.target.closest('a[href^="#"], #rail button')) navJump = performance.now(); }, true);
function lockInfo() {
  const ci = CH.findIndex(c => c.id === 'ch-class'), b = ci >= 0 && CH[ci].task;
  if (!b || b.done || NOLOCK || performance.now() - navJump < 2000 || !geo[ci]) return null;
  const G = geo[ci];
  return { y: G.top + .92 * (G.h - innerHeight), start: G.top + .66 * (G.h - innerHeight), end: G.top + G.h + innerHeight * 3 };
}
let nudgeAt = 0;
function nudge() { const n = performance.now(); if (n - nudgeAt < 600) return; nudgeAt = n; taskEl.classList.remove('nudge'); void taskEl.offsetWidth; taskEl.classList.add('nudge'); }
addEventListener('scroll', () => {
  const y = scrollY, prev = lastY; lastY = y;
  const L = lockInfo(); if (!L) return;
  if (y > L.y && prev >= L.start - 4 && y < L.end) { scrollTo(0, L.y); lastY = L.y; nudge(); }
}, { passive: true });
// mouse wheel / trackpad: simply don't go further at the lock, instead of jumping back
addEventListener('wheel', e => { const L = lockInfo(); if (L && e.deltaY > 0 && scrollY >= L.y - 2 && scrollY < L.end) { e.preventDefault(); nudge(); } }, { passive: false });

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
  const vrw = CH[active] && CH[active].task && CH[active].task.pointer;
  if (vrw) CH[active].task.pointer(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (!hot) { document.body.classList.remove('canpick', 'picking'); return; }
  aim(e); hot.move(ray, e);
  const held = CH[active] && CH[active].task && CH[active].task.held;
  document.body.classList.toggle('picking', !!held);
  document.body.classList.toggle('canpick', !held && hot.hover(ray));
});
addEventListener('pointerup', e => { if (!hot) return; aim(e); hot.up(ray, e); grabbing = false; });
addEventListener('pointercancel', () => { if (hot && hot.cancel) hot.cancel(); grabbing = false; });
/* touch: a finger that lands on a part (or the switch, or the laptop) drags it instead of scrolling the page.
   Everywhere else the page scrolls as usual, except past the lock at the bench. */
let touchY0 = 0;
addEventListener('touchstart', e => {
  if (e.touches.length !== 1) return;
  const t = e.touches[0]; touchY0 = t.clientY;
  if (!hot || !hot.wants || e.target.closest('a,button,.nav,#task')) return;
  aim(t);
  if (hot.wants(ray, t)) e.preventDefault();
}, { passive: false, capture: true });
addEventListener('touchmove', e => {
  if (grabbing || (hot && hot.holding && hot.holding())) { if (e.cancelable) e.preventDefault(); return; }
  const L = lockInfo();
  if (L && e.touches.length === 1 && touchY0 - e.touches[0].clientY > 0 && scrollY >= L.y - 2 && scrollY < L.end && e.cancelable) { e.preventDefault(); nudge(); }
}, { passive: false });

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
const _cp = V(), _prev = V(), _fw = V(), _rt = V(), _ct = V(); let walked = 0, bobAmt = 0;
/* you: walk with the camera path unless the scene moves you somewhere itself (ch.meAt) */
function placeMe(ch, p, c, pull, dt) {
  const me = ch.me, ov = ch.meAt ? ch.meAt(p, dt) : null;
  const vis = ch.meVis ? ch.meVis(p) : pull > .35;
  me.root.visible = vis;
  if (!ov) {
    const pos = V(c.pos.x, 0, c.pos.z);
    if (ch.mePrev) { const d = Math.hypot(pos.x - ch.mePrev.x, pos.z - ch.mePrev.z); if (d < 1) ch.meWalked += d; }
    ch.mePrev = pos;
    let face = Math.atan2(_fw.x, _fw.z);
    if (ch.meLast) { const mx = pos.x - ch.meLast.x, mz = pos.z - ch.meLast.z, sp = Math.hypot(mx, mz);
      if (sp > .004 && sp < 1 && (mx * _fw.x + mz * _fw.z) / sp < -.3) face = Math.atan2(mx, mz); }      // never moonwalk: face the way you walk
    ch.meLast = pos.clone();
    me.walkTo(pos, null, ch.meWalked);
    me.root.rotation.y = angLerp(me.root.rotation.y, face, Math.min(1, dt * 6));
  } else ch.mePrev = null;
  const y = ch.you.find(o => p >= o.a && p < o.b);
  const clip = (ch.meClip && ch.meClip(p)) || (y && y.clip) || (ov && ov.clip) || 'idle';
  if (!ov || !ov.moving) me.play(clip);
  me.lookAt(ch.meLook ? ch.meLook(p) : null);
  if (vis) me.headPos(ME); else ME.copy(camera.position);
}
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
  // the camera path gives your eyes; you stand there and the camera sits over your shoulder
  const c = ch.cam(p);
  const step = Math.hypot(c.pos.x - _prev.x, c.pos.z - _prev.z);
  if (step < 1) walked += step;
  bobAmt += ((step > .0015 && step < 1 ? 1 : 0) - bobAmt) * Math.min(1, dt * 6);
  _prev.copy(c.pos);
  const pull = ch.pull ? ch.pull(p) : 1;
  _fw.set(c.tgt.x - c.pos.x, 0, c.tgt.z - c.pos.z); if (_fw.lengthSq() < 1e-6) _fw.set(0, 0, -1); _fw.normalize();
  _rt.set(-_fw.z, 0, _fw.x);
  // shoulder offset: you stand left of centre so you never hide what you are looking at
  const sh = (camera.aspect < .8 ? .35 : .8) * (ch.shoulder ? ch.shoulder(p) : 1), D = ch.dist ? ch.dist(p) : 2.3;
  _cp.copy(c.pos).addScaledVector(_fw, -D * pull).addScaledVector(_rt, sh * pull); _cp.y += (.32 + (D - 2.3) * .12) * pull;
  _ct.copy(c.tgt).addScaledVector(_rt, sh * .5 * pull);
  if (ch.bounds) { const B = ch.bounds; _cp.x = clamp(_cp.x, B[0], B[1]); _cp.z = clamp(_cp.z, B[2], B[3]); }
  _cp.y += Math.sin(walked * Math.PI * 2 / .72) * .022 * bobAmt * (1 - pull);
  if (camera.aspect < .8 && !c.portrait) { const y = _cp.y; _cp.sub(_ct).multiplyScalar(1.08).add(_ct); _cp.y = y; }
  if (!RM) { _cp.x += Math.sin(t * .5) * .012; _cp.y += Math.sin(t * .7) * .008; }
  if (ch.look) ch.look(_ct, _rt, dt);
  camToPartner(ch, p, c, dt);
  camera.position.copy(_cp); camera.lookAt(_ct);
  placeMe(ch, p, c, pull, dt);
  // world
  ch.update(p, dt, t);
  faceTalk(ch, p, dt);
  ch.fx.forEach(f => f(t));
  ch.people.forEach(per => per.update(dt));
  if (ch.late) ch.late(p);
  // overlays
  updateBeats(active, p);
  updateBubbles(ch, p, inside && !covered);
  updateYou(ch, p, inside && !covered);
  updateVis(ch, p, inside && !covered);
  sfxTick(ch, p, inside && !covered);
  updateTask(ch, p, inside && !covered);
  const iris = ch.iris ? ch.iris(p) : 0;
  irisEl.style.opacity = iris.toFixed(3);
  vrEl.classList.toggle('on', !!(ch.vrOn && ch.vrOn(p)) && inside);
  const it = ch.task && ch.task.interact;
  hot = it && inside && !covered && it.active(p) ? it : null;
  if (!hot) document.body.classList.remove('canpick', 'picking');
  document.body.classList.toggle('aiming', !!(hot && ch.vrOn));
  if (!covered) renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* FAQ tabs */
$$('.tabs button').forEach(bt => bt.addEventListener('click', () => {
  $$('.tabs button').forEach(x => x.classList.toggle('on', x === bt));
  $$('.faqs details').forEach(d => { d.hidden = d.dataset.t !== bt.dataset.t; });
}));
$$('.faqs details').forEach(d => { d.hidden = d.dataset.t !== 'g'; });
/* universities: state filter, and the little chat that leads into it */
const uniCount = $('.ucount');
function showState(st) {
  let n = 0;
  $$('.unis li').forEach(li => { const on = st === 'all' || li.dataset.s === st; li.hidden = !on; if (on) n++; });
  if (uniCount) uniCount.textContent = st === 'all' ? `Showing all ${n} partner universities.` : `${n} partner universit${n === 1 ? 'y' : 'ies'} in ${st}.`;
}
$$('.utabs button').forEach(bt => bt.addEventListener('click', () => { $$('.utabs button').forEach(x => x.classList.toggle('on', x === bt)); showState(bt.dataset.s); }));
showState('all');
/* reels: play muted while on screen, pause when not; a thin bar shows progress */
$$('.reel').forEach(fig => {
  const v = fig.querySelector('video'), bar = fig.querySelector('.r-bar i');
  v.muted = true;
  v.addEventListener('timeupdate', () => { if (v.duration) bar.style.width = (v.currentTime / v.duration * 100).toFixed(1) + '%'; });
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !RM) v.play().catch(() => {}); else v.pause(); }), { threshold: .35 }).observe(fig);
});
const uchat = $('.uchat');
if (uchat) new IntersectionObserver((es, ob) => es.forEach(e => { if (e.isIntersecting) { uchat.classList.add('on'); ob.disconnect(); } }), { threshold: .4 }).observe(uchat);

/* ------------------------------------------------------------ boot */
async function boot() {
  const bar = $('#lgbar');
  const ph = window.NIAT_PHOTOS || {};
  await Promise.all(Object.entries(ph).map(([k, o]) => new Promise(res => { const im = new Image(); im.onload = im.onerror = () => { PHOTO[k] = im; res(); }; im.src = o.src; })));
  $$('img[data-photo]').forEach(im => { const o = ph[im.dataset.photo]; if (o) im.src = o.src; });
  await Promise.race([Promise.all([document.fonts.load(F(800, 40)), document.fonts.load(F(600, 40)), document.fonts.load(F(900, 40))]), new Promise(r => setTimeout(r, 1500))]);
  await People.load(f => { bar.style.width = (f * 80) + '%'; });
  [buildArrival, buildHall, buildClass, buildOffers, buildHack, buildFest].forEach(b => b());
  CH.forEach(makeBubbleEls); CH.forEach(makeVisEls);
  bar.style.width = '95%';
  resize();
  CH.forEach(ch => { ch.group.visible = true; ch.update(0, .016, 0); ch.people.forEach(x => x.update(.016)); applyLight(ch); const c = ch.cam(0); camera.position.copy(c.pos); camera.lookAt(c.tgt); renderer.compile(scene, camera); ch.group.visible = false; });
  litFor = null;
  let rzT = 0, rzW = innerWidth;
  addEventListener('resize', () => { clearTimeout(rzT); if (COARSE && innerWidth === rzW) rzT = setTimeout(resize, 180); else { rzW = innerWidth; resize(); } });
  $('#loader').classList.add('done');
  bar.style.width = '100%';
  window.__niat = { CH, camera };
  requestAnimationFrame(frame);
}
boot().catch(e => { console.error(e); $('.lg-txt').textContent = 'Could not load the 3D scene: ' + e.message; });
})();
