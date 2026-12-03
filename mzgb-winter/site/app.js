(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; } };
  // Progress lives only in this browser (localStorage), so every teammate has their own.
  const KQ = 'zima-q-v1', KS = 'zima-s-v1', KP = 'zima-p-v1', KPREF = 'zima-prefs-v1';
  const qm = load(KQ), sm = load(KS), pm = load(KP);
  let prefs = load(KPREF);
  const saveQ = () => localStorage.setItem(KQ, JSON.stringify(qm));
  const saveS = () => localStorage.setItem(KS, JSON.stringify(sm));
  const saveP = () => localStorage.setItem(KP, JSON.stringify(pm));
  const savePrefs = () => localStorage.setItem(KPREF, JSON.stringify(prefs));
  const yt = (id, start, end, extra) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&start=${start || 0}${end ? '&end=' + end : ''}&rel=0&playsinline=1&iv_load_policy=3${extra || ''}`;

  let Q = [], SONGS = [], ART = [], FILMS = [];
  const TOURS = { text: 'Текст', facts3: 'Три факта', mechanic: 'Механика', picture: 'Картинки', blitz: 'Блиц' };
  const LEVEL = { 1: 'лёгкий', 2: 'средний', 3: 'сложный' };

  // ---------- tabs ----------
  const docs = {};
  let tab = 'quiz';
  function showTab(name) {
    tab = name;
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.id === 'tab-' + name));
    if ((name === 'cheat' || name === 'format') && !docs[name]) {
      docs[name] = true;
      fetch(name + '.html', { cache: 'no-cache' }).then(r => r.text()).then(h => { $('#' + name + 'Doc').innerHTML = h; if (name === 'cheat') cheatSearch(); });
    }
    if (name !== 'music') stopMusic();
    if (name !== 'game') stopGameAudio();
    if (name === 'films') renderFilms();
    if (name === 'art' && artView === 'gallery') renderGallery();
    history.replaceState(null, '', '#' + name);
  }
  document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // =====================================================================
  // QUESTIONS
  // =====================================================================
  let qTour = prefs.qTour || 'all', qDeck = [], qDeckKey = '', qDeckTotal = 0, qCur = null, qView = 'card';
  const qPool = () => {
    const tp = $('#qTopic').value, lv = $('#qLevel').value, w = $('#qWhich').value;
    return Q.filter(q => (qTour === 'all' || q.tour === qTour) && (tp === 'all' || q.topic === tp) && (lv === 'all' || String(q.level) === lv) &&
      (w === 'all' || (w === 'fresh' && !(q.id in qm)) || (w === 'miss' && qm[q.id] === 0) || (w === 'left' && qm[q.id] !== 1)));
  };
  const qKey = () => [qTour, $('#qTopic').value, $('#qLevel').value, $('#qWhich').value].join('|');
  function fillQControls() {
    const counts = {};
    Q.forEach(q => { counts[q.tour] = (counts[q.tour] || 0) + 1; });
    $('#tourChips').innerHTML = `<button class="chip" data-t="all">Все <b>${Q.length}</b></button>` +
      Object.keys(TOURS).filter(t => counts[t]).map(t => `<button class="chip" data-t="${t}">${TOURS[t]} <b>${counts[t]}</b></button>`).join('');
    $('#tourChips').querySelectorAll('.chip').forEach(c => {
      c.classList.toggle('on', c.dataset.t === qTour);
      c.addEventListener('click', () => { qTour = c.dataset.t; prefs.qTour = qTour; savePrefs(); fillQControls(); qSettings(); });
    });
    const tc = {};
    Q.forEach(q => { tc[q.topic] = (tc[q.topic] || 0) + 1; });
    const sel = $('#qTopic'), keep = sel.value || prefs.qTopic || 'all';
    sel.innerHTML = `<option value="all">все темы</option>` + Object.keys(tc).sort((a, b) => tc[b] - tc[a]).map(t => `<option value="${esc(t)}">${esc(t)} (${tc[t]})</option>`).join('');
    sel.value = keep; if (!sel.value) sel.value = 'all';
  }
  function qScore() {
    const p = Q.filter(q => (qTour === 'all' || q.tour === qTour) && ($('#qTopic').value === 'all' || q.topic === $('#qTopic').value));
    const k = p.filter(q => qm[q.id] === 1).length, m = p.filter(q => qm[q.id] === 0).length;
    const ak = Q.filter(q => qm[q.id] === 1).length;
    $('#qScore').innerHTML = `В выборке: знал <b>${k}</b> · не знал <b>${m}</b> · ещё не было <b>${p.length - k - m}</b> из ${p.length}` +
      ` &nbsp;·&nbsp; всего знал <b>${ak}</b> из ${Q.length}` +
      ` <span class="resets"><button class="btn small ghost" id="qReset">Сбросить отметки</button></span>`;
    $('#qReset').onclick = () => { if (confirm('Сбросить все отметки «знал / не знал» по вопросам?')) { Object.keys(qm).forEach(k => delete qm[k]); saveQ(); qSettings(); } };
  }
  function qSettings() {
    prefs.qTopic = $('#qTopic').value; prefs.qLevel = $('#qLevel').value; prefs.qWhich = $('#qWhich').value; savePrefs();
    qDeckKey = ''; qScore();
    if (qView === 'list') renderQList(); else qNext();
  }
  ['#qTopic', '#qLevel', '#qWhich'].forEach(s => $(s).addEventListener('change', qSettings));
  function qNext() {
    const p = qPool(), key = qKey();
    if (key !== qDeckKey) { qDeck = shuffle(p.map(q => q.id)); qDeckKey = key; qDeckTotal = qDeck.length; }
    const ok = new Set(p.map(q => q.id));
    while (qDeck.length && !ok.has(qDeck[0])) qDeck.shift();
    if (!qDeck.length) {
      qCur = null;
      $('#qMeta').innerHTML = ''; $('#qFig').hidden = true; $('#qAnswer').hidden = true; $('#qReveal').hidden = true;
      const w = $('#qWhich').value;
      $('#qText').innerHTML = !p.length ? (w === 'miss' ? 'Ошибок в этой выборке нет 🎉' : (w === 'fresh' ? 'Все вопросы выборки уже пройдены. Выберите «не знал» или «все».' : 'Нет вопросов для этих настроек.'))
        : 'Круг пройден! <button class="btn small primary" id="qAgain">Ещё круг</button>';
      if ($('#qAgain')) $('#qAgain').onclick = () => { qDeckKey = ''; qNext(); };
      $('#qDeck').textContent = '';
      return;
    }
    { const id = qDeck.shift(); qCur = Q.find(q => q.id === id); }
    renderQ();
  }
  function metaHTML(q) {
    return `<span>${esc(TOURS[q.tour] || q.tour)}</span><span>${esc(q.topic)}</span>` + (q.level ? `<span class="lvl">${LEVEL[q.level] || ''}</span>` : '');
  }
  function renderQ() {
    const q = qCur;
    $('#qMeta').innerHTML = metaHTML(q);
    if (q.img) { $('#qImg').src = 'img/' + q.img; $('#qImgCap').textContent = q.img_credit || ''; $('#qFig').hidden = false; } else { $('#qFig').hidden = true; $('#qImg').removeAttribute('src'); }
    $('#qText').textContent = q.q;
    $('#qReveal').hidden = false; $('#qAnswer').hidden = true;
    $('#qAns').textContent = q.a;
    $('#qAcc').textContent = q.accept ? 'Засчитают: ' + q.accept : ''; $('#qAcc').hidden = !q.accept;
    $('#qHint').textContent = q.hint || ''; $('#qHint').hidden = !q.hint;
    $('#qFact').textContent = q.fact || ''; $('#qFact').hidden = !q.fact;
    $('#qSrc').innerHTML = q.src ? `Источник: <a href="${esc(q.src)}" target="_blank" rel="noopener">${esc(host(q.src))}</a>` : '';
    $('#qKnew').classList.toggle('on', qm[q.id] === 1); $('#qMiss').classList.toggle('on', qm[q.id] === 0);
    $('#qDeck').textContent = `Вопрос ${qDeckTotal - qDeck.length} из ${qDeckTotal} в этой выборке · без повторов`;
  }
  const qReveal = () => { if (qCur) { $('#qAnswer').hidden = false; $('#qReveal').hidden = true; } };
  const qMark = (v) => { if (!qCur) return; qm[qCur.id] = v; saveQ(); $('#qKnew').classList.toggle('on', v === 1); $('#qMiss').classList.toggle('on', v === 0); qScore(); };
  $('#qReveal').onclick = qReveal;
  $('#qKnew').onclick = () => { qMark(1); qNext(); };
  $('#qMiss').onclick = () => { qMark(0); qNext(); };
  $('#qNext').onclick = qNext;
  $('#qViewBtn').onclick = () => {
    qView = qView === 'card' ? 'list' : 'card';
    $('#qViewBtn').textContent = qView === 'card' ? '☰ Списком' : '▣ Карточками';
    $('#qCardView').hidden = qView !== 'card'; $('#qListView').hidden = qView !== 'list';
    if (qView === 'list') renderQList(); else qNext();
  };
  function renderQList() {
    const p = qPool();
    $('#qListCount').textContent = `${p.length} вопросов. Ответ — под «Ответ».`;
    $('#qList').innerHTML = p.map(q => `<div class="qitem ${qm[q.id] === 1 ? 'k' : (qm[q.id] === 0 ? 'm' : '')}">
      <div class="meta">${metaHTML(q)}</div>
      ${q.img ? `<img loading="lazy" src="img/${esc(q.img)}" alt="">` : ''}
      <p>${esc(q.q).replace(/\n/g, '<br>')}</p>
      <details><summary>Ответ</summary><p><b>${esc(q.a)}</b>${q.accept ? ' <span class="muted">(засчитают: ' + esc(q.accept) + ')</span>' : ''}</p>
      ${q.fact ? `<p class="muted">${esc(q.fact)}</p>` : ''}${q.src ? `<p class="muted"><a href="${esc(q.src)}" target="_blank" rel="noopener">${esc(host(q.src))}</a></p>` : ''}</details></div>`).join('');
  }

  // =====================================================================
  // MUSIC
  // =====================================================================
  let mDeck = [], mDeckKey = '', mDeckTotal = 0, mCur = null, mSrc = '';
  const isClassic = (s) => s.kind === 'classical' || s.kind === 'soundtrack' || s.lang === 'instr';
  const mGroupOk = (s, g) => g === 'all' || (g === 'ru' && s.lang === 'ru' && !isClassic(s) && s.kind !== 'cartoon') ||
    (g === 'en' && s.lang !== 'ru' && !isClassic(s) && s.kind !== 'cartoon') || (g === 'classic' && isClassic(s)) || (g === 'cartoon' && s.kind === 'cartoon');
  const mPool = () => {
    const g = $('#mGroup').value, f = $('#mFame').value, w = $('#mWhich').value;
    return SONGS.filter(s => s.yt && mGroupOk(s, g) && (f === 'all' || (s.fame || 1) >= +f) &&
      (w === 'all' || (w === 'left' && sm[s.id] !== 1) || (w === 'miss' && sm[s.id] === 0)));
  };
  const mKey = () => ['#mGroup', '#mFame', '#mWhich'].map(s => $(s).value).join('|');
  function mScore() {
    const g = $('#mGroup').value, p = SONGS.filter(s => mGroupOk(s, g));
    const k = p.filter(s => sm[s.id] === 1).length, m = p.filter(s => sm[s.id] === 0).length;
    $('#mScore').innerHTML = `Угадано <b>${k}</b> · ошибки <b>${m}</b> · всего в группе ${p.length}` +
      ` <span class="resets"><button class="btn small ghost" id="mReset">Сбросить</button></span>`;
    $('#mReset').onclick = () => { if (confirm('Сбросить отметки по песням?')) { Object.keys(sm).forEach(k => delete sm[k]); saveS(); mSettings(); } };
  }
  function mSettings() {
    prefs.m = ['#mGroup', '#mFame', '#mWhich', '#mStart', '#mLen'].map(s => $(s).value); savePrefs();
    mDeckKey = ''; mScore(); renderMList();
    $('#mRound').textContent = `В наборе ${mPool().length} треков. Порядок случайный, без повторов.`;
  }
  ['#mGroup', '#mFame', '#mWhich', '#mStart', '#mLen'].forEach(s => $(s).addEventListener('change', mSettings));
  function stopMusic() { $('#mScreen').querySelectorAll('iframe').forEach(f => f.remove()); $('#mCover').classList.remove('playing'); }
  function mPlay() {
    stopMusic();
    const f = document.createElement('iframe');
    f.src = mSrc; f.allow = 'autoplay; encrypted-media'; f.title = 'track';
    $('#mScreen').appendChild(f);
    $('#mCover').classList.remove('hidden'); $('#mCover').classList.add('playing');
    $('#mPlaceholder').textContent = 'Слушаем… Кто это?';
  }
  function startFor(s, mode) {
    const d = s.dur || 180;
    if (mode === 'mid') return Math.floor(d * 0.38);
    if (mode === 'random') return Math.floor(d * (0.1 + Math.random() * 0.6));
    return 0;
  }
  $('#mNext').onclick = () => {
    const p = mPool(), key = mKey();
    if (key !== mDeckKey) { mDeck = shuffle(p.map(s => s.id)); mDeckKey = key; mDeckTotal = mDeck.length; }
    const ok = new Set(p.map(s => s.id));
    while (mDeck.length && !ok.has(mDeck[0])) mDeck.shift();
    if (!mDeck.length) { stopMusic(); mCur = null; mDeckKey = ''; $('#mPlaceholder').textContent = p.length ? 'Круг пройден! Жмите ещё раз — начнётся новый.' : 'Нет треков для этих настроек'; $('#mAnswer').hidden = true; return; }
    { const id = mDeck.shift(); mCur = SONGS.find(s => s.id === id); }
    const st = startFor(mCur, $('#mStart').value), len = +$('#mLen').value;
    mSrc = yt(mCur.yt, st, len ? st + len : 0, '&controls=0&disablekb=1&fs=0');
    mPlay();
    $('#mAnswer').hidden = true; $('#mReplay').disabled = false; $('#mReveal').disabled = false;
    $('#mRound').textContent = `Трек ${mDeckTotal - mDeck.length} из ${mDeckTotal}`;
  };
  $('#mReplay').onclick = () => { if (mCur) mPlay(); };
  $('#mReveal').onclick = () => {
    if (!mCur) return;
    const s = mCur;
    $('#mCover').classList.add('hidden');
    $('#mArtist').textContent = s.artist; $('#mTitle').textContent = s.title + (s.title_ru && s.title_ru !== s.title ? ` («${s.title_ru}»)` : '');
    $('#mMeta').innerHTML = esc([s.year, s.film ? 'из «' + s.film.replace(/^«|»$/g, '') + '»' : '', '★'.repeat(s.fame || 1)].filter(Boolean).join(' · '));
    $('#mFacts').innerHTML = (s.facts || []).map(f => `<p>${esc(f)}</p>`).join('');
    $('#mLink').href = 'https://www.youtube.com/watch?v=' + s.yt;
    $('#mGot').classList.toggle('on', sm[s.id] === 1); $('#mMissBtn').classList.toggle('on', sm[s.id] === 0);
    $('#mAnswer').hidden = false;
  };
  const mMark = (v) => { if (!mCur) return; sm[mCur.id] = v; saveS(); $('#mGot').classList.toggle('on', v === 1); $('#mMissBtn').classList.toggle('on', v === 0); mScore(); renderMList(); };
  $('#mGot').onclick = () => mMark(1);
  $('#mMissBtn').onclick = () => mMark(0);
  function renderMList() {
    const term = ($('#mSearch').value || '').toLowerCase().trim(), g = $('#mGroup').value;
    const l = SONGS.filter(s => mGroupOk(s, g) && (!term || [s.artist, s.title, s.title_ru, s.film, (s.facts || []).join(' ')].join(' ').toLowerCase().includes(term)));
    $('#mList').innerHTML = l.map(s => `<div class="song ${sm[s.id] === 1 ? 'k' : ''}"><div class="t"><b>${esc(s.artist)}</b> — ${esc(s.title)}${s.title_ru && s.title_ru !== s.title ? ` <small>«${esc(s.title_ru)}»</small>` : ''}
      <small>· ${esc([s.year, s.film].filter(Boolean).join(' · '))}</small> <span class="stars">${'★'.repeat(s.fame || 1)}</span></div>
      ${s.yt ? `<a class="btn small ghost" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${esc(s.yt)}">▶</a>` : ''}</div>`).join('');
  }
  $('#mSearch').addEventListener('input', renderMList);

  // =====================================================================
  // PAINTINGS
  // =====================================================================
  let pDeck = [], pDeckKey = '', pDeckTotal = 0, pCur = null, artView = 'card';
  const pPool = () => { const w = $('#pWhich').value; return ART.filter(p => w === 'all' || (w === 'left' && pm[p.id] !== 1) || (w === 'miss' && pm[p.id] === 0)); };
  function pScore() {
    const k = ART.filter(p => pm[p.id] === 1).length, m = ART.filter(p => pm[p.id] === 0).length;
    $('#pScore').innerHTML = `Угадано <b>${k}</b> · ошибки <b>${m}</b> · всего картин ${ART.length}` +
      ` <span class="resets"><button class="btn small ghost" id="pReset">Сбросить</button></span>`;
    $('#pReset').onclick = () => { if (confirm('Сбросить отметки по картинам?')) { Object.keys(pm).forEach(k => delete pm[k]); saveP(); pScore(); pDeckKey = ''; pNext(); } };
  }
  function pNext() {
    const p = pPool(), key = $('#pWhich').value;
    if (key !== pDeckKey) { pDeck = shuffle(p.map(x => x.id)); pDeckKey = key; pDeckTotal = pDeck.length; }
    if (!pDeck.length) { pCur = null; $('#pImg').removeAttribute('src'); $('#pAnswer').hidden = true; $('#pRound').innerHTML = p.length ? 'Круг пройден! <button class="btn small primary" id="pAgain">Ещё круг</button>' : 'Нет картин для этих настроек'; if ($('#pAgain')) $('#pAgain').onclick = () => { pDeckKey = ''; pNext(); }; $('#pReveal').hidden = true; return; }
    { const id = pDeck.shift(); pCur = ART.find(x => x.id === id); }
    $('#pImg').src = 'img/' + pCur.img; $('#pAnswer').hidden = true; $('#pReveal').hidden = false;
    $('#pAuthor').textContent = pCur.author_ru; $('#pTitle').textContent = pCur.title_ru;
    $('#pMeta').textContent = [pCur.title_orig && pCur.title_orig !== pCur.title_ru ? pCur.title_orig : '', pCur.year, pCur.museum].filter(Boolean).join(' · ');
    $('#pHooks').innerHTML = (pCur.hooks || []).map(h => `<p>${esc(h)}</p>`).join('');
    $('#pCredit').textContent = pCur.credit || '';
    $('#pGot').classList.toggle('on', pm[pCur.id] === 1); $('#pMiss').classList.toggle('on', pm[pCur.id] === 0);
    $('#pRound').textContent = `Картина ${pDeckTotal - pDeck.length} из ${pDeckTotal}`;
  }
  const pReveal = () => { if (pCur) { $('#pAnswer').hidden = false; $('#pReveal').hidden = true; } };
  const pMark = (v) => { if (!pCur) return; pm[pCur.id] = v; saveP(); pScore(); pNext(); };
  $('#pReveal').onclick = pReveal;
  $('#pGot').onclick = () => pMark(1);
  $('#pMiss').onclick = () => pMark(0);
  $('#pNext').onclick = pNext;
  $('#pWhich').addEventListener('change', () => { pDeckKey = ''; pNext(); if (artView === 'gallery') renderGallery(); });
  $('#pViewBtn').onclick = () => {
    artView = artView === 'card' ? 'gallery' : 'card';
    $('#pViewBtn').textContent = artView === 'card' ? '▦ Галерея' : '▣ По одной';
    $('#pCardView').hidden = artView !== 'card'; $('#pGallery').hidden = artView !== 'gallery';
    if (artView === 'gallery') renderGallery();
  };
  function renderGallery() {
    $('#pGallery').innerHTML = pPool().map(p => `<div class="gcard"><a href="img/${esc(p.img)}" target="_blank" rel="noopener"><img loading="lazy" src="img/${esc(p.img)}" alt=""></a>
      <div><details><summary>Кто и что?</summary><b>${esc(p.author_ru)}</b> — «${esc(p.title_ru)}»<br><span class="muted">${esc([p.year, p.museum].filter(Boolean).join(' · '))}</span></details></div></div>`).join('');
  }

  // =====================================================================
  // FILMS
  // =====================================================================
  const isRu = (f) => /СССР|Росси|Russia|USSR/i.test(f.country || '');
  function renderFilms() {
    const k = $('#fKind').value, term = ($('#fSearch').value || '').toLowerCase().trim();
    const l = FILMS.filter(f => (k === 'all' || (k === 'ru' && isRu(f)) || (k === 'foreign' && !isRu(f) && f.kind !== 'сериал') || (k === 'series' && f.kind === 'сериал')) &&
      (!term || JSON.stringify(f).toLowerCase().includes(term)));
    $('#fCount').textContent = `${l.length} из ${FILMS.length}. Сначала самые известные.`;
    $('#fList').innerHTML = l.map(f => `<div class="film" data-id="${esc(f.id)}">
      <h3>${esc(f.title_ru)} <small>${esc([f.title_orig && f.title_orig !== f.title_ru ? f.title_orig : '', f.year, f.kind === 'сериал' ? 'сериал' : '', f.country].filter(Boolean).join(' · '))}</small></h3>
      <p class="muted">${esc([f.director ? 'реж. ' + f.director : '', f.cast].filter(Boolean).join(' · '))}</p>
      <p class="hook">❄ ${esc(f.hook)}</p>
      ${(f.trivia || []).length ? `<ul>${f.trivia.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      ${(f.quotes || []).length ? f.quotes.map(q => `<p class="q">«${esc(q.replace(/^«|»$/g, ''))}»</p>`).join('') : ''}
      ${(f.yt || (f.scenes || []).length) ? `<div class="row">${f.yt ? `<button class="btn small ghost play" data-yt="${esc(f.yt)}" data-s="0">▶ видео</button>` : ''}${(f.scenes || []).map(c => `<button class="btn small ghost play" data-yt="${esc(c.yt)}" data-s="${+c.s || 0}">▶ ${esc(c.label)}</button>`).join('')}</div>` : ''}
    </div>`).join('');
    $('#fList').querySelectorAll('.play').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('.film .player').forEach(p => p.remove());
      const d = document.createElement('div'); d.className = 'player';
      d.innerHTML = `<iframe src="${yt(b.dataset.yt, +b.dataset.s)}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="video"></iframe>`;
      b.closest('.film').appendChild(d);
    }));
  }
  $('#fKind').addEventListener('change', renderFilms);
  $('#fSearch').addEventListener('input', renderFilms);

  // =====================================================================
  // CHEAT SHEET SEARCH
  // =====================================================================
  function cheatSearch() {
    const term = ($('#cSearch').value || '').toLowerCase().trim(), doc = $('#cheatDoc');
    const items = doc.querySelectorAll('li, tr, p, blockquote');
    let n = 0;
    doc.querySelectorAll('mark').forEach(m => m.replaceWith(document.createTextNode(m.textContent)));
    doc.normalize();
    items.forEach(el => {
      if (el.closest('.toc') || el.querySelector('th')) return;
      const hit = !term || el.textContent.toLowerCase().includes(term);
      el.classList.toggle('hidden-by-search', !hit);
      if (term && hit && !el.querySelector('li, tr, p')) n++;
    });
    const toc = doc.querySelector('.toc'); if (toc) toc.hidden = !!term;
    doc.querySelectorAll('table').forEach(t => { t.classList.toggle('hidden-by-search', !!term && !t.querySelector('tr:not(.hidden-by-search) td')); });
    $('#cCount').textContent = term ? `Найдено: ${n}` : '';
  }
  let cT = 0;
  $('#cSearch').addEventListener('input', () => { clearTimeout(cT); cT = setTimeout(cheatSearch, 180); });

  // =====================================================================
  // GAME 7×7
  // =====================================================================
  const G = { tours: [], t: 0, i: 0, phase: 'idle', timer: 0, left: 0, got: {}, bet: {} };
  const TOURPLAN = [
    { name: 'Разминка', kind: 'q', pick: (q) => q.tour === 'text' && (q.level || 1) <= 2 },
    { name: 'Три факта', kind: 'q', pick: (q) => q.tour === 'facts3' },
    { name: 'Музыка', kind: 'song' },
    { name: 'Механика', kind: 'q', pick: (q) => q.tour === 'mechanic', fill: (q) => q.tour === 'text' },
    { name: 'Картинки', kind: 'pic' },
    { name: 'Текст посложнее', kind: 'q', pick: (q) => q.tour === 'text' && (q.level || 1) >= 2, fill: (q) => q.tour === 'text' },
    { name: 'Блиц', kind: 'q', pick: (q) => q.tour === 'blitz', blitz: true },
  ];
  function takeN(list, n, used, freshFirst, isFresh) {
    const a = shuffle(list.filter(x => !used.has(x.id)));
    const sorted = freshFirst ? [...a.filter(isFresh), ...a.filter(x => !isFresh(x))] : a;
    const out = sorted.slice(0, n); out.forEach(x => used.add(x.id)); return out;
  }
  function buildGame() {
    const used = new Set(), ff = $('#gPool').value === 'fresh';
    const qFresh = (q) => !(q.id in qm);
    G.tours = TOURPLAN.map(tp => {
      let items = [];
      if (tp.kind === 'q') {
        items = takeN(Q.filter(tp.pick), 7, used, ff, qFresh).map(q => ({ type: 'q', q }));
        if (items.length < 7 && tp.fill) items = items.concat(takeN(Q.filter(tp.fill), 7 - items.length, used, ff, qFresh).map(q => ({ type: 'q', q })));
      } else if (tp.kind === 'song') {
        const pool = SONGS.filter(s => s.yt && (s.fame || 1) >= 2);
        items = takeN(pool.length >= 7 ? pool : SONGS.filter(s => s.yt), 7, used, ff, (s) => !(s.id in sm)).map(s => ({ type: 'song', s }));
      } else if (tp.kind === 'pic') {
        const qs = takeN(Q.filter(q => q.tour === 'picture' && q.img), 4, used, ff, qFresh).map(q => ({ type: 'q', q }));
        const ps = takeN(ART, 7 - qs.length, used, ff, (p) => !(p.id in pm)).map(p => ({ type: 'art', p }));
        items = shuffle(qs.concat(ps));
      }
      return { name: tp.name, blitz: !!tp.blitz, items };
    });
    G.t = 0; G.i = 0; G.phase = 'q'; G.got = {}; G.bet = {};
    renderGame();
  }
  function stopGameAudio() { const st = $('#gStage'); if (st) st.querySelectorAll('iframe').forEach(f => f.remove()); clearInterval(G.timer); }
  function itemQ(it) {
    if (it.type === 'q') return { text: it.q.q, img: it.q.img, cap: it.q.img_credit, ans: it.q.a, extra: [it.q.accept ? 'Засчитают: ' + it.q.accept : '', it.q.fact].filter(Boolean).join(' ') };
    if (it.type === 'song') return { text: 'Назовите исполнителя и песню (или композитора и произведение).', ans: `${it.s.artist} — ${it.s.title}${it.s.title_ru && it.s.title_ru !== it.s.title ? ' («' + it.s.title_ru + '»)' : ''}`, extra: (it.s.facts || [])[0] || '', song: it.s };
    return { text: 'Назовите художника и картину.', img: it.p.img, ans: `${it.p.author_ru} — «${it.p.title_ru}»`, extra: [it.p.year, it.p.museum].filter(Boolean).join(' · ') };
  }
  const itemKey = (it) => it.type === 'q' ? it.q.id : (it.type === 'song' ? it.s.id : it.p.id);
  function startTimer() {
    clearInterval(G.timer);
    const sec = +$('#gTime').value; if (!sec) return;
    G.left = sec;
    const tick = () => { const el = $('#gTimer'); if (!el) { clearInterval(G.timer); return; } el.textContent = G.left > 0 ? G.left : 'Время!'; el.classList.toggle('low', G.left <= 10); G.left--; if (G.left < -1) clearInterval(G.timer); };
    tick(); G.timer = setInterval(tick, 1000);
  }
  function renderGame() {
    const st = $('#gStage'); stopGameAudio();
    if (G.phase === 'idle') { st.innerHTML = ''; return; }
    const total = () => G.tours.reduce((s, t, ti) => s + tourScore(ti), 0);
    if (G.phase === 'end') {
      st.innerHTML = `<div class="gtour"><h3>Итог: ${total()} очков</h3>
        <div class="gres">${G.tours.map((t, ti) => `<div class="gitem"><span>Тур ${ti + 1} · ${esc(t.name)}: <b>${tourScore(ti)}</b></span></div>`).join('')}</div>
        <p class="muted">Максимум — 42 за туры 1–6 и 14 в блице со ставками.</p>
        <div class="row"><button class="btn primary" id="gAgain">❄ Новая игра</button></div></div>`;
      $('#gAgain').onclick = buildGame; return;
    }
    const tour = G.tours[G.t];
    if (G.phase === 'q') {
      const it = tour.items[G.i], x = itemQ(it);
      st.innerHTML = `<div class="gtour">
        <div class="row" style="justify-content:space-between;align-items:center;margin:0"><h3>Тур ${G.t + 1} · ${esc(tour.name)}</h3><span class="timer" id="gTimer"></span></div>
        <div class="progress"><i style="width:${((G.i + 1) / tour.items.length) * 100}%"></i></div>
        <p class="muted">Вопрос ${G.i + 1} из ${tour.items.length}${tour.blitz ? ' · блиц: запишите ответ и решите, ставить ли галочку (±2)' : ''}</p>
        ${x.song ? `<div class="screen" id="gScreen"><div class="cover playing"><span>♪</span><p>Слушаем…</p></div></div>` : ''}
        ${x.img ? `<figure class="qfig"><img src="img/${esc(x.img)}" alt=""><figcaption>${it.type === 'art' ? '' : esc(x.cap || '')}</figcaption></figure>` : ''}
        <p class="gq">${esc(x.text)}</p>
        <div class="row">${x.song ? '<button class="btn ghost" id="gReplay">↻ Ещё раз</button>' : ''}
          <button class="btn primary" id="gNextQ">${G.i + 1 < tour.items.length ? 'Следующий вопрос →' : 'Ответы тура →'}</button></div></div>`;
      if (x.song) {
        const s = x.song, start = Math.floor((s.dur || 180) * 0.35);
        const playIt = () => { const sc = $('#gScreen'); sc.querySelectorAll('iframe').forEach(f => f.remove()); const f = document.createElement('iframe'); f.src = yt(s.yt, start, start + 20, '&controls=0&disablekb=1&fs=0'); f.allow = 'autoplay; encrypted-media'; sc.appendChild(f); };
        playIt(); $('#gReplay').onclick = playIt;
      }
      $('#gNextQ').onclick = () => { if (G.i + 1 < tour.items.length) G.i++; else G.phase = 'review'; renderGame(); };
      startTimer();
      return;
    }
    // review
    st.innerHTML = `<div class="gtour"><h3>Тур ${G.t + 1} · ${esc(tour.name)}: ответы</h3>
      <p class="muted">Отметьте, что взяли.${tour.blitz ? ' Галочка «ставка» — верный ответ +2, неверный −2; без ставки +1 / 0.' : ''}</p>
      <div class="gres">${tour.items.map((it, i) => { const x = itemQ(it), k = itemKey(it); return `<div class="gitem">
        <label><input type="checkbox" data-k="${esc(k)}" class="gGot" ${G.got[k] ? 'checked' : ''}>
        <span><b>${i + 1}. ${esc(x.ans)}</b>${x.extra ? `<br><span class="muted">${esc(x.extra)}</span>` : ''}
        <br><span class="muted">${esc(x.text.length > 140 ? x.text.slice(0, 140) + '…' : x.text)}</span></span></label>
        ${tour.blitz ? `<label class="bet"><input type="checkbox" class="gBet" data-k="${esc(k)}" ${G.bet[k] ? 'checked' : ''}> ставка ±2</label>` : ''}</div>`; }).join('')}</div>
      <p class="gsum" id="gSum"></p>
      <div class="row"><button class="btn primary" id="gNextT">${G.t + 1 < G.tours.length ? 'Следующий тур →' : 'Итог игры'}</button></div></div>`;
    const upd = () => { $('#gSum').textContent = `За тур: ${tourScore(G.t)} · всего: ${total()}`; };
    st.querySelectorAll('.gGot').forEach(c => c.addEventListener('change', () => { G.got[c.dataset.k] = c.checked; upd(); }));
    st.querySelectorAll('.gBet').forEach(c => c.addEventListener('change', () => { G.bet[c.dataset.k] = c.checked; upd(); }));
    upd();
    $('#gNextT').onclick = () => {
      // remember results as personal marks
      tour.items.forEach(it => {
        const k = itemKey(it), v = G.got[k] ? 1 : 0;
        if (it.type === 'q') qm[k] = v; else if (it.type === 'song') sm[k] = v; else pm[k] = v;
      });
      saveQ(); saveS(); saveP();
      if (G.t + 1 < G.tours.length) { G.t++; G.i = 0; G.phase = 'q'; } else G.phase = 'end';
      renderGame(); window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  }
  function tourScore(ti) {
    const t = G.tours[ti]; let s = 0;
    t.items.forEach(it => { const k = itemKey(it); if (t.blitz && G.bet[k]) s += G.got[k] ? 2 : -2; else s += G.got[k] ? 1 : 0; });
    return s;
  }
  $('#gStart').onclick = buildGame;

  // ---------- keyboard ----------
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (tab === 'quiz' && qView === 'card') {
      if (e.code === 'Space') { e.preventDefault(); qReveal(); }
      else if (e.key === '1' && !$('#qAnswer').hidden) { qMark(1); qNext(); }
      else if (e.key === '2' && !$('#qAnswer').hidden) { qMark(0); qNext(); }
      else if (e.key === 'ArrowRight') qNext();
    } else if (tab === 'art' && artView === 'card') {
      if (e.code === 'Space') { e.preventDefault(); pReveal(); }
      else if (e.key === 'ArrowRight') pNext();
    }
  });

  // ---------- load ----------
  const getJSON = (u) => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : []).catch(() => []);
  Promise.all(['questions.json', 'songs.json', 'paintings.json', 'films.json'].map(getJSON)).then(([q, s, p, f]) => {
    Q = q; SONGS = s; ART = p; FILMS = f;
    if (prefs.qLevel) $('#qLevel').value = prefs.qLevel;
    if (prefs.qWhich) $('#qWhich').value = prefs.qWhich;
    if (Array.isArray(prefs.m)) ['#mGroup', '#mFame', '#mWhich', '#mStart', '#mLen'].forEach((s, i) => { if (prefs.m[i]) $(s).value = prefs.m[i]; });
    fillQControls(); qScore(); qNext();
    mSettings(); pScore(); pNext();
    const h = location.hash.slice(1);
    if (h && document.getElementById('tab-' + h)) showTab(h);
  });
})();
