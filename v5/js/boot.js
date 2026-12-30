/* Pre-flight: unpack the crew and the three sets, then fly through the ring into the page */
(async () => {
'use strict';
const boot = document.getElementById('boot'), pct = document.getElementById('bootpct'), fill = document.getElementById('bootfill');
const items = [...document.querySelectorAll('.boot-list li')];
const lenis = window.Site && window.Site.lenis;
lenis && lenis.stop();
history.scrollRestoration = 'manual';
scrollTo(0, 0);
let shown = 0, want = 0, done = false;
const tick = k => items.forEach((li, i) => li.classList.toggle('ok', i < k));
// the crest fills like liquid as the page loads: a wave rides the surface, the number reads the same level
let wx = 0;
const count = () => {
  shown += (want - shown) * .2; if (want - shown < .4) shown = want;
  const lvl = Math.round(shown);
  pct.textContent = String(lvl).padStart(2, '0');
  const H = fill.offsetHeight || 56; wx = (wx + 1.6) % 80;
  const top = H * (1 - shown / 100) - 6;
  fill.style.webkitMaskPosition = fill.style.maskPosition = `${wx}px ${top.toFixed(1)}px`;
  if (!done || shown < 100) requestAnimationFrame(count);
};
count();
const finish = ok => {
  if (done) return; done = true;
  want = 100; tick(4);
  if (!ok) document.documentElement.classList.add('no3d');
  setTimeout(() => boot.classList.add('full'), 160);
  setTimeout(() => {
    boot.classList.add('gone');
    lenis && lenis.start();
    window.Site && window.Site.refresh();
    setTimeout(() => boot.remove(), 900);
  }, 520);
};
setTimeout(() => finish(!!(window.World && window.World.ready)), 30000);
tick(1); want = 12;
try {
  if (!window.World || !window.THREE) throw new Error('3D unavailable');
  const ok = await window.World.init(document.getElementById('world'), f => { tick(f < .5 ? 2 : 3); want = 12 + f * 80; });
  finish(ok);
} catch (e) { console.error(e); finish(false); }
})();
