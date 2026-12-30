/* Pre-flight: unpack the crew and the three sets, then fly through the ring into the page */
(async () => {
'use strict';
const boot = document.getElementById('boot');
const items = [...document.querySelectorAll('.boot-list li')];
const lenis = window.Site && window.Site.lenis;
lenis && lenis.stop();
history.scrollRestoration = 'manual';
scrollTo(0, 0);
let done = false;
const tick = k => items.forEach((li, i) => li.classList.toggle('ok', i < k));
// the crest draws itself at its own pace (about 1.6s from the first paint); the page never cuts it short
const MIN = 1650;
const finish = ok => {
  if (done) return; done = true;
  tick(4);
  if (!ok) document.documentElement.classList.add('no3d');
  const wait = Math.max(0, MIN - performance.now());
  setTimeout(() => {
    boot.classList.add('gone');
    lenis && lenis.start();
    window.Site && window.Site.refresh();
    setTimeout(() => boot.remove(), 900);
  }, wait);
};
setTimeout(() => finish(!!(window.World && window.World.ready)), 30000);
tick(1);
try {
  if (!window.World || !window.THREE) throw new Error('3D unavailable');
  const ok = await window.World.init(document.getElementById('world'), f => tick(f < .5 ? 2 : 3));
  finish(ok);
} catch (e) { console.error(e); finish(false); }
})();
