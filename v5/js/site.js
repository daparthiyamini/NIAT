/* v5 page logic: story time, overlays, and one distinct motion per section */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (v, a, b) => clamp((v - a) / (b - a));
const ease = x => x * x * (3 - 2 * x);
const D = window.D;
const IMG = n => `img/${n}.webp`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- smooth scroll ---------- */
gsap.registerPlugin(ScrollTrigger);
const lenis = new Lenis({ lerp: .09, smoothWheel: !still });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
window.Site = { lenis, refresh: () => ScrollTrigger.refresh() };
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const id = a.getAttribute('href'); if (id.length < 2) return;
  const el = $(id); if (!el) return; e.preventDefault(); lenis.scrollTo(el, { duration: 1.6 });
}));

/* ---------- mask lines: wrap each line so it can slide up ---------- */
$$('.mask>span, .reveal>span').forEach(s => { s.innerHTML = `<i>${s.innerHTML}</i>`; });
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .3 });
$$('.reveal').forEach(el => io.observe(el));

/* ================= the story ================= */
const story = $('#story'), beats = $$('[data-t]', story).map(el => {
  const [a, b] = el.dataset.t.split(',').map(Number); return { el, a, b };
});
const W = () => window.World;
const labelsEl = $('#labels'), pinPool = [];
const tAlt = $('#t-alt'), tRpm = $('#t-rpm');
const years = $$('.years li'), stats = $$('.stack .stat');
const climbPct = $('#climbpct'), climbBar = $('#climbbar');
const count35 = $('.beat-map .count');
let storyT = 0, inStory = true;
ScrollTrigger.create({
  trigger: story, start: 'top top', end: 'bottom bottom',
  onUpdate: s => { storyT = s.progress * 10.3; },
  onToggle: s => { inStory = s.isActive || s.progress < 1; },
});
const canvas = $('#world'), flash = $('#flash');
function storyTick() {
  const t = storyT, w = W();
  if (w) { w.t = Math.min(10, t); }
  // overlays fade in and out across their window
  for (const b of beats) {
    const span = b.b - b.a, fin = Math.min(.18, span * .25);
    const k = (b.a <= 0 ? 1 : seg(t, b.a, b.a + fin)) * (1 - seg(t, b.b - fin, b.b));
    const on = k > .01;
    b.el.classList.toggle('on', on);
    if (on || b.el.style.opacity !== '0') {
      b.el.style.opacity = k.toFixed(3);
      if (!b.el.classList.contains('beat-climb') && !b.el.classList.contains('telemetry')) {
        const y = (1 - k) * (t < b.a + fin ? 30 : -30);
        b.el.style.translate = `0 ${y.toFixed(1)}px`;
      }
    }
  }
  // giant word: letters drift apart as the drone climbs through them
  const g = $('.giant'); if (g) { const k = seg(t, 1.55, 2.2); g.style.letterSpacing = `${-.06 + k * .08}em`; g.style.scale = 1 + k * .25; }
  // telemetry
  if (w && w.telemetry) {
    tAlt.textContent = (w.set === 'A' ? w.telemetry.alt * 10 : w.telemetry.alt).toFixed(1);
    tRpm.textContent = w.telemetry.rpm || 0;
  }
  // map labels follow their beacons
  const L = (w && w.labels) || [];
  while (pinPool.length < L.length) { const p = document.createElement('span'); p.className = 'pin'; labelsEl.appendChild(p); pinPool.push(p); }
  pinPool.forEach((p, i) => {
    const l = L[i];
    if (!l || t < 3 || t > 6) { p.style.opacity = 0; return; }
    if (p.textContent !== l.name) p.textContent = l.name;
    p.style.opacity = l.o * (1 - seg(t, 5.6, 6)) * (innerWidth < 900 ? seg(t, 4.15, 4.3) : 1);
    p.style.transform = `translate(${l.x}px,${l.y}px) translate(-50%,-150%)`;
  });
  if (count35) count35.textContent = Math.round(seg(t, 3.1, 4.3) * 35);
  // the climb: years, stacking stats, altitude
  const ck = ease(seg(seg(t, 6, 9.6), 0, .86));
  climbPct.textContent = Math.round(ck * 100);
  climbBar.style.transform = `scaleX(${ck})`;
  let cur = 0;
  years.forEach((li, i) => { const on = ck >= +li.dataset.at; li.classList.toggle('on', on); if (on) cur = i; });
  years.forEach((li, i) => li.classList.toggle('cur', i === cur));
  stats.forEach(s => s.classList.toggle('on', ck >= +s.dataset.at));
  // cut between sets with a flash of light
  const fl = Math.max(1 - Math.abs(t - 3) / .12, 1 - Math.abs(t - 6) / .12, 0);
  flash.style.opacity = fl.toFixed(3);
  // leave the 3D world once the page takes over
  const past = story.getBoundingClientRect().bottom < innerHeight * .02;
  if (w) w.active = !past;
  canvas.style.opacity = past ? 0 : 1;
  labelsEl.style.opacity = past ? 0 : 1;
}

/* ---------- rail, nav, skip ---------- */
const railLis = $$('.rail li'), railFill = $('#railfill'), rail = $('.rail'), nav = $('.nav'), skip = $('#skip');
const chapters = [() => storyT < 3, () => storyT < 6, () => storyT <= 10.2];
const secCh = [['#offers', 3], ['#wins', 3], ['#founders', 3], ['#life', 4], ['#people', 4], ['#plan', 5], ['#campuses', 5], ['#faq', 5], ['#launch', 5]].map(([s, c]) => [$(s), c]);
let lastY = 0;
function chromeTick() {
  const y = scrollY, H = document.documentElement.scrollHeight - innerHeight;
  railFill.style.transform = `scaleX(${clamp(y / H)})`;
  let ch = 0;
  const sb = story.getBoundingClientRect().bottom;
  if (sb > innerHeight * .5) ch = chapters.findIndex(f => f());
  else for (const [el, c] of secCh) if (el.getBoundingClientRect().top < innerHeight * .5) ch = c;
  railLis.forEach((li, i) => li.classList.toggle('on', i === ch));
  // light rail over paper sections
  const under = document.elementsFromPoint(40, innerHeight - 30).find(e => e.classList && e.classList.contains('sec'));
  rail.classList.toggle('light', !!(under && under.classList.contains('paper')));
  skip.classList.toggle('gone', sb < innerHeight * 1.2);
  nav.classList.toggle('solid', sb < 80);
  nav.classList.toggle('hide', y > lastY + 4 && sb < 0 && y > 400);
  if (y < lastY - 4) nav.classList.remove('hide');
  lastY = y;
}
skip.addEventListener('click', () => lenis.scrollTo('#offers', { duration: 2.2 }));

gsap.ticker.add(() => { storyTick(); chromeTick(); });

/* ================= 04 catch the offers ================= */
function catchGame() {
  const box = $('#catch'), cv = $('#catchcv'), ctx = cv.getContext('2d');
  const sumEl = $('#catchsum'), nEl = $('#catchn'), hint = $('#catchhint');
  const pool = D.interns.map(r => ({ img: r[0], name: r[1], role: r[2], amt: r[3] }));
  const faces = {};
  pool.forEach(p => { const im = new Image(); im.src = IMG(p.img); faces[p.img] = im; });
  let w = 0, h = 0, dpr = 1, vis = false, user = false, userT = 0, px = .5;
  const tick = [], bits = [];
  const drone = { x: 0, dir: 1 };
  const catcher = { x: .5, face: pool[13], bump: 0, name: '', nameT: 0 };
  let total = 0, n = 0, spawnT = 0, seq = 0;
  const fit = () => { const r = box.getBoundingClientRect(); dpr = Math.min(devicePixelRatio, 2); w = r.width; h = r.height; cv.width = w * dpr; cv.height = h * dpr; };
  fit(); addEventListener('resize', fit);
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }, { threshold: .1 }).observe(box);
  const setX = e => { const r = cv.getBoundingClientRect(); px = clamp((e.clientX - r.left) / r.width); user = true; userT = performance.now(); hint.textContent = 'You’re flying · catch the tickets'; };
  cv.addEventListener('pointermove', setX); cv.addEventListener('pointerdown', setX);
  const rupee = s => +String(s).replace(/[^\d]/g, '').slice(0, 7) || 0;
  const fmt = v => '₹' + v.toLocaleString('en-IN');
  let last = performance.now();
  function rr(x, y, ww, hh, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + ww, y, x + ww, y + hh, r); ctx.arcTo(x + ww, y + hh, x, y + hh, r); ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + ww, y, r); ctx.closePath(); }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!vis) return;
    if (user && now - userT > 3500) { user = false; hint.textContent = 'Auto-pilot · move your cursor here to take over'; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    // skyline
    ctx.fillStyle = 'rgba(26,7,9,.55)';
    for (let i = 0; i < 24; i++) { const bw = w / 24, bh = 40 + ((i * 53) % 90); ctx.fillRect(i * bw, h - bh, bw - 3, bh); }
    // drone sweeps across the top
    drone.x += drone.dir * dt * w * .22;
    if (drone.x > w - 60) drone.dir = -1; if (drone.x < 60) drone.dir = 1;
    const dy = 54 + Math.sin(now / 400) * 6;
    ctx.save(); ctx.translate(drone.x, dy); ctx.rotate(drone.dir * .08);
    ctx.fillStyle = '#FEF7F1'; rr(-22, -8, 44, 16, 6); ctx.fill();
    ctx.strokeStyle = '#FFB218'; ctx.lineWidth = 2;
    for (const sx of [-30, 30]) { ctx.beginPath(); ctx.moveTo(sx * .6, 0); ctx.lineTo(sx, -6); ctx.stroke(); ctx.beginPath(); ctx.ellipse(sx, -8, 16, 3, 0, 0, 7); ctx.globalAlpha = .6; ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.fillStyle = '#FFB218'; ctx.beginPath(); ctx.arc(0, 4, 3, 0, 7); ctx.fill();
    ctx.restore();
    // drop
    spawnT -= dt;
    if (spawnT <= 0) { spawnT = .9 + Math.random() * .7; const p = pool[seq++ % pool.length]; tick.push({ x: drone.x, y: dy + 12, vy: 40, rot: (Math.random() - .5) * .6, vr: (Math.random() - .5) * 2, p }); }
    // catcher: auto-pilot chases the lowest ticket
    let target = px;
    if (!user) { const low = tick.filter(k => k.y < h - 60).sort((a, b) => b.y - a.y)[0]; target = low ? low.x / w : .5 + Math.sin(now / 1300) * .25; }
    catcher.x += (target - catcher.x) * Math.min(1, dt * (user ? 14 : 3.2));
    const cx = catcher.x * w, cy = h - 110;
    // tickets
    for (let i = tick.length - 1; i >= 0; i--) {
      const k = tick[i]; k.vy += 120 * dt; k.y += k.vy * dt; k.rot += k.vr * dt; k.x += Math.sin(now / 300 + i) * .3;
      if (k.y > cy - 34 && k.y < cy + 10 && Math.abs(k.x - cx) < 70) {
        tick.splice(i, 1); total += rupee(k.p.amt); n++; catcher.face = k.p; catcher.bump = 1; catcher.nameT = 2.2;
        sumEl.textContent = fmt(total); nEl.textContent = `${n} offer${n > 1 ? 's' : ''}`;
        for (let j = 0; j < 22; j++) bits.push({ x: cx, y: cy - 30, vx: (Math.random() - .5) * 320, vy: -Math.random() * 320 - 60, l: 1, c: Math.random() < .5 ? '#FFB218' : '#FEF7F1' });
        continue;
      }
      if (k.y > h + 40) { tick.splice(i, 1); continue; }
      ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.rot);
      ctx.fillStyle = '#FEF7F1'; rr(-46, -20, 92, 40, 6); ctx.fill();
      ctx.fillStyle = '#991B1B'; rr(-46, -20, 22, 40, 6); ctx.fill(); ctx.fillRect(-30, -20, 6, 40);
      ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(36,22,26,.3)'; ctx.beginPath(); ctx.moveTo(-22, -18); ctx.lineTo(-22, 18); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#24161A'; ctx.font = '700 15px Grotesk, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(k.p.amt.split('–')[0], 12, -2);
      ctx.font = '400 8px Mono, monospace'; ctx.fillStyle = 'rgba(36,22,26,.6)'; ctx.fillText('STIPEND', 12, 12);
      ctx.restore();
    }
    // catcher: a NIATian with arms up
    catcher.bump *= .9; catcher.nameT -= dt;
    const bob = Math.sin(now / 160) * 2 - catcher.bump * 10;
    ctx.save(); ctx.translate(cx, cy + bob); ctx.scale(1.35, 1.35);
    ctx.strokeStyle = '#FEF7F1'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    const arm = 18 + catcher.bump * 10;
    ctx.beginPath(); ctx.moveTo(-18, 26); ctx.lineTo(-40, -arm); ctx.moveTo(18, 26); ctx.lineTo(40, -arm); ctx.stroke();
    ctx.fillStyle = '#991B1B'; rr(-24, 18, 48, 70, 14); ctx.fill();
    ctx.fillStyle = '#FFB218'; ctx.fillRect(-4, 30, 8, 10);
    const im = faces[catcher.face.img];
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.closePath(); ctx.fillStyle = '#ddd'; ctx.fill(); ctx.clip();
    if (im.complete && im.naturalWidth) { const s = 48 / Math.min(im.naturalWidth, im.naturalHeight); ctx.drawImage(im, -im.naturalWidth * s / 2, -26, im.naturalWidth * s, im.naturalHeight * s); }
    ctx.restore();
    ctx.strokeStyle = '#FFB218'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.stroke();
    ctx.restore();
    if (catcher.nameT > 0) {
      const a = clamp(catcher.nameT); const f = catcher.face;
      ctx.globalAlpha = a; ctx.font = '700 13px Grotesk, sans-serif'; const tw = Math.max(ctx.measureText(f.name).width, 120) + 28;
      const bx = clamp(cx - tw / 2, 10, w - tw - 10), by = cy - 110;
      ctx.fillStyle = 'rgba(26,7,9,.85)'; rr(bx, by, tw, 44, 10); ctx.fill();
      ctx.fillStyle = '#FEF7F1'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(f.name, bx + 14, by + 19);
      ctx.font = '400 10px Mono, monospace'; ctx.fillStyle = '#FFB218'; ctx.fillText(`${f.role.toUpperCase()} · ${f.amt}`.slice(0, 40), bx + 14, by + 34);
      ctx.globalAlpha = 1;
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.vy += 600 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.l -= dt * 1.3;
      if (b.l <= 0) { bits.splice(i, 1); continue; }
      ctx.globalAlpha = b.l; ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, 5, 3); ctx.globalAlpha = 1;
    }
  }
  requestAnimationFrame(loop);
}

/* ---------- boarding-pass tickets, draggable ---------- */
function tickets() {
  const row = $('#tix');
  row.innerHTML = D.interns.map((r, i) => `
    <article class="tix" data-fx>
      <div class="tix-h"><span>NIAT · ${String(i + 1).padStart(3, '0')}</span><b>${esc(r[4].toUpperCase())}</b></div>
      <figure><img src="${IMG(r[0])}" alt="${esc(r[1])}" loading="lazy"></figure>
      <div class="tix-b"><h4>${esc(r[1])}</h4><p>${esc(r[2])}</p><div class="tix-amt"><b>${esc(r[3])}</b><span>stipend</span></div></div>
    </article>`).join('') + D.earners.map(r => `
    <article class="tix earned" data-fx>
      <div class="tix-h"><span>TOTAL EARNED</span><b>IN COLLEGE</b></div>
      <figure><img src="${IMG(r[0])}" alt="${esc(r[1])}" loading="lazy"></figure>
      <div class="tix-b"><h4>${esc(r[1])}</h4><p>Total stipend so far</p><div class="tix-amt"><b>${esc(r[2])}</b><span>earned</span></div></div>
    </article>`).join('');
  dragRow(row);
  $$('[data-row]').forEach(b => b.addEventListener('click', () => { const r = $('#' + b.dataset.row); r.scrollBy({ left: +b.dataset.dir * 540, behavior: 'smooth' }); }));
}
function dragRow(row) {
  let d = null, v = 0, raf = 0;
  row.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; d = { x: e.clientX, s: row.scrollLeft, moved: false, lx: e.clientX }; cancelAnimationFrame(raf); });
  addEventListener('pointermove', e => {
    if (!d) return;
    const dx = e.clientX - d.x; if (Math.abs(dx) > 4) { d.moved = true; row.classList.add('drag'); }
    v = e.clientX - d.lx; d.lx = e.clientX; row.scrollLeft = d.s - dx;
  });
  addEventListener('pointerup', () => {
    if (!d) return; d = null; row.classList.remove('drag');
    const glide = () => { v *= .94; row.scrollLeft -= v; if (Math.abs(v) > .4) raf = requestAnimationFrame(glide); };
    glide();
  });
  row.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) e.stopPropagation(); }, { passive: true });
}

/* ================= wins: deal the deck ================= */
function deck() {
  const el = $('#deck');
  const items = [...D.peaks, ...D.icpc.map(([img, at]) => ({ img, yr: 'ICPC Regionals', h: at, p: 'NIATians qualified for the ICPC Asia regional round.' }))];
  const cards = items.map((it, i) => {
    const f = document.createElement('figure'); f.className = 'polar';
    f.innerHTML = `<img src="${IMG(it.img)}" alt="${esc(it.h)}" loading="lazy"><figcaption><span>${esc(it.yr)}</span><b>${String(i + 1).padStart(2, '0')}</b></figcaption>`;
    el.appendChild(f); return f;
  });
  $('#dealt').textContent = String(items.length).padStart(2, '0');
  let top = 0;
  const lay = () => cards.forEach((c, i) => {
    const k = (i - top + cards.length) % cards.length;
    c.style.zIndex = cards.length - k;
    c.classList.toggle('top', k === 0);
    const r = k === 0 ? -2 : ((i * 37) % 13 - 6) * 1.1;
    c.style.transform = `translate(${k * 4}px,${k * 3}px) rotate(${r}deg)`;
    c.style.opacity = k > 5 ? 0 : 1;
  });
  const copy = () => {
    const it = items[top];
    FX.scramble($('#dealyr'), it.yr, 400); FX.scramble($('#dealh'), it.h, 500); $('#dealp').textContent = it.p;
    $('#dealn').textContent = String(top + 1).padStart(2, '0');
  };
  const next = () => {
    const c = cards[top]; c.classList.add('out');
    top = (top + 1) % cards.length; lay(); copy();
    setTimeout(() => {
      c.style.transition = 'none'; c.classList.remove('out'); lay(); void c.offsetWidth; c.style.transition = '';
    }, 700);
  };
  el.addEventListener('click', next);
  el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } });
  // tilt with the pointer
  el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); el.style.transform = `perspective(900px) rotateY(${((e.clientX - r.left) / r.width - .5) * 10}deg) rotateX(${-((e.clientY - r.top) / r.height - .5) * 8}deg)`; });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  lay(); copy();
  // deal three on arrival so the motion is seen
  let dealt = false;
  new IntersectionObserver(es => { if (es[0].isIntersecting && !dealt) { dealt = true; [0, 1, 2].forEach(i => setTimeout(next, 500 + i * 700)); } }, { threshold: .5 }).observe(el);
}

/* ================= founders: counters roll up ================= */
function logs() {
  const el = $('#logs');
  el.innerHTML = D.startups.map((s, i) => `
    <article class="log" data-tilt>
      ${s.img ? `<figure class="bg"><img src="${IMG(s.img)}" alt="" loading="lazy"></figure>` : '<div class="no-img bg"></div>'}
      <span class="stamp">LOG ${String(i + 1).padStart(2, '0')}</span>
      <div class="num" data-v="${esc(s.big)}">${esc(s.big)}</div>
      <h4>${esc(s.n)}</h4><p>${esc(s.what)}</p><p class="who">${esc(s.who)}</p>
    </article>`).join('');
  const roll = n => {
    const txt = n.dataset.v, m = txt.match(/[\d.,]+/); if (!m) return;
    const target = parseFloat(m[0].replace(/,/g, '')), dec = (m[0].split('.')[1] || '').length, comma = m[0].includes(',');
    const t0 = performance.now();
    const step = now => {
      const k = ease(clamp((now - t0) / 1400));
      let v = (target * k).toFixed(dec); if (comma) v = Number(v).toLocaleString('en-IN');
      n.textContent = txt.replace(m[0], v);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { roll(e.target.querySelector('.num')); o.unobserve(e.target); } }), { threshold: .4 });
  $$('.log', el).forEach((l, i) => {
    o.observe(l);
    gsap.from(l, { y: 80, rotate: i % 2 ? 3 : -3, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: l, start: 'top 92%' } });
  });
}
function tilt() {
  if (!fine) return;
  $$('[data-tilt]').forEach(el => {
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; el.style.transform = `perspective(800px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateZ(10px)`; });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

/* ================= life: the drone films it ================= */
function life() {
  const film = $('#film'), sec = $('#life'), tc = $('#tc');
  film.innerHTML = D.life.map(([img, cap]) => `<figure class="shot" data-fx data-cursor="Life"><img src="${IMG(img)}" alt="${esc(cap)}" loading="lazy"><figcaption>${esc(cap)}</figcaption></figure>`).join('');
  const shots = $$('.shot', film), flashed = new Set();
  const vf = $('.viewfinder', sec);
  const placeVf = () => { const r = film.getBoundingClientRect(), p = $('.life-pin', sec).getBoundingClientRect(); vf.style.setProperty('--vy', `${r.top - p.top + r.height / 2}px`); };
  addEventListener('resize', placeVf); setTimeout(placeVf, 100); ScrollTrigger.addEventListener('refresh', placeVf);
  let vel = 0;
  ScrollTrigger.create({
    trigger: sec, start: 'top top', end: 'bottom bottom',
    onUpdate: s => {
      const max = film.scrollWidth - innerWidth + 40;
      const x = -s.progress * max;
      vel += (s.getVelocity() / 3000 - vel) * .2;
      film.style.transform = `translateX(${x}px) skewX(${clamp(vel, -1, 1) * -4}deg)`;
      const secs = s.progress * 94; tc.textContent = `00:${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
      const cx = innerWidth / 2;
      shots.forEach((sh, i) => {
        const r = sh.getBoundingClientRect(), mid = r.left + r.width / 2;
        const d = Math.abs(mid - cx) / innerWidth;
        sh.style.filter = `brightness(${1 - Math.min(.55, d * 1.2)})`;
        if (d < .05 && !flashed.has(i)) { flashed.add(i); sh.classList.remove('flash'); void sh.offsetWidth; sh.classList.add('flash'); }
        if (d > .2) flashed.delete(i);
      });
    },
  });
}

/* ================= people ================= */
function people() {
  $('#mentors').innerHTML = D.mentors.map(([img, n, r]) => `
    <figure class="mentor" data-fx data-cursor="Mentor" tabindex="0"><img src="${IMG(img)}" alt="${esc(n)}" loading="lazy">
      <figcaption class="tag2"><h4 data-scramble>${esc(n)}</h4><p>${esc(r)}</p></figcaption></figure>`).join('');
  gsap.from('.mentor', { y: 60, opacity: 0, stagger: { each: .05, from: 'random' }, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: '#mentors', start: 'top 85%' } });
  const pl = D.placements.map(([img, n, r, l]) => `<div class="vo"><img src="${IMG(img)}" alt="${esc(n)}" loading="lazy"><div><b>${esc(l)}</b><span>${esc(n)} · ${esc(r)}</span></div></div>`).join('');
  const pa = D.parents.map(img => `<div class="vo wide"><img src="${IMG(img)}" alt="NIAT parents speak" loading="lazy"></div>`).join('');
  $('#vo1').innerHTML = pl + pl + pl;
  $('#vo2').innerHTML = pa + pa;
}

/* ================= plan: your boarding pass ================= */
function plan() {
  const goals = $('#goals'), keys = Object.keys(D.goals);
  goals.innerHTML = keys.map((k, i) => `<button class="goal" role="radio" aria-checked="${i === 0}" data-g="${k}" type="button">${esc(D.goals[k].label)}</button>`).join('');
  const short = { intern: 'INTERN', found: 'FOUNDER', win: 'CHAMP', build: 'BUILDER', job: 'SDE' };
  const nameEl = $('#pname'), path = $('#routepath'), dot = $('#routedot');
  let g = keys[0], anim = 0;
  const draw = () => {
    $('#pto').textContent = short[g]; $('#pgoal').textContent = D.goals[g].label;
    const who = (nameEl.value.trim() || 'You').toUpperCase(); $('#pwho').textContent = who;
    $('#pseat').textContent = String((who.length * 7) % 40 + 1).padStart(2, '0') + 'ABCDEF'[who.charCodeAt(0) % 6];
    const ol = $('#pplan'); ol.innerHTML = D.goals[g].plan.map(p => `<li>${esc(p)}</li>`).join('');
    $$('li', ol).forEach((li, i) => setTimeout(() => li.classList.add('in'), 120 + i * 140));
    const L = path.getTotalLength(), t0 = performance.now(); cancelAnimationFrame(anim);
    const step = now => { const k = ease(clamp((now - t0) / 1200)); const p = path.getPointAtLength(k * L); dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); if (k < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  };
  goals.addEventListener('click', e => {
    const b = e.target.closest('.goal'); if (!b) return;
    $$('.goal', goals).forEach(x => x.setAttribute('aria-checked', x === b)); g = b.dataset.g; draw();
  });
  goals.addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    const bs = $$('.goal', goals), i = bs.findIndex(b => b.dataset.g === g), j = (i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
    bs[j].focus(); bs[j].click();
  });
  nameEl.addEventListener('input', () => { const who = (nameEl.value.trim() || 'You').toUpperCase(); $('#pwho').textContent = who; });
  nameEl.addEventListener('change', draw);
  // tilt and shine
  const pass = $('#pass'), inner = $('.pass-inner', pass);
  pass.addEventListener('pointermove', e => { const r = pass.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; inner.style.transform = `rotateY(${x * 16}deg) rotateX(${-y * 12}deg)`; inner.style.setProperty('--shine', `${(x + .5) * 200 - 100}%`); });
  pass.addEventListener('pointerleave', () => { inner.style.transform = ''; inner.style.setProperty('--shine', '-100%'); });
  // download as a PNG, drawn on a canvas
  $('#pdl').addEventListener('click', async () => {
    await document.fonts.ready;
    const c = document.createElement('canvas'); c.width = 1200; c.height = 700; const x = c.getContext('2d');
    x.fillStyle = '#1A0709'; x.fillRect(0, 0, 1200, 700);
    x.fillStyle = '#FEF7F1'; x.beginPath(); x.roundRect(60, 60, 1080, 580, 36); x.fill();
    x.fillStyle = '#991B1B'; x.fillRect(60, 60, 1080, 90); x.beginPath(); x.roundRect(60, 60, 1080, 90, [36, 36, 0, 0]); x.fill();
    x.fillStyle = '#FEF7F1'; x.font = '700 40px Grotesk, sans-serif'; x.fillText('NIAT', 100, 120);
    x.fillStyle = '#FFB218'; x.font = '700 20px Mono, monospace'; x.textAlign = 'right'; x.fillText('BOARDING PASS · CLASS OF 2030', 1100, 116); x.textAlign = 'left';
    x.fillStyle = 'rgba(36,22,26,.55)'; x.font = '400 18px Mono, monospace'; x.fillText('FROM', 100, 220); x.fillText('TO', 760, 220);
    x.fillStyle = '#24161A'; x.font = '700 96px Grotesk, sans-serif'; x.fillText('12TH', 100, 310);
    let fs = 96; do { x.font = `700 ${fs}px Grotesk, sans-serif`; fs -= 4; } while (x.measureText(short[g]).width > 360 && fs > 40);
    x.fillText(short[g], 760, 310);
    x.strokeStyle = '#991B1B'; x.setLineDash([10, 12]); x.lineWidth = 4; x.beginPath(); x.moveTo(360, 280); x.bezierCurveTo(460, 280, 480, 200, 560, 210); x.bezierCurveTo(640, 220, 660, 280, 730, 270); x.stroke(); x.setLineDash([]);
    x.font = '400 22px Grotesk, sans-serif'; x.fillStyle = '#24161A';
    D.goals[g].plan.forEach((p, i) => x.fillText('✈  ' + p, 100, 390 + i * 36));
    x.fillStyle = 'rgba(36,22,26,.55)'; x.font = '400 18px Mono, monospace'; x.fillText('PASSENGER', 760, 400); x.fillText('GATE', 760, 490); x.fillText('SEAT', 940, 490);
    x.fillStyle = '#24161A'; x.font = '700 40px Grotesk, sans-serif'; x.fillText($('#pwho').textContent.slice(0, 16), 760, 444); x.fillText('NAT', 760, 534); x.fillText($('#pseat').textContent, 940, 534);
    for (let i = 0; i < 160; i++) if ((i * 7919) % 3) { x.fillRect(760 + i * 2.3, 560, (i % 4 === 0) ? 3 : 1.4, 50); }
    const a = document.createElement('a'); a.download = 'niat-boarding-pass.png'; a.href = c.toDataURL('image/png'); a.click();
  });
  draw();
}

/* ================= campuses ================= */
function campuses() {
  const ul = $('#unis'), q = $('#q'), chips = $('#states'), empty = $('#uniempty');
  const states = [...new Set(D.unis.map(u => u[2]))].sort();
  chips.innerHTML = `<button class="chip" type="button" aria-pressed="true" data-s="">All</button>` + states.map(s => `<button class="chip" type="button" aria-pressed="false" data-s="${esc(s)}">${esc(s)}</button>`).join('');
  ul.innerHTML = D.unis.map(u => `<li class="uni" data-k="${esc((u.join(' ')).toLowerCase())}" data-s="${esc(u[2])}"><b>${esc(u[0])}</b><span>${esc(u[1])}</span></li>`).join('');
  let st = '';
  const run = () => {
    const v = q.value.trim().toLowerCase(); let n = 0;
    $$('.uni', ul).forEach(li => { const ok = (!st || li.dataset.s === st) && (!v || li.dataset.k.includes(v)); li.hidden = !ok; n += ok; });
    empty.hidden = n > 0;
  };
  q.addEventListener('input', run);
  chips.addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; st = b.dataset.s; $$('.chip', chips).forEach(c => c.setAttribute('aria-pressed', c === b)); run(); });
  gsap.from('.uni', { x: -30, opacity: 0, stagger: .02, duration: .6, ease: 'power2.out', scrollTrigger: { trigger: ul, start: 'top 85%' } });
}

/* ================= hold to launch ================= */
function launch() {
  const b = $('#hold'), ring = $('#holdring'), t = $('#holdt'), dr = $('.hold-drone', b);
  const C = 339.3; let k = 0, held = false, raf = 0, last = 0, gone = false;
  const step = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    k = clamp(k + (held ? dt / 1.4 : -dt * 1.5));
    ring.style.strokeDashoffset = C * (1 - k);
    dr.style.setProperty('--sp', `${1.2 - k * 1.1}s`);
    dr.style.transform = `translate(${(Math.random() - .5) * k * 6}px,${-k * 18 + (Math.random() - .5) * k * 6}px)`;
    if (k >= 1 && !gone) {
      gone = true; b.classList.add('gone'); t.textContent = 'LAUNCHED · OPENING NAT';
      setTimeout(() => { location.href = 'https://www.niatindia.com/'; }, 1300);
      return;
    }
    if (k > 0 || held) raf = requestAnimationFrame(step); else dr.style.transform = '';
  };
  const go = e => { e.preventDefault(); held = true; t.textContent = 'KEEP HOLDING'; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(step); };
  const stop = () => { if (!held) return; held = false; if (!gone) t.textContent = 'HOLD TO LAUNCH'; };
  b.addEventListener('pointerdown', go); addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop);
  b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !held) go(e); });
  b.addEventListener('keyup', stop);
}

/* ================= cursor extras: rotor wash, speed, zoom ================= */
function cursorExtras() {
  if (!fine || still) return;
  let lx = 0, ly = 0, acc = 0;
  const pool = [];
  addEventListener('pointermove', e => {
    const d = Math.hypot(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; acc += d;
    if (acc < 22) return; acc = 0;
    const s = pool.find(p => !p.busy) || (() => { const el = document.createElement('i'); el.className = 'spark'; document.body.appendChild(el); const p = { el, busy: false }; pool.push(p); return p; })();
    if (pool.length > 40 && s.busy) return;
    s.busy = true;
    const a = Math.random() * 6.28, r = 20 + Math.random() * 30;
    s.el.animate([
      { transform: `translate(${lx}px,${ly}px) scale(1)`, opacity: .9 },
      { transform: `translate(${lx + Math.cos(a) * r}px,${ly + Math.sin(a) * r + 20}px) scale(0)`, opacity: 0 },
    ], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => { s.busy = false; s.el.style.opacity = 0; };
  }, { passive: true });
  // the ring spins on fast scrolls and on zoom (pinch or ctrl + wheel)
  const spin = () => { const c = $('.cur'); if (!c) return; c.classList.add('spin'); clearTimeout(spin.t); spin.t = setTimeout(() => c.classList.remove('spin'), 500); };
  lenis.on('scroll', e => { if (Math.abs(e.velocity) > 40) spin(); });
  addEventListener('wheel', e => { if (e.ctrlKey) spin(); }, { passive: true });
  if (window.visualViewport) visualViewport.addEventListener('resize', spin);
  addEventListener('resize', spin);
  // headings lean with scroll speed
  const hs = $$('.sec .h2');
  let v = 0;
  gsap.ticker.add(() => { v += ((lenis.velocity || 0) - v) * .1; const sk = clamp(v / 60, -1, 1) * 3; hs.forEach(h => { h.style.transform = `skewY(${sk}deg)`; }); });
}

/* ---------- boot ---------- */
catchGame(); tickets(); deck(); logs(); life(); people(); plan(); campuses(); launch();
FX.init(); tilt(); cursorExtras();
})();
