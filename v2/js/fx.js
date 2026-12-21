/* Cursor and hover effects
   - reticle cursor that grows and shows a word over things you can use
   - WebGL hover distortion on photos and videos: a lens bulge under the pointer,
     RGB split that follows how fast you move, and a glitch band when you move fast
   - magnetic buttons, letter scramble on nav links */
(() => {
'use strict';
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FX = {};
window.FX = FX;
const ptr = { x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0 };
addEventListener('pointermove', e => { ptr.vx = e.clientX - ptr.x; ptr.vy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });

/* ---------- reticle cursor ---------- */
function cursor() {
  const c = document.createElement('div'); c.className = 'cur'; c.setAttribute('aria-hidden', 'true');
  c.innerHTML = '<i class="cur-ring"><b></b><b></b><b></b><b></b></i><i class="cur-dot"></i><span class="cur-label"></span>';
  document.body.appendChild(c); document.documentElement.classList.add('has-cur');
  const ring = c.querySelector('.cur-ring'), dot = c.querySelector('.cur-dot'), label = c.querySelector('.cur-label');
  let rx = ptr.x, ry = ptr.y;
  const tick = () => {
    rx += (ptr.x - rx) * .2; ry += (ptr.y - ry) * .2;
    ring.style.transform = `translate(${rx}px,${ry}px)`;
    dot.style.transform = `translate(${ptr.x}px,${ptr.y}px)`;
    label.style.transform = `translate(${rx}px,${ry}px)`;
    requestAnimationFrame(tick);
  };
  tick();
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('[data-cursor], a, button, summary, input, label, [role=tab]');
    c.classList.toggle('on', !!t);
    const word = t && t.dataset.cursor;
    c.classList.toggle('word', !!word);
    label.textContent = word || '';
  });
  document.addEventListener('pointerdown', () => c.classList.add('down'));
  document.addEventListener('pointerup', () => c.classList.remove('down'));
  document.addEventListener('pointerleave', () => c.classList.add('gone'));
  document.addEventListener('pointerenter', () => c.classList.remove('gone'));
}

/* ---------- WebGL hover distortion ---------- */
function distort() {
  const cv = document.createElement('canvas'); cv.className = 'fx-gl'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const gl = cv.getContext('webgl', { premultipliedAlpha: false, alpha: true });
  if (!gl) return;
  const vs = 'attribute vec2 p; varying vec2 uv; void main(){ uv = p*.5+.5; uv.y = 1.-uv.y; gl_Position = vec4(p,0.,1.); }';
  const fs = `precision mediump float; varying vec2 uv;
    uniform sampler2D tex; uniform vec2 m, vel, scale, off; uniform float amt, time, aspect;
    float h(float n){ return fract(sin(n)*43758.5453); }
    vec2 cover(vec2 u){ return (u - .5) * scale + .5 + off; }
    void main(){
      vec2 d = uv - m; d.x *= aspect;
      float r = length(d);
      float bulge = smoothstep(.42, 0., r) * amt;
      vec2 u = uv - (uv - m) * bulge * .28;
      float sp = clamp(length(vel), 0., 1.);
      float band = step(.92, h(floor(uv.y * 38.) + floor(time * 16.))) * sp * amt;
      u.x += (h(floor(uv.y * 38.) + 3.1) - .5) * band * .12;
      vec2 shift = (vel * .035 + (uv - m) * .015 * bulge) * amt;
      float R = texture2D(tex, cover(u + shift)).r;
      float G = texture2D(tex, cover(u)).g;
      float B = texture2D(tex, cover(u - shift)).b;
      vec3 col = vec3(R, G, B);
      float scan = .94 + .06 * sin(uv.y * 900.);
      col *= mix(1., scan, amt);
      col += vec3(.6, .1, .1) * smoothstep(.06, 0., abs(r - .18 * amt)) * .08 * amt;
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
  const u = { m: U('m'), vel: U('vel'), scale: U('scale'), off: U('off'), amt: U('amt'), time: U('time'), aspect: U('aspect') };
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  let cur = null, media = null, amt = 0, target = 0, mx = .5, my = .5, vx = 0, vy = 0, t0 = performance.now(), broken = new WeakSet();
  document.addEventListener('pointerover', e => {
    const el = e.target.closest('[data-fx]');
    if (el && el !== cur) {
      const md = el.querySelector('img, video');
      if (!md || broken.has(md)) return;
      if (cur) cur.classList.remove('fx-on');
      cur = el; media = md; target = 1;
    }
  });
  document.addEventListener('pointerout', e => {
    if (cur && !cur.contains(e.relatedTarget)) target = 0;
  });
  const loop = () => {
    requestAnimationFrame(loop);
    amt += (target - amt) * .12;
    if (!cur) return;
    if (amt < .01 && target === 0) { cur.classList.remove('fx-on'); cv.style.opacity = 0; cur = null; return; }
    const r = media.getBoundingClientRect();
    if (r.width < 2) return;
    const dpr = Math.min(devicePixelRatio, 2);
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    cv.style.transform = `translate(${r.left}px,${r.top}px)`; cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
    cv.style.borderRadius = getComputedStyle(media).borderRadius;
    const iw = media.videoWidth || media.naturalWidth, ih = media.videoHeight || media.naturalHeight;
    if (!iw) return;
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, media);
    } catch (err) { broken.add(media); target = 0; amt = 0; cv.style.opacity = 0; cur.classList.remove('fx-on'); cur = null; return; }
    // object-fit: cover, honouring object-position
    const ra = r.width / r.height, ia = iw / ih;
    let sx = 1, sy = 1; if (ia > ra) sx = ra / ia; else sy = ia / ra;
    const op = getComputedStyle(media).objectPosition.split(' ').map(v => parseFloat(v) / 100);
    const ox = (1 - sx) * ((op[0] ?? .5) - .5), oy = (1 - sy) * ((op[1] ?? .5) - .5);
    const nx = (ptr.x - r.left) / r.width, ny = (ptr.y - r.top) / r.height;
    mx += (nx - mx) * .18; my += (ny - my) * .18;
    vx += (Math.max(-1, Math.min(1, ptr.vx / 40)) - vx) * .15; vy += (Math.max(-1, Math.min(1, ptr.vy / 40)) - vy) * .15;
    ptr.vx *= .85; ptr.vy *= .85;
    gl.viewport(0, 0, W, H);
    gl.uniform2f(u.m, mx, my); gl.uniform2f(u.vel, vx, vy); gl.uniform2f(u.scale, sx, sy); gl.uniform2f(u.off, ox, oy);
    gl.uniform1f(u.amt, amt); gl.uniform1f(u.time, (performance.now() - t0) / 1000); gl.uniform1f(u.aspect, ra);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    cv.style.opacity = 1; cur.classList.add('fx-on');
  };
  loop();
}

/* ---------- magnetic buttons ---------- */
function magnetic() {
  document.querySelectorAll('[data-magnetic]').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) / r.width, y = (e.clientY - r.top - r.height / 2) / r.height;
      el.style.transform = `translate(${x * 14}px,${y * 10}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

/* ---------- letter scramble ---------- */
const GLYPHS = '01<>/{}[]#=+*';
FX.scramble = (el, text = el.dataset.text || el.textContent, dur = 420) => {
  el.dataset.text = text;
  const t0 = performance.now();
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), n = Math.floor(k * text.length);
    el.textContent = text.slice(0, n) + text.slice(n).replace(/\S/g, () => GLYPHS[Math.random() * GLYPHS.length | 0]);
    if (k < 1) requestAnimationFrame(step); else el.textContent = text;
  };
  requestAnimationFrame(step);
};
function scramble() {
  document.querySelectorAll('[data-scramble]').forEach(el => {
    el.dataset.text = el.textContent;
    el.addEventListener('pointerenter', () => FX.scramble(el));
  });
}

FX.init = () => {
  if (fine && !still) { cursor(); distort(); magnetic(); }
  if (!still) scramble();
};
})();
