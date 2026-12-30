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
// phones: the address bar showing or hiding must not re-measure the page and make locked sections jump
ScrollTrigger.config({ ignoreMobileResize: true });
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
let storyT = 0, storyS = 0;
const STORY_END = 6.5;   // storyS eases after storyT, so nothing in the intro ever jumps
ScrollTrigger.create({ trigger: story, start: 'top top', end: 'bottom bottom', onUpdate: s => { storyT = s.progress * STORY_END; } });
// the story: 0-3 the rooftop and the drone, 3-6.5 the NIAT film with the outcomes as numbers
// the map has its own section above the universities; it drives the same 3D world through t 3-6
const atlas = $('#atlas'), atlasBeats = $$('[data-t]', atlas).map(el => { const [a, b] = el.dataset.t.split(',').map(Number); return { el, a, b }; });
const atlas0 = 3.18 + (innerWidth < 761 ? .34 * 2.8 : 0);
let atlasT = atlas0, atlasS = atlas0, mode = 'story';
ScrollTrigger.create({ trigger: atlas, start: 'top top', end: 'bottom bottom', onUpdate: s => { const q = innerWidth < 761 ? .34 + s.progress * .66 : s.progress; atlasT = 3.18 + q * 2.8; } });

// rotating domains in the hero
const rot = $$('#rot b'); let ri = 0;
rot[0].classList.add('on');
setInterval(() => { rot[ri].classList.remove('on'); rot[ri].classList.add('off'); const o = rot[ri]; setTimeout(() => o.classList.remove('off'), 700); ri = (ri + 1) % rot.length; rot[ri].classList.add('on'); }, 2200);

// the hero cover: the words alone first; scrolling opens a lens from the centre, straight through them
const cover = $('#cover'), coverIn = $('#coverin'), cue = $('#cue'), stageEl = $('.stage');
const hv = $('#hv'), vstory = $('#vstory');
hv.src = innerWidth < 760 ? 'vid/hero-story-m.mp4' : 'vid/hero-story.mp4';
let hvDur = 24.7, hvWant = 0, hvBusy = false, hvFree = false;
const HV_PLAY = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
hv.muted = true; hv.defaultMuted = true; hv.setAttribute('muted', ''); hv.setAttribute('playsinline', ''); hv.setAttribute('webkit-playsinline', '');
// first touch anywhere also starts it (some phones only allow playback after a gesture, e.g. iOS low-power mode)
if (HV_PLAY) addEventListener('touchstart', () => { if (hv.paused && vstory.style.visibility === 'visible') hv.play().catch(() => {}); }, { passive: true });
hv.addEventListener('loadedmetadata', () => { hvDur = hv.duration || hvDur; });
hv.addEventListener('seeked', () => { hvBusy = false; if (!hvFree && Math.abs(hv.currentTime - hvWant) > .04) seekHv(); });
function seekHv() { if (hv.readyState < 1) return; hvBusy = true; hv.currentTime = hvWant; }
function filmTick(t) {
  // the drone dives into its own lens; the film opens out of it, and your scroll plays it
  hvWant = seg(t, 3.0, 6.2) * hvDur * .9;
  // at "NIAT in numbers" the film stops following the scroll and plays in full, from the start, on a loop
  const free = t >= 5.95;
  if (HV_PLAY) {}
  else if (free && !hvFree) { hvFree = true; hv.loop = true; hv.style.opacity = 0; hvBusy = false; hv.currentTime = 0; hv.play().catch(() => {}); setTimeout(() => { hv.style.opacity = ''; }, 250); }
  else if (!free && hvFree) { hvFree = false; hv.loop = false; hv.pause(); }
  // phones never scrub the film (iOS draws nothing for a video that was only seeked, never played): it simply plays, muted, on a loop
  if (HV_PLAY) { if (t > 2.7 && hv.paused) { hv.loop = true; hv.play().catch(() => {}); } }
  else if (!hvFree && t > 2.6 && !hvBusy && Math.abs(hv.currentTime - hvWant) > .03) seekHv();
  const o = seg(t, 2.8, 3.35);
  vstory.style.visibility = o > 0 ? 'visible' : 'hidden';
  vstory.style.clipPath = o < 1 ? `circle(${(ease(o) * 75).toFixed(2)}% at 50% 50%)` : 'none';
  vstory.style.transform = `scale(${(1.12 - seg(t, 2.9, 6.3) * .12).toFixed(4)})`;
  stageEl.style.setProperty('--filmshade', seg(t, 3.2, 3.5).toFixed(3));
}
function coverTick(t) {
  const k = ease(seg(t, .22, .7)), Wd = innerWidth, H = innerHeight;
  const r = k * Math.hypot(Wd, H) * .56;
  cover.style.setProperty('--cx', '50%'); cover.style.setProperty('--cy', '50%');
  cover.style.setProperty('--r', r.toFixed(1) + 'px');
  const f = ease(seg(t, .04, .42));
  coverIn.style.opacity = (1 - f).toFixed(3);
  coverIn.style.transform = `translate(-50%,-50%) scale(${(1 + f * .18).toFixed(4)})`;
  coverIn.style.filter = f > .01 ? `blur(${(f * 10).toFixed(1)}px)` : '';
  cover.style.setProperty('--shade', (1 - ease(seg(t, .05, .6))).toFixed(3));
  cue.style.opacity = (1 - seg(t, .02, .15)).toFixed(3);
  cover.classList.toggle('gone', k >= .999);
  const w = W(); if (w) w.view = { x: 0, y: 0 };
}
// the number is there the moment its chapter arrives: no counting, just a quick rise into place
function countIn(el) {
  const n = +el.dataset.n, pre = el.dataset.pre || '', suf = el.dataset.suf || '', dec = String(n).includes('.') ? 2 : 0;
  el.textContent = pre + (dec ? n.toFixed(dec) : n.toLocaleString('en-IN')) + suf;
  if (still) return;
  el.classList.remove('rise'); void el.offsetWidth; el.classList.add('rise');
}

// four facts over the map, one at a time
const facts = $$('.fact'), factSteps = $$('.fact-steps li');
let pulse = 0;
function factsTick() {}  // the four facts now show together, as one quiet list

/* ---------- the curriculum sheet ---------- */
const cur = $('#cur'), years = $$('#years li'), yearsFill = $('#yearsfill'), anims = $('#curanim') ? $$('.an', $('#curanim')) : [];
const ci = { y: $('#cy'), n: $('#cname'), t: $('#ctitle'), m: $('#cmods'), b: $('#cbuilds'), tech: $('#ctech'), box: $('#curinfo') };
let shownPhase = -1, animTimers = [];
const later = (fn, ms) => animTimers.push(setTimeout(fn, ms));
const every = (fn, ms) => animTimers.push(setInterval(fn, ms));
function stopAnims() { animTimers.forEach(id => { clearTimeout(id); clearInterval(id); }); animTimers = []; }
function showPhase(i) {
  if (i === shownPhase) return; shownPhase = i;
  const p = D.phases[i];
  ci.y.textContent = `Phase ${i + 1} of 4`; ci.n.textContent = p.name; ci.t.textContent = p.title;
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
  if (!nn) return;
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
// the sheet holds the screen for four years: one phase per stretch of scroll
let curK = 0, curOn = false;
ScrollTrigger.create({ trigger: '#curric', start: 'top top', end: 'bottom bottom', onUpdate: s => { curK = s.progress; } });
ScrollTrigger.create({ trigger: '#curric', start: 'top bottom', end: 'bottom top', onToggle: s => { curOn = s.isActive; } });
function curTick() {
  if (!cur) return;
  const k = curK;
  cur.classList.add('on');
  yearsFill.style.transform = innerWidth <= 1000 ? `scaleX(${k.toFixed(4)})` : `scaleY(${k.toFixed(4)})`;
  if (curOn) showPhase(Math.min(3, Math.floor(k * 4 * .999)));
  else if (shownPhase !== -1) { stopAnims(); shownPhase = -1; }
}

function beatsTick(list, t) {
  for (const b of list) {
    const span = b.b - b.a, fin = Math.min(.26, span * .32);
    const kin = b.a <= 0 ? 1 : ease(seg(t, b.a, b.a + fin)), kout = ease(seg(t, b.b - fin, b.b));
    const k = kin * (1 - kout);
    const was = b.el.classList.contains('on');
    b.el.classList.toggle('on', k > .01);
    if (!was && k > .01) { const n = $('.ch-n', b.el); if (n) countIn(n); }
    b.el.style.opacity = k.toFixed(3);
    b.el.style.translate = `0 ${((1 - kin) * 40 - kout * 40).toFixed(1)}px`;
  }
}
function storyTick() {
  const now = performance.now(), dt = Math.min(.1, (now - (storyTick.last || now)) / 1000); storyTick.last = now;
  const sm = (v, to) => { v += (to - v) * (1 - Math.exp(-dt * (Math.abs(to - v) > 2.5 ? 16 : 7))); return Math.abs(to - v) < .0005 ? to : v; };
  const sr = story.getBoundingClientRect(), ar = atlas.getBoundingClientRect();
  // the drone dive (t 2.2-3.6) never rushes: however fast the scroll or the flick, it glides at a fixed top speed.
  // only a jump made while the intro is off screen (a menu link) lands at once
  const diveZone = (storyS > 2.1 && storyS < 3.7) || (storyT > 2.1 && storyT < 3.7) || (storyS < 2.1 && storyT > 3.7) || (storyS > 3.7 && storyT < 2.1);
  if (sr.bottom < 0 && Math.abs(storyT - storyS) > 1) storyS = storyT;
  else if (diveZone) { const want = storyS + (storyT - storyS) * (1 - Math.exp(-dt * 5)), cap = dt * 1.0; storyS += clamp(want - storyS, -cap, cap); if (Math.abs(storyT - storyS) < .0005) storyS = storyT; }
  else storyS = sm(storyS, storyT);
  atlasS = sm(atlasS, atlasT);
  const t = storyS, w = W();
  const storyOn = sr.bottom > 0, atlasOn = ar.top < innerHeight && ar.bottom > 0;
  const m = atlasOn ? 'atlas' : 'story';
  if (w) {
    if (m !== mode && w.ts !== undefined) w.ts = m === 'atlas' ? atlasS : Math.min(2.99, t);
    w.t = m === 'atlas' ? atlasS : Math.min(2.99, t);
    w.active = m === 'atlas' || (storyOn && t < 3.3);
  }
  mode = m;
  coverTick(t); filmTick(t); factsTick(atlasS); curTick();
  stageEl.style.setProperty('--shade', (seg(t, .5, .8) * (1 - seg(t, 2.72, 2.95))).toFixed(3));
  beatsTick(beats, t); beatsTick(atlasBeats, atlasS);
  // map labels follow their campus lights
  const at = atlasS, L = (w && m === 'atlas' && w.labels) || [];
  while (pinPool.length < L.length) { const p = document.createElement('span'); p.className = 'pin'; labelsEl.appendChild(p); pinPool.push(p); }
  pinPool.forEach((p, i) => {
    const l = L[i];
    if (!l || at < 3 || at > 6) { p.style.opacity = 0; return; }
    if (p.textContent !== l.name) p.textContent = l.name;
    p.style.opacity = l.o * seg(at, 3.25, 3.5) * (1 - seg(at, 5.75, 5.95)) * (mobile() ? seg(at, 5.3, 5.4) : 1);
    p.style.transform = `translate(${l.x}px,${l.y}px) translate(-50%,-130%)`;
  });
  const show = m === 'atlas' || (storyOn && t < 3.3);
  canvas.style.opacity = show ? 1 : 0;
  labelsEl.style.opacity = m === 'atlas' ? 1 : 0;
}

/* ---------- header, rail, skip ---------- */
const railLis = $$('.rail li'), railFill = $('#railfill'), rail = $('.rail'), nav = $('#nav'), skip = $('#skip');
const secCh = [['#key', 1], ['#life', 2], ['#atlas', 3], ['#curric', 4], ['#faq', 5]].map(([s, c]) => [$(s), c]);
let lastY = 0;
function chromeTick() {
  const y = scrollY, H = document.documentElement.scrollHeight - innerHeight, t = storyS;
  railFill.style.transform = `scaleX(${clamp(y / H)})`;
  const sb = story.getBoundingClientRect().bottom;
  let ch = 0;
  if (sb > innerHeight * .5) ch = 0;
  else for (const [el, c] of secCh) if (el.getBoundingClientRect().top < innerHeight * .5) ch = c;
  railLis.forEach((li, i) => li.classList.toggle('on', i === ch));
  const inStory = sb > 70;
  const lightStory = false;   // the hero opens straight on the dusk rooftop
  const top = inStory ? null : document.elementsFromPoint(innerWidth / 2, 40).find(e => e.matches && e.matches('.sec, .cta'));
  const apEl = document.querySelector('.hx'), apR = apEl && apEl.getBoundingClientRect();
  const darkTop = (apR && apR.top < 40 && apR.bottom > 40) || (top ? top.matches('.dark, .ink, .cta') : false);   // the achievements portal is dark too
  nav.classList.toggle('solid', inStory ? lightStory : true);
  nav.classList.toggle('on-dark', inStory ? false : darkTop);
  const bot = inStory ? null : document.elementsFromPoint(40, innerHeight - 30).find(e => e.matches && e.matches('.sec, .cta'));
  rail.classList.toggle('light', inStory ? lightStory : !!(bot && !bot.matches('.dark, .ink, .cta')));
  skip.classList.toggle('gone', sb < innerHeight * 1.3 || (mobile() && t > .4));
  // the bar stays put; once you scroll it turns to glass
  nav.classList.toggle('glass', y > 8);
  lastY = y;
}
skip.addEventListener('click', () => lenis.scrollTo('#key', { duration: 2 }));
gsap.ticker.add(() => { storyTick(); chromeTick(); });

/* ================= 3 · twelve roles, a photo follows your cursor ================= */
// the dreams students bring; each links to its own page (a placeholder page for now)
const DREAMS = [
  ['business', 'Start my own business', 'Startup cell, mentors and demo days', 'st-innfill', '100+ student startups have already come out of NIAT.'],
  ['creator', 'Become a content creator', 'Clubs, stages and a camera-ready crowd', 'life-5', 'Film, write and post about what you build, with people who cheer you on.'],
  ['earn', 'Earn while I study', 'Paid internships from your second year', 'vedant', '200+ NIATians in paid internships, ₹2.92 Cr+ in stipends.'],
  ['parents', 'Make my parents proud', 'Results they can see early', 'parent-1', 'Internships, projects and wins your family can see, not just marks.'],
  ['best-years', 'Have the best four years of my life', 'Fests, clubs, sports and friends', 'life-1', 'Dandiya nights, live stages and hackathons that run past midnight.'],
  ['win', 'Win prestigious hackathons and competitions', 'ICPC, GSoC, buildathons and more', 'ieeeWin', '4 ICPC regionalist teams and a ₹3.5L OpenAI Buildathon win.'],
  ['build', 'Build things people actually use', 'Real projects, shipped and used', 'robotics-student', '2,080+ projects built by NIATians so far.'],
  ['top-tech', 'Work at a top tech company', 'The skills top companies hire for', 'aastha', 'Learn what the 3,000+ companies in the NxtWave network hire for.'],
  ['speak', 'Get better at speaking up', 'Demo days, reviews and stage time', 'ieeeRun', 'Present your work again and again, until it feels normal.'],
  ['abroad', 'Work abroad someday', 'Global contests and global internships', 'icpc-srilanka', 'NIATians compete abroad and earn stipends from US projects.'],
  ['explore', 'Figure out what I really want', 'Try AI, robotics, product and more', 'ai-tokens', 'Explore first, then choose the path that fits you.']];
function roles() {
  // a wall of goals: one photo card per dream, each opens its own page
  const box = $('#roles'); if (!box) return;
  box.className = 'gw';
  box.innerHTML = DREAMS.map(([id, t, line, img, proof], i) => `<a class="gw-c gw-${i}" href="dream.html?d=${id}" style="--i:${i}">
      <img src="${IMG(img)}" alt="" loading="lazy" draggable="false">
      <span class="gw-go" aria-hidden="true"><span class="gw-gol">Explore this path</span><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
      <span class="gw-copy"><small>${esc(line)}</small><b>${esc(t)}</b><em>${esc(proof)}</em></span></a>`).join('');
  const cards = $$('.gw-c', box);
  // the card leans toward the cursor, like picking it up
  if (!mobile()) cards.forEach(c => {
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      c.style.setProperty('--rx', (-y * 6).toFixed(2) + 'deg'); c.style.setProperty('--ry', (x * 8).toFixed(2) + 'deg');
      c.style.setProperty('--mx', (x + .5) * 100 + '%'); c.style.setProperty('--my', (y + .5) * 100 + '%'); });
    c.addEventListener('pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
  });
  // the wall opens card by card when it scrolls in (watch the wall itself: a fully clipped card never reports as visible)
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { cards.forEach(c => c.classList.add('in')); io.disconnect(); } }), { threshold: .08 });
  io.observe(box);
}

/* ================= 4 · achievements: a row of posters, one result each ================= */
function spotGo(i) {
  if (i < 0) return;
  if (window.achFocus) return window.achFocus(D.spot[i] && D.spot[i].id);
  const c = $$('#prtrack .wf')[i]; if (!c) return;
  lenis.scrollTo(c, { offset: -innerHeight / 2 + c.offsetHeight / 2, duration: 1.4 });
  $$('#prtrack .wf.ping').forEach(x => x.classList.toggle('ping', false));
  setTimeout(() => c.classList.add('ping'), 900);
}
function spotCat(cat) { spotGo(D.spot.findIndex(x => x.cat === cat)); }
function setTabs(tl, key) {
  const tabs = $$('.tab', tl);
  tabs.forEach(t => { const on = t.dataset.k === key; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
  const c = tabs.find(t => t.dataset.k === key), ind = $('.tab-ind', tl);
  if (c && ind) { ind.style.width = c.offsetWidth + 'px'; ind.style.transform = `translateX(${c.offsetLeft}px)`; }
}
function spotlight() {
  // a university wall of fame: framed portraits under a flashlight that follows the cursor
  const fame = $('#fame'), wall = $('#prtrack');
  const BIG = new Set(['duggu', 'buildathon', 'icpc', 'editco']);
  wall.innerHTML = D.spot.map(x => `<article class="wf${BIG.has(x.id) ? ' big' : ''}${x.img ? '' : ' np'}" tabindex="0">
    <div class="wf-frame"><div class="wf-mat">
      ${x.img ? `<img src="${IMG(x.img)}" alt="" loading="lazy" draggable="false">` : `<span class="wf-poster"><b>${esc(x.big)}</b><small>${esc(x.unit)}</small></span>`}
      <div class="wf-why"><span class="wf-k">Why it matters</span><p>${esc(x.why)}</p></div>
    </div></div>
    <div class="wf-plaque"><span class="wf-cat">${esc(x.cat)} · ${esc(x.when)}</span><b>${esc(x.big)} <small>${esc(x.unit)}</small></b><span class="wf-h">${esc(x.h)}</span><span class="wf-who">${esc(x.who)}</span></div>
  </article>`).join('');
  $('#prcount').textContent = `${D.spot.length} stories on the wall · ${matchMedia('(hover: hover)').matches ? 'hover' : 'tap'} a frame to see why it matters`;
  wall.addEventListener('click', e => { const c = e.target.closest('.wf'); if (!c) return; $$('.wf.open', wall).forEach(x => x !== c && x.classList.toggle('open', false)); c.classList.toggle('open'); });
  // the flashlight
  let mx = -999, my = -999, tx = -999, ty = -999, raf = 0;
  const glide = () => { mx += (tx - mx) * .18; my += (ty - my) * .18; fame.style.setProperty('--mx', mx.toFixed(1) + 'px'); fame.style.setProperty('--my', my.toFixed(1) + 'px'); raf = Math.abs(tx - mx) + Math.abs(ty - my) > .5 ? requestAnimationFrame(glide) : 0; };
  fame.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = fame.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top; if (mx < -900) { mx = tx; my = ty; } fame.classList.add('lit'); if (!raf) raf = requestAnimationFrame(glide); });
  fame.addEventListener('pointerleave', () => fame.classList.toggle('lit', false));
  gsap.from('#prtrack .wf', { y: 60, opacity: 0, stagger: .05, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: fame, start: 'top 85%' } });
}

/* ================= 5 · life: photos and real fest clips fly into place ================= */
const LIFE_FESTS = [ // photos and clips from niatindia.com's Life of NIATians
  { v: 'life-dance-performance', cap: 'Fest night performance', at: [1, 1, 2, 2] },
  { img: 'life/l02', cap: 'Fest day, the whole crew', at: [3, 1, 2, 1] },
  { img: 'life/l05', cap: 'Photo booth, mid-fest', at: [3, 2, 1, 2] },
  { img: 'life/l06', cap: 'Live drums on the fest stage', at: [1, 4, 2, 1] },
  { v: 'life-navvari-dance-slowmo', cap: 'Navvari dance', at: [4, 2, 1, 2] },
  { img: 'life/l01', cap: 'Navratri on campus', at: [4, 5, 1, 1] },
  { img: 'life/l03', cap: 'Dandiya on the lawns', at: [1, 3, 1, 1] },
  { img: 'life/l04', cap: 'The Navratri squad', at: [2, 3, 1, 1] },
  { img: 'life/l07', cap: 'Garba, dressed for it', at: [3, 4, 1, 1] },
  { v: 'life-garba', cap: 'Garba night', at: [1, 5, 1, 1] },
  { img: 'life/l08', cap: 'Concert night', at: [4, 4, 1, 1] },
  { v: 'life-ramp-walk', cap: 'Fashion walk', at: [2, 5, 1, 1] },
  { img: 'ni/life-i', cap: 'Fest night', at: [3, 5, 1, 1] },
];
const LIFE_HACK = [ // contests, hackathons and buildathons NIATians took part in
  { v: 'ach-v2', cap: 'GenAI Buildathon grand finale, first runner-up', at: [1, 1, 2, 2] },
  { img: 'icpc-kanpur', cap: 'ICPC regionals, Kanpur', at: [3, 1, 1, 2] },
  { img: 'itechno', cap: 'iTechno ’26 at Takshashila University', at: [1, 3, 2, 1] },
  { img: 'hacktober', cap: 'Hacktoberfest 2025', at: [3, 3, 1, 1] },
  { img: 'icpc-srilanka', cap: 'ICPC, Sri Lanka', at: [4, 1, 1, 2] },
  { img: 'ieeeRun', cap: 'IEEE hackathon, on stage', at: [2, 4, 2, 1] },
  { img: 'icpc-amritapuri-kanpur', cap: 'ICPC Amritapuri and Kanpur', at: [4, 3, 1, 2] },
  { img: 'icpc-amritapuri-bengaluru', cap: 'ICPC Amritapuri and Bengaluru', at: [1, 4, 1, 2] },
  { v: 'ach-v3', cap: 'Pitching to EditCo Media', at: [2, 5, 2, 1] },
  { img: 'ieeeWin', cap: 'IEEE hackathon winners', at: [4, 5, 1, 1] },
];
const LIFE_CAMPUS = [ // the campuses NIATians study at
  { img: 'campus-3', cap: 'A NIAT partner campus', at: [1, 1, 2, 2] },
  { img: 'campus-1', cap: 'Green, quiet, built to study in', at: [3, 1, 2, 2] },
  { v: 'ach-v1', cap: 'Classmates, cheering each other on', at: [1, 3, 2, 2] },
  { img: 'campus-2', cap: 'Where the day starts', at: [3, 3, 2, 2] },
];
const LIFE_TABS = [['Life of NIATians', LIFE_FESTS]];
function life() {
  const el = $('#mosaic'), chips = $('#lifechips');
  // clips play only while you can see them, silently, like GIFs
  const vio = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting) { v.preload = 'auto'; v.play().catch(() => {}); } else v.pause(); }), { threshold: .2 });
  const draw = list => {
    el.innerHTML = list.map(it => {
      const [c, r, cs, rs] = it.at;
      const media = it.v
        ? `<video src="vid/${it.v}.mp4" poster="vid/${it.v}.webp" muted loop playsinline preload="none" aria-label="${esc(it.cap)}"></video>`
        : `<img src="${IMG(it.img)}" alt="${esc(it.cap)}" loading="lazy">`;
      return `<figure class="tile" tabindex="0" style="grid-column:${c}/span ${cs};grid-row:${r}/span ${rs}">${media}<figcaption>${esc(it.cap)}</figcaption></figure>`;
    }).join('');
    if (!still) $$('video', el).forEach(v => vio.observe(v));
  };
  draw(LIFE_FESTS);
  // tabs switch what the collage shows: the tiles fade out and the new set deals in
  chips.classList.add('life-tabs');
  chips.innerHTML = LIFE_TABS.map(([t, l], i) => `<button type="button" class="chip${i ? '' : ' on'}" aria-pressed="${!i}" data-i="${i}">${t}<small>${l.length}</small></button>`).join('');
  chips.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.classList.contains('on')) return;
    $$('button', chips).forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    el.classList.add('swap');
    setTimeout(() => { draw(LIFE_TABS[+b.dataset.i][1]); el.classList.remove('swap'); el.classList.add('deal'); setTimeout(() => el.classList.remove('deal'), 900); }, still ? 0 : 320);
  });
  if (still) return;
  // phones: each photo slides in from the bottom right as it comes into view
  if (mobile()) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
    const watch = () => $$('.tile', el).forEach((t, i) => { t.classList.add('fly'); t.style.setProperty('--fd', (i % 3) * 80 + 'ms'); io.observe(t); });
    watch(); new MutationObserver(watch).observe(el, { childList: true });
    return;
  }
  // desktop: the photos wait off the bottom right from the start, and fly in as the section scrolls up into view,
  // settled by the time it reaches the top of the screen
  const from = i => ({ x: 34 + (i % 5) * 9, y: 55 + (i % 4) * 14, r: 8 + (i % 3) * 5, s: .7 });
  let prog = 0;
  const apply = () => {
    $$('.tile', el).forEach((t, i) => {
      const f = from(i), q = clamp((prog - .08 - i * .018) / .72), d = 1 - Math.pow(1 - q, 2);
      t.style.transform = d >= 1 ? '' : `translate(${f.x * (1 - d)}vw,${f.y * (1 - d)}vh) rotate(${f.r * (1 - d)}deg) scale(${f.s + (1 - f.s) * d})`;
    });
  };
  ScrollTrigger.create({ trigger: '#life', start: 'top bottom', end: 'top top', scrub: true, onUpdate: s => { prog = s.progress; apply(); }, onRefresh: s => { prog = s.progress; apply(); } });
  apply(); new MutationObserver(apply).observe(el, { childList: true });
}

/* ================= 6 · benefits stack + the same student, with and without NIAT ================= */
function how() {
  const cards = $$('.ben');
  if (!mobile() && !still) cards.forEach((c, i) => {
    if (i === cards.length - 1) return;
    gsap.to(c, { scale: .95, ease: 'none', scrollTrigger: { trigger: cards[i + 1], start: 'top 65%', end: 'top 140px', scrub: true } });
  });
  // face-off: both stories side by side, topic by topic. Rows land from both sides as you scroll; the score counts up
  const fo = $('#fo'), rowsEl = $('#forows'), N = D.compare.length;
  $('#fototal').textContent = N;
  rowsEl.innerHTML = D.compare.map((r, i) => `<li class="fo-row"><div class="fo-cell fo-bad"><i aria-hidden="true">✕</i><span>${esc(r[2])}</span></div>
    <b class="fo-topic">${esc(r[0])}</b><div class="fo-cell fo-good"><i aria-hidden="true">✓</i><span>${esc(r[1])}</span></div></li>`).join('');
  const rows = $$('.fo-row', rowsEl), score = $('#foscore');
  let shown = -1;
  const show = k => { if (k === shown) return; shown = k; rows.forEach((r, i) => r.classList.toggle('in', i < k)); score.textContent = k; fo.style.setProperty('--p', (k / N).toFixed(3)); fo.classList.toggle('done', k === N); };
  if (still) show(N);
  else if (mobile()) {
    const seen = new Set();
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.add(e.target); score.textContent = seen.size; fo.style.setProperty('--p', (seen.size / N).toFixed(3)); fo.classList.toggle('done', seen.size === N); io.unobserve(e.target); } }), { rootMargin: '0px 0px -18% 0px', threshold: .35 });
    rows.forEach(r => io.observe(r));
  }
  else ScrollTrigger.create({ trigger: rowsEl, start: 'top 80%', end: 'bottom 60%', onUpdate: s => show(Math.min(N, Math.ceil(s.progress * N))), onLeave: () => show(N), onRefresh: s => show(Math.min(N, Math.ceil(s.progress * N))) });
}

/* ================= 7 · voices: two rows that drift with the scroll ================= */
function voices() {
  const a = D.parents.map(n => `<figure class="vo wide"><img src="${IMG(n)}" alt="NIAT parents on camera" loading="lazy"><span class="play" aria-hidden="true">▶</span><figcaption>Parent</figcaption></figure>`).join('');
  const t1 = $('#vo1'); t1.innerHTML = a + a;
  ScrollTrigger.create({ trigger: '#parents', start: 'top bottom', end: 'bottom top', onUpdate: s => { t1.style.transform = `translateX(${-s.progress * 30}%)`; } });
}
/* ================= 3 · key achievements: the peak wins, year first ================= */
const KEY = [['aastha', '2nd year', 'ISRO'], ['vedant', '2nd year', 'OpenTelemetry, US'], ['icpc', '12 NIATians', 'ICPC Regionals'],
  ['gsoc', 'NIATian', 'Google Summer of Code'], ['editco', '2nd years', 'Startup, ₹30 lakh+'], ['buildathon', 'NIATians', 'OpenAI Academy buildathon']];
function keyAch() {
  const box = $('#kgrid');
  box.innerHTML = KEY.map(([id, yr, to], i) => {
    const x = D.spot.find(z => z.id === id); if (!x) return '';
    return `<a class="kc${i < 2 ? ' big' : ''}${x.img ? '' : ' np'}" href="#proof" data-id="${id}">
      ${x.img ? `<img src="${IMG(x.img)}" alt="${esc(x.who)}" loading="lazy">` : `<span class="kc-poster">${esc(x.big)}</span>`}
      <span class="kc-yr"><b>${esc(yr)}</b><i aria-hidden="true">→</i><b>${esc(to)}</b></span>
      <span class="kc-b"><b class="kc-big">${esc(x.big)} <small>${esc(x.unit)}</small></b><span class="kc-h">${esc(x.h)}</span><span class="kc-who">${esc(x.who)}</span></span>
    </a>`;
  }).join('');
  box.addEventListener('click', e => { const a = e.target.closest('.kc'); if (!a) return; e.preventDefault(); e.stopPropagation(); spotGo(D.spot.findIndex(z => z.id === a.dataset.id)); }, true);
  gsap.from('#kgrid .kc', { y: 50, opacity: 0, stagger: .07, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: box, start: 'top 85%' } });
}
/* ================= 6 · the hiring network ================= */
function hiring() {
  const n = $('#hiren');
  ScrollTrigger.create({ trigger: '#hiring', start: 'top 70%', once: true, onEnter: () => {
    if (still) return; n.classList.add('rise');
  } });
  // the logo wall: four rows drifting in opposite directions
  const L = ['google', 'accenture', 'deloitte', 'amazon', 'bank-of-america', 'bosch', 'nvidia', 'samsung', 'infosys', 'tcs', 'jio', 'tech-mahindra', 'goldman-sachs', 'oracle', 'wipro', 'apollo', 'sap', 'capgemini',
    'cyient', 'hcl', 'tata-elxsi', 'needl-ai', 'fareportal', 'cognizant', 'cgi', 'merkle', 'mindtree', 'delhivery', 'fractal', 'napier', 'gep', 'prodapt', 'tanla', 'globallogic', 'ntt-data'];
  const rows = [0, 1, 2].map(r => L.filter((_, k) => k % 3 === r));
  $('#logowall').innerHTML = rows.map((r, k) => {
    // a real white copy of each logo (no CSS filter on moving images, which some browsers draw with missing tiles); the colour logo fades in on hover
    const KEEP = new Set(['goldman-sachs', 'sap', 'jio']);
    const cells = r.map(n => KEEP.has(n) ? `<span class="lw"><img class="lw-k" src="img/logos/t/${n}.webp" alt="${n.replace(/-/g, ' ')}" decoding="async"></span>`
      : `<span class="lw"><img class="lw-w" src="img/logos/w/${n}.webp" alt="${n.replace(/-/g, ' ')}" decoding="async"><img class="lw-c" src="img/logos/t/${n}.webp" alt="" aria-hidden="true" decoding="async"></span>`).join('');
    return `<div class="lw-row${k % 2 ? ' rev' : ''}" style="--d:${36 + k * 6}s"><div class="lw-track">${cells}${cells.replace(/alt="[^"]*"/g, 'alt=""')}</div></div>`;
  }).join('');
  // every logo at the same visual weight: wide wordmarks run lower, square marks stand taller
  const fit = im => { const r = im.naturalWidth / im.naturalHeight || 3, m = mobile() ? .72 : 1; im.style.height = Math.round(Math.min(46, Math.max(20, 58 / Math.sqrt(r))) * m) + 'px'; };
  $$('#logowall img').forEach(im => im.complete ? fit(im) : im.addEventListener('load', () => fit(im), { once: true }));
}
/* ================= the syllabus: four years, one tab each ================= */
function syllabus() {
  const tabs = $('#syltabs'), sheet = $('#sylsheet'); if (!tabs) return;
  const P = D.phases;
  // one line on what each build actually does, so the cards read as projects, not buzzwords
  const WHAT = {
    'AI News Summarizer': 'Reads the day’s news and writes the three lines that matter.',
    'AI Social Media Automation': 'Plans, writes and posts content on a schedule, with no one at the keyboard.',
    'AI Podcast Generator': 'Turns an article into a two-voice audio episode.',
    'RAG-Based Knowledge Assistant': 'Answers questions from your own notes, and shows where each answer came from.',
    'AI Mock Interview Assistant': 'Asks real interview questions, listens, and scores your answers.',
    'Game Development Crew (multi-agent)': 'A team of AI agents that designs, codes and tests a small game together.',
    'Fraud Detection Agent': 'Flags suspicious transactions as they happen.',
    'Real-Time Object Detection System': 'Finds and labels objects in a live camera feed.',
    'AI Medical Image Diagnosis': 'Reads scans and highlights the areas a doctor should check.',
    'Quadcopter Drone Design': 'Design, wire and fly your own drone.',
    'Autonomous Navigation System (SLAM)': 'A robot that maps a room and finds its own way through it.',
    'Smart Intruder Alert System': 'A camera and sensors that spot an intruder and send an alert.',
  };
  const VERB = ['You start using AI', 'You build AI systems', 'You scale AI to production', 'You put AI into the real world'];
  tabs.innerHTML = P.map((p, i) => `<button type="button" role="tab" class="syl-tab" data-i="${i}" aria-selected="false">
      <small>Phase ${p.n}</small><b>${esc(p.name)}</b><span>${esc(VERB[i])}</span><i class="syl-tick"></i></button>`).join('');
  const btn = $$('.syl-tab', tabs);
  let cur = -1, auto = null;
  const show = (i, dir = 1) => {
    i = (i + P.length) % P.length; if (i === cur) return;
    cur = i; const p = P[i];
    btn.forEach((b, j) => { b.classList.toggle('on', j === i); b.classList.toggle('past', j < i); b.setAttribute('aria-selected', j === i); });
    tabs.style.setProperty('--k', i);
    sheet.innerHTML = `<div class="syl-pg" style="--dir:${dir}">
      <div class="syl-id"><span class="syl-num">0${p.n}</span><p class="syl-of">Phase ${p.n} of 4</p><h3>${esc(p.name)}</h3><p class="syl-title">${esc(p.title)}</p></div>
      <div class="syl-col syl-learn"><p class="syl-k">What you learn</p><ol>${p.modules.map((m, j) => `<li style="--j:${j}"><em>${p.n}.${j + 1}</em><span>${esc(m)}</span></li>`).join('')}</ol>
        <p class="syl-k syl-k2">Core CS alongside</p><ul class="syl-tech">${p.tech.map((t, j) => `<li style="--j:${j}">${esc(t)}</li>`).join('')}</ul></div>
      <div class="syl-col syl-build"><p class="syl-k">What you build</p>${p.builds.map((m, j) => `<article class="syl-proj" style="--j:${j}"><em>Build 0${j + 1}</em><h4>${esc(m)}</h4><p>${esc(WHAT[m] || '')}</p></article>`).join('')}</div>
      <nav class="syl-nav"><button type="button" class="syl-prev" ${i ? '' : 'disabled'}>← ${i ? 'Phase ' + i + ' · ' + esc(P[i - 1].name) : ''}</button>
        <span class="syl-dots">${P.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</span>
        <button type="button" class="syl-next" ${i < 3 ? '' : 'disabled'}>${i < 3 ? 'Phase ' + (i + 2) + ' · ' + esc(P[i + 1].name) : ''} →</button></nav></div>`;
    $('.syl-prev', sheet).onclick = () => { stop(); show(cur - 1, -1); };
    $('.syl-next', sheet).onclick = () => { stop(); show(cur + 1, 1); };
    if (mobile()) { const t = btn[i]; tabs.scrollTo({ left: t.offsetLeft - 16, behavior: 'smooth' }); }
  };
  const stop = () => { clearInterval(auto); auto = null; tabs.classList.remove('auto'); };
  btn.forEach(b => b.addEventListener('click', () => { stop(); show(+b.dataset.i, +b.dataset.i > cur ? 1 : -1); }));
  tabs.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); stop(); const d = e.key === 'ArrowRight' ? 1 : -1; show(cur + d, d); btn[cur].focus(); } });
  // swipe the sheet on a phone
  let sx = 0, sy = 0;
  sheet.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  sheet.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) { stop(); const d = dx < 0 ? 1 : -1; if (cur + d >= 0 && cur + d < 4) show(cur + d, d); } }, { passive: true });
  show(0);
  // a gentle walk through the years while it sits in view, until the visitor takes over
  if (!still) ScrollTrigger.create({ trigger: sheet, start: 'top 70%', end: 'bottom 20%',
    onToggle: st => { if (st.isActive && auto === null && !tabs.dataset.done) { tabs.classList.add('auto'); auto = setInterval(() => { if (cur >= 3) { stop(); tabs.dataset.done = 1; return; } show(cur + 1, 1); }, 6000); } else if (!st.isActive && auto) { clearInterval(auto); auto = null; tabs.classList.remove('auto'); } } });
}
/* ================= 12c · hiring managers ================= */
// hiring managers: name, role, company, logo, clip length, and the key point of their clip
// NOTE: the key points are placeholders written from each person's role; swap in the real line from each clip
const HR = [
  ['hr-01', 'Chaitanya Arikati', 'Head of Talent Acquisition', 'Abjayon', 'abjayon.svg', '1:42', 'Day-one ready', 'Less onboarding than a typical fresher: they arrive already used to real codebases and code reviews.'],
  ['hr-02', 'Raja Sekhar', 'Senior HR Executive', 'West Agile Labs', '', '2:11', 'Strong fundamentals', 'They explain why their code works, not just that it runs. That shows up in the technical round.'],
  ['hr-03', 'Pavan Kumar', 'Founder & CEO', 'ProCorp', 'procorp.png', '1:53', 'Portfolio over marks', 'Shortlists come from what they have built. The projects carry the conversation, not the résumé.'],
  ['hr-04', 'Vinay Nawale', 'Head of Human Resources', 'GS Tech Technologies', '', '1:37', 'Interview-ready', 'They know what each round is testing, so the interview is about the work and not about nerves.'],
  ['hr-05', 'Gopal Parvathaneni', 'Chairman & CEO', 'EPSoft', 'epsoft.png', '1:33', 'Ownership', 'Give them a problem and they take it end to end, from the first commit to the demo.'],
  ['hr-06', 'Vasu Adunutula', 'Co-Founder', 'Cybersophy', '', '1:11', 'Fast learners', 'A new stack is a week, not a quarter. They have learned how to learn.'],
  ['hr-07', 'Vamshi Priya', 'HR Recruiter', 'Tvisha', 'tvisha.png', '2:03', 'Clear communicators', 'They talk through their thinking out loud, which makes them easy to interview and easy to work with.'],
  ['hr-08', 'Omkar Tadepalli', 'MD & CEO', 'Caprus IT', 'caprus.png', '1:50', 'Industry-aligned skills', 'What they learned is what we use: current tools, current practices, no relearning on the job.'],
  ['hr-09', 'Pradeep Kanneganti', 'CEO & Founder', 'Coretek Labs', 'coretek.svg', '2:12', 'Consistent quality', 'We came back because the second batch was as good as the first. That is why we keep hiring.'],
  ['hr-10', 'Anukriti Rai', 'Solutions Engineer', 'Nuron', '', '1:37', 'Team players', 'They review each other’s work without being asked. That habit carries straight into our teams.']];
const HR_YT = ['K_mIDRkBEGw', 'LIb3_AyZ_wQ', 'hUfEOmF9TaQ', '6EiBJ37MMFc', 'f1k5caShuOY', 'cYa8QopFaEY', '_D9WGUpBZsM', 'zApgysr1Dqk', 'G7k29X1Q5V8', 'Bltckr4HX-w'];
function hirers() {
  // a living wall: columns of hiring-manager cards drifting up and down, photo cards and key-point cards mixed
  const wall = $('#hw');
  const co = h => h[4] ? `<img class="hw-logo" src="img/hlogos/${h[4]}" alt="${esc(h[3])}" loading="lazy">` : `<b class="hw-co">${esc(h[3])}</b>`;
  const photo = h => `<article class="hwc ph" data-yt="${HR_YT[HR.indexOf(h)] || ''}"><img class="hw-img" src="${IMG(h[0])}" alt="" loading="lazy"><span class="hw-play" aria-hidden="true">▶</span><span class="hw-dur">${h[5]}</span>
    <div class="hw-cap"><span class="hw-pt">${esc(h[6])}</span><b>${esc(h[1])}</b><span class="hw-r">${esc(h[2])}</span><span class="hw-cob">${co(h)}</span></div></article>`;
  const text = h => `<article class="hwc tx"><div class="hw-top"><img class="hw-av" src="${IMG(h[0])}" alt="" loading="lazy"><span class="hw-pt">${esc(h[6])}</span></div>
    <b class="hw-n">${esc(h[1])}</b><span class="hw-r">${esc(h[2])}</span><div class="hw-cob">${co(h)}</div><p>${esc(h[7])}</p></article>`;
  const cards = HR.flatMap((h, i) => { const t = text(HR[(i + 3) % HR.length]); return i % 2 ? [t, photo(h)] : [photo(h), t]; });
  // built like the reference wall: six fixed columns, no drifting. The two middle columns sit in place under
  // the heading; the rest start further down (the edges furthest) and rise into a gentle arch as the wall
  // scrolls in, then each column keeps its own pace. On phones the whole grid is scaled down, like the reference.
  const ROWS = 5, NC = 6;
  const OFF = [1000, 560, 0, 0, 560, 1000], SETTLE = [222, 110, 0, 0, 110, 222], PACE = [-.07, .16, -.03, .06, -.12, .09];
  wall.innerHTML = `<div class="hw-grid">${[...Array(NC)].map((_, c) => `<div class="hw-col">${[...Array(ROWS)].map((_, r) => cards[(r * NC + c) % cards.length]).join('')}</div>`).join('')}</div><i class="hw-fade" aria-hidden="true"></i>`;
  const grid = $('.hw-grid', wall), cols = $$('.hw-col', wall).map((el, c) => ({ el, off: OFF[c], settle: SETTLE[c], pace: PACE[c] }));
  const head = $('#hirers .head');
  const fit = () => { const sc = parseFloat(getComputedStyle(wall).getPropertyValue('--hw-scale')) || 1; grid.style.marginBottom = `${-(grid.offsetHeight * (1 - sc))}px`; };
  fit(); addEventListener('resize', fit); addEventListener('load', fit);
  // each clip plays muted inside its card while the card is on screen; a click plays it with sound
  const yt = (id, sound) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=${sound ? 0 : 1}&controls=${sound ? 1 : 0}&loop=1&playlist=${id}&playsinline=1&modestbranding=1&rel=0&iv_load_policy=3&disablekb=1`;
  const vio = new IntersectionObserver(es => es.forEach(e => {
    const c = e.target, id = c.dataset.yt; if (!id) return;
    let f = $('iframe.hw-yt', c);
    if (e.isIntersecting && !f && !still && !matchMedia('(hover: none)').matches) {   // phones: clips play on a tap only, so nothing pops in while scrolling
      f = document.createElement('iframe'); f.className = 'hw-yt'; f.title = 'Hiring manager video';
      f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.setAttribute('frameborder', '0'); f.src = yt(id, false);
      f.addEventListener('load', () => setTimeout(() => f.classList.add('on'), 700), { once: true });
      c.prepend(f);
    } else if (!e.isIntersecting && f && !c.classList.contains('sound')) f.remove();
  }), { rootMargin: '120px 0px', threshold: .15 });
  $$('.hwc.ph', wall).forEach(c => vio.observe(c));
  wall.addEventListener('click', e => {
    const c = e.target.closest('.hwc.ph'); if (!c || !c.dataset.yt) return;
    $$('.hwc.ph.sound', wall).forEach(o => { if (o !== c) { o.classList.remove('sound'); const f = $('iframe.hw-yt', o); if (f) f.src = yt(o.dataset.yt, false); } });
    let f = $('iframe.hw-yt', c);
    if (!f) { f = document.createElement('iframe'); f.className = 'hw-yt on'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.setAttribute('allowfullscreen', ''); c.prepend(f); }
    c.classList.add('sound'); f.classList.add('on'); f.src = yt(c.dataset.yt, true);
  });
  // the rise starts as the wall's top enters at the foot of the screen and has settled a quarter of the way down
  const ease3 = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const target = () => clamp((1 - wall.getBoundingClientRect().top / innerHeight) / .75);
  let cur = target();
  const render = () => {
    const r = wall.getBoundingClientRect(), e = ease3(cur), past = still ? 0 : Math.max(0, .25 * innerHeight - r.top);
    for (const { el, off, settle, pace } of cols) el.style.transform = `translate3d(0,${(settle + (off - settle) * (1 - e) - past * pace).toFixed(1)}px,0)`;
    // the heading fades as the highest card reaches it, and comes back on the way up
    if (head) { const h = head.getBoundingClientRect(); let top = Infinity; for (const { el } of cols) top = Math.min(top, el.firstElementChild.getBoundingClientRect().top); head.style.opacity = (1 - clamp((h.bottom + 40 - top) / (h.height + 40))).toFixed(3); }
  };
  const tick = () => {
    requestAnimationFrame(tick);
    const r = wall.getBoundingClientRect(); if (r.bottom < -300 || r.top > innerHeight + 300) return;
    const t = target(); cur = still ? t : cur + (t - cur) * .08; if (Math.abs(t - cur) < 1e-4) cur = t;
    render();
  };
  render(); tick();
}

/* ================= 8 · universities: four first, all on request, smooth reflow ================= */
const CAMPUS_IMG = { 'GMR Institute of Technology': 'campus-1', 'Ajeenkya DY Patil University': 'campus-2', 'Sanjay Ghodawat University': 'campus-3', 'Noida International University': 'ni/uni-niu' };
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
  if ($('#briefs')) $('#briefs').innerHTML = D.media.map(([d, h, , u]) => `<li><time>${esc(d)}</time><p><a href="${u}" target="_blank" rel="noopener">${esc(h)}</a></p></li>`).join('');
  if ($('#paper')) gsap.from('.paper .pa', { y: 40, opacity: 0, rotate: (i) => (i % 2 ? 1.5 : -1.5), duration: 1, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '#paper', start: 'top 80%' } });
}

/* ================= 10 · NxtWave track record: drag it, scroll it, or let it drift ================= */
function track() {
  const one = D.placements.map(([img, n, r, l, co]) => `<figure class="pl"><img src="${IMG(img)}" alt="${esc(n)}" loading="lazy" draggable="false"><div><b>${esc(l)}</b><span>${esc(n)}${r ? ' · ' + esc(r) : ''}</span>${co ? `<img class="pl-co" src="${IMG(co)}" alt="" loading="lazy">` : ''}</div></figure>`).join('');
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
function paid() {
  // the stipend board: a spotlight on one NIATian, and a ledger of every intern: the stipend, the period, the company
  const num = s => { const m = String(s).match(/[\d,]+/g); return m ? +m[m.length - 1].replace(/,/g, '') : 0; };
  const CO = D.company || {};
  const period = dur => dur ? dur.replace(/\s*months?$/, '').trim() + (/^1$/.test(dur.replace(/\s*months?$/, '').trim()) ? '-month' : '-month') + ' internship' : 'Total stipend earned';
  const all = D.interns.map(([img, n, role, amt, dur]) => ({ img, n, role: role.replace(/,\s*[^,]+$/, ''), amt, dur, k: /backend/i.test(role) ? 'Backend' : /full|mern/i.test(role) ? 'Full stack' : 'SDE, AI and more' }))
    .concat(D.earners.map(([img, n, amt]) => ({ img, n, role: 'Across internships', amt, dur: '', k: 'Top earners' })))
    .map(x => ({ ...x, v: num(x.amt), co: CO[x.n] || ['', ''], per: period(x.dur) })).sort((a, b) => b.v - a.v);
  const logo = (c, cls) => c[1] ? `<span class="${cls}"><img src="img/clogo/${c[1]}" alt="${esc(c[0])}" loading="lazy"></span>` : c[0] ? `<span class="${cls} txt">${esc(c[0])}</span>` : '';
  const board = $('#paidboard'), spot = $('.pb-spot', board), list = $('.pb-rows', board), tabs = $('.pb-tabs', board);
  // the wheel scrolls the list only while it can still move that way; at the first or last row it hands over to the page
  list.addEventListener('wheel', e => {
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY, max = list.scrollHeight - list.clientHeight;
    const can = dy > 0 ? list.scrollTop < max - 1 : list.scrollTop > 1;
    if (!can || max <= 0) return;                     // let it bubble: the page scrolls on to the next section
    e.preventDefault(); e.stopPropagation();
    list.scrollTop = Math.max(0, Math.min(max, list.scrollTop + dy));
  }, { passive: false });
  const TABS = ['All', 'Top earners', 'Backend', 'Full stack', 'SDE, AI and more'];
  tabs.innerHTML = TABS.map((t, i) => `<button type="button" class="${i ? '' : 'on'}" data-k="${t}">${t}<small>${i ? all.filter(x => x.k === t).length : all.length}</small></button>`).join('');
  let rows = [], cur = -1, hold = false, timer;
  const show = i => {
    if (i === cur || !rows[i]) return; cur = i; const x = rows[i].x;
    rows.forEach((r, j) => r.el.classList.toggle('on', j === i));
    const months = Math.min(12, num(x.dur.split('–').pop()) || 0);
    spot.dataset.k = x.k;
    spot.innerHTML = `<div class="pb-img"><img src="${IMG(x.img)}" alt="${esc(x.n)}"></div>
      <figcaption>${logo(x.co, 'pb-logo big')}<b>${esc(x.n)}</b>${YR[x.n] ? `<span class="pb-yr">${YR[x.n]} NIATian</span>` : ''}<span class="pb-role">${esc(x.role)}${x.co[0] ? ' · ' + esc(x.co[0]) : ''}</span>
      <p class="pb-amt">${esc(x.amt)}</p><p class="pb-per">${esc(x.per)}</p>
      ${months ? `<div class="pb-months">${'<i></i>'.repeat(months)}</div><p class="pb-pm">≈ ₹${Math.round(x.v / months).toLocaleString('en-IN')} every month</p>` : ''}</figcaption><span class="pb-glare"></span>`;
  };
  // the year each NIATian was in, where it is on record; the cursor and the photo card show it (add names here as years come in)
  const YR = D.internYear || {};   // edit the years in data.js
  const render = k => {
    const xs = all.filter(x => k === 'All' || x.k === k);
    list.innerHTML = xs.map(x => `<li tabindex="0"${YR[x.n] ? ` data-cx="${YR[x.n]}"` : ''}><img src="${IMG(x.img)}" alt="" loading="lazy">
      <div class="pb-who"><b>${esc(x.n)}</b><span>${YR[x.n] ? `<i class="pb-ry">${YR[x.n]}</i>` : ''}${esc(x.role)}</span></div>
      <div class="pb-co">${logo(x.co, 'pb-logo')}</div>
      <div class="pb-pay"><em>${esc(x.amt)}</em><small>${esc(x.per)}</small></div></li>`).join('');
    rows = $$('li', list).map((el, i) => ({ el, x: xs[i] }));
    rows.forEach((r, i) => { const go = () => { hold = true; show(i); }; r.el.addEventListener('pointerenter', go); r.el.addEventListener('focus', go); r.el.addEventListener('click', go); });
    cur = -1; show(0); list.scrollTop = 0;
  };
  tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('button', tabs).forEach(t => t.classList.toggle('on', t === b)); hold = false; render(b.dataset.k); });
  list.addEventListener('pointerleave', () => { hold = false; });
  // hover: the card leans to the cursor, a light follows it, and the cursor leaves a trail of that internship's own marks
  const MARKS = { Backend: ['{ }', 'API', 'SQL', '200 OK', 'GET /', 'db'], 'Full stack': ['</>', 'npm', 'UI', 'API', 'div', 'git'], 'SDE, AI and more': ['AI', 'fn()', 'ML', '∑', '0 1', '=>'], 'Top earners': ['₹', '₹', '₹', '₹'] };
  let last = 0;
  if (matchMedia('(hover:hover)').matches && !still) {
    spot.addEventListener('pointermove', e => {
      const r = spot.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      spot.style.setProperty('--mx', px * 100 + '%'); spot.style.setProperty('--my', py * 100 + '%');
      spot.style.transform = `perspective(1100px) rotateY(${(px - .5) * 7}deg) rotateX(${(.5 - py) * 6}deg)`;
      const now = performance.now(); if (now - last < 90) return; last = now;
      const set = MARKS[spot.dataset.k] || MARKS.Backend, m = document.createElement('i');
      m.className = 'pb-trail' + (spot.dataset.k === 'Top earners' ? ' coin' : '');
      m.textContent = set[Math.random() * set.length | 0];
      m.style.left = e.clientX - r.left + 'px'; m.style.top = e.clientY - r.top + 'px'; m.style.setProperty('--dx', (Math.random() - .5) * 60 + 'px');
      spot.appendChild(m); setTimeout(() => m.remove(), 1100);
    });
    spot.addEventListener('pointerenter', () => { spot.classList.add('hov'); hold = true; });
    spot.addEventListener('pointerleave', () => { spot.classList.remove('hov'); spot.style.transform = ''; hold = false; });
  }
  render('All');
  // while nobody is pointing at it, the spotlight walks down the board
  const io = new IntersectionObserver(([e]) => { clearInterval(timer); if (e.isIntersecting && !still) timer = setInterval(() => { if (!hold) show((cur + 1) % Math.min(rows.length, 8)); }, 3200); });
  io.observe(board);
}

function certificate() {
  // type your name onto the certificate, then stamp it
  const hint = $('#certhint'), slot = $('#ccslot'), name = $('#ccname'), card = $('#certc'), stamps = $('#ccstamps'), ghost = $('#ccghost'), art = $('#certart'), date = $('#ccdate');
  // a gold-foil seal: scalloped rim, engraved ring text, red ribbon tails
  const rim = [...Array(64)].map((_, k) => { const a = k / 64 * Math.PI * 2, r = k % 2 ? 54 : 58; return `${(60 + Math.cos(a) * r).toFixed(1)},${(60 + Math.sin(a) * r).toFixed(1)}`; }).join(' ');
  const SEAL = `<svg viewBox="0 0 120 150"><defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F8E7A8"/><stop offset=".3" stop-color="#D4A93C"/><stop offset=".55" stop-color="#FFF1BE"/><stop offset=".8" stop-color="#B8862B"/><stop offset="1" stop-color="#E9C866"/></linearGradient>
    <linearGradient id="gold2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C99A35"/><stop offset=".5" stop-color="#F3D98A"/><stop offset="1" stop-color="#A97A22"/></linearGradient>
    <path id="sealp" d="M60 60m-35 0a35 35 0 1 1 70 0a35 35 0 1 1-70 0"/></defs>
    <path d="M44 92 L34 146 L46 136 L54 148 L60 96Z" fill="#8E1218"/><path d="M76 92 L86 146 L74 136 L66 148 L60 96Z" fill="#A3161D"/>
    <polygon points="${rim}" fill="url(#gold)" stroke="#9C7020" stroke-width=".6"/>
    <circle cx="60" cy="60" r="45" fill="url(#gold2)" stroke="#8E6518" stroke-width=".8"/>
    <circle cx="60" cy="60" r="41" fill="none" stroke="#7A5512" stroke-width=".6" stroke-dasharray="1.2 1.6"/>
    <circle cx="60" cy="60" r="27" fill="url(#gold)" stroke="#8E6518" stroke-width=".8"/>
    <text font-size="7.6" font-weight="700" letter-spacing="1.6" fill="#6B4A0E" font-family="Cormorant,serif"><textPath href="#sealp">INDUSTRY READY · NIAT · CLASS OF 2031 ·</textPath></text>
    <text x="60" y="64" text-anchor="middle" font-size="15" font-weight="700" fill="#6B4A0E" font-family="Cormorant,serif" letter-spacing="1">NIAT</text>
    <text x="60" y="74" text-anchor="middle" font-size="5.5" font-weight="700" letter-spacing="1.4" fill="#6B4A0E" font-family="Cormorant,serif">EST. 2023</text></svg>`;
  ghost.innerHTML = SEAL;
  // you write straight onto the certificate: the name line is the input
  const val = () => name.textContent.replace(/\s+/g, ' ').trim();
  const fit = () => { const t = val(); name.style.fontSize = t.length > 20 ? 'clamp(26px,2.6vw,38px)' : t.length > 14 ? 'clamp(32px,3.2vw,46px)' : ''; };
  name.addEventListener('animationend', () => name.classList.remove('ink'));
  name.addEventListener('beforeinput', e => { if (e.inputType && e.inputType.startsWith('insert') && val().length >= 26) e.preventDefault(); });
  name.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); stamp(); } });
  name.addEventListener('paste', e => { e.preventDefault(); const t = (e.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' ').slice(0, 26); document.execCommand('insertText', false, t); });
  name.addEventListener('input', () => {
    if (!val()) name.textContent = '';
    name.classList.toggle('typed', !!val()); fit(); hint.classList.toggle('done', !!val());
    name.classList.remove('ink'); void name.offsetWidth; name.classList.add('ink');
  });
  name.addEventListener('focus', () => card.classList.add('writing'));
  name.addEventListener('blur', () => card.classList.remove('writing'));
  const stamp = (x, y) => {
    if (!val()) { name.focus(); card.classList.remove('nudge'); void card.offsetWidth; card.classList.add('nudge'); return; }
    const r = card.getBoundingClientRect();
    if (x === undefined) { const b = slot.getBoundingClientRect(), k = r.width / card.offsetWidth; x = (b.left + b.width / 2 - r.left) / k; y = (b.top + b.height / 2 - r.top) / k; }
    const el = document.createElement('div');
    el.className = 'cc-stamp'; el.innerHTML = SEAL + '<i class="cc-burst"></i>';
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.setProperty('--rot', (Math.random() * 30 - 15).toFixed(1) + 'deg');
    stamps.replaceChildren(el); card.classList.add('sealed'); hint.classList.add('sealed'); hint.lastElementChild.innerHTML = 'Sealed. <b>Signed by you.</b> Change the name or press again any time.';
    const d = new Date(); date.textContent = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); date.classList.add('set');
    setTimeout(() => { card.classList.remove('thud'); void card.offsetWidth; card.classList.add('thud'); }, 260);
  };
  slot.addEventListener('click', e => { e.stopPropagation(); stamp(); });
  card.addEventListener('click', e => { if (e.target.closest('#ccname')) return; const r = card.getBoundingClientRect(), k = r.width / card.offsetWidth; stamp((e.clientX - r.left) / k, (e.clientY - r.top) / k); });
  // the stamp follows the pointer over the certificate
  if (matchMedia('(hover:hover)').matches) {
    card.addEventListener('pointermove', e => { const r = art.getBoundingClientRect(); ghost.style.transform = `translate(${e.clientX - r.left}px,${e.clientY - r.top}px)`; art.classList.toggle('aim', !e.target.closest('#ccname') && !!val()); });
    card.addEventListener('pointerleave', () => art.classList.remove('aim'));
    card.addEventListener('pointerdown', () => { ghost.classList.add('down'); setTimeout(() => ghost.classList.remove('down'), 200); });
  }
}

function crowd() {
  // a crowd of real NIATians fading back into the dark; as you arrive, the lights drop on everyone but one
  const box = $('#throng'), rowsEl = $('#throws'), tag = $('#thtag'), cv = $('#thdust'), cta = $('#apply');
  // the crowd photo (same one as the reference site): one student in a NIAT hoodie, everyone else fades to grey
  rowsEl.innerHTML = '<img class="th-photo th-col" src="img/cta-crowd-color.webp" alt="" draggable="false"><img class="th-photo th-grey" src="img/cta-crowd.webp" alt="" draggable="false">';
  let dim = 0;
  const IW = 1400, IH = 788, HEAD = [698, 244], CHEST = [698, 470];
  // where a point of the photo lands on screen, with object-fit: cover and the photo's focus
  const at = ([x, y]) => {
    // the photo element can be wider than the band (on desktop it is, so it can sit further right)
    const ph = rowsEl.querySelector('.th-photo'), L = ph ? ph.offsetLeft : 0, W = ph ? ph.offsetWidth : box.clientWidth, H = box.clientHeight;
    const k = Math.max(W / IW, H / IH), fx = mobile() ? .5 : .5, fy = mobile() ? .45 : .4;
    const ox = (W - IW * k) * fx, oy = (H - IH * k) * fy;
    return [L + ox + x * k, oy + y * k];
  };
  const place = () => {
    const [hx, hy] = at(HEAD), [cx, cy] = at(CHEST);
    tag.style.left = hx + 'px'; tag.style.top = Math.max(16, hy - 14) + 'px';
    box.style.setProperty('--ox', cx + 'px'); box.style.setProperty('--oy', cy + 'px');
  };
  place();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(place, 150); });
  // the lights go down as the section comes in
  const setDim = p => { dim = p; box.style.setProperty('--dim', p.toFixed(3)); box.classList.toggle('lit-one', p > .55); };
  if (still) setDim(1);
  else ScrollTrigger.create({ trigger: cta, start: 'top 85%', end: 'top 15%', scrub: true, onUpdate: s => setDim(s.progress) });
  // star dust: drifting specks across the crowd, thickest around the one
  const g = cv.getContext('2d'); let dots = [], vis = false;
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = box.clientWidth * d; cv.height = box.clientHeight * d; g.setTransform(d, 0, 0, d, 0, 0);
    dots = [...Array(mobile() ? 110 : 220)].map((_, i) => ({ near: i % 3 === 0, x: Math.random(), y: Math.random(), v: .2 + Math.random() * .6, s: .5 + Math.random() * 1.6, p: Math.random() * 6.28 })); };
  size(); addEventListener('resize', size);
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(box);
  const draw = now => {
    requestAnimationFrame(draw); if (!vis) return;
    const W = box.clientWidth, H = box.clientHeight, ox = parseFloat(box.style.getPropertyValue('--ox')) || W / 2, oy = parseFloat(box.style.getPropertyValue('--oy')) || H / 2;
    g.clearRect(0, 0, W, H);
    for (const d of dots) {
      let x, y;
      if (d.near) { const a = d.p + now * .00025 * d.v, rr = (40 + d.x * 140) * (mobile() ? .7 : 1); x = ox + Math.cos(a) * rr * .7; y = oy + Math.sin(a) * rr - ((now * .02 * d.v + d.y * 300) % 300) * .4; }
      else { x = d.x * W; y = (d.y * H - now * .006 * d.v) % H; if (y < 0) y += H; }
      const tw = .45 + .55 * Math.sin(now * .003 * d.v + d.p);
      const a = d.near ? tw * (.25 + dim * .75) : tw * (.5 - dim * .25);
      g.fillStyle = d.near ? `rgba(255,214,140,${a.toFixed(3)})` : `rgba(190,210,255,${(a * .7).toFixed(3)})`;
      g.beginPath(); g.arc(x, y, d.s * (d.near ? 1.2 : 1), 0, 6.283); g.fill();
    }
  };
  if (!still) requestAnimationFrame(draw);
}

function dial() {
  // a real call, the way you make one every day: dial, ring, connect, talk
  const ph = $('#ph2'), num = $('#phnum'), stat = $('#phstat'), say = $('#phsay'), clock = $('#phclock');
  const keys = Object.fromEntries($$('.ph2-keys .k', ph).map(k => [k.dataset.k, k]));
  const DIGITS = '+919999999999', fmt = d => d.replace(/^(\+91)(\d{0,5})(\d{0,5})()$/, (m, a, b, c, e) => [a, b, c, e].filter(Boolean).join(' ')) || d;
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

/* ---------- every section title: words rise out of a blur one by one, the highlight underlines itself, words lift under the cursor ---------- */
function headings() {
  const skip = '.ch-h, .cur-h, .mask, .hx-title, .hx-intro h2';
  const hs = $$('section h2, .sec h2').filter(h => !h.matches(skip) && !h.closest('.hx-intro') && !h.dataset.words);
  hs.forEach(h => {
    h.dataset.words = '1'; let n = 0;
    const walk = node => [...node.childNodes].forEach(c => {
      if (c.nodeType === 3) {
        if (!c.textContent.trim()) return;
        const frag = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach(w => {
          if (!w) return;
          if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
          const sp = document.createElement('span'); sp.className = 'hwd'; sp.style.setProperty('--i', n++); sp.textContent = w; frag.appendChild(sp);
        });
        c.replaceWith(frag);
      } else if (c.nodeType === 1 && !c.matches('svg, img, br')) walk(c);
    });
    walk(h);
    h.classList.add('hwords');
  });
  if (still) { hs.forEach(h => h.classList.add('hon')); return; }
  const hio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('hon'); hio.unobserve(e.target); } }), { threshold: 0, rootMargin: '0px 0px -12% 0px' });
  hs.forEach(h => hio.observe(h));
}

syllabus(); roles(); certificate(); achievements(); paid(); hiring(); life(); how(); voices(); hirers(); campuses(); trust(); track(); talk(); dial(); crowd();
headings();
FX.init();
document.fonts.ready.then(() => ScrollTrigger.refresh());
function achievements() {
  // THE HALL OF FAME: a spotlight walks you through the headline wins one by one, then opens onto the whole wall, then the press
  const root = $('#achroot'), S = Object.fromEntries(D.spot.map(x => [x.id, x]));
  // eight exhibits, in the order a parent would want to hear them
  const HEAD = [
    { id: 'icpc', tag: 'ICPC', imgs: ['icpc-kanpur', 'icpc-amritapuri-bengaluru', 'icpc-amritapuri-kanpur', 'icpc-srilanka'], opens: 'A regional placing is one of the strongest lines a software résumé can carry. Top product companies read it first.' },
    { id: 'gsoc', tag: 'GSoC', opens: 'Public, reviewed code in a real open-source project: proof anyone in the world can check, years before graduation.' },
    { id: 'aastha', tag: 'ISRO', imgs: ['aastha'], opens: 'Her work was reviewed at India’s national space-tech hackathon, as a second-year student.' },
    { id: 'vedant', tag: 'OpenTelemetry', imgs: ['vedant'], opens: 'A paid role on a global engineering project, paid in dollars, while still in college.' },
    { id: 'vaibhavi', tag: 'Deccan AI', imgs: ['vaibhavi'], opens: 'Two extra years of real, paid engineering experience before most students write a first résumé.' },
    { id: 'buildathon', tag: 'Buildathon', vid: 'ach-buildathon', opens: 'Building with GenAI, on stage, against India’s best student builders, and winning.' },
    { id: 'editco', tag: 'EditCo', vid: 'ach-editco', opens: 'Real clients, real invoices and a company, before they finished their degree.' },
    { id: 'ieee', tag: 'IEEE', imgs: ['ieeeWin', 'ieeeRun'], opens: 'Judged by working engineers, and two NIATian teams took both top spots.' },
  ];
  const POSTER = { buildathon: 'vid/ach-buildathon.webp', editco: 'vid/ach-editco.webp' };
  const HDS = new Set(['aastha', 'vedant', 'vaibhavi', 'ieeeWin', 'ieeeRun', 'icpc-kanpur', 'icpc-srilanka', 'icpc-amritapuri-kanpur', 'icpc-amritapuri-bengaluru']);
  const art = (x, img) => img ? `<img src="${HDS.has(img) ? `img/hd/${img}.webp` : IMG(img)}" alt="" loading="lazy">` : POSTER[x.id] ? `<img src="${POSTER[x.id]}" alt="" loading="lazy">` : `<div class="hf-poster"><b>${esc(x.big)}</b><span>${esc(x.unit)}</span></div>`;
  const media = h => h.vid ? `<video src="vid/${h.vid}.mp4" poster="vid/${h.vid}.webp" muted loop playsinline preload="none"></video>`
    : h.imgs ? h.imgs.map((m, k) => `<img class="${k ? '' : 'on'}" src="${IMG(m)}" alt="" loading="lazy">`).join('')
    : `<div class="hx-poster"><span>Google</span><b>Summer of Code</b><i>Selected · ${esc(S[h.id].who)}</i></div>`;
  const amb = h => h.vid ? `vid/${h.vid}.webp` : h.imgs ? IMG(h.imgs[0]) : '';
  const CATS = ['All', ...new Set(D.spot.map(x => x.cat))];
  // the year the student was in when they won it (only where it is on record)
  const YEAR = { vaibhavi: 'In 2nd year', vedant: 'In 2nd year', aastha: 'In 2nd year', editco: 'Built by 2nd-years' };
  const COLLAB = [['Collaboration', 'OpenAI Academy', 'India’s largest GenAI buildathon', 'openai'], ['Collaboration', 'BASE44', 'AI app-building, in every kit', 'base44'], ['Recognised', 'World Economic Forum', 'NxtWave, Technology Pioneer', 'wef'], ['Partnered', 'NSDC', 'To upskill 3 million students', 'nsdc']];
  // a photo for each clipping, in the same order as D.media, printed like newsprint
  
  root.innerHTML = `<div class="hf">
    <div class="hx" style="--n:${HEAD.length}">
      <div class="hx-stage">
        <div class="hx-intro" aria-hidden="false"><div class="hx-it"><p class="eyebrow">The NIAT hall of fame</p>
          <h2 class="hx-title">All eyes on <em>NIATians<b class="hx-dot">.</b></em></h2>
          <p class="hx-isub">The wins that should be on every parent’s mind, and why each one is rare.</p></div></div>
        <div class="ap-view hx-ap"><div class="ap-layer ap-cur" aria-live="polite"></div><div class="ap-layer ap-inc" aria-hidden="true"></div></div>
        <nav class="hx-index" aria-label="Exhibits">${HEAD.map((h, i) => `<button type="button" class="${i ? '' : 'on'}" data-i="${i}"><small>${String(i + 1).padStart(2, '0')}</small>${esc(h.tag)}<i></i></button>`).join('')}</nav>
      </div>
    </div>
    <div class="hf-wall wrap" id="hfwall">
      <div class="hf-wallhead"><h3>The whole wall. <em>Every win, at once.</em></h3><p>${matchMedia('(hover: hover)').matches ? 'Hover any card for the full story.' : 'Tap any card for the full story.'}</p>
        <div class="hf-cats" role="group" aria-label="Filter achievements">${CATS.map((c, i) => `<button type="button" class="${i ? '' : 'on'}" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
      <div class="hf-grid">${D.spot.map(x => `<figure class="hf-w${x.img ? '' : ' np'}" data-c="${esc(x.cat)}" data-id="${x.id}" tabindex="0">
        <div class="hf-wimg">${art(x, x.img)}${YEAR[x.id] ? `<span class="hf-yr">${YEAR[x.id]}</span>` : ''}</div>
        <figcaption><b>${esc(x.big)} <small>${esc(x.unit)}</small></b><span>${esc(x.h)}</span></figcaption>
        <div class="hf-why"></div><span class="hf-tap" aria-hidden="true">Read story <b>›</b></span></figure>`).join('')}</div>
    </div>
    <div class="hf-press wrap">
      <h3>On the record. <em>Collaborations and press.</em></h3>
      <div class="hf-collab">${COLLAB.map(([k, b, t, l]) => `<div class="hf-plaque"><span>${k}</span><i class="hf-lg"><img src="img/press/${l}.svg" alt="${b}" onerror="this.parentNode.remove()"></i><b>${b}</b><p>${t}</p></div>`).join('')}</div>
      <div class="hf-cutsbar"><p class="hf-cutsk">Featured in the Media</p><div class="hf-cutsnav"><button type="button" data-d="-1" aria-label="Previous clippings">←</button><button type="button" data-d="1" aria-label="More clippings">→</button></div></div>
      <div class="hf-cuts" tabindex="0" aria-label="Press clippings"><div class="hf-cutstrack">${D.media.map(([d, t], i) => `<article class="hf-clip" style="--r:${((i * 37) % 7 - 3) * .6}deg;--e:${i % 3}">
        <i class="tape"></i><header><span>NIAT · In the news</span><time>${esc(d)}</time></header>
        <p>${esc(t)}</p><figure class="hf-cimg"><img src="${IMG(D.media[i][2])}" alt="" loading="lazy" draggable="false"></figure><footer><span></span><span></span></footer></article>`).join('')}</div></div>
    </div>
  </div>`;
  // the hall: scroll walks you from exhibit to exhibit
  const hx = $('.hx', root), idx = $$('.hx-index button', root);
  const intro = $('.hx-intro', root), dot = $('.hx-dot', root);
  const P = apPortal(S, $('.hx-ap', root));
  // scroll picks which story is on; the change from one story to the next then always plays through to the end,
  // so stopping mid-scroll never leaves half of one story over another
  let goal = 0, lastI = -1, curI = 0, anim = null;
  const DUR = still ? 1 : 950;
  const st = ScrollTrigger.create({ trigger: hx, start: 'top top', end: 'bottom bottom', onUpdate: t => {
    // first the title, then the full stop opens like a lens onto the hall
    const FI = 1.3 / (HEAD.length + 1.3), q = clamp(t.progress / FI), o = ease(seg(q, .3, 1));
    const r = intro.getBoundingClientRect(), d = dot.getBoundingClientRect();
    intro.style.setProperty('--dx', (d.left - r.left + d.width * .5).toFixed(1) + 'px'); intro.style.setProperty('--dy', (d.top - r.top + d.height * .72).toFixed(1) + 'px');
    intro.style.setProperty('--r', (o * Math.hypot(r.width, r.height) * 1.05).toFixed(1) + 'px');
    intro.style.setProperty('--t', seg(q, .05, .55).toFixed(3)); intro.classList.toggle('gone', o >= 1);
    goal = clamp((t.progress - FI) / (1 - FI)) * HEAD.length; } });
  const frame = now => {
    requestAnimationFrame(frame); now = now || performance.now();
    const f = Math.min(HEAD.length - .0001, goal), ti = Math.floor(f);
    // the next story opens over the current one, straight to wherever the scroll is now, and always to the end
    if (!anim && ti !== curI) anim = { to: ti, t0: now };
    if (anim) {
      const k = clamp((now - anim.t0) / DUR);
      P.install(curI, anim.to); P.motion(.38 + .62 * k);
      if (k >= 1) { curI = anim.to; anim = null; P.install(curI); P.motion(0); }
    } else { P.install(curI); P.motion(0); }
    const on = anim ? anim.to : curI;
    if (on !== lastI) { idx.forEach((b, j) => b.classList.toggle('on', j === on)); lastI = on; }
    idx[ti].style.setProperty('--p', (f - ti).toFixed(3));
  };
  frame();
  idx.forEach((b, i) => b.addEventListener('click', () => { const FI = 1.3 / (HEAD.length + 1.3); lenis.scrollTo(st.start + (st.end - st.start) * (FI + (1 - FI) * (i + .5) / HEAD.length), { duration: 1.2 }); }));
  // the wall: filter, and a flashlight that follows the cursor
  const wall = $('#hfwall'), cards = $$('.hf-w', wall);
  $$('.hf-cats button', wall).forEach(b => b.addEventListener('click', () => {
    $$('.hf-cats button', wall).forEach(x => x.classList.toggle('on', x === b));
    cards.forEach(c => c.classList.toggle('dim', b.dataset.c !== 'All' && c.dataset.c !== b.dataset.c)); }));
  wall.addEventListener('pointermove', e => { const r = wall.getBoundingClientRect(); wall.style.setProperty('--mx', e.clientX - r.left + 'px'); wall.style.setProperty('--my', e.clientY - r.top + 'px'); wall.classList.add('lit'); });
  wall.addEventListener('pointerleave', () => wall.classList.remove('lit'));
  // each card tells the same story as the main exhibit: category and date, the result, the headline, what happened, and the rare line
  const STX = Object.fromEntries((window.__apST || []).map(x => [x.id, x]));
  const info = id => { const a = STX[id], x = S[id]; return a ? { k: a.cat + (a.date ? ' · ' + a.date : ''), res: a.result, h: a.headline, d: a.detail, r: a.rare }
    : { k: x.cat, res: `${x.big} ${x.unit || ''}`.trim(), h: x.h, d: x.what, r: x.rare }; };
  const story = i => `<p class="hf-k">${esc(i.k)}</p><p class="hf-res">${esc(i.res)}</p><b>${esc(i.h)}</b><p>${esc(i.d)}</p>${i.r ? `<p class="hf-rare"><span aria-hidden="true">✦</span> ${esc(i.r)}</p>` : ''}`;
  cards.forEach(c => { $('.hf-why', c).innerHTML = story(info(c.dataset.id)); c.setAttribute('role', 'button'); c.setAttribute('aria-label', 'Read the story: ' + $('figcaption span', c).textContent); });
  // phones: a tap opens the story in a sheet from the bottom, big enough to read; tap outside or ✕ to close
  const touch = matchMedia('(hover: none)');
  const sheet = document.createElement('div'); sheet.className = 'hf-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
  sheet.innerHTML = '<div class="hf-sh-bg"></div><div class="hf-sh-card"><button type="button" class="hf-sh-x" aria-label="Close">✕</button><div class="hf-sh-img"></div><div class="hf-sh-body"></div></div>';
  document.body.appendChild(sheet);
  const close = () => { sheet.classList.remove('on'); lenis.start && lenis.start(); };
  $('.hf-sh-bg', sheet).addEventListener('click', close); $('.hf-sh-x', sheet).addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  cards.forEach(c => c.addEventListener('click', () => {
    if (!touch.matches) return c.classList.toggle('open');
    const im = $('.hf-wimg img', c);
    $('.hf-sh-img', sheet).innerHTML = im ? `<img src="${im.getAttribute('src')}" alt="">` : '';
    $('.hf-sh-body', sheet).innerHTML = story(info(c.dataset.id));
    sheet.classList.add('on'); lenis.stop && lenis.stop();
  }));
  window.achFocus = id => { const c = cards.find(x => x.dataset.id === id); if (!c) return lenis.scrollTo('#key');
    lenis.scrollTo(c, { offset: -innerHeight / 2 + c.offsetHeight / 2, duration: 1.4 }); setTimeout(() => { c.classList.add('ping'); setTimeout(() => c.classList.remove('ping'), 1600); }, 900); };
  // the clippings rail: drag it, or use the arrows
  const cuts = $('.hf-cuts', root);
  if (cuts) {
    let dn = false, sx = 0, sl = 0, moved = 0;
    cuts.addEventListener('pointerdown', e => { dn = true; moved = 0; sx = e.clientX; sl = cuts.scrollLeft; cuts.classList.add('drag'); });
    addEventListener('pointerup', () => { dn = false; cuts.classList.remove('drag'); });
    cuts.addEventListener('pointermove', e => { if (!dn) return; moved = Math.abs(e.clientX - sx); cuts.scrollLeft = sl - (e.clientX - sx); });
    $$('.hf-cutsnav button', root).forEach(b => b.addEventListener('click', () => cuts.scrollBy({ left: +b.dataset.d * cuts.clientWidth * .8, behavior: 'smooth' })));
  }
  // frames and clippings rise in as they come into view
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.hf-w, .hf-clip, .hf-plaque', root).forEach((el, k) => { el.style.setProperty('--d', (k % 5) * 70 + 'ms'); io.observe(el); });
  // collaborations and press live in their own section, below the placement outcomes
  const press = $('.hf-press', root), host = $('#pressroot'); if (press && host) host.append(press);
}

function apPortal(S, view) {
  // each story: the headline win, what happened, and one highlighted line on why it is rare (from D.spot)
  const ST = [
    { id: 'icpc', tab: 'ICPC', cat: 'Programming contest', date: 'ICPC Regionals', result: '12 NIATians', headline: 'Four teams qualified for the ICPC Regionals.', detail: 'NIATian teams qualified for regional rounds of the international university programming competition.', person: '4 NIATian teams', sub: 'Amritapuri · Kanpur · Bengaluru · Sri Lanka', kind: 'deck',
      // one team per entry, shown one after another. To add a team, add a line: [image, team / regional, college (optional)]
      media: [['icpc-amritapuri-kanpur', 'ICPC Amritapuri & Kanpur', ''], ['icpc-kanpur', 'ICPC Kanpur', ''], ['icpc-srilanka', 'ICPC Sri Lanka', ''], ['icpc-amritapuri-bengaluru', 'ICPC Amritapuri', '']] },
    { id: 'gsoc', tab: 'GSoC', cat: 'Open source', date: 'Selected', result: 'GSoC', headline: 'Selected for Google Summer of Code.', detail: 'Sonika Chowdary Gutha was selected for the international program connecting contributors with open-source organisations.', person: 'Sonika Chowdary Gutha', sub: 'Google Summer of Code selection', kind: 'poster' },
    { id: 'aastha', tab: 'ISRO', cat: 'National contest', date: 'BAH 2026', result: 'Finalist', headline: 'At ISRO’s Bharatiya Antariksh Hackathon 2026.', detail: 'Aastha Gawas reached the finals of ISRO’s national space-tech hackathon while studying in her second year.', person: 'Aastha Gawas', sub: '2nd-year NIATian · BAH 2026 finalist', kind: 'portrait', media: [['aastha', 'Aastha Gawas']] },
    { id: 'vedant', tab: 'OpenTelemetry', cat: 'Internship', date: '2nd year', result: '₹1.2 lakh', headline: 'US stipend at OpenTelemetry.', detail: 'Vedant Malode secured a software engineering internship with a global open-source project.', person: 'Vedant Malode', sub: '2nd-year NIATian · SDE intern', kind: 'portrait', media: [['vedant', 'Vedant Malode']] },
    { id: 'vaibhavi', tab: 'Deccan AI', cat: 'Internship', date: 'Oct 2026 · 2nd year', result: '₹50,000', headline: 'Stipend at Deccan AI.', detail: 'Duggu Vaibhavi joined Deccan AI as a software development engineering intern in her second year.', person: 'Duggu Vaibhavi', sub: '2nd-year NIATian · SDE intern', kind: 'portrait', media: [['vaibhavi', 'Duggu Vaibhavi']] },
    { id: 'buildathon', tab: 'Buildathon', cat: 'GenAI competition', date: 'Grand Finale 2026', result: '₹3.5 lakh', headline: 'Won at OpenAI Academy × NxtWave Buildathon.', detail: 'NIATian teams won prize money for their work at the 2026 GenAI Buildathon grand finale.', person: 'NIATian winners', sub: 'OpenAI Academy × NxtWave Buildathon · 2026', kind: 'cover', src: 'img/hd/ach-buildathon.webp' },
    { id: 'editco', tab: 'EditCo', cat: 'Student startup', date: '2nd year', result: '₹30 lakh+', headline: 'Earned by a student-built design agency.', detail: 'Four second-year NIATians built EditCo to solve design problems for small businesses and earned more than ₹30 lakh.', person: 'The EditCo team', sub: '4 second-year NIATians', kind: 'cover', src: 'img/hd/ach-editco.webp' },
    { id: 'ieee', tab: 'IEEE', cat: 'Hackathon', date: 'Oct 2026 · Jaipur', result: '₹45,000', headline: 'Winner and runner-up at IEEE Ignite.', detail: 'Two NIATian teams took both the winner and runner-up positions at IEEE Ignite Hackathon in Jaipur.', person: 'Two NIATian teams', sub: '₹25,000 winner · ₹20,000 runner-up', kind: 'grid', media: [['ieeeWin', 'Winner · ₹25,000'], ['ieeeRun', 'Runner-up · ₹20,000']] },
  ];
  ST.forEach(x => { x.rare = (S[x.id] && S[x.id].rare) || ''; });
  window.__apST = ST;   // the wall below shows these same words for the same wins
  const HL = { icpc: 'ICPC Regionals', gsoc: 'Google Summer of Code', aastha: 'ISRO’s Bharatiya Antariksh Hackathon 2026', vedant: 'OpenTelemetry', vaibhavi: 'Deccan AI',
    buildathon: 'OpenAI Academy × NxtWave Buildathon', editco: 'student-built design agency', ieee: 'Winner and runner-up' };
  const head = x => esc(x.headline);
  // a palette per story: accent, ink, bright, glow, pale
  const COL = [['#a83c35', '#402022', '#ffd0bb', '#82372c', '#ead4bd'], ['#4c49a5', '#282447', '#cec9ff', '#544c96', '#d9d8f2'], ['#a53a2e', '#4b2627', '#ffd1a2', '#8c503d', '#eacca9'], ['#6639a1', '#342146', '#eaceff', '#684d92', '#e6d6f2'],
    ['#166b97', '#1b3447', '#b9e8f5', '#305e88', '#cee2e9'], ['#347355', '#203d35', '#c8ebbd', '#426c50', '#d4e5c9'], ['#ac522b', '#492b27', '#ffca8e', '#875038', '#efdab8'], ['#984b70', '#3c2141', '#ffd1e3', '#854867', '#ecd4de']];
  const vars = i => COL[i].map((c, j) => ['--accent', '--ink', '--bright', '--glow', '--pale'][j] + ':' + c).join(';');
  const src = n => n.includes('/') ? n : `img/hd/${n}.webp`;
  const img = (n, alt) => `<span class="ap-bg" style="background-image:url('${src(n)}')" aria-hidden="true"></span><img src="${src(n)}" alt="${esc(alt)}" loading="eager" draggable="false">`;
  const media = x => x.kind === 'poster' ? `<div class="ap-media ap-gsoc"><span class="ap-glyph" aria-hidden="true">&lt;/&gt;</span><b>Google<br>Summer of Code</b><small>Selected contributor</small></div>`
    : x.kind === 'deck' ? `<div class="ap-media ap-deck" data-id="${x.id}"><span class="ap-dkbg" aria-hidden="true"></span>${x.media.map(([n, c], k) => `<figure class="ap-dk" data-k="${k}"><img src="${src(n)}" alt="${esc(c)} team" loading="eager" draggable="false"></figure>`).join('')}
      <div class="ap-dots" aria-hidden="true">${x.media.map(() => '<i></i>').join('')}</div></div>`
    : x.kind === 'grid' ? `<div class="ap-media ap-grid${x.media.length === 2 ? ' two' : ''}">${x.media.map(([n, c]) => `<figure class="ap-tile">${img(n, c)}<figcaption>${esc(c)}</figcaption></figure>`).join('')}</div>`
    : `<div class="ap-media ${x.kind === 'portrait' ? 'portrait' : 'cover'}">${x.src ? img(x.src, x.person) : img(x.media[0][0], x.media[0][1])}</div>`;
  // width / height of what each frame holds, so the frame takes the photo's own shape and nothing is cropped
  const AR = { icpc: .8, gsoc: .8, aastha: 887 / 1400, vedant: 1.25, vaibhavi: 1017 / 1400, buildathon: 1800 / 1080, editco: 1800 / 870, ieee: .68 };
  const scene = (x, i) => `<article class="ap-scene" style="${vars(i)}"><div class="ap-glow" aria-hidden="true"></div>
    <div class="ap-window${x.kind === 'portrait' ? '' : ' group'}" style="--ar:${AR[x.id] || 1}">${media(x)}
      <div class="ap-cap"><b>${esc(x.person)}</b><span>${esc(x.sub)}</span></div></div>
    <div class="ap-copy"><p class="ap-meta"><strong>${esc(x.cat)}</strong><i aria-hidden="true"></i><span>${esc(x.date)}</span></p>
      <p class="ap-result${x.result.length > 8 ? ' compact' : ''}">${esc(x.result)}</p>
      <h3>${head(x)}</h3><p class="ap-detail">${esc(x.detail)}</p>
      ${x.rare ? `<div class="ap-rare"><i class="ap-star" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2l2.6 6.9L22 12l-7.4 3.1L12 22l-2.6-6.9L2 12l7.4-3.1z"/></svg></i><p>${esc(x.rare)}</p></div>` : ''}</div></article>`;
  const cur = $('.ap-cur', view), inc = $('.ap-inc', view);
  let active = -1, step = 640;
  const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  let nextI = -1;
  // team decks (ICPC): one team on top at a time, the next one rises every few seconds; the caption follows the team on top
  let deckI = 0;
  const deck = () => $$('.ap-deck', view).forEach(d => {
    const x = ST.find(s => s.id === d.dataset.id), n = x.media.length, top = deckI % n, [m, team, college] = x.media[top];
    $$('.ap-dk', d).forEach(f => { const p = (+f.dataset.k - top + n) % n; f.dataset.p = p === n - 1 && n > 2 ? 'out' : Math.min(p, 3); });
    $$('.ap-dots i', d).forEach((e, k) => e.classList.toggle('on', k === top));
    $('.ap-dkbg', d).style.backgroundImage = `url('${src(m)}')`;
    const cap = d.closest('.ap-window').querySelector('.ap-cap');
    $('b', cap).textContent = team; $('span', cap).textContent = college || `Team ${top + 1} of ${n} · Regional qualifier`;
  });
  if (!still) setInterval(() => { if (!document.hidden && $('.ap-deck', view)) { deckI++; deck(); } }, 2800);
  const install = (i, j = -1) => {
    if (i !== active) { active = i; cur.innerHTML = scene(ST[i], i); deck(); }
    if (j !== nextI) { nextI = j; inc.innerHTML = j >= 0 ? scene(ST[j], j) : ''; deck(); }
  };
  const pose = (el, p) => { const v = { '--my': (-7 * p) + 'px', '--ms': 1 + .035 * p, '--is': 1 + .1 * p, '--as': 1 + .065 * p, '--cx': (-7 * p) + 'px' }; for (const k in v) el.style.setProperty(k, v[k]); };
  const motion = p => {
    const u = clamp((p - .38) / .62), t = nextI >= 0 && !still ? (u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) : 0;
    pose(cur, 0); pose(inc, 0);
    inc.style.visibility = t > 0 ? 'visible' : 'hidden';
    cur.style.transform = `scale(${1 + .012 * t})`;
    inc.style.clipPath = `circle(${(t * 150).toFixed(2)}% at ${mobile() ? '50% 30%' : '72% 48%'})`; cur.style.opacity = (1 - t * .35).toFixed(3);
    inc.style.transform = `scale(${1.065 - .065 * t})`;
  };
  return { install, motion };
}
})();
