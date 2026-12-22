/* v5 page logic: the scroll-driven intro, then one distinct motion per section */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (v, a, b) => clamp((v - a) / (b - a));
const D = window.D;
const IMG = n => `img/${n}.webp`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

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
  if (a.dataset.goal) setWall(a.dataset.goal);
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

// the curriculum card follows the drone up the tower
const ph = { tag: $('#ph-tag'), title: $('#ph-title'), mods: $('#ph-mods'), builds: $('#ph-builds'), tech: $('#ph-tech'), card: $('#phasecard'), steps: $$('#phsteps li') };
let shownPhase = -1;
function showPhase(i) {
  if (i === shownPhase) return; shownPhase = i;
  const p = D.phases[i];
  ph.tag.textContent = `Phase ${p.n} · ${p.name}`; ph.title.textContent = p.title;
  ph.mods.innerHTML = p.modules.map(m => `<li>${esc(m)}</li>`).join('');
  ph.builds.innerHTML = p.builds.map(m => `<span>${esc(m)}</span>`).join('');
  ph.tech.textContent = p.tech.join(' · ');
  ph.card.classList.remove('swap'); void ph.card.offsetWidth; ph.card.classList.add('swap');
  ph.steps.forEach((s, j) => { s.classList.toggle('on', j === i); s.classList.toggle('done', j < i); });
}
showPhase(0);

function storyTick() {
  const t = storyT, w = W();
  if (w) w.t = Math.min(10, t);
  for (const b of beats) {
    const span = b.b - b.a, fin = Math.min(.18, span * .25);
    const k = (b.a <= 0 ? 1 : seg(t, b.a, b.a + fin)) * (1 - seg(t, b.b - fin, b.b));
    const on = k > .01;
    b.el.classList.toggle('on', on);
    b.el.style.opacity = k.toFixed(3);
    if (!b.el.classList.contains('beat-climb')) b.el.style.translate = `0 ${((1 - k) * (t < b.a + fin ? 30 : -30)).toFixed(1)}px`;
  }
  // map labels follow their pins
  const L = (w && w.labels) || [];
  while (pinPool.length < L.length) { const p = document.createElement('span'); p.className = 'pin'; labelsEl.appendChild(p); pinPool.push(p); }
  pinPool.forEach((p, i) => {
    const l = L[i];
    if (!l || t < 3 || t > 6) { p.style.opacity = 0; return; }
    if (p.textContent !== l.name) p.textContent = l.name;
    p.style.opacity = l.o * seg(t, 3.25, 3.5) * (1 - seg(t, 5.7, 6)) * (innerWidth < 760 ? 1 - seg(t, 4.2, 4.35) * (1 - seg(t, 5.15, 5.3)) : 1);
    p.style.transform = `translate(${l.x}px,${l.y}px) translate(-50%,-130%)`;
  });
  if (w && w.set === 'C' && w.phase !== undefined) showPhase(Math.min(3, w.phase));
  // a soft cut from the paper map into the night climb
  const cut = Math.max(0, 1 - Math.abs(t - 6) / .14);
  const past = story.getBoundingClientRect().bottom < innerHeight * .02;
  if (w) w.active = !past;
  canvas.style.opacity = past ? 0 : (1 - cut).toFixed(3);
  labelsEl.style.opacity = past ? 0 : 1;
}

/* ---------- header, rail, skip ---------- */
const railLis = $$('.rail li'), railFill = $('#railfill'), rail = $('.rail'), nav = $('#nav'), skip = $('#skip');
const secCh = [['#become', 3], ['#life', 4], ['#how', 4], ['#voices', 4], ['#campuses', 4], ['#trust', 4], ['#talk', 5]].map(([s, c]) => [$(s), c]);
let lastY = 0;
function chromeTick() {
  const y = scrollY, H = document.documentElement.scrollHeight - innerHeight;
  railFill.style.transform = `scaleX(${clamp(y / H)})`;
  const sb = story.getBoundingClientRect().bottom;
  let ch = 0;
  if (sb > innerHeight * .5) ch = storyT < 3 ? 0 : storyT < 6 ? 1 : 2;
  else for (const [el, c] of secCh) if (el.getBoundingClientRect().top < innerHeight * .5) ch = c;
  railLis.forEach((li, i) => li.classList.toggle('on', i === ch));
  // what's under the header and the rail decides their colours
  const inStory = sb > 70;
  const top = inStory ? null : document.elementsFromPoint(innerWidth / 2, 40).find(e => e.matches && e.matches('.sec, .cta'));
  const darkTop = top ? top.matches('.dark, .ink, .cta') : false;
  nav.classList.toggle('solid', !inStory || (storyT > 3 && storyT < 6));
  nav.classList.toggle('on-dark', inStory ? false : darkTop);
  if (inStory) nav.classList.toggle('solid', storyT > 3.05 && storyT < 5.95);
  const bot = inStory ? null : document.elementsFromPoint(40, innerHeight - 30).find(e => e.matches && e.matches('.sec, .cta'));
  rail.classList.toggle('light', inStory ? (storyT > 3 && storyT < 6) : !!(bot && !bot.matches('.dark, .ink, .cta')));
  skip.classList.toggle('gone', sb < innerHeight * 1.2);
  nav.classList.toggle('hide', y > lastY + 4 && !inStory && y > 400);
  if (y < lastY - 4) nav.classList.remove('hide');
  lastY = y;
}
skip.addEventListener('click', () => lenis.scrollTo('#become', { duration: 2 }));
gsap.ticker.add(() => { storyTick(); chromeTick(); });

/* ================= 3 · what do you want to become ================= */
const GOAL_IMG = { intern: 'intern-20', found: 'st-lmih', win: 'aastha', build: 'robotics-student', job: 'vedant' };
const SHORT = { intern: 'Paid intern', found: 'Founder', win: 'Champion', build: 'Builder', job: 'Top tech job' };
const GOAL_LINE = {
  intern: 'Duggu Vaibhavi earned ₹3,00,000 as a full stack intern. 200+ NIATians are in paid internships.',
  found: '100+ student startups. Let Make It Happen closed three clients for ₹1.95 lakh.',
  win: 'Aastha Gawas was selected by ISRO for BAH 2026. 12 NIATians reached ICPC Regionals.',
  build: '2,080+ AI projects shipped, like NeuroNexas: AI that reads the emotions of coma patients.',
  job: 'Vedant Malode, 2nd year, SDE intern at OpenTelemetry on a ₹1.2 lakh US stipend.',
};
function goals() {
  const el = $('#goals');
  el.innerHTML = Object.entries(D.goals).map(([k, g], i) => `
    <button class="goal${i === 0 ? ' open' : ''}" type="button" data-g="${k}" aria-expanded="${i === 0}">
      <img src="${IMG(GOAL_IMG[k])}" alt="" loading="lazy">
      <div class="goal-in"><span class="goal-n">0${i + 1}</span><h3><span class="long">${esc(g.label)}</span><span class="short">${esc(SHORT[k])}</span></h3>
        <div class="goal-more"><div><p>${esc(GOAL_LINE[k])}</p><span>See the proof →</span></div></div></div>
    </button>`).join('');
  const all = $$('.goal', el);
  const open = b => all.forEach(x => { x.classList.toggle('open', x === b); x.setAttribute('aria-expanded', x === b); });
  all.forEach(b => {
    b.addEventListener('pointerenter', () => open(b));
    b.addEventListener('focus', () => open(b));
    b.addEventListener('click', () => { setWall(b.dataset.g); lenis.scrollTo('#proof', { duration: 1.4 }); });
  });
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { el.classList.add('in'); o.disconnect(); } }, { threshold: .2 }).observe(el);
}

/* ================= 4 · proof wall ================= */
const WALL_CARDS = {
  intern: () => D.interns.filter((_, i) => [13, 0, 14, 20, 15, 18].includes(i)).map(r => ({ img: r[0], big: r[3], h: r[1], p: `${r[2]} · ${r[4]}` })),
  found: () => D.startups.map(s => ({ img: s.img, big: s.big, h: s.n, p: s.what })),
  win: () => [...D.peaks.filter(p => ['icpc-kanpur', 'ieeeWin', 'hacktober', 'itechno'].includes(p.img)), ...D.icpc.slice(0, 2).map(([img, at]) => ({ img, h: 'ICPC Regionals', p: at }))].map(p => ({ img: p.img, big: p.h, h: p.yr || 'Qualified', p: p.p })),
  build: () => [
    { img: 'proj-neuronexas', big: 'NeuroNexas AI', h: 'Brain signals → emotions', p: 'Reading the emotions of coma patients' },
    { img: null, big: 'AI Health Companion', h: 'Student build', p: 'Health guidance powered by AI' },
    { img: null, big: 'Smart Helmet SOS', h: 'Hardware build', p: 'Crash detection that calls for help' },
    { img: 'ieeeWin', big: '₹45,000', h: 'IEEE Ignite Hackathon', p: 'Winner and runner-up teams' },
    { img: 'itechno', big: '1st prize', h: 'ITECHNO ’26', p: 'At Takshashila University' },
    { img: null, big: '2,080+', h: 'Projects shipped', p: 'Across AI, web and hardware' },
  ],
  job: () => D.earners.slice(0, 6).map(r => ({ img: r[0], big: r[2], h: r[1], p: 'Total stipend earned in college' })),
};
let wallKey = 'intern';
function setWall(k) {
  if (!D.wall[k]) return;
  wallKey = k;
  const tabs = $$('#walltabs .tab');
  tabs.forEach(t => { const on = t.dataset.k === k; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
  const cur = tabs.find(t => t.dataset.k === k), ind = $('#walltabs .tab-ind');
  if (cur && ind) { ind.style.left = '0'; ind.style.width = cur.offsetWidth + 'px'; ind.style.transform = `translateX(${cur.offsetLeft}px)`; }
  const w = D.wall[k];
  $('#wallstat').textContent = w.stat;
  const hero = $('#wallhero');
  hero.innerHTML = `<img src="${IMG(w.hero.img)}" alt="${esc(w.hero.h)}"><figcaption><span class="k">${esc(w.hero.k)}</span><h3>${esc(w.hero.h)}</h3><p>${esc(w.hero.p)}</p></figcaption>`;
  hero.classList.remove('wipe'); void hero.offsetWidth; hero.classList.add('wipe');
  $('#wallcards').innerHTML = WALL_CARDS[k]().slice(0, 6).map((c, i) => c.img
    ? `<article class="wc wc-in" style="animation-delay:${i * .06}s"><figure><img src="${IMG(c.img)}" alt="${esc(c.h)}" loading="lazy"></figure><div class="wc-b"><b>${esc(c.big)}</b><h4>${esc(c.h)}</h4><p>${esc(c.p)}</p></div></article>`
    : `<article class="wc text wc-in" style="animation-delay:${i * .06}s"><div class="wc-b"><b>${esc(c.big)}</b><h4>${esc(c.h)}</h4><p>${esc(c.p)}</p></div></article>`).join('');
}
function wall() {
  const tl = $('#walltabs');
  tl.innerHTML = '<i class="tab-ind" aria-hidden="true"></i>' + Object.entries(D.wall).map(([k, w]) => `<button class="tab" role="tab" type="button" data-k="${k}">${esc(w.label)}</button>`).join('');
  tl.addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) setWall(b.dataset.k); });
  tl.addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    const ks = Object.keys(D.wall), i = ks.indexOf(wallKey), j = (i + (e.key === 'ArrowRight' ? 1 : -1) + ks.length) % ks.length;
    setWall(ks[j]); $(`#walltabs .tab[data-k="${ks[j]}"]`).focus();
  });
  setWall('intern');
  addEventListener('resize', () => setWall(wallKey));
  // the hero photo drifts slower than the page
  gsap.to('#wallhero', { scrollTrigger: { trigger: '#wall', start: 'top bottom', end: 'bottom top', scrub: true, onUpdate: s => { const im = $('#wallhero img'); if (im) im.style.transform = `translateY(${-s.progress * 12}%)`; } } });
}

/* ================= 5 · life: the mosaic assembles as you scroll ================= */
function life() {
  const el = $('#mosaic'), chips = $('#lifechips');
  const items = [];
  Object.entries(D.lifeGroups).forEach(([g, list]) => list.forEach(([img, cap, tag]) => items.push({ g, img, cap, tag })));
  // a bento layout: [col, row, colSpan, rowSpan]
  const L = [[1, 1, 2, 2], [3, 1, 1, 1], [4, 1, 1, 1], [5, 1, 2, 1], [3, 2, 2, 1], [5, 2, 1, 2], [6, 2, 1, 1], [1, 3, 1, 1], [2, 3, 2, 1], [4, 3, 1, 1], [6, 3, 1, 1]];
  const order = ['life-1', 'campus-1', 'icpc-kanpur', 'life-6', 'proj-neuronexas', 'robotics-student', 'ieeeWin', 'life-4', 'campus-3', 'hacktober', 'life-7'];
  const pick = order.map(n => items.find(i => i.img === n)).filter(Boolean);
  el.innerHTML = pick.map((it, i) => {
    const [c, r, cs, rs] = L[i];
    return `<figure class="tile${it.img === 'robotics-student' ? ' cut' : ''}" data-g="${it.g}" style="grid-column:${c}/span ${cs};grid-row:${r}/span ${rs}"><img src="${IMG(it.img)}" alt="${esc(it.cap)}" loading="lazy"><figcaption><b>${esc(it.cap)}</b><span>${esc(it.g)} · ${esc(it.tag)}</span></figcaption></figure>`;
  }).join('');
  chips.innerHTML = ['All', ...Object.keys(D.lifeGroups)].map((g, i) => `<button class="chip" type="button" aria-pressed="${i === 0}" data-g="${g}">${g}</button>`).join('');
  chips.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('.chip', chips).forEach(c => c.setAttribute('aria-pressed', c === b));
    $$('.tile', el).forEach(t => t.classList.toggle('dim', b.dataset.g !== 'All' && t.dataset.g !== b.dataset.g));
  });
  if (innerWidth < 760 || still) return;
  // scattered photos fly into the grid as the section scrolls
  const tiles = $$('.tile', el);
  const from = tiles.map((_, i) => ({ x: (Math.sin(i * 12.9) * 60), y: 40 + (i % 4) * 25, r: Math.sin(i * 7.7) * 14, s: .6 }));
  ScrollTrigger.create({
    trigger: '#life', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: s => {
      const k = seg(s.progress, 0, .7), e = 1 - Math.pow(1 - k, 3);
      tiles.forEach((t, i) => {
        const f = from[i], d = clamp(e * 1.25 - i * .025);
        t.style.transform = `translate(${f.x * (1 - d)}vw,${f.y * (1 - d)}vh) rotate(${f.r * (1 - d)}deg) scale(${f.s + (1 - f.s) * d})`;
      });
    },
  });
}

/* ================= 6 · benefits stack + comparison ================= */
function how() {
  const cards = $$('.ben');
  if (innerWidth >= 760 && !still) cards.forEach((c, i) => {
    if (i === cards.length - 1) return;
    gsap.to(c, { scale: .92, opacity: .55, ease: 'none', scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top 110px', scrub: true } });
  });
  const tb = $('#cmp tbody');
  tb.innerHTML = D.compare.map((r, i) => `<tr style="transition-delay:${i * .07}s"><th scope="row">${esc(r[0])}</th><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('');
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { $('#cmp').classList.add('in'); o.disconnect(); } }, { threshold: .3 }).observe($('#cmp'));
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

/* ================= 8 · universities, reflowing smoothly when filtered ================= */
const CAMPUS_IMG = { 'GMR Institute of Technology': 'campus-1', 'Ajeenkya DY Patil University': 'campus-2', 'Sanjay Ghodawat University': 'campus-3' };
function campuses() {
  const ul = $('#unis'), q = $('#q'), chips = $('#states'), empty = $('#uniempty');
  const states = [...new Set(D.unis.map(u => u[2]))].sort();
  chips.innerHTML = `<button class="chip" type="button" aria-pressed="true" data-s="">All states</button>` + states.map(s => `<button class="chip" type="button" aria-pressed="false" data-s="${esc(s)}">${esc(s)}</button>`).join('');
  ul.innerHTML = D.unis.map(u => {
    const im = CAMPUS_IMG[u[0]];
    return `<li class="uni" data-k="${esc(u.join(' ').toLowerCase())}" data-s="${esc(u[2])}"><div class="ph">${im ? `<img src="${IMG(im)}" alt="" loading="lazy">` : `<b>${esc(u[1].split(/[- ]/)[0])}</b>`}<span class="ugc">UGC</span></div><div class="tx"><h4>${esc(u[0])}</h4><p>${esc(u[1])}, ${esc(u[2])}</p></div></li>`;
  }).join('');
  let st = '';
  const run = () => {
    const items = $$('.uni', ul);
    const before = new Map(items.filter(li => !li.hidden).map(li => [li, li.getBoundingClientRect()]));
    const v = q.value.trim().toLowerCase(); let n = 0;
    items.forEach(li => { const ok = (!st || li.dataset.s === st) && (!v || li.dataset.k.includes(v)); li.hidden = !ok; n += ok; });
    empty.hidden = n > 0;
    // FLIP: cards glide to their new places, new ones fade up
    items.filter(li => !li.hidden).forEach(li => {
      const a = before.get(li), b = li.getBoundingClientRect();
      if (a) li.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.2,.8,.2,1)' });
      else li.animate([{ opacity: 0, transform: 'translateY(20px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  };
  q.addEventListener('input', run);
  chips.addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; st = b.dataset.s; $$('.chip', chips).forEach(c => c.setAttribute('aria-pressed', c === b)); run(); });
  gsap.from('.uni', { y: 40, opacity: 0, stagger: .025, duration: .7, ease: 'power3.out', scrollTrigger: { trigger: ul, start: 'top 85%' } });
}

/* ================= 9 · trust: the quote lights up word by word ================= */
function trust() {
  const q = $('#sharkq');
  q.innerHTML = q.textContent.split(' ').map(w => `<span class="w">${esc(w)}</span>`).join(' ');
  const ws = $$('.w', q);
  ScrollTrigger.create({ trigger: q, start: 'top 85%', end: 'top 35%', scrub: true, onUpdate: s => ws.forEach((w, i) => w.classList.toggle('lit', s.progress * ws.length > i)) });
  $('#mentors').innerHTML = D.mentors.map(([img, n, r]) => `<figure class="mentor"><img src="${IMG(img)}" alt="${esc(n)}" loading="lazy"><figcaption><h4>${esc(n)}</h4><p>${esc(r)}</p></figcaption></figure>`).join('');
  gsap.from('.mentor', { y: 50, opacity: 0, stagger: { each: .04, from: 'center' }, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: '#mentors', start: 'top 85%' } });
  gsap.from('.adv, .adv-q', { y: 60, opacity: 0, stagger: .1, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: '.advisors', start: 'top 80%' } });
}

/* ================= 10 · NxtWave track record ================= */
function track() {
  const one = D.placements.map(([img, n, r, l]) => `<figure class="pl"><img src="${IMG(img)}" alt="${esc(n)}" loading="lazy"><div><b>${esc(l)}</b><span>${esc(n)} · ${esc(r)}</span></div></figure>`).join('');
  $('#pltrack').innerHTML = one + one;
}

/* ================= 11 · talk to a NIATian + FAQ ================= */
function talk() {
  const days = $('#days'), times = $('#times'), msg = $('#bookmsg');
  const now = new Date();
  const ds = [...Array(5)].map((_, i) => { const d = new Date(now); d.setDate(now.getDate() + i + 1); return d; });
  days.innerHTML = ds.map((d, i) => `<button class="chip" type="button" role="radio" aria-checked="${i === 0}" data-v="${d.toDateString()}">${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</button>`).join('');
  times.innerHTML = ['10:00 AM', '12:30 PM', '4:00 PM', '6:30 PM'].map((t, i) => `<button class="chip" type="button" role="radio" aria-checked="${i === 2}" data-v="${t}">${t}</button>`).join('');
  const pick = g => g.addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; $$('.chip', g).forEach(c => c.setAttribute('aria-checked', c === b)); msg.textContent = ''; });
  pick(days); pick(times);
  $('#book').addEventListener('click', () => {
    const d = $('[aria-checked=true]', days).textContent, t = $('[aria-checked=true]', times).textContent;
    msg.textContent = `Held: ${d}, ${t}. In this concept, booking finishes on niatindia.com.`;
  });
  const tabs = $('#faqtabs'), list = $('#faqlist'), keys = Object.keys(D.faq);
  tabs.innerHTML = '<i class="tab-ind" aria-hidden="true"></i>' + keys.map((k, i) => `<button class="tab" role="tab" type="button" data-k="${esc(k)}" aria-selected="${i === 0}">${esc(k)}</button>`).join('');
  const show = k => {
    $$('.tab', tabs).forEach(b => b.setAttribute('aria-selected', b.dataset.k === k));
    const cur = $$('.tab', tabs).find(b => b.dataset.k === k), ind = $('.tab-ind', tabs);
    ind.style.width = cur.offsetWidth + 'px'; ind.style.transform = `translateX(${cur.offsetLeft}px)`;
    list.innerHTML = D.faq[k].map(([qq, a], i) => `<details class="faq-in" style="animation-delay:${i * .06}s"${i === 0 ? ' open' : ''}><summary>${esc(qq)}<i aria-hidden="true"></i></summary><p>${esc(a)}</p></details>`).join('');
  };
  tabs.addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) show(b.dataset.k); });
  show(keys[0]);
  addEventListener('resize', () => show($('[aria-selected=true]', tabs).dataset.k));
}

/* ---------- boot ---------- */
goals(); wall(); life(); how(); voices(); campuses(); trust(); track(); talk();
FX.init();
document.fonts.ready.then(() => { setWall(wallKey); ScrollTrigger.refresh(); });
})();
