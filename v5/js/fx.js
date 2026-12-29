/* Cursor: a small dot and a ring that change with what is under them (no blur anywhere)
   - links and buttons: the ring grows round them, the dot steps aside
   - photos: a "View" disc, videos: "Play", goal cards: "Explore", rails you can drag: "Drag"
   - internships: a gold "₹" pill, the map: a crosshair that says "Explore"
   - text: a slim caret
   Only on devices with a real mouse; touch screens keep their normal behaviour. */
(() => {
'use strict';
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FX = {};
window.FX = FX;

// what the cursor turns into, by the section use case; the first selector that matches wins
const RULES = [
  ['.gw-c', 'go', 'Explore'],
  ['.dr-chip, .dr-card', 'go', 'Explore'],
  ['.pb-rows li', 'gold', '₹ Story'],
  ['.hf-cuts', 'drag', 'Drag'],
  ['.hx-rail, .tl-rail, .im-rail', 'drag', 'Drag'],
  ['#atlas, .atlas-stage', 'map', 'Explore'],
  ['video, .vo, .shark', 'media', 'Play'],
  ['.hf-w, .wf', 'media', 'Open'],
  ['.spot-media, .tile, .uni .ph, .arch-frame, .pl, .mentor, .pa, .hx-frame, .gallery img', 'media', 'View'],
  ['a, button, [role="button"], [role="tab"], label, select, summary, .pb-tabs button', 'link', ''],
  ['input, textarea, [contenteditable]', 'text', ''],
  ['p, li, h1, h2, h3, h4, blockquote', 'read', ''],
];

function cursor() {
  const el = document.createElement('div'); el.className = 'cx'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i class="cx-ring"><b class="cx-label"></b></i><i class="cx-dot"></i>';
  document.body.appendChild(el); document.documentElement.classList.add('has-cx');
  const ring = el.querySelector('.cx-ring'), dot = el.querySelector('.cx-dot'), label = el.querySelector('.cx-label');
  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, mode = '', shown = false, target = null;

  const pick = t => {
    if (!t || !t.closest) return ['', '', null];
    for (const [sel, m, txt] of RULES) { const hit = t.closest(sel); if (hit) return [m, txt, hit]; }
    return ['', '', null];
  };
  const set = (m, txt, hit) => {
    target = m === 'link' ? hit : null;
    if (m === mode && label.textContent === txt) return;
    mode = m; el.dataset.m = m; label.textContent = txt;
  };
  addEventListener('pointermove', e => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    if (!shown) { shown = true; rx = x; ry = y; el.classList.add('on'); }
  }, { passive: true });
  document.addEventListener('pointerover', e => { const [m, t, h] = pick(e.target); set(m, t, h); });
  document.addEventListener('pointerdown', () => el.classList.add('down'));
  addEventListener('pointerup', () => el.classList.remove('down'));
  document.addEventListener('mouseleave', () => { shown = false; el.classList.remove('on'); });

  const tick = () => {
    requestAnimationFrame(tick);
    // a link pulls the ring towards its own centre a little, so it feels magnetic
    let tx = x, ty = y;
    if (target) { const r = target.getBoundingClientRect(); if (r.width < 260 && r.height < 90) { tx = x + (r.left + r.width / 2 - x) * .35; ty = y + (r.top + r.height / 2 - y) * .35; } }
    const k = still ? 1 : .2;
    rx += (tx - rx) * k; ry += (ty - ry) * k;
    dot.style.transform = `translate(${x}px,${y}px)`;
    ring.style.transform = `translate(${rx}px,${ry}px)`;
  };
  tick();
}

FX.mark = () => {};
FX.init = () => { if (fine) cursor(); };
})();
