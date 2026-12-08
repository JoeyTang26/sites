/* 生理学 · 考点闪卡
 * 纯静态：数据在 data/data.js，进度存 localStorage
 */
(function () {
  'use strict';

  const DATA = window.PHYSIO_DATA || { chapters: [] };
  const CHAPTERS = DATA.chapters || [];
  const STORE_KEY = 'physio.review.v1';

  const TAG_CLASS = { '概念': 'concept', '机制': 'mech', '数字': 'num', '易错': 'warn', '临床': 'clinic', '口诀': 'mnemonic' };

  /* ---------- 状态 ---------- */
  let state = { mastery: {}, cards: {}, quiz: {}, wrong: [] };
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) state = Object.assign(state, JSON.parse(raw));
  } catch (e) { /* ignore */ }
  if (!Array.isArray(state.wrong)) state.wrong = [];

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
    }, 120);
  }

  /* ---------- 工具 ---------- */
  const app = document.getElementById('app');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const chById = (id) => CHAPTERS.find((c) => c.id === id);
  const chNo = (id) => (chById(id) || {}).no || (id || '').replace('ch', '');
  const chName = (id) => (chById(id) || {}).name || id;
  const keyOf = (kind, cid, i) => kind + ':' + cid + ':' + i;

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 1600);
  }

  /* ---------- 统计 ---------- */
  function chapterStats(ch) {
    const p = ch.points || [], c = ch.cards || [], q = ch.quiz || [];
    const pm = p.filter((_, i) => state.mastery[keyOf('p', ch.id, i)]).length;
    const cm = c.filter((_, i) => state.cards[keyOf('c', ch.id, i)] === 'know').length;
    let right = 0, wrong = 0;
    q.forEach((_, i) => {
      const s = state.quiz[keyOf('q', ch.id, i)];
      if (s) { right += s.r || 0; wrong += s.w || 0; }
    });
    return { p: p.length, pm, c: c.length, cm, q: q.length, right, wrong };
  }

  function totals() {
    const t = { p: 0, pm: 0, c: 0, cm: 0, q: 0, right: 0, wrong: 0 };
    CHAPTERS.forEach((ch) => {
      const s = chapterStats(ch);
      t.p += s.p; t.pm += s.pm; t.c += s.c; t.cm += s.cm; t.q += s.q; t.right += s.right; t.wrong += s.wrong;
    });
    return t;
  }

  function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }

  function updateGlobalBar() {
    const t = totals();
    const rate = pct(t.pm + t.cm, t.p + t.c);
    document.getElementById('globalbar').style.width = rate + '%';
    const ft = document.getElementById('footstat');
    if (ft) ft.textContent = '已掌握 ' + (t.pm + t.cm) + ' / ' + (t.p + t.c) + ' 条 · 进度保存在本机';
  }

  /* ---------- 路由 ---------- */
  const VIEWS = { home: renderHome, points: renderPoints, cards: renderCards, quiz: renderQuiz };
  function currentView() {
    const v = (location.hash || '').replace('#', '');
    return VIEWS[v] ? v : 'home';
  }
  function go(view) { location.hash = view; }
  window.addEventListener('hashchange', render);

  document.getElementById('tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-view]');
    if (b) go(b.dataset.view);
  });
  document.getElementById('brand').addEventListener('click', (e) => { e.preventDefault(); go('home'); });

  function render() {
    const v = currentView();
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.view === v));
    app.innerHTML = '';
    VIEWS[v]();
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    updateGlobalBar();
  }

  /* ================= 概览 ================= */
  function renderHome() {
    const t = totals();
    const rate = pct(t.pm + t.cm, t.p + t.c);

    const firstTime = !localStorage.getItem('physio.seen');
    try { localStorage.setItem('physio.seen', '1'); } catch (e) {}

    app.innerHTML =
      '<section class="hero">' +
        '<div class="eyebrow">Physiology · 12 Chapters</div>' +
        '<h2>把 381 页讲义，<br>压成一张随手可翻的复习桌</h2>' +
        '<p>覆盖《生理学讲义合集（书签版）》全部 12 章：<span class="hl">' + t.p + ' 条考点</span>、<span class="hl">' + t.c + ' 张闪卡</span>、<span class="hl">' + t.q + ' 道题</span>。标记掌握、翻卡自测、按章刷题，进度自动存在本机。</p>' +
      '</section>' +
      '<div class="stat-grid">' +
        statCard(t.pm + ' / ' + t.p, '考点已掌握', pct(t.pm, t.p), 'teal') +
        statCard(t.cm + ' / ' + t.c, '闪卡已记住', pct(t.cm, t.c), 'teal') +
        statCard(t.right + t.wrong ? pct(t.right, t.right + t.wrong) + '%' : '—', '刷题正确率', pct(t.right, t.right + t.wrong), 'accent') +
        statCard(rate + '%', '总进度', rate, 'accent') +
      '</div>' +
      '<div class="section-head"><h3>章节目录</h3><span>点击右侧按钮直接进入对应模块</span></div>' +
      '<div class="chapter">' + CHAPTERS.map(chapterRow).join('') + '</div>' +
      '<div class="section-head"><h3>使用说明</h3><span></span></div>' +
      '<div class="chapter" style="padding:6px 20px">' +
        note('① 先读「考点」，把每条标记为已掌握；标记只是自评，随时可以取消。') +
        note('② 再用「闪卡」做主动回忆：先自己答，再翻面核对，最后点「记住了」或「没记住」。') +
        note('③ 最后「刷题」检验：答错会自动进入错题本，可单独重做。') +
        note('④ 快捷键：闪卡页 空格/回车 翻面，← 没记住，→ 记住了。') +
      '</div>';

    if (firstTime) setTimeout(() => toast('提示：先点任意一章的「考点」开始'), 700);

    app.querySelectorAll('.ch-row').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        pointFilter.ch = row.dataset.ch;
        go('points');
      });
    });

    app.querySelectorAll('[data-go]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const { go: view, ch } = btn.dataset;
        if (view === 'points') pointFilter.ch = ch;
        if (view === 'cards') { cardFilter.ch = ch; cardFilter.onlyUnknown = false; resetDeck(); }
        if (view === 'quiz') quizFilter.ch = ch;
        go(view);
      });
    });
  }

  function statCard(v, label, p, tone) {
    return '<div class="stat"><b style="color:var(--' + tone + ')">' + esc(v) + '</b><span>' + esc(label) + '</span>' +
      '<div class="mini"><i style="width:' + p + '%;background:var(--' + tone + ')"></i></div></div>';
  }

  function note(s) {
    return '<p style="margin:10px 0;color:var(--ink-2);font-size:13.5px">' + s + '</p>';
  }

  function chapterRow(ch) {
    const s = chapterStats(ch);
    const r = pct(s.pm, s.p);
    return '<div class="ch-row" data-ch="' + ch.id + '">' +
      '<div class="ch-index">' + String(ch.no).padStart(2, '0') + '</div>' +
      '<div class="ch-main">' +
        '<div class="ch-title"><strong>' + esc(ch.name) + '</strong><em>p' + esc(ch.pages) + '</em></div>' +
        '<div class="ch-sub">' + esc(ch.summary) + '</div>' +
        '<div class="ch-bar"><i style="width:' + r + '%"></i></div>' +
        '<div class="ch-sub" style="margin-top:4px">' + s.p + ' 考点 · ' + s.c + ' 闪卡 · ' + s.q + ' 题 · 已掌握 ' + r + '%</div>' +
      '</div>' +
      '<div class="ch-actions">' +
        '<button class="mini-btn" data-go="points" data-ch="' + ch.id + '">考点</button>' +
        '<button class="mini-btn" data-go="cards" data-ch="' + ch.id + '">闪卡</button>' +
        '<button class="mini-btn" data-go="quiz" data-ch="' + ch.id + '">刷题</button>' +
      '</div>' +
    '</div>';
  }

  /* ================= 考点 ================= */
  let pointFilter = { ch: 'all', tag: 'all', q: '' };

  function renderPoints() {
    app.innerHTML =
      '<div class="page-head"><h2>考点</h2><p>按章浏览，点击卡片即可标记「已掌握」。共 ' + totals().p + ' 条。</p></div>' +
      '<div class="toolbar" id="ptoolbar" style="flex-direction:column;align-items:stretch;gap:12px">' +
        '<label class="search">' + iconSearch() + '<input id="psearch" type="search" placeholder="搜索考点关键词，如 阈电位 / 渗透压 / 钠泵" value="' + esc(pointFilter.q) + '"></label>' +
        '<div class="chips" id="chchips"></div>' +
      '</div>' +
      '<div class="toolbar" style="margin-top:-8px" id="tagbar"></div>' +
      '<div class="section-head" style="margin-top:8px"><h3 style="font-size:16px">考点清单</h3><span class="count" id="pcount"></span></div>' +
      '<div class="point-grid" id="point-list"></div>';

    renderChapterChips(document.getElementById('chchips'), pointFilter.ch, (id) => { pointFilter.ch = id; renderPoints(); });
    const tags = ['all', '概念', '机制', '数字', '易错', '临床', '口诀'];
    document.getElementById('tagbar').innerHTML = '<div class="chips">' + tags.map((t) =>
      '<button class="chip ' + (pointFilter.tag === t ? 'on' : '') + '" data-tag="' + t + '">' + (t === 'all' ? '全部标签' : t) + '</button>'
    ).join('') + '</div>';
    document.getElementById('tagbar').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tag]');
      if (!b) return;
      pointFilter.tag = b.dataset.tag;
      renderPoints();
    });

    const input = document.getElementById('psearch');
    input.addEventListener('input', () => { pointFilter.q = input.value.trim(); paintPoints(); });

    paintPoints();

    document.getElementById('point-list').addEventListener('click', (e) => {
      const card = e.target.closest('.point-card');
      if (!card) return;
      const k = card.dataset.key;
      if (state.mastery[k]) delete state.mastery[k]; else state.mastery[k] = 1;
      card.classList.toggle('done');
      card.querySelector('.pc-check').textContent = state.mastery[k] ? '✓ 已掌握' : '标记掌握';
      save(); updateGlobalBar();
    });
  }

  function paintPoints() {
    const q = pointFilter.q.toLowerCase();
    const html = [];
    let shown = 0;
    CHAPTERS.forEach((ch) => {
      if (pointFilter.ch !== 'all' && pointFilter.ch !== ch.id) return;
      (ch.points || []).forEach((p, i) => {
        if (pointFilter.tag !== 'all' && p.tag !== pointFilter.tag) return;
        if (q && !((p.t + ' ' + p.b).toLowerCase().includes(q))) return;
        shown++;
        const k = keyOf('p', ch.id, i);
        const done = !!state.mastery[k];
        html.push(
          '<article class="point-card' + (done ? ' done' : '') + '" data-key="' + k + '">' +
            '<div class="pc-top">' +
              '<span class="tag tag-' + (TAG_CLASS[p.tag] || 'concept') + '">' + esc(p.tag || '考点') + '</span>' +
              '<span class="pg">' + esc(ch.name.replace(/^第.章\s*/, '')) + ' · p' + esc(p.page) + '</span>' +
            '</div>' +
            '<h4>' + esc(p.t) + '</h4>' +
            '<p>' + esc(p.b) + '</p>' +
            '<button class="pc-check">' + (done ? '✓ 已掌握' : '标记掌握') + '</button>' +
          '</article>'
        );
      });
    });
    const list = document.getElementById('point-list');
    if (list) list.innerHTML = html.length ? html.join('') : '<div class="empty" style="grid-column:1/-1"><strong>没有匹配的考点</strong>换个关键词或标签试试</div>';
    const c = document.getElementById('pcount');
    if (c) c.textContent = '显示 ' + shown + ' 条';
  }

  function renderChapterChips(el, active, onPick) {
    el.innerHTML = '<button class="chip ' + (active === 'all' ? 'on' : '') + '" data-id="all">全部</button>' +
      CHAPTERS.map((ch) => '<button class="chip ' + (active === ch.id ? 'on' : '') + '" data-id="' + ch.id + '">' + esc(ch.label || ch.name) + '</button>').join('');
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]');
      if (b) onPick(b.dataset.id);
    });
  }

  function iconSearch() {
    return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  }

  /* ================= 闪卡 ================= */
  let cardFilter = { ch: 'all', onlyUnknown: false };
  let deck = { order: [], i: 0, flipped: false, done: {}, built: false };

  function buildDeck() {
    const order = [];
    CHAPTERS.forEach((ch) => {
      if (cardFilter.ch !== 'all' && cardFilter.ch !== ch.id) return;
      (ch.cards || []).forEach((c, i) => {
        const k = keyOf('c', ch.id, i);
        if (cardFilter.onlyUnknown && state.cards[k] === 'know') return;
        order.push({ cid: ch.id, i, key: k });
      });
    });
    deck.order = order;
    deck.built = true;
    deck.i = 0;
    deck.flipped = false;
    deck.done = {};
  }
  function resetDeck() { buildDeck(); }

  function renderCards() {
    if (!deck.built) buildDeck();
    const known = deck.order.filter((d) => state.cards[d.key] === 'know').length;
    app.innerHTML =
      '<div class="page-head"><h2>闪卡</h2><p>先自己回答，再翻面核对。翻面后按「记住了 / 没记住」安排下一轮。</p></div>' +
      '<div class="toolbar">' +
        '<div class="chips" id="cchips"></div>' +
      '</div>' +
      '<div class="flash-wrap">' +
        '<div class="flash-meta"><span id="cpos"></span><div class="bar"><i id="cbar"></i></div><span id="cknown"></span></div>' +
        '<div class="flash-stage" id="stage"></div>' +
        '<div class="card-controls">' +
          '<button class="btn warn" id="btnAgain" disabled>没记住 <span class="kbd">←</span></button>' +
          '<button class="btn ok" id="btnKnow" disabled>记住了 <span class="kbd">→</span></button>' +
          '<button class="btn ghost" id="btnShuffle">洗牌</button>' +
          '<button class="btn ghost" id="btnOnly">' + (cardFilter.onlyUnknown ? '显示全部' : '只练没记住') + '</button>' +
        '</div>' +
        '<p style="color:var(--muted);font-size:12px;margin:2px 0 0">空格 / 回车 翻面 · 进度自动保存</p>' +
      '</div>';

    renderChapterChips(document.getElementById('cchips'), cardFilter.ch, (id) => {
      cardFilter.ch = id; buildDeck(); renderCards();
    });
    document.getElementById('btnShuffle').addEventListener('click', () => {
      for (let i = deck.order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck.order[i], deck.order[j]] = [deck.order[j], deck.order[i]];
      }
      deck.i = 0; deck.flipped = false; deck.done = {};
      paintCard();
    });
    document.getElementById('btnOnly').addEventListener('click', () => {
      cardFilter.onlyUnknown = !cardFilter.onlyUnknown; buildDeck(); renderCards();
    });
    document.getElementById('btnAgain').addEventListener('click', () => answerCard('again'));
    document.getElementById('btnKnow').addEventListener('click', () => answerCard('know'));
    document.getElementById('stage').addEventListener('click', flip);
    paintCard();
  }

  function flip() {
    if (!deck.order.length) return;
    deck.flipped = !deck.flipped;
    const fc = document.getElementById('fc');
    if (fc) fc.classList.toggle('flipped', deck.flipped);
    document.getElementById('btnAgain').disabled = !deck.flipped;
    document.getElementById('btnKnow').disabled = !deck.flipped;
  }

  function paintCard() {
    const total = deck.order.length;
    const pos = Math.min(deck.i + 1, total);
    const known = deck.order.filter((d) => state.cards[d.key] === 'know').length;
    const cpos = document.getElementById('cpos');
    if (cpos) cpos.textContent = total ? '第 ' + pos + ' / ' + total + ' 张' : '0 张';
    const cbar = document.getElementById('cbar');
    if (cbar) cbar.style.width = (total ? Math.round((Math.min(deck.i, total) / total) * 100) : 0) + '%';
    const ck = document.getElementById('cknown');
    if (ck) ck.textContent = '已记住 ' + known + ' 张';

    const stage = document.getElementById('stage');
    if (!stage) return;

    if (!total) {
      stage.innerHTML = '<div class="empty" style="background:var(--surface);border:1px solid var(--line);border-radius:20px"><strong>这个筛选下没有闪卡</strong>换一章，或关闭「只练没记住」</div>';
      return;
    }

    if (deck.i >= total) {
      stage.innerHTML =
        '<div class="result">' +
          '<div class="score">' + known + '/' + total + '</div>' +
          '<h3>这一轮过完了</h3>' +
          '<p>已记住 ' + known + ' 张，剩 ' + (total - known) + ' 张还在「没记住」。</p>' +
          '<button class="btn ok" id="btnRestart">再来一轮</button>' +
          (total - known > 0 ? ' <button class="btn" id="btnUnk">只练没记住的 ' + (total - known) + ' 张</button>' : '') +
        '</div>';
      document.getElementById('btnRestart').addEventListener('click', () => { buildDeck(); renderCards(); });
      const bu = document.getElementById('btnUnk');
      if (bu) bu.addEventListener('click', () => { cardFilter.onlyUnknown = true; buildDeck(); renderCards(); });
      return;
    }

    const item = deck.order[deck.i];
    const ch = chById(item.cid);
    const card = (ch.cards || [])[item.i];
    const knownNow = state.cards[item.key] === 'know';

    stage.innerHTML =
      '<div class="flashcard' + (deck.flipped ? ' flipped' : '') + '" id="fc" role="button" tabindex="0" aria-label="闪卡，点击翻面">' +
        '<div class="face front">' +
          '<div class="fc-top"><span class="tag tag-mech">' + esc(ch.name.replace(/^第.章\s*/, '')) + '</span><span style="margin-left:auto">p' + esc(card.page) + '</span></div>' +
          '<div class="fc-body"><div class="q">' + esc(card.q) + '</div></div>' +
          '<div class="fc-foot"><span class="hint">点击卡片翻面 · 先在心里作答</span><span>' + (knownNow ? '✓ 已记住' : '') + '</span></div>' +
        '</div>' +
        '<div class="face back">' +
          '<div class="fc-top"><span class="tag tag-num">答案</span><span style="margin-left:auto">p' + esc(card.page) + '</span></div>' +
          '<div class="fc-body"><div class="a">' + esc(card.a) + '</div></div>' +
          '<div class="fc-foot"><span class="hint">再点一次翻回正面</span><span>' + esc(ch.name) + '</span></div>' +
        '</div>' +
      '</div>';

    const again = document.getElementById('btnAgain');
    const know = document.getElementById('btnKnow');
    if (again) again.disabled = !deck.flipped;
    if (know) know.disabled = !deck.flipped;
    document.getElementById('fc').addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
    });
  }

  function answerCard(v) {
    if (!deck.flipped) return;
    const item = deck.order[deck.i];
    if (!item) return;
    if (v === 'know') state.cards[item.key] = 'know';
    else delete state.cards[item.key];
    save();
    deck.i++;
    deck.flipped = false;
    paintCard();
    updateGlobalBar();
  }

  document.addEventListener('keydown', (e) => {
    if (currentView() !== 'cards') return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); answerCard('again'); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); answerCard('know'); }
  });

  /* ================= 刷题 ================= */
  let quizFilter = { ch: 'all', n: 20 };
  let qs = { list: [], i: 0, answered: false, picked: -1, right: 0, wrong: 0, mode: 'normal' };

  function renderQuiz() {
    if (qs.list.length && qs.i < qs.list.length) { paintQuestion(); return; }
    if (qs.list.length && qs.i >= qs.list.length) { paintResult(); return; }
    paintQuizStart();
  }

  function paintQuizStart() {
    const wrongCount = state.wrong.filter((k) => questionByKey(k)).length;
    app.innerHTML =
      '<div class="page-head"><h2>刷题</h2><p>单选题，选完立即看解析。错题会自动收进错题本。</p></div>' +
      '<div class="quiz-shell">' +
        '<div class="q-card">' +
          '<h3 style="font-family:var(--serif);font-size:19px;margin:0 0 6px">选择范围</h3>' +
          '<p style="color:var(--muted);font-size:13px;margin:0 0 16px">共 ' + totals().q + ' 道题 · 已答 ' + (totals().right + totals().wrong) + ' 次</p>' +
          '<div class="chips" id="qchips"></div>' +
          '<div style="margin-top:18px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span style="font-size:13px;color:var(--muted)">本轮题量</span><div class="chips" id="qnchips"></div></div>' +
          '<div style="display:flex;gap:10px;margin-top:24px;flex-wrap:wrap">' +
            '<button class="btn ok" id="btnStart">开始练习</button>' +
            (wrongCount ? '<button class="btn" id="btnWrong">错题本（' + wrongCount + '）</button>' : '') +
          '</div>' +
        '</div>' +
      '</div>';

    renderChapterChips(document.getElementById('qchips'), quizFilter.ch, (id) => { quizFilter.ch = id; paintQuizStart(); });
    const qn = document.getElementById('qnchips');
    qn.innerHTML = [10, 20, 0].map((n) => '<button class="chip ' + (quizFilter.n === n ? 'on' : '') + '" data-n="' + n + '">' + (n ? n + ' 题' : '全部') + '</button>').join('');
    qn.addEventListener('click', (e) => {
      const b = e.target.closest('[data-n]');
      if (!b) return;
      quizFilter.n = Number(b.dataset.n);
      qn.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b));
    });
    document.getElementById('btnStart').addEventListener('click', () => startQuiz('normal'));
    const bw = document.getElementById('btnWrong');
    if (bw) bw.addEventListener('click', () => startQuiz('wrong'));
  }

  function allQuestions() {
    const out = [];
    CHAPTERS.forEach((ch) => (ch.quiz || []).forEach((q, i) => out.push({ cid: ch.id, i, q, key: keyOf('q', ch.id, i) })));
    return out;
  }
  function questionByKey(k) { return allQuestions().find((x) => x.key === k); }

  function startQuiz(mode) {
    let list;
    if (mode === 'wrong') {
      list = state.wrong.map(questionByKey).filter(Boolean);
    } else {
      list = allQuestions().filter((x) => quizFilter.ch === 'all' || x.cid === quizFilter.ch);
    }
    if (!list.length) { toast('这个范围还没有题目'); return; }
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    if (mode === 'normal' && quizFilter.n > 0) list = list.slice(0, quizFilter.n);
    qs = { list, i: 0, answered: false, picked: -1, right: 0, wrong: 0, mode, wrongKeys: [] };
    paintQuestion();
  }

  function paintQuestion() {
    const item = qs.list[qs.i];
    const ch = chById(item.cid);
    const q = item.q;
    const letters = ['A', 'B', 'C', 'D', 'E'];

    const dots = qs.list.length <= 16
      ? qs.list.map((_, idx) => {
          let cls = 'dot' + (idx < qs.i ? ' done' : '') + (idx === qs.i ? ' cur' : '');
          return '<span class="' + cls + '"></span>';
        }).join('')
      : '<div class="q-bar"><i style="width:' + Math.round((qs.i / qs.list.length) * 100) + '%"></i></div>';

    app.innerHTML =
      '<div class="page-head"><h2>' + (qs.mode === 'wrong' ? '错题本' : '刷题') + '</h2>' +
        '<p id="qsub">' + (quizFilter.ch === 'all' && qs.mode === 'normal' ? '全部章节' : esc(ch.name)) + ' · ' + qs.list.length + ' 题</p></div>' +
      '<div class="quiz-shell">' +
        '<div class="q-card">' +
          '<div class="q-meta"><span class="tag tag-concept">第 ' + (qs.i + 1) + ' / ' + qs.list.length + ' 题</span>' +
            '<span>p' + esc(q.page) + '</span><span style="margin-left:auto">难度 ' + '●'.repeat(q.level || 2) + '</span></div>' +
          '<div class="q-stem">' + esc(q.stem) + '</div>' +
          '<div class="opts" id="opts">' + q.options.map((o, idx) =>
            '<button class="opt" data-i="' + idx + '"' + (qs.answered ? ' disabled' : '') + '>' +
              '<span class="k">' + letters[idx] + '</span><span>' + esc(o) + '</span></button>'
          ).join('') + '</div>' +
          '<div id="explainbox"></div>' +
          '<div class="q-foot"><div class="q-progress">' + dots + '</div>' +
            '<span style="color:var(--muted);font-size:12px" id="qscore">正确 ' + qs.right + ' · 错误 ' + qs.wrong + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('opts').addEventListener('click', (e) => {
      const b = e.target.closest('.opt');
      if (!b || qs.answered) return;
      pick(Number(b.dataset.i));
    });

    if (qs.answered) showAnswered();
  }

  function pick(idx) {
    const item = qs.list[qs.i];
    const q = item.q;
    qs.answered = true;
    qs.picked = idx;
    const rec = state.quiz[item.key] || { r: 0, w: 0 };
    if (idx === q.answer) {
      qs.right++; rec.r = (rec.r || 0) + 1;
      state.wrong = state.wrong.filter((k) => k !== item.key);
    } else {
      qs.wrong++; rec.w = (rec.w || 0) + 1;
      if (!state.wrong.includes(item.key)) state.wrong.push(item.key);
      if (!qs.wrongKeys.includes(item.key)) qs.wrongKeys.push(item.key);
    }
    state.quiz[item.key] = rec;
    save();
    showAnswered();
    document.getElementById('qscore').textContent = '正确 ' + qs.right + ' · 错误 ' + qs.wrong;
  }

  function showAnswered() {
    const item = qs.list[qs.i];
    const q = item.q;
    const opts = document.querySelectorAll('#opts .opt');
    opts.forEach((b, idx) => {
      b.disabled = true;
      if (idx === q.answer) b.classList.add('correct');
      else if (idx === qs.picked) b.classList.add('wrong');
      else b.classList.add('dim');
    });
    const ok = qs.picked === q.answer;
    document.getElementById('explainbox').innerHTML =
      '<div class="explain"><b>' + (ok ? '答对了' : '正确答案：' + 'ABCDE'[q.answer]) + '</b>　' + esc(q.explain) +
      '<span class="pgref">出处：' + esc(chName(item.cid)) + ' p' + esc(q.page) + '</span></div>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:14px">' +
        '<button class="btn ok" id="btnNext">' + (qs.i + 1 >= qs.list.length ? '看结果' : '下一题') + '</button>' +
      '</div>';
    document.getElementById('btnNext').addEventListener('click', () => {
      qs.i++;
      qs.answered = false;
      qs.picked = -1;
      if (qs.i >= qs.list.length) paintResult(); else paintQuestion();
    });
  }

  function paintResult() {
    const total = qs.list.length;
    const score = total ? Math.round((qs.right / total) * 100) : 0;
    const wrongItems = (qs.wrongKeys || []).map(questionByKey).filter(Boolean);
    app.innerHTML =
      '<div class="page-head"><h2>练习结果</h2><p>' + (qs.mode === 'wrong' ? '错题本' : '本轮') + ' · 共 ' + total + ' 题</p></div>' +
      '<div class="quiz-shell"><div class="result">' +
        '<div class="score">' + score + '<span style="font-size:22px">分</span></div>' +
        '<h3>' + (score >= 90 ? '很稳，可以加新内容了' : score >= 70 ? '基本掌握，错题再看一遍' : '需要回炉：先看对应考点') + '</h3>' +
        '<p>正确 ' + qs.right + ' 题 · 错误 ' + qs.wrong + ' 题</p>' +
        '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">' +
          '<button class="btn ok" id="btnAgainQuiz">再练一轮</button>' +
          (wrongItems.length ? '<button class="btn" id="btnWrongAgain">只练本轮错题</button>' : '') +
          '<button class="btn ghost" id="btnHome">回概览</button>' +
        '</div>' +
        (wrongItems.length ? '<div style="margin-top:26px;text-align:left"><h4 style="font-family:var(--serif);font-size:16px">本轮错题' + (wrongItems.length > 12 ? '（前 12 道）' : '') + '</h4>' +
          wrongItems.slice(0, 12).map((x) => '<div style="padding:10px 0;border-bottom:1px solid var(--line-2);font-size:13.5px">' +
            '<span style="color:var(--muted);font-size:12px">' + esc(chName(x.cid)) + ' · p' + esc(x.q.page) + '</span><br>' + esc(x.q.stem) +
            '<div style="color:var(--teal);margin-top:4px">' + esc(x.q.explain) + '</div></div>').join('') +
          (wrongItems.length > 12 ? '<p style="color:var(--muted);font-size:12.5px;margin:12px 0 0">另有 ' + (wrongItems.length - 12) + ' 道错题，可在「错题本」中继续练。</p>' : '') + '</div>' : '') +
      '</div></div>';

    document.getElementById('btnAgainQuiz').addEventListener('click', () => startQuiz(qs.mode));
    document.getElementById('btnHome').addEventListener('click', () => go('home'));
    const bw = document.getElementById('btnWrongAgain');
    if (bw) bw.addEventListener('click', () => {
      const list = wrongItems.slice();
      if (!list.length) return;
      qs.list = list; qs.i = 0; qs.answered = false; qs.picked = -1; qs.right = 0; qs.wrong = 0;
      paintQuestion();
    });
  }

  /* ---------- 启动 ---------- */
  if (!CHAPTERS.length) {
    app.innerHTML = '<div class="empty"><strong>还没有数据</strong>请先生成 data/data.js</div>';
  } else {
    render();
  }
})();
