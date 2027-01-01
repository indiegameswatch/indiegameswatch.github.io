// The front page: four picks take turns on the stage; the other picks wake up under the mouse, or in the middle of a phone's screen.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, TURN = 7000;
  const play = v => { if (!calm) { const p = v.play(); if (p) p.catch(() => {}); } };

  const show = document.querySelector('.show');
  if (show) {
    const slides = [...show.querySelectorAll('.scene')], pads = [...show.querySelectorAll('.pad')], hold = show.querySelector('.hold');
    let at = 0, run = 0, last = 0, held = calm, seen = true;
    const bar = k => { pads[at].lastElementChild.style.transform = `scaleX(${k})`; };
    function go(n) {
      bar(0); slides[at].classList.remove('on'); slides[at].inert = true; pads[at].removeAttribute('aria-current');
      const old = slides[at].querySelector('video'); setTimeout(() => { if (!old.closest('.on')) old.pause(); }, 750);
      at = (n + slides.length) % slides.length; run = 0;
      slides[at].classList.add('on'); slides[at].inert = false; pads[at].setAttribute('aria-current', 'true');
      const v = slides[at].querySelector('video'); v.currentTime = 0; if (!held) play(v);
      slides[(at + 1) % slides.length].querySelector('video').preload = 'auto';
    }
    function tick(now) {
      const d = Math.min(now - last, 100); last = now;
      if (!held && seen && !document.hidden && !show.querySelector('.say2:focus-within')) { run += d; if (run >= TURN) go(at + 1); bar(Math.min(1, run / TURN)); }
      requestAnimationFrame(tick);
    }
    const sign = () => { hold.classList.toggle('off', held); hold.setAttribute('aria-label', held ? 'Play the moving pictures' : 'Pause the moving pictures'); };
    hold.onclick = () => { held = !held; const v = slides[at].querySelector('video'); held ? v.pause() : v.play().catch(() => {}); sign(); };
    pads.forEach((p, n) => p.onclick = () => { if (n !== at) go(n); });
    let x0 = null;                                           // a swipe to the side on a phone
    show.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    show.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 50) go(at + (d < 0 ? 1 : -1)); }, { passive: true });
    new IntersectionObserver(es => { seen = es[0].isIntersecting; const v = slides[at].querySelector('video'); seen && !held ? play(v) : v.pause(); }, { threshold: .15 }).observe(show);
    sign(); if (!calm) requestAnimationFrame(t => { last = t; tick(t); });
  }

  const live = [...document.querySelectorAll('.wake')];
  if (matchMedia('(hover: hover)').matches) live.forEach(c => {
    const v = c.querySelector('video'), on = () => play(v), off = () => v.pause();
    c.addEventListener('pointerenter', on); c.addEventListener('pointerleave', off); c.addEventListener('focusin', on); c.addEventListener('focusout', off);
  });
  else { const o = new IntersectionObserver(es => es.forEach(e => { const v = e.target.querySelector('video'); e.isIntersecting ? play(v) : v.pause(); }), { rootMargin: '-30% 0px -30% 0px' }); live.forEach(c => o.observe(c)); }

  /* ---- the Top 10s: one button per list ---- */
  const tabs = [...document.querySelectorAll('.tabs button')];
  tabs.forEach(b => b.addEventListener('click', () => tabs.forEach(x => { const on = x === b, l = document.getElementById(`top-${x.dataset.top}`); x.setAttribute('aria-pressed', on); l.hidden = !on; if (!on) l.querySelectorAll('video').forEach(v => v.pause());
    if (on) { const h = document.querySelector('#top10 .hl'); h.querySelector('.swipe-me').href = `swipe/?cat=mix&start=${x.dataset.start}&top=${x.dataset.top}`; h.querySelector('h2 a').href = `top10/?cat=${x.dataset.top}`; } })));

  /* ---- a Top 10 poster comes alive under the mouse: the trailer fades in over the picture, and out again ---- */
  if (matchMedia('(hover: hover)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelectorAll('.rank:has(video)').forEach(r => {
    const v = r.querySelector('video'); let t = 0;
    r.addEventListener('pointerenter', () => { t = setTimeout(() => { v.currentTime = 0; v.play().catch(() => {}); }, 350); });
    r.addEventListener('pointerleave', () => { clearTimeout(t); r.classList.remove('mv'); setTimeout(() => { if (!r.classList.contains('mv')) v.pause(); }, 400); });
    v.addEventListener('playing', () => { if (r.matches(':hover')) r.classList.add('mv'); });
  });
})();
