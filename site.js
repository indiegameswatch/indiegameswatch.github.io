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
  function deco() {
    const h = document.querySelector('header'), svg = h && h.querySelector('.deco');
    if (!svg) return;
    const H = h.getBoundingClientRect(), W = H.width, HH = H.height;
    const box = e => { const r = e.getBoundingClientRect(); return { l: r.left - H.left, t: r.top - H.top, r: r.right - H.left, b: r.bottom - H.top }; };
    // fun random scatter over the whole header, half the banner size; fixed seed so it looks the same every visit
    const hero = h.querySelector('.hero .ch'), fs = parseFloat(getComputedStyle(hero).fontSize) || 44;
    // half the banner size (banner title 84 -> this title); about one symbol per 66 x 66 px cell, never closer than 0.62 cell
    const S = fs / 84 / 2, cell = 251 * S, minD = cell * 0.62, R = 43 * S, want = Math.round(W * HH / (cell * cell));
    let seed = 20261213; const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const pts = [];
    for (let tries = 0; tries < 8000 && pts.length < want; tries++) {
      const x = R + 6 + rand() * (W - 2 * R - 12), y = R + 6 + rand() * (HH - 2 * R - 12);
      if (pts.some(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 < minD * minD)) continue;
      pts.push([x, y]);
    }
    let out = '';
    for (const [x, y] of pts) {
      const k = KEYS[Math.floor(rand() * KEYS.length)], spin = rand();
      const rot = k === 'eye' ? Math.round((spin - .5) * 40) : Math.round(spin * 360);   // eyes stay near level so they read as eyes
      // slow floating loop: own size of circle (4-10 px), own pace (25-50 s), own starting point
      const dx = (4 + rand() * 6).toFixed(1), dy = (4 + rand() * 6).toFixed(1), dur = (25 + rand() * 25).toFixed(1), at = (-rand() * 50).toFixed(1), tilt = Math.round(3 + rand() * 6);
      out += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g class="fl" style="--dx:${dx}px;--dy:${dy}px;--tl:${tilt}deg;animation-duration:${dur}s;animation-delay:${at}s">`
           + `<g transform="rotate(${rot}) scale(${S.toFixed(3)})">${SH[k]}</g></g></g>`;
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${HH}`);
    svg.innerHTML = out;
    // keep only whole symbols (measured outline; stroke is about 1.2 px at this size)
    // measured with the float offset at its current point, so allow the full float range (10 px) plus 3 px
    for (const g of [...svg.children]) { const r = box(g.querySelector('.fl > g')); if (r.l < 23 || r.t < 23 || r.r > W - 23 || r.b > HH - 23) g.remove(); }
  }
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(deco, 80); });
  document.fonts ? document.fonts.ready.then(deco) : addEventListener('load', deco);
  deco();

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

  /* ---- submit form: writes the email in the visitor's mail app, or copies it ---- */
  const f = document.querySelector('form.form');
  if (f && f.querySelector('.copy')) {
    const to = f.dataset.u && f.dataset.d ? `${f.dataset.u}@${f.dataset.d}` : '';
    const text = () => {
      const v = n => (f.elements[n].value || '').trim();
      return { subject: `Game submission: ${v('game')}`,
        body: [`Game: ${v('game')}`, `Steam page: ${v('steam')}`, `Trailer or gameplay: ${v('trailer') || '-'}`,
          `Demo (link or key): ${v('demo') || '-'}`, `Release: ${v('release') || '-'}`, '', `What makes it special:`, v('pitch'), '',
          `From: ${v('name')}`, `Reply to: ${v('email')}`].join('\n') };
    };
    const msg = f.querySelector('.note.status');
    f.addEventListener('submit', e => {
      e.preventDefault();
      if (!to) return;
      const m = text();
      location.href = `mailto:${to}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
      msg.textContent = `Your email app should open with everything filled in. Nothing opened? Use "Copy the text" and send it to ${to}.`;
    });
    f.querySelector('.copy').addEventListener('click', async () => {
      if (!f.reportValidity()) return;
      const m = text();
      try { await navigator.clipboard.writeText(`${m.subject}\n\n${m.body}`); msg.textContent = `Copied. Paste it into an email to ${to}.`; }
      catch { msg.textContent = `Copying didn't work here. Please email ${to} directly.`; }
    });
  }
})();
