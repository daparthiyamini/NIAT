/* Low-poly people built from primitives: light enough for phones.
   makePerson(opts) returns a THREE.Group with .pose(state, t, dt).
   States: 'idle', 'walk', 'run', 'wave', 'dance', 'cheer'. */
(function () {
  const T = window.THREE;
  const mats = new Map();
  const M = (c) => {
    if (!mats.has(c)) mats.set(c, new T.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.7, metalness: 0.05 }));
    return mats.get(c);
  };
  const G = {
    head: new T.IcosahedronGeometry(0.26, 1),
    hair: new T.SphereGeometry(0.285, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
    bun: new T.IcosahedronGeometry(0.13, 0),
    torso: new T.CylinderGeometry(0.27, 0.32, 0.62, 8),
    hips: new T.CylinderGeometry(0.31, 0.3, 0.2, 8),
    limb: new T.CylinderGeometry(0.085, 0.075, 0.5, 6),
    arm: new T.CylinderGeometry(0.075, 0.065, 0.46, 6),
    hand: new T.IcosahedronGeometry(0.075, 0),
    shoe: new T.BoxGeometry(0.17, 0.1, 0.3),
    pack: new T.BoxGeometry(0.42, 0.46, 0.2),
    stick: new T.CylinderGeometry(0.02, 0.02, 0.5, 4),
    eye: new T.SphereGeometry(0.03, 5, 4),
    shadow: new T.CircleGeometry(0.42, 16)
  };
  G.limb.translate(0, -0.25, 0);
  G.arm.translate(0, -0.23, 0);
  const shadowMat = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });

  function part(geo, color, x, y, z, parent) {
    const m = new T.Mesh(geo, M(color));
    m.position.set(x, y, z); m.castShadow = true;
    parent.add(m); return m;
  }

  window.makePerson = function (o = {}) {
    const c = Object.assign({ top: 0x991b1b, pants: 0x27324a, skin: 0xc58c64, hair: 0x1f1a17, shoes: 0xf4f1ec, pack: null, bun: false, sticks: false, scale: 1 }, o);
    const g = new T.Group();
    const body = new T.Group(); g.add(body);           // bobs up and down
    const hips = new T.Group(); hips.position.y = 0.95; body.add(hips);
    part(G.hips, c.pants, 0, 0, 0, hips);
    const chest = new T.Group(); chest.position.y = 0.08; hips.add(chest);
    part(G.torso, c.top, 0, 0.32, 0, chest);
    const headG = new T.Group(); headG.position.y = 0.88; chest.add(headG);
    part(G.head, c.skin, 0, 0, 0, headG);
    const hair = part(G.hair, c.hair, 0, 0.02, -0.02, headG); hair.rotation.x = -0.25;
    if (c.bun) part(G.bun, c.hair, 0, 0.16, -0.2, headG);
    part(G.eye, 0x1c2433, -0.09, 0.02, 0.24, headG);
    part(G.eye, 0x1c2433, 0.09, 0.02, 0.24, headG);
    if (c.pack) part(G.pack, c.pack, 0, 0.36, -0.3, chest);

    const limbs = {};
    for (const s of [-1, 1]) {
      const sh = new T.Group(); sh.position.set(0.34 * s, 0.58, 0); chest.add(sh);
      part(G.arm, c.top, 0, 0, 0, sh);
      const hand = part(G.hand, c.skin, 0, -0.5, 0, sh);
      if (c.sticks) { const st = part(G.stick, 0xf4a322, 0, -0.1, 0.14, hand); st.rotation.x = 1.2; }
      const hip = new T.Group(); hip.position.set(0.14 * s, -0.02, 0); hips.add(hip);
      part(G.limb, c.pants, 0, 0, 0, hip);
      const knee = new T.Group(); knee.position.y = -0.48; hip.add(knee);
      part(G.limb, c.pants, 0, 0, 0, knee);
      part(G.shoe, c.shoes, 0, -0.5, 0.05, knee);
      limbs[s < 0 ? 'L' : 'R'] = { sh, hip, knee };
    }
    const sh = new T.Mesh(G.shadow, shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; g.add(sh);
    g.scale.setScalar(c.scale);

    let phase = Math.random() * 10, blend = 0;
    g.pose = function (state, t, dt) {
      const L = limbs.L, R = limbs.R;
      const moving = state === 'walk' || state === 'run';
      blend += ((moving ? 1 : 0) - blend) * Math.min(1, dt * 8);
      const speed = state === 'run' ? 13 : 9;
      phase += dt * (moving ? speed : 2);
      const s = Math.sin(phase), amp = (state === 'run' ? 0.85 : 0.6) * blend;
      // legs
      L.hip.rotation.x = s * amp; R.hip.rotation.x = -s * amp;
      L.knee.rotation.x = Math.max(0, -Math.cos(phase)) * 0.9 * blend;
      R.knee.rotation.x = Math.max(0, Math.cos(phase)) * 0.9 * blend;
      // arms
      let la = -s * amp * 0.9, ra = s * amp * 0.9, lz = 0.06, rz = -0.06;
      body.position.y = Math.abs(Math.cos(phase)) * 0.07 * blend;
      chest.rotation.z = 0; chest.rotation.y = s * 0.08 * blend; headG.rotation.set(0, 0, 0);
      g.children[0].rotation.y = 0;
      if (!moving) {
        chest.rotation.x = Math.sin(t * 2) * 0.015;
        if (state === 'wave') {
          rz = -2.6 + Math.sin(t * 9) * 0.35; ra = 0;
          headG.rotation.z = 0.1;
        } else if (state === 'cheer') {
          lz = 2.7 + Math.sin(t * 7) * 0.2; rz = -2.7 - Math.sin(t * 7) * 0.2; la = ra = 0;
          body.position.y = Math.abs(Math.sin(t * 7)) * 0.12;
        } else if (state === 'dance') {
          // garba / dandiya step: bounce, clap the sticks high and low, small turn
          const d = t * 5 + phase * 0.2;
          body.position.y = Math.abs(Math.sin(d)) * 0.12;
          lz = 1.3 + Math.sin(d) * 0.9; rz = -1.3 + Math.sin(d) * 0.9; la = ra = -0.4;
          L.hip.rotation.x = Math.max(0, Math.sin(d)) * 0.5;
          R.hip.rotation.x = Math.max(0, -Math.sin(d)) * 0.5;
          L.knee.rotation.x = Math.max(0, Math.sin(d)) * 0.6;
          R.knee.rotation.x = Math.max(0, -Math.sin(d)) * 0.6;
          chest.rotation.y = Math.sin(d * 0.5) * 0.4;
        } else if (state === 'type') {
          la = ra = -1.1; lz = 0.25; rz = -0.25;
          L.sh.rotation.y = Math.sin(t * 14) * 0.08; R.sh.rotation.y = Math.cos(t * 13) * 0.08;
          headG.rotation.x = 0.25;
        }
      }
      L.sh.rotation.x = la; R.sh.rotation.x = ra;
      L.sh.rotation.z = lz; R.sh.rotation.z = rz;
    };
    g.pose('idle', 0, 0.016);
    return g;
  };

  // A small palette of real-looking variety for the crowd
  window.PEOPLE_LOOKS = [
    { top: 0x2f6db5, pants: 0x27324a, skin: 0xb07a52 },
    { top: 0xf4a322, pants: 0x3b2f2a, skin: 0xd09a72, bun: true, hair: 0x2b1d14 },
    { top: 0x0f766e, pants: 0x1c2433, skin: 0x9a6a46 },
    { top: 0xe0e4ea, pants: 0x355070, skin: 0xc58c64, bun: true },
    { top: 0x7c3aed, pants: 0x27324a, skin: 0xa8734d },
    { top: 0xbe123c, pants: 0xe9d6b0, skin: 0xd8a47e, bun: true, hair: 0x3a2a1e },
    { top: 0x16a34a, pants: 0x27324a, skin: 0x8f5f3e },
    { top: 0x1c2433, pants: 0x6b7280, skin: 0xc28a62 }
  ];
})();
