// Indie Games Watch website: the trailer player, the cards, the weeks and categories, and the click-to-load YouTube video.
// The trailers play straight from Steam. Nothing is asked from Steam's video servers before the visitor starts a trailer.
(() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const icon = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
    s.setAttribute('viewBox', '0 0 36 36'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
  const PLAY = 'M13 9v18l15-9z';
  const button = (cls, text, does) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', does); return b; };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const storeOf = g => `https://store.steampowered.com/app/${g.app}/`;
  const memory = { get: k => { try { return sessionStorage[k]; } catch { return null; } }, set: (k, v) => { try { sessionStorage[k] = v; } catch { /* private window */ } } };

  /* ---- latest video: YouTube is contacted only after the click ---- */
  document.querySelectorAll('.stage.yt').forEach(s => s.querySelector('.go').addEventListener('click', () => {
    const f = el('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${s.dataset.video}?autoplay=1&rel=0`;
    f.title = s.dataset.title; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    s.replaceChildren(f); f.focus();
  }));

  const root = document.querySelector('.watch');
  if (!root) return;
  const $ = q => root.querySelector(q);
  const data = JSON.parse($('script[type="application/json"]').textContent);
  const player = $('.player'), video = $('video'), over = $('.over'), poster = $('.poster'), back = $('.back'), grid = $('.grid'), say = $('.say'),
        more = $('.more button'), prev = $('.prev'), next = $('.next'), auto = $('.auto'), search = $('.search'), demos = $('.demos'), weekPick = $('.week');
  const PAGE = 24, WAIT = 25000;
  let all = [], list = [], shown = 0, now = null, turn = 0, hls = null, timer = 0;

  /* ---- playing ---- */
  // Safari (and every browser on an iPhone) plays these streams by itself; the others need hls.js, fetched on the first play.
  const own = /apple/i.test(navigator.vendor) && video.canPlayType('application/vnd.apple.mpegurl') !== '';
  let library = null;
  const getLibrary = () => library ||= new Promise((ok, no) => {
    const s = el('script'); s.src = root.dataset.hls; s.onload = () => ok(window.Hls); s.onerror = () => { library = null; s.remove(); no(new Error('player')); };
    document.head.append(s);
  });

  function stop() {
    turn++; clearTimeout(timer);
    if (hls) { hls.destroy(); hls = null; }
    video.pause();
    if (video.hasAttribute('src')) { video.removeAttribute('src'); video.load(); }
    video.hidden = true;
  }
  function cover(dim, ...what) { over.className = dim ? 'over dim' : 'over'; over.replaceChildren(...what); }

  function failed(g) {
    stop(); leaveFullscreen();
    const steam = el('a', 'btn', 'Watch it on Steam'); steam.href = storeOf(g); steam.target = '_blank'; steam.rel = 'noopener';
    const row = el('div', 'row'); row.append(steam, button('btn quiet', 'Try again', () => play(g)));
    cover(true, el('b', '', 'This trailer doesn\'t want to play here'), el('p', '', 'It may have moved, or the connection is having a moment. The Steam page has it too.'), row);
  }

  async function play(g) {
    stop();
    const mine = turn, old = () => mine !== turn;
    cover(false, el('p', 'badge mature', 'Loading…'));
    video.hidden = false;
    timer = setTimeout(() => { if (!old() && video.readyState < 2) failed(g); }, WAIT);
    const start = () => video.play().catch(() => { /* the browser wants a click on the player's own play button */ });
    if (own) { video.src = g.hls; start(); return; }
    let Hls;
    try { Hls = await getLibrary(); } catch { if (!old()) failed(g); return; }
    if (old()) return;
    if (!Hls || !Hls.isSupported()) {
      if (video.canPlayType('application/vnd.apple.mpegurl')) { video.src = g.hls; start(); } else failed(g);
      return;
    }
    let mended = false;
    const h = hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 20, backBufferLength: 30 });
    h.on(Hls.Events.ERROR, (_, e) => {
      if (old() || !e.fatal) return;
      if (e.type === Hls.ErrorTypes.MEDIA_ERROR && !mended) { mended = true; h.recoverMediaError(); start(); } else failed(g);
    });
    h.loadSource(g.hls); h.attachMedia(video); start();
  }
  video.addEventListener('loadeddata', () => { clearTimeout(timer); if (!video.hidden) cover(false); });
  video.addEventListener('error', () => { if (now && !hls && video.hasAttribute('src')) failed(now); });
  video.addEventListener('ended', () => { const n = beside(1); if (auto.checked && n) choose(n, true); });

  function leaveFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (video.webkitDisplayingFullscreen) video.webkitExitFullscreen();
  }
  function askFirst(g) {
    leaveFullscreen();
    const again = el('label', 'check'), box = el('input'); box.type = 'checkbox'; again.append(box, ' Don\'t ask again on this visit');
    const go = button('btn', 'Play it', () => { if (box.checked) memory.set('igwMature', '1'); play(g); video.focus({ preventScroll: true }); });
    cover(true, el('b', '', 'This one is for grown-ups'), el('p', '', 'This game is marked as mature on Steam. The trailer may show violence or blood.'), go, again);
    return go;
  }

  /* ---- which trailer: the player's text, and the marked card ---- */
  const beside = d => { const i = list.indexOf(now); return i < 0 ? (d > 0 ? list[0] : null) : list[i + d]; };
  const badges = g => { const b = el('div', 'badges'); if (g.demo) b.append(el('span', 'badge', 'Free demo')); if (g.mature) b.append(el('span', 'badge mature', 'Mature')); return b; };
  const wishText = g => g.out ? 'See it on Steam' : 'Wishlist on Steam';

  function mark() {
    grid.querySelectorAll('.card').forEach((c, i) => {
      const on = list[i] === now; c.classList.toggle('on', on);
      if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
    });
    prev.disabled = !beside(-1); next.disabled = !beside(1);
    $('.tolist').hidden = !!data.items || !list.includes(now);
  }

  function choose(g, start, focus) {
    stop(); now = g;
    $('.info .badges').replaceWith(badges(g));
    $('.info .game').textContent = g.game;
    $('.info .by').textContent = g.studio ? `by ${g.studio}` : '';
    $('.info .what').textContent = g.trailer === g.game ? '' : g.trailer;
    $('.info .when').textContent = (g.out ? 'Out since ' : 'Release: ') + g.release;
    $('.info .wish').href = storeOf(g); $('.info .wish span').textContent = wishText(g);
    poster.hidden = false; poster.src = g.still || g.image; back.style.backgroundImage = `url("${encodeURI(g.image)}")`;
    mark();
    if (start && (!g.mature || memory.get('igwMature'))) { play(g); if (focus) video.focus({ preventScroll: true }); return; }
    if (start) { const b = askFirst(g); if (focus) b.focus({ preventScroll: true }); return; }
    const go = button('go', '', () => choose(g, true, true)); go.setAttribute('aria-label', `Play the trailer of ${g.game}`); go.append(icon(PLAY));
    cover(false, go);
  }
  poster.addEventListener('error', () => { poster.hidden = true; });
  prev.addEventListener('click', () => { const g = beside(-1); if (g) choose(g, true); });
  next.addEventListener('click', () => { const g = beside(1); if (g) choose(g, true); });
  auto.checked = memory.get('igwAuto') !== '0';
  auto.addEventListener('change', () => memory.set('igwAuto', auto.checked ? '1' : '0'));

  /* ---- cards ---- */
  function card(g) {
    const c = el('article', 'card'), b = button('start', null, () => { choose(g, true, true); player.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); });
    b.setAttribute('aria-label', `Play the trailer of ${g.game}${g.demo ? ', free demo' : ''}${g.mature ? ', mature' : ''}`);
    const img = el('img'); img.loading = 'lazy'; img.decoding = 'async'; img.alt = ''; img.width = 460; img.height = 215;
    img.addEventListener('error', () => { img.style.visibility = 'hidden'; }); img.src = g.image;
    const sign = el('span', 'sign'); sign.append(icon(PLAY)); b.append(img, badges(g), sign);
    const body = el('div', 'body'), foot = el('div', 'foot'), when = el('span', 'when'), wish = el('a', 'wish', wishText(g));
    when.append(el('small', '', g.out ? 'Out since' : 'Release'), g.release);
    wish.href = storeOf(g); wish.target = '_blank'; wish.rel = 'noopener'; wish.setAttribute('aria-label', `${wishText(g)}: ${g.game}`);
    const what = el('p', 'what', g.trailer); what.title = g.trailer;
    foot.append(when, wish); body.append(el('h3', '', g.game), el('p', 'by', g.studio ? `by ${g.studio}` : '\u00a0'), what, foot);
    c.append(b, body); return c;
  }
  function showMore(upTo) {
    const from = shown; shown = Math.min(list.length, upTo);
    grid.append(...list.slice(from, shown).map(card));
    more.hidden = shown >= list.length; mark();
    return grid.children[from];
  }
  more.addEventListener('click', () => { const first = showMore(shown + PAGE); if (first) first.querySelector('.start').focus({ preventScroll: true }); });
  $('.tolist').addEventListener('click', () => {
    const i = list.indexOf(now); if (i < 0) return;
    if (i >= shown) showMore(i + PAGE);
    const c = grid.children[i]; c.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); c.querySelector('.start').focus({ preventScroll: true });
  });

  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function filter() {
    const q = search ? plain(search.value.trim()) : '', d = demos && demos.checked;
    list = all.filter(g => (!d || g.demo) && (!q || plain(`${g.game} ${g.studio}`).includes(q)));
    grid.replaceChildren(); shown = 0; showMore(PAGE);
    say.textContent = list.length ? '' : 'Nothing found. Try another word or category.';
    if (list.length && (!now || (video.hidden && !list.includes(now)))) choose(list[0], false);
  }
  function fill(items) { all = items; now = null; player.hidden = !items.length; filter(); }

  addEventListener('igw:swipe', () => { video.pause(); if (now) choose(now, false); });   // the swipe mode opens: silence here

  if (data.items) { fill(data.items); return; }

  /* ---- weeks and categories: each pair has its own address and its own small list, fetched when it is chosen ---- */
  const chips = [...root.querySelectorAll('.chips a')], lists = {};
  let asked = 0;
  const pick = (a, id) => a.find(x => x.id === id) || a[0];
  const place = () => { const p = new URLSearchParams(location.search); return [pick(data.weeks, p.get('week')).id, pick(data.cats, p.get('cat')).id]; };
  const address = (w, c) => `?week=${w}&cat=${c}`;
  let week, cat;

  async function open(w, c) {
    const mine = ++asked;
    week = w; cat = c; weekPick.value = w;
    const swipe = document.querySelector('.swipe-open'); if (swipe) swipe.href = `../swipe/?cat=${c}`;
    chips.forEach(a => { a.href = address(w, a.dataset.cat);
      if (a.dataset.cat === c) { a.setAttribute('aria-current', 'page'); if (a.parentNode.scrollWidth > a.parentNode.clientWidth) a.parentNode.scrollLeft = a.offsetLeft - 40; } else a.removeAttribute('aria-current'); });
    document.title = `${pick(data.cats, c).name} trailers, ${pick(data.weeks, w).name} | Indie Games Watch`;
    stop(); player.hidden = true; grid.replaceChildren(); more.hidden = true; say.textContent = 'Getting the list…';
    try {
      const key = `${w}-${c}`;
      if (!lists[key]) { const r = await fetch(`data/${key}.json`); if (!r.ok) throw new Error(r.status); lists[key] = await r.json(); }
      if (mine === asked) fill(lists[key]);
    } catch {
      if (mine === asked) say.replaceChildren('The list didn\'t load. ', button('link', 'Try again', () => open(w, c)));
    }
  }
  function go(w, c) {
    if (w === week && c === cat) return;
    history.pushState(null, '', address(w, c)); search.value = ''; open(w, c);
  }
  weekPick.addEventListener('change', () => go(weekPick.value, cat));
  chips.forEach(a => a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(week, a.dataset.cat); }));
  search.addEventListener('input', filter); demos.addEventListener('change', filter);
  addEventListener('popstate', () => { if (/\/swipe\/$/.test(location.pathname)) return; const [w, c] = place(); if (w !== week || c !== cat) open(w, c); });
  const first = place();
  history.replaceState(null, '', address(...first)); open(...first);
})();
