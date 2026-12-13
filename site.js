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
  const rng = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  function deco() {
    const h = document.querySelector('header'), svg = h && h.querySelector('.deco');
    if (!svg) return;
    const H = h.getBoundingClientRect(), W = H.width, HH = H.height;
    const box = e => { const r = e.getBoundingClientRect(); return { l: r.left - H.left, t: r.top - H.top, r: r.right - H.left, b: r.bottom - H.top }; };
    const keepOut = [[box(h.querySelector('.brand')), 56], [box(h.querySelector('nav.links')), 28]];
    // same proportion to the title as on the YouTube banner: banner title 84, website title (read live) -> scale = title / 84
    const title = parseFloat(getComputedStyle(h.querySelector('.hero')).fontSize) || 44;
    const S = title / 84, R = 43 * S, M = 12, step = 150 * S, rand = rng(7);
    let out = '';
    for (let row = 0, y = step / 2; y < HH; row++, y += step * .8) {
      for (let x = step / 2 + (row % 2 ? step / 2 : 0); x < W; x += step) {
        const px = x + (rand() - .5) * 30, py = y + (rand() - .5) * 22;
        const k = KEYS[Math.floor(rand() * KEYS.length)], rot = [0, -12, 12, 45][Math.floor(rand() * 4)];
        if (px - R < M || px + R > W - M || py - R < M || py + R > HH - M) continue;
        if (keepOut.some(([b, p]) => px + R > b.l - p && px - R < b.r + p && py + R > b.t - p && py - R < b.b + p)) continue;
        out += `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${rot}) scale(${S})">${SH[k]}</g>`;
      }
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${HH}`);
    svg.innerHTML = out;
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
