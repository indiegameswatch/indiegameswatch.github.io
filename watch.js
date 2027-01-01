// Indie Games Watch website: the trailer player, the cards, the weeks and categories, and the click-to-load YouTube video.
// The trailers play straight from Steam. Nothing is asked from Steam's video servers before the visitor starts a trailer.
(() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const icon = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
    s.setAttribute('viewBox', '0 0 36 36'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
  const PLAY = 'M13 9v18l15-9z', HEART = 'M12 20.5s-7.4-4.5-9.4-9C1.2 8.3 3.2 4.6 6.8 4.6c2.1 0 3.6 1.1 5.2 3 1.6-1.9 3.1-3 5.2-3 3.6 0 5.6 3.7 4.2 6.9-2 4.5-9.4 9-9.4 9z',
        BAG = 'M5 8h14l1 13H4zM8.500 10V7a3.500 3.500 0 0 1 7 0v3';
  const icon24 = d => { const s = icon(d); s.setAttribute('viewBox', '0 0 24 24'); return s; };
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
  const player = $('.player'), video = $('video'), over = $('.over'), poster = $('.poster'), back = $('.back'), grid = $('.grid, .lines'), say = $('.say'),
        more = $('.more button'), prev = $('.prev'), next = $('.next'), auto = $('.auto'), search = $('.search'), showing = $('.showing'), sort = $('.sort'), weekPick = $('.week');
  const PAGE = 24, WAIT = 25000;
  const quiet = !data.items;      // the list pages: rows, and the player beside them (on a small screen it opens under the row)
  const wide = matchMedia('(min-width:1001px)'), picked = f => f ? f.querySelector(':checked').value : '';
  let group = '', all = [], list = [], shown = 0, now = null, turn = 0, hls = null, timer = 0;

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
  const rows = () => [...grid.querySelectorAll('.card, .gl')];
  function goHome() { if (player.parentNode === grid) { stop(); say.before(player); if (!wide.matches) { player.hidden = true; now = null; } } }   // before the rows are made anew
  function settle(g) {                                     // wide: in its own column; small: right under its row
    if (wide.matches) { if (player.parentNode === grid) say.before(player); return; }
    const r = rows()[list.indexOf(g)]; if (r && r.nextElementSibling !== player) r.after(player);
  }
  if (quiet) wide.addEventListener('change', () => { if (wide.matches) { goHome(); if (list.length) choose(now && list.includes(now) ? now : list[0], false); } else { stop(); player.hidden = true; now = null; mark(); } });
  const beside = d => { const i = list.indexOf(now); return i < 0 ? (d > 0 ? list[0] : null) : list[i + d]; };
  const badges = g => { const b = el('div', 'badges'); if (g.demo) b.append(el('span', 'badge', 'Free demo')); if (g.mature) b.append(el('span', 'badge mature', 'Mature')); return b; };
  const whenText = g => g.note ? `${g.note} ${g.release}` : g.out ? `Out since ${g.release}` : /\d/.test(g.release) ? `Out ${g.release}` : g.release;
  const wishText = g => g.out ? 'See it on Steam' : 'Wishlist on Steam';

  function mark() {
    rows().forEach((c, i) => {
      const on = list[i] === now; c.classList.toggle('on', on);
      if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
    });
    prev.disabled = !beside(-1); next.disabled = !beside(1);
    $('.tolist').hidden = !!data.items || !list.includes(now);
    const i = list.indexOf(now), after = i < 0 ? [] : list.slice(i + 1, i + 4);      // the next three, in the player's corner
    $('.upnext').hidden = !after.length;
    $('.line3').replaceChildren(...after.map(g => {
      const b = button('', null, () => choose(g, true, true)), pic = el('img'), t = el('span');
      pic.alt = ''; pic.width = 460; pic.height = 215; pic.loading = 'lazy'; pic.src = g.image; t.append(el('b', '', g.game), el('small', '', whenText(g)));
      b.setAttribute('aria-label', `Play the trailer of ${g.game}`); b.append(pic, t); return b;
    }));
  }

  function choose(g, start, focus) {
    stop(); now = g; if (start || wide.matches) player.hidden = false;
    if (quiet) settle(g);
    $('.info .badges').replaceWith(badges(g));
    $('.info .game').textContent = g.game;
    $('.info .by').textContent = g.studio ? `by ${g.studio}` : '';
    $('.info .when').textContent = whenText(g);
    $('.info .wish').href = storeOf(g); $('.info .wish span').textContent = wishText(g);
    if (quiet) {
      $('.about').textContent = g.about || ''; $('.tagline').replaceChildren(...(g.tags || []).map(t => el('span', '', t)));
      $('.more-facts').replaceChildren(...[['Studio', g.studio.replace(/;\s*/g, ', ')], [g.note || (g.out ? 'Out since' : 'Release'), g.release], ['Players', g.play], ['Reviews', g.rev]].filter(f => f[1]).map(([k, v]) => { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); return d; }));
      $('.by').textContent = g.say ? `\u201C${g.say}\u201D` : '';
    }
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
  function line(g) {
    const c = el('article', 'gl'), hit = button('hit', null, () => {
      if (now === g && !player.hidden && !wide.matches) { stop(); player.hidden = true; now = null; mark(); return; }     // small screen: a second tap closes it
      choose(g, true); if (!wide.matches) c.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    });
    hit.setAttribute('aria-label', `Play the trailer of ${g.game}${g.demo ? ', free demo' : ''}${g.mature ? ', mature' : ''}`);
    const img = el('img'), th = el('span', 'th'), sign = el('span', 'sign'), tx = el('div', 'tx2'), mt = el('p', 'mt'), wish = el('a', 'wish');
    /* the wide picture without the game's logo, as the name stands on it; if it is missing, a scene or the cover */
    const pics = [g.art, g.still, g.image].filter(Boolean);
    img.loading = 'lazy'; img.decoding = 'async'; img.alt = ''; img.width = 1920; img.height = 620; img.src = pics.shift();
    img.addEventListener('error', () => { if (pics.length) img.src = pics.shift(); else img.style.visibility = 'hidden'; });
    sign.append(icon(PLAY)); th.append(img, sign);
    mt.append(el('b', '', whenText(g)), ...(g.demo ? [el('i', 'dm', 'Free demo')] : []), ...(g.mature ? [el('i', '', 'Mature')] : []));
    tx.append(el('h3', '', g.game), mt);
    wish.href = storeOf(g); wish.target = '_blank'; wish.rel = 'noopener'; wish.title = wishText(g); wish.setAttribute('aria-label', `${wishText(g)}: ${g.game}`); wish.append(icon24(g.out ? BAG : HEART));
    c.append(hit, ...(g.n ? [el('b', 'rk', g.n)] : []), th, tx, wish); return c;
  }
  function card(g) {
    const c = el('article', 'card'), b = button('start', null, () => { choose(g, true, true); player.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); });
    b.setAttribute('aria-label', `Play the trailer of ${g.game}${g.demo ? ', free demo' : ''}${g.mature ? ', mature' : ''}`);
    const img = el('img'); img.loading = 'lazy'; img.decoding = 'async'; img.alt = ''; img.width = 460; img.height = 215;
    img.addEventListener('error', () => { img.style.visibility = 'hidden'; }); img.src = g.image;
    const sign = el('span', 'sign'); sign.append(icon(PLAY)); b.append(img, sign);
    const body = el('div', 'body'), name = el('div'), wish = el('a', 'wish');
    wish.href = storeOf(g); wish.target = '_blank'; wish.rel = 'noopener'; wish.title = wishText(g); wish.setAttribute('aria-label', `${wishText(g)}: ${g.game}`);
    wish.append(icon24(g.out ? BAG : HEART)); name.append(el('h3', '', g.game), el('p', 'when', whenText(g))); if (g.say) name.append(el('p', 'said', `\u201C${g.say}\u201D`)); if (g.n) c.append(el('b', 'no', g.n)); body.append(name, wish);
    if (g.demo || g.mature) c.append(badges(g));       // hangs over the edge, so it never covers the game's own logo
    c.append(b, body); return c;
  }
  function showMore(upTo) {
    const from = shown; shown = Math.min(list.length, upTo);
    grid.append(...list.slice(from, shown).map(quiet ? line : card));
    more.hidden = shown >= list.length; mark();
    return rows()[from];
  }
  more.addEventListener('click', () => { const first = showMore(shown + PAGE); if (first) first.querySelector('.start, .hit').focus({ preventScroll: true }); });
  $('.tolist').addEventListener('click', () => {
    const i = list.indexOf(now); if (i < 0) return;
    if (i >= shown) showMore(i + PAGE);
    const c = rows()[i]; c.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); c.querySelector('.start, .hit').focus({ preventScroll: true });
  });

  /* Steam's words for a release, as a day to sort by: a quarter or a year counts as its last day, no date at all comes last */
  const dayOf = g => {
    const r = g.release, y = (r.match(/\b20\d\d\b/) || [])[0], k = r.match(/Q([1-4])/); if (!y) return 9e15;
    if (k) return Date.UTC(y, k[1] * 3, 0);
    if (/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(r)) return Date.parse(`${r} UTC`);
    const m = 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(r.slice(0, 3)); return r.length > 4 && m >= 0 && m % 3 === 0 ? Date.UTC(y, m / 3 + 1, 0) : Date.UTC(y, 12, 0);
  };
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function filter() {
    const q = search ? plain(search.value.trim()) : '', s = picked(showing), by = picked(sort);
    list = all.filter(g => (!group || g.group.includes(group)) && (!s || (s === 'demo' ? g.demo : g.out === (s === 'out'))) && (!q || plain(`${g.game} ${g.studio}`).includes(q)));
    if (by === 'name') list.sort((a, b) => a.game.localeCompare(b.game, 'en', { sensitivity: 'base', numeric: true }));
    if (by === 'soon') { const d = new Map(list.map(g => [g, dayOf(g)])); list.sort((a, b) => a.out - b.out || (a.out ? d.get(b) - d.get(a) : d.get(a) - d.get(b)) || 0); }
    if (quiet) {                                         // the swipe button takes exactly what is in the list now, in this order
      window.igwShown = { name: data.name || 'shown', list };
      const sw = document.querySelector('.hl .swipe-me'), plainList = !data.file && !q && !s && !by && week === data.weeks[0].id;
      if (sw && list.length) sw.href = plainList ? `../swipe/?cat=${cat}` : `../swipe/?cat=mix&start=${list[0].id}&top=${window.igwShown.name}`;
    }
    if (quiet) goHome();
    grid.replaceChildren(); shown = 0; showMore(PAGE);
    say.textContent = !list.length ? 'Nothing found. Try another word or category.' : quiet ? `${list.length} ${list.length === 1 ? 'game' : 'games'}` : ''; if (!list.length && quiet) player.hidden = true;
    if ((!quiet || wide.matches) && list.length && (!now || quiet && !list.includes(now) || (video.hidden && !list.includes(now)))) choose(list[0], false);
  }
  function fill(items) { all = items; now = null; player.hidden = !items.length || quiet && !wide.matches; filter(); }

  addEventListener('igw:swipe', () => { video.pause(); if (now) choose(now, false); });   // the swipe mode opens: silence here

  [search, showing, sort].forEach(e => e && e.addEventListener(e === search ? 'input' : 'change', filter));
  const ours = e => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

  if (data.items) { fill(data.items); return; }

  /* ---- a list behind a headline: one file, the categories only filter it ---- */
  if (data.file) {
    const keys = [...root.querySelectorAll('.chips a')], known = c => keys.some(a => a.dataset.cat === c) ? c : 'all', asks = { incremental: 'tidy' };
    const turnTo = c => { group = c === 'all' ? '' : c; keys.forEach(a => a.dataset.cat === c ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); };
    const fromAddress = () => { const c = new URLSearchParams(location.search).get('cat'); return known(asks[c] || c); };
    keys.forEach(a => a.addEventListener('click', e => { if (!ours(e)) return; e.preventDefault(); if (a.hasAttribute('aria-current')) return; history.pushState(null, '', a.href); turnTo(a.dataset.cat); filter(); }));
    addEventListener('popstate', () => { if (!/\/swipe\/$/.test(location.pathname)) { const c = fromAddress(); if ((c === 'all' ? '' : c) !== group) { turnTo(c); filter(); } } });
    const load = () => { player.hidden = true; say.textContent = 'Getting the list\u2026'; fetch(data.file).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(fill).catch(() => say.replaceChildren('The list didn\'t load. ', button('link', 'Try again', load))); };
    turnTo(fromAddress()); load(); return;
  }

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
    chips.forEach(a => { a.href = address(w, a.dataset.cat);
      if (a.dataset.cat === c) { a.setAttribute('aria-current', 'page'); if (a.parentNode.scrollWidth > a.parentNode.clientWidth) a.parentNode.scrollLeft = a.offsetLeft - 40; } else a.removeAttribute('aria-current'); });
    document.title = `${pick(data.cats, c).name} trailers, ${pick(data.weeks, w).name} | Indie Games Watch`;
    stop(); goHome(); player.hidden = true; grid.replaceChildren(); more.hidden = true; say.textContent = 'Getting the list…';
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
  addEventListener('popstate', () => { if (/\/swipe\/$/.test(location.pathname)) return; const [w, c] = place(); if (w !== week || c !== cat) open(w, c); });
  const first = place();
  history.replaceState(null, '', address(...first)); open(...first);
})();
