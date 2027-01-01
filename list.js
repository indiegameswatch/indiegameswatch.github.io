// Indie Games Watch website: the page with all videos. The cards are in the page; this one filters, searches and sorts them.
(() => {
  const root = document.querySelector('.reel'), $ = q => root.querySelector(q), grid = $('.lines'), cards = [...grid.children], keys = [...root.querySelectorAll('.chips a')], search = $('.search'), sort = $('.sort'), say = $('.say');
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const asked = () => { const c = new URLSearchParams(location.search).get('cat'); return keys.some(a => a.dataset.cat === c) ? c : 'all'; };
  function show() {
    const c = asked(), q = plain(search.value.trim());
    keys.forEach(a => a.dataset.cat === c ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    const list = cards.filter(x => (c === 'all' || x.dataset.kind.split(' ').includes(c)) && (!q || plain(x.dataset.name).includes(q)));
    if (sort.querySelector(':checked').value === 'name') list.sort((a, b) => a.dataset.name.localeCompare(b.dataset.name, 'en', { sensitivity: 'base', numeric: true }));
    grid.replaceChildren(...list); say.textContent = list.length ? '' : 'Nothing found. Try another word or kind.';
  }
  keys.forEach(a => a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); history.pushState(null, '', a.href); show(); }));
  addEventListener('popstate', () => { if (!/\/swipe\/$/.test(location.pathname)) show(); });
  search.addEventListener('input', show); sort.addEventListener('change', show); show();
})();
