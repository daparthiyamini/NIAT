/* The campus: ground, paths, buildings for every stop, ambient life.
   buildWorld(scene) -> { stops: [{id, door, face, group, sign}], graph, colliders, update(t, dt, player) } */
(function () {
  const T = window.THREE;
  const C = {
    lawn: 0x16211f, lawnD: 0x1b2a27, path: 0x2a3140, plaza: 0x313a4c,
    brick: 0x4a2427, roof: 0x232838, stone: 0xb9b6b0, white: 0xd8d6d1, glass: 0x22344c,
    marigold: 0xf5b54a, ink: 0x10141f, maroon: 0xb4232a, wood: 0x4a3328, water: 0x0f2a40, blue: 0x2f6db5, leaf: 0x264a3a, leaf2: 0x2f5a46,
    edge: 0x8fa8ff, crimson: 0xe5484d, warm: 0xffcf8a, cyan: 0x4fd8ff
  };
  const mats = new Map();
  const M = (c, o) => {
    const k = c + (o ? JSON.stringify(o) : '');
    if (!mats.has(k)) {
      let m;
      if (o && o.basic) m = new T.MeshBasicMaterial({ color: c, transparent: !!o.add, opacity: o.opacity || 1, blending: o.add ? T.AdditiveBlending : T.NormalBlending, depthWrite: !o.add });
      else if (c === C.glass) m = new T.MeshStandardMaterial(Object.assign({ color: c, metalness: 0.7, roughness: 0.12, envMapIntensity: 1.6 }, o || {}));
      else m = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.78, metalness: 0.05, flatShading: true }, o || {}));
      mats.set(k, m);
    }
    return mats.get(k);
  };
  const BOX = new T.BoxGeometry(1, 1, 1);
  const BOX_EDGES = new T.EdgesGeometry(BOX);
  const LINE_MAT = new T.LineBasicMaterial({ color: 0x4fd8ff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false });
  const CYL = new T.CylinderGeometry(1, 1, 1, 12);
  function box(p, w, h, d, c, x, y, z, o) {
    const m = new T.Mesh(BOX, M(c, o)); m.scale.set(w, h, d); m.position.set(x, y + h / 2, z);
    m.castShadow = m.receiveShadow = true; p.add(m); return m;
  }
  function cyl(p, r, h, c, x, y, z, seg) {
    const m = new T.Mesh(seg ? new T.CylinderGeometry(r, r, h, seg) : CYL, M(c));
    if (!seg) m.scale.set(r, h, r);
    m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; p.add(m); return m;
  }
  function roofPrism(p, w, h, d, c, x, y, z) {
    const g = new T.CylinderGeometry(0.0001, 1, 1, 4, 1); g.rotateY(Math.PI / 4);
    const m = new T.Mesh(g, M(c)); m.scale.set(w * 0.72, h, d * 0.72); m.position.set(x, y + h / 2, z);
    m.castShadow = true; p.add(m); return m;
  }
  function windows(p, w, rows, cols, z, y0, dy, c, x0 = 0) {
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      const x = x0 - w / 2 + (i + 0.5) * (w / cols);
      box(p, w / cols * 0.55, dy * 0.5, 0.08, c || C.glass, x, y0 + r * dy, z);
    }
  }
  // curved rows of seats around (cx, cz), opening toward +z
  function arcSeats(p, cx, cz, r0, rows, span, gap, rise) {
    for (let r = 0; r < rows; r++) {
      const R = r0 + r * gap, h = 0.45 + r * rise, segs = Math.max(6, Math.round(R * span * 0.9));
      for (let k = 0; k < segs; k++) {
        const a = -span / 2 + (k + 0.5) * span / segs;
        const m = box(p, R * span / segs + 0.06, h, gap * 0.92, r % 2 ? C.stone : C.white, cx + Math.sin(a) * R, 0, cz + Math.cos(a) * R);
        m.rotation.y = a;
      }
    }
  }
  function canvasTex(w, h, draw) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d'); draw(ctx, w, h);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    t.userData = { cv, ctx }; return t;
  }
  function plane(p, w, h, tex, x, y, z, basic = true) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), basic ? new T.MeshBasicMaterial({ map: tex, transparent: true }) : new T.MeshLambertMaterial({ map: tex }));
    m.position.set(x, y, z); p.add(m); return m;
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  /* Wayfinding sign: a floating glass panel, crimson edge, stop number, name. */
  function signTex(num, name) {
    return canvasTex(640, 180, (c, w, h) => {
      rr(c, 4, 4, w - 8, h - 8, 22); c.fillStyle = 'rgba(12,16,28,0.86)'; c.fill();
      c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.22)'; c.stroke();
      c.fillStyle = '#E5484D'; rr(c, 4, 30, 8, h - 60, 4); c.fill();
      c.strokeStyle = '#F5B54A'; c.lineWidth = 4; c.beginPath(); c.arc(86, h / 2, 40, 0, 7); c.stroke();
      c.fillStyle = '#F5B54A'; c.font = '700 44px Geist, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(num), 86, h / 2 + 2);
      c.fillStyle = '#FFFFFF'; c.textAlign = 'left';
      let fs = 58; c.font = `650 ${fs}px Geist, sans-serif`;
      while (c.measureText(name).width > w - 180 && fs > 28) { fs -= 2; c.font = `650 ${fs}px Geist, sans-serif`; }
      c.fillText(name, 150, h / 2 + 3);
    });
  }
  const beamTex = (() => { const cv = document.createElement('canvas'); cv.width = 8; cv.height = 128; const c = cv.getContext('2d'); const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(229,72,77,0.9)'); g.addColorStop(1, 'rgba(229,72,77,0)'); c.fillStyle = g; c.fillRect(0, 0, 8, 128); const t = new T.CanvasTexture(cv); return t; })();
  function signPost(p, num, name, x, z) {
    const g = new T.Group(); g.position.set(x, 0, z); p.add(g);
    const board = plane(g, 4.6, 1.3, signTex(num, name), 0, 3.6, 0);
    board.material.depthWrite = false; board.material.depthTest = false; board.renderOrder = 5;
    const beam = new T.Mesh(new T.PlaneGeometry(0.06, 2.9), new T.MeshBasicMaterial({ map: beamTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    beam.position.set(0, 1.45, 0); beam.rotation.x = Math.PI; g.add(beam);
    g.userData.board = board; g.userData.glow = [x, 0.2, z, 0xe5484d, 1];
    return g;
  }

  /* Lit windows as one texture per facade: warm light behind dark glass. */
  function facadeTex(cols, rows, seed, lit = 0.55) {
    let r = seed || 3; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    return canvasTex(cols * 32, rows * 40, (c, w, h) => {
      c.fillStyle = '#121a29'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const on = rnd() < lit, k = rnd();
        c.fillStyle = on ? (k > 0.85 ? '#cfe1ff' : `rgba(255,${190 + (k * 40) | 0},${120 + (k * 50) | 0},${0.75 + k * 0.25})`) : '#1d2840';
        c.fillRect(x * 32 + 4, y * 40 + 5, 24, 30);
      }
    });
  }
  function facade(p, w, h, tex, x, y, z, ry) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex }));
    m.position.set(x, y, z); if (ry) m.rotation.y = ry; p.add(m); return m;
  }

  /* ---------- buildings (front faces +z, door at z = +front) ---------- */
  const B = {};
  // a strip of light; also leaves a soft glow
  function light(p, ctx, w, h, d, color, x, y, z, glow) {
    const m = box(p, w, h, d, color, x, y, z, { basic: true }); m.castShadow = false;
    if (glow !== false) ctx.glows.push([x, y + h / 2, z, color, glow || 1]);
    return m;
  }
  function label(text, o = {}) {
    const w = o.w || 512, h = o.h || 120;
    return canvasTex(w, h, (c) => {
      c.fillStyle = o.bg || '#0C101C'; c.fillRect(0, 0, w, h);
      if (o.edge) { c.fillStyle = o.edge; c.fillRect(0, h - 6, w, 6); }
      c.fillStyle = o.fg || '#FFFFFF'; c.font = `${o.weight || 650} ${o.size || 60}px Geist, sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 3);
    });
  }
  B.gate = (g, ctx) => {
    for (const s of [-1, 1]) {
      box(g, 1.4, 7.2, 1.4, C.roof, s * 4.4, 0, 0);
      light(g, ctx, 0.12, 6.4, 0.12, C.crimson, s * 4.4 - s * 0.72, 0.4, 0.72, 0.8);
    }
    box(g, 10.6, 1.2, 1.2, C.ink, 0, 6.2, 0);
    const t = label('NIAT', { w: 512, h: 96, size: 66, weight: 800, bg: '#0C101C' });
    plane(g, 5.2, 0.98, t, 0, 6.8, 0.62); plane(g, 5.2, 0.98, t, 0, 6.8, -0.62).rotation.y = Math.PI;
    light(g, ctx, 8.6, 0.06, 0.06, C.crimson, 0, 6.16, 0.62, 1.2);
    // low glass fence with a lit edge
    for (const s of [-1, 1]) {
      const f = box(g, 7, 1.1, 0.08, C.glass, s * 8.6, 0, 0); f.material = M(C.glass, { transparent: true, opacity: 0.55 });
      light(g, ctx, 7, 0.05, 0.1, C.edge, s * 8.6, 1.1, 0, false);
    }
    box(g, 2.4, 2.6, 2.4, C.stone, 7.2, 0, -2.8); box(g, 2.8, 0.25, 2.8, C.ink, 7.2, 2.6, -2.8);
    facade(g, 1.8, 1.2, facadeTex(3, 2, 11, 0.9), 7.2, 1.5, -1.58);
    ctx.r = 0;
  };
  B.goals = (g, ctx) => {
    box(g, 0.34, 6.2, 0.34, C.ink, 0, 0, 0);
    light(g, ctx, 0.08, 6, 0.08, C.warm, 0, 0.1, 0.2, 0.6);
    const arms = [['Paid internship', 0.5], ['Own business', -0.6], ['National contests', 2.4], ['Real problems', -2.1], ['Top tech job', 1.3]];
    arms.forEach(([txt, ang], i) => {
      const t = canvasTex(420, 90, (c, w, h) => {
        c.fillStyle = 'rgba(12,16,28,0.9)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w - 40, 0); c.lineTo(w, h / 2); c.lineTo(w - 40, h); c.lineTo(0, h); c.fill();
        c.strokeStyle = 'rgba(245,181,74,0.9)'; c.lineWidth = 3; c.stroke();
        c.fillStyle = '#fff'; c.font = '600 38px Geist, sans-serif'; c.textBaseline = 'middle'; c.fillText(txt, 20, h / 2 + 2);
      });
      const arm = new T.Group(); arm.position.y = 5.5 - i * 0.62; arm.rotation.y = ang; g.add(arm);
      const m = plane(arm, 2.7, 0.58, t, 1.5, 0, 0.02); m.material.side = T.DoubleSide;
    });
    const pl = new T.Mesh(new T.RingGeometry(1.2, 1.5, 32), M(C.warm, { basic: true, add: true, opacity: 0.55 })); pl.rotation.x = -Math.PI / 2; pl.position.y = 0.05; g.add(pl);
    ctx.r = 1.2;
  };
  B.achievers = (g, ctx) => {
    box(g, 13, 5.4, 7, C.stone, 0, 0, -1.4);
    facade(g, 11.4, 4.2, facadeTex(14, 4, 21, 0.75), 0, 2.5, 2.12);
    box(g, 15, 0.5, 10, C.white, 0, 5.4, -0.2);                   // cantilevered roof
    light(g, ctx, 14.6, 0.06, 0.06, C.warm, 0, 5.36, 4.75, 1.4);
    for (const x of [-6.6, 6.6]) box(g, 0.4, 5.4, 0.4, C.white, x, 0, 4.4);
    box(g, 15, 0.3, 4, C.plaza, 0, 0, 3.4);
    // trophy, slowly turning above the roof
    const tr = new T.Group(); tr.position.set(0, 6.1, -0.5); g.add(tr);
    const gold = { metalness: 0.9, roughness: 0.25, emissive: 0x3a2200 };
    cyl(tr, 0.5, 0.35, C.marigold, 0, 0, 0, 10); cyl(tr, 0.14, 0.9, C.marigold, 0, 0.35, 0, 8);
    const cup = new T.Mesh(new T.CylinderGeometry(0.95, 0.35, 1.3, 16), M(C.marigold, gold)); cup.position.y = 1.85; cup.castShadow = true; tr.add(cup);
    tr.traverse(o => { if (o.isMesh) o.material = M(C.marigold, gold); });
    ctx.glows.push([0, 7.6, -0.5, C.marigold, 2.2]);
    ctx.anim.push((t) => { tr.rotation.y = t * 0.6; });
    // lit portraits of NIATians on the facade
    ['aastha', 'vedant', 'vaibhavi', 'hacktober'].forEach((id, i) => {
      const src = window.NIAT_PHOTOS && NIAT_PHOTOS[id] && NIAT_PHOTOS[id].src; if (!src) return;
      const tex = new T.TextureLoader().load(src); tex.colorSpace = T.SRGBColorSpace;
      const x = -4.4 + i * 2.95;
      light(g, ctx, 1.66, 2.16, 0.04, C.warm, x, 1.62, 2.16, 0.5);
      plane(g, 1.5, 2, tex, x, 2.7, 2.2);
    });
    ctx.r = 7.5;
  };
  B.internships = (g, ctx) => {
    box(g, 7, 15.4, 7, C.glass, 0, 0, -1);
    const ft = facadeTex(8, 16, 5, 0.6), fs = facadeTex(8, 16, 9, 0.5);
    facade(g, 6.6, 14.6, ft, 0, 7.7, 2.52);
    facade(g, 6.6, 14.6, fs, 3.52, 7.7, -1, Math.PI / 2);
    facade(g, 6.6, 14.6, fs, -3.52, 7.7, -1, -Math.PI / 2);
    for (let y = 0.4; y < 15; y += 2.4) box(g, 7.16, 0.12, 7.16, C.white, 0, y, -1);
    box(g, 7.4, 0.5, 7.4, C.ink, 0, 15.4, -1);
    light(g, ctx, 7.5, 0.1, 0.1, C.crimson, 0, 15.9, 2.7, 1.6);
    box(g, 3.4, 3, 1.4, C.stone, 0, 0, 3.2);
    light(g, ctx, 2.2, 2.2, 0.05, C.warm, 0, 0, 3.92, 0.8);
    const t = label('200+', { w: 256, h: 120, size: 86, weight: 800, bg: '#0C101C', fg: '#F5B54A' });
    const s = plane(g, 3.6, 1.7, t, 0, 17.4, -1); s.material.side = T.DoubleSide;
    ctx.glows.push([0, 17.4, -1, C.marigold, 2.5]);
    const letters = [];
    for (let i = 0; i < 4; i++) { const l = box(g, 0.6, 0.8, 0.04, 0xffffff, 2 - i, 0, 3.8, { basic: true }); l.castShadow = false; letters.push(l); }
    ctx.anim.push((t) => letters.forEach((l, i) => { const k = (t * 0.25 + i / 4) % 1; l.position.y = 3 + k * 12; l.position.x = -1.5 + i + Math.sin(t + i) * 0.5; l.rotation.y = t * 2 + i; l.visible = k < 0.92; }));
    ctx.r = 5.5;
  };
  B.startups = (g, ctx) => {
    box(g, 10, 5.2, 7, C.brick, 0, 0, -1); box(g, 10.4, 0.4, 7.4, C.roof, 0, 5.2, -1);
    for (let i = 0; i < 3; i++) { const sk = box(g, 2.2, 0.5, 4.6, C.glass, -3.2 + i * 3.2, 5.5, -1.4); sk.rotation.z = 0.35; light(g, ctx, 1.6, 0.04, 4, 0xffb877, -3.2 + i * 3.2, 5.62, -1.4, false); }
    for (const x of [-5, 5]) box(g, 0.3, 5.2, 0.3, C.ink, x, 0, 2.5);
    light(g, ctx, 6, 3.4, 0.05, 0xffb877, 0, 0, 2.48, 1.6);           // warm light inside
    const door = box(g, 6.2, 1.9, 0.16, 0x2b303b, 0, 1.7, 2.62); door.userData.anim = true;
    const t = label('100+ startups', { w: 460, h: 110, size: 54, weight: 700, bg: '#0C101C', fg: '#F5B54A' });
    const neon = plane(g, 5, 1.2, t, 0, 4.4, 2.64);
    ctx.glows.push([0, 4.4, 2.8, C.marigold, 2]);
    box(g, 2, 0.8, 1, C.wood, -1.5, 0, 0.8); box(g, 2, 0.8, 1, C.wood, 1.6, 0, 0.6);
    ctx.anim.push((t) => { door.position.y = 1.7 + (Math.sin(t * 0.7) * 0.5 + 0.5) * 0.9; neon.material.opacity = Math.sin(t * 1.3) > 0.93 && Math.sin(t * 30) > 0 ? 0.4 : 1; });
    ctx.r = 6.5;
  };
  B.projects = (g, ctx) => {
    box(g, 11, 4.6, 8, C.stone, 0, 0, -1.5); box(g, 11.4, 0.4, 8.4, C.ink, 0, 4.6, -1.5);
    facade(g, 9.6, 2.6, facadeTex(14, 2, 31, 0.85), 0, 2.1, 2.52);
    light(g, ctx, 11.2, 0.06, 0.06, C.edge, 0, 4.58, 2.72, false);
    const dome = new T.Mesh(new T.SphereGeometry(2.6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(C.white, { metalness: 0.3, roughness: 0.35 })); dome.position.set(2.5, 5, -2); dome.castShadow = true; g.add(dome);
    const slit = light(g, ctx, 0.22, 2.4, 0.05, C.crimson, 2.5, 5.2, 0.42, 0.6); slit.rotation.x = -0.6;
    // rover with headlights
    const rover = new T.Group(); g.add(rover);
    box(rover, 1.1, 0.4, 1.5, C.marigold, 0, 0.3, 0); box(rover, 0.7, 0.3, 0.6, C.ink, 0, 0.7, -0.2);
    for (const [x, z] of [[-0.6, 0.5], [0.6, 0.5], [-0.6, -0.5], [0.6, -0.5]]) { const w = cyl(rover, 0.24, 0.18, C.ink, x, 0.24, z, 10); w.rotation.z = Math.PI / 2; w.position.y = 0.24; }
    for (const x of [-0.35, 0.35]) box(rover, 0.18, 0.1, 0.04, 0xffffff, x, 0.45, 0.76, { basic: true });
    const led = box(rover, 0.16, 0.16, 0.16, 0x22c55e, 0.3, 1, -0.2, { basic: true });
    const arm = new T.Group(); arm.position.set(-4.4, 0, 3.4); g.add(arm);
    cyl(arm, 0.5, 0.6, C.ink, 0, 0, 0, 12);
    const a1 = new T.Group(); a1.position.y = 0.6; arm.add(a1);
    box(a1, 0.3, 1.6, 0.3, C.white, 0, 0, 0);
    const a2 = new T.Group(); a2.position.y = 1.6; a1.add(a2);
    box(a2, 0.24, 1.2, 0.24, C.white, 0, 0, 0); box(a2, 0.5, 0.2, 0.3, C.ink, 0, 1.2, 0);
    box(a2, 0.12, 0.12, 0.12, C.crimson, 0, 1.35, 0.1, { basic: true });
    ctx.anim.push((t) => {
      const a = t * 0.7; rover.position.set(Math.cos(a) * 3.2 + 1.4, 0, Math.sin(a) * 1.4 + 4.2); rover.rotation.y = -a;
      led.visible = Math.sin(t * 8) > 0;
      arm.rotation.y = Math.sin(t * 0.8) * 1.2; a1.rotation.z = Math.sin(t * 1.1) * 0.5; a2.rotation.z = Math.sin(t * 1.7 + 1) * 0.9;
    });
    ctx.r = 7;
  };
  B.arena = (g, ctx) => {
    arcSeats(g, 0, -8, 3.6, 3, Math.PI * 0.7, 1.3, 0.35);
    box(g, 7, 4.4, 0.4, C.ink, 0, 2, -8.3);
    light(g, ctx, 7, 0.08, 0.1, C.crimson, 0, 6.4, -8.1, 1.4);
    const clock = canvasTex(512, 300, () => {});
    plane(g, 6.6, 3.9, clock, 0, 4.2, -8.08);
    ctx.glows.push([0, 4.2, -7.6, 0x6d8cff, 4]);
    const drawClock = (s) => {
      const { ctx: c, cv } = clock.userData; const w = cv.width, h = cv.height;
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0B1324'); gr.addColorStop(1, '#141C33'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#F5B54A'; c.font = '600 32px Geist, sans-serif'; c.textAlign = 'center'; c.fillText('24-hour hackathon', w / 2, 62);
      const hh = String(Math.floor(s / 3600)).padStart(2, '0'), mm = String(Math.floor(s / 60) % 60).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
      c.fillStyle = '#FFFFFF'; c.font = '700 108px Geist, sans-serif'; c.fillText(`${hh}:${mm}:${ss}`, w / 2, 186);
      c.fillStyle = '#8B97B5'; c.font = '500 28px Geist, sans-serif'; c.fillText('Time left to ship', w / 2, 248);
      clock.needsUpdate = true;
    };
    let last = -1;
    ctx.anim.push((t) => { const s = Math.max(0, 86400 - Math.floor(t * 37) % 86400); if (s !== last) { last = s; drawClock(s); } });
    box(g, 3, 0.9, 1.4, C.white, 0, 0, 1.4);
    for (const x of [-0.6, 0.7]) light(g, ctx, 0.8, 0.5, 0.05, 0x9fc0ff, x, 0.9, 1.3, 0.4);
    ctx.crowd.push({ at: [-0.9, 0, 0.4], face: 0, state: 'type' }, { at: [0.9, 0, 0.4], face: 0, state: 'type' }, { at: [0, 0, 2.6], face: Math.PI, state: 'idle' });
    for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; ctx.crowd.push({ at: [Math.sin(a) * 3.6, 0.45, -8 + Math.cos(a) * 3.6], face: a + Math.PI, state: 'cheer' }); }
    ctx.r = 7.5;
  };
  B.fest = (g, ctx) => {
    const ground = new T.Mesh(new T.CircleGeometry(7.5, 48), M(C.plaza)); ground.rotation.x = -Math.PI / 2; ground.position.y = 0.03; ground.receiveShadow = true; g.add(ground);
    const ringL = new T.Mesh(new T.RingGeometry(7.3, 7.5, 64), M(C.warm, { basic: true, add: true, opacity: 0.7 })); ringL.rotation.x = -Math.PI / 2; ringL.position.y = 0.05; g.add(ringL);
    box(g, 8, 1, 3.6, C.ink, 0, 0, -8);
    for (const x of [-3.8, 3.8]) box(g, 0.25, 4.6, 0.25, C.roof, x, 1, -9.6);
    box(g, 8, 0.3, 0.3, C.roof, 0, 5.5, -9.6);
    light(g, ctx, 7.4, 0.14, 0.14, C.crimson, 0, 5.3, -9.4, 1.6);
    for (const x of [-5, 5]) box(g, 1, 1.8, 1, C.ink, x, 0, -7.6);
    const bulbs = [];
    const poles = [[-7, -4], [7, -4], [7, 5], [-7, 5]];
    poles.forEach(([x, z]) => box(g, 0.14, 5, 0.14, C.ink, x, 0, z));
    const bulbGeo = new T.SphereGeometry(0.12, 6, 4);
    for (let k = 0; k < 4; k++) {
      const [x1, z1] = poles[k], [x2, z2] = poles[(k + 1) % 4];
      for (let i = 1; i < 14; i++) {
        const f = i / 14, sag = Math.sin(f * Math.PI) * 1.1;
        const col = (i + k) % 3 ? C.warm : C.crimson;
        const b = new T.Mesh(bulbGeo, M(col, { basic: true }));
        const x = x1 + (x2 - x1) * f, y = 4.8 - sag, z = z1 + (z2 - z1) * f;
        b.position.set(x, y, z); g.add(b); bulbs.push(b);
        if (i % 2) ctx.glows.push([x, y, z, col, 0.9]);
      }
    }
    ctx.anim.push((t) => bulbs.forEach((b, i) => { b.scale.setScalar(0.8 + (Math.sin(t * 3 + i * 0.7) * 0.5 + 0.5) * 0.5); }));
    const ring = new T.Group(); g.add(ring);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      ctx.crowd.push({ at: [Math.cos(a) * 3.4, 0, Math.sin(a) * 3.4], face: -a + Math.PI / 2 * (i % 2 ? 1 : -1), state: 'dance', sticks: true, parent: ring });
    }
    ctx.anim.push((t) => { ring.rotation.y = t * 0.25; });
    ctx.r = 0;
  };
  B.hostels = (g, ctx) => {
    for (const s of [-1, 1]) {
      const x = s * 4.2;
      box(g, 6.6, 8.6, 6, s < 0 ? C.stone : C.white, x, 0, -1);
      facade(g, 6, 7.6, facadeTex(6, 6, s < 0 ? 41 : 47, 0.65), x, 4.4, 2.02);
      for (let f = 0; f < 3; f++) box(g, 6.8, 0.14, 0.9, C.ink, x, 2.6 + f * 2.6, 2.4);
      box(g, 6.9, 0.4, 6.3, C.ink, x, 8.6, -1);
      light(g, ctx, 6.9, 0.06, 0.06, C.warm, x, 8.98, 2.15, 0.9);
    }
    ctx.crowd.push({ at: [-6, 0, 5.5], face: 0.6, state: 'idle' }, { at: [5.5, 0, 6], face: -2.2, state: 'wave' });
    ctx.r = 8;
  };
  B.studios = (g, ctx) => {
    const names = ['Decode', 'Develop', 'Architect', 'Launch'];
    names.forEach((n, i) => {
      const w = 11 - i * 2.2, d = 7 - i * 0.8, z = -1 - i * 0.4, y = i * 2.6;
      box(g, w, 2.6, d, C.glass, 0, y, z);
      facade(g, w - 0.4, 2.1, facadeTex(Math.round(w * 1.4), 2, 51 + i, 0.55 + i * 0.1), 0, y + 1.3, z + d / 2 + 0.02);
      box(g, w + 0.2, 0.12, d + 0.2, C.white, 0, y + 2.5, z);
      light(g, ctx, w + 0.2, 0.05, 0.05, i === 3 ? C.crimson : C.edge, 0, y + 2.62, z + d / 2 + 0.1, i === 3 ? 1.2 : false);
      const t = label(`${i + 1}  ${n}`, { w: 340, h: 80, size: 42, weight: 650, bg: '#0C101C', edge: i === 3 ? '#E5484D' : '#F5B54A' });
      plane(g, 2.6, 0.62, t, 0, y + 1.3, z + d / 2 + 0.06);
    });
    ctx.r = 6.5;
  };
  B.voices = (g, ctx) => {
    arcSeats(g, 0, -5, 3.4, 4, Math.PI * 0.75, 1.1, 0.3);
    box(g, 7.6, 4.8, 0.4, C.ink, 0, 0.5, -5.1);
    light(g, ctx, 7.6, 0.06, 0.06, C.edge, 0, 5.3, -4.88, false);
    ctx.glows.push([0, 3, -4.4, 0x9fb6ff, 4.5]);
    ctx.screen = { at: [0, 3.0, -4.88], w: 7, h: 4 };
    ctx.r = 6.5;
  };
  B.unis = (g, ctx) => {
    box(g, 10.4, 0.3, 7.6, C.white, 0, 4.4, -0.5);
    light(g, ctx, 10.4, 0.05, 0.05, C.warm, 0, 4.36, 3.32, 1);
    for (const [x, z] of [[-4.6, -3.8], [4.6, -3.8], [-4.6, 2.8], [4.6, 2.8]]) box(g, 0.24, 4.4, 0.24, C.ink, x, 0, z);
    const back = box(g, 9.2, 4.4, 0.1, C.glass, 0, 0, -4); back.material = M(C.glass, { transparent: true, opacity: 0.7 });
    // holographic map table
    const tbl = new T.Group(); tbl.position.set(0, 1, -0.6); tbl.rotation.x = -0.45; g.add(tbl);
    box(tbl, 6, 0.2, 4, C.ink, 0, -0.1, 0);
    const mapT = canvasTex(256, 192, (c, w, h) => {
      c.fillStyle = '#0A1020'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(143,168,255,.15)'; for (let x = 0; x < w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      c.fillStyle = 'rgba(143,168,255,.22)'; c.strokeStyle = 'rgba(143,168,255,.8)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(118, 10); c.lineTo(160, 40); c.lineTo(200, 60); c.lineTo(170, 90); c.lineTo(150, 130); c.lineTo(128, 182); c.lineTo(104, 140); c.lineTo(80, 96); c.lineTo(56, 80); c.lineTo(84, 52); c.lineTo(96, 24); c.closePath(); c.fill(); c.stroke();
    });
    const mp = plane(tbl, 5.6, 3.6, mapT, 0, 0.02, 0); mp.rotation.x = -Math.PI / 2;
    const pins = [];
    const pts = [[0.2, -1.3], [-.2, -1.1], [0, -.9], [.4, -.6], [-.6, -.2], [-.4, .1], [.3, .2], [.6, .5], [.1, .7], [-.2, 1], [.2, 1.3], [-.9, 0], [.9, .1], [-.7, .6], [.7, .9], [0, 0], [-.3, .5]];
    const pinGeo = new T.CylinderGeometry(0.035, 0.035, 0.7, 4); pinGeo.translate(0, 0.35, 0);
    const dotGeo = new T.SphereGeometry(0.09, 8, 6);
    pts.forEach(([x, z], i) => {
      const col = i % 3 ? C.crimson : C.marigold;
      const p = new T.Mesh(pinGeo, M(col, { basic: true, add: true, opacity: 0.6 })); p.position.set(x * 2, 0, z * 1.3); tbl.add(p);
      const d = new T.Mesh(dotGeo, M(col, { basic: true })); d.position.y = 0.7; p.add(d); pins.push(p);
    });
    ctx.glows.push([0, 1.4, -0.6, 0x6d8cff, 4.5]);
    ctx.anim.push((t) => pins.forEach((p, i) => { p.scale.y = 0.7 + Math.abs(Math.sin(t * 1.5 + i)) * 0.6; }));
    ctx.r = 6;
  };
  B.trust = (g, ctx) => {
    box(g, 12, 0.8, 7, C.white, 0, 0, -1);
    box(g, 10, 5, 4.6, C.stone, 0, 0.8, -1.8);
    facade(g, 8.6, 3.8, facadeTex(10, 3, 61, 0.8), 0, 3, 0.52);
    for (let i = 0; i < 6; i++) box(g, 0.4, 5, 0.4, C.white, -4.5 + i * 1.8, 0.8, 1.7);
    box(g, 11.4, 0.6, 6.4, C.white, 0, 5.8, -1);
    light(g, ctx, 11.4, 0.06, 0.06, C.warm, 0, 5.76, 2.22, 1.2);
    box(g, 0.14, 7, 0.14, C.ink, 7, 0, 2);
    const flagT = label('NIAT', { w: 200, h: 120, size: 50, weight: 800, bg: '#B4232A' });
    const fg = new T.PlaneGeometry(1.8, 1.1, 8, 1); fg.translate(0.9, 0, 0);
    const flag = new T.Mesh(fg, new T.MeshStandardMaterial({ map: flagT, side: T.DoubleSide, roughness: 0.8 })); flag.position.set(7.07, 6.3, 2); g.add(flag);
    const base = fg.attributes.position.array.slice();
    ctx.anim.push((t) => { const a = fg.attributes.position; for (let i = 0; i < a.count; i++) { const x = base[i * 3]; a.array[i * 3 + 2] = Math.sin(x * 3 - t * 5) * 0.12 * x; } a.needsUpdate = true; });
    ctx.r = 7;
  };
  B.nxtwave = (g, ctx) => {
    const pond = new T.Mesh(new T.CircleGeometry(8, 48), M(C.water, { metalness: 0.6, roughness: 0.08 })); pond.rotation.x = -Math.PI / 2; pond.position.set(0, 0.04, -3); g.add(pond);
    const pr = new T.Mesh(new T.RingGeometry(7.85, 8, 64), M(C.edge, { basic: true, add: true, opacity: 0.5 })); pr.rotation.x = -Math.PI / 2; pr.position.set(0, 0.06, -3); g.add(pr);
    cyl(g, 4.4, 0.5, C.lawnD, 0, -0.2, -4, 24);
    box(g, 2.2, 0.25, 5.5, C.stone, 0, 0.05, 2.6);
    for (const s of [-1, 1]) light(g, ctx, 0.05, 0.05, 5.5, C.edge, s * 1.1, 0.32, 2.6, false);
    box(g, 5, 3.2, 4, C.glass, 0, 0.3, -4.4);
    facade(g, 4.6, 2.4, facadeTex(6, 2, 71, 0.9), 0, 1.8, -2.38);
    const roof = new T.Mesh(new T.CylinderGeometry(3.4, 3.4, 0.35, 6), M(C.white)); roof.position.set(0, 3.7, -4.4); roof.castShadow = true; g.add(roof);
    light(g, ctx, 4, 0.06, 0.06, C.blue, 0, 3.55, -1.6, 1.4);
    const t = label('NxtWave', { w: 320, h: 90, size: 44, weight: 700, bg: '#2F6DB5' });
    plane(g, 2.6, 0.73, t, 0, 4.5, -2.4);
    ctx.r = 0; ctx.colliders = [{ x: 0, z: -4.4, r: 3.3 }, { x: -5.2, z: -2.4, r: 3 }, { x: 5.2, z: -2.4, r: 3 }];
  };
  B.admissions = (g, ctx) => {
    box(g, 9, 4.6, 6, C.glass, 0, 0, -1);
    facade(g, 8.6, 4.2, facadeTex(12, 3, 81, 0.95), 0, 2.2, 2.02);
    box(g, 9.4, 0.4, 6.4, C.white, 0, 4.6, -1);
    box(g, 4, 0.2, 2, C.maroon, 0, 3.2, 2.9);
    light(g, ctx, 4, 0.05, 0.05, C.warm, 0, 3.15, 3.9, 1.4);
    const t = label('Apply for NAT 2027', { w: 520, h: 120, size: 52, weight: 700, bg: '#B4232A' });
    const banner = plane(g, 6, 1.4, t, 0, 6, -0.8);
    ctx.glows.push([0, 6, -0.6, C.crimson, 3]);
    for (const x of [-3, 3]) box(g, 0.14, 1.6, 0.14, C.ink, x, 5, -0.9);
    ctx.anim.push((tt) => { banner.position.y = 6 + Math.sin(tt * 2) * 0.06; });
    ctx.crowd.push({ at: [-2.6, 0, 3.4], face: Math.PI * 0.85, state: 'idle' }, { at: [2.8, 0, 3.6], face: -Math.PI * 0.8, state: 'wave' });
    ctx.r = 5.5;
  };

  /* ---------- layout ---------- */
  const RX = 58, RZ = 46;
  const rad = (a) => 1 + 0.06 * Math.sin(3 * a + 1);
  const ringPt = (a) => new T.Vector3(RX * rad(a) * Math.sin(a), 0, RZ * rad(a) * Math.cos(a));

  window.buildWorld = function (scene, stopsData, opts) {
    const anim = [], colliders = [], pickables = [], crowd = [], glows = [];
    const world = new T.Group(); scene.add(world);

    // ground
    // a fine survey grid on dark ground
    const gridT = canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = '#141d1f'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(143,168,255,0.10)'; c.fillRect(0, 0, w, 2); c.fillRect(0, 0, 2, h);
      c.fillStyle = 'rgba(143,168,255,0.05)'; c.fillRect(0, h / 2, w, 1); c.fillRect(w / 2, 0, 1, h);
    });
    gridT.wrapS = gridT.wrapT = T.RepeatWrapping; gridT.repeat.set(150, 150);
    const ground = new T.Mesh(new T.CircleGeometry(600, 64), new T.MeshStandardMaterial({ map: gridT, roughness: 0.92 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; world.add(ground);
    const inner = new T.Mesh(new T.CircleGeometry(1, 48), M(C.lawnD)); inner.rotation.x = -Math.PI / 2; inner.scale.set(RX * 0.62, RZ * 0.6, 1); inner.position.y = 0.01; inner.receiveShadow = true; world.add(inner);

    // path graph: ring + entry spur
    const N = 320, nodes = [], adj = [];
    for (let i = 0; i < N; i++) nodes.push(ringPt(i / N * Math.PI * 2));
    for (let i = 0; i < N; i++) adj.push([(i + 1) % N, (i - 1 + N) % N]);
    const junction = 0, spurEnd = new T.Vector3(0, 0, 76);
    const sp0 = nodes[junction].z, spurN = 18; let prev = junction;
    for (let k = 1; k <= spurN; k++) {
      const z = sp0 + (spurEnd.z - sp0) * k / spurN; nodes.push(new T.Vector3(0, 0, z)); adj.push([prev]); adj[prev].push(nodes.length - 1); prev = nodes.length - 1;
    }
    // ribbons
    const ribbon = (pts, width, closed, color, y, mat) => {
      const pos = [], idx = [], uv = []; let run = 0;
      for (let i = 0; i < pts.length; i++) {
        if (i) run += pts[i].distanceTo(pts[i - 1]); uv.push(run / 6, 0, run / 6, 1);
        const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
        const dir = closed || (i > 0 && i < pts.length - 1) ? b.clone().sub(a) : (i === 0 ? pts[1].clone().sub(pts[0]) : pts[i].clone().sub(pts[i - 1]));
        dir.y = 0; dir.normalize(); const n = new T.Vector3(-dir.z, 0, dir.x).multiplyScalar(width / 2);
        pos.push(pts[i].x + n.x, y, pts[i].z + n.z, pts[i].x - n.x, y, pts[i].z - n.z);
      }
      const L = closed ? pts.length : pts.length - 1;
      for (let i = 0; i < L; i++) { const j = (i + 1) % pts.length; idx.push(i * 2, j * 2, i * 2 + 1, i * 2 + 1, j * 2, j * 2 + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, mat || M(color)); m.receiveShadow = !mat; if (!mat) m.material.side = T.DoubleSide; world.add(m); return m;
    };
    const offsetPts = (pts, d, closed) => pts.map((p, i) => {
      const a = pts[closed ? (i - 1 + pts.length) % pts.length : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % pts.length : Math.min(pts.length - 1, i + 1)];
      const dir = b.clone().sub(a).normalize(); return p.clone().add(new T.Vector3(-dir.z, 0, dir.x).multiplyScalar(d));
    });
    // edge lines carry packets of light, like data along a bus
    const packetT = canvasTex(256, 4, (c, w, h) => {
      c.fillStyle = 'rgba(143,168,255,0.35)'; c.fillRect(0, 0, w, h);
      const g = c.createLinearGradient(150, 0, 256, 0); g.addColorStop(0, 'rgba(79,216,255,0)'); g.addColorStop(0.85, 'rgba(79,216,255,1)'); g.addColorStop(1, 'rgba(230,250,255,1)');
      c.fillStyle = g; c.fillRect(150, 0, 106, h);
    });
    packetT.wrapS = T.RepeatWrapping;
    const edgeMat = new T.MeshBasicMaterial({ map: packetT, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    const packetB = packetT.clone(); packetB.needsUpdate = true;
    const edgeMatB = edgeMat.clone(); edgeMatB.map = packetB;
    anim.push((t) => { packetT.offset.x = -t * 0.9; packetB.offset.x = t * 0.6; });
    const ring = nodes.slice(0, N), spurPts = [nodes[junction]].concat(nodes.slice(N));
    ribbon(ring, 4.6, true, C.path, 0.03);
    ribbon(spurPts, 4.6, false, C.path, 0.03);
    ribbon(offsetPts(ring, -2.2, true), 0.1, true, 0, 0.05, edgeMat); ribbon(offsetPts(ring, 2.2, true), 0.1, true, 0, 0.05, edgeMatB);
    for (const d of [-2.2, 2.2]) { const sp = offsetPts(spurPts, d, false); ribbon(sp.slice(3), 0.1, false, 0, 0.05, edgeMat); }

    // the central lawn is a circuit board: traces, vias and chips, faintly lit
    const pcb = canvasTex(1024, 1024, (c, w, h) => {
      let r = 17; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
      c.clearRect(0, 0, w, h); c.lineCap = 'round'; c.lineJoin = 'round';
      for (let k = 0; k < 140; k++) {
        let x = Math.round(rnd() * 32) * 32, y = Math.round(rnd() * 32) * 32;
        c.strokeStyle = rnd() > 0.85 ? 'rgba(245,181,74,0.55)' : 'rgba(79,216,255,0.42)'; c.lineWidth = rnd() > 0.7 ? 3 : 1.6;
        c.beginPath(); c.moveTo(x, y);
        for (let s2 = 0; s2 < 4; s2++) {
          const dir = Math.floor(rnd() * 8), L = 32 * (1 + Math.floor(rnd() * 4));
          const dx = [1, 1, 0, -1, -1, -1, 0, 1][dir], dy = [0, 1, 1, 1, 0, -1, -1, -1][dir];
          x += dx * L; y += dy * L; c.lineTo(x, y);
        }
        c.stroke();
        c.fillStyle = c.strokeStyle; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill();
      }
      for (let k = 0; k < 10; k++) { const x = 64 + rnd() * (w - 160), y = 64 + rnd() * (h - 160), s2 = 40 + rnd() * 50; c.strokeStyle = 'rgba(79,216,255,0.5)'; c.lineWidth = 2; c.strokeRect(x, y, s2, s2); c.fillStyle = 'rgba(79,216,255,0.07)'; c.fillRect(x, y, s2, s2); }
    });
    const pcbM = new T.Mesh(new T.CircleGeometry(1, 64), new T.MeshBasicMaterial({ map: pcb, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    pcbM.rotation.x = -Math.PI / 2; pcbM.scale.set(RX * 0.62, RZ * 0.6, 1); pcbM.position.y = 0.02; world.add(pcbM);
    anim.push((t) => { pcbM.material.opacity = 0.75 + Math.sin(t * 0.8) * 0.25; });

    // radar ping from the clock tower, sweeping across the campus
    const pingM = new T.Mesh(new T.RingGeometry(0.97, 1, 96), new T.MeshBasicMaterial({ color: C.cyan, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    pingM.rotation.x = -Math.PI / 2; pingM.position.y = 0.08; world.add(pingM);
    anim.push((t) => { const k = (t / 7) % 1; pingM.scale.setScalar(4 + k * 95); pingM.material.opacity = (1 - k) * 0.6; });

    // stops
    const stops = [];
    const ringIdx = [];
    stopsData.forEach((s, i) => {
      let door, n, at;
      if (s.id === 'gate') {
        door = new T.Vector3(0, 0, 63); n = new T.Vector3(0, 0, -1); at = new T.Vector3(0, 0, 58);
      } else {
        const k = i - 1, a = k / (stopsData.length - 1) * Math.PI * 2;
        const ni = Math.round(a / (Math.PI * 2) * N) % N; ringIdx.push(ni);
        door = nodes[ni].clone();
        n = new T.Vector3(door.x / (RX * RX), 0, door.z / (RZ * RZ)).normalize();
        if (n.z > 0.35) n.negate();
        if (s.id === 'goals') { n = new T.Vector3(0, 0, -1); }
        const depth = { goals: 4, fest: 9, nxtwave: 9, arena: 6, voices: 4.5, hostels: 6.5 }[s.id] || 7;
        at = door.clone().addScaledVector(n, depth);
      }
      const g = new T.Group(); g.position.copy(at); g.rotation.y = Math.atan2(-n.x, -n.z); world.add(g);
      const ctx = { anim: [], crowd: [], r: 6, glows: [] };
      (B[s.id] || B.goals)(g, ctx);
      g.updateMatrixWorld(true);
      // blueprint outlines: one line draw per building
      const inv = new T.Matrix4().copy(g.matrixWorld).invert(), segs = [], ep = BOX_EDGES.attributes.position, v = new T.Vector3(), mm = new T.Matrix4();
      g.children.forEach(o => {
        if (!o.isMesh || o.geometry !== BOX || o.userData.anim || o.material.isMeshBasicMaterial) return;
        if (Math.max(o.scale.x, o.scale.y, o.scale.z) < 2) return;
        mm.multiplyMatrices(inv, o.matrixWorld);
        for (let k = 0; k < ep.count; k++) { v.fromBufferAttribute(ep, k).applyMatrix4(mm); segs.push(v.x, v.y, v.z); }
      });
      if (segs.length) {
        const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(segs, 3));
        g.add(new T.LineSegments(lg, LINE_MAT));
      }
      ctx.glows.forEach(([x, y, z, c, sz]) => glows.push([new T.Vector3(x, y, z).applyMatrix4(g.matrixWorld), c, sz]));
      ctx.anim.forEach(f => anim.push(f));
      ctx.crowd.forEach(c => crowd.push(Object.assign({ group: c.parent || g }, c)));
      if (ctx.r) colliders.push({ x: at.x, z: at.z, r: ctx.r, id: s.id });
      if (ctx.colliders) ctx.colliders.forEach(c => { const v = new T.Vector3(c.x, 0, c.z).applyEuler(g.rotation).add(at); colliders.push({ x: v.x, z: v.z, r: c.r, id: s.id }); });
      g.traverse(o => { if (o.isMesh) o.userData.stop = s.id; });
      pickables.push(g);
      // sign beside the door, always facing the camera (south)
      const t = new T.Vector3(-n.z, 0, n.x);
      const sp = s.id === 'gate' ? new T.Vector3(-6.4, 0, 64.5) : door.clone().addScaledVector(n, 2.6).addScaledVector(t, 4.2);
      const sign = signPost(world, i + 1, s.name, sp.x, sp.z);
      sign.traverse(o => { if (o.isMesh) o.userData.stop = s.id; });
      pickables.push(sign);
      glows.push([new T.Vector3(sp.x, 0.3, sp.z), C.crimson, 1.1]);
      const board = sign.userData.board, ph = i * 0.7;
      anim.push((t) => { board.position.y = 3.6 + Math.sin(t * 1.4 + ph) * 0.08; });
      // glowing door mat
      const mat = new T.Mesh(new T.RingGeometry(1.1, 1.3, 40), new T.MeshBasicMaterial({ color: C.marigold, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false }));
      glows.push([door.clone().setY(0.25), C.marigold, 1.6]);
      mat.rotation.x = -Math.PI / 2; mat.position.copy(door).setY(0.06); world.add(mat);
      if (ctx.screen) {
        const sc = ctx.screen; const p = new T.Vector3(...sc.at).applyEuler(g.rotation).add(at);
        stops.screen = { pos: p, w: sc.w, h: sc.h, rotY: g.rotation.y, group: g, local: sc.at };
      }
      stops.push({ id: s.id, i, door, normal: n, face: Math.atan2(n.x, n.z), group: g, mat, sign, ctx });
      // nearest graph node for the door
      let best = 0, bd = 1e9; nodes.forEach((v, j) => { const d = v.distanceToSquared(door); if (d < bd) { bd = d; best = j; } });
      stops[stops.length - 1].node = best;
    });

    // central clock tower: a slim graphite spire with light seams and a glowing face
    const tower = new T.Group(); world.add(tower);
    box(tower, 2.8, 15, 2.8, C.roof, 0, 0, 0);
    for (const [x, z] of [[-1.42, 1.42], [1.42, 1.42], [-1.42, -1.42], [1.42, -1.42]]) { const m = box(tower, 0.07, 14.4, 0.07, C.crimson, x, 0.3, z, { basic: true }); m.castShadow = false; }
    box(tower, 3.2, 0.3, 3.2, C.white, 0, 15, 0);
    const clockT = canvasTex(256, 256, (c) => {
      c.fillStyle = '#0C101C'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill();
      c.strokeStyle = '#F5B54A'; c.lineWidth = 5; c.beginPath(); c.arc(128, 128, 112, 0, 7); c.stroke();
      c.fillStyle = '#ffffff'; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; c.fillRect(128 + Math.sin(a) * 92 - 3, 128 - Math.cos(a) * 92 - 3, 6, 6); }
    });
    for (let k = 0; k < 4; k++) { const f = plane(tower, 2.2, 2.2, clockT, 0, 11.6, 0); f.position.set(Math.sin(k * Math.PI / 2) * 1.42, 11.6, Math.cos(k * Math.PI / 2) * 1.42); f.rotation.y = k * Math.PI / 2; }
    const hands = new T.Group(); hands.position.set(0, 11.6, 1.46); tower.add(hands);
    const hg = new T.Group(); hands.add(hg); const mg = new T.Group(); mg.position.z = 0.02; hands.add(mg);
    box(hg, 0.1, 0.6, 0.03, 0xffffff, 0, 0, 0, { basic: true }); box(mg, 0.06, 0.85, 0.03, C.marigold, 0, 0, 0, { basic: true });
    anim.push((t) => { mg.rotation.z = -t * 0.5; hg.rotation.z = -t * 0.04; });
    glows.push([new T.Vector3(0, 15.6, 0), C.crimson, 3]);
    colliders.push({ x: 0, z: 0, r: 2.6 });
    // a ring of light bollards round the tower
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, x = Math.cos(a) * 5.5, z = Math.sin(a) * 5.5; box(world, 0.22, 0.7, 0.22, C.ink, x, 0, z); box(world, 0.16, 0.08, 0.16, C.warm, x, 0.7, z, { basic: true }); glows.push([new T.Vector3(x, 0.8, z), C.warm, 0.9]); }

    // trees (instanced), lamps (instanced)
    const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const trees = [];
    const near = (x, z, r) => {
      for (const c of colliders) if (Math.hypot(c.x - x, c.z - z) < c.r + r) return true;
      for (const s of stops) if (Math.hypot(s.door.x - x, s.door.z - z) < 7) return true;
      for (const s of stops) if (Math.hypot(s.group.position.x - x, s.group.position.z - z) < 10) return true;
      for (let j = 0; j < nodes.length; j += 3) if (Math.hypot(nodes[j].x - x, nodes[j].z - z) < 4.5) return true;
      if (Math.abs(x) < 14 && z > 50 && z < 80) return true;
      return false;
    };
    for (let k = 0; k < 900 && trees.length < 150; k++) {
      const a = rnd() * Math.PI * 2, r = 12 + rnd() * 110;
      const x = Math.cos(a) * r * 1.1, z = Math.sin(a) * r;
      if (Math.hypot(x, z) < 9 || near(x, z, 2.2)) continue;
      trees.push([x, z, 0.8 + rnd() * 0.7]);
    }
    const trunkG = new T.CylinderGeometry(0.22, 0.3, 1.6, 6); trunkG.translate(0, 0.8, 0);
    const leafG = new T.IcosahedronGeometry(1.4, 0); leafG.translate(0, 2.8, 0);
    const trunks = new T.InstancedMesh(trunkG, M(C.wood), trees.length);
    const leaves = new T.InstancedMesh(leafG, M(C.leaf), trees.length);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3();
    trees.forEach(([x, z, s], i) => {
      q.setFromAxisAngle(new T.Vector3(0, 1, 0), rnd() * 6); sc.set(s, s * (0.9 + rnd() * 0.4), s);
      m4.compose(new T.Vector3(x, 0, z), q, sc); trunks.setMatrixAt(i, m4); leaves.setMatrixAt(i, m4);
      leaves.setColorAt(i, new T.Color(rnd() > 0.5 ? C.leaf : C.leaf2));
      if (Math.hypot(x, z) < 90) colliders.push({ x, z, r: 0.7 * s });
    });
    trunks.castShadow = leaves.castShadow = true; leaves.receiveShadow = true;
    world.add(trunks, leaves);
    const lampPts = [];
    for (let i = 0; i < N; i += 16) { const a = nodes[i], b = nodes[(i + 1) % N]; const d = b.clone().sub(a).normalize(); lampPts.push(a.clone().add(new T.Vector3(-d.z, 0, d.x).multiplyScalar(3.1))); }
    const poleG = new T.CylinderGeometry(0.08, 0.1, 3.2, 6); poleG.translate(0, 1.6, 0);
    const headG = new T.BoxGeometry(0.5, 0.1, 0.5); headG.translate(0, 3.25, 0);
    const poles = new T.InstancedMesh(poleG, M(C.ink), lampPts.length), heads = new T.InstancedMesh(headG, new T.MeshBasicMaterial({ color: 0xffe2b0 }), lampPts.length);
    lampPts.forEach((p, i) => { m4.makeTranslation(p.x, 0, p.z); poles.setMatrixAt(i, m4); heads.setMatrixAt(i, m4); glows.push([new T.Vector3(p.x, 3.15, p.z), C.warm, 2.2]); glows.push([new T.Vector3(p.x, 0.1, p.z), C.warm, 3.2]); });
    poles.castShadow = true; world.add(poles, heads);

    // benches near some doors
    stops.forEach((s, i) => { if (i % 3 !== 1) return; const t = new T.Vector3(-s.normal.z, 0, s.normal.x); const p = s.door.clone().addScaledVector(t, -4).addScaledVector(s.normal, 2.8); const b = new T.Group(); b.position.copy(p); b.rotation.y = Math.atan2(-s.normal.x, -s.normal.z) + Math.PI; world.add(b); box(b, 2, 0.12, 0.6, C.wood, 0, 0.5, 0); box(b, 2, 0.5, 0.1, C.wood, 0, 0.62, -0.28); box(b, 0.1, 0.5, 0.5, C.ink, -0.85, 0, 0); box(b, 0.1, 0.5, 0.5, C.ink, 0.85, 0, 0); });

    // a camera drone circling the campus, blinking
    const drone = new T.Group(); world.add(drone);
    box(drone, 0.9, 0.22, 0.9, C.ink, 0, 0, 0);
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { const r = cyl(drone, 0.34, 0.03, 0x8b97b5, x, 0.24, z, 12); r.castShadow = false; }
    const dRed = box(drone, 0.12, 0.08, 0.12, 0xff3b3b, -0.5, -0.08, 0.5, { basic: true }), dWhite = box(drone, 0.12, 0.08, 0.12, 0xffffff, 0.5, -0.08, 0.5, { basic: true });
    anim.push((t) => { const a = t * 0.12; drone.position.set(Math.sin(a) * 44, 19 + Math.sin(t * 0.7), Math.cos(a) * 36); drone.rotation.y = a + Math.PI / 2; dRed.visible = Math.sin(t * 6) > 0.6; dWhite.visible = Math.sin(t * 6 + 2) > 0.8; });

    // soft glows for every light: one draw call
    const glowMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { scale: { value: 400 } },
      vertexShader: 'attribute float size; attribute vec3 color; varying vec3 vC; uniform float scale; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.2); gl_FragColor = vec4(vC * a * 0.55, 1.0); }'
    });
    const mkPoints = (list, mat) => {
      const pos = new Float32Array(list.length * 3), col = new Float32Array(list.length * 3), size = new Float32Array(list.length), c = new T.Color();
      list.forEach(([v, cc, s], i) => { pos.set([v.x, v.y, v.z], i * 3); c.set(cc); col.set([c.r, c.g, c.b], i * 3); size[i] = s; });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('size', new T.BufferAttribute(size, 1));
      const p = new T.Points(g, mat); p.frustumCulled = false; world.add(p); return p;
    };
    const glowPts = mkPoints(glows, glowMat);

    // floating light motes, drifting up
    const motes = []; for (let i = 0; i < 260; i++) motes.push([new T.Vector3((rnd() - 0.5) * 150, 1.5 + rnd() * 9, (rnd() - 0.5) * 130), rnd() > 0.92 ? C.crimson : rnd() > 0.5 ? C.cyan : C.warm, 0.1 + rnd() * 0.14]);
    const motePts = mkPoints(motes, glowMat.clone());
    const mp = motePts.geometry.attributes.position;
    anim.push((t, dt) => { for (let i = 0; i < mp.count; i++) { let y = mp.array[i * 3 + 1] + dt * (0.25 + (i % 7) * 0.05); if (y > 10.5) y = 1.5; mp.array[i * 3 + 1] = y; mp.array[i * 3] += Math.sin(t * 0.5 + i) * dt * 0.1; } mp.needsUpdate = true; });

    // the route you're walking: a light trail along the path ahead
    const trailT = canvasTex(64, 16, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(245,181,74,0)'); g.addColorStop(0.7, 'rgba(245,181,74,0.95)'); g.addColorStop(1, 'rgba(255,240,210,1)'); c.fillStyle = g; c.fillRect(0, 4, w, 8); });
    trailT.wrapS = T.RepeatWrapping;
    const trailMat = new T.MeshBasicMaterial({ map: trailT, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    let trail = null;
    const route = {
      set(pts) {
        this.clear(); if (pts.length < 2) return;
        const pos = [], uv = [], idx = []; let L = 0;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
          const d = b.clone().sub(a); d.y = 0; d.normalize(); const n = new T.Vector3(-d.z, 0, d.x).multiplyScalar(0.55);
          if (i) L += pts[i].distanceTo(pts[i - 1]);
          pos.push(pts[i].x + n.x, 0.07, pts[i].z + n.z, pts[i].x - n.x, 0.07, pts[i].z - n.z);
          uv.push(L / 4, 1, L / 4, 0);
          if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
        trail = new T.Mesh(g, trailMat); trail.renderOrder = 2; world.add(trail);
      },
      clear() { if (trail) { world.remove(trail); trail.geometry.dispose(); trail = null; } }
    };
    anim.push((t) => { trailT.offset.x = -t * 1.6; });

    // hologram beacon over the stop you're standing at
    const beamT = canvasTex(64, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, h, 0, 0); g.addColorStop(0, 'rgba(79,216,255,0.55)'); g.addColorStop(1, 'rgba(79,216,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(200,245,255,0.35)'; for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 2);
    });
    beamT.wrapT = T.RepeatWrapping;
    const beacon = new T.Mesh(new T.CylinderGeometry(1.25, 1.25, 4, 32, 1, true), new T.MeshBasicMaterial({ map: beamT, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    beacon.position.y = 2; const beaconG = new T.Group(); beaconG.add(beacon); beaconG.visible = false; world.add(beaconG);
    const hex = new T.Mesh(new T.RingGeometry(1.5, 1.62, 6), new T.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false }));
    hex.rotation.x = -Math.PI / 2; hex.position.y = 0.07; beaconG.add(hex);
    let beaconK = 0, beaconOn = false;
    anim.push((t, dt) => {
      beaconK += ((beaconOn ? 1 : 0) - beaconK) * Math.min(1, dt * 5);
      beaconG.visible = beaconK > 0.02; beacon.scale.set(1, beaconK, 1); beacon.position.y = 2 * beaconK;
      beamT.offset.y = -t * 0.5; hex.rotation.z = t * 0.6; hex.scale.setScalar(0.9 + beaconK * 0.1);
    });
    const setBeacon = (pos) => { beaconOn = !!pos; if (pos) beaconG.position.set(pos.x, 0, pos.z); };

    return { setBeacon, world, stops, nodes, adj, colliders, pickables, crowd, anim, ringN: N, junction, route, glowMat, moteMat: motePts.material };
  };
})();
