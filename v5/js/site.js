/* v5 page logic: the scroll-driven intro, then one distinct motion per section */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (v, a, b) => clamp((v - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const D = window.D;
const IMG = n => `img/${n}.webp`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mobile = () => innerWidth < 760;

/* ---------- smooth scroll ---------- */
gsap.registerPlugin(ScrollTrigger);
const lenis = new Lenis({ lerp: .09, smoothWheel: !still });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
window.Site = { lenis, refresh: () => ScrollTrigger.refresh() };
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href'); if (id.length < 2) return;
  const el = $(id); if (!el) return;
  e.preventDefault();
  if (a.dataset.goal) spotCat(a.dataset.goal);
  lenis.scrollTo(el, { duration: 1.6 });
});

/* ---------- headings slide up line by line ---------- */
$$('.mask>span:not(.rot), .reveal>span').forEach(s => { s.innerHTML = `<i>${s.innerHTML}</i>`; });
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .25 });
$$('.reveal').forEach(el => io.observe(el));

/* ================= the intro ================= */
const story = $('#story'), beats = $$('[data-t]', story).map(el => {
  const [a, b] = el.dataset.t.split(',').map(Number); return { el, a, b };
});
const W = () => window.World;
const labelsEl = $('#labels'), pinPool = [];
const canvas = $('#world');
let storyT = 0;
ScrollTrigger.create({ trigger: story, start: 'top top', end: 'bottom bottom', onUpdate: s => { storyT = s.progress * 10.3; } });

// rotating domains in the hero
const rot = $$('#rot b'); let ri = 0;
rot[0].classList.add('on');
setInterval(() => { rot[ri].classList.remove('on'); rot[ri].classList.add('off'); const o = rot[ri]; setTimeout(() => o.classList.remove('off'), 700); ri = (ri + 1) % rot.length; rot[ri].classList.add('on'); }, 2200);

// the hero cover: the words first, a lens onto the rooftop on the right that opens as you scroll
const cover = $('#cover'), coverIn = $('.cover-in'), ring = $('#lensring');
function coverTick(t) {
  const k = ease(seg(t, .1, .62)), Wd = innerWidth, H = innerHeight, m = mobile();
  const cx0 = m ? .5 : .755, cy0 = m ? .86 : .52;
  const r0 = m ? 56 : Math.min(Wd * .19, H * .33);
  const cx = lerp(cx0, .5, k), cy = lerp(cy0, .5, k), r = lerp(r0, Math.hypot(Wd, H) * .62, k);
  cover.style.setProperty('--cx', (cx * 100).toFixed(2) + '%');
  cover.style.setProperty('--cy', (cy * 100).toFixed(2) + '%');
  cover.style.setProperty('--r', r.toFixed(1) + 'px');
  const fade = seg(t, .06, .36);
  coverIn.style.opacity = (1 - fade).toFixed(3);
  coverIn.style.translate = `0 ${(-fade * 60).toFixed(1)}px`;
  ring.style.opacity = (1 - seg(k, .3, .7)).toFixed(3);
  cover.classList.toggle('gone', k >= .999);
  // keep the students in the middle of the lens until it opens
  const w = W(); if (w) w.view = { x: (cx - .5) * Wd, y: (cy - .5) * H };
}

// four facts over the map, one at a time
const facts = $$('.fact'), factSteps = $$('.fact-steps li');
let pulse = 0;
function factsTick(t) {
  const k = seg(t, 4.0, 5.22), i = Math.min(3, Math.floor(k * 4));
  facts.forEach((f, j) => { f.classList.toggle('on', j === i); f.classList.toggle('past', j < i); });
  factSteps.forEach((li, j) => li.style.setProperty('--f', clamp(k * 4 - j).toFixed(3)));
  const want = t > 3.95 && t < 5.3 && i === 0 ? 1 : 0;
  pulse += (want - pulse) * .08;
  const w = W(); if (w) w.mapPulse = pulse;
}

/* ---------- the curriculum sheet ---------- */
const cur = $('#cur'), years = $$('#years li'), yearsFill = $('#yearsfill'), anims = $$('.an', $('#curanim'));
const ci = { y: $('#cy'), n: $('#cname'), t: $('#ctitle'), m: $('#cmods'), b: $('#cbuilds'), tech: $('#ctech'), box: $('#curinfo') };
let shownPhase = -1, animTimers = [];
const later = (fn, ms) => animTimers.push(setTimeout(fn, ms));
const every = (fn, ms) => animTimers.push(setInterval(fn, ms));
function stopAnims() { animTimers.forEach(id => { clearTimeout(id); clearInterval(id); }); animTimers = []; }
function showPhase(i) {
  if (i === shownPhase) return; shownPhase = i;
  const p = D.phases[i];
  ci.y.textContent = `Year ${i + 1} · Phase ${p.n}`; ci.n.textContent = p.name; ci.t.textContent = p.title;
  ci.m.innerHTML = p.modules.map(m => `<li>${esc(m)}</li>`).join('');
  ci.b.innerHTML = p.builds.map(m => `<span>${esc(m)}</span>`).join('');
  ci.tech.textContent = p.tech.join(' · ');
  ci.box.classList.remove('swap'); void ci.box.offsetWidth; ci.box.classList.add('swap');
  years.forEach((y, j) => { y.classList.toggle('on', j === i); y.classList.toggle('done', j < i); });
  anims.forEach((a, j) => a.classList.toggle('on', j === i));
  stopAnims(); [decodeAnim, developAnim, architectAnim, shipAnim][i]();
}
// Year 1 · Decode: write a few lines of Python, then the output decodes itself
const CODE = [
  ['<span class="k">from</span> niat <span class="k">import</span> ai', 'from niat import ai'],
  ['news = <span class="f">fetch</span>(<span class="s">"today"</span>)', 'news = fetch("today")'],
  ['summary = ai.<span class="f">summarize</span>(news, lines=<span class="s">3</span>)', 'summary = ai.summarize(news, lines=3)'],
  ['<span class="f">post</span>(summary, to=<span class="s">"instagram"</span>)', 'post(summary, to="instagram")'],
];
const OUT = '✓ 42 articles → 3 lines. Your AI News Summarizer is live.';
const GL = '01<>/{}[]#=+*$%';
function decodeAnim() {
  const code = $('#dcode'), out = $('#dout');
  const run = () => {
    code.innerHTML = ''; out.textContent = '';
    let line = 0, ch = 0, done = '';
    const type = () => {
      if (line >= CODE.length) { code.innerHTML = done; scramble(); return; }
      const [html, plain] = CODE[line];
      ch++;
      code.innerHTML = done + esc(plain.slice(0, ch)) + '<span class="cur-c"></span>';
      if (ch >= plain.length) { done += html + '\n'; line++; ch = 0; later(type, 260); } else later(type, 34);
    };
    const scramble = () => {
      let n = 0;
      every(() => {
        n += 2;
        out.textContent = OUT.slice(0, n) + OUT.slice(n).replace(/\S/g, () => GL[Math.random() * GL.length | 0]);
        if (n >= OUT.length) { out.textContent = OUT; stopAnims(); later(run, 3200); }
      }, 40);
    };
    type();
  };
  run();
}
// Year 2 · Develop: the agent answers from your notes
const ANS = 'RAG pipelines, AI agents and tool connections, then multi-agent orchestration. You’ll build a knowledge assistant and an AI mock interviewer.';
function developAnim() {
  const a = $('#vans');
  const run = () => { a.textContent = ''; let n = 0; later(() => every(() => { n += 2; a.textContent = ANS.slice(0, n); if (n >= ANS.length) { stopAnims(); later(run, 3500); } }, 30), 1200); };
  run();
}
// Year 3 · Architect: a network learns, accuracy climbs, then it gets served
const nn = $('#nn'), LAY = [4, 6, 6, 3];
(() => {
  const X = LAY.map((_, i) => 60 + i * 133), nodes = [];
  let html = '';
  LAY.forEach((n, i) => { nodes[i] = []; for (let j = 0; j < n; j++) nodes[i].push([X[i], 125 + (j - (n - 1) / 2) * 36]); });
  for (let i = 0; i < LAY.length - 1; i++) nodes[i].forEach((a, j) => nodes[i + 1].forEach((b, k) => { html += `<line data-l="${i}" data-a="${j}" data-b="${k}" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`; }));
  nodes.forEach((col, i) => col.forEach((p, j) => { html += `<circle data-l="${i}" data-j="${j}" cx="${p[0]}" cy="${p[1]}" r="9"/>`; }));
  ['input', 'hidden', 'hidden', 'output'].forEach((l, i) => { html += `<text x="${X[i]}" y="246">${l}</text>`; });
  nn.innerHTML = html;
})();
function architectAnim() {
  const acc = $('#acc'), lines = $$('line', nn), dots = $$('circle', nn);
  const loss = $('#loss'); loss.style.animation = 'none'; void loss.offsetWidth; loss.style.animation = '';
  const t0 = performance.now();
  every(() => {
    // one signal through the network
    lines.forEach(l => l.classList.remove('hot')); dots.forEach(d => d.classList.remove('hot'));
    let j = Math.random() * LAY[0] | 0;
    for (let i = 0; i < LAY.length; i++) {
      $(`circle[data-l="${i}"][data-j="${j}"]`, nn).classList.add('hot');
      if (i < LAY.length - 1) { const k = Math.random() * LAY[i + 1] | 0; const ln = $(`line[data-l="${i}"][data-a="${j}"][data-b="${k}"]`, nn); if (ln) ln.classList.add('hot'); j = k; }
    }
    const e = clamp((performance.now() - t0) / 2600);
    acc.textContent = (.97 * (1 - Math.pow(1 - e, 3))).toFixed(2);
  }, 180);
}
// Year 4 · Ship: the drone delivers, the pipeline goes green, the offer arrives
function shipAnim() {
  const steps = $$('#deploy li'), offer = $('#offer');
  steps[3].classList.add('live');
  const run = () => {
    steps.forEach(s => s.classList.remove('ok')); offer.classList.remove('in');
    steps.forEach((s, i) => later(() => s.classList.add('ok'), 700 + i * 650));
    later(() => offer.classList.add('in'), 700 + 4 * 650);
    later(run, 7000);
  };
  run();
}
function curTick(t) {
  const inK = ease(seg(t, 5.92, 6.15)), outK = ease(seg(t, 9.05, 9.32));
  const on = inK > 0 && outK < 1;
  cur.classList.toggle('on', on);
  cur.style.transform = `translateY(${((1 - inK) * 100 - outK * 100).toFixed(2)}%)`;
  const k = seg(t, 6.15, 9.05);
  yearsFill.style.transform = `scaleX(${k.toFixed(4)})`;
  if (on) showPhase(Math.min(3, Math.floor(k * 4)));
  else if (shownPhase !== -1) { stopAnims(); shownPhase = -1; }
}

function storyTick() {
  const t = storyT, w = W();
  if (w) w.t = Math.min(10, t);
  coverTick(t); factsTick(t); curTick(t);
  for (const b of beats) {
    const span = b.b - b.a, fin = Math.min(.18, span * .25);
    const k = (b.a <= 0 ? 1 : seg(t, b.a, b.a + fin)) * (1 - seg(t, b.b - fin, b.b));
    b.el.classList.toggle('on', k > .01);
    b.el.style.opacity = k.toFixed(3);
    if (!b.el.classList.contains('beat-facts')) b.el.style.translate = `0 ${((1 - k) * (t < b.a + fin ? 30 : -30)).toFixed(1)}px`;
  }
  // map labels follow their campus lights
  const L = (w && w.labels) || [];
  while (pinPool.length < L.length) { const p = document.createElement('span'); p.className = 'pin'; labelsEl.appendChild(p); pinPool.push(p); }
  pinPool.forEach((p, i) => {
    const l = L[i];
    if (!l || t < 3 || t > 6) { p.style.opacity = 0; return; }
    if (p.textContent !== l.name) p.textContent = l.name;
    p.style.opacity = l.o * seg(t, 3.25, 3.5) * (1 - seg(t, 5.75, 5.95)) * (mobile() ? seg(t, 5.3, 5.4) : 1);
    p.style.transform = `translate(${l.x}px,${l.y}px) translate(-50%,-130%)`;
  });
  const past = story.getBoundingClientRect().bottom < innerHeight * .02;
  if (w) w.active = !past;
  canvas.style.opacity = past ? 0 : 1;
  labelsEl.style.opacity = past ? 0 : 1;
}

/* ---------- header, rail, skip ---------- */
const railLis = $$('.rail li'), railFill = $('#railfill'), rail = $('.rail'), nav = $('#nav'), skip = $('#skip');
const secCh = [['#become', 3], ['#life', 4], ['#how', 4], ['#voices', 4], ['#campuses', 4], ['#trust', 4], ['#talk', 5]].map(([s, c]) => [$(s), c]);
let lastY = 0;
function chromeTick() {
  const y = scrollY, H = document.documentElement.scrollHeight - innerHeight, t = storyT;
  railFill.style.transform = `scaleX(${clamp(y / H)})`;
  const sb = story.getBoundingClientRect().bottom;
  let ch = 0;
  if (sb > innerHeight * .5) ch = t < 3 ? 0 : t < 6 ? 1 : 2;
  else for (const [el, c] of secCh) if (el.getBoundingClientRect().top < innerHeight * .5) ch = c;
  railLis.forEach((li, i) => li.classList.toggle('on', i === ch));
  const inStory = sb > 70;
  const lightStory = t < .45 || (t > 6.05 && t < 9.15);   // the cream cover and the curriculum sheet
  const top = inStory ? null : document.elementsFromPoint(innerWidth / 2, 40).find(e => e.matches && e.matches('.sec, .cta'));
  const darkTop = top ? top.matches('.dark, .ink, .cta') : false;
  nav.classList.toggle('solid', inStory ? lightStory : true);
  nav.classList.toggle('on-dark', inStory ? false : darkTop);
  const bot = inStory ? null : document.elementsFromPoint(40, innerHeight - 30).find(e => e.matches && e.matches('.sec, .cta'));
  rail.classList.toggle('light', inStory ? lightStory : !!(bot && !bot.matches('.dark, .ink, .cta')));
  skip.classList.toggle('gone', sb < innerHeight * 1.2 || (mobile() && t > .4));
  nav.classList.toggle('hide', y > lastY + 4 && !inStory && y > 400);
  if (y < lastY - 4) nav.classList.remove('hide');
  lastY = y;
}
skip.addEventListener('click', () => lenis.scrollTo('#become', { duration: 2 }));
gsap.ticker.add(() => { storyTick(); chromeTick(); });

/* ================= 3 · twelve roles, a photo follows your cursor ================= */
function roles() {
  const ol = $('#roles'), peek = $('#rolepeek'), pimg = $('img', peek), pcap = $('figcaption', peek);
  ol.innerHTML = D.roles.map((r, i) => `<li class="role"><button type="button" data-i="${i}"><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="t">${esc(r.r)}</span><span class="p">${esc(r.via)}</span></button></li>`).join('');
  let px = 0, py = 0, x = 0, y = 0, on = false;
  const show = i => { const r = D.roles[i]; pimg.src = IMG(r.img); pcap.innerHTML = `<b>Already doing it</b>${esc(r.proof)}`; peek.classList.add('on'); on = true; };
  ol.addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); });
  ol.addEventListener('pointerleave', () => { peek.classList.remove('on'); on = false; });
  addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; }, { passive: true });
  const tick = () => { requestAnimationFrame(tick); if (!on) { x = px; y = py; return; } x += (px - x) * .16; y += (py - y) * .16;
    const vx = px - x; peek.style.transform = `translate(${x + 26}px,${y - 140}px) rotate(${clamp(vx * .08, -8, 8)}deg) scale(1)`; };
  tick();
  ol.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; spotGo(D.spot.findIndex(s => s.id === D.roles[+b.dataset.i].spot)); lenis.scrollTo('#proof', { duration: 1.4 }); });
  gsap.from('.role', { y: 30, opacity: 0, stagger: .04, duration: .7, ease: 'power3.out', scrollTrigger: { trigger: ol, start: 'top 85%' } });
}

/* ================= 4 · achievements, one story at a time ================= */
let spotI = 0, spotTimerStart = 0, spotPaused = false, spotVisible = false;
const SPOT_MS = 7000;
const CATS = [...new Set(D.spot.map(s => s.cat))];
function countUp(el, txt) {
  const m = /^(₹?)([\d,.]+)(.*)$/.exec(txt);
  if (!m || still) { el.firstChild.textContent = txt; return; }
  const raw = m[2], val = parseFloat(raw.replace(/,/g, '')), dec = (raw.split('.')[1] || '').length, indian = raw.includes(',');
  const t0 = performance.now();
  const step = now => {
    const k = clamp((now - t0) / 1100), v = val * (1 - Math.pow(1 - k, 3));
    const s = indian ? Math.round(v).toLocaleString('en-IN') : v.toFixed(dec);
    el.firstChild.textContent = m[1] + s + m[3];
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function spotRender(i, dir = 1) {
  spotI = (i + D.spot.length) % D.spot.length;
  const s = D.spot[spotI], media = $('#spotmedia'), copy = $('#spotcopy');
  const el = document.createElement('div');
  el.className = 'sm enter' + (dir < 0 ? ' back' : '') + (s.img ? '' : ' poster');
  el.innerHTML = (s.img ? `<img src="${IMG(s.img)}" alt="${esc(s.who)}">` : `<b>${esc(s.big)}</b>`) + `<span class="sm-tag">${esc(s.cat)}</span>`;
  media.appendChild(el);
  const olds = $$('.sm', media).slice(0, -1);
  setTimeout(() => olds.forEach(o => o.remove()), 900);
  copy.innerHTML = `<div class="sc"><p class="sc-when">${esc(s.when)}</p><p class="sc-big"><span>${esc(s.big)}</span><small>${esc(s.unit)}</small></p>
    <h3 class="sc-h">${esc(s.h)}</h3><p class="sc-who">${esc(s.who)}</p>
    <div class="sc-why"><b>Why it matters</b><p>${esc(s.why)}</p></div>
    <div class="sc-facts">${s.facts.map(f => `<span>${esc(f)}</span>`).join('')}</div></div>`;
  countUp($('.sc-big span', copy), s.big);
  $('#spotcount').textContent = `${String(spotI + 1).padStart(2, '0')} / ${D.spot.length}`;
  $$('#spotrail .sr').forEach((r, j) => r.classList.toggle('on', j === spotI));
  const r = $$('#spotrail .sr')[spotI]; if (r) { const rail = $('#spotrail'); rail.scrollTo({ left: r.offsetLeft - rail.clientWidth / 2 + r.clientWidth / 2, behavior: 'smooth' }); }
  setTabs($('#spottabs'), s.cat);
  spotTimerStart = performance.now();
  FX.mark($('#proof'));
}
function spotGo(i) { if (i < 0) return; spotRender(i, i >= spotI ? 1 : -1); }
function spotCat(cat) { const i = D.spot.findIndex(s => s.cat === cat); if (i >= 0) spotGo(i); }
function setTabs(tl, key) {
  const tabs = $$('.tab', tl);
  tabs.forEach(t => { const on = t.dataset.k === key; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
  const c = tabs.find(t => t.dataset.k === key), ind = $('.tab-ind', tl);
  if (c && ind) { ind.style.width = c.offsetWidth + 'px'; ind.style.transform = `translateX(${c.offsetLeft}px)`; }
}
function spotlight() {
  const tl = $('#spottabs');
  tl.innerHTML = '<i class="tab-ind" aria-hidden="true"></i>' + CATS.map(c => `<button class="tab" role="tab" type="button" data-k="${esc(c)}">${esc(c)}</button>`).join('');
  tl.addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) spotCat(b.dataset.k); });
  $('#spotrail').innerHTML = D.spot.map((s, i) => `<button class="sr" type="button" role="listitem" data-i="${i}"><i style="${s.img ? `background-image:url(${IMG(s.img)})` : ''}">${s.img ? '' : esc(s.big)}</i><span><b>${esc(s.cat)}</b>${esc(s.h)}</span></button>`).join('');
  $('#spotrail').addEventListener('click', e => { const b = e.target.closest('.sr'); if (b) spotGo(+b.dataset.i); });
  $('#spotprev').addEventListener('click', () => spotRender(spotI - 1, -1));
  $('#spotnext').addEventListener('click', () => spotRender(spotI + 1, 1));
  const spot = $('#spot');
  spot.addEventListener('keydown', e => { if (e.key === 'ArrowRight') spotRender(spotI + 1, 1); if (e.key === 'ArrowLeft') spotRender(spotI - 1, -1); });
  spot.addEventListener('pointerenter', () => { spotPaused = true; });
  spot.addEventListener('pointerleave', () => { spotPaused = false; spotTimerStart = performance.now() - (spotProg * SPOT_MS); });
  // swipe or drag the photo
  let sx = null;
  $('#spotmedia').addEventListener('pointerdown', e => { sx = e.clientX; });
  addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) spotRender(spotI + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); });
  new IntersectionObserver(es => { spotVisible = es[0].isIntersecting; spotTimerStart = performance.now(); }, { threshold: .35 }).observe(spot);
  let spotProg = 0;
  const timer = $('#spottimer');
  const tick = () => {
    requestAnimationFrame(tick);
    if (!spotVisible || spotPaused || still) return;
    spotProg = (performance.now() - spotTimerStart) / SPOT_MS;
    timer.style.transform = `scaleX(${clamp(spotProg).toFixed(3)})`;
    if (spotProg >= 1) spotRender(spotI + 1, 1);
  };
  tick();
  spotRender(0);
  addEventListener('resize', () => setTabs(tl, D.spot[spotI].cat));
}

/* ================= 5 · life: photos and real fest clips fly into place ================= */
const LIFE = [
  { v: 'dance-performance', cap: 'Fest night performance', g: 'Celebrate', at: [1, 1, 2, 2] },
  { img: 'campus-1', cap: 'GMR Institute of Technology', g: 'Live', tag: 'Vizianagaram', at: [3, 1, 1, 1] },
  { img: 'icpc-kanpur', cap: 'ICPC Regionals', g: 'Compete', tag: 'Kanpur', at: [4, 1, 1, 1] },
  { img: 'life-6', cap: 'Live stage', g: 'Celebrate', tag: 'Fest', at: [5, 1, 2, 1] },
  { v: 'navvari-dance-slowmo', cap: 'Navvari dance', g: 'Celebrate', at: [7, 1, 1, 2] },
  { img: 'proj-neuronexas', cap: 'AI project demo', g: 'Build', tag: 'Build culture', at: [3, 2, 2, 1] },
  { img: 'ieeeWin', cap: 'IEEE Ignite winners', g: 'Compete', tag: 'Hackathon', at: [5, 2, 1, 1] },
  { img: 'robotics-student', cut: 1, cap: 'Robotics lab', g: 'Build', tag: 'Hardware build', at: [6, 2, 1, 1] },
  { img: 'life-4', cap: 'Squad', g: 'Live', tag: 'Campus', at: [1, 3, 1, 1] },
  { v: 'garba', cap: 'Garba night', g: 'Celebrate', at: [2, 3, 2, 1] },
  { img: 'hacktober', cap: 'Hacktoberfest, 2nd prize', g: 'Compete', tag: 'Contest', at: [4, 3, 1, 1] },
  { v: 'ramp-walk', cap: 'Fashion walk', g: 'Celebrate', at: [5, 3, 2, 1] },
  { img: 'life-7', cap: 'Garba circle', g: 'Celebrate', tag: 'Fest', at: [7, 3, 1, 1] },
];
function life() {
  const el = $('#mosaic'), chips = $('#lifechips');
  el.innerHTML = LIFE.map(it => {
    const [c, r, cs, rs] = it.at;
    const media = it.v
      ? `<video src="vid/life-${it.v}.mp4" poster="vid/life-${it.v}.webp" muted loop playsinline preload="none" aria-label="${esc(it.cap)}"></video><span class="vtag">Live clip</span>`
      : `<img src="${IMG(it.img)}" alt="${esc(it.cap)}" loading="lazy">`;
    return `<figure class="tile${it.cut ? ' cut' : ''}" data-g="${it.g}" style="grid-column:${c}/span ${cs};grid-row:${r}/span ${rs}">${media}<figcaption><b>${esc(it.cap)}</b><span>${esc(it.g)}${it.tag ? ' · ' + esc(it.tag) : ''}</span></figcaption></figure>`;
  }).join('');
  // clips play only while you can see them, silently, like GIFs
  const vio = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting) { v.preload = 'auto'; v.play().catch(() => {}); } else v.pause(); }), { threshold: .2 });
  if (!still) $$('video', el).forEach(v => vio.observe(v));
  chips.innerHTML = ['All', 'Build', 'Compete', 'Celebrate', 'Live'].map((g, i) => `<button class="chip" type="button" aria-pressed="${i === 0}" data-g="${g}">${g}</button>`).join('');
  chips.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('.chip', chips).forEach(c => c.setAttribute('aria-pressed', c === b));
    $$('.tile', el).forEach(t => t.classList.toggle('dim', b.dataset.g !== 'All' && t.dataset.g !== b.dataset.g));
  });
  if (mobile() || still) return;
  const tiles = $$('.tile', el);
  const from = tiles.map((_, i) => ({ x: (Math.sin(i * 12.9) * 60), y: 40 + (i % 4) * 25, r: Math.sin(i * 7.7) * 14, s: .6 }));
  ScrollTrigger.create({
    trigger: '#life', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: s => {
      const k = seg(s.progress, 0, .7), e = 1 - Math.pow(1 - k, 3);
      tiles.forEach((t, i) => {
        const f = from[i], d = clamp(e * 1.25 - i * .022);
        t.style.transform = `translate(${f.x * (1 - d)}vw,${f.y * (1 - d)}vh) rotate(${f.r * (1 - d)}deg) scale(${f.s + (1 - f.s) * d})`;
      });
    },
  });
}

/* ================= 6 · benefits stack + the same student, with and without NIAT ================= */
function how() {
  const cards = $$('.ben');
  if (!mobile() && !still) cards.forEach((c, i) => {
    if (i === cards.length - 1) return;
    gsap.to(c, { scale: .92, opacity: .55, ease: 'none', scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top 110px', scrub: true } });
  });
  $('#trbefore').innerHTML = D.compare.map(r => `<li><span>${esc(r[0])}</span><b>${esc(r[2])}</b></li>`).join('');
  $('#trafterlist').innerHTML = D.compare.map(r => `<li><span>${esc(r[0])}</span><b>${esc(r[1])}</b></li>`).join('');
  const stage = $('#trstage'), range = $('#trrange'), btns = $$('.trans-toggle .chip');
  let x = 88, target = 88, touched = false;
  const set = v => { target = clamp(v, 0, 100); };
  range.addEventListener('input', () => { touched = true; set(+range.value); x = target; });
  btns.forEach(b => b.addEventListener('click', () => { touched = true; set(+b.dataset.v); }));
  // as you scroll past, the line sweeps from "without" to "with"
  ScrollTrigger.create({ trigger: stage, start: 'top 80%', end: 'bottom 45%', onUpdate: s => { if (!touched) set(mobile() ? (s.progress < .45 ? 100 : 0) : lerp(92, 6, ease(s.progress))); } });
  const tick = () => {
    requestAnimationFrame(tick);
    x += (target - x) * .12;
    stage.style.setProperty('--x', x.toFixed(2) + '%');
    range.value = x.toFixed(0);
    btns[0].classList.toggle('on', x > 66); btns[1].classList.toggle('on', x < 34);
  };
  tick();
}

/* ================= 7 · voices: two rows that drift with the scroll ================= */
function voices() {
  const a = D.parents.map(n => `<figure class="vo wide"><img src="${IMG(n)}" alt="NIAT parents on camera" loading="lazy"><span class="play" aria-hidden="true">▶</span><figcaption>Parents</figcaption></figure>`).join('');
  const b = [1, 2, 3, 4].map(n => `<figure class="vo tall"><img src="${IMG('recruiter-' + n)}" alt="A recruiter on hiring NIATians" loading="lazy"><span class="play" aria-hidden="true">▶</span><figcaption>Recruiter</figcaption></figure>`).join('');
  $('#vo1').innerHTML = a + a; $('#vo2').innerHTML = b + b + b;
  const t1 = $('#vo1'), t2 = $('#vo2');
  ScrollTrigger.create({ trigger: '#voices', start: 'top bottom', end: 'bottom top', onUpdate: s => {
    t1.style.transform = `translateX(${-s.progress * 30}%)`;
    t2.style.transform = `translateX(${-40 + s.progress * 30}%)`;
  } });
}

/* ================= 8 · universities: four first, all on request, smooth reflow ================= */
const CAMPUS_IMG = { 'GMR Institute of Technology': 'campus-1', 'Ajeenkya DY Patil University': 'campus-2', 'Sanjay Ghodawat University': 'campus-3' };
function campuses() {
  const ul = $('#unis'), q = $('#q'), chips = $('#states'), empty = $('#uniempty'), more = $('#unimore'), moreBox = more.parentElement;
  const states = [...new Set(D.unis.map(u => u[2]))].sort();
  chips.innerHTML = `<button class="chip" type="button" aria-pressed="true" data-s="">All states</button>` + states.map(s => `<button class="chip" type="button" aria-pressed="false" data-s="${esc(s)}">${esc(s)}</button>`).join('');
  ul.innerHTML = D.unis.map(u => {
    const im = CAMPUS_IMG[u[0]];
    return `<li class="uni" data-k="${esc(u.join(' ').toLowerCase())}" data-s="${esc(u[2])}"><div class="ph">${im ? `<img src="${IMG(im)}" alt="" loading="lazy">` : `<b>${esc(u[1].split(/[- ]/)[0])}</b>`}<span class="ugc">UGC</span></div><div class="tx"><h4>${esc(u[0])}</h4><p>${esc(u[1])}, ${esc(u[2])}</p></div></li>`;
  }).join('');
  let st = '', all = false;
  const run = (animate = true) => {
    const items = $$('.uni', ul);
    const before = new Map(items.filter(li => !li.hidden).map(li => [li, li.getBoundingClientRect()]));
    const v = q.value.trim().toLowerCase(), filtering = !!(st || v);
    let n = 0;
    items.forEach(li => {
      const ok = (!st || li.dataset.s === st) && (!v || li.dataset.k.includes(v));
      const show = ok && (filtering || all || n < 4);
      li.hidden = !show; n += ok;
    });
    empty.hidden = n > 0;
    moreBox.hidden = filtering;
    more.textContent = all ? 'Show fewer' : `View all ${D.unis.length} universities`;
    if (!animate) return;
    items.filter(li => !li.hidden).forEach(li => {
      const a = before.get(li), b = li.getBoundingClientRect();
      if (a) li.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.2,.8,.2,1)' });
      else li.animate([{ opacity: 0, transform: 'translateY(20px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    ScrollTrigger.refresh();
  };
  q.addEventListener('input', () => run());
  chips.addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; st = b.dataset.s; $$('.chip', chips).forEach(c => c.setAttribute('aria-pressed', c === b)); run(); });
  more.addEventListener('click', () => { all = !all; run(); if (!all) lenis.scrollTo('#campuses', { duration: 1 }); });
  run(false);
}

/* ================= 9 · trust ================= */
function trust() {
  const q = $('#sharkq');
  q.innerHTML = q.textContent.split(' ').map(w => `<span class="w">${esc(w)}</span>`).join(' ');
  const ws = $$('.w', q);
  ScrollTrigger.create({ trigger: q, start: 'top 85%', end: 'top 35%', scrub: true, onUpdate: s => ws.forEach((w, i) => w.classList.toggle('lit', s.progress * ws.length > i)) });
  $('#mentors').innerHTML = D.mentors.map(([img, n, r]) => `<figure class="mentor"><img src="${IMG(img)}" alt="${esc(n)}" loading="lazy"><figcaption><h4>${esc(n)}</h4><p>${esc(r)}</p></figcaption></figure>`).join('');
  gsap.from('.mentor', { y: 50, opacity: 0, stagger: { each: .04, from: 'center' }, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: '#mentors', start: 'top 85%' } });
  // the arches rise from below, the quote fades in between them
  gsap.from('.arch', { yPercent: 18, opacity: 0, duration: 1.2, stagger: .15, ease: 'power3.out', clearProps: 'transform', scrollTrigger: { trigger: '.advisors', start: 'top 80%' } });
  gsap.from('.adv-q', { y: 40, opacity: 0, duration: 1, delay: .3, ease: 'power3.out', scrollTrigger: { trigger: '.advisors', start: 'top 80%' } });
  // the newsroom: two columns of headlines scroll past, hover to stop
  const card = ([d, h]) => `<a class="nc" href="https://www.niatindia.com/" target="_blank" rel="noopener"><time>${esc(d)}</time><p>${esc(h)}</p></a>`;
  const c1 = D.media.filter((_, i) => i % 2 === 0).map(card).join(''), c2 = D.media.filter((_, i) => i % 2).map(card).join('');
  $('#tcol1').innerHTML = c1 + c1; $('#tcol2').innerHTML = c2 + c2;
  $('#newsn').textContent = `· ${D.media.length} stories`;
}

/* ================= 10 · NxtWave track record: drag it, scroll it, or let it drift ================= */
function track() {
  const one = D.placements.map(([img, n, r, l]) => `<figure class="pl"><img src="${IMG(img)}" alt="${esc(n)}" loading="lazy" draggable="false"><div><b>${esc(l)}</b><span>${esc(n)} · ${esc(r)}</span></div></figure>`).join('');
  const band = $('#plband'), tr = $('#pltrack');
  tr.innerHTML = one + one + one;
  let hold = 0, drag = null, vis = false;
  const pause = (ms = 2500) => { hold = performance.now() + ms; };
  band.addEventListener('pointerdown', e => { drag = { x: e.clientX, s: band.scrollLeft, id: e.pointerId }; band.classList.add('drag'); pause(1e9); });
  addEventListener('pointermove', e => { if (!drag) return; band.scrollLeft = drag.s - (e.clientX - drag.x); });
  const end = () => { if (!drag) return; drag = null; band.classList.remove('drag'); pause(); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  band.addEventListener('wheel', () => pause(), { passive: true });
  band.addEventListener('pointerenter', () => pause(1e9));
  band.addEventListener('pointerleave', () => { if (!drag) pause(800); });
  band.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { band.scrollBy({ left: 280, behavior: 'smooth' }); pause(); } if (e.key === 'ArrowLeft') { band.scrollBy({ left: -280, behavior: 'smooth' }); pause(); } });
  $('#plnext').addEventListener('click', () => { band.scrollBy({ left: 280, behavior: 'smooth' }); pause(); });
  $('#plprev').addEventListener('click', () => { band.scrollBy({ left: -280, behavior: 'smooth' }); pause(); });
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(band);
  const tick = () => {
    requestAnimationFrame(tick);
    const third = tr.scrollWidth / 3;
    if (band.scrollLeft >= third * 2) band.scrollLeft -= third;
    if (band.scrollLeft < 2 && !drag) band.scrollLeft += third;
    if (!vis || still || performance.now() < hold) return;
    band.scrollLeft += .6;
  };
  requestAnimationFrame(() => { band.scrollLeft = tr.scrollWidth / 3; tick(); });
}

/* ================= 11 · call a NIATian + FAQ ================= */
function talk() {
  const days = $('#days'), times = $('#times'), msg = $('#bookmsg');
  const now = new Date();
  const ds = [...Array(5)].map((_, i) => { const d = new Date(now); d.setDate(now.getDate() + i + 1); return d; });
  days.innerHTML = ds.map((d, i) => `<button class="chip" type="button" role="radio" aria-checked="${i === 0}">${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</button>`).join('');
  times.innerHTML = ['10:00 AM', '12:30 PM', '4:00 PM', '6:30 PM'].map((t, i) => `<button class="chip" type="button" role="radio" aria-checked="${i === 2}">${t}</button>`).join('');
  const pick = g => g.addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; $$('.chip', g).forEach(c => c.setAttribute('aria-checked', c === b)); msg.textContent = ''; });
  pick(days); pick(times);
  $('#book').addEventListener('click', () => {
    const d = $('[aria-checked=true]', days).textContent, t = $('[aria-checked=true]', times).textContent;
    msg.textContent = `${d}, ${t} picked. In this concept, booking finishes on niatindia.com, or call now.`;
  });
  const tabs = $('#faqtabs'), list = $('#faqlist'), keys = Object.keys(D.faq);
  tabs.innerHTML = '<i class="tab-ind" aria-hidden="true"></i>' + keys.map((k, i) => `<button class="tab" role="tab" type="button" data-k="${esc(k)}" aria-selected="${i === 0}">${esc(k)}</button>`).join('');
  const show = k => {
    setTabs(tabs, k);
    list.innerHTML = D.faq[k].map(([qq, a], i) => `<details class="faq-in" style="animation-delay:${i * .06}s"${i === 0 ? ' open' : ''}><summary>${esc(qq)}<i aria-hidden="true"></i></summary><p>${esc(a)}</p></details>`).join('');
  };
  tabs.addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) show(b.dataset.k); });
  show(keys[0]);
  addEventListener('resize', () => setTabs(tabs, $('[aria-selected=true]', tabs).dataset.k));
}

/* ================= final: a crowd in black and white, one NIATian in colour ================= */
function crowd() {
  const el = $('#crowd'), cta = $('#apply');
  const faces = [...Array(29)].map((_, i) => `intern-${String(i + 7).padStart(2, '0')}`).concat(['vedant', 'vaibhavi', 'aastha', 'place-51', 'place-52', 'place-53', 'place-54', 'place-56', 'place-57']);
  const build = () => {
    const cw = mobile() ? 76 : 98, ch = mobile() ? 90 : 116;
    const n = Math.ceil(cta.offsetWidth / cw) * Math.ceil(cta.offsetHeight / ch);
    el.innerHTML = [...Array(n)].map((_, i) => `<div class="face"><img src="${IMG(faces[(i * 7) % faces.length])}" alt="" loading="lazy"></div>`).join('');
  };
  build();
  let shine = null;
  const pickOne = () => {
    const all = $$('.face', el), r = el.getBoundingClientRect();
    // a face that the words and cards don't cover, away from the dark left side
    const block = $$('.cta-in > *, .foot', cta).map(b => b.getBoundingClientRect());
    const hit = b => block.some(k => b.left < k.right + 12 && b.right > k.left - 12 && b.top < k.bottom + 12 && b.bottom > k.top - 12);
    const right = all.filter(f => { const b = f.getBoundingClientRect(); return b.left > r.left + r.width * (mobile() ? .05 : .4) && b.right < r.right - 8 && b.top > r.top + 8 && !hit(b); });
    const f = right[Math.random() * right.length | 0]; if (!f) return;
    if (shine) shine.classList.remove('shine');
    shine = f; f.classList.add('shine');
  };
  pickOne();
  if (!still) setInterval(() => { if (cta.getBoundingClientRect().top < innerHeight) pickOne(); }, 2800);
  el.parentElement.addEventListener('pointerover', e => { const f = e.target.closest && e.target.closest('.face'); if (f) { if (shine) shine.classList.remove('shine'); shine = f; f.classList.add('shine'); } });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { build(); pickOne(); }, 300); });
}

/* ---------- boot ---------- */
roles(); spotlight(); life(); how(); voices(); campuses(); trust(); track(); talk(); crowd();
FX.init();
document.fonts.ready.then(() => { setTabs($('#spottabs'), D.spot[spotI].cat); ScrollTrigger.refresh(); });
})();
