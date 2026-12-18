/* People: realistic Rocketbox avatars (MIT, Microsoft) with Rocketbox motion clips.
   - Avatars are embedded as gzipped FBX + WebP textures (assets/avatars.js)
   - Clips are embedded as 16-bit packed quaternions (assets/clips.js), retargeted by bone name
   Each Person can play looping clips (crossfaded), walk along a scroll-driven path with no foot sliding,
   raise a hand, and turn the head toward a point. */
(() => {
'use strict';
const T = window.THREE;
const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3();
const q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion();

async function gunzipB64(b64) {
  const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).arrayBuffer();
}
function b64ToI16(b64) {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Int16Array(u.buffer);
}
function loadTex(url, srgb = true) {
  return new Promise(res => new T.TextureLoader().load(url, t => {
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    res(t);
  }));
}

function buildClip(name, c) {
  const Q = b64ToI16(c.q), P = b64ToI16(c.p), n = c.n, nb = c.bones.length;
  const times = new Float32Array(n);
  for (let i = 0; i < n; i++) times[i] = i / (n - 1) * c.d;
  const tracks = c.bones.map((bone, bi) => {
    const v = new Float32Array(n * 4);
    for (let f = 0; f < n; f++) for (let k = 0; k < 4; k++) v[f * 4 + k] = Q[(f * nb + bi) * 4 + k] / 32767;
    return new T.QuaternionKeyframeTrack(bone + '.quaternion', times, v);
  });
  const pv = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) pv[i] = P[i] / 10;
  tracks.push(new T.VectorKeyframeTrack('Bip01.position', times, pv));
  const clip = new T.AnimationClip(name, c.d, tracks);
  clip.userData = { speed: c.speed };
  return clip;
}

const BASE = {};       // avatar name -> { obj, sex }
const CLIPS = { m: {}, f: {} };

async function load(onProgress = () => {}) {
  const A = window.NIAT_AVATARS, C = window.NIAT_CLIPS;
  for (const [k, c] of Object.entries(C)) { const [sex, key] = k.split('_'); CLIPS[sex][key] = buildClip(key, c); }
  // cheer_01 barely lifts the arms; the excited cheer_03 reads better on screen
  for (const sx of ['m', 'f']) if (CLIPS[sx].cheer2) { CLIPS[sx].cheerSoft = CLIPS[sx].cheer; CLIPS[sx].cheer = CLIPS[sx].cheer2; }
  const names = Object.keys(A);
  let done = 0;
  const warn = console.warn; console.warn = () => {};          // FBXLoader warns about the .tga paths we replace
  try {
    for (const name of names) {
      const a = A[name];
      const buf = await gunzipB64(a.fbxgz);
      const obj = new T.FBXLoader().parse(buf, '');
      const D = (window.NIAT_AVATAR_DETAIL || {})[name] || {};
      const tex = {};
      for (const k of ['body', 'head', 'opacity']) if (a[k]) tex[k] = await loadTex(k === 'head' && D.headC ? D.headC : a[k]);
      for (const k of ['headN', 'bodyN', 'headR', 'bodyR']) if (D[k]) tex[k] = await loadTex(D[k], false);
      const mats = {};
      const matFor = old => {
        const kind = /_head$/.test(old.name) ? 'head' : /_opacity$/.test(old.name) ? 'opacity' : 'body';
        if (mats[kind]) return mats[kind];
        let m;
        if (kind === 'head') {
          // skin: a touch of sheen and clearcoat-free physical shading reads softer than plain standard
          m = new T.MeshPhysicalMaterial({ map: tex.head, normalMap: tex.headN || null, roughnessMap: tex.headR || null,
            roughness: 1, metalness: 0, sheen: .35, sheenRoughness: .8, sheenColor: new T.Color(0xffd9c7) });
          if (tex.headN) m.normalScale.set(.7, .7);
        } else if (kind === 'body') {
          m = new T.MeshStandardMaterial({ map: tex.body, normalMap: tex.bodyN || null, roughnessMap: tex.bodyR || null, roughness: 1, metalness: 0 });
        } else {
          m = new T.MeshStandardMaterial({ map: tex.opacity || null, roughness: .7, metalness: 0, alphaTest: .4, side: T.DoubleSide });
        }
        return (mats[kind] = m);
      };
      obj.traverse(o => {
        if (o.isMesh) {
          o.material = Array.isArray(o.material) ? o.material.map(matFor) : matFor(o.material);
          o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        }
        if (o.isLight) o.visible = false;
      });
      obj.animations = [];
      BASE[name] = { obj, sex: a.sex };
      onProgress(++done / names.length);
    }
  } finally { console.warn = warn; }
}

const BONES = ['Bip01_Head', 'Bip01_Neck', 'Bip01_R_UpperArm', 'Bip01_R_Forearm', 'Bip01_R_Hand', 'Bip01_L_UpperArm', 'Bip01_L_Forearm', 'Bip01_L_Hand', 'Bip01_Spine2'];

class Person {
  constructor(name, opts = {}) {
    const base = BASE[name];
    if (!base) throw new Error('Unknown avatar ' + name);
    this.name = name; this.sex = base.sex;
    this.root = new T.Group();
    this.model = T.SkeletonUtils.clone(base.obj);
    this.model.scale.setScalar(.01);
    this.root.add(this.model);
    this.b = {};
    this.model.traverse(o => { if (BONES.includes(o.name)) this.b[o.name] = o; });
    this.mixer = new T.AnimationMixer(this.model);
    this.actions = {};
    this.cur = null; this.prev = null; this.fade = 1; this.fadeDur = .4;
    this.walkW = 0; this.walkDist = 0; this.lastDist = null; this.vel = 0;
    this.raise = 0; this.raiseTarget = 0; this.raiseSide = 'R'; this.wave = 0;
    this.lookTarget = null; this.lookW = 0;
    this.speedMul = opts.speed || 1;
    this.play(opts.clip || 'idle', { fade: 0, offset: opts.offset ?? Math.random() * 10 });
    if (opts.pos) this.root.position.set(...opts.pos);
    if (opts.ry != null) this.root.rotation.y = opts.ry;
  }
  action(key) {
    if (!this.actions[key]) {
      const clip = CLIPS[this.sex][key] || CLIPS.m[key];
      if (!clip) throw new Error('Unknown clip ' + key);
      const a = this.mixer.clipAction(clip);
      a.play(); a.setEffectiveWeight(0);
      if (key === 'walk') a.timeScale = 0;
      this.actions[key] = a;
    }
    return this.actions[key];
  }
  /* crossfade to a looping clip; no-op if already playing */
  play(key, { fade = .45, offset } = {}) {
    if (this.cur && this.cur.key === key) return this;
    const a = this.action(key);
    if (offset != null) a.time = offset % a.getClip().duration;
    a.timeScale = this.speedMul;
    if (this.prev && this.prev !== this.cur) this.prev.a.setEffectiveWeight(0);
    this.prev = this.cur; this.cur = { key, a };
    this.fade = fade > 0 ? 0 : 1; this.fadeDur = fade || .001;
    return this;
  }
  /* scroll-driven walking: give the path distance travelled (metres); the walk cycle follows it exactly */
  walkTo(pos, ry, dist) {
    this.root.position.copy(pos);
    if (ry != null) this.root.rotation.y = ry;
    if (this.lastDist == null) this.lastDist = dist;
    const d = dist - this.lastDist; this.lastDist = dist;
    this.walkDist = dist;
    this.vel = this.vel * .8 + Math.abs(d) * .2;
  }
  lookAt(target, w = 1) { this.lookTarget = target; this.lookWTarget = target ? w : 0; }
  update(dt) {
    // crossfade weights
    this.fade = Math.min(1, this.fade + dt / this.fadeDur);
    const moving = Math.min(1, this.vel / .012);
    this.walkW += (moving - this.walkW) * Math.min(1, dt * 8);
    if (this.walkW < .01) this.walkW = 0;
    const base = 1 - this.walkW;
    if (this.cur) this.cur.a.setEffectiveWeight(base * this.fade);
    if (this.prev && this.prev !== this.cur) this.prev.a.setEffectiveWeight(base * (1 - this.fade));
    if (this.walkW > 0 || this.actions.walk) {
      const w = this.action('walk'), clip = w.getClip(), sp = clip.userData.speed || 1;
      w.time = ((this.walkDist / sp) % clip.duration + clip.duration) % clip.duration;
      w.setEffectiveWeight(this.walkW);
    }
    this.vel *= Math.pow(.02, dt);
    this.mixer.update(dt);
    this.model.updateMatrixWorld(true);
    this.raise += (this.raiseTarget - this.raise) * Math.min(1, dt * 6);
    if (this.raise > .01) this.raiseHand(this.raise, dt);
    this.lookW += ((this.lookWTarget || 0) - this.lookW) * Math.min(1, dt * 4);
    if (this.lookW > .01 && this.lookTarget) this.aimHead(this.lookTarget, this.lookW);
  }
  aimBone(bone, child, dirW, w) {
    bone.getWorldPosition(v1); child.getWorldPosition(v2);
    v2.sub(v1).normalize();
    q1.setFromUnitVectors(v2, dirW);
    bone.getWorldQuaternion(q2);
    q1.multiply(q2);                                   // desired world rotation
    bone.parent.getWorldQuaternion(q3).invert();
    q3.multiply(q1);                                   // desired local rotation
    bone.quaternion.slerp(q3, w);
    bone.updateMatrixWorld(true);
  }
  raiseHand(w, dt) {
    const S = this.raiseSide, up = this.b[`Bip01_${S}_UpperArm`], fo = this.b[`Bip01_${S}_Forearm`], ha = this.b[`Bip01_${S}_Hand`];
    if (!up || !fo || !ha) return;
    // character frame: side axis from shoulders, forward from root
    this.b.Bip01_R_UpperArm.getWorldPosition(v1); this.b.Bip01_L_UpperArm.getWorldPosition(v2);
    const side = v1.sub(v2).normalize().multiplyScalar(S === 'R' ? 1 : -1);  // points outward on the raising side
    const fwd = v3.set(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(q1));
    this.wave += dt * 7;
    const d1 = new T.Vector3(0, 1, 0).addScaledVector(side, .28).addScaledVector(fwd, .12).normalize();
    const d2 = new T.Vector3(0, 1, 0).addScaledVector(side, -.08 + Math.sin(this.wave) * .12 * this.waveAmt()).addScaledVector(fwd, .1).normalize();
    this.aimBone(up, fo, d1, w);
    this.aimBone(fo, ha, d2, w);
  }
  waveAmt() { return this.waving ? 1 : .15; }
  aimHead(target, w) {
    const head = this.b.Bip01_Head; if (!head) return;
    head.getWorldPosition(v1);
    const dir = v2.copy(target).sub(v1);
    const fwd = v3.set(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(q1));
    // clamp yaw to +-70deg
    const yawTo = Math.atan2(dir.x, dir.z), yawF = Math.atan2(fwd.x, fwd.z);
    let dy = yawTo - yawF; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    dy = Math.max(-1.2, Math.min(1.2, dy));
    const pitch = Math.max(-.5, Math.min(.4, Math.atan2(dir.y, Math.hypot(dir.x, dir.z))));
    q2.setFromEuler(new T.Euler(-pitch * .6, dy, 0, 'YXZ'));
    head.getWorldQuaternion(q3);
    const want = q2.multiply(q3);
    head.parent.getWorldQuaternion(q1).invert().multiply(want);
    head.quaternion.slerp(q1, w * .85);
    head.updateMatrixWorld(true);
  }
  headPos(out = new T.Vector3()) { return (this.b.Bip01_Head || this.root).getWorldPosition(out); }
}

window.People = { load, Person, BASE, CLIPS, avatars: () => Object.keys(BASE) };
})();
