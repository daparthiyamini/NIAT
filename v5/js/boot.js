/* Pre-flight: unpack the crew and the three sets, then fly through the ring into the page */
(async () => {
'use strict';
const boot = document.getElementById('boot'), pct = document.getElementById('bootpct'), bar = document.getElementById('bootbar');
const items = [...document.querySelectorAll('.boot-list li')];
const lenis = window.Site && window.Site.lenis;
lenis && lenis.stop();
history.scrollRestoration = 'manual';
scrollTo(0, 0);
let shown = 0, want = 0, done = false;
const tick = k => items.forEach((li, i) => li.classList.toggle('ok', i < k));
const count = () => { shown += (want - shown) * .12; pct.textContent = String(Math.round(shown)).padStart(2, '0'); bar.style.transform = `scaleX(${shown / 100})`; if (!done || shown < 99.5) requestAnimationFrame(count); };
count();
const finish = ok => {
  if (done) return; done = true;
  want = 100; tick(4);
  if (!ok) document.documentElement.classList.add('no3d');
  setTimeout(() => {
    boot.classList.add('gone');
    lenis && lenis.start();
    window.Site && window.Site.refresh();
    setTimeout(() => boot.remove(), 1000);
  }, 600);
};
setTimeout(() => finish(!!(window.World && window.World.ready)), 30000);
tick(1); want = 12;
try {
  if (!window.World || !window.THREE) throw new Error('3D unavailable');
  const ok = await window.World.init(document.getElementById('world'), f => { tick(f < .5 ? 2 : 3); want = 12 + f * 80; });
  finish(ok);
} catch (e) { console.error(e); finish(false); }
})();
