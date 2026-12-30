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
    // the loader's logo flies up and settles into the header's logo; the red falls away behind it
    const mark = document.getElementById('bootmark'), dest = document.querySelector('.nav .brand .logo-w');
    const r1 = mark && mark.getBoundingClientRect(), r2 = dest && dest.getBoundingClientRect();
    lenis && lenis.start();
    window.Site && window.Site.refresh();
    if (!r1 || !r2 || !r2.width || !mark.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      boot.classList.add('gone'); setTimeout(() => boot.remove(), 900); return;
    }
    document.documentElement.classList.add('boot-fly');
    boot.classList.add('fly');
    const s = r2.width / r1.width, dx = r2.left - r1.left, dy = r2.top - r1.top;
    const a = mark.animate([
      { transform: 'translate(0,0) scale(1)' },
      { transform: `translate(${dx * .55}px,${dy * .35}px) scale(${1 - (1 - s) * .55})`, offset: .55 },
      { transform: `translate(${dx}px,${dy}px) scale(${s})` }
    ], { duration: 950, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'forwards' });
    a.onfinish = () => {
      document.documentElement.classList.remove('boot-fly');
      boot.style.transition = 'opacity .25s'; boot.style.opacity = 0;
      setTimeout(() => boot.remove(), 260);
    };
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
