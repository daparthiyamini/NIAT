/* NIAT campus walk: intro, the student, walking, routing, the detail sheet. */
(function () {
  const T = window.THREE;
  const STOPS = window.NIAT_STOPS;
  const $ = (s) => document.querySelector(s);
  const body = document.body;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;

  /* ---------- plain-page version (also the no-WebGL fallback) ---------- */
  function buildList() {
    $('#list-in').innerHTML = STOPS.map((s, i) => `
      <section id="list-${s.id}" aria-labelledby="lh-${s.id}">
        <p class="stop-tag"><i>${i + 1}</i>${s.name}</p>
        <h2 id="lh-${s.id}">${s.title}</h2>
        <p class="lede">${s.lede}</p>
        ${s.body()}
      </section>`).join('');
    wireContent($('#list-in'), true);
  }
  function showList(on) {
    body.classList.toggle('is-list', on);
    $('#list').hidden = !on;
    if (on) { if (!$('#list-in').children.length) buildList(); window.scrollTo(0, 0); }
  }
  $('#to-list').addEventListener('click', () => showList(true));
  $('#to-walk').addEventListener('click', () => { if (!gl) return; showList(false); });

  /* ---------- interactive bits inside content ---------- */
  function wireContent(root, inList) {
    root.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', (e) => {
      e.preventDefault();
      const id = b.dataset.go;
      if (inList) { document.getElementById('list-' + id).scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); return; }
      closeSheet(); goTo(id);
    }));
    root.querySelectorAll('.filter').forEach(f => f.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      f.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      f.parentElement.querySelectorAll('.unis li').forEach(li => { li.hidden = b.dataset.st && li.dataset.st !== b.dataset.st; });
    }));
    root.querySelectorAll('.faq-tabs').forEach(tabs => {
      const show = (cat) => {
        tabs.querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', x.dataset.cat === cat));
        tabs.parentElement.querySelectorAll('.faqs details').forEach(d => { d.hidden = d.dataset.cat !== cat; });
      };
      tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(b.dataset.cat); });
      show(tabs.querySelector('button').dataset.cat);
    });
    root.querySelectorAll('.reel').forEach(r => {
      const v = r.querySelector('video'), b = r.querySelector('.reel-play');
      b.addEventListener('click', () => {
        root.querySelectorAll('.reel.playing').forEach(o => { if (o !== r) { o.classList.remove('playing'); o.querySelector('video').pause(); } });
        if (v.paused) { v.muted = false; v.play().catch(() => {}); r.classList.add('playing'); b.setAttribute('aria-label', 'Pause'); }
        else { v.pause(); r.classList.remove('playing'); }
      });
    });
  }

  /* ---------- headline decodes in, once ---------- */
  (function decode() {
    const h = document.querySelector('[data-decode]'); if (!h || reduced) return;
    const final = h.textContent, glyphs = '01<>/{}[]#$%&*+=ABCDEFXYZ';
    h.setAttribute('aria-label', final);
    const t0 = performance.now(), dur = 1300;
    (function step(now) {
      const k = Math.min(1, (now - t0) / dur);
      let out = '';
      for (let i = 0; i < final.length; i++) {
        const c = final[i], at = i / final.length;
        out += c === ' ' || c === ',' || c === '.' || k > at * 0.8 + 0.2 ? c : glyphs[(Math.random() * glyphs.length) | 0];
      }
      h.textContent = out;
      if (k < 1) requestAnimationFrame(step); else h.textContent = final;
    })(t0);
  })();

  /* ---------- renderer ---------- */
  let gl = null;
  const canvas = $('#gl');
  try {
    gl = new T.WebGLRenderer({ canvas, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
  } catch (e) { gl = null; }
  if (!gl) { $('#to-walk').hidden = true; showList(true); return; }
  gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2));
  gl.outputColorSpace = T.SRGBColorSpace;
  window.NIAT_CAMPUS_GL = gl; // for testing: renderer stats
  window.NIAT_CAMPUS_PROJECT = (id) => { const s = stops.find(x => x.id === id); const v = s.group.position.clone().setY(3).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;

  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const scene = new T.Scene();
  // dusk: deep blue overhead, a crimson-violet glow at the horizon
  const skyCv = document.createElement('canvas'); skyCv.width = 4; skyCv.height = 512;
  const sk = skyCv.getContext('2d'), sg = sk.createLinearGradient(0, 0, 0, 512);
  sg.addColorStop(0, '#05080f'); sg.addColorStop(0.5, '#0d1326'); sg.addColorStop(0.82, '#1a1c34'); sg.addColorStop(1, '#161b2e');
  sk.fillStyle = sg; sk.fillRect(0, 0, 4, 512);
  const skyT = new T.CanvasTexture(skyCv); skyT.colorSpace = T.SRGBColorSpace;
  scene.background = skyT;
  const FOG = 0x161b2e;
  scene.fog = new T.Fog(FOG, 80, 250);
  const pmrem = new T.PMREMGenerator(gl);
  scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  const camera = new T.PerspectiveCamera(50, 1, 0.5, 400);
  scene.add(new T.HemisphereLight(0x7d93d6, 0x1a1420, 0.9));
  const sun = new T.DirectionalLight(0xffc28a, 2.1);
  sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 140;
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04;
  const rim = new T.DirectionalLight(0x6d8cff, 0.7); rim.position.set(-40, 30, -60); scene.add(rim);
  scene.add(sun, sun.target);

  /* ---------- loading ---------- */
  const bar = $('#startbar'), startBtn = $('#start');
  const setLoad = (p) => { bar.style.width = p + '%'; const e = $('#pct'); if (e) e.textContent = p + '%'; };
  setLoad(20);
  let W, stops, player;
  const people = [];
  const fontReady = document.fonts ? Promise.race([document.fonts.load('600 40px Geist'), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
  fontReady.then(() => {
    setLoad(55);
    requestAnimationFrame(() => setTimeout(build, 30));
  });

  function build() {
    W = buildWorld(scene, STOPS);
    stops = W.stops;
    setLoad(80);

    player = makePerson({ top: 0xc0262d, pants: 0x1d2333, pack: 0x1d2333, skin: 0xb88259, shoes: 0xffffff });
    player.position.set(0, 0, 74); player.rotation.y = Math.PI;
    scene.add(player);
    // a soft light that travels with the student, so they read clearly at dusk
    const halo = new T.Mesh(new T.CircleGeometry(1.6, 40), new T.MeshBasicMaterial({ map: (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,200,140,.55)'); g.addColorStop(1, 'rgba(255,200,140,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); return new T.CanvasTexture(cv); })(), transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.04; player.add(halo);
    const pl = new T.PointLight(0xffc89a, 6, 9, 1.6); pl.position.set(0, 2.6, 1); player.add(pl);

    // crowd placed by the buildings
    let k = 0;
    W.crowd.forEach(c => {
      const look = Object.assign({}, PEOPLE_LOOKS[k++ % PEOPLE_LOOKS.length], c.sticks ? { sticks: true } : {});
      const p = makePerson(look);
      p.position.set(c.at[0], c.at[1], c.at[2]); p.rotation.y = c.face || 0;
      c.group.add(p); people.push({ p, state: c.state, off: Math.random() * 5 });
    });
    // students walking the ring
    for (let i = 0; i < 6; i++) {
      const p = makePerson(PEOPLE_LOOKS[(i * 3) % PEOPLE_LOOKS.length]);
      scene.add(p);
      people.push({ p, walker: true, at: (i / 6) * W.ringN + 20, dir: i % 2 ? 1 : -1, speed: 2.2 + (i % 3) * 0.4, side: i % 2 ? 1.1 : -1.1 });
    }
    screenTexture();
    buildNav();
    resize();
    // first frame compiles shaders; then enable start
    gl.compile(scene, camera);
    setLoad(100);
    setTimeout(() => {
      startBtn.disabled = false; $('#start-txt').textContent = 'Start the campus walk';
    }, 250);
    last = performance.now();
    requestAnimationFrame(loop);
  }

  /* Voices Theatre screen: a real clip when served over http, a photo when opened as a file */
  let screenVideo = null;
  function screenTexture() {
    const s = stops.screen; if (!s) return;
    let tex;
    if (/^https?:/.test(location.protocol)) {
      screenVideo = document.createElement('video');
      Object.assign(screenVideo, { src: '../assets/reels/student2.mp4', muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous' });
      screenVideo.setAttribute('playsinline', '');
      tex = new T.VideoTexture(screenVideo); tex.colorSpace = T.SRGBColorSpace;
    } else {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 292;
      const c = cv.getContext('2d'); c.fillStyle = '#1C2433'; c.fillRect(0, 0, 512, 292);
      tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
      const img = new Image(); img.onload = () => {
        c.drawImage(img, 0, 0, 512, 384, 0, -40, 512, 384);
        c.fillStyle = 'rgba(28,36,51,.45)'; c.fillRect(0, 0, 512, 292);
        c.fillStyle = '#fff'; c.beginPath(); c.arc(256, 146, 42, 0, 7); c.fill();
        c.fillStyle = '#991B1B'; c.beginPath(); c.moveTo(244, 122); c.lineTo(276, 146); c.lineTo(244, 170); c.fill();
        tex.needsUpdate = true;
      };
      img.src = (window.NIAT_PHOTOS && NIAT_PHOTOS.ieee2 && NIAT_PHOTOS.ieee2.src) || '';
    }
    const m = new T.Mesh(new T.PlaneGeometry(s.w, s.h), new T.MeshBasicMaterial({ map: tex }));
    m.position.set(...s.local); m.position.z += 0.03; s.group.add(m);
    m.traverse(o => { o.userData.stop = 'voices'; });
  }

  /* ---------- top nav: every stop, in order ---------- */
  const navBtns = {};
  function buildNav() {
    $('#stops').innerHTML = STOPS.map((s, i) => `<li><button type="button" data-id="${s.id}"><i>${i + 1}</i>${s.name}</button></li>`).join('');
    $('#stops').querySelectorAll('button').forEach(b => {
      navBtns[b.dataset.id] = b;
      b.addEventListener('click', () => { closeSheet(true); goTo(b.dataset.id); });
    });
    document.querySelectorAll('.top [data-go]').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); closeSheet(true); goTo(a.dataset.go); }));
    $('#logo').addEventListener('click', (e) => { e.preventDefault(); closeSheet(true); goTo('gate'); });
  }
  function markNav() {
    for (const id in navBtns) {
      const b = navBtns[id];
      b.setAttribute('aria-current', id === currentId);
      b.classList.toggle('seen', seen.has(id));
      b.classList.toggle('going', id === destId);
    }
    const a = navBtns[destId || currentId];
    if (a) a.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }

  /* ---------- state ---------- */
  let mode = 'intro';           // intro | play
  let path = [];                // points to walk through
  let destId = null;            // stop we're heading to
  let currentId = 'gate';
  const seen = new Set();
  let action = null, actionT = 0; // short one-off pose: wave / cheer
  let steer = null;             // held pointer target
  const keys = {};
  let sheetOpen = false;
  let speed = 6;

  /* ---------- start ---------- */
  startBtn.addEventListener('click', start);
  function start() {
    if (mode !== 'intro') return;
    mode = 'play'; body.classList.remove('is-intro');
    introBlend = 0;
    // walk in through the gate
    path = [new T.Vector3(0, 0, 66)]; speed = 4.5;
    destId = null; currentId = 'gate'; seen.add('gate'); markNav();
    const deep = location.hash.slice(1);
    setTimeout(() => {
      if (deep && stops.find(s => s.id === deep) && deep !== 'gate') goTo(deep);
      else hint(coarse ? 'Tap the ground to walk. Tap a building or a stop above to go there.' : 'Click the ground or use WASD to walk. Click a building or a stop above to go there.', 6000);
    }, reduced ? 0 : 1600);
  }
  let hintTimer;
  function hint(txt, ms) {
    const h = $('#hint'); h.textContent = txt; h.classList.add('on');
    clearTimeout(hintTimer); hintTimer = setTimeout(() => h.classList.remove('on'), ms || 3500);
  }

  /* ---------- routing along the paths ---------- */
  function nearestNode(p) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < W.nodes.length; i++) { const d = W.nodes[i].distanceToSquared(p); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  function route(a, b) {
    const n = W.nodes.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    dist[a] = 0;
    for (;;) {
      let u = -1, ud = Infinity;
      for (let i = 0; i < n; i++) if (!done[i] && dist[i] < ud) { ud = dist[i]; u = i; }
      if (u < 0 || u === b) break;
      done[u] = 1;
      for (const v of W.adj[u]) { const d = ud + W.nodes[u].distanceTo(W.nodes[v]); if (d < dist[v]) { dist[v] = d; prev[v] = u; } }
    }
    const out = []; for (let u = b; u >= 0; u = prev[u]) out.push(W.nodes[u]);
    return out.reverse();
  }
  function stopById(id) { return stops.find(s => s.id === id); }
  function stopData(id) { return STOPS.find(s => s.id === id); }

  function goTo(id) {
    if (mode !== 'play') return;
    const s = stopById(id); if (!s) return;
    const from = player.position;
    if (from.distanceTo(s.door) < 1.2) { arrive(s); return; }
    const a = nearestNode(from), pts = route(a, s.node);
    const thin = pts.filter((p, i) => i % 3 === 0 || i === pts.length - 1);
    path = thin.map(p => p.clone()); path.push(s.door.clone());
    if (from.distanceTo(path[0]) < 2.5) path.shift();
    let len = 0, q = from.clone(); for (const p of path) { len += q.distanceTo(p); q = p; }
    speed = Math.min(18, Math.max(6, len / 6));
    destId = id; action = null; markNav();
    W.route.set([from.clone()].concat(path));
    $('#travel-txt').innerHTML = `Walking to ${stopData(id).name} <span class="mono" id="eta"></span>`;
    tripLen = len;
    $('#travel').classList.toggle('on', len > 12);
    $('#hint').classList.remove('on');
    if (reduced) skip();
  }
  function skip() {
    if (!destId) return;
    const s = stopById(destId);
    player.position.copy(s.door); path = [];
    camPos.copy(player.position).add(camOffset()); // jump the camera too
    arrive(s);
  }
  $('#skip').addEventListener('click', skip);

  function arrive(s) {
    path = []; destId = null; W.route.clear(); $('#travel').classList.remove('on');
    currentId = s.id; seen.add(s.id);
    faceTo = Math.atan2(s.normal.x, s.normal.z);
    action = s.id === 'fest' ? 'dance' : s.id === 'arena' ? 'cheer' : 'wave'; actionT = s.id === 'fest' ? 1.6 : 0.9;
    markNav();
    setTimeout(() => { if (!destId && currentId === s.id) openSheet(s.id); }, reduced ? 0 : 650);
  }
  let faceTo = null, tripLen = 0;

  /* ---------- sheet ---------- */
  const sheet = $('#sheet');
  let lastFocus = null;
  function openSheet(id) {
    const d = stopData(id), i = STOPS.indexOf(d);
    $('#sheet-num').textContent = i + 1;
    $('#sheet-place').textContent = d.name;
    $('#sheet-code').textContent = `${String(i + 1).padStart(2, '0')}/${STOPS.length}`;
    $('#sheet-h').textContent = d.title;
    $('#sheet-lede').textContent = d.lede;
    $('#sheet-content').innerHTML = d.body();
    wireContent($('#sheet-content'), false);
    const nx = STOPS[i + 1];
    const nb = $('#sheet-next');
    if (nx) { nb.innerHTML = `Next stop: ${nx.name}`; nb.dataset.go = nx.id; }
    else { nb.innerHTML = 'Back to the main gate'; nb.dataset.go = 'gate'; }
    sheet.hidden = false; lastFocus = document.activeElement;
    requestAnimationFrame(() => { sheet.classList.add('on'); body.classList.add('sheet-open'); });
    sheetOpen = true;
    $('#sheet-body').scrollTop = 0;
    setTimeout(() => $('#sheet-body').focus({ preventScroll: true }), 60);
    history.replaceState(null, '', '#' + id);
  }
  function closeSheet(quick) {
    if (!sheetOpen) return;
    sheetOpen = false;
    sheet.classList.remove('on'); body.classList.remove('sheet-open');
    sheet.querySelectorAll('video').forEach(v => v.pause());
    setTimeout(() => { if (!sheetOpen) sheet.hidden = true; }, quick ? 0 : 500);
    if (lastFocus && lastFocus.focus && !quick) lastFocus.focus({ preventScroll: true });
  }
  $('#sheet-x').addEventListener('click', () => closeSheet());
  $('#sheet-back').addEventListener('click', () => closeSheet());
  $('#sheet-next').addEventListener('click', (e) => { const id = e.currentTarget.dataset.go; closeSheet(true); goTo(id); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  // swipe the sheet down to close (mobile)
  (() => {
    let y0 = null;
    $('#grip').parentElement.addEventListener('touchstart', (e) => { if ($('#sheet-body').scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
    sheet.addEventListener('touchmove', (e) => { if (y0 === null) return; const dy = e.touches[0].clientY - y0; if (dy > 0) sheet.style.transform = `translateY(${dy}px)`; }, { passive: true });
    sheet.addEventListener('touchend', (e) => { if (y0 === null) return; const dy = e.changedTouches[0].clientY - y0; sheet.style.transform = ''; y0 = null; if (dy > 110) closeSheet(); });
  })();

  /* ---------- the prompt at the bottom ---------- */
  const prompt = $('#prompt');
  let promptFor = null, promptKind = null;
  function updatePrompt() {
    if (mode !== 'play' || sheetOpen || destId) { prompt.hidden = true; if (W) W.setBeacon(sheetOpen ? stopById(currentId).door : null); return; }
    let near = null, nd = 3.4;
    for (const s of stops) { const d = s.door.distanceTo(player.position); if (d < nd) { nd = d; near = s; } }
    let kind, id;
    W.setBeacon(near ? near.door : null);
    if (near) { kind = 'enter'; id = near.id; }
    else {
      const i = STOPS.findIndex(s => s.id === currentId);
      const nx = STOPS[i + 1] || STOPS[0]; kind = 'next'; id = nx.id;
    }
    if (id !== promptFor || kind !== promptKind) {
      promptFor = id; promptKind = kind;
      const d = stopData(id);
      prompt.className = kind === 'enter' ? 'enter' : '';
      prompt.innerHTML = kind === 'enter'
        ? `<span class="pk">You’re at</span> <b>Go into ${d.name}</b>`
        : `<span class="pk">Next stop</span> <b>${d.name}</b><svg class="go-arrow" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h11M10 4l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }
    prompt.hidden = false;
  }
  prompt.addEventListener('click', () => {
    if (promptKind === 'enter') { const s = stopById(promptFor); faceTo = Math.atan2(s.normal.x, s.normal.z); currentId = s.id; seen.add(s.id); markNav(); openSheet(s.id); }
    else goTo(promptFor);
  });

  /* ---------- input: tap, hold-to-steer, keys ---------- */
  const ray = new T.Raycaster(), ndc = new T.Vector2(), groundPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function toNdc(e) { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
  function groundAt(e) { toNdc(e); const p = new T.Vector3(); return ray.ray.intersectPlane(groundPlane, p) ? p : null; }
  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'play') return;
    if (sheetOpen) { closeSheet(); return; }
    down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, held: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    if (down.held || moved > 14 || performance.now() - down.t > 260) {
      down.held = true; const g = groundAt(e); if (g) { steer = g; cancelTrip(); }
    }
  });
  addEventListener('pointerup', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const wasHeld = down.held; down = null; steer = null;
    if (wasHeld) return;
    // a tap: a building first, else walk to the spot
    toNdc(e);
    const hit = ray.intersectObjects(W.pickables, true).find(h => h.object.userData.stop);
    // a building you're already standing at: the tap means "walk there", the button below opens it
    const here = hit && hit.object.userData.stop === currentId && stopById(currentId).door.distanceTo(player.position) < 4;
    if (hit && !here) { goTo(hit.object.userData.stop); return; }
    const g = groundAt(e);
    if (g) { cancelTrip(); path = [g]; speed = 6; tapMark(g); }
  });
  function cancelTrip() { W.route.clear(); if (destId) { destId = null; $('#travel').classList.remove('on'); markNav(); } path = []; }
  addEventListener('keydown', (e) => {
    if (mode !== 'play' || e.target.closest && e.target.closest('input, textarea')) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      if (sheetOpen && k.startsWith('arrow')) return; // let the sheet scroll
      keys[k] = true; cancelTrip(); if (sheetOpen) closeSheet(true);
      if (k.startsWith('arrow')) e.preventDefault();
    }
    if (k === 'enter' && !sheetOpen && promptKind === 'enter' && document.activeElement === document.body) prompt.click();
  });
  addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  // little ring where you tapped
  const tapRing = new T.Mesh(new T.RingGeometry(0.4, 0.62, 24), new T.MeshBasicMaterial({ color: 0xf5b54a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
  tapRing.rotation.x = -Math.PI / 2; scene.add(tapRing);
  let tapT = 1;
  function tapMark(p) { tapRing.position.copy(p).setY(0.08); tapT = 0; }

  /* ---------- camera ---------- */
  const camPos = new T.Vector3(), camLook = new T.Vector3();
  let introBlend = 1, sheetShift = 0, focusK = 0;
  const focusAt = new T.Vector3();
  function portrait() { return innerHeight > innerWidth * 1.1; }
  function camOffset() { return portrait() ? new T.Vector3(0, 17, 19) : new T.Vector3(0, 13, 16); }
  function resize() {
    const w = innerWidth, h = innerHeight;
    gl.setSize(w, h, false); camera.aspect = w / h; camera.fov = portrait() ? 58 : 46; camera.updateProjectionMatrix();
    if (W) { const k = h * gl.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360)); W.glowMat.uniforms.scale.value = k; W.moteMat.uniforms.scale.value = k; }
  }
  addEventListener('resize', resize);

  /* ---------- main loop ---------- */
  let last = 0, time = 0;
  const tmp = new T.Vector3(), lead = new T.Vector3();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
    if (mode === 'play') movePlayer(dt);
    else player.pose('idle', time, dt);

    // people
    for (const o of people) {
      if (o.walker) {
        const N = W.ringN; o.at = (o.at + o.dir * o.speed * dt / 1.1 + N) % N;
        const i = Math.floor(o.at), a = W.nodes[i], b = W.nodes[(i + 1) % N];
        const dir = tmp.copy(b).sub(a).normalize();
        o.p.position.set(a.x + (b.x - a.x) * (o.at - i) - dir.z * o.side, 0, a.z + (b.z - a.z) * (o.at - i) + dir.x * o.side);
        o.p.rotation.y = Math.atan2(dir.x * o.dir, dir.z * o.dir);
        o.p.pose('walk', time, dt);
      } else o.p.pose(o.state, time + o.off, dt);
    }
    for (const f of W.anim) f(time, dt);

    // camera: overview orbit on the intro, then follow the student
    const pp = player.position;
    const off = camOffset();
    // frame the building when you're at its door or reading about it
    const here = stopById(currentId);
    const atDoor = here && !destId && !path.length && here.door.distanceTo(pp) < 4;
    focusK += ((sheetOpen ? 1 : atDoor ? 0.45 : 0) - focusK) * (1 - Math.exp(-dt * 3));
    if (here) focusAt.copy(here.group.position).setY(2.6);
    lead.lerp(path.length || steer ? tmp.set(Math.sin(player.rotation.y), 0, Math.cos(player.rotation.y)).multiplyScalar(2.5) : tmp.set(0, 0, 0), 1 - Math.exp(-dt * 2));
    const followLook = new T.Vector3(pp.x + lead.x, 1.4, pp.z + lead.z - 2);
    if (focusK > 0.001) followLook.lerp(focusAt, focusK);
    if (mode === 'intro') {
      const a = reduced ? 0.4 : time * 0.05 + 0.4;
      const R = portrait() ? 130 : 112;
      camPos.set(Math.sin(a) * R, portrait() ? 92 : 70, Math.cos(a) * R + 10);
      camLook.set(0, 0, portrait() ? 12 : 4);
    } else {
      introBlend = Math.min(1, introBlend + dt / (reduced ? 0.01 : 2.4));
      const e = 1 - Math.pow(1 - introBlend, 3);
      const k = introBlend < 1 ? e : 1 - Math.exp(-dt * 4);
      camPos.lerp(new T.Vector3().copy(followLook).setY(0).add(off).add(new T.Vector3(0, 0, 2 + focusK * 3)), k);
      camLook.lerp(followLook, introBlend < 1 ? e : 1 - Math.exp(-dt * 5));
    }
    camera.position.copy(camPos); camera.lookAt(camLook);
    // when the sheet covers part of the screen, slide the picture so the student stays visible
    const target = sheetOpen ? 1 : 0; sheetShift += (target - sheetShift) * (1 - Math.exp(-dt * 6));
    if (sheetShift > 0.001) {
      const w = innerWidth, h = innerHeight;
      if (w >= 900) camera.setViewOffset(w, h, 230 * sheetShift, 0, w, h);
      else camera.setViewOffset(w, h, 0, h * 0.25 * sheetShift, w, h);
    } else camera.clearViewOffset();

    sun.position.set(pp.x + 42, 34, pp.z + 18); sun.target.position.set(pp.x, 0, pp.z);
    stops.forEach(s => { s.mat.material.opacity = 0.55 + Math.sin(time * 3 + s.i) * 0.35; s.mat.scale.setScalar(s.id === destId ? 1.25 : 1); });
    if (tapT < 1) { tapT += dt * 1.6; tapRing.material.opacity = (1 - tapT) * 0.9; tapRing.scale.setScalar(1 + tapT); }
    if (screenVideo) { const near = stops.screen.pos.distanceTo(pp) < 30; if (near && screenVideo.paused) screenVideo.play().catch(() => {}); else if (!near && !screenVideo.paused) screenVideo.pause(); }

    updatePrompt();
    hudTick(dt);
    gl.render(scene, camera);
    requestAnimationFrame(loop);
  }

  /* ---------- HUD: radar minimap, coordinates, distance left ---------- */
  const radar = $('#radar'), rc = $('#radar-cv').getContext('2d');
  let hudT = 0, sweep = 0;
  const toR = (x, z) => [100 + x * 1.28, 100 + (z - 13) * 1.28];
  function hudTick(dt) {
    sweep += dt * 1.6; hudT += dt;
    if (mode !== 'play') return;
    if (hudT < 1 / 30) return; hudT = 0;
    const c = rc; c.clearRect(0, 0, 200, 200);
    c.save(); c.beginPath(); c.arc(100, 100, 98, 0, 7); c.clip();
    c.fillStyle = 'rgba(8,12,22,.82)'; c.fillRect(0, 0, 200, 200);
    c.strokeStyle = 'rgba(79,216,255,.14)'; c.lineWidth = 1;
    for (const r of [30, 60, 90]) { c.beginPath(); c.arc(100, 100, r, 0, 7); c.stroke(); }
    c.beginPath(); c.moveTo(100, 0); c.lineTo(100, 200); c.moveTo(0, 100); c.lineTo(200, 100); c.stroke();
    // the paths
    c.strokeStyle = 'rgba(143,168,255,.55)'; c.lineWidth = 2; c.beginPath();
    for (let i = 0; i <= W.ringN; i++) { const n = W.nodes[i % W.ringN], [x, y] = toR(n.x, n.z); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    const s0 = toR(W.nodes[0].x, W.nodes[0].z), s1 = toR(W.nodes[W.nodes.length - 1].x, W.nodes[W.nodes.length - 1].z);
    c.moveTo(...s0); c.lineTo(...s1); c.stroke();
    // sweep
    const g = c.createConicGradient ? c.createConicGradient(sweep, 100, 100) : null;
    if (g) { g.addColorStop(0, 'rgba(79,216,255,.28)'); g.addColorStop(0.12, 'rgba(79,216,255,0)'); g.addColorStop(1, 'rgba(79,216,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 200, 200); }
    // stops
    for (const s of stops) {
      const [x, y] = toR(s.door.x, s.door.z), cur = s.id === currentId, dst = s.id === destId;
      c.fillStyle = dst ? '#F5B54A' : cur ? '#E5484D' : seen.has(s.id) ? 'rgba(245,181,74,.75)' : 'rgba(230,236,250,.6)';
      c.beginPath(); c.arc(x, y, cur || dst ? 6 : 4, 0, 7); c.fill();
    }
    // you
    const [px, py] = toR(player.position.x, player.position.z);
    c.fillStyle = '#4FD8FF'; c.shadowColor = '#4FD8FF'; c.shadowBlur = 10;
    c.beginPath(); const a = player.rotation.y;
    c.moveTo(px + Math.sin(a) * 9, py + Math.cos(a) * 9); c.lineTo(px + Math.sin(a + 2.5) * 6, py + Math.cos(a + 2.5) * 6); c.lineTo(px + Math.sin(a - 2.5) * 6, py + Math.cos(a - 2.5) * 6); c.fill();
    c.shadowBlur = 0; c.restore();
    c.strokeStyle = 'rgba(79,216,255,.45)'; c.lineWidth = 2; c.beginPath(); c.arc(100, 100, 98, 0, 7); c.stroke();
    // readouts
    const p = player.position;
    coords.textContent = `X ${p.x.toFixed(1).padStart(6, ' ')}  Z ${p.z.toFixed(1).padStart(6, ' ')}  ${String(STOPS.findIndex(s => s.id === currentId) + 1).padStart(2, '0')}/${STOPS.length}`;
    const eta = document.getElementById('eta');
    if (eta && destId) { let L = 0, q = p; for (const n of path) { L += q.distanceTo(n); q = n; } eta.textContent = `${Math.round(L)} m`; }
  }
  const coords = $('#coords');
  radar.addEventListener('click', (e) => {
    const r = radar.getBoundingClientRect(), k = 200 / r.width;
    const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    let best = null, bd = 22;
    for (const s of stops) { const [sx, sy] = toR(s.door.x, s.door.z), d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = s; } }
    if (best) { closeSheet(true); goTo(best.id); }
  });

  function movePlayer(dt) {
    const p = player.position;
    let dir = null, spd = speed;
    // keyboard
    const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    const kz = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    if (kx || kz) { dir = new T.Vector3(kx, 0, kz).normalize(); spd = 7; }
    else if (steer) { const d = steer.clone().sub(p); d.y = 0; if (d.length() > 0.6) { dir = d.normalize(); spd = 7; } }
    else if (path.length) {
      const d = path[0].clone().sub(p); d.y = 0; const L = d.length();
      if (L < Math.max(0.35, spd * dt * 1.2)) { path.shift(); if (!path.length) { p.x += d.x; p.z += d.z; if (destId) arrive(stopById(destId)); } }
      else dir = d.normalize();
    }
    let state = 'idle';
    if (dir) {
      const step = spd * dt;
      p.addScaledVector(dir, step);
      if (!destId) collide(p);
      const yaw = Math.atan2(dir.x, dir.z);
      player.rotation.y = turn(player.rotation.y, yaw, dt * 12);
      state = spd > 9 ? 'run' : 'walk'; action = null; faceTo = null;
    } else {
      if (faceTo !== null) player.rotation.y = turn(player.rotation.y, faceTo, dt * 8);
      if (action) { actionT -= dt; state = action; if (actionT <= 0) action = null; }
    }
    // keep inside the campus
    const r = Math.hypot(p.x / 1.1, p.z); if (r > 120) p.multiplyScalar(120 / r);
    player.pose(state, time, dt);
  }
  function collide(p) {
    for (const c of W.colliders) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + 0.45;
      if (d < m && d > 0.0001) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; }
    }
  }
  function turn(a, b, k) {
    let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    return a + d * Math.min(1, k);
  }
})();
