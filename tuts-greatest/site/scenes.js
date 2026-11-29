// Scenes tab: the exact film scenes, performances, memes and music videos a song is associated with.
(() => {
  const $ = (s) => document.querySelector(s);
  const G = () => window.GROOVE;
  const KIND_GROUP = { 'фильм': 'фильм', 'сериал': 'сериал', 'мультфильм': 'сериал', 'клип': 'клип', 'мем': 'мем',
    'ТВ-шоу': 'ТВ-шоу', 'церемония': 'ТВ-шоу', 'спорт': 'ТВ-шоу', 'реклама': 'ТВ-шоу', 'игра': 'ТВ-шоу' };
  const ICON = { 'клип': '📺', 'мем': '😂', 'спорт': '🏟', 'реклама': '📣', 'церемония': '🎤', 'ТВ-шоу': '📡' };
  let wired = false;

  function items() {
    const out = [];
    G().songs().forEach(x => (x.pop || []).forEach(a => { if (a.v) out.push({ x, a }); }));
    return out;
  }
  function render() {
    if (!G() || !G().songs().length) return;
    if (!wired) {
      ['#sFame', '#sKind', '#sGuess'].forEach(id => { $(id).onchange = render; });
      wired = true;
    }
    const esc = G().esc, fame = +$('#sFame').value, kind = $('#sKind').value, guess = $('#sGuess').checked;
    const list = items()
      .filter(({ a }) => (a.fame || 2) >= fame && (kind === 'all' || KIND_GROUP[a.kind] === kind))
      .sort((p, q) => (q.a.fame || 2) - (p.a.fame || 2) || p.x.rank - q.x.rank);
    $('#sCount').textContent = `Видео: ${list.length}`;
    $('#scenes').innerHTML = list.map(({ x, a }, i) => {
      const src = [a.orig, a.year].filter(Boolean).join(', ');
      const t = a.vs ? `&t=${a.vs}s` : '';
      return `<article class="scene" data-i="${i}">
        <button class="sthumb" data-v="${esc(a.v)}" data-s="${a.vs || 0}" ${a.noembed ? 'data-out="1"' : ''} aria-label="Смотреть: ${esc(a.title)}">
          <img loading="lazy" src="https://i.ytimg.com/vi/${esc(a.v)}/hqdefault.jpg" alt="">
          <span class="splay">▶</span>
        </button>
        <div class="sbody">
          <div class="smeta"><span class="pk">${ICON[a.kind] || '🎬'} ${esc(a.kind)} <span class="pf">${'★'.repeat(a.fame || 2)}</span></span></div>
          <h3 class="stitle">«${esc(a.title)}»${src ? ` <span>(${esc(src)})</span>` : ''}</h3>
          <p class="swhat">${esc(a.what)}</p>
          <div class="ssong ${guess ? 'hid' : ''}">
            ${guess ? '<button class="btn small sreveal">Какая песня?</button>' : ''}
            <span class="sans"><b>#${x.rank}</b> ${esc(x.artist)} — <i>${esc(x.song)}</i></span>
          </div>
          <a class="slink" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${esc(a.v)}${t}">Открыть на YouTube ↗</a>
        </div>
      </article>`;
    }).join('');
    $('#scenes').querySelectorAll('.sthumb').forEach(b => b.onclick = () => {
      if (b.dataset.out) { window.open(`https://www.youtube.com/watch?v=${b.dataset.v}&t=${b.dataset.s}s`, '_blank', 'noopener'); return; }
      $('#scenes').querySelectorAll('.sthumb.on').forEach(o => { o.classList.remove('on'); o.innerHTML = o.dataset.html; });
      b.dataset.html = b.innerHTML; b.classList.add('on');
      b.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.v}?autoplay=1&start=${b.dataset.s}&rel=0&playsinline=1" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>`;
    });
    $('#scenes').querySelectorAll('.sreveal').forEach(b => b.onclick = () => { b.parentNode.classList.remove('hid'); b.remove(); });
  }
  window.renderScenes = render;
})();
