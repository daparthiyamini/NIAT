/* Page behaviour: smooth scroll, the scroll story, tabs, filters, videos */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
gsap.registerPlugin(ScrollTrigger);

/* ---------- photos (embedded) ---------- */
$$('img[data-photo]').forEach(img => { const p = (window.NIAT_PHOTOS || {})[img.dataset.photo]; if (p) img.src = p.src; });

/* ---------- smooth scroll ---------- */
const lenis = new Lenis({ lerp: still ? 1 : .09, smoothWheel: !still });
window.lenis = lenis;
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.getAttribute('href').length < 2) return;
  const el = $(a.getAttribute('href')); if (!el) return;
  e.preventDefault();
  if (a.dataset.goal) setGoal(a.dataset.goal);
  lenis.scrollTo(el, { offset: el.id === 'hero' ? 0 : -60, duration: 1.4 });
  closeMenu();
});

/* ---------- hero: the launch ---------- */
const H = () => window.Hero || { p: 0, ps: 0, ready: false, telemetry: {} };
const beats = $$('.hero .beat').map(el => ({ el, a: +el.dataset.a, b: +el.dataset.b }));
const tAlt = $('#t-alt'), tRpm = $('#t-rpm'), tSpd = $('#t-spd'), flash = $('.flash'), shade = $('.hero-shade'), prog = $('#heroprog'), nav = $('#nav');
let heroST;
heroST = ScrollTrigger.create({
  trigger: '#hero', start: 'top top', end: () => '+=' + innerHeight * 5.2, pin: '.hero-pin', pinSpacing: true,
  onUpdate: s => { const h = H(); h.p = s.progress; if (!h.ready) h.ps = s.progress; },
  onToggle: s => { if (window.Hero) window.Hero.active = s.isActive || s.progress < 1; },
});
const heroIO = new IntersectionObserver(([e]) => { if (window.Hero) window.Hero.active = e.isIntersecting; }, { rootMargin: '0px' });
heroIO.observe($('#hero'));

function heroTick() {
  const h = H(), p = h.ready ? h.ps : h.p;
  for (const b of beats) {
    const f = .025;
    const o = (b.a <= 0 ? 1 : clamp((p - b.a) / f)) * clamp((b.b - p) / f);
    b.el.style.opacity = o;
    b.el.style.visibility = o > .001 ? 'visible' : 'hidden';
    b.el.style.setProperty('--k', clamp((p - b.a) / (b.b - b.a)));
  }
  const t = h.telemetry || {};
  if (tAlt) { tAlt.textContent = (t.alt || 0).toFixed(1); tRpm.textContent = t.rpm || 0; tSpd.textContent = (t.spd || 0).toFixed(1); }
  flash.style.opacity = Math.max(0, 1 - Math.abs(p - .895) / .02);
  shade.style.opacity = .35 + clamp((p - .86) / .05) * .5;
  prog.style.transform = `scaleX(${p})`;
  nav.classList.toggle('solid', heroST.progress >= .999 || scrollY > heroST.end - 10);
  requestAnimationFrame(heroTick);
}
heroTick();

/* ---------- goals + proof wall ---------- */
const goalTabs = $$('.goals [role=tab]');
function setGoal(g, focus) {
  goalTabs.forEach(t => {
    const on = t.dataset.goal === g;
    t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
    if (on && focus) t.focus();
    const panel = $('#' + t.getAttribute('aria-controls'));
    if (on && panel.hidden) {
      panel.hidden = false;
      if (!still) gsap.fromTo(panel.querySelectorAll('.lead-story, .card'), { y: 30, opacity: 0, clipPath: 'inset(0 0 100% 0)' },
        { y: 0, opacity: 1, clipPath: 'inset(0 0 0% 0)', duration: .7, stagger: .06, ease: 'expo.out' });
      panel.querySelectorAll('.lead-story h3, .card h3').forEach(el => window.FX && FX.scramble(el, el.dataset.text || el.textContent, 500));
      ScrollTrigger.refresh();
    } else if (!on) panel.hidden = true;
  });
}
goalTabs.forEach((t, i) => {
  t.addEventListener('click', () => setGoal(t.dataset.goal));
  t.addEventListener('keydown', e => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (d) { e.preventDefault(); const n = goalTabs[(i + d + goalTabs.length) % goalTabs.length]; setGoal(n.dataset.goal, true); }
  });
});

/* ---------- headings: rise through a mask once ---------- */
if (!still) $$('.reveal').forEach(el => {
  gsap.from(el, { yPercent: 40, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
});

/* ---------- life: horizontal film strip ---------- */
const mm = gsap.matchMedia();
mm.add('(min-width: 900px)', () => {
  const track = $('#lifetrack');
  const dist = () => track.scrollWidth - innerWidth + 80;
  const tw = gsap.to(track, { x: () => -dist(), ease: 'none',
    scrollTrigger: { trigger: '#life', start: 'top top', end: () => '+=' + dist(), pin: '.life-pin', scrub: still ? true : .8, invalidateOnRefresh: true } });
  // the big words drift slower than the cards
  $$('.life-n').forEach(n => gsap.fromTo(n, { xPercent: 20 }, { xPercent: -20, ease: 'none',
    scrollTrigger: { trigger: n.parentElement, containerAnimation: tw, start: 'left right', end: 'right left', scrub: true } }));
  return () => {};
});

/* ---------- videos: play on view, scrub on hover, click for full screen ---------- */
const vids = $$('video[src]').filter(v => !v.closest('.lightbox'));
const vio = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target; v._seen = e.isIntersecting;
  if (e.isIntersecting && !v._hover && !v.closest('.reel')) v.play().catch(() => {}); else if (!e.isIntersecting) v.pause();
}), { threshold: .35 });
vids.forEach(v => vio.observe(v));
$$('.clip').forEach(fig => {
  const v = fig.querySelector('video'), bar = fig.querySelector('.clip-bar i');
  if (!v) return;
  v.addEventListener('timeupdate', () => { if (bar && v.duration) bar.style.transform = `scaleX(${v.currentTime / v.duration})`; });
  fig.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { v._hover = true; v.pause(); } });
  fig.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !v.duration) return;
    const r = fig.getBoundingClientRect();
    v.currentTime = clamp((e.clientX - r.left) / r.width) * (v.duration - .05);
    if (bar) bar.style.transform = `scaleX(${v.currentTime / v.duration})`;
  });
  fig.addEventListener('pointerleave', () => { v._hover = false; if (v._seen) v.play().catch(() => {}); });
  const open = () => openLB(v.currentSrc || v.src, v.currentTime);
  fig.addEventListener('click', open);
  fig.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
});
$$('.reel').forEach(fig => {
  const v = fig.querySelector('video');
  fig.addEventListener('pointerenter', () => v.play().catch(() => {}));
  fig.addEventListener('pointerleave', () => v.pause());
  fig.addEventListener('focus', () => v.play().catch(() => {}));
  fig.addEventListener('blur', () => v.pause());
  const open = () => openLB(v.currentSrc || v.src, 0);
  fig.addEventListener('click', open);
  fig.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
});
const lb = $('#lightbox'), lbv = $('#lightbox video');
let lbReturn = null;
function openLB(src, t) {
  lbReturn = document.activeElement;
  lbv.src = src; lbv.currentTime = t || 0; lb.hidden = false; lenis.stop();
  lbv.play().catch(() => {});
  $('.lb-close').focus();
  if (!still) gsap.fromTo(lbv, { scale: .85, opacity: 0 }, { scale: 1, opacity: 1, duration: .5, ease: 'expo.out' });
}
function closeLB() { lbv.pause(); lb.hidden = true; lenis.start(); lbReturn && lbReturn.focus(); }
$('.lb-close').addEventListener('click', closeLB);
lb.addEventListener('click', e => { if (e.target === lb) closeLB(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !lb.hidden) closeLB(); });

/* ---------- path: the circuit draws as you scroll ---------- */
const trace = $('#tracefg');
if (trace) {
  const len = trace.getTotalLength();
  trace.style.strokeDasharray = len; trace.style.strokeDashoffset = len;
  const phases = $$('.phases li');
  ScrollTrigger.create({
    trigger: '.circuit', start: 'top 75%', end: 'bottom 35%', scrub: true,
    onUpdate: s => {
      trace.style.strokeDashoffset = len * (1 - s.progress);
      phases.forEach((li, i) => li.classList.toggle('lit', s.progress >= i / 4 + .04));
    },
  });
}
$$('.vs-switch button').forEach(b => b.addEventListener('click', () => {
  $$('.vs-switch button').forEach(x => x.setAttribute('aria-checked', x === b));
  const rows = $('.vs-rows'); rows.dataset.show = b.dataset.vs;
  $$('dd', rows).forEach(dd => window.FX ? FX.scramble(dd, dd.dataset[b.dataset.vs], 380) : (dd.textContent = dd.dataset[b.dataset.vs]));
}));

/* ---------- tilt cards ---------- */
if (matchMedia('(hover:hover)').matches && !still) $$('[data-tilt]').forEach(el => {
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    el.style.transform = `perspective(700px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
    el.style.setProperty('--gx', (x + .5) * 100 + '%'); el.style.setProperty('--gy', (y + .5) * 100 + '%');
  });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; });
});

/* ---------- universities ---------- */
const unis = $$('#unis li'), stBox = $('#ustates'), search = $('#usearch'), count = $('#ucount');
let state = 'All';
const states = ['All', ...[...new Set(unis.map(li => li.dataset.s))].sort()];
stBox.innerHTML = states.map(s => `<button type="button" aria-pressed="${s === 'All'}">${s}</button>`).join('');
function filterU() {
  const q = search.value.trim().toLowerCase();
  let n = 0;
  unis.forEach(li => {
    const ok = (state === 'All' || li.dataset.s === state) && (!q || li.textContent.toLowerCase().includes(q));
    li.hidden = !ok; if (ok) n++;
  });
  count.textContent = n ? `${n} partner universit${n === 1 ? 'y' : 'ies'}${state === 'All' ? '' : ' in ' + state}${q ? ` matching “${search.value.trim()}”` : ''}.`
    : `No partner university matches “${search.value.trim()}”. Try a city name, or clear the search.`;
  if (!still) gsap.fromTo(unis.filter(li => !li.hidden), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .35, stagger: .015 });
  ScrollTrigger.refresh();
}
stBox.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  state = b.textContent; $$('button', stBox).forEach(x => x.setAttribute('aria-pressed', x === b)); filterU();
});
search.addEventListener('input', filterU);
filterU();

/* ---------- booking a NIATian ---------- */
const slots = $('#slots');
const days = [1, 2, 3].map(d => { const t = new Date(); t.setDate(t.getDate() + d); return t.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); });
slots.innerHTML = days.flatMap((d, i) => ['5:00 pm', '7:30 pm'].map((h, j) => `<button type="button" aria-pressed="${i === 0 && j === 0}">${d}, ${h}</button>`)).join('');
$$('.opts').forEach(g => g.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  $$('button', g).forEach(x => x.setAttribute('aria-pressed', x === b));
}));
$('#bookbtn').addEventListener('click', () => {
  const topic = $('.opts[data-name=topic] [aria-pressed=true]').textContent, slot = $('#slots [aria-pressed=true]').textContent;
  $('#bookmsg').textContent = `This prototype isn’t connected to bookings yet. On the live site this holds ${slot} for a call about ${topic.toLowerCase()}.`;
});

/* ---------- FAQ tabs ---------- */
const ftabs = $$('.ftabs [role=tab]');
function setF(t, focus) {
  ftabs.forEach(b => { const on = b === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
  if (focus) t.focus();
  let first = true;
  $$('.faqs details').forEach(d => { const on = d.dataset.t === t.dataset.t; d.hidden = !on; if (on && first) { d.open = true; first = false; } });
  ScrollTrigger.refresh();
}
ftabs.forEach((t, i) => {
  t.addEventListener('click', () => setF(t));
  t.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); setF(ftabs[(i + d + ftabs.length) % ftabs.length], true); } });
});

/* ---------- flight path rail ---------- */
const ways = $$('[data-way]'), wl = $('#waypoints'), fill = $('#flightfill'), fd = $('#flightdrone');
wl.innerHTML = ways.map(s => `<li><a href="#${s.id}"><span>${s.dataset.way}</span></a></li>`).join('');
const wlinks = $$('a', wl);
function railTick() {
  const max = document.documentElement.scrollHeight - innerHeight;
  const p = clamp(scrollY / max);
  fill.style.transform = `scaleY(${p})`;
  fd.style.top = `calc(${p * 100}% - 10px)`;
  let cur = 0;
  ways.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .5) cur = i; });
  wlinks.forEach((a, i) => { a.classList.toggle('here', i === cur); a.classList.toggle('past', i < cur); });
  document.body.classList.toggle('on-hero', cur === 0 && heroST.progress < .97);
}
lenis.on('scroll', railTick); addEventListener('resize', railTick); railTick();

/* ---------- finale: the drone comes in to land ---------- */
gsap.fromTo('.fin-drone', { y: -260, rotate: -8, scale: .6 }, { y: 0, rotate: 0, scale: 1, ease: 'none',
  scrollTrigger: { trigger: '#apply', start: 'top bottom', end: 'center center', scrub: true } });

/* ---------- mobile menu ---------- */
const menuB = $('.menu'), mnav = $('#mnav');
function closeMenu() { mnav.hidden = true; menuB.setAttribute('aria-expanded', false); }
menuB.addEventListener('click', () => { const o = mnav.hidden; mnav.hidden = !o; menuB.setAttribute('aria-expanded', o); });

window.FX && FX.init();
window.Site = { lenis, refresh: () => ScrollTrigger.refresh() };
})();
