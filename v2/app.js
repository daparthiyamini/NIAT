/* NIAT v2: scroll story. Everything here is progressive: the page reads fine without it. */
(() => {
  const d = document, root = d.documentElement;
  const $ = (s, el = d) => el.querySelector(s);
  const $$ = (s, el = d) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = window.gsap, ST = window.ScrollTrigger;
  const animated = !reduce && !!G && !!ST;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => 1 - Math.pow(1 - t, 3);
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  if (!reduce) root.classList.add('motion');
  if (animated) G.registerPlugin(ST);

  /* ---------- boot screen: one short orchestrated moment ---------- */
  if (!reduce && !sessionStorage.getItem('niat-booted')) {
    sessionStorage.setItem('niat-booted', '1');
    const boot = d.createElement('div');
    boot.className = 'boot';
    boot.setAttribute('aria-hidden', 'true');
    boot.innerHTML = '<div class="boot-in"><svg viewBox="-1 -1 46.2 58"><path d="M0 0h44.211v33.84c0 12.208-9.897 22.16-22.106 22.16C9.897 56 0 46.048 0 33.84Z"/></svg><pre></pre></div>';
    d.body.appendChild(boot);
    const pre = $('pre', boot);
    const lines = ['$ niat boot', 'mounting campus feed ........ <b>ok</b>', 'loading 2,080+ builds ....... <b>ok</b>', 'syncing ₹2.92 Cr stipends ... <b>ok</b>'];
    let i = 0;
    const tick = setInterval(() => { pre.innerHTML += (i ? '\n' : '') + lines[i++]; if (i >= lines.length) clearInterval(tick); }, 230);
    const end = () => { clearInterval(tick); boot.classList.add('done'); setTimeout(() => boot.remove(), 600); removeEventListener('keydown', end); };
    setTimeout(end, 1500);
    boot.addEventListener('click', end);
    addEventListener('keydown', end);
  }

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (animated && window.Lenis) {
    lenis = new Lenis({ lerp: .11 });
    lenis.on('scroll', ST.update);
    G.ticker.add(t => lenis.raf(t * 1000));
    G.ticker.lagSmoothing(0);
  }
  const goTo = (target) => {
    if (!target) return;
    // land on the section's heading, not on its top padding
    if (target instanceof Element && target.id !== 'top') target = target.querySelector('h2') || target;
    if (typeof target === 'number') { lenis ? lenis.scrollTo(target, { duration: .8 }) : scrollTo(0, target); return; }
    if (lenis) lenis.scrollTo(target, { offset: target.id === 'top' ? 0 : -96, duration: 1.4 });
    else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };
  d.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const target = id ? d.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    if (a.dataset.tab) selectTab(a.dataset.tab);
    goTo(target);
    history.replaceState(null, '', '#' + id);
  });

  /* ---------- header: scroll trace + current section ---------- */
  const trace = $('.bar-trace i');
  const onScroll = () => {
    const max = root.scrollHeight - innerHeight;
    trace.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const navLinks = $$('.links a');
  const navIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    navLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  ['goals', 'peaks', 'proof', 'life', 'program', 'voices', 'universities', 'trust', 'track', 'faq'].forEach(id => d.getElementById(id) && navIO.observe(d.getElementById(id)));

  /* ---------- scan-line headings ---------- */
  // watch each heading's container: the clipped heading itself has no visible area to intersect
  const scanIO = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target._h.classList.add('in'); scanIO.unobserve(e.target); }
  }), { rootMargin: '0px 0px -25% 0px' });
  $$('h2.scan').forEach(h => { const box = h.parentElement; box._h = h; scanIO.observe(box); });

  /* ---------- 1 · hero: typed outcome ---------- */
  const typer = $('.type');
  if (typer) {
    const words = typer.dataset.words.split('|');
    let wi = 0, visible = true;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(typer);
    const type = (txt, cb) => {
      let n = typer.textContent.length;
      const del = setInterval(() => {
        if (n > 0) { typer.textContent = typer.textContent.slice(0, --n); return; }
        clearInterval(del);
        let k = 0;
        const add = setInterval(() => { typer.textContent = txt.slice(0, ++k); if (k >= txt.length) { clearInterval(add); cb(); } }, 42);
      }, 22);
    };
    const loop = () => setTimeout(() => {
      if (!visible || d.hidden) return loop();
      wi = (wi + 1) % words.length;
      type(words[wi], loop);
    }, 2600);
    if (!reduce) loop();
  }

  /* ---------- 1 · hero: the shield opens onto campus ---------- */
  const pin = $('.hero-pin'), win = $('.hero-window'), copy = $('.hero-copy'), proof = $('.proof'),
        after = $('.hero-after'), hud = $('.hero-hud');
  const NS = 'http://www.w3.org/2000/svg';
  const outline = d.createElementNS(NS, 'svg');
  outline.setAttribute('class', 'shield-outline');
  outline.setAttribute('viewBox', '0 0 44.211 56');
  outline.setAttribute('preserveAspectRatio', 'none');
  outline.setAttribute('aria-hidden', 'true');
  outline.innerHTML = '<path d="M0 0h44.211v33.84c0 12.208-9.897 22.16-22.106 22.16C9.897 56 0 46.048 0 33.84Z"/>';
  pin.insertBefore(outline, win.nextSibling);
  const R = 44.211 / 56;
  let heroP = 0;
  const shieldRects = () => {
    const W = pin.clientWidth, H = pin.clientHeight, mobile = W <= 900;
    let h0, w0, x0, y0;
    if (mobile) {
      h0 = Math.min(H * .24, 200); w0 = h0 * R; x0 = W - w0 - 20; y0 = 76;
    } else {
      h0 = Math.min(H - 90 - 170, W * .36 / R); w0 = h0 * R;
      x0 = W - w0 - Math.max(48, W * .07); y0 = 96;
    }
    const h1 = Math.max(H * 1.12 / .604, W * 1.08 / R), w1 = h1 * R;
    return { a: [x0, y0, w0, h0], b: [(W - w1) / 2, -H * .06, w1, h1] };
  };
  const drawHero = () => {
    const { a, b } = shieldRects();
    const t = easeIO(span(heroP, 0, .62));
    const [x, y, w, h] = a.map((v, i) => lerp(v, b[i], t));
    win.style.setProperty('--mx', x + 'px'); win.style.setProperty('--my', y + 'px');
    win.style.setProperty('--mw', w + 'px'); win.style.setProperty('--mh', h + 'px');
    outline.style.cssText = `width:${w}px;height:${h}px;transform:translate(${x}px,${y}px);opacity:${1 - span(heroP, 0, .12)}`;
    const c = span(heroP, 0, .3);
    copy.style.opacity = 1 - c; copy.style.transform = `translateY(${-60 * ease(c)}px)`;
    proof.style.opacity = 1 - span(heroP, 0, .22);
    proof.style.visibility = heroP > .22 ? 'hidden' : '';
    copy.style.visibility = heroP > .3 ? 'hidden' : '';
    if (hud) hud.style.opacity = 1 - span(heroP, 0, .15);
    win.style.setProperty('--shade', span(heroP, .45, .75));
    const af = span(heroP, .62, .82);
    after.style.opacity = af; after.style.transform = `scale(${lerp(1.08, 1, ease(af))})`;
  };
  drawHero();
  addEventListener('resize', drawHero);
  if (animated) {
    ST.create({ trigger: pin, start: 'top top', end: '+=140%', pin: true, scrub: true,
      onUpdate: s => { heroP = s.progress; drawHero(); } });
  }
  // pause the hero loop once it's off screen
  const heroVid = $('.hero-vid');
  new IntersectionObserver(([e]) => { e.isIntersecting ? heroVid.play().catch(() => {}) : heroVid.pause(); }).observe(pin);
  if (reduce) heroVid.removeAttribute('autoplay'), heroVid.pause();

  /* ---------- 2 · goal picker: number keys work while it's on screen ---------- */
  const goals = $('#goals');
  let goalsOn = false;
  new IntersectionObserver(([e]) => { goalsOn = e.isIntersecting; }, { threshold: .4 }).observe(goals);
  addEventListener('keydown', e => {
    if (!goalsOn || e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
    const a = $$('.goal-list a')[+e.key - 1];
    if (a) { e.preventDefault(); a.click(); }
  });

  /* ---------- 3 · peaks: pinned sideways scroll on wide screens ---------- */
  const track = $('.peaks-track'), ruler = $('.ruler');
  if (animated) {
    G.matchMedia().add('(min-width: 901px)', () => {
      root.classList.add('hscroll');
      const dist = () => Math.max(0, track.scrollWidth - innerWidth);
      const tw = G.to(track, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: { trigger: '.peaks-pin', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: .6,
          invalidateOnRefresh: true, onUpdate: s => ruler.style.setProperty('--p', s.progress.toFixed(4)) }
      });
      // keyboard users: bring a focused card into view
      const onFocus = e => {
        const card = e.target.closest('.peak, .peak-next');
        if (!card || !tw.scrollTrigger) return;
        const st = tw.scrollTrigger, frac = clamp(card.offsetLeft / Math.max(1, track.scrollWidth - innerWidth * .6));
        goTo(st.start + (st.end - st.start) * frac);
      };
      track.addEventListener('focusin', onFocus);
      return () => { root.classList.remove('hscroll'); track.removeEventListener('focusin', onFocus); };
    });
  }

  /* ---------- 4 · proof wall tabs ---------- */
  const tabs = $$('.proofwall [role=tab]');
  function selectTab(name, focus) {
    tabs.forEach(t => {
      const on = t.dataset.tab === name;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      const p = d.getElementById(t.getAttribute('aria-controls'));
      p.hidden = !on;
      if (on) { p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter'); if (focus) t.focus(); }
    });
    if (animated) ST.refresh();
  }
  const roving = (list, pick) => list.forEach((t, i) => {
    t.addEventListener('click', () => pick(t, false));
    t.addEventListener('keydown', e => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      let n = null;
      if (k) n = list[(i + k + list.length) % list.length];
      if (e.key === 'Home') n = list[0];
      if (e.key === 'End') n = list[list.length - 1];
      if (n) { e.preventDefault(); pick(n, true); }
    });
  });
  roving(tabs, (t, f) => selectTab(t.dataset.tab, f));

  /* ---------- 5 · life: scroll scrubs fest night ---------- */
  const clips = $$('.reel-stack video'), caps = $$('.reel-caps li'), scan = $('.scanline'),
        tc = $('.reel-hud .tc'), clipName = $('.reel-hud .clipname'), stack = $('.reel-stack');
  let cur = -1;
  const showClip = i => {
    if (i === cur) return;
    cur = i;
    clips.forEach((v, k) => v.classList.toggle('on', k === i));
    caps.forEach((c, k) => c.classList.toggle('on', k === i));
    clipName.textContent = `clip ${i + 1} of ${clips.length}`;
    if (!reduce) { scan.classList.remove('go'); void scan.offsetWidth; scan.classList.add('go'); }
  };
  showClip(0);
  const fmt = s => { const f = Math.floor((s % 1) * 30); s = Math.floor(s); return `00:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}:${String(f).padStart(2, '0')}`; };
  new IntersectionObserver(([e]) => { if (e.isIntersecting) clips.forEach(v => { v.preload = 'auto'; }); }, { rootMargin: '1200px 0px' }).observe($('#life'));
  let scrubbing = false;
  if (animated) {
    G.matchMedia().add('(min-width: 901px)', () => {
      root.classList.add('scrub'); scrubbing = true;
      clips.forEach(v => v.pause());
      let want = null, busy = false;
      const seek = () => {
        if (!want) return;
        const { i, t } = want; const v = clips[i];
        if (!v.duration) { busy = false; return; }
        const time = Math.min(v.duration - .05, t * v.duration);
        if (Math.abs(v.currentTime - time) > 1 / 40) v.currentTime = time;
        tc.textContent = fmt(time);
        busy = false;
      };
      const st = ST.create({ trigger: '.life-pin', start: 'top top', end: '+=320%', pin: true, scrub: true,
        onUpdate: s => {
          const x = s.progress * clips.length, i = Math.min(clips.length - 1, Math.floor(x));
          showClip(i); want = { i, t: clamp(x - i) };
          if (!busy) { busy = true; requestAnimationFrame(seek); }
        } });
      return () => { root.classList.remove('scrub'); scrubbing = false; st.kill(); };
    });
  }
  // narrow screens or no scroll animation: clips play one after another while on screen
  let lifeVisible = false;
  clips.forEach((v, k) => v.addEventListener('ended', () => {
    if (scrubbing || !lifeVisible) return;
    const n = (k + 1) % clips.length; showClip(n); clips[n].currentTime = 0; clips[n].play().catch(() => {});
  }));
  new IntersectionObserver(([e]) => {
    lifeVisible = e.isIntersecting;
    if (scrubbing || reduce) return;
    const v = clips[cur];
    if (lifeVisible) v.play().catch(() => {}); else v.pause();
  }, { threshold: .4 }).observe(stack);
  // tap a clip to watch it with sound
  const player = $('#player'), pv = $('video', player);
  let opener = null;
  stack.addEventListener('click', () => {
    opener = stack;
    clips.forEach(v => v.pause());
    pv.src = clips[cur].currentSrc || clips[cur].src;
    pv.muted = false;
    player.showModal();
    pv.play().catch(() => {});
  });
  const closePlayer = () => player.open && player.close();
  $('.player-x').addEventListener('click', closePlayer);
  player.addEventListener('click', e => { if (e.target === player) closePlayer(); });
  player.addEventListener('close', () => {
    pv.pause(); pv.removeAttribute('src'); pv.load();
    if (!scrubbing && lifeVisible && !reduce) clips[cur].play().catch(() => {});
    if (opener) opener.focus();
  });

  /* ---------- 6 · program: the circuit trace powers each phase ---------- */
  const circuit = $('.circuit'), traceFill = $('.trace i'), phases = $$('.phases li');
  if (animated) {
    ST.create({ trigger: circuit, start: 'top 70%', end: 'bottom 55%', scrub: .4,
      onUpdate: s => {
        traceFill.style.setProperty('--p', s.progress.toFixed(4));
        const H = circuit.offsetHeight;
        phases.forEach(li => li.classList.toggle('on', s.progress * H >= li.offsetTop + 6));
      } });
  }

  /* ---------- 8 · universities filter ---------- */
  const sBtns = $$('.states button'), unis = $$('.uni-list li'), ucount = $('.ucount');
  const filter = s => {
    let n = 0;
    unis.forEach(li => { const on = s === 'all' || li.dataset.s === s; li.hidden = !on; n += on; });
    sBtns.forEach(b => b.setAttribute('aria-pressed', b.dataset.s === s));
    ucount.textContent = s === 'all' ? `Showing all ${n} partner universities` : `Showing ${n} ${n === 1 ? 'university' : 'universities'} in ${s}`;
    if (animated) ST.refresh();
  };
  sBtns.forEach(b => b.addEventListener('click', () => filter(b.dataset.s)));
  filter('all');

  /* ---------- 11 · FAQ tabs ---------- */
  const fTabs = $$('.faq-tabs [role=tab]'), faqs = $$('.faq-list details'), fPanel = $('#faq-list');
  roving(fTabs, (t, focus) => {
    fTabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; });
    fPanel.setAttribute('aria-labelledby', t.id);
    let first = true;
    faqs.forEach(f => { const on = f.dataset.f === t.dataset.f; f.hidden = !on; if (on) { f.open = first; first = false; } });
    if (focus) t.focus();
    if (animated) ST.refresh();
  });

  /* ---------- keep pins honest once fonts and media settle ---------- */
  if (animated) {
    d.fonts && d.fonts.ready.then(() => ST.refresh());
    addEventListener('load', () => ST.refresh());
    $$('details').forEach(x => x.addEventListener('toggle', () => ST.refresh()));
  }
  if (location.hash && d.getElementById(location.hash.slice(1))) setTimeout(() => goTo(d.getElementById(location.hash.slice(1))), 200);
})();
