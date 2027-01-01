// Indie Games Watch website: the full-screen swipe mode. One trailer fills the screen; the next one waits just below it.
// Two video elements take turns for the whole visit: a phone lets a page play sound only in players the visitor's tap has unlocked.
(() => {
  const info = document.getElementById('swipe-data');
  if (!info) return;
  const { weeks, cats, hls: HLS } = JSON.parse(info.textContent);
  const base = new URL('.', document.currentScript.src).href, onOwnPage = document.body.dataset.swipe === 'page';
  document.querySelectorAll('link[href]').forEach(l => { l.href = l.href; });   // full addresses: the page's own address changes below
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const NS = 'http://www.w3.org/2000/svg';
  const icon = (box, ...ds) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', box); s.setAttribute('aria-hidden', 'true');
    ds.forEach(d => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); }); return s; };
  const button = (cls, label, does, ...inside) => { const b = el('button', cls); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.append(...inside);
    b.addEventListener('click', e => { does(e); if (e.detail && ui && !ui.root.querySelector('.menu,.card-over')) ui.root.focus({ preventScroll: true }); }); return b; };
  const HEART = 'M12 20.5s-7.4-4.5-9.4-9C1.2 8.3 3.2 4.6 6.8 4.6c2.1 0 3.6 1.1 5.2 3 1.6-1.9 3.1-3 5.2-3 3.6 0 5.6 3.7 4.2 6.9-2 4.5-9.4 9-9.4 9z';
  const PLAY = 'M13 9v18l15-9z';
  const SOUND = ['M4 9.5v5h3.5L12 18.5v-13L7.500 9.500z', 'M15.500 9a4.200 4.200 0 0 1 0 6', 'M18.200 6.500a8 8 0 0 1 0 11'], MUTED = [SOUND[0], 'M16 9.500l5 5', 'M21 9.500l-5 5'];
  const SNAP = 270, SLIDE = 460,   /* a finger is followed and then snaps; a button, key or wheel shows the whole way */
    NAME_STANDS = 650, NAME_GOES = 300, REST = 3000, SLOW = 12000, SKIP = 2000;
  const keep = (box, k, v) => { try { if (v === undefined) return box()[k]; box()[k] = v; } catch { /* private window */ } };
  const local = () => localStorage, visit = () => sessionStorage;
  const storeOf = g => `https://store.steampowered.com/app/${g.app}/`;
  const nameOf = id => cats.find(c => c.id === id).name;

  let ui = null, panes, cur, spare, cat = 'mix', list = [], at = 0, week = 0, loading = null, started = false, muted = false, held = false, fails = 0, moves = 0,
      opener = null, pushed = false, wasFull = false, leftForSteam = 0, title = '', speed = 0, viewport = '';
  let restTimer, slowTimer, skipTimer, aheadTimer, toastTimer, bigOne, gliding = [], asked = 0, sliding = false, queued = 0, eat = false;

  /* ---- the streams ---- */
  const own = /apple/i.test(navigator.vendor) && el('video').canPlayType('application/vnd.apple.mpegurl') !== '';
  let library = null;
  const getLibrary = () => window.Hls ? Promise.resolve() : library ||= new Promise((ok, no) => {
    const s = el('script'); s.src = base + HLS; s.onload = ok; s.onerror = () => { library = null; s.remove(); no(new Error('player')); }; document.head.append(s);
  });

  function makePane() {
    const p = { el: el('div', 'pane'), soft: el('div', 'soft'), still: el('img'), video: el('video'), hls: null, g: null, turn: 0, on: false, broken: false };
    p.still.alt = ''; p.video.playsInline = true; p.video.setAttribute('playsinline', ''); p.video.preload = 'auto'; p.video.tabIndex = -1; p.video.disablePictureInPicture = true;
    p.still.onerror = () => { p.still.style.visibility = 'hidden'; };
    p.el.append(p.soft, p.still, p.video);
    const v = p.video, mine = f => () => { if (ui && p === cur) f(); };
    v.addEventListener('loadeddata', () => { if (p.on) p.el.classList.add('live'); });
    v.addEventListener('playing', mine(() => { clearTimeout(slowTimer); fails = 0; ui.wait.hidden = true; planAhead(); }));
    v.addEventListener('waiting', mine(() => { if (!held && started) ui.wait.hidden = false; }));
    v.addEventListener('timeupdate', mine(progress));
    v.addEventListener('ended', mine(() => { if (p.on) step(1); }));
    v.addEventListener('error', () => { if (p.on && own) trouble(p); });
    return p;
  }
  function unload(p) {
    p.turn++; p.on = p.broken = false; p.g = null;
    if (p.hls) { p.hls.destroy(); p.hls = null; }
    p.video.pause();
    if (p.video.hasAttribute('src')) { p.video.removeAttribute('src'); p.video.load(); }
    p.el.classList.remove('live');
  }
  function dress(p, g) {                                      // only the pictures; nothing from the video servers
    if (p.g === g) return;
    unload(p); p.g = g;
    p.still.style.visibility = ''; p.still.src = g.still || g.image; p.soft.style.backgroundImage = `url("${encodeURI(g.image)}")`;
  }
  async function connect(p, ahead) {
    const g = p.g, turn = ++p.turn;
    p.on = true; p.broken = false; p.video.muted = ahead || muted;
    if (own) { p.video.src = g.hls; if (ahead) p.video.load(); return; }
    try { await getLibrary(); } catch { if (turn === p.turn) trouble(p); return; }
    if (turn !== p.turn || !ui) return;
    const Hls = window.Hls;
    if (!Hls.isSupported()) { if (p.video.canPlayType('application/vnd.apple.mpegurl')) p.video.src = g.hls; else trouble(p); return; }
    let mended = false;
    const h = p.hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: ahead ? 4 : 16, maxMaxBufferLength: ahead ? 4 : 30, backBufferLength: 10, ...(speed ? { abrEwmaDefaultEstimate: speed } : {}) });
    h.on(Hls.Events.FRAG_LOADED, () => { speed = h.bandwidthEstimate || speed; });
    h.on(Hls.Events.ERROR, (_, e) => {
      if (turn !== p.turn || !e.fatal) return;
      if (e.type === Hls.ErrorTypes.MEDIA_ERROR && !mended) { mended = true; h.recoverMediaError(); if (p === cur) run(); } else trouble(p);
    });
    h.loadSource(g.hls); h.attachMedia(p.video);
    if (p === cur) run();
  }
  function trouble(p) {
    if (!ui) return;
    if (p !== cur) { const g = p.g; unload(p); dress(p, g); p.broken = true; return; }     // tried again when its turn comes
    failed();
  }
  function run() {
    if (!ui || held || !started || document.hidden || !cur.on) return;
    cur.video.muted = muted;
    cur.video.play().catch(e => {
      if (e.name !== 'NotAllowedError' || !ui) return;
      if (!muted) { setMuted(true); toast('Tap the speaker for sound'); run(); } else hold(true);
    });
  }
  const mayPlay = g => !g.mature || keep(visit, 'igwMature') === '1';

  /* ---- the current trailer ---- */
  function play() {
    clearTimeout(slowTimer); clearTimeout(skipTimer); clearTimeout(aheadTimer);
    closeCard(); held = false; ui.held.hidden = true;
    const g = cur.g;
    if (!mayPlay(g)) { unloadSpare(); ui.wait.hidden = true; askFirst(); return; }
    ui.wait.hidden = cur.el.classList.contains('live');
    if (!cur.on || cur.broken) connect(cur, false);
    else { if (cur.video.currentTime > .3) cur.video.currentTime = 0; if (cur.hls) { cur.hls.config.maxBufferLength = 16; cur.hls.config.maxMaxBufferLength = 30; } run(); }
    if (own) run();
    slowTimer = setTimeout(() => { if (ui && !held && !document.hidden && cur.video.currentTime < .05) failed(); }, SLOW);
  }
  function unloadSpare() { if (spare.on) unload(spare); }
  function planAhead() {                                      // at most one trailer ahead, and only once this one runs
    clearTimeout(aheadTimer);
    aheadTimer = setTimeout(() => {
      const g = list[at + 1];
      if (!ui || gliding.length || dragging || document.hidden || !g || spare.on || spare.broken && spare.g === g || !mayPlay(g) || navigator.connection?.saveData) return;
      if (spare.g !== g) dress(spare, g);
      connect(spare, true);
    }, 700);
  }
  function failed() {
    clearTimeout(slowTimer); clearTimeout(skipTimer); fails++;
    const g = cur.g; unload(cur); dress(cur, g); ui.wait.hidden = true;
    if (fails < 3 && list[at + 1]) {
      card('This trailer doesn\'t want to play', 'On to the next one…');
      skipTimer = setTimeout(() => { if (ui) step(1); }, SKIP);
    } else {
      const steam = el('a', 'btn', 'Watch it on Steam'); steam.href = storeOf(g); steam.target = '_blank'; steam.rel = 'noopener';
      card('The trailers don\'t want to play right now', 'Maybe the connection is having a moment.', button('btn', '', () => { fails = 0; play(); }, 'Try again'), steam);
    }
  }
  function askFirst() {
    card('This one is for grown-ups', 'This game is marked as mature on Steam. The trailer may show violence or blood. I\'ll only ask once on this visit.',
      button('btn', '', () => { keep(visit, 'igwMature', '1'); play(); ui.root.focus({ preventScroll: true }); }, 'Play it'), button('btn quiet', '', () => step(1), 'Skip this one'));
    ui.card.querySelector('.btn').focus({ preventScroll: true });
  }
  function card(head, text, ...row) {
    closeCard(); const c = ui.card = el('div', 'card-over'), r = el('div', 'row');
    c.setAttribute('role', 'status'); r.append(...row); c.append(el('b', '', head), el('p', '', text), r); ui.shade.after(c); ui.root.classList.add('asking');
  }
  function closeCard() { if (!ui.card) return; const f = ui.card.contains(document.activeElement); ui.card.remove(); ui.card = null; ui.root.classList.remove('asking'); if (f) ui.root.focus({ preventScroll: true }); }

  function hold(yes) {
    if (!started || ui.card) return;
    held = yes; ui.held.hidden = !yes;
    if (yes) { cur.video.pause(); clearTimeout(slowTimer); ui.wait.hidden = true; } else run();
    wake();
  }
  function setMuted(yes) {
    muted = yes; if (cur) cur.video.muted = yes;
    ui.sound.replaceChildren(icon('0 0 24 24', ...(yes ? MUTED : SOUND))); ui.sound.setAttribute('aria-label', yes ? 'Turn the sound on' : 'Turn the sound off');
  }
  function progress() {
    const v = cur.video, d = v.duration; if (!d || !isFinite(d) || ui.sliding) return;
    ui.line.max = d; ui.line.value = v.currentTime; paintLine();
  }
  function paintLine() {
    const s = x => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`, l = ui.line;
    l.style.setProperty('--p', `${100 * l.value / l.max}%`); l.setAttribute('aria-valuetext', `${s(l.value)} of ${s(l.max)}`);
  }

  /* ---- the words in the corners ---- */
  const hearts = () => { try { return JSON.parse(keep(local, 'igwHearts') || '[]'); } catch { return []; } };
  function heart(g) {
    const on = hearts().includes(g.app), a = ui.love;
    a.href = storeOf(g); a.classList.toggle('on', on);
    a.lastChild.textContent = g.out ? 'On Steam' : 'Wishlist';
    a.setAttribute('aria-label', `${g.out ? 'See' : 'Wishlist'} ${g.game} on Steam. ${g.out ? 'Opens' : 'You wishlist it there, on the page that opens'} in a new tab.${on ? ' You opened it before from this device.' : ''}`);
  }
  function words(g, first, later = 0) {
    ui.name.textContent = g.game;
    ui.facts.replaceChildren(el('b', '', g.note ? `${g.note} ${g.release}` : g.out ? `Out since ${g.release}` : /\d/.test(g.release) ? `Out ${g.release}` : g.release), ...(g.studio ? [el('span', '', g.studio.replace(/;\s*/g, ', '))] : []));
    const n = list[at + 1]; ui.peek.hidden = !n; if (n) { ui.peek.style.backgroundImage = `url("${encodeURI(n.image)}")`; ui.nextName.textContent = n.game; } else ui.nextName.textContent = 'More trailers';
    ui.chips.replaceChildren(...(g.demo ? [el('b', '', 'Free demo')] : []), ...(g.date ? [el('b', 'fresh', g.date)] : []), ...(g.mature ? [el('b', 'fresh', 'Mature')] : []));
    ui.prev.disabled = at === 0; ui.line.value = 0; ui.line.style.setProperty('--p', '0%');
    heart(g); ui.live.textContent = `${g.game}${g.studio ? `, by ${g.studio}` : ''}`;
    bigName(g, first, later);
  }
  function bigName(g, first, later = 0) {                                // the name lands big, then goes to its corner
    if (bigOne) bigOne();
    if (calm.matches || !mayPlay(g)) { ui.corner.style.visibility = ''; return; }
    const W = ui.root.clientWidth, H = ui.root.clientHeight, b = el('div', 'big'), i = el('i', '', first ? nameOf(cat) : 'Next trailer'), wide = [...g.game].reduce((n, c) => n + (c > '\u2e80' ? 1.8 : 1), 0);
    const size = Math.max(26, Math.min(92, W * .072, H * .15) * (wide > 40 ? .6 : wide > 22 ? .78 : 1) * (W < H ? 1.25 : 1));
    b.setAttribute('aria-hidden', 'true'); b.style.fontSize = `${size}px`; b.append(i, el('span', '', g.game)); ui.root.append(b); ui.corner.style.visibility = 'hidden';
    const home = ui.name.getBoundingClientRect(), r = ui.root.getBoundingClientRect(), k = parseFloat(getComputedStyle(ui.name).fontSize) / size, up = i.offsetHeight + size * .05;
    const x = Math.max(16, W * .031), y = Math.max(0, (H - b.offsetHeight) / 2), here = z => `translate(${x}px,${y}px) scale(${z})`;
    const total = NAME_STANDS + NAME_GOES, o = NAME_STANDS / total;
    b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, delay: later, fill: 'both' });      // the name lands when its trailer has nearly arrived
    const a = b.animate([{ transform: here(1.12), offset: 0, easing: 'ease-out' }, { transform: here(1), offset: .12 }, { transform: here(1), offset: o, easing: 'cubic-bezier(.65,0,.35,1)' },
      { transform: `translate(${home.left - r.left}px,${home.top - r.top - up * k}px) scale(${k})`, offset: 1 }], { duration: total, delay: later, fill: 'both' });
    i.animate([{ opacity: 1 }, { opacity: 1, offset: o }, { opacity: 0, offset: o + (1 - o) * .7 }, { opacity: 0 }], { duration: total, delay: later, fill: 'both' });
    const done = bigOne = () => { bigOne = null; a.onfinish = null; b.remove(); if (ui) ui.corner.style.visibility = ''; };
    a.onfinish = done;
  }
  function toast(text, ms = 3200) { clearTimeout(toastTimer); ui.toast.textContent = text; ui.toast.style.bottom = `${ui.root.clientHeight - ui.corner.offsetTop + 14}px`; toastTimer = setTimeout(() => { if (ui) ui.toast.textContent = ''; }, ms); }

  /* ---- moving on ---- */
  const place = (p, part, px = 0) => { p.el.style.transform = `translateY(calc(${part * 100}% + ${px}px))`; };
  function settle() {                                        // a new gesture does not wait for the last glide
    gliding.forEach(a => { a.onfinish = null; a.cancel(); }); gliding = []; sliding = false; queued = 0;
    if (cur) { place(cur, 0); place(spare, 1); }
  }
  function glide(p, from, to, ease, then, ms = SNAP) {
    const a = p.el.animate([{ transform: from }, { transform: to }], { duration: calm.matches ? 1 : ms, easing: ease, fill: 'both' });
    p.el.style.transform = to; gliding.push(a);
    a.onfinish = () => { gliding = gliding.filter(x => x !== a); a.cancel(); if (then) then(); };
  }
  function step(dir, px = 0) {
    if (!ui || !started) return;
    if (sliding && !px) { queued = Math.max(-3, Math.min(3, queued + dir)); gliding.forEach(a => { a.playbackRate = 2; }); return; }   // fast clicks: this slide hurries to its end, then the next one comes
    settle(); clearTimeout(skipTimer); clearTimeout(aheadTimer);
    const g = list[at + dir];
    if (!g) {
      if (dir > 0) loadMore().then(more => { if (!ui) return; if (more) step(1); else { toast('That was the last one. Pick another category?'); openMenu(); } });
      place(cur, 0); return;
    }
    if (spare.g !== g) dress(spare, g);
    const old = cur; cur = spare; spare = old; at += dir; moves++; ui.toast.textContent = '';
    // someone who looks at a third one stays a while: show once that there is a choice
    old.video.pause(); old.video.muted = true;               // one trailer is heard at a time
    const h = `translateY(calc(${-dir * 100}% + 0px))`, ease = px ? 'cubic-bezier(.2,.7,.3,1)' : 'cubic-bezier(.45,0,.2,1)', ms = px ? SNAP : SLIDE, now = cur;
    cur.el.style.zIndex = 1; old.el.style.zIndex = 0; sliding = true;
    glide(old, `translateY(calc(0% + ${px}px))`, h, ease, () => { if (spare === old && old.g !== list[at + 1]) unload(old); place(old, 1); }, ms);
    glide(cur, `translateY(calc(${dir * 100}% + ${px}px))`, 'translateY(calc(0% + 0px))', ease, () => { sliding = false; const q = queued; queued = 0; if (q) { step(Math.sign(q)); queued = q - Math.sign(q); } }, ms);
    words(g, false, px ? 0 : ms * .6); wake();
    gliding[gliding.length - 1].ready.then(() => requestAnimationFrame(() => { if (ui && cur === now && now.g === g) play(); }), () => {});   // the slide starts first, the work for the video after it
    if (at > list.length - 6) loadMore();
  }

  /* fingers and mouse */
  let dragging = null;
  function down(e) {
    if (!e.isPrimary || e.button || e.target.closest('button,a,input,.menu') || !started) return;
    if (ui.menu) { closeMenu(); return; }
    settle(); dragging = { id: e.pointerId, y: e.clientY, x: e.clientX, dy: 0, moved: false, trail: [[e.timeStamp, e.clientY]] };
    try { ui.root.setPointerCapture(e.pointerId); } catch { /* already gone */ }
  }
  function drag(e) {
    const d = dragging; if (!d || e.pointerId !== d.id) return;
    d.dy = e.clientY - d.y; d.trail.push([e.timeStamp, e.clientY]); if (d.trail.length > 6) d.trail.shift();
    if (!d.moved && Math.hypot(d.dy, e.clientX - d.x) < 9) return;
    d.moved = true;
    const dir = d.dy < 0 ? 1 : -1, g = list[at + dir];
    if (!g) { place(cur, 0, d.dy * .25); place(spare, 1); return; }
    if (spare.g !== g) dress(spare, g);
    place(cur, 0, d.dy); place(spare, dir, d.dy);
  }
  function up(e) {
    const d = dragging; if (!d || e.pointerId !== d.id) return;
    dragging = null;
    if (!d.moved) { if (e.type === 'pointerup') { if (d.slept) wake(); else hold(!held); } return; }   // a tap that only brings the buttons back does not pause
    const [t, y] = d.trail[0], v = (e.clientY - y) / Math.max(1, e.timeStamp - t), dir = d.dy < 0 ? 1 : -1, H = ui.root.clientHeight;
    if (e.type === 'pointerup' && (Math.abs(d.dy) > H * .18 || Math.abs(v) > .35 && Math.sign(v) === Math.sign(d.dy) && Math.abs(d.dy) > 24) && (list[at + dir] || dir > 0)) { step(dir, list[at + dir] ? d.dy : 0); return; }
    const back = list[at + dir] ? d.dy : d.dy * .25;
    glide(cur, `translateY(calc(0% + ${back}px))`, 'translateY(calc(0% + 0px))', 'ease-out', planAhead);
    if (list[at + dir]) glide(spare, `translateY(calc(${dir * 100}% + ${back}px))`, `translateY(calc(${dir * 100}% + 0px))`, 'ease-out', () => { place(spare, 1); });
  }
  /* wheel and trackpad: one step for one gesture, however long it rolls out */
  const wheel = { sum: 0, last: 0, size: 0, spent: false, when: 0 };
  function onWheel(e) {
    if (e.ctrlKey || e.target.closest('.menu')) return;
    e.preventDefault();
    const w = wheel, size = Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1);
    if (e.timeStamp - w.last > 160 || w.spent && size > 24 && size > w.size * 1.8 && e.timeStamp - w.when > 450) { w.sum = 0; w.spent = false; }
    w.last = e.timeStamp; w.size = w.spent ? Math.max(size, w.size * .9) : size;
    if (w.spent || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    w.sum += Math.sign(e.deltaY) * size;
    if (Math.abs(w.sum) > 24) { w.spent = true; w.when = e.timeStamp; w.size = size; step(Math.sign(w.sum)); }
  }
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key, onControl = e.target.closest('button,a');
    if (k === 'Tab') { trap(e); wake(); return; }
    if (k === 'Escape') { e.preventDefault(); if (ui.menu) closeMenu(true); else close(); return; }
    if (ui.menu && (k === 'ArrowDown' || k === 'ArrowUp')) { e.preventDefault(); const b = [...ui.menu.children], i = b.indexOf(document.activeElement); b[(i + (k === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); return; }
    const does = { ArrowDown: () => step(1), PageDown: () => step(1), ArrowUp: () => step(-1), PageUp: () => step(-1), m: () => setMuted(!muted), M: () => setMuted(!muted),
      ArrowRight: () => seek(5), ArrowLeft: () => seek(-5), ' ': onControl ? null : () => hold(!held) }[k];
    if (!does) return;
    e.preventDefault(); wake(); if (!started) { if (k === ' ') begin(); return; }
    if (e.repeat && k !== 'ArrowLeft' && k !== 'ArrowRight') return;
    does();
  }
  function seek(s) { const v = cur.video; if (v.duration) { v.currentTime = Math.max(0, Math.min(v.duration - .2, v.currentTime + s)); } }
  function trap(e) {
    const f = [...ui.root.querySelectorAll('button,a[href],input')].filter(x => !x.disabled && x.offsetParent), i = f.indexOf(document.activeElement);
    if (!f.length) return;
    e.preventDefault(); f[i < 0 ? (e.shiftKey ? f.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();   // every step by hand: Safari's own Tab skips buttons
  }
  function wake() {
    if (!ui) return;
    ui.root.classList.remove('idle'); clearTimeout(restTimer);
    restTimer = setTimeout(() => { if (ui && started && !held && !ui.menu && !ui.card && !ui.sliding) ui.root.classList.add('idle'); }, REST);   /* then the trailer has the screen to itself, until a click */
  }

  /* ---- categories and lists: newest week first, the older one follows when it is needed ---- */
  const lists = {};
  const fetchList = n => lists[n] ||= fetch(`${base}trailers/data/${n}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { delete lists[n]; throw e; });
  function loadMore() {
    if (loading) return loading;
    const c = cat; if (c === 'mix' || week + 1 >= weeks.length) return Promise.resolve(false);
    return loading = fetchList(`${weeks[week + 1]}-${c}`).then(l => { if (c !== cat || !ui) return false; week++; list = list.concat(l); return true; }).catch(() => false).finally(() => { loading = null; });
  }
  /* start=<trailer>: that one first, then the other picks of the front page, then everything new */
  let first = '', topOf = '';                                  /* top=horror: that Top 10 in its order */
  const startWith = (l, top) => { const i = top.find(g => g.id === first) || l.find(g => g.id === first); if (!i) return l; const seen = new Set(); return [i, ...top.filter(g => g.pick && (topOf || !g.mature)), ...l].filter(g => !seen.has(g.app) && seen.add(g.app)); };
  async function choose(c) {
    if (c !== 'mix') first = topOf = '';
    cat = c; const box = ui, mine = ++asked; loading = null; week = 0; fails = 0; at = 0; list = [];
    settle(); clearTimeout(skipTimer); clearTimeout(slowTimer); clearTimeout(aheadTimer); if (bigOne) bigOne(); panes.forEach(unload); closeCard();
    ui.cat.firstChild.textContent = nameOf(c); ui.cat.setAttribute('aria-label', `Category: ${nameOf(c)}. Choose another`);
    document.title = `${c === 'mix' ? 'Swipe through trailers' : `${nameOf(c)} trailers, swipe`} | Indie Games Watch`;
    history.replaceState(history.state, '', `${base}swipe/?cat=${c}${first ? `&start=${first}` : ''}${first && topOf ? `&top=${topOf}` : ''}`);
    if (started) ui.wait.hidden = false;
    let l;
    try { l = await fetchList(c === 'mix' ? 'mix' : `${weeks[0]}-${c}`); if (first) l = startWith(l, topOf && window.igwShown && igwShown.name === topOf ? igwShown.list.map(g => ({ ...g, pick: true })) : await fetchList(topOf ? `top-${topOf}` : 'start').catch(() => [])); } catch { l = null; }
    if (ui !== box || mine !== asked) return;
    ui.wait.hidden = true;
    if (!l || !l.length) { ui.root.classList.remove('asleep'); card('The list didn\'t load', 'Maybe the connection is having a moment.', button('btn', '', () => { started = true; choose(c); }, 'Try again')); return; }
    list = l; dress(cur, l[0]);
    if (started) { words(l[0], true); play(); }
  }
  function openMenu() {
    if (ui.menu) { closeMenu(); return; }
    const m = ui.menu = el('div', 'menu'); m.setAttribute('role', 'group'); m.setAttribute('aria-label', 'Categories');
    cats.forEach(c => { const b = button('', '', () => { closeMenu(true); first = topOf = ''; choose(c.id); }, c.name); if (c.id === cat) b.setAttribute('aria-current', 'true'); m.append(b); });
    m.style.left = `${ui.cat.offsetLeft}px`; ui.tl.append(m); ui.cat.setAttribute('aria-expanded', 'true'); (m.querySelector('[aria-current]') || m.firstChild).focus({ preventScroll: true }); wake();
  }
  function closeMenu(focus) { if (!ui.menu) return; ui.menu.remove(); ui.menu = null; ui.cat.setAttribute('aria-expanded', 'false'); if (focus) ui.cat.focus({ preventScroll: true }); wake(); }

  /* ---- opening and closing ---- */
  function build() {
    const root = el('div', 'swipe asleep'), tl = el('div', 'hud tl fades'), word = el('div', 'word'), tr = el('div', 'hud tr fades'), corner = el('div', 'hud bl fades'), lineBox = el('div', 'hud line fades'), ud = el('div', 'hud updown fades');
    root.tabIndex = -1; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Swipe through trailers');
    word.setAttribute('aria-label', 'Indie Games Watch'); word.setAttribute('role', 'img');
    [['I', 'NDIE '], ['G', 'AMES '], ['W', 'ATCH']].forEach(([a, b]) => word.append(el('i', '', a), b));
    ui = { root, tl, corner, shade: el('div', 'shade fades'), name: el('h2', 'name'), facts: el('p', 'facts'), chips: el('div', 'chipsrow'), peek: el('span', 'peek'), nextName: el('b'), toast: el('div', 'toast'), wait: el('div', 'wait'), held: el('div', 'held'), live: el('div', 'sr'), menu: null, card: null, sliding: false };
    ui.toast.setAttribute('role', 'status'); ui.live.setAttribute('aria-live', 'polite'); ui.wait.hidden = ui.held.hidden = true; ui.held.append(icon('0 0 36 36', PLAY));
    ui.cat = button('pickcat', '', openMenu, el('span', '', ''), icon('0 0 16 16', 'M3 6l5 5 5-5')); ui.cat.setAttribute('aria-expanded', 'false');
    ui.sound = button('round sound', '', () => { setMuted(!muted); if (!muted) run(); });
    ui.love = el('a', 'love'); ui.love.target = '_blank'; ui.love.rel = 'noopener'; ui.love.append(icon('0 0 24 24', HEART), el('span'));
    ui.love.addEventListener('click', () => { const g = cur.g, h = hearts(); leftForSteam = Date.now(); if (!h.includes(g.app)) keep(local, 'igwHearts', JSON.stringify([...h, g.app].slice(-2000)));
      heart(g); if (!g.out) toast('Press the wishlist button on Steam. The heart here is only your reminder.', 6000); });
    ui.prev = button('round', 'Previous trailer', () => step(-1), icon('0 0 24 24', 'M6 15l6-6 6 6')); ui.next = button('round', 'Next trailer', () => step(1), icon('0 0 24 24', 'M6 9l6 6 6-6'));
    const l = ui.line = el('input'); l.type = 'range'; l.min = 0; l.max = 1; l.step = 'any'; l.value = 0; l.setAttribute('aria-label', 'Position in the trailer');
    l.addEventListener('pointerdown', () => { ui.sliding = true; wake(); });
    l.addEventListener('input', () => { paintLine(); if (cur.video.duration) cur.video.currentTime = Math.min(+l.value, cur.video.duration - .2); });
    ['change', 'pointerup', 'pointercancel'].forEach(t => l.addEventListener(t, () => { if (!ui) return; ui.sliding = false; ui.root.focus({ preventScroll: true }); wake(); }));
    lineBox.append(l); ud.append(ui.prev, ui.next); corner.append(ui.chips, ui.name, ui.facts); ui.wait.append(...['M12 4v16M4 12h16', 'M7 4v16l13-8z', 'M12 4a8 8 0 1 0 .01 0z'].map(d => icon('0 0 24 24', d)));
    const nx = el('span', 'nx'); nx.append(el('small', '', 'Next'), ui.nextName); ui.next.classList.add('nextup'); ui.next.prepend(ui.peek, nx); tl.append(word, ui.cat);
    tr.append(ui.sound, button('round shut', 'Close', () => close(), icon('0 0 24 24', 'M6 6l12 12M18 6L6 18')));
    const br = el('div', 'hud br fades'); br.append(ui.love);
    panes = [makePane(), makePane()]; [cur, spare] = panes; place(spare, 1);
    const stack = el('div', 'stack'); stack.append(...panes.map(p => p.el));
    root.append(stack, ui.shade, ui.held, ui.wait, corner, br, lineBox, ud, tl, tr, ui.toast, ui.live);
    root.addEventListener('pointerdown', e => { const slept = eat = ui.root.classList.contains('idle'); if (e.pointerType === 'mouse' || !slept) wake(); down(e); if (dragging) dragging.slept = slept; }); root.addEventListener('pointermove', drag); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
    root.addEventListener('click', e => { if (eat && e.detail) { e.preventDefault(); e.stopPropagation(); } eat = false; }, true);   /* the click that brings the buttons back presses none of them */
    root.addEventListener('wheel', onWheel, { passive: false }); root.addEventListener('keydown', onKey); root.addEventListener('focusin', wake);
    return root;
  }
  // iPhones have no full screen for pages, and on an iPad the pull-down that means "previous" here would leave it: there the page itself fills the screen
  function fullScreen() { const d = document.documentElement; if (d.requestFullscreen && !(own && navigator.maxTouchPoints > 1)) d.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (ui) wasFull = true; else document.exitFullscreen(); }).catch(() => {}); }

  function open(c, tapped, start, top) {
    if (ui) return;
    first = /^\d+$/.test(start || '') ? start : ''; topOf = /^[a-z]+$/.test(top || '') ? top : '';
    opener = document.activeElement; title = document.title; started = held = muted = false; leftForSteam = moves = 0; wasFull = false;
    dispatchEvent(new Event('igw:swipe'));
    const root = build(), m = document.querySelector('meta[name=viewport]'); viewport = m.content; if (!viewport.includes('viewport-fit')) m.content += ',viewport-fit=cover';
    [...document.body.children].forEach(x => { if (!x.inert) { x.inert = true; x.dataset.swipeInert = ''; } });
    document.body.append(root); document.documentElement.classList.add('swiping'); setMuted(false);
    cat = cats.some(x => x.id === c) ? c : 'mix';
    if (tapped) begin();
    else {
      const b = button('begin', 'Play the trailers', begin, icon('0 0 36 36', PLAY));
      choose(cat); card('Swipe through trailers', `New indie game trailers, full screen, one after another. ${matchMedia('(hover:hover) and (pointer:fine)').matches ? 'Scroll or press the down arrow' : 'Swipe up'} for the next one.`, b); ui.card.querySelector('p').after(b); b.focus({ preventScroll: true }); return;
    }
    root.focus({ preventScroll: true });
  }
  function begin() {                                          // runs inside the visitor's tap: unlock both players, then full screen
    started = true; panes.forEach(({ video: v }) => { v.play().catch(() => {}); v.pause(); });
    fullScreen(); ui.root.classList.remove('asleep'); closeCard(); wake();
    if (list.length && cur.g) { words(cur.g, true); play(); } else choose(cat);
    if (!keep(visit, 'igwSwiped')) { keep(visit, 'igwSwiped', '1'); setTimeout(() => { if (ui && !moves && !ui.card) toast(matchMedia('(hover:hover) and (pointer:fine)').matches ? 'Scroll for the next one. Click to bring the name and buttons back.' : 'Swipe up for the next one. Tap to bring the name and buttons back.', 4200); }, 1600); }
    ui.root.focus({ preventScroll: true });
  }
  function tearDown() {
    if (!ui) return;
    [restTimer, slowTimer, skipTimer, aheadTimer, toastTimer].forEach(clearTimeout); if (bigOne) bigOne(); settle(); panes.forEach(unload); dragging = null;
    ui.root.remove(); ui = null; panes = null; cur = spare = null; list = []; loading = null; started = false;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    document.documentElement.classList.remove('swiping'); document.querySelector('meta[name=viewport]').content = viewport; document.title = title;
    document.querySelectorAll('[data-swipe-inert]').forEach(x => { x.inert = false; delete x.dataset.swipeInert; });
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  }
  function close() {
    const c = cat; tearDown();
    if (pushed) { pushed = false; history.back(); } else location.href = c === 'mix' ? base : `${base}trailers/?cat=${c}`;
  }

  document.querySelectorAll('a[href*="swipe/?cat="]').forEach(a => a.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); const q = new URL(a.href).searchParams, c = q.get('cat'); history.pushState({ swipe: true }, '', a.href); pushed = true; open(c, true, q.get('start'), q.get('top')); opener = a;
  }));
  addEventListener('popstate', () => {
    const here = /\/swipe\/$/.test(location.pathname);
    if (here && !ui) { pushed = true; const q = new URLSearchParams(location.search); open(q.get('cat'), false, q.get('start'), q.get('top')); } else if (!here && ui) { pushed = false; tearDown(); }
  });
  document.addEventListener('visibilitychange', () => {
    if (!ui || !started) return;
    if (document.hidden) { clearTimeout(slowTimer); clearTimeout(skipTimer); cur.video.pause(); panes.forEach(p => p.hls && p.hls.stopLoad()); }
    else { panes.forEach(p => p.hls && p.hls.startLoad(-1)); if (ui.card) { if (fails && fails < 3) step(1); } else run(); }
  });
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement || !ui || !wasFull) return;
    wasFull = false;                                         // Esc leaves full screen first; going to Steam does too, but then the visitor comes back
    setTimeout(() => { if (!ui || document.hidden || Date.now() - leftForSteam < 2500) return; if (ui.menu) closeMenu(true); else close(); }, 60);
  });
  addEventListener('pagehide', () => { if (ui && panes) { cur.video.pause(); panes.forEach(p => p.hls && p.hls.stopLoad()); } });
  addEventListener('pageshow', e => { if (e.persisted && ui && started) { panes.forEach(p => p.hls && p.hls.startLoad(-1)); run(); } });

  if (onOwnPage) { const q = new URLSearchParams(location.search); open(q.get('cat') || 'mix', false, q.get('start'), q.get('top')); }
})();
