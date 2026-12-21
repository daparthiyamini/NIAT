/* The campus: ground, paths, buildings for every stop, ambient life.
   buildWorld(scene) -> { stops: [{id, door, face, group, sign}], graph, colliders, update(t, dt, player) } */
(function () {
  const T = window.THREE;
  const C = {
    lawn: 0x8db86b, lawnD: 0x79a85a, path: 0xe9d6b0, plaza: 0xdcc59a,
    brick: 0xb5452f, roof: 0x7a1f1f, stone: 0xede3d1, white: 0xf7f5f0, glass: 0x8fb3c9,
    marigold: 0xf4a322, ink: 0x1c2433, maroon: 0x991b1b, wood: 0x8a5a3b, water: 0x7fb7c9, blue: 0x2f6db5, leaf: 0x4f8a3c, leaf2: 0x6aa84f
  };
  const mats = new Map();
  const M = (c, o) => {
    const k = c + (o ? JSON.stringify(o) : '');
    if (!mats.has(k)) mats.set(k, o && o.basic ? new T.MeshBasicMaterial({ color: c }) : new T.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o || {})));
    return mats.get(k);
  };
  const BOX = new T.BoxGeometry(1, 1, 1);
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

  /* Wayfinding sign: maroon board, marigold stop number, white name. */
  function signTex(num, name) {
    return canvasTex(640, 200, (c, w, h) => {
      rr(c, 6, 6, w - 12, h - 12, 26); c.fillStyle = '#991B1B'; c.fill();
      c.lineWidth = 6; c.strokeStyle = '#F7F5F0'; c.stroke();
      c.fillStyle = '#F4A322'; c.beginPath(); c.arc(100, h / 2, 58, 0, 7); c.fill();
      c.fillStyle = '#1C2433'; c.font = '800 66px Overpass, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(num), 100, h / 2 + 6);
      c.fillStyle = '#F7F5F0'; c.textAlign = 'left';
      let fs = 62; c.font = `800 ${fs}px Overpass, sans-serif`;
      while (c.measureText(name).width > w - 210 && fs > 30) { fs -= 2; c.font = `800 ${fs}px Overpass, sans-serif`; }
      c.fillText(name, 182, h / 2 + 5);
    });
  }
  function signPost(p, num, name, x, z) {
    const g = new T.Group(); g.position.set(x, 0, z); p.add(g);
    box(g, 0.22, 3.4, 0.22, C.ink, -1.9, 0, 0); box(g, 0.22, 3.4, 0.22, C.ink, 1.9, 0, 0);
    const board = plane(g, 4.6, 1.44, signTex(num, name), 0, 3.3, 0.14);
    board.renderOrder = 2;
    const back = box(g, 4.7, 1.5, 0.14, C.ink, 0, 2.58, 0); back.castShadow = true;
    return g;
  }

  /* ---------- buildings (front faces +z, door at z = +front) ---------- */
  const B = {};
  B.gate = (g, ctx) => {
    box(g, 1.8, 6.2, 1.8, C.brick, -4.2, 0, 0); box(g, 1.8, 6.2, 1.8, C.brick, 4.2, 0, 0);
    box(g, 2.2, 0.5, 2.2, C.stone, -4.2, 6.2, 0); box(g, 2.2, 0.5, 2.2, C.stone, 4.2, 6.2, 0);
    box(g, 10.6, 1.4, 1.2, C.maroon, 0, 5.2, 0);
    const t = canvasTex(512, 96, (c, w, h) => {
      c.fillStyle = '#991B1B'; c.fillRect(0, 0, w, h); c.fillStyle = '#F7F5F0';
      c.font = '900 64px Overpass, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('NIAT', w / 2, h / 2 + 6);
    });
    plane(g, 6, 1.12, t, 0, 5.9, 0.62); plane(g, 6, 1.12, t, 0, 5.9, -0.62).rotation.y = Math.PI;
    // fence wings
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(g, 0.18, 1.6, 0.18, C.ink, s * (6 + i * 1.3), 0, 0);
    for (const s of [-1, 1]) box(g, 7, 0.14, 0.12, C.ink, s * 8.6, 1.3, 0);
    // guard booth
    box(g, 2.2, 2.6, 2.2, C.stone, 7.2, 0, -2.6); box(g, 2.6, 0.3, 2.6, C.roof, 7.2, 2.6, -2.6);
    box(g, 1.2, 0.8, 0.06, C.glass, 7.2, 1.3, -1.48);
    ctx.r = 0; // walk-through
  };
  B.goals = (g, ctx) => {
    box(g, 0.3, 6, 0.3, C.ink, 0, 0, 0);
    const arms = [['Paid internship', 0.5], ['Own business', -0.6], ['National contests', 2.4], ['Real problems', -2.1], ['Top tech job', 1.3]];
    arms.forEach(([txt, ang], i) => {
      const t = canvasTex(400, 90, (c, w, h) => {
        c.fillStyle = '#F7F5F0'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w - 46, 0); c.lineTo(w, h / 2); c.lineTo(w - 46, h); c.lineTo(0, h); c.fill();
        c.fillStyle = '#1C2433'; c.font = '800 40px Overpass, sans-serif'; c.textBaseline = 'middle'; c.fillText(txt, 18, h / 2 + 4);
      });
      const arm = new T.Group(); arm.position.y = 5.4 - i * 0.62; arm.rotation.y = ang; g.add(arm);
      const m = plane(arm, 2.6, 0.58, t, 1.45, 0, 0.02); m.material.side = T.DoubleSide;
    });
    const pl = new T.Mesh(new T.CircleGeometry(1.4, 20), M(C.leaf2)); pl.rotation.x = -Math.PI / 2; pl.position.y = 0.05; g.add(pl);
    ctx.r = 1.2;
  };
  B.achievers = (g, ctx) => {
    box(g, 13, 5.6, 8, C.white, 0, 0, -1); box(g, 14, 0.6, 9, C.stone, 0, 5.6, -1);
    box(g, 14, 0.5, 3, C.stone, 0, 0, 3.6);
    for (let i = 0; i < 6; i++) cyl(g, 0.34, 5.1, C.stone, -5.5 + i * 2.2, 0.5, 4.4, 10);
    box(g, 14, 0.5, 1.6, C.stone, 0, 5.6, 4.4);
    // trophy on the roof
    const tr = new T.Group(); tr.position.set(0, 6.2, -1); g.add(tr);
    cyl(tr, 0.5, 0.4, C.marigold, 0, 0, 0, 8); cyl(tr, 0.14, 0.9, C.marigold, 0, 0.4, 0, 6);
    const cup = new T.Mesh(new T.CylinderGeometry(0.9, 0.35, 1.3, 10), M(C.marigold, { emissive: 0x5a3500 })); cup.position.y = 1.9; cup.castShadow = true; tr.add(cup);
    ctx.anim.push((t) => { tr.rotation.y = t * 0.6; });
    // photo frames on the facade
    const ph = ['aastha', 'vedant', 'vaibhavi', 'hacktober'];
    ph.forEach((id, i) => {
      const src = window.NIAT_PHOTOS && NIAT_PHOTOS[id] && NIAT_PHOTOS[id].src; if (!src) return;
      const tex = new T.TextureLoader().load(src); tex.colorSpace = T.SRGBColorSpace;
      box(g, 1.7, 2.2, 0.1, C.marigold, -4.4 + i * 2.95, 1.6, 3.02);
      const m = plane(g, 1.5, 2, tex, -4.4 + i * 2.95, 2.7, 3.09, false);
    });
    ctx.r = 7.5;
  };
  B.internships = (g, ctx) => {
    box(g, 7, 15, 7, C.glass, 0, 0, -1, { emissive: 0x0d1d2b });
    for (let y = 1; y < 15; y += 2.2) box(g, 7.2, 0.35, 7.2, C.white, 0, y, -1);
    box(g, 7.6, 0.6, 7.6, C.stone, 0, 15, -1);
    box(g, 3, 3, 1.4, C.white, 0, 0, 3);
    const t = canvasTex(256, 128, (c, w, h) => {
      c.fillStyle = '#F4A322'; c.fillRect(0, 0, w, h); c.fillStyle = '#1C2433'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 76px Overpass, sans-serif'; c.fillText('200+', w / 2, h / 2 + 6);
    });
    const s = plane(g, 4, 2, t, 0, 17.2, -1); s.material.side = T.DoubleSide;
    box(g, 0.2, 1.2, 0.2, C.ink, 0, 15.6, -1);
    // little offer letters floating up
    const letters = [];
    for (let i = 0; i < 4; i++) { const l = box(g, 0.6, 0.8, 0.04, C.white, 2 - i, 0, 3.8, { basic: true }); l.castShadow = false; letters.push(l); }
    ctx.anim.push((t) => letters.forEach((l, i) => { const k = (t * 0.25 + i / 4) % 1; l.position.y = 3 + k * 12; l.position.x = -1.5 + i + Math.sin(t + i) * 0.5; l.rotation.y = t * 2 + i; l.visible = k < 0.92; }));
    ctx.r = 5.5;
  };
  B.startups = (g, ctx) => {
    box(g, 10, 5, 7, C.brick, 0, 0, -1); box(g, 10.6, 0.5, 7.6, C.ink, 0, 5, -1);
    box(g, 6, 3.6, 0.1, 0x2d3648, 0, 0, 2.52);
    const door = box(g, 6, 1.9, 0.16, C.white, 0, 1.7, 2.6);
    for (let i = 0; i < 5; i++) box(g, 6.02, 0.06, 0.18, 0xc9c3b8, 0, 1.8 + i * 0.35, 2.6);
    const t = canvasTex(400, 110, (c, w, h) => {
      c.fillStyle = '#1C2433'; c.fillRect(0, 0, w, h); c.strokeStyle = '#F4A322'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
      c.fillStyle = '#F4A322'; c.font = '900 52px Overpass, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('100+ startups', w / 2, h / 2 + 5);
    });
    const neon = plane(g, 5.2, 1.4, t, 0, 4.3, 2.58);
    // inside: desks and a whiteboard visible under the door
    box(g, 2, 0.8, 1, C.wood, -1.5, 0, 0.8); box(g, 2, 0.8, 1, C.wood, 1.6, 0, 0.6);
    box(g, 1.2, 0.8, 0.8, 0xc8a27a, 4.6, 0, 3.4); box(g, 1, 0.7, 0.7, 0xc8a27a, 4.6, 0.8, 3.4);
    ctx.anim.push((t) => { door.position.y = 1.7 + (Math.sin(t * 0.7) * 0.5 + 0.5) * 0.9; neon.material.opacity = 0.85 + Math.sin(t * 14) * (Math.sin(t * 1.3) > 0.9 ? 0.3 : 0.02); });
    ctx.r = 6.5;
  };
  B.projects = (g, ctx) => {
    box(g, 11, 4.6, 8, C.stone, 0, 0, -1.5); box(g, 11.4, 0.4, 8.4, C.ink, 0, 4.6, -1.5);
    const dome = new T.Mesh(new T.SphereGeometry(2.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(C.white)); dome.position.set(2.5, 5, -2); dome.castShadow = true; g.add(dome);
    box(g, 1.2, 0.3, 2.6, C.ink, 2.5, 6.8, -2).rotation.y = 0.5;
    box(g, 9, 2.4, 0.08, C.glass, 0, 0.9, 2.52);
    // rover circling in front of the lab
    const rover = new T.Group(); g.add(rover);
    box(rover, 1.1, 0.4, 1.5, C.marigold, 0, 0.3, 0); box(rover, 0.7, 0.3, 0.6, C.ink, 0, 0.7, -0.2);
    for (const [x, z] of [[-0.6, 0.5], [0.6, 0.5], [-0.6, -0.5], [0.6, -0.5]]) { const w = cyl(rover, 0.24, 0.18, C.ink, x, 0.24, z, 10); w.rotation.z = Math.PI / 2; w.position.y = 0.24; }
    const led = box(rover, 0.16, 0.16, 0.16, 0x22c55e, 0.3, 1, -0.2, { basic: true });
    // robot arm on a pedestal
    const arm = new T.Group(); arm.position.set(-4.4, 0, 3.4); g.add(arm);
    cyl(arm, 0.5, 0.6, C.ink, 0, 0, 0, 10);
    const a1 = new T.Group(); a1.position.y = 0.6; arm.add(a1);
    box(a1, 0.3, 1.6, 0.3, C.marigold, 0, 0, 0);
    const a2 = new T.Group(); a2.position.y = 1.6; a1.add(a2);
    box(a2, 0.24, 1.2, 0.24, C.marigold, 0, 0, 0); box(a2, 0.5, 0.2, 0.3, C.ink, 0, 1.2, 0);
    ctx.anim.push((t) => {
      const a = t * 0.7; rover.position.set(Math.cos(a) * 3.2 + 1.4, 0, Math.sin(a) * 1.4 + 4.2); rover.rotation.y = -a;
      led.visible = Math.sin(t * 8) > 0;
      arm.rotation.y = Math.sin(t * 0.8) * 1.2; a1.rotation.z = Math.sin(t * 1.1) * 0.5; a2.rotation.z = Math.sin(t * 1.7 + 1) * 0.9;
    });
    ctx.r = 7;
  };
  B.arena = (g, ctx) => {
    // bleachers in an arc facing the screen at the back
    arcSeats(g, 0, -8, 3.6, 3, Math.PI * 0.7, 1.3, 0.35);
    box(g, 6.4, 4, 0.4, C.ink, 0, 2.2, -8.2);
    const clock = canvasTex(512, 300, () => {});
    const scr = plane(g, 6, 3.5, clock, 0, 4.3, -7.98);
    const drawClock = (s) => {
      const { ctx: c, cv } = clock.userData; const w = cv.width, h = cv.height;
      c.fillStyle = '#0B1220'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#F4A322'; c.font = '700 34px Overpass, sans-serif'; c.textAlign = 'center'; c.fillText('24-hour hackathon', w / 2, 62);
      const hh = String(Math.floor(s / 3600)).padStart(2, '0'), mm = String(Math.floor(s / 60) % 60).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
      c.fillStyle = '#F7F5F0'; c.font = '900 110px Overpass, sans-serif'; c.fillText(`${hh}:${mm}:${ss}`, w / 2, 190);
      c.fillStyle = '#94A3B8'; c.font = '600 28px Overpass, sans-serif'; c.fillText('Time left to ship', w / 2, 250);
      clock.needsUpdate = true;
    };
    let last = -1;
    ctx.anim.push((t) => { const s = Math.max(0, 86400 - Math.floor(t * 37) % 86400); if (s !== last) { last = s; drawClock(s); } });
    // a team at a table in front + a cheering crowd on the seats
    box(g, 3, 0.9, 1.4, C.wood, 0, 0, 1.4);
    box(g, 0.8, 0.5, 0.05, C.ink, -0.6, 0.9, 1.3); box(g, 0.8, 0.5, 0.05, C.ink, 0.7, 0.9, 1.3);
    ctx.crowd.push({ at: [-0.9, 0, 0.4], face: 0, state: 'type' }, { at: [0.9, 0, 0.4], face: 0, state: 'type' }, { at: [0, 0, 2.6], face: Math.PI, state: 'idle' });
    for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; ctx.crowd.push({ at: [Math.sin(a) * 3.6, 0.45, -8 + Math.cos(a) * 3.6], face: a + Math.PI, state: 'cheer' }); }
    ctx.r = 7.5;
  };
  B.fest = (g, ctx) => {
    const ground = new T.Mesh(new T.CircleGeometry(7.5, 32), M(C.plaza)); ground.rotation.x = -Math.PI / 2; ground.position.y = 0.03; ground.receiveShadow = true; g.add(ground);
    box(g, 8, 1, 3.6, C.wood, 0, 0, -8); box(g, 0.3, 4, 0.3, C.ink, -3.8, 1, -9.6); box(g, 0.3, 4, 0.3, C.ink, 3.8, 1, -9.6);
    box(g, 8, 1, 0.2, C.maroon, 0, 4.2, -9.6);
    box(g, 1, 1.8, 1, C.ink, -5, 0, -7.6); box(g, 1, 1.8, 1, C.ink, 5, 0, -7.6);
    // string lights between poles
    const bulbs = [];
    const poles = [[-7, -4], [7, -4], [7, 5], [-7, 5]];
    poles.forEach(([x, z]) => box(g, 0.18, 5, 0.18, C.ink, x, 0, z));
    const bulbGeo = new T.SphereGeometry(0.13, 6, 4);
    const cols = [0xf4a322, 0xf7f5f0, 0xef4444, 0x22c55e, 0x60a5fa];
    for (let k = 0; k < 4; k++) {
      const [x1, z1] = poles[k], [x2, z2] = poles[(k + 1) % 4];
      for (let i = 1; i < 14; i++) {
        const f = i / 14, sag = Math.sin(f * Math.PI) * 1.1;
        const b = new T.Mesh(bulbGeo, new T.MeshBasicMaterial({ color: cols[(i + k) % cols.length] }));
        b.position.set(x1 + (x2 - x1) * f, 4.8 - sag, z1 + (z2 - z1) * f); g.add(b); bulbs.push(b);
      }
      }
    ctx.anim.push((t) => bulbs.forEach((b, i) => { b.scale.setScalar(0.8 + (Math.sin(t * 3 + i * 0.7) * 0.5 + 0.5) * 0.5); }));
    // dandiya circle
    const ring = new T.Group(); g.add(ring); ctx.ring = ring;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      ctx.crowd.push({ at: [Math.cos(a) * 3.4, 0, Math.sin(a) * 3.4], face: -a + Math.PI / 2 * (i % 2 ? 1 : -1), state: 'dance', sticks: true, parent: ring });
    }
    ctx.anim.push((t) => { ring.rotation.y = t * 0.25; });
    ctx.r = 0; // open ground, you can walk in
  };
  B.hostels = (g, ctx) => {
    for (const s of [-1, 1]) {
      const x = s * 4.2;
      box(g, 6.6, 8.4, 6, s < 0 ? C.brick : 0xc7593f, x, 0, -1);
      box(g, 7, 0.5, 6.4, C.stone, x, 8.4, -1);
      for (let f = 0; f < 3; f++) {
        box(g, 6.8, 0.2, 1, C.stone, x, 2.6 + f * 2.6, 2.4);
        box(g, 6.8, 0.7, 0.08, C.white, x, 2.8 + f * 2.6, 2.9);
        windows(g, 6.6, 1, 3, 2.02, 1.2 + f * 2.6, 2.6, C.glass, x);
      }
    }
    // lit windows twinkle (someone's always up late)
    const lit = [];
    for (let i = 0; i < 6; i++) { const m = box(g, 0.9, 0.9, 0.06, 0xffd27a, (i % 2 ? 1 : -1) * (2.2 + (i % 3) * 2), 1.2 + (i % 3) * 2.6, 2.06, { basic: true }); m.castShadow = false; lit.push(m); }
    ctx.anim.push((t) => lit.forEach((m, i) => { m.visible = Math.sin(t * 0.4 + i * 2.1) > -0.3; }));
    // cricket on the lawn
    ctx.crowd.push({ at: [-6, 0, 5.5], face: 0.6, state: 'idle' }, { at: [5.5, 0, 6], face: -2.2, state: 'wave' });
    ctx.r = 8;
  };
  B.studios = (g, ctx) => {
    const cols = [0xd9e4ec, 0xc7d6e2, 0xb5c7d6, 0x99b2c6];
    const names = ['Decode', 'Develop', 'Architect', 'Launch'];
    names.forEach((n, i) => {
      const w = 11 - i * 2.2;
      box(g, w, 2.6, 7 - i * 0.8, cols[i], 0, i * 2.6, -1 - i * 0.4);
      const t = canvasTex(320, 80, (c, W, H) => { c.fillStyle = '#1C2433'; c.fillRect(0, 0, W, H); c.fillStyle = '#F7F5F0'; c.font = '800 44px Overpass, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${i + 1} ${n}`, W / 2, H / 2 + 4); });
      plane(g, 2.8, 0.7, t, 0, i * 2.6 + 1.3, 2.53 - i * 0.8);
    });
    box(g, 0.2, 2.5, 0.2, C.ink, 0, 10.4, -2.2);
    const flag = box(g, 1.4, 0.8, 0.06, C.marigold, 0.8, 12, -2.2);
    ctx.anim.push((t) => { flag.rotation.y = Math.sin(t * 3) * 0.25; });
    ctx.r = 6.5;
  };
  B.voices = (g, ctx) => {
    arcSeats(g, 0, -5, 3.4, 4, Math.PI * 0.75, 1.1, 0.3);
    box(g, 7.4, 4.6, 0.4, C.ink, 0, 0.6, -5);
    ctx.screen = { at: [0, 3.0, -4.78], w: 7, h: 4 };
    ctx.r = 6.5;
  };
  B.unis = (g, ctx) => {
    for (const [x, z] of [[-4.5, -3.5], [4.5, -3.5], [-4.5, 2.5], [4.5, 2.5]]) cyl(g, 0.25, 4.4, C.white, x, 0, z, 8);
    const roof = new T.Mesh(new T.ConeGeometry(7, 2.2, 4), M(C.roof)); roof.rotation.y = Math.PI / 4; roof.position.set(0, 5.5, -0.5); roof.castShadow = true; g.add(roof);
    box(g, 10, 0.3, 7.4, C.stone, 0, 4.4, -0.5);
    // tilted map table with a pin per partner university
    const tbl = new T.Group(); tbl.position.set(0, 1, -0.6); tbl.rotation.x = -0.5; g.add(tbl);
    box(tbl, 6, 0.2, 4, C.wood, 0, -0.1, 0);
    const pins = [];
    const pinGeo = new T.ConeGeometry(0.1, 0.36, 6); pinGeo.rotateX(Math.PI);
    const pts = [[0.2, -1.3], [-.2, -1.1], [0, -.9], [.4, -.6], [-.6, -.2], [-.4, .1], [.3, .2], [.6, .5], [.1, .7], [-.2, 1], [.2, 1.3], [-.9, 0], [.9, .1], [-.7, .6], [.7, .9], [0, 0], [-.3, .5]];
    const mapT = canvasTex(256, 192, (c, w, h) => { c.fillStyle = '#E9D6B0'; c.fillRect(0, 0, w, h); c.fillStyle = '#8DB86B'; c.beginPath(); c.moveTo(118, 10); c.lineTo(160, 40); c.lineTo(200, 60); c.lineTo(170, 90); c.lineTo(150, 130); c.lineTo(128, 182); c.lineTo(104, 140); c.lineTo(80, 96); c.lineTo(56, 80); c.lineTo(84, 52); c.lineTo(96, 24); c.fill(); });
    const mp = plane(tbl, 5.6, 3.6, mapT, 0, 0.02, 0, false); mp.rotation.x = -Math.PI / 2;
    pts.forEach(([x, z], i) => { const p = new T.Mesh(pinGeo, M(i % 3 ? C.maroon : C.marigold)); p.position.set(x * 2, 0.22, z * 1.3); tbl.add(p); pins.push(p); });
    ctx.anim.push((t) => pins.forEach((p, i) => { p.position.y = 0.22 + Math.abs(Math.sin(t * 2 + i)) * 0.15; }));
    ctx.r = 6;
  };
  B.trust = (g, ctx) => {
    box(g, 12, 1, 7, C.stone, 0, 0, -1);
    box(g, 10, 5, 5, C.white, 0, 1, -1.6);
    for (let i = 0; i < 5; i++) cyl(g, 0.32, 5, C.stone, -4 + i * 2, 1, 1.6, 10);
    const ped2 = new T.Mesh(new T.ConeGeometry(1, 1, 4), M(C.stone)); ped2.scale.set(7.6, 1.8, 3.8); ped2.rotation.y = Math.PI / 4; ped2.position.set(0, 7, -1); ped2.castShadow = true; g.add(ped2);
    box(g, 11, 0.4, 6, C.stone, 0, 6, -1);
    box(g, 0.16, 6, 0.16, C.ink, 7, 0, 2);
    const flagT = canvasTex(200, 120, (c, w, h) => { c.fillStyle = '#991B1B'; c.fillRect(0, 0, w, h); c.fillStyle = '#F7F5F0'; c.font = '900 46px Overpass, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('NIAT', w / 2, h / 2 + 4); });
    const fg = new T.PlaneGeometry(1.8, 1.1, 8, 1); fg.translate(0.9, 0, 0);
    const flag = new T.Mesh(fg, new T.MeshLambertMaterial({ map: flagT, side: T.DoubleSide })); flag.position.set(7.1, 5.3, 2); g.add(flag);
    const base = fg.attributes.position.array.slice();
    ctx.anim.push((t) => { const a = fg.attributes.position; for (let i = 0; i < a.count; i++) { const x = base[i * 3]; a.array[i * 3 + 2] = Math.sin(x * 3 - t * 5) * 0.12 * x; } a.needsUpdate = true; });
    ctx.r = 7;
  };
  B.nxtwave = (g, ctx) => {
    const pond = new T.Mesh(new T.CircleGeometry(8, 32), M(C.water)); pond.rotation.x = -Math.PI / 2; pond.position.set(0, 0.04, -3); g.add(pond);
    const isl = cyl(g, 4.4, 0.5, C.lawnD, 0, -0.2, -4, 20);
    box(g, 2.2, 0.3, 5.5, C.wood, 0, 0.05, 2.6);
    for (const s of [-1, 1]) box(g, 0.1, 0.8, 5.5, C.wood, s * 1.1, 0.3, 2.6);
    box(g, 5, 3.2, 4, 0xdbe7f5, 0, 0.3, -4.4);
    const roof = new T.Mesh(new T.CylinderGeometry(3.4, 3.4, 0.4, 6), M(C.blue)); roof.position.set(0, 3.7, -4.4); roof.castShadow = true; g.add(roof);
    const t = canvasTex(320, 90, (c, w, h) => { c.fillStyle = '#2F6DB5'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 44px Overpass, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('NxtWave', w / 2, h / 2 + 4); });
    plane(g, 3, 0.85, t, 0, 2.6, -2.36);
    ctx.r = 0; ctx.colliders = [{ x: 0, z: -4.4, r: 3.3 }, { x: -5.2, z: -2.4, r: 3 }, { x: 5.2, z: -2.4, r: 3 }];
  };
  B.admissions = (g, ctx) => {
    box(g, 9, 4.6, 6, C.white, 0, 0, -1); box(g, 9.6, 0.5, 6.6, C.maroon, 0, 4.6, -1);
    box(g, 2.2, 3, 0.1, 0xffd27a, 0, 0, 2.02, { basic: true });
    box(g, 3, 0.25, 1.6, C.maroon, 0, 3.2, 2.6);
    const t = canvasTex(480, 130, (c, w, h) => { c.fillStyle = '#F4A322'; c.fillRect(0, 0, w, h); c.fillStyle = '#1C2433'; c.font = '900 50px Overpass, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Apply for NAT 2027', w / 2, h / 2 + 5); });
    const banner = plane(g, 6.6, 1.8, t, 0, 6.2, -0.8);
    box(g, 0.2, 2.2, 0.2, C.ink, -3.3, 4.9, -0.9); box(g, 0.2, 2.2, 0.2, C.ink, 3.3, 4.9, -0.9);
    ctx.anim.push((tt) => { banner.position.y = 6.2 + Math.sin(tt * 2) * 0.06; });
    ctx.crowd.push({ at: [-2.6, 0, 3.4], face: Math.PI * 0.85, state: 'idle' }, { at: [2.8, 0, 3.6], face: -Math.PI * 0.8, state: 'wave' });
    ctx.r = 5.5;
  };

  /* ---------- layout ---------- */
  const RX = 58, RZ = 46;
  const rad = (a) => 1 + 0.06 * Math.sin(3 * a + 1);
  const ringPt = (a) => new T.Vector3(RX * rad(a) * Math.sin(a), 0, RZ * rad(a) * Math.cos(a));

  window.buildWorld = function (scene, stopsData, opts) {
    const anim = [], colliders = [], pickables = [], crowd = [];
    const world = new T.Group(); scene.add(world);

    // ground
    const ground = new T.Mesh(new T.CircleGeometry(220, 48), M(C.lawn)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; world.add(ground);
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
    const ribbon = (pts, width, closed, color, y) => {
      const pos = [], idx = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
        const dir = closed || (i > 0 && i < pts.length - 1) ? b.clone().sub(a) : (i === 0 ? pts[1].clone().sub(pts[0]) : pts[i].clone().sub(pts[i - 1]));
        dir.y = 0; dir.normalize(); const n = new T.Vector3(-dir.z, 0, dir.x).multiplyScalar(width / 2);
        pos.push(pts[i].x + n.x, y, pts[i].z + n.z, pts[i].x - n.x, y, pts[i].z - n.z);
      }
      const L = closed ? pts.length : pts.length - 1;
      for (let i = 0; i < L; i++) { const j = (i + 1) % pts.length; idx.push(i * 2, j * 2, i * 2 + 1, i * 2 + 1, j * 2, j * 2 + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, M(color)); m.receiveShadow = true; m.material.side = T.DoubleSide; world.add(m); return m;
    };
    ribbon(nodes.slice(0, N), 5.2, true, 0xd2bd93, 0.02);
    ribbon(nodes.slice(0, N), 4.2, true, C.path, 0.03);
    const spurPts = [nodes[junction]].concat(nodes.slice(N));
    ribbon(spurPts, 5.2, false, 0xd2bd93, 0.02); ribbon(spurPts, 4.2, false, C.path, 0.03);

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
      const ctx = { anim: [], crowd: [], r: 6 };
      (B[s.id] || B.goals)(g, ctx);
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
      // glowing door mat
      const mat = new T.Mesh(new T.RingGeometry(1.05, 1.4, 28), new T.MeshBasicMaterial({ color: C.marigold, transparent: true, opacity: 0.9 }));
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

    // central clock tower
    const tower = new T.Group(); world.add(tower);
    box(tower, 3.2, 12, 3.2, C.brick, 0, 0, 0); box(tower, 4, 0.5, 4, C.stone, 0, 12, 0);
    roofPrism(tower, 4, 3.4, 4, C.roof, 0, 12.5, 0);
    const clockT = canvasTex(128, 128, (c, w) => { c.fillStyle = '#F7F5F0'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); c.strokeStyle = '#1C2433'; c.lineWidth = 6; c.stroke(); });
    for (let k = 0; k < 4; k++) { const f = plane(tower, 2.2, 2.2, clockT, 0, 9.6, 0); f.position.set(Math.sin(k * Math.PI / 2) * 1.62, 9.6, Math.cos(k * Math.PI / 2) * 1.62); f.rotation.y = k * Math.PI / 2; }
    const hands = new T.Group(); hands.position.set(0, 9.6, 1.66); tower.add(hands);
    const hg = new T.Group(); hands.add(hg); const mg = new T.Group(); mg.position.z = 0.02; hands.add(mg);
    box(hg, 0.12, 0.7, 0.04, C.ink, 0, 0, 0); box(mg, 0.08, 0.95, 0.04, C.ink, 0, 0, 0);
    anim.push((t) => { mg.rotation.z = -t * 0.5; hg.rotation.z = -t * 0.04; });
    colliders.push({ x: 0, z: 0, r: 2.6 });
    // fountain-ish planters round the tower
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; cyl(world, 0.9, 0.6, C.stone, Math.cos(a) * 5, 0, Math.sin(a) * 5, 8); }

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
    const headG = new T.SphereGeometry(0.28, 8, 6); headG.translate(0, 3.3, 0);
    const poles = new T.InstancedMesh(poleG, M(C.ink), lampPts.length), heads = new T.InstancedMesh(headG, new T.MeshBasicMaterial({ color: 0xfff1c9 }), lampPts.length);
    lampPts.forEach((p, i) => { m4.makeTranslation(p.x, 0, p.z); poles.setMatrixAt(i, m4); heads.setMatrixAt(i, m4); });
    poles.castShadow = true; world.add(poles, heads);

    // benches near some doors
    stops.forEach((s, i) => { if (i % 3 !== 1) return; const t = new T.Vector3(-s.normal.z, 0, s.normal.x); const p = s.door.clone().addScaledVector(t, -4).addScaledVector(s.normal, 2.8); const b = new T.Group(); b.position.copy(p); b.rotation.y = Math.atan2(-s.normal.x, -s.normal.z) + Math.PI; world.add(b); box(b, 2, 0.12, 0.6, C.wood, 0, 0.5, 0); box(b, 2, 0.5, 0.1, C.wood, 0, 0.62, -0.28); box(b, 0.1, 0.5, 0.5, C.ink, -0.85, 0, 0); box(b, 0.1, 0.5, 0.5, C.ink, 0.85, 0, 0); });

    // clouds drifting
    const clouds = [];
    const cg = new T.IcosahedronGeometry(1, 0);
    for (let i = 0; i < 9; i++) {
      const c = new T.Group(); for (let k = 0; k < 4; k++) { const m = new T.Mesh(cg, M(0xffffff)); m.scale.setScalar(3 + rnd() * 3); m.position.set(k * 3.5 - 5, rnd() * 1.2, rnd() * 2); c.add(m); }
      c.position.set(-150 + rnd() * 300, 34 + rnd() * 10, -120 + rnd() * 200); world.add(c); clouds.push(c);
    }
    anim.push((t, dt) => clouds.forEach((c, i) => { c.position.x += dt * (1.2 + i * 0.1); if (c.position.x > 170) c.position.x = -170; }));

    return { world, stops, nodes, adj, colliders, pickables, crowd, anim, ringN: N, junction };
  };
})();
