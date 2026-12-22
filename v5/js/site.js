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
const lenis = new Lenis({ lerp: .065, wheelMultiplier: .8, touchMultiplier: 1.4, smoothWheel: !still });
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
let storyT = 0, storyS = 0;   // storyS eases after storyT, so nothing in the intro ever jumps
ScrollTrigger.create({ trigger: story, start: 'top top', end: 'bottom bottom', onUpdate: s => { storyT = s.progress * 10.3; } });

// rotating domains in the hero
const rot = $$('#rot b'); let ri = 0;
rot[0].classList.add('on');
setInterval(() => { rot[ri].classList.remove('on'); rot[ri].classList.add('off'); const o = rot[ri]; setTimeout(() => o.classList.remove('off'), 700); ri = (ri + 1) % rot.length; rot[ri].classList.add('on'); }, 2200);

// the hero cover: the words alone first; scrolling opens a lens from the centre, straight through them
const cover = $('#cover'), coverIn = $('#coverin'), cue = $('#cue'), stageEl = $('.stage');
function coverTick(t) {
  const k = ease(seg(t, .22, .7)), Wd = innerWidth, H = innerHeight;
  const r = k * Math.hypot(Wd, H) * .56;
  cover.style.setProperty('--cx', '50%'); cover.style.setProperty('--cy', '50%');
  cover.style.setProperty('--r', r.toFixed(1) + 'px');
  const f = ease(seg(t, .04, .42));
  coverIn.style.opacity = (1 - f).toFixed(3);
  coverIn.style.transform = `translate(-50%,-50%) scale(${(1 + f * .18).toFixed(4)})`;
  coverIn.style.filter = f > .01 ? `blur(${(f * 10).toFixed(1)}px)` : '';
  cue.style.opacity = (1 - seg(t, .02, .15)).toFixed(3);
  cover.classList.toggle('gone', k >= .999);
  const w = W(); if (w) w.view = { x: 0, y: 0 };
}
// a number counts up the moment its chapter arrives
function countIn(el) {
  const n = +el.dataset.n, pre = el.dataset.pre || '', suf = el.dataset.suf || '', dec = String(n).includes('.') ? 2 : 0;
  if (still) return;
  const t0 = performance.now();
  const step = () => { const e = clamp((performance.now() - t0) / 1100); el.textContent = pre + (n * (1 - Math.pow(1 - e, 3))).toFixed(dec) + suf; if (e < 1) requestAnimationFrame(step); };
  step();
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
  ci.y.textContent = `Year ${i + 1} of 4`; ci.n.textContent = p.name; ci.t.textContent = p.title;
  ci.m.innerHTML = p.modules.map(m => `<li>${esc(m)}</li>`).join('');
  ci.b.innerHTML = p.builds.map((m, j) => `<span style="--d:${j * .08 + .25}s">${esc(m)}</span>`).join('');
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
  // the sheet glides up over the map, holds for four years, then glides away
  const inK = ease(seg(t, 5.72, 6.3)), outK = ease(seg(t, 9.0, 9.45));
  const on = inK > 0 && outK < 1;
  cur.classList.toggle('on', on);
  cur.style.transform = `translateY(${((1 - inK) * 100 - outK * 100).toFixed(3)}%)`;
  cur.style.borderRadius = `${((1 - inK) * 40 + outK * 40).toFixed(1)}px ${((1 - inK) * 40 + outK * 40).toFixed(1)}px 0 0`;
  const k = seg(t, 6.3, 9.0);
  yearsFill.style.transform = innerWidth <= 1000 ? `scaleX(${k.toFixed(4)})` : `scaleY(${k.toFixed(4)})`;
  if (on) showPhase(Math.min(3, Math.floor(k * 4)));
  else if (shownPhase !== -1) { stopAnims(); shownPhase = -1; }
}

function storyTick() {
  const now = performance.now(), dt = Math.min(.1, (now - (storyTick.last || now)) / 1000); storyTick.last = now;
  storyS += (storyT - storyS) * (1 - Math.exp(-dt * (Math.abs(storyT - storyS) > 2.5 ? 16 : 7)));
  if (Math.abs(storyT - storyS) < .0005) storyS = storyT;
  const t = storyS, w = W();
  if (w) w.t = Math.min(10, t);
  coverTick(t); factsTick(t); curTick(t);
  stageEl.style.setProperty('--shade', (seg(t, .5, .8) * (1 - seg(t, 2.72, 2.95))).toFixed(3));
  for (const b of beats) {
    const span = b.b - b.a, fin = Math.min(.26, span * .32);
    const kin = b.a <= 0 ? 1 : ease(seg(t, b.a, b.a + fin)), kout = ease(seg(t, b.b - fin, b.b));
    const k = kin * (1 - kout);
    const was = b.el.classList.contains('on');
    b.el.classList.toggle('on', k > .01);
    if (!was && k > .01) { const n = $('.ch-n', b.el); if (n) countIn(n); }
    b.el.style.opacity = k.toFixed(3);
    if (!b.el.classList.contains('beat-facts')) b.el.style.translate = `0 ${((1 - kin) * 40 - kout * 40).toFixed(1)}px`;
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
  const y = scrollY, H = document.documentElement.scrollHeight - innerHeight, t = storyS;
  railFill.style.transform = `scaleX(${clamp(y / H)})`;
  const sb = story.getBoundingClientRect().bottom;
  let ch = 0;
  if (sb > innerHeight * .5) ch = t < 3 ? 0 : t < 6 ? 1 : 2;
  else for (const [el, c] of secCh) if (el.getBoundingClientRect().top < innerHeight * .5) ch = c;
  railLis.forEach((li, i) => li.classList.toggle('on', i === ch));
  const inStory = sb > 70;
  const lightStory = t < .5 || (t > 6.1 && t < 9.1);   // the cream cover and the curriculum sheet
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

/* ================= 4 · achievements: a row of posters, one result each ================= */
function spotGo(i) {
  if (i < 0) return;
  const c = $$('#prtrack .pc')[i], band = $('#prband'); if (!c) return;
  lenis.scrollTo('#proof', { duration: 1.4 });
  band.scrollTo({ left: c.offsetLeft - 40, behavior: 'smooth' });
  $$('#prtrack .pc.ping').forEach(x => x.classList.toggle('ping', false));
  setTimeout(() => c.classList.add('ping'), 700);
}
function spotCat(cat) { spotGo(D.spot.findIndex(x => x.cat === cat)); }
function setTabs(tl, key) {
  const tabs = $$('.tab', tl);
  tabs.forEach(t => { const on = t.dataset.k === key; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
  const c = tabs.find(t => t.dataset.k === key), ind = $('.tab-ind', tl);
  if (c && ind) { ind.style.width = c.offsetWidth + 'px'; ind.style.transform = `translateX(${c.offsetLeft}px)`; }
}
function spotlight() {
  const band = $('#prband'), tr = $('#prtrack');
  tr.innerHTML = D.spot.map(x => `<button class="pc" type="button" aria-pressed="false">
    <span class="pc-f">
      ${x.img ? `<img src="${IMG(x.img)}" alt="" loading="lazy" draggable="false">` : `<span class="pc-poster">${esc(x.big)}</span>`}
      <span class="pc-tag">${esc(x.cat)}</span>
      <span class="pc-txt"><b>${esc(x.big)} <small>${esc(x.unit)}</small></b><span class="pc-h">${esc(x.h)}</span><span class="pc-who">${esc(x.who)}</span></span>
    </span>
    <span class="pc-back"><span class="pc-k">Why it matters</span><span>${esc(x.why)}</span><span class="pc-who">${esc(x.who)} · ${esc(x.when)}</span></span>
  </button>`).join('');
  $('#prcount').textContent = `${D.spot.length} stories · tap one to flip`;
  tr.addEventListener('click', e => { const c = e.target.closest('.pc'); if (!c || moved) return; c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true'); });
  const step = () => (tr.firstElementChild ? tr.firstElementChild.offsetWidth + 16 : 300);
  $('#prnext').addEventListener('click', () => band.scrollBy({ left: step() * 2, behavior: 'smooth' }));
  $('#prprev').addEventListener('click', () => band.scrollBy({ left: -step() * 2, behavior: 'smooth' }));
  // drag with the mouse; touch and trackpads scroll natively
  let drag = null, moved = false;
  band.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; drag = { x: e.clientX, l: band.scrollLeft }; moved = false; });
  addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) { moved = true; band.classList.add('dragging'); } band.scrollLeft = drag.l - dx; });
  addEventListener('pointerup', () => { drag = null; band.classList.toggle('dragging', false); setTimeout(() => { moved = false; }, 0); });
  gsap.from('#prtrack .pc', { x: 120, opacity: 0, stagger: .06, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: band, start: 'top 85%' } });
  FX.mark($('#proof'));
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
  const hint = $('#trhint');
  $('#trafterlist').innerHTML = D.compare.map(r => `<li><span>${esc(r[0])}</span><b>${esc(r[1])}</b></li>`).join('');
  const stage = $('#trstage'), range = $('#trrange'), btns = $$('.trans-toggle .chip');
  let x = 100, target = 100, touched = false;
  const set = v => { target = clamp(v, 0, 100); };
  range.addEventListener('input', () => { touched = true; set(+range.value); x = target; });
  btns.forEach(b => b.addEventListener('click', () => { touched = true; set(+b.dataset.v); }));
  // as you scroll past, the line sweeps from "without" to "with"
  // desktop: the section holds still while the line travels the full width, right to left.
  // First a beat to read "without", then the sweep, then a beat to read "with", and only then the page moves on.
  ScrollTrigger.matchMedia({
    '(min-width: 761px)': () => ScrollTrigger.create({
      trigger: '#trans', start: 'top 96px', end: '+=' + Math.round(innerHeight * 2.2), pin: true, pinSpacing: true, anticipatePin: 1,
      onUpdate: s => { touched = false; set(lerp(100, 0, ease(seg(s.progress, .22, .86)))); },
    }),
    '(max-width: 760px)': () => ScrollTrigger.create({ trigger: stage, start: 'top 55%', end: 'bottom 40%', onUpdate: s => { if (!touched) set(s.progress < .5 ? 100 : 0); } }),
  });
  const tick = () => {
    requestAnimationFrame(tick);
    x += (target - x) * .16;
    stage.style.setProperty('--x', x.toFixed(2) + '%');
    range.value = x.toFixed(0);
    btns[0].classList.toggle('on', x > 50); btns[1].classList.toggle('on', x <= 50);
    stage.classList.toggle('is-after', x < 50); hint.style.opacity = x > 97 ? 1 : 0;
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
  $('#mentors').innerHTML = D.mentors.map(([img, n, r]) => `<figure class="mentor"><div class="m-ph"><img src="${IMG(img)}" alt="${esc(n)}" loading="lazy"></div><figcaption><h4>${esc(n)}</h4><p>${esc(r)}</p></figcaption></figure>`).join('');
  gsap.from('.mentor', { y: 50, opacity: 0, stagger: { each: .04, from: 'center' }, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: '#mentors', start: 'top 85%' } });
  // the arches rise from below, the quote fades in between them
  gsap.from('.arch', { yPercent: 18, opacity: 0, duration: 1.2, stagger: .15, ease: 'power3.out', clearProps: 'transform', scrollTrigger: { trigger: '.advisors', start: 'top 80%' } });
  gsap.from('.adv-q', { y: 40, opacity: 0, duration: 1, delay: .3, ease: 'power3.out', scrollTrigger: { trigger: '.advisors', start: 'top 80%' } });
  // the front page: briefs set like a newspaper column, pieces settle in as you arrive
  $('#briefs').innerHTML = D.media.map(([d, h]) => `<li><time>${esc(d)}</time><p>${esc(h)}</p></li>`).join('');
  gsap.from('.paper .pa', { y: 40, opacity: 0, rotate: (i) => (i % 2 ? 1.5 : -1.5), duration: 1, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '#paper', start: 'top 80%' } });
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
  const cv = $('#crowd'), cta = $('#apply'), g = cv.getContext('2d');
  let people = [], hero = null, base = null, dpr = 1, raf = 0, vis = false;
  const logo = new Image(); logo.src = 'img/logo.svg';
  const R = (a, b) => a + Math.random() * (b - a);
  const SKIN = ['#d9cfc7', '#c8bcb3', '#b5a89f', '#a39589', '#8f8177'];
  const HAIR = ['#1d1b1b', '#2a2624', '#3a3532', '#151414', '#4a433f'];
  const TEES = ['#e9e9e9', '#5a5a5a', '#8a8a8a', '#2e2e2e', '#b5b5b5', '#707070', '#cfcfcf', '#444'];
  function person(p, c) {
    const { x, y, s } = p;
    c.save(); c.translate(x, y); c.scale(s, s); c.rotate(p.r);
    // shoulders and chest: from above, a person looking up shows the top of the tee under the chin
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(4, 34, 50, 30, 0, 0, 7); c.fill();
    c.fillStyle = p.tee; c.beginPath(); c.ellipse(0, 26, 46, 30, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.ellipse(0, 12, 18, 9, 0, 0, 7); c.fill();
    if (p.niat) {
      c.fillStyle = '#fff'; c.font = '700 9px "Space Grotesk",sans-serif'; c.textAlign = 'center';
      if (logo.complete && logo.naturalWidth) c.drawImage(logo, -15, 32, 30, 15);
    }
    // the face, tipped back to look up
    c.fillStyle = p.skin; c.beginPath(); c.ellipse(0, 0, 21, 25, 0, 0, 7); c.fill();
    c.fillStyle = p.hair; c.beginPath();
    if (p.long) { c.ellipse(0, -8, 26, 27, 0, Math.PI * .98, Math.PI * 2.02); } else { c.ellipse(0, -9, 23, 21, 0, Math.PI * 1.02, Math.PI * 1.98); }
    c.fill();
    if (p.long) { c.beginPath(); c.ellipse(-22, 6, 7, 18, .2, 0, 7); c.ellipse(22, 6, 7, 18, -.2, 0, 7); c.fill(); }
    // eyes on us, a hint of nose and mouth
    const ex = p.look * 2;
    c.fillStyle = '#f5f5f5'; c.beginPath(); c.ellipse(-8, -2, 4.6, 3.3, 0, 0, 7); c.ellipse(8, -2, 4.6, 3.3, 0, 0, 7); c.fill();
    c.fillStyle = '#1a1a1a'; c.beginPath(); c.arc(-8 + ex, -2.5, 2.2, 0, 7); c.arc(8 + ex, -2.5, 2.2, 0, 7); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 2); c.lineTo(-1, 8); c.stroke();
    c.beginPath(); c.arc(0, 11, p.niat ? 6 : 4, .15 * Math.PI, .85 * Math.PI); c.stroke();
    c.restore();
  }
  function build() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const w = cta.offsetWidth, h = cta.offsetHeight;
    cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const step = mobile() ? 62 : 78; people = [];
    for (let row = -1, y = -20; y < h + 60; row++, y += step * .78) for (let x = (row % 2) * step * .5 - 20; x < w + 60; x += step) {
      people.push({ x: x + R(-10, 10), y: y + R(-8, 8), s: R(.78, .95) * (mobile() ? .8 : 1), r: R(-.25, .25), skin: SKIN[Math.random() * 5 | 0], hair: HAIR[Math.random() * 5 | 0], tee: TEES[Math.random() * TEES.length | 0], long: Math.random() < .4, look: R(-1, 1) });
    }
    // the NIATian stands right of the words and cards
    const hx = mobile() ? w * .7 : w * .76, hy = mobile() ? h * .42 : h * .36;
    people = people.filter(p => Math.hypot(p.x - hx, p.y - hy) > 60);
    hero = { x: hx, y: hy, s: mobile() ? 1.5 : 2.1, r: 0, skin: '#c99a7a', hair: '#1a1210', tee: '#991B1B', niat: true, long: false, look: 0 };
    base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height;
    const b = base.getContext('2d'); b.scale(dpr, dpr);
    b.fillStyle = '#141011'; b.fillRect(0, 0, w, h);
    people.sort((a, c) => a.y - c.y).forEach(p => person(p, b));
    // the crowd looks toward the light
    const gr = b.createRadialGradient(hx, hy, 40, hx, hy, Math.max(w, h) * .7);
    gr.addColorStop(0, 'rgba(20,16,17,0)'); gr.addColorStop(1, 'rgba(20,16,17,.55)'); b.fillStyle = gr; b.fillRect(0, 0, w, h);
    draw(0);
  }
  function draw(time) {
    const w = cv.width / dpr, h = cv.height / dpr;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base, 0, 0); g.scale(dpr, dpr);
    const lift = still ? 0 : Math.sin(time / 900) * 4;
    // a pool of warm light, and the NIATian lifted out of the crowd
    const gl = g.createRadialGradient(hero.x, hero.y, 10, hero.x, hero.y, 190);
    gl.addColorStop(0, 'rgba(255,200,120,.55)'); gl.addColorStop(.45, 'rgba(255,150,80,.18)'); gl.addColorStop(1, 'rgba(255,150,80,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(hero.x, hero.y, 190, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(hero.x + 14, hero.y + 70 - lift, 80, 34, 0, 0, 7); g.fill();
    person({ ...hero, y: hero.y - 18 - lift }, g);
    g.strokeStyle = 'rgba(255,214,150,.75)'; g.lineWidth = 2; g.setLineDash([4, 6]);
    g.beginPath(); g.arc(hero.x, hero.y - 6 - lift, 104, 0, 7); g.stroke(); g.setLineDash([]);
  }
  const loop = t => { raf = 0; if (!vis) return; draw(t); raf = requestAnimationFrame(loop); };
  new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !raf && !still) raf = requestAnimationFrame(loop); }).observe(cta);
  build(); logo.onload = build;
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(build, 300); });
}

function dial() {
  // a real call, the way you make one every day: dial, ring, connect, talk
  const ph = $('#ph2'), num = $('#phnum'), stat = $('#phstat'), say = $('#phsay'), clock = $('#phclock');
  const keys = Object.fromEntries($$('.ph2-keys .k', ph).map(k => [k.dataset.k, k]));
  const DIGITS = '+918008900908', fmt = d => d.replace(/^(\+91)(\d{0,4})(\d{0,4})(\d{0,2})$/, (m, a, b, c, e) => [a, b, c, e].filter(Boolean).join(' ')) || d;
  const LINES = ['Hi! I’m a 2nd-year NIATian.', 'Ask me about hostels, classes,', 'internships, anything really.'];
  let timers = [], running = false, vis = false;
  const at = (fn, ms) => timers.push(setTimeout(fn, ms));
  const now = () => { const d = new Date(); clock.textContent = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const mode = m => { ph.classList.remove('is-dial', 'is-call', 'is-live'); ph.classList.add('is-' + m); };
  function run() {
    running = true; now(); mode('dial'); num.innerHTML = '&nbsp;'; say.textContent = ''; stat.textContent = 'calling…';
    let typed = '', t = 500;
    [...DIGITS].forEach(ch => {
      const key = ch === '+' ? '0' : ch;
      at(() => { typed += ch; num.textContent = fmt(typed); keys[key].classList.add('down'); setTimeout(() => keys[key].classList.remove('down'), 160); }, t);
      t += ch === '+' ? 520 : 210 + Math.random() * 90;
    });
    at(() => ph.classList.add('press'), t + 300);
    at(() => { ph.classList.remove('press'); mode('call'); }, t + 700);
    at(() => { stat.textContent = 'ringing…'; ph.classList.add('ring'); }, t + 1500);
    at(() => { ph.classList.remove('ring'); mode('live'); let s = 0; stat.textContent = '00:00';
      timers.push(setInterval(() => { s++; stat.textContent = `00:${String(s).padStart(2, '0')}`; }, 1000)); }, t + 4200);
    LINES.forEach((l, k) => at(() => { say.textContent = l; say.classList.remove('in'); void say.offsetWidth; say.classList.add('in'); }, t + 4800 + k * 1800));
    at(() => { timers.forEach(id => { clearTimeout(id); clearInterval(id); }); timers = []; running = false; if (vis) setTimeout(run, 900); }, t + 11000);
  }
  new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !running) { if (still) { mode('live'); num.textContent = fmt(DIGITS); } else run(); } }, { threshold: .35 }).observe(ph);
}

/* ---------- boot ---------- */
roles(); spotlight(); life(); how(); voices(); campuses(); trust(); track(); talk(); dial(); crowd();
FX.init();
document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
