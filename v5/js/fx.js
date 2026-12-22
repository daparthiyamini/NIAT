/* Cursor: a soft motion-blur trail.
   Only while the pointer moves: a chain of small frosted-glass lenses follows it and blurs
   whatever is underneath, stretched along the direction of travel, then fades out when it stops.
   The 3D intro adds its own blur in WebGL (see world.js, buildPost). */
(() => {
'use strict';
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FX = {};
window.FX = FX;

function blurTrail() {
  const host = document.getElementById('blurtrail'); if (!host) return;
  const N = 7, dots = [];
  for (let i = 0; i < N; i++) {
    const el = document.createElement('i');
    el.style.setProperty('--b', `${10 - i}px`);
    host.appendChild(el);
    dots.push({ el, x: innerWidth / 2, y: innerHeight / 2 });
  }
  let px = innerWidth / 2, py = innerHeight / 2, lx = px, ly = py, speed = 0, energy = 0;
  addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; }, { passive: true });
  const tick = () => {
    requestAnimationFrame(tick);
    const vx = px - lx, vy = py - ly; lx = px; ly = py;
    const v = Math.hypot(vx, vy);
    speed += (v - speed) * .25;
    energy += (Math.min(1, speed / 24) - energy) * (speed > 1 ? .3 : .06);
    if (energy < .01) { dots.forEach(d => { d.el.style.opacity = 0; d.x = px; d.y = py; }); return; }
    const ang = Math.atan2(vy, vx);
    dots.forEach((d, i) => {
      const lead = i === 0 ? { x: px, y: py } : dots[i - 1];
      d.x += (lead.x - d.x) * .45; d.y += (lead.y - d.y) * .45;
      const s = 1 - i / N * .55, stretch = 1 + Math.min(1.4, speed / 30);
      d.el.style.transform = `translate(${d.x}px,${d.y}px) rotate(${ang}rad) scale(${stretch * s},${s})`;
      d.el.style.opacity = (energy * (1 - i / N)).toFixed(3);
    });
  };
  tick();
}

FX.init = () => { if (fine && !still) blurTrail(); };
})();
