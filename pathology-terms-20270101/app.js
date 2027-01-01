/* 病理名解 · 背诵 */
(() => {
  'use strict';

  const DATA = window.PATHO_DATA;
  if (!DATA) {
    document.getElementById('app').innerHTML = '<p style="padding:40px;text-align:center">数据文件没有加载，请检查 data.js。</p>';
    return;
  }

  const STORAGE_KEY = 'pathology-terms-study-v1';
  const MODE_LABEL = { fill: '填空', choice: '选择', recite: '背诵' };
  const DEF_DIR_LABEL = { en: '看英文', zh: '看中文' };
  const LEVEL_LABEL = { known: '会', fuzzy: '模糊', unknown: '不熟', unlearned: '未学' };
  const ALLOWED_LEVELS = ['known', 'fuzzy', 'unknown'];

  /* ---------------- icons ---------------- */
  const ICON = {
    arrow: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    arrowLeft: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H6M11 6l-6 6 6 6"/></svg>',
    check: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    x: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    hint: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10c.7.6 1 1.2 1 2h6c0-.8.3-1.4 1-2a6 6 0 0 0-4-10Z"/></svg>',
    flip: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.6-5.7L20 8M20 4v4h-4M20 12a8 8 0 0 1-13.6 5.7L4 16M4 20v-4h4"/></svg>',
    search: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    pen: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>'
  };

  const toastEl = document.getElementById('toast');

  /* ---------------- data index ---------------- */
  const TERM_MAP = {};
  const CHAPTER_MAP = {};
  const ALL_TERMS = [];
  const TERM_INDEX = {};

  DATA.chapters.forEach((chapter, chapterIndex) => {
    chapter.position = chapterIndex + 1;
    CHAPTER_MAP[chapter.id] = chapter;
    chapter.terms.forEach((term) => {
      term.chapterId = chapter.id;
      term.chapter = chapter;
      TERM_MAP[term.id] = term;
      TERM_INDEX[term.id] = ALL_TERMS.length;
      ALL_TERMS.push(term);
    });
  });

  const DEFAULT_CHAPTER_ID = CHAPTER_MAP['ch-04']
    ? 'ch-04'
    : (DATA.chapters[0] && DATA.chapters[0].id) || '';

  /* ---------------- small utilities ---------------- */
  function esc(value) {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value ?? '').replace(/[&<>"']/g, (ch) => map[ch]);
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function motionBehavior() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  }

  function rerenderWithScroll(renderFn) {
    const y = window.scrollY;
    renderFn();
    window.scrollTo(0, y);
  }

  function normEn(value) {
    return String(value ?? '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[ςσ]/g, 's')
      .replace(/α/g, 'alpha')
      .replace(/β/g, 'beta')
      .replace(/γ/g, 'gamma')
      .replace(/δ/g, 'delta')
      .replace(/κ/g, 'kappa')
      .replace(/λ/g, 'lambda')
      .replace(/μ/g, 'mu')
      .replace(/[^a-z0-9]/g, '');
  }

  function normZh(value) {
    return String(value ?? '')
      .normalize('NFKC')
      .replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, '');
  }

  function normByLang(value, lang) {
    return lang === 'zh' ? normZh(value) : normEn(value);
  }

  function editDistance(a, b) {
    const rows = a.length + 1;
    const cols = b.length + 1;
    let prev = Array.from({ length: cols }, (_, i) => i);
    for (let i = 1; i < rows; i += 1) {
      const curr = [i];
      for (let j = 1; j < cols; j += 1) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      prev = curr;
    }
    return prev[cols - 1];
  }

  function checkAnswer(user, accepts, lang) {
    const normalized = normByLang(user, lang);
    if (!normalized) return { status: 'wrong', normalized };
    const normalizedAccepts = (accepts || []).map((item) => normByLang(item, lang)).filter(Boolean);
    if (normalizedAccepts.includes(normalized)) return { status: 'correct', normalized };
    if (lang === 'zh') return { status: 'wrong', normalized };

    for (const expected of normalizedAccepts) {
      const allowed = expected.length <= 6 ? 0 : expected.length <= 10 ? 1 : 2;
      if (!allowed) continue;
      if (editDistance(normalized, expected) <= allowed) {
        return { status: 'almost', normalized };
      }
    }
    return { status: 'wrong', normalized };
  }

  function sameAnswer(a, b, lang) {
    const na = normByLang(a, lang);
    return Boolean(na) && na === normByLang(b, lang);
  }

  function hashSeed(text) {
    let h = 2166136261;
    for (const ch of String(text)) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededShuffle(list, seed) {
    const arr = list.slice();
    let s = hashSeed(seed);
    const rand = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function normSearch(value) {
    return String(value ?? '').normalize('NFKC').toLowerCase().replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, '');
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toastEl.classList.remove('is-visible'), 2400);
  }

  /* ---------------- local progress ---------------- */
  function freshChapterStore() {
    return {
      mastery: {},
      wrongCounts: {},
      quiz: {
        attempts: 0,
        best: 0,
        last: 0,
        totalCorrect: 0,
        totalAnswered: 0,
        lastAt: null
      }
    };
  }

  function defaultStore() {
    return {
      prefs: {
        chapterId: DEFAULT_CHAPTER_ID,
        dir: 'en-zh',
        mode: 'fill'
      },
      chapters: {}
    };
  }

  function safeNonNegativeInt(value) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
  }

  function normalizeChapterStore(chapter, raw) {
    const target = freshChapterStore();
    if (!raw || typeof raw !== 'object') return target;
    const termIds = new Set(chapter.terms.map((term) => term.id));

    if (raw.mastery && typeof raw.mastery === 'object') {
      Object.keys(raw.mastery).forEach((id) => {
        const level = raw.mastery[id];
        if (termIds.has(id) && ALLOWED_LEVELS.includes(level)) target.mastery[id] = level;
      });
    }

    // The first preview stored name recall and definition recall separately.
    // Fold both into the single card mastery used now, keeping the less
    // certain of the two ratings when both exist.
    if (raw.defMastery && typeof raw.defMastery === 'object') {
      const rank = { unknown: 1, fuzzy: 2, known: 3 };
      Object.keys(raw.defMastery).forEach((id) => {
        const level = raw.defMastery[id];
        if (!termIds.has(id) || !ALLOWED_LEVELS.includes(level)) return;
        if (!target.mastery[id]) target.mastery[id] = level;
        else if ((rank[level] || 0) < (rank[target.mastery[id]] || 0)) target.mastery[id] = level;
      });
    }

    if (raw.wrongCounts && typeof raw.wrongCounts === 'object') {
      Object.keys(raw.wrongCounts).forEach((id) => {
        const count = safeNonNegativeInt(raw.wrongCounts[id]);
        if (termIds.has(id) && count > 0) target.wrongCounts[id] = count;
      });
    }

    if (raw.quiz && typeof raw.quiz === 'object') {
      target.quiz.attempts = safeNonNegativeInt(raw.quiz.attempts);
      target.quiz.best = Math.max(0, Math.min(100, safeNonNegativeInt(raw.quiz.best)));
      target.quiz.last = Math.max(0, Math.min(100, safeNonNegativeInt(raw.quiz.last)));
      target.quiz.totalCorrect = safeNonNegativeInt(raw.quiz.totalCorrect);
      target.quiz.totalAnswered = safeNonNegativeInt(raw.quiz.totalAnswered);
      target.quiz.lastAt = typeof raw.quiz.lastAt === 'string' ? raw.quiz.lastAt : null;
    }
    return target;
  }

  function normalizeStore(raw) {
    const base = defaultStore();
    if (!raw || typeof raw !== 'object') return base;

    if (raw.prefs && typeof raw.prefs === 'object') {
      if (CHAPTER_MAP[raw.prefs.chapterId]) base.prefs.chapterId = raw.prefs.chapterId;
      if (['fill', 'choice', 'recite'].includes(raw.prefs.mode)) base.prefs.mode = raw.prefs.mode;
    }

    if (raw.chapters && typeof raw.chapters === 'object') {
      DATA.chapters.forEach((chapter) => {
        if (raw.chapters[chapter.id]) {
          base.chapters[chapter.id] = normalizeChapterStore(chapter, raw.chapters[chapter.id]);
        }
      });
    }
    return base;
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultStore();
      return normalizeStore(JSON.parse(raw));
    } catch (error) {
      return defaultStore();
    }
  }

  let store = loadStore();
  const prefs = store.prefs;

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (error) {
      /* 无痕模式或空间不足时，页面练习本身仍可继续 */
    }
  }

  function chapterStore(chapterId) {
    if (!store.chapters[chapterId]) store.chapters[chapterId] = freshChapterStore();
    return store.chapters[chapterId];
  }

  function readChapterStore(chapterId) {
    return store.chapters[chapterId] || null;
  }

  function currentChapter() {
    return CHAPTER_MAP[prefs.chapterId] || DATA.chapters[0];
  }

  function wrongCountOf(term) {
    const chapterStoreData = readChapterStore(term.chapterId);
    return chapterStoreData && chapterStoreData.wrongCounts[term.id]
      ? chapterStoreData.wrongCounts[term.id]
      : 0;
  }

  function masteryOf(term) {
    const chapterStoreData = readChapterStore(term.chapterId);
    if (!chapterStoreData) return 'unlearned';
    return chapterStoreData.mastery[term.id] || 'unlearned';
  }

  function adjustWrongCount(termId, delta) {
    const term = TERM_MAP[termId];
    if (!term) return;
    const counts = chapterStore(term.chapterId).wrongCounts;
    const current = counts[termId] || 0;
    const next = Math.max(0, current + delta);
    if (next > 0) counts[termId] = next;
    else delete counts[termId];
  }

  function chapterMasteryCounts(chapter) {
    const chapterStoreData = readChapterStore(chapter.id);
    const levels = chapterStoreData ? chapterStoreData.mastery : {};
    let known = 0;
    let fuzzy = 0;
    let unknown = 0;
    chapter.terms.forEach((term) => {
      const level = levels[term.id] || 'unlearned';
      if (level === 'known') known += 1;
      else if (level === 'fuzzy') fuzzy += 1;
      else if (level === 'unknown') unknown += 1;
    });
    return { known, fuzzy, unknown, unlearned: chapter.terms.length - known - fuzzy - unknown };
  }

  function chapterWrongItems(chapter) {
    const chapterStoreData = readChapterStore(chapter.id);
    if (!chapterStoreData) return [];
    const counts = chapterStoreData.wrongCounts;
    return chapter.terms.filter((term) => (counts[term.id] || 0) > 0);
  }

  function hasLearningActivity() {
    return Object.values(store.chapters).some((chapterStoreData) => (
      Object.keys(chapterStoreData.mastery).length > 0
      || Object.keys(chapterStoreData.wrongCounts).length > 0
      || chapterStoreData.quiz.attempts > 0
    ));
  }

  function allMasteryCounts() {
    let known = 0;
    let fuzzy = 0;
    let unknown = 0;
    ALL_TERMS.forEach((term) => {
      const level = masteryOf(term);
      if (level === 'known') known += 1;
      else if (level === 'fuzzy') fuzzy += 1;
      else if (level === 'unknown') unknown += 1;
    });
    return { known, fuzzy, unknown, unlearned: ALL_TERMS.length - known - fuzzy - unknown };
  }

  function allQuizStats() {
    return Object.values(store.chapters).reduce((total, chapterStoreData) => {
      total.attempts += chapterStoreData.quiz.attempts;
      total.correct += chapterStoreData.quiz.totalCorrect;
      total.answered += chapterStoreData.quiz.totalAnswered;
      return total;
    }, { attempts: 0, correct: 0, answered: 0 });
  }

  function getAllWrongItems() {
    const items = [];
    ALL_TERMS.forEach((term) => {
      const count = wrongCountOf(term);
      if (count > 0) items.push({ term, count });
    });
    items.sort((a, b) => (
      b.count - a.count
      || (a.term.chapter.position - b.term.chapter.position)
      || (TERM_INDEX[a.term.id] - TERM_INDEX[b.term.id])
    ));
    return items;
  }

  /* ---------------- route ---------------- */
  let route = { name: 'terms', query: new URLSearchParams() };
  let termSession = null;
  let defSession = null;
  let pendingFocusTermId = null;
  let listState = { query: '', chapter: 'all' };

  function parseRoute() {
    const raw = (location.hash || '#/terms').replace(/^#\/?/, '');
    const [pathPart, queryPart] = raw.split('?');
    const segments = pathPart.split('/').filter(Boolean);
    const query = new URLSearchParams(queryPart || '');
    if (!segments.length) return { name: 'terms', query };
    if (segments[0] === 'definitions') {
      history.replaceState(null, '', '#/terms');
      return { name: 'terms', query };
    }
    if (segments[0] === 'overview') {
      history.replaceState(null, '', '#/list');
      return { name: 'list', query };
    }
    if (['terms', 'list', 'records'].includes(segments[0])) {
      return { name: segments[0], query };
    }
    return { name: 'terms', query };
  }

  function updateTopnav() {
    document.querySelectorAll('.topnav-link').forEach((link) => {
      const target = link.dataset.nav;
      let active = false;
      if (target === 'practice') active = route.name === 'terms';
      if (target === 'list') active = route.name === 'list';
      if (target === 'records') active = route.name === 'records';
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function updateDocumentTitle() {
    const chapter = currentChapter();
    const chapterLabel = `${chapter.label} ${chapter.title}`;
    const titles = {
      terms: `术语卡 · ${chapterLabel} · 病理名解`,
      list: '词表 · 病理名解',
      records: '记录 · 病理名解'
    };
    document.title = titles[route.name] || '病理名解 · 名词解释背诵';
  }

  function consumeTermFocus() {
    if (route.name !== 'terms') return;
    const termId = route.query.get('term');
    if (!termId) return;
    const term = TERM_MAP[termId];
    if (!term) {
      route.query.delete('term');
      history.replaceState(null, '', '#/terms');
      return;
    }
    if (prefs.chapterId !== term.chapterId) {
      prefs.chapterId = term.chapterId;
      saveStore();
    }
    termSession = null;
    defSession = null;
    pendingFocusTermId = term.id;
    route.query.delete('term');
    history.replaceState(null, '', '#/terms');
  }

  function renderRoute() {
    route = parseRoute();
    consumeTermFocus();
    updateTopnav();
    updateDocumentTitle();

    switch (route.name) {
      case 'terms':
        prepareTermSession();
        renderTermsView();
        break;
      case 'list':
        renderListView();
        break;
      case 'records':
        renderRecordsView();
        break;
      default:
        prepareTermSession();
        renderTermsView();
    }
    window.scrollTo(0, 0);
  }

  function switchChapter(chapterId) {
    if (!CHAPTER_MAP[chapterId] || chapterId === prefs.chapterId) return;
    prefs.chapterId = chapterId;
    saveStore();
    termSession = null;
    defSession = null;
    pendingFocusTermId = null;
    updateDocumentTitle();
    if (route.name === 'terms') {
      prepareTermSession();
      renderTermsView();
    } else if (route.name === 'list') {
      renderListView();
    } else if (route.name === 'records') {
      renderRecordsView();
    }
    window.scrollTo(0, 0);
  }

  /* ---------------- sessions ---------------- */
  function makeTermSession() {
    const chapter = currentChapter();
    const wrongOnly = route.name === 'terms' && route.query.get('wrong') === '1';
    const pool = wrongOnly ? chapterWrongItems(chapter) : chapter.terms;
    return {
      key: [chapter.id, prefs.dir, prefs.mode, wrongOnly ? 'wrong' : 'all'].join('|'),
      chapterId: chapter.id,
      dir: prefs.dir,
      mode: prefs.mode,
      wrongOnly,
      order: pool.map((term) => term.id),
      index: 0,
      states: {},
      log: [],
      finished: false,
      finalized: false
    };
  }

  function prepareTermSession() {
    const chapter = currentChapter();
    const wrongOnly = route.name === 'terms' && route.query.get('wrong') === '1';
    const key = [chapter.id, prefs.dir, prefs.mode, wrongOnly ? 'wrong' : 'all'].join('|');
    if (!termSession || termSession.key !== key) termSession = makeTermSession();
    if (pendingFocusTermId) {
      const index = termSession.order.indexOf(pendingFocusTermId);
      const term = TERM_MAP[pendingFocusTermId];
      if (index >= 0) {
        termSession.index = index;
        termSession.finished = false;
        if (term) showToast(`已定位到「${term.en}」`);
      }
      pendingFocusTermId = null;
    }
  }

  function makeDefSession() {
    const chapter = currentChapter();
    return {
      key: [chapter.id, 'def', prefs.defDir].join('|'),
      chapterId: chapter.id,
      dir: prefs.defDir,
      order: chapter.terms.map((term) => term.id),
      index: 0,
      states: {},
      finished: false
    };
  }

  function prepareDefSession() {
    const chapter = currentChapter();
    const key = [chapter.id, 'def', prefs.defDir].join('|');
    if (!defSession || defSession.key !== key) defSession = makeDefSession();
  }

  function activeSession(view) {
    return view === 'definitions' ? defSession : termSession;
  }

  function currentTermOf(session) {
    if (!session || !session.order.length) return null;
    return TERM_MAP[session.order[session.index]] || null;
  }

  function setMastery(term, level) {
    chapterStore(term.chapterId).mastery[term.id] = level;
  }

  /* ---------------- shared UI ---------------- */
  function renderFooter() {
    return `<footer class="site-footer">
      <span>内容来源：《${esc(DATA.meta.source)}》 · ${DATA.meta.chapterCount} 章 / ${DATA.meta.sourceCount} 条原文 / ${DATA.meta.termCount} 张卡</span>
      <span>进度只保存在这台设备的浏览器${DATA.meta.noteCount ? ` · ${DATA.meta.noteCount} 处校对以「校注」标出` : ''}</span>
    </footer>`;
  }

  function renderChapterSelect() {
    return `<label class="chapter-select">
      <span class="control-label">切换章节</span>
      <select data-chapter-select aria-label="选择章节">
        ${DATA.chapters
          .map((chapter) => `<option value="${esc(chapter.id)}"${chapter.id === currentChapter().id ? ' selected' : ''}>${esc(chapter.label)} · ${esc(chapter.title)}</option>`)
          .join('')}
      </select>
    </label>`;
  }

  function renderChapterPager() {
    const chapter = currentChapter();
    const index = DATA.chapters.findIndex((item) => item.id === chapter.id);
    const prev = index > 0 ? DATA.chapters[index - 1] : null;
    const next = index >= 0 && index < DATA.chapters.length - 1 ? DATA.chapters[index + 1] : null;
    return `<div class="chapter-pager" role="group" aria-label="章节翻页">
      <button type="button" class="chip-btn chapter-step-btn" data-chapter-step="-1"${prev ? '' : ' disabled'}${prev ? ` title="上一章：${esc(prev.label)} ${esc(prev.title)}"` : ' title="已经是第一章"'}>${ICON.arrowLeft}<span>上一章</span></button>
      <button type="button" class="chip-btn chapter-step-btn" data-chapter-step="1"${next ? '' : ' disabled'}${next ? ` title="下一章：${esc(next.label)} ${esc(next.title)}"` : ' title="已经是最后一章"'}><span>下一章</span>${ICON.arrow}</button>
    </div>`;
  }

  function chapterCountText(chapter) {
    if (chapter.sourceCount === chapter.termCount) return `${chapter.termCount} 张术语卡`;
    return `${chapter.termCount} 张术语卡 · 来自 ${chapter.sourceCount} 条原文`;
  }

  function renderPracticeHead() {
    const chapter = currentChapter();
    return `<header class="practice-head">
      <div class="practice-head-row">
        <div>
          <p class="eyebrow"><span class="eyebrow-line"></span> CHAPTER ${pad2(chapter.no)}</p>
          <h1 class="page-title">${esc(chapter.title)}</h1>
          <p class="page-subtitle">${esc(chapter.titleEn)} <span class="dot-sep">·</span> ${esc(chapterCountText(chapter))}</p>
        </div>
        <div class="chapter-tools">
          ${renderChapterSelect()}
          ${renderChapterPager()}
        </div>
      </div>
    </header>`;
  }

  function renderSegmented(prefKey, label, options, current) {
    return `<div class="segmented" role="group" aria-label="${esc(label)}">${options
      .map((option) => {
        const active = option.value === current;
        return `<button type="button" class="seg-btn${active ? ' is-active' : ''}" data-pref="${esc(prefKey)}" data-value="${esc(option.value)}" aria-pressed="${active}">${esc(option.label)}</button>`;
      })
      .join('')}</div>`;
  }

  function renderWorkspaceBar() {
    return `<div class="workspace-bar">
      <p class="workspace-note">每张卡背面都附名词解释</p>
      <div class="mode-controls">
        <div class="control-group">
            <span class="control-label">练法</span>
            ${renderSegmented('mode', '练习方式', [{ value: 'fill', label: '填空' }, { value: 'choice', label: '选择' }, { value: 'recite', label: '背诵' }], prefs.mode)}
          </div>
      </div>
    </div>`;
  }

  function renderProgress(session, view) {
    const total = session.order.length;
    const current = Math.min(session.index + 1, total);
    const width = total ? Math.round((current / total) * 100) : 0;
    const prevDisabled = session.index <= 0;
    const nextDisabled = session.index >= total - 1;
    let modeLabel = '';
    if (view === 'definitions') {
      modeLabel = `名解 · ${DEF_DIR_LABEL[session.dir] || '看英文'}`;
    } else if (session.mode === 'recite') {
      modeLabel = '背诵';
    } else {
      modeLabel = MODE_LABEL[session.mode];
    }
    return `<div class="progress-row">
      <span class="progress-text">第 ${current} / ${total} 张</span>
      <div class="progress-track" aria-hidden="true"><span style="width:${width}%"></span></div>
      <span class="progress-mode">${esc(modeLabel)}</span>
      <div class="progress-pager" role="group" aria-label="翻页">
        <button type="button" class="chip-btn" data-step="-1"${prevDisabled ? ' disabled' : ''} aria-label="上一张">${ICON.arrowLeft}<span>上一张</span></button>
        <button type="button" class="chip-btn" data-step="1"${nextDisabled ? ' disabled' : ''} aria-label="下一张"><span>下一张</span>${ICON.arrow}</button>
      </div>
    </div>`;
  }

  function renderTags(term) {
    const tags = [`<span class="tag tag-moss">${esc(term.chapter.label)}</span>`];
    const count = wrongCountOf(term);
    if (count > 0) tags.push(`<span class="tag tag-wrong">待巩固 ${count}</span>`);
    if (term.groupIds && term.groupIds.length > 1) tags.push(`<span class="tag">同组 ${term.groupIds.length} 词</span>`);
    return tags.join('');
  }

  function renderEnBlock(term) {
    if (term.abbr && term.expansion) {
      return `<span class="prompt-abbr">${esc(term.abbr)}</span><span class="prompt-expansion">${esc(term.expansion)}</span>`;
    }
    return esc(term.en);
  }

  function renderPrompt(term, lang) {
    if (lang === 'en') {
      const text = term.abbr || term.en;
      const long = !term.abbr && term.en.length > 28;
      return `<h2 class="term-prompt is-en${long ? ' is-long' : ''}">${renderEnBlock(term)}</h2>`;
    }
    return `<h2 class="term-prompt${term.zh.length > 14 ? ' is-long' : ''}">${esc(term.zh)}</h2>`;
  }

  function renderEnAnswerValue(term) {
    return `<div class="answer-value answer-value-en">${renderEnBlock(term)}</div>`;
  }

  function renderMasteryDot(level, label) {
    return `<i class="mastery-dot level-${level}" title="${esc(label)}：${esc(LEVEL_LABEL[level])}"></i>`;
  }

  function renderMasteryDots(term) {
    const level = masteryOf(term);
    return `<span class="mastery-dots" aria-label="掌握：${esc(LEVEL_LABEL[level])}">
      ${renderMasteryDot(level, '掌握')}
    </span>`;
  }

  function getTermSides(term, dir) {
    const zhToEn = dir === 'zh-en';
    return {
      prompt: zhToEn ? term.zh : term.en,
      promptLang: zhToEn ? 'zh' : 'en',
      answer: zhToEn ? term.en : term.zh,
      answerLang: zhToEn ? 'en' : 'zh',
      accept: zhToEn ? (term.aliasesEn || [term.en]) : (term.zhAliases || [term.zh])
    };
  }

  function termAliases(term, lang) {
    return lang === 'zh' ? (term.zhAliases || [term.zh]) : (term.aliasesEn || [term.en]);
  }

  function buildChoices(term, lang, dir) {
    const norm = lang === 'zh' ? normZh : normEn;
    const answer = lang === 'zh' ? term.zh : term.en;
    const targetAliases = new Set(termAliases(term, lang).map(norm).filter(Boolean));
    targetAliases.add(norm(answer));
    const sameChapter = term.chapter.terms.filter((candidate) => candidate.id !== term.id);
    const remaining = ALL_TERMS.filter((candidate) => candidate.id !== term.id && candidate.chapterId !== term.chapterId);
    const seed = `${term.id}|${lang}|${dir}`;
    const candidates = [...seededShuffle(sameChapter, `${seed}|same`), ...seededShuffle(remaining, `${seed}|all`)];
    const used = new Set([norm(answer)]);
    const distractors = [];

    const overlapsTarget = (candidate) => {
      const aliases = termAliases(candidate, lang).map(norm).filter(Boolean);
      const display = norm(lang === 'zh' ? candidate.zh : candidate.en);
      return aliases.some((item) => targetAliases.has(item)) || targetAliases.has(display);
    };

    candidates.forEach((candidate) => {
      if (distractors.length >= 3) return;
      if (overlapsTarget(candidate)) return;
      const text = lang === 'zh' ? candidate.zh : candidate.en;
      const key = norm(text);
      if (!key || used.has(key)) return;
      used.add(key);
      distractors.push(text);
    });

    return seededShuffle([answer, ...distractors], `${seed}|options`);
  }

  function instructionFor(view, session, term) {
    if (view === 'definitions') {
      return session.dir === 'en'
        ? '看英文术语，说出中文名和名词解释'
        : '看中文名，说出英文术语和名词解释';
    }
    if (session.mode === 'recite') return '先回忆中文名和名词解释，再翻面';
    const zhToEn = session.dir === 'zh-en';
    if (session.mode === 'choice') {
      return zhToEn ? '看中文，选出英文术语' : '看英文，选出中文术语';
    }
    return zhToEn ? '看中文，写英文' : '看英文，写中文';
  }

  function placeholderFor(session) {
    return session.dir === 'zh-en' ? 'Type the English term…' : '写出对应的中文术语…';
  }

  function footnoteFor(view, session) {
    if (view === 'definitions') return '先回忆，再翻面；标记会按「名解掌握」单独记录。';
    if (session.mode === 'recite') return '背诵不记分；标记会作为这张卡的整体掌握保存。';
    return '提交后立即反馈；错词会记入「记录」。';
  }

  function cardTopHtml(view, session, term) {
    return `<div class="card-top">
      <div class="card-tags">${renderTags(term)}</div>
      <span class="card-counter">第 ${session.index + 1} / ${session.order.length} 张${view === 'terms' && session.mode !== 'recite' ? ' · ' + esc(MODE_LABEL[session.mode]) : ''}</span>
    </div>`;
  }

  function renderQuestionStage(view, session, term) {
    let interaction = '';
    if (view === 'definitions' || session.mode === 'recite') {
      interaction = `<div class="reveal-wrap">
        <button type="button" class="btn btn-primary reveal-btn" data-action="reveal">${ICON.flip}翻面看答案</button>
        <p class="term-muted">把中文名和名词解释都回忆一遍，再看。</p>
      </div>`;
    } else if (session.mode === 'choice') {
      const sides = getTermSides(term, session.dir);
      const options = buildChoices(term, sides.answerLang, session.dir);
      const optionLangClass = sides.answerLang === 'zh' ? ' is-zh' : '';
      interaction = `<div class="term-options" role="group" aria-label="选项">
        ${options
          .map((option, index) => `<button type="button" class="term-option${optionLangClass}" data-option-index="${index}">
            <span class="option-letter">${String.fromCharCode(65 + index)}</span>
            <span class="option-text">${esc(option)}</span>
          </button>`)
          .join('')}
      </div>`;
    } else {
      interaction = `<form class="term-fill-form" data-term-form novalidate>
        <input class="term-fill-input" type="text" name="answer" placeholder="${esc(placeholderFor(session))}" aria-label="${session.dir === 'zh-en' ? '填写英文答案' : '填写中文答案'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
        <button type="submit" class="btn btn-primary">检查 ${ICON.arrow}</button>
      </form>`;
    }

    const promptLang = view === 'definitions'
      ? session.dir
      : getTermSides(term, session.dir).promptLang;

    return `<article class="term-card">
      ${cardTopHtml(view, session, term)}
      <p class="card-instruction">${esc(instructionFor(view, session, term))}</p>
      ${renderPrompt(term, promptLang)}
      ${interaction}
      <p class="card-footnote">${esc(footnoteFor(view, session))}</p>
    </article>`;
  }

  function renderGroupBlock(term) {
    if (!term.groupIds || term.groupIds.length <= 1) return '';
    const chips = term.groupIds.map((id) => {
      const sibling = TERM_MAP[id];
      if (!sibling) return '';
      return `<span class="group-chip${sibling.id === term.id ? ' is-current' : ''}">
        <span class="group-en">${esc(sibling.en)}</span>
        <span class="group-zh">${esc(sibling.zh)}</span>
      </span>`;
    }).join('');
    return `<div class="group-block">
      <span class="block-label">同组术语</span>
      <div class="group-list">${chips}</div>
    </div>`;
  }

  function renderFeedbackStage(view, session, term, state) {
    const isQuiz = view === 'terms' && session.mode !== 'recite';
    const status = isQuiz ? state.status : null;
    const isRecite = !isQuiz;
    let icon = ICON.flip;
    let label = '已翻面';
    let iconClass = 'neutral';
    if (status === 'correct') {
      icon = ICON.check;
      label = '答对了';
      iconClass = 'correct';
    } else if (status === 'almost') {
      icon = ICON.hint;
      label = '差一点';
      iconClass = 'almost';
    } else if (status === 'wrong') {
      icon = ICON.x;
      label = '再看一遍';
      iconClass = 'wrong';
    }

    const showUserAnswer = Boolean(state.userAnswer) && status && status !== 'correct';
    const last = session.index >= session.order.length - 1;
    const markLabel = view === 'definitions' ? '这张名解' : '这张卡';
    const markButtons = isRecite
      ? `<div class="mark-row">
          <span class="mark-row-label">${markLabel}</span>
          <button type="button" class="mark-btn mark-known${state.mark === 'known' ? ' is-active' : ''}" data-mark-level="known" aria-pressed="${state.mark === 'known'}">会</button>
          <button type="button" class="mark-btn mark-fuzzy${state.mark === 'fuzzy' ? ' is-active' : ''}" data-mark-level="fuzzy" aria-pressed="${state.mark === 'fuzzy'}">模糊</button>
          <button type="button" class="mark-btn mark-unknown${state.mark === 'unknown' ? ' is-active' : ''}" data-mark-level="unknown" aria-pressed="${state.mark === 'unknown'}">不熟</button>
        </div>`
      : '';
    const actions = isRecite
      ? `${markButtons}
         <div class="term-actions">
           <button type="button" class="btn btn-secondary btn-small" data-action="flip-back">${ICON.flip}翻回正面</button>
         </div>`
      : `<div class="term-actions">
          <button type="button" class="btn btn-primary" data-action="next">${last ? '看结果' : '下一题'} ${ICON.arrow}</button>
        </div>`;

    return `<article class="term-card feedback-card">
      ${cardTopHtml(view, session, term)}
      <div class="feedback-head">
        <span class="feedback-icon ${iconClass}">${icon}</span>
        <div>
          <p class="feedback-label">${label}</p>
          <p class="term-muted">${isQuiz ? '这题的参考答案如下。' : '对照一下，再决定这张卡的去留。'}</p>
        </div>
      </div>
      <div class="answer-pair">
        <div class="answer-side">
          <span class="answer-label">英文</span>
          ${renderEnAnswerValue(term)}
        </div>
        <span class="pair-arrow" aria-hidden="true">↔</span>
        <div class="answer-side">
          <span class="answer-label">中文</span>
          <div class="answer-value answer-value-zh">${esc(term.zh)}</div>
        </div>
      </div>
      <section class="definition-block">
        <span class="block-label">名词解释</span>
        <p class="definition-text">${esc(term.def)}</p>
      </section>
      ${renderGroupBlock(term)}
      ${showUserAnswer ? `<p class="your-answer">你${session.mode === 'choice' ? '选' : '写'}的是：<s>${esc(state.userAnswer)}</s></p>` : ''}
      ${term.note ? `<p class="correction-note"><span class="note-label">校注</span>${esc(term.note)}</p>` : ''}
      ${actions}
    </article>`;
  }

  function renderTermQuizSummary(session) {
    const total = session.order.length;
    const answered = session.log.length;
    const correct = session.log.filter((entry) => entry.status !== 'wrong').length;
    const skipped = Math.max(0, total - answered);
    const pct = total ? Math.round((correct / total) * 100) : 0;
    const chapterStoreData = readChapterStore(session.chapterId) || freshChapterStore();
    const stat = chapterStoreData.quiz;
    const wrongEntries = session.log.filter((entry) => entry.status === 'wrong');
    const wrongList = wrongEntries
      .map((entry) => {
        const term = TERM_MAP[entry.id];
        if (!term) return '';
        return `<span class="summary-term">${esc(term.zh)} <span class="pair-arrow">→</span> ${esc(term.en)}</span>`;
      })
      .join('');
    const wrongText = wrongEntries.length
      ? `错词已记入「记录」，已答对的词会从「待巩固」里逐步减掉。`
      : (skipped ? '' : '这一组全对。');
    const actions = [
      `<button type="button" class="btn btn-primary" data-action="restart">再练一组 ${ICON.arrow}</button>`,
      session.wrongOnly ? '<a class="btn btn-secondary" href="#/terms">回到全部词</a>' : '',
      '<a class="text-link" href="#/records">看记录</a>'
    ].filter(Boolean).join('');

    return `<article class="result-banner term-summary">
      <div class="score-ring" style="--pct:${pct}" role="img" aria-label="正确率 ${pct}%"><span>${pct}<small>%</small></span></div>
      <div class="result-copy">
        <p class="eyebrow">${skipped ? '这一组结束' : '这一组完成'}</p>
        <h2 class="result-title">对 ${correct} / ${total} 张</h2>
        <p class="result-detail">${skipped ? `有 ${skipped} 张未作答，本轮不计入成绩。` : `历史最佳 ${stat.best}% · 已练 ${stat.attempts} 次。`}${skipped ? '' : ` ${wrongText}`}</p>
        ${wrongEntries.length ? `<div class="summary-terms">${wrongList}</div>` : ''}
        <div class="result-actions">${actions}</div>
      </div>
    </article>`;
  }

  function renderReciteSummary(view, session) {
    const total = session.order.length;
    const markCounts = { known: 0, fuzzy: 0, unknown: 0 };
    const marked = session.order
      .map((id) => session.states[id])
      .filter((state) => state && state.mark);
    marked.forEach((state) => {
      if (markCounts[state.mark] != null) markCounts[state.mark] += 1;
    });
    const unmarked = Math.max(0, total - marked.length);
    const seal = view === 'definitions' ? '释' : (markCounts.known === total ? '熟' : '背');
    const title = view === 'definitions' ? `${total} 条名解` : `${total} 张卡片`;
    const actions = [
      `<button type="button" class="btn btn-primary" data-action="restart">再背一遍 ${ICON.arrow}</button>`,
      '<a class="text-link" href="#/records">看记录</a>'
    ].join('');
    return `<article class="result-banner term-summary recite-summary">
      <div class="recite-summary-seal">${seal}</div>
      <div class="result-copy">
        <p class="eyebrow">${unmarked ? '这一轮结束' : '这一轮背完'}</p>
        <h2 class="result-title">${title}</h2>
        <p class="result-detail">${unmarked ? `还有 ${unmarked} 张未标记。` : ''}标记会保存在本机记录里，可以在「记录」里查看掌握情况。</p>
        <div class="mark-summary">
          <span class="mark-pill known">会 ${markCounts.known}</span>
          <span class="mark-pill fuzzy">模糊 ${markCounts.fuzzy}</span>
          <span class="mark-pill unknown">不熟 ${markCounts.unknown}</span>
        </div>
        <div class="result-actions">${actions}</div>
      </div>
    </article>`;
  }

  function renderEmptyRetry() {
    return `<article class="empty-card">
      <div class="empty-seal">净</div>
      <h2>这一章没有待巩固的词</h2>
      <p>做填空或选择时答错的词，会自动进入这里；答对后会逐步消掉。</p>
      <div class="empty-actions">
        <a class="btn btn-primary" href="#/terms">去练全部词</a>
        <a class="btn btn-secondary" href="#/records">看记录</a>
      </div>
    </article>`;
  }

  /* ---------------- terms view ---------------- */
  function renderTermsView() {
    prepareTermSession();
    const session = termSession;
    const stage = session.finished
      ? (session.mode === 'recite' ? renderReciteSummary('terms', session) : renderTermQuizSummary(session))
      : !session.order.length
        ? renderEmptyRetry()
        : (() => {
            const term = currentTermOf(session);
            const state = session.states[term.id] || null;
            const showFeedback = session.mode === 'recite' ? Boolean(state && state.revealed) : Boolean(state);
            return showFeedback
              ? renderFeedbackStage('terms', session, term, state)
              : renderQuestionStage('terms', session, term);
          })();
    const progress = !session.finished && session.order.length ? renderProgress(session, 'terms') : '';
    const retryBanner = session.wrongOnly
      ? `<div class="retry-banner">
          <span class="retry-title">${ICON.pen} 错词重练 · ${session.order.length} 张</span>
          <span class="retry-meta">只练记录里仍有错误次数的词</span>
          <a class="text-link" href="#/terms">退出错词重练 ${ICON.arrow}</a>
        </div>`
      : '';

    document.getElementById('app').innerHTML = `<div class="page container practice-page">
      ${renderPracticeHead()}
      ${renderWorkspaceBar()}
      ${retryBanner}
      ${progress}
      ${stage}
      ${renderFooter()}
    </div>`;

    bindPracticeEvents('terms');
  }

  /* ---------------- definitions view ---------------- */
  function renderDefinitionsView() {
    prepareDefSession();
    const session = defSession;
    const stage = session.finished
      ? renderReciteSummary('definitions', session)
      : (() => {
          const term = currentTermOf(session);
          const state = session.states[term.id] || null;
          return state && state.revealed
            ? renderFeedbackStage('definitions', session, term, state)
            : renderQuestionStage('definitions', session, term);
        })();
    const progress = !session.finished ? renderProgress(session, 'definitions') : '';

    document.getElementById('app').innerHTML = `<div class="page container practice-page">
      ${renderPracticeHead()}
      ${renderWorkspaceBar('definitions')}
      ${progress}
      ${stage}
      ${renderFooter()}
    </div>`;

    bindPracticeEvents('definitions');
  }

  /* ---------------- session actions ---------------- */
  function answerTermQuestion(userAnswer) {
    const session = termSession;
    if (!session || session.finished) return;
    const term = currentTermOf(session);
    if (!term) return;
    if (session.states[term.id]) return;
    const sides = getTermSides(term, session.dir);

    let result;
    if (session.mode === 'choice') {
      result = sameAnswer(userAnswer, sides.answer, sides.answerLang)
        ? { status: 'correct', normalized: '' }
        : { status: 'wrong', normalized: '' };
    } else {
      result = checkAnswer(userAnswer, sides.accept, sides.answerLang);
    }

    if (result.status === 'wrong') adjustWrongCount(term.id, 1);
    else adjustWrongCount(term.id, -1);

    const state = { userAnswer, status: result.status };
    session.states[term.id] = state;
    session.log.push({ id: term.id, status: result.status, userAnswer });
    saveStore();
    rerenderWithScroll(renderTermsView);
  }

  function revealCurrent(view) {
    const session = activeSession(view);
    if (!session || session.finished) return;
    const term = currentTermOf(session);
    if (!term) return;
    const state = session.states[term.id] || {};
    state.revealed = true;
    session.states[term.id] = state;
    rerenderWithScroll(() => renderView(view));
  }

  function flipBack(view) {
    const session = activeSession(view);
    if (!session || session.finished) return;
    const term = currentTermOf(session);
    if (!term) return;
    const state = session.states[term.id];
    if (state) state.revealed = false;
    rerenderWithScroll(() => renderView(view));
  }

  function markCurrent(view, level) {
    const session = activeSession(view);
    if (!session || session.finished) return;
    const term = currentTermOf(session);
    if (!term) return;
    const state = session.states[term.id] || {};
    state.mark = level;
    state.revealed = true;
    session.states[term.id] = state;
    setMastery(term, level);

    if (session.index >= session.order.length - 1) {
      session.finished = true;
    } else {
      session.index += 1;
    }
    saveStore();
    rerenderWithScroll(() => renderView(view));
  }

  function moveSession(session, delta, view) {
    if (!session || session.finished || !session.order.length) return;
    const next = session.index + delta;
    if (next < 0 || next >= session.order.length) return;
    session.index = next;
    rerenderWithScroll(() => renderView(view));
  }

  function nextQuizQuestion() {
    const session = termSession;
    if (!session || session.finished) return;
    if (session.index >= session.order.length - 1) {
      session.finished = true;
      finalizeQuiz(session);
    } else {
      session.index += 1;
    }
    saveStore();
    rerenderWithScroll(renderTermsView);
  }

  function finalizeQuiz(session) {
    if (session.finalized) return;
    const total = session.order.length;
    if (session.log.length < total) {
      session.finalized = true;
      return;
    }
    const correct = session.log.filter((entry) => entry.status !== 'wrong').length;
    const pct = total ? Math.round((correct / total) * 100) : 0;
    const stat = chapterStore(session.chapterId).quiz;
    stat.attempts += 1;
    stat.last = pct;
    stat.best = Math.max(stat.best, pct);
    stat.totalCorrect += correct;
    stat.totalAnswered += total;
    stat.lastAt = new Date().toISOString();
    session.finalized = true;
    saveStore();
  }

  function renderView(view) {
    if (view === 'definitions') renderDefinitionsView();
    else renderTermsView();
  }

  function bindPrefControls(root, onChange) {
    root.querySelectorAll('[data-pref]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.pref;
        const value = button.dataset.value;
        if (!(key in prefs) || prefs[key] === value) return;
        prefs[key] = value;
        saveStore();
        onChange();
      });
    });
  }

  function bindPracticeEvents(view) {
    const session = activeSession(view);
    const chapterSelect = document.querySelector('[data-chapter-select]');
    if (chapterSelect) {
      chapterSelect.addEventListener('change', () => switchChapter(chapterSelect.value));
    }
    document.querySelectorAll('[data-chapter-step]').forEach((button) => {
      button.addEventListener('click', () => {
        const chapter = currentChapter();
        const index = DATA.chapters.findIndex((item) => item.id === chapter.id);
        const next = DATA.chapters[index + Number(button.dataset.chapterStep)];
        if (next) switchChapter(next.id);
      });
    });

    bindPrefControls(document.getElementById('app'), () => {
      if (view === 'terms') {
        termSession = null;
        rerenderWithScroll(renderTermsView);
      } else {
        defSession = null;
        rerenderWithScroll(renderDefinitionsView);
      }
    });

    if (!session) return;

    const restart = document.querySelector('[data-action="restart"]');
    if (restart) {
      restart.addEventListener('click', () => {
        if (view === 'terms') {
          termSession = makeTermSession();
          rerenderWithScroll(renderTermsView);
        } else {
          defSession = makeDefSession();
          rerenderWithScroll(renderDefinitionsView);
        }
      });
    }
    if (session.finished) return;

    document.querySelectorAll('[data-step]').forEach((button) => {
      button.addEventListener('click', () => moveSession(session, Number(button.dataset.step), view));
    });
    if (!session.order.length) return;

    const form = document.querySelector('[data-term-form]');
    if (form) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const input = form.querySelector('.term-fill-input');
        const value = input.value.trim();
        if (!value) {
          showToast('先写下答案，再检查');
          input.focus();
          return;
        }
        answerTermQuestion(value);
      });
    }

    document.querySelectorAll('[data-option-index]').forEach((button) => {
      button.addEventListener('click', () => {
        const term = currentTermOf(session);
        if (!term) return;
        const sides = getTermSides(term, session.dir);
        const options = buildChoices(term, sides.answerLang, session.dir);
        const selected = options[Number(button.dataset.optionIndex)];
        if (selected != null) answerTermQuestion(selected);
      });
    });

    const reveal = document.querySelector('[data-action="reveal"]');
    if (reveal) reveal.addEventListener('click', () => revealCurrent(view));

    document.querySelectorAll('[data-mark-level]').forEach((button) => {
      button.addEventListener('click', () => markCurrent(view, button.dataset.markLevel));
    });

    const flipBackButton = document.querySelector('[data-action="flip-back"]');
    if (flipBackButton) flipBackButton.addEventListener('click', () => flipBack(view));

    const nextButton = document.querySelector('[data-action="next"]');
    if (nextButton) nextButton.addEventListener('click', nextQuizQuestion);
  }

  /* ---------------- word list ---------------- */
  function chapterFilterOptions() {
    return `<option value="all"${listState.chapter === 'all' ? ' selected' : ''}>全部章节</option>${DATA.chapters
      .map((chapter) => `<option value="${esc(chapter.id)}"${chapter.id === listState.chapter ? ' selected' : ''}>${esc(chapter.label)} · ${esc(chapter.title)}</option>`)
      .join('')}`;
  }

  function filterListTerms() {
    const queryTokens = String(listState.query || '')
      .trim()
      .split(/\s+/)
      .map(normSearch)
      .filter(Boolean);
    const chapterId = listState.chapter;
    return ALL_TERMS.filter((term) => {
      if (chapterId !== 'all' && term.chapterId !== chapterId) return false;
      if (!queryTokens.length) return true;
      const groupText = (term.groupIds || [])
        .map((id) => {
          const sibling = TERM_MAP[id];
          return sibling ? `${sibling.en} ${sibling.zh}` : '';
        })
        .join(' ');
      const haystack = normSearch([
        term.en,
        term.abbr || '',
        term.expansion || '',
        term.zh,
        (term.zhAliases || []).join(' '),
        term.def,
        term.note || '',
        groupText
      ].join(' '));
      return queryTokens.every((token) => haystack.includes(token));
    });
  }

  function listRowHtml(term) {
    const wrongCount = wrongCountOf(term);
    const tags = [];
    if (wrongCount > 0) tags.push(`<span class="tag tag-wrong">错 ${wrongCount}</span>`);
    if (term.note) tags.push('<span class="tag tag-warm">校注</span>');
    if (term.groupIds && term.groupIds.length > 1) tags.push(`<span class="tag">同组 ${term.groupIds.length}</span>`);
    return `<a class="word-item" href="#/terms?term=${encodeURIComponent(term.id)}" data-open-term="${esc(term.id)}">
      <span class="word-main">
        <span class="word-pair">
          <span class="word-en">${esc(term.en)}</span>
          <span class="word-zh">${esc(term.zh)}</span>
        </span>
        <span class="word-def">${esc(term.def)}</span>
      </span>
      <span class="word-meta">
        ${tags.join('')}
        ${renderMasteryDots(term)}
        <span class="word-arrow" aria-hidden="true">${ICON.arrow}</span>
      </span>
    </a>`;
  }

  function renderListResults() {
    const results = filterListTerms();
    const grouped = new Map();
    results.forEach((term) => {
      if (!grouped.has(term.chapterId)) grouped.set(term.chapterId, []);
      grouped.get(term.chapterId).push(term);
    });
    let body = '';
    if (!results.length) {
      body = `<div class="list-empty"><strong>没有找到对应的词</strong>试试更短的关键词，或把章节筛选切到「全部章节」。</div>`;
    } else {
      body = DATA.chapters
        .filter((chapter) => grouped.has(chapter.id))
        .map((chapter) => {
          const terms = grouped.get(chapter.id);
          return `<section class="word-group">
            <header class="word-group-head">
              <h2 class="word-group-title">${esc(chapter.label)} <span>${esc(chapter.title)}</span><small>${esc(chapter.titleEn)}</small></h2>
              <span class="word-group-count">${terms.length} 张</span>
            </header>
            <div class="word-list">${terms.map(listRowHtml).join('')}</div>
          </section>`;
        })
        .join('');
    }
    const resultsEl = document.querySelector('[data-list-results]');
    if (resultsEl) resultsEl.innerHTML = body;
    const countEl = document.querySelector('[data-list-count]');
    if (countEl) countEl.textContent = `显示 ${results.length} / ${ALL_TERMS.length} 张`;
  }

  function renderListView() {
    document.getElementById('app').innerHTML = `<div class="page container list-page">
      <header class="page-head">
        <div>
          <p class="eyebrow"><span class="eyebrow-line"></span> GLOSSARY</p>
          <h1 class="page-title">词表</h1>
          <p class="page-subtitle">${ALL_TERMS.length} 张术语卡 <span class="dot-sep">·</span> 搜索英文、中文或释义</p>
        </div>
        <div class="page-head-side">
          <a class="chip-btn" href="#/terms">${ICON.pen}继续背</a>
        </div>
      </header>
      <div class="list-toolbar">
        <label class="search-box">
          <span class="search-icon" aria-hidden="true">${ICON.search}</span>
          <input class="search-input" type="search" value="${esc(listState.query)}" placeholder="搜索英文、中文或释义…" aria-label="搜索词表" autocomplete="off" spellcheck="false">
        </label>
        <select class="filter-select" data-list-chapter aria-label="按章节筛选">${chapterFilterOptions()}</select>
        <span class="list-count" data-list-count>显示 ${ALL_TERMS.length} / ${ALL_TERMS.length} 张</span>
      </div>
      <div class="list-legend">
        <span><i class="mastery-dot level-known"></i> 掌握</span>
        <span><i class="mastery-dot level-fuzzy"></i> 模糊</span>
        <span><i class="mastery-dot level-unknown"></i> 不熟</span>
      </div>
      <div data-list-results></div>
      ${renderFooter()}
    </div>`;

    const search = document.querySelector('.search-input');
    const chapterFilter = document.querySelector('[data-list-chapter]');
    if (search) {
      search.addEventListener('input', () => {
        listState.query = search.value;
        renderListResults();
      });
    }
    if (chapterFilter) {
      chapterFilter.addEventListener('change', () => {
        listState.chapter = chapterFilter.value;
        renderListResults();
      });
    }
    renderListResults();
  }

  /* ---------------- records ---------------- */
  function renderStatsCard(label, valueHtml, trackHtml, note, trackClass = '') {
    return `<article class="stat-card">
      <p class="eyebrow">${esc(label)}</p>
      <p class="stat-value">${valueHtml}</p>
      <div class="stat-track ${trackClass}">${trackHtml}</div>
      <p class="stat-note">${note}</p>
    </article>`;
  }

  function renderRecordsView() {
    if (!hasLearningActivity()) {
      document.getElementById('app').innerHTML = `<div class="page container records-page">
        <header class="page-head">
          <div>
            <p class="eyebrow"><span class="eyebrow-line"></span> RECORDS</p>
            <h1 class="page-title">记录</h1>
            <p class="page-subtitle">标记、测验和待巩固词只保存在这台设备</p>
          </div>
          <div class="page-head-side"><a class="chip-btn" href="#/terms">${ICON.pen}开始背词</a></div>
        </header>
        <article class="empty-card">
          <div class="empty-seal">录</div>
          <h2>还没有学习记录</h2>
          <p>去翻几张术语卡，或者在填空 / 选择里做一轮，这里就会出现你的掌握情况和待巩固词。</p>
          <div class="empty-actions">
            <a class="btn btn-primary" href="#/terms">开始背词 ${ICON.arrow}</a>
            <a class="btn btn-secondary" href="#/list">去词表</a>
          </div>
        </article>
        ${renderFooter()}
      </div>`;
      return;
    }

    const masteryCounts = allMasteryCounts();
    const quiz = allQuizStats();
    const accuracy = quiz.answered ? Math.round((quiz.correct / quiz.answered) * 100) : null;
    const wrongItems = getAllWrongItems();
    const total = ALL_TERMS.length;
    const masteryPct = total ? Math.round((masteryCounts.known / total) * 100) : 0;
    const wrongPct = total ? Math.round((wrongItems.length / total) * 100) : 0;

    const stats = [
      renderStatsCard(
        '卡片掌握',
        `${masteryCounts.known}<small> / ${total}</small>`,
        `<span style="width:${masteryPct}%"></span>`,
        `会 ${masteryCounts.known} · 模糊 ${masteryCounts.fuzzy} · 不熟 ${masteryCounts.unknown} · 未学 ${masteryCounts.unlearned}`
      ),
      renderStatsCard(
        '测验正确率',
        accuracy === null ? '—' : `${accuracy}<small>%</small>`,
        `<span style="width:${accuracy === null ? 0 : accuracy}%"></span>`,
        `共 ${quiz.attempts} 次 · 已答 ${quiz.answered} 张`
      ),
      renderStatsCard(
        '待巩固',
        `${wrongItems.length}<small> 张</small>`,
        `<span style="width:${wrongPct}%"></span>`,
        wrongItems.length ? '答错后自动进入；答对会逐步消掉' : '目前没有待巩固的词',
        'vermilion'
      )
    ].join('');

    const chapterRows = DATA.chapters.map((chapter) => {
      const chapterStoreData = readChapterStore(chapter.id);
      const chapterCounts = chapterMasteryCounts(chapter);
      const wrongCount = chapterWrongItems(chapter).length;
      const attempts = chapterStoreData ? chapterStoreData.quiz.attempts : 0;
      const best = chapterStoreData ? chapterStoreData.quiz.best : 0;
      const actions = [
        `<a class="chip-btn" href="#/terms" data-chapter-open="${esc(chapter.id)}">去背</a>`,
        wrongCount > 0 ? `<a class="chip-btn" href="#/terms?wrong=1" data-chapter-open="${esc(chapter.id)}">重练错词 ${wrongCount}</a>` : ''
      ].filter(Boolean).join('');
      return `<article class="chapter-record">
        <div class="chapter-record-main">
          <h3 class="chapter-record-title">${esc(chapter.label)} <span>${esc(chapter.title)}</span><small>${esc(chapter.titleEn)}</small></h3>
          <div class="record-progress-lines">
            <span>掌握 <strong>${chapterCounts.known}/${chapter.termCount}</strong></span>
            <span>测验 <strong>${attempts ? `${best}%` : '—'}</strong>${attempts ? ` · ${attempts} 次` : ''}</span>
            ${wrongCount ? `<span class="record-wrong-badge">待巩固 ${wrongCount}</span>` : ''}
          </div>
        </div>
        <div class="chapter-record-actions">${actions}</div>
      </article>`;
    }).join('');

    const wrongHtml = wrongItems.length
      ? `<div class="wrong-list">${wrongItems.map(({ term, count }) => `<a class="wrong-item" href="#/terms?term=${encodeURIComponent(term.id)}" data-open-term="${esc(term.id)}">
          <div class="wrong-item-top">
            <span class="wrong-pair">${esc(term.en)} <span class="pair-arrow">→</span> ${esc(term.zh)}</span>
            <span class="wrong-count">错 ${count}</span>
          </div>
          <p class="wrong-note">${esc(term.def)}</p>
        </a>`).join('')}</div>`
      : `<div class="list-empty"><strong>暂无待巩固词</strong>做填空或选择时答错的词会出现在这里。</div>`;

    document.getElementById('app').innerHTML = `<div class="page container records-page">
      <header class="page-head">
        <div>
          <p class="eyebrow"><span class="eyebrow-line"></span> RECORDS</p>
          <h1 class="page-title">记录</h1>
          <p class="page-subtitle">只保存在这台设备的浏览器 <span class="dot-sep">·</span> 掌握与测验分开统计</p>
        </div>
        <div class="page-head-side">
          <a class="chip-btn" href="#/terms">${ICON.pen}继续背词</a>
        </div>
      </header>

      <section class="stat-grid" aria-label="学习统计">${stats}</section>

      <section class="record-panel">
        <div class="section-head">
          <div>
            <p class="eyebrow">CHAPTERS</p>
            <h2 class="section-title">章节进度</h2>
          </div>
          <p class="section-note">点「去背」继续；有错词时可以只重练这一章的错词。</p>
        </div>
        <div class="record-list">${chapterRows}</div>
      </section>

      <section class="record-panel">
        <div class="section-head">
          <div>
            <p class="eyebrow">TO REVIEW</p>
            <h2 class="section-title">待巩固</h2>
          </div>
          <p class="section-note">按错误次数从高到低排列，点一条回到对应词卡。</p>
        </div>
        ${wrongHtml}
      </section>

      <div class="records-danger">
        <div>
          <h3>清空学习记录</h3>
          <p>会清掉卡片掌握、测验统计和待巩固词；章节与练习偏好会保留。</p>
        </div>
        <button type="button" class="btn btn-danger-ghost" data-action="clear-records">清空全部记录</button>
      </div>
      ${renderFooter()}
    </div>`;

    const clearButton = document.querySelector('[data-action="clear-records"]');
    if (clearButton) {
      let armed = false;
      let timer = null;
      clearButton.addEventListener('click', () => {
        if (!armed) {
          armed = true;
          clearButton.textContent = '再点一次确认清空';
          clearButton.classList.add('is-confirming');
          timer = setTimeout(() => {
            armed = false;
            clearButton.textContent = '清空全部记录';
            clearButton.classList.remove('is-confirming');
          }, 4000);
          return;
        }
        clearTimeout(timer);
        store.chapters = {};
        termSession = null;
        defSession = null;
        saveStore();
        showToast('学习记录已清空');
        renderRecordsView();
        window.scrollTo({ top: 0, behavior: motionBehavior() });
      });
    }
  }

  /* ---------------- global chart / anchor actions ---------------- */
  document.addEventListener('click', (event) => {
    const target = event.target && event.target.closest
      ? event.target.closest('[data-chapter-open], [data-open-term]')
      : null;
    if (!target) return;
    let chapterId = target.dataset.chapterOpen || '';
    if (!chapterId && target.dataset.openTerm) {
      const term = TERM_MAP[target.dataset.openTerm];
      if (term) chapterId = term.chapterId;
    }
    if (chapterId && CHAPTER_MAP[chapterId] && chapterId !== prefs.chapterId) {
      prefs.chapterId = chapterId;
      saveStore();
      termSession = null;
      defSession = null;
    }
    const href = target.getAttribute('href') || '';
    if (href.includes('wrong=1')) {
      termSession = null;
      defSession = null;
    }
  });

  /* ---------------- boot ---------------- */
  window.addEventListener('hashchange', renderRoute);
  if (!location.hash) history.replaceState(null, '', '#/terms');
  renderRoute();
})();
