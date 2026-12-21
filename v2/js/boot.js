/* Pre-flight: unpack the crew and the scene, then hand the page over */
(async () => {
'use strict';
const boot = document.getElementById('boot'), bar = document.getElementById('bootbar');
const items = [...document.querySelectorAll('.boot-list li')];
const tick = k => items.forEach((li, i) => li.classList.toggle('ok', i < k));
const lenis = window.Site && window.Site.lenis;
lenis && lenis.stop();
scrollTo(0, 0);
let done = false;
const finish = ok => {
  if (done) return; done = true;
  tick(4); bar.style.transform = 'scaleX(1)';
  if (!ok) document.documentElement.classList.add('no3d');
  setTimeout(() => {
    boot.classList.add('gone');
    lenis && lenis.start();
    window.Site && window.Site.refresh();
    setTimeout(() => boot.remove(), 900);
  }, 350);
};
setTimeout(() => finish(!!(window.Hero && window.Hero.ready)), 30000);   // never hold the page hostage
tick(1); bar.style.transform = 'scaleX(.15)';
try {
  if (!window.Hero || !window.THREE) throw new Error('3D unavailable');
  const ok = await window.Hero.init(document.getElementById('sky'), f => { tick(f < .5 ? 2 : 3); bar.style.transform = `scaleX(${.15 + f * .8})`; });
  finish(ok);
} catch (e) { console.error(e); finish(false); }
})();
