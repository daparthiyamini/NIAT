/* Cursor effects
   - over the page: a soft motion-blur trail that follows the pointer while it moves
   - over photos and videos: a lens that bulges the picture under the pointer, with a slight
     colour split that follows how fast you move (the trail switches off there)
   - over the 3D intro: the blur is done in WebGL (world.js), so the DOM trail switches off there too */
(() => {
'use strict';
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FX = {};
window.FX = FX;
const ptr = { x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0, over: null };
addEventListener('pointermove', e => { ptr.vx = e.clientX - ptr.x; ptr.vy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });
document.addEventListener('pointerover', e => { ptr.over = e.target; });

/* ---------- blur trail ---------- */
function blurTrail() {
  const host = document.getElementById('blurtrail'); if (!host) return;
  const N = 6, dots = [];
  for (let i = 0; i < N; i++) {
    const el = document.createElement('i');
    el.style.setProperty('--b', `${7 - i}px`);
    host.appendChild(el);
    dots.push({ el, x: innerWidth / 2, y: innerHeight / 2 });
  }
  let lx = ptr.x, ly = ptr.y, speed = 0, energy = 0;
  const story = document.getElementById('story');
  const tick = () => {
    requestAnimationFrame(tick);
    const vx = ptr.x - lx, vy = ptr.y - ly; lx = ptr.x; ly = ptr.y;
    speed += (Math.hypot(vx, vy) - speed) * .25;
    // no trail over photos (they get the lens) or over the 3D intro (it blurs itself)
    const o = ptr.over;
    const off = o && o.closest && (o.closest('[data-fx]') || (story && story.contains(o) && !o.closest('.cur')));
    const want = off ? 0 : Math.min(1, speed / 24);
    energy += (want - energy) * (speed > 1 && !off ? .3 : .08);
    if (energy < .01) { dots.forEach(d => { d.el.style.opacity = 0; d.x = ptr.x; d.y = ptr.y; }); return; }
    const ang = Math.atan2(vy, vx);
    dots.forEach((d, i) => {
      const lead = i === 0 ? ptr : dots[i - 1];
      d.x += (lead.x - d.x) * .45; d.y += (lead.y - d.y) * .45;
      const s = 1 - i / N * .55, stretch = 1 + Math.min(1.2, speed / 30);
      d.el.style.transform = `translate(${d.x}px,${d.y}px) rotate(${ang}rad) scale(${stretch * s},${s})`;
      d.el.style.opacity = (energy * (1 - i / N)).toFixed(3);
    });
  };
  tick();
}

/* ---------- photo lens ---------- */
function photoLens() {
  const cv = document.createElement('canvas'); cv.className = 'fx-gl'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const gl = cv.getContext('webgl', { premultipliedAlpha: false, alpha: true });
  if (!gl) return;
  const vs = 'attribute vec2 p; varying vec2 uv; void main(){ uv = p*.5+.5; uv.y = 1.-uv.y; gl_Position = vec4(p,0.,1.); }';
  const fs = `precision mediump float; varying vec2 uv;
    uniform sampler2D tex; uniform vec2 m, vel, scale, off; uniform float amt, aspect;
    vec2 cover(vec2 u){ return (u - .5) * scale + .5 + off; }
    void main(){
      vec2 d = uv - m; d.x *= aspect;
      float r = length(d);
      float bulge = smoothstep(.38, 0., r) * amt;
      vec2 u = uv - (uv - m) * bulge * .3;
      vec2 shift = (vel * .022 + (uv - m) * .012 * bulge) * amt;
      vec3 col = vec3(texture2D(tex, cover(u + shift)).r, texture2D(tex, cover(u)).g, texture2D(tex, cover(u - shift)).b);
      col *= 1. + bulge * .08;
      col += vec3(1., .85, .6) * smoothstep(.012, 0., abs(r - .28 * amt)) * .12 * amt;
      gl_FragColor = vec4(col, 1.);
    }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n);
  const u = { m: U('m'), vel: U('vel'), scale: U('scale'), off: U('off'), amt: U('amt'), aspect: U('aspect') };
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  let cur = null, media = null, amt = 0, target = 0, mx = .5, my = .5, vx = 0, vy = 0, upl = null;
  const broken = new WeakSet();
  document.addEventListener('pointerover', e => {
    const el = e.target.closest('[data-fx]');
    if (!el || el === cur) return;
    const md = el.querySelector('img, video');
    if (!md || broken.has(md)) return;
    cur = el; media = md; target = 1; upl = null;
  });
  document.addEventListener('pointerout', e => { if (cur && !cur.contains(e.relatedTarget)) target = 0; });
  const loop = () => {
    requestAnimationFrame(loop);
    amt += (target - amt) * .14;
    if (!cur) return;
    if (amt < .01 && target === 0) { cv.style.opacity = 0; cur = null; return; }
    const r = media.getBoundingClientRect();
    if (r.width < 2) return;
    const cs = getComputedStyle(media);
    if (cs.objectFit === 'contain') { target = 0; return; }
    const dpr = Math.min(devicePixelRatio, 2);
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    cv.style.transform = `translate(${r.left}px,${r.top}px)`; cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
    cv.style.borderRadius = getComputedStyle(media.parentElement).borderRadius;
    const iw = media.videoWidth || media.naturalWidth, ih = media.videoHeight || media.naturalHeight;
    if (!iw) return;
    // a photo is uploaded once; a playing video every frame
    if (upl !== media || media.tagName === 'VIDEO') {
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, media); upl = media; }
      catch (err) { broken.add(media); target = 0; amt = 0; cv.style.opacity = 0; cur = null; return; }
    }
    const ra = r.width / r.height, ia = iw / ih;
    let sx = 1, sy = 1; if (ia > ra) sx = ra / ia; else sy = ia / ra;
    const op = cs.objectPosition.split(' ').map(v => parseFloat(v) / 100);
    const ox = (1 - sx) * ((op[0] ?? .5) - .5), oy = (1 - sy) * ((op[1] ?? .5) - .5);
    const nx = (ptr.x - r.left) / r.width, ny = (ptr.y - r.top) / r.height;
    mx += (nx - mx) * .2; my += (ny - my) * .2;
    vx += (Math.max(-1, Math.min(1, ptr.vx / 40)) - vx) * .15; vy += (Math.max(-1, Math.min(1, ptr.vy / 40)) - vy) * .15;
    ptr.vx *= .85; ptr.vy *= .85;
    gl.viewport(0, 0, W, H);
    gl.uniform2f(u.m, mx, my); gl.uniform2f(u.vel, vx, vy); gl.uniform2f(u.scale, sx, sy); gl.uniform2f(u.off, ox, oy);
    gl.uniform1f(u.amt, amt); gl.uniform1f(u.aspect, ra);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    cv.style.opacity = 1;
  };
  loop();
}

// mark every photo and video that should get the lens (images must be same-origin, which they are)
FX.mark = (root = document) => root.querySelectorAll('.spot-media, .tile, .vo, .uni .ph, .arch-frame, .mentor, .pl, .shark').forEach(el => el.setAttribute('data-fx', ''));

FX.init = () => {
  FX.mark();
  if (fine && !still) { blurTrail(); photoLens(); }
};
})();
