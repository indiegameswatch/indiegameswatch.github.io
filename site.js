// Indie Games Watch website: header symbols, title letter hops, submit form.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- header symbols: each one fully visible or not drawn; never behind the brand or the menu ---- */
  const SH = {
    plus: '<g fill="#ffd60a"><rect x="-30" y="-10" width="60" height="20" rx="5"/><rect x="-10" y="-30" width="20" height="60" rx="5"/></g>',
    tri: '<path d="M-14 -20 L-14 20 L20 0 Z" fill="none" stroke="#2ee6a6" stroke-width="9" stroke-linejoin="round"/>',
    ring: '<circle r="22" fill="none" stroke="#4cc9f0" stroke-width="9"/>',
    eye: '<path d="M-40 0 Q0 -30 40 0 Q0 30 -40 0 Z" fill="#ac1629"/><circle r="11" fill="#d7263d"/>',
    dot: '<circle r="16" fill="#ac1629"/>'
  };
  const KEYS = Object.keys(SH);
  /* Particles: each symbol floats slowly around its own home point, glides away from the mouse (or finger),
     and is gently repelled by the logo, title, tagline and buttons. All forces are small, so it stays calm. */
  const P = { mouseR: 130, mousePush: 1.1, wallGap: 14, wallPush: 0.09, spring: 0.011, damp: 0.94 };
  function field(h) {
  let parts = [], walls = [], W = 0, HH = 0, mouse = null, raf = 0, visible = true, svgEl = null, S = 0;

  function measureWalls(h, H) {
    const rel = r => ({ l: r.left - H.left, t: r.top - H.top, r: r.right - H.left, b: r.bottom - H.top });
    if (h.dataset.symbols === 'all') { walls = []; return; }      // the slim bar: everywhere, behind the words too
    const img = h.querySelector('.brand img'), r = img && img.getBoundingClientRect();
    walls = img ? [{ circle: true, x: r.left - H.left + r.width / 2, y: r.top - H.top + r.height / 2, rad: r.width / 2 }] : [];
    h.querySelectorAll('.hero .word, [data-wall]').forEach(e => walls.push(rel(e.getBoundingClientRect())));
  }

  function deco() {
    svgEl = h.querySelector('.deco');
    if (!svgEl) return;
    const H = h.getBoundingClientRect(); W = H.width; HH = H.height;
    measureWalls(h, H);
    S = HH > 150 ? .34 : .19;
    const cell = 251 * S, minD = cell * 0.6, R = 43 * S + 3, want = Math.round(W * HH / (cell * cell) * 1.5);
    let seed = 20261213; const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const free = (x, y) => walls.every(w => w.circle ? Math.hypot(x - w.x, y - w.y) > w.rad + R + 4
      : x < w.l - R - 4 || x > w.r + R + 4 || y < w.t - R - 4 || y > w.b + R + 4);
    const homes = [];
    for (let tries = 0; tries < 9000 && homes.length < want; tries++) {
      const x = R + 2 + rand() * (W - 2 * R - 4), y = R + 2 + rand() * (HH - 2 * R - 4);
      if (!free(x, y) || homes.some(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 < minD * minD)) continue;
      homes.push([x, y]);
    }
    parts = homes.map(([x, y]) => {
      const k = KEYS[Math.floor(rand() * KEYS.length)], spin = rand();
      return { k, hx: x, hy: y, x, y, vx: 0, vy: 0, R,
        rot: k === 'eye' ? (spin - .5) * 40 : spin * 360,
        ax: 12 + rand() * 20, ay: 9 + rand() * 14, w: (rand() < .5 ? -1 : 1) * 2 * Math.PI / (6 + rand() * 7), ph: rand() * 2 * Math.PI, tilt: k === 'eye' ? 14 : 30 + rand() * 50 };
    });
    svgEl.setAttribute('viewBox', `0 0 ${W} ${HH}`);
    svgEl.innerHTML = parts.map(p => `<g>${SH[p.k]}</g>`).join('');
    parts.forEach((p, i) => p.el = svgEl.children[i]);
    draw(performance.now() / 1000);
    if (!reduce && !raf) raf = requestAnimationFrame(tick);
  }

  function push(p) {                                   // gentle repel from the logo, title, tagline and buttons
    for (const w of walls) {
      let nx, ny, d;
      if (w.circle) { const dx = p.x - w.x, dy = p.y - w.y, c = Math.hypot(dx, dy) || 1; d = c - w.rad - p.R; nx = dx / c; ny = dy / c; }
      else {
        const cx = Math.max(w.l, Math.min(p.x, w.r)), cy = Math.max(w.t, Math.min(p.y, w.b)), dx = p.x - cx, dy = p.y - cy, c = Math.hypot(dx, dy);
        if (c > 0) { d = c - p.R; nx = dx / c; ny = dy / c; }
        else {                                          // inside: leave by the nearest side
          const o = [[p.x - w.l, -1, 0], [w.r - p.x, 1, 0], [p.y - w.t, 0, -1], [w.b - p.y, 0, 1]].sort((a, b) => a[0] - b[0])[0];
          d = -o[0] - p.R; nx = o[1]; ny = o[2];
        }
      }
      if (d < P.wallGap) { const f = (P.wallGap - d) * P.wallPush; p.vx += nx * f; p.vy += ny * f; }
    }
  }

  function draw(t) {
    for (const p of parts) {
      const tl = Math.sin(p.w * t + p.ph) * p.tilt;
      p.el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(p.rot + tl).toFixed(1)}) scale(${S.toFixed(3)})`);
    }
  }

  function tick(ms) {
    raf = 0;
    if (!visible || document.hidden) return;
    const t = ms / 1000, wave = (t % 5.5) / 1.5 * (W + 200) - 100;                       // every 5.5 s a wave runs from left to right
    for (const p of parts) {
      const wd = Math.abs(p.x - wave); if (wd < 80) { p.vy -= (1 - wd / 80) * .42; p.vx += (1 - wd / 80) * .16; }
      const tx = p.hx + Math.cos(p.w * t + p.ph) * p.ax, ty = p.hy + Math.sin(p.w * t + p.ph) * p.ay;   // slow loop
      p.vx += (tx - p.x) * P.spring; p.vy += (ty - p.y) * P.spring;
      if (mouse) {
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < P.mouseR && d > 0.1) { const f = (1 - d / P.mouseR) ** 2 * P.mousePush; p.vx += dx / d * f; p.vy += dy / d * f; }
      }
      push(p);
      p.vx *= P.damp; p.vy *= P.damp;
      p.x = Math.max(p.R, Math.min(W - p.R, p.x + p.vx));                 // always whole inside the header
      p.y = Math.max(p.R, Math.min(HH - p.R, p.y + p.vy));
    }
    draw(t);
    raf = requestAnimationFrame(tick);
  }

  const hd = h;
  if (hd && !reduce) {
    const at = e => { const r = hd.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; };
    hd.addEventListener('pointermove', at, { passive: true });
    hd.addEventListener('pointerdown', at, { passive: true });
    hd.addEventListener('pointerleave', () => mouse = null);
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && !raf) raf = requestAnimationFrame(tick); }).observe(hd);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !raf) raf = requestAnimationFrame(tick); });
  }
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(deco, 80); });
  document.fonts ? document.fonts.ready.then(deco) : addEventListener('load', deco);
  deco();
  }
  document.querySelectorAll('[data-symbols]').forEach(field);

  /* ---- the Submit button: it throws a few symbols when you touch it ---- */
  if (!reduce) document.querySelectorAll('.submit, .swipe-me').forEach(b => b.addEventListener('pointerenter', () => {
    const r = b.getBoundingClientRect();
    for (let i = 0; i < 12; i++) {
      const e = document.createElement('i'), a = Math.PI * 2 * i / 12 + Math.random() * .4, d = 46 + Math.random() * 46; e.className = 'spark';
      e.innerHTML = `<svg viewBox="-45 -45 90 90">${SH[['plus', 'tri', 'ring'][i % 3]]}</svg>`; e.style.cssText = `left:${r.left + r.width / 2 + Math.cos(a) * r.width * .4}px;top:${r.top + r.height / 2}px`;
      document.body.append(e);
      e.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) rotate(${Math.random() * 540 - 270}deg) scale(1)`, opacity: 1, offset: .6 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.15}px),calc(-50% + ${Math.sin(a) * d + 40}px)) rotate(${Math.random() * 540 - 270}deg) scale(.4)`, opacity: 0 }], { duration: 850 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => e.remove();
    }
  }));

  /* ---- letters: now and then one hops, sometimes twice, sometimes a neighbour joins in, rarely all of them ---- */
  const chs = [...document.querySelectorAll('.hero .ch')];
  const hop = (el, d = 0) => setTimeout(() => { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); }, d);
  chs.forEach(c => c.addEventListener('animationend', e => { if (e.animationName === 'hop') c.classList.remove('hop'); }));
  function idle() {
    setTimeout(() => {
      if (!document.hidden && chs.length) {
        const r = Math.random(), i = Math.floor(Math.random() * chs.length);
        if (r < .58) hop(chs[i]);
        else if (r < .78) { hop(chs[i]); hop(chs[i], 420 + Math.random() * 120); }
        else if (r < .94) { hop(chs[i]); const j = i + (Math.random() < .5 ? -1 : 1); if (chs[j]) hop(chs[j], 240 + Math.random() * 260); }
        else chs.forEach((c, k) => hop(c, k * 55));
      }
      idle();
    }, 2600 + Math.random() * 6400);
  }
  if (!reduce && chs.length) setTimeout(idle, document.documentElement.classList.contains('intro') ? 2600 : 1500);

  /* ---- submit form: sends through Web3Forms straight to the channel inbox; reply goes to the developer ---- */
  const f = document.querySelector('form.form[data-key]');
  if (f) {
    const msg = f.querySelector('.note.status'), btn = f.querySelector('button[type=submit]');
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const v = n => (f.elements[n].value || '').trim();
      const d = new FormData();
      d.append('access_key', f.dataset.key);
      d.append('subject', `Game submission: ${v('game')}`);
      d.append('from_name', `${v('name')} (Indie Games Watch form)`);
      d.append('email', v('email'));                       // Web3Forms uses this as the reply address
      d.append('botcheck', f.elements.botcheck.checked ? '1' : '');
      for (const [k, l] of [['game', 'Game'], ['release', 'Release date'], ['steam', 'Steam page'], ['trailer', 'Trailer or gameplay'],
                            ['demo', 'Demo'], ['pitch', 'What makes it special'], ['name', 'Name or studio'], ['email', 'Email']])
        d.append(l, v(k) || '-');
      btn.disabled = true; btn.textContent = 'Sending…'; msg.textContent = '';
      try {
        const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', body: d, headers: { Accept: 'application/json' } });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.success) { const g = v('game'); f.reset(); msg.textContent = `Sent! Thanks for sharing ${g || 'your game'}. I read every one and reply if it fits.`; btn.textContent = 'Sent'; return; }
        msg.textContent = `It didn't go through (${j.message || r.status}). Please try again in a minute.`;
      } catch { msg.textContent = 'No connection to the form service. Please try again in a minute.'; }
      btn.disabled = false; btn.textContent = 'Send my game';
    });
  }
})();
