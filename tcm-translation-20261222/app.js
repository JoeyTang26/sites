/* 中医英语译练 · 单元 1–7 */
(() => {
  'use strict';

  const DATA = window.APP_DATA;
  let UNIT = DATA.units[0];
  let TERM_MAP = {};
  let PARSED = [];
  let BLANK_ORDER = [];
  let BLANK_META = {};
  const STORAGE_KEY = 'tcm-translation-practice-v1';
  const VERSION_LABEL = { fill: '填空版', choice: '选择版' };
  const FUNC_LABEL = { quiz: '做题', recite: '背诵' };
  const MARK_LABEL = { known: '会', fuzzy: '模糊', unknown: '不熟', unlearned: '未学' };

  const appEl = document.getElementById('app');
  const dialogEl = document.getElementById('choiceDialog');
  const toastEl = document.getElementById('toast');

  /* ---------------- icons ---------------- */
  const ICON = {
    arrow: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    arrowLeft: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H6M11 6l-6 6 6 6"/></svg>',
    lock: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    check: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    x: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    hint: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10c.7.6 1 1.2 1 2h6c0-.8.3-1.4 1-2a6 6 0 0 0-4-10Z"/></svg>',
    pen: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>',
    flip: '<svg class="icn" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.6-5.7L20 8M20 4v4h-4M20 12a8 8 0 0 1-13.6 5.7L4 16M4 20v-4h4"/></svg>'
  };

  /* ---------------- utilities ---------------- */
  function esc(value) {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value ?? '').replace(/[&<>"']/g, (ch) => map[ch]);
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function rerenderWithScroll(renderFn) {
    const y = window.scrollY;
    renderFn();
    window.scrollTo(0, y);
  }

  function motionBehavior() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  }

  function normEn(value) {
    return String(value ?? '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[’‘]/g, "'")
      .replace(/[-—–]/g, ' ')
      .replace(/[^a-z0-9'\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normZh(value) {
    return String(value ?? '')
      .normalize('NFKC')
      .replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, '')
      .trim();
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
    const norm = lang === 'zh' ? normZh : normEn;
    const normalized = norm(user);
    if (!normalized) return { status: 'wrong', normalized };
    const normalizedAccepts = (accepts || []).map((item) => norm(item));
    if (normalizedAccepts.includes(normalized)) return { status: 'correct', normalized };
    if (lang === 'zh') return { status: 'wrong', normalized };
    let best = Infinity;
    normalizedAccepts.forEach((item) => {
      best = Math.min(best, editDistance(normalized, item));
    });
    const allowed = normalized.length <= 6 ? 1 : normalized.length <= 15 ? 2 : 3;
    if (best <= allowed) return { status: 'almost', normalized };
    return { status: 'wrong', normalized };
  }

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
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

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlightInEnglish(text, termEn) {
    const safeText = esc(text);
    const safeTerm = esc(termEn);
    if (!safeTerm) return safeText;
    const re = new RegExp(escapeRegExp(safeTerm), 'gi');
    return safeText.replace(re, (match) => `<mark class="ctx-hl">${match}</mark>`);
  }

  function highlightInChinese(zhHtml, termZh) {
    const safeTerm = esc(termZh);
    if (!safeTerm) return zhHtml;
    const re = new RegExp(escapeRegExp(safeTerm), 'g');
    return zhHtml.replace(re, (match) => `<mark class="ctx-hl ctx-hl-yellow">${match}</mark>`);
  }

  function parseTemplate(template) {
    const parts = [];
    const re = /\{\{(\w+)\}\}/g;
    let last = 0;
    let match;
    while ((match = re.exec(template))) {
      if (match.index > last) parts.push({ type: 'text', text: template.slice(last, match.index) });
      parts.push({ type: 'blank', id: match[1] });
      last = re.lastIndex;
    }
    if (last < template.length) parts.push({ type: 'text', text: template.slice(last) });
    return parts;
  }

  function setCurrentUnit(unitId) {
    const next = DATA.units.find((unit) => unit.id === unitId) || DATA.units[0];
    UNIT = next;
    TERM_MAP = Object.fromEntries(UNIT.terms.map((term) => [term.id, term]));
    PARSED = UNIT.sentences.map((sentence) => parseTemplate(sentence.template));
    BLANK_ORDER = [];
    BLANK_META = {};
    PARSED.forEach((parts, sentenceIndex) => {
      parts.forEach((part) => {
        if (part.type !== 'blank') return;
        BLANK_ORDER.push(part.id);
        BLANK_META[part.id] = { sentence: sentenceIndex, number: BLANK_ORDER.length };
      });
    });
  }

  /* ---------------- local progress ---------------- */
  function freshPassageStat() {
    return { attempts: 0, best: 0, last: 0, lastAt: null };
  }

  function freshUnitStore() {
    return {
      passage: { fill: freshPassageStat(), choice: freshPassageStat() },
      termQuiz: { fill: freshPassageStat(), choice: freshPassageStat() },
      mastery: {},
      wrongCounts: {},
      self: { marks: {}, drafts: {}, updatedAt: null }
    };
  }

  function defaultStore() {
    const units = {};
    DATA.units.forEach((unit) => {
      units[unit.id] = freshUnitStore();
    });
    return {
      prefs: { unitId: DATA.units[0].id, version: 'fill', func: 'quiz' },
      units
    };
  }

  function sanitizeStat(raw) {
    const base = freshPassageStat();
    if (!raw || typeof raw !== 'object') return base;
    return {
      attempts: Number.isFinite(raw.attempts) ? Math.max(0, Math.floor(raw.attempts)) : 0,
      best: Number.isFinite(raw.best) ? Math.max(0, Math.min(100, Math.round(raw.best))) : 0,
      last: Number.isFinite(raw.last) ? Math.max(0, Math.min(100, Math.round(raw.last))) : 0,
      lastAt: typeof raw.lastAt === 'string' ? raw.lastAt : null
    };
  }

  function normalizeUnitStore(dataUnit, unit) {
    const target = freshUnitStore();
    if (!unit || typeof unit !== 'object') return target;
    const termIds = new Set(dataUnit.terms.map((term) => term.id));
    ['fill', 'choice'].forEach((version) => {
      if (unit.passage && unit.passage[version]) target.passage[version] = sanitizeStat(unit.passage[version]);
      if (unit.termQuiz && unit.termQuiz[version]) target.termQuiz[version] = sanitizeStat(unit.termQuiz[version]);
    });

    if (unit.mastery && typeof unit.mastery === 'object') {
      Object.keys(unit.mastery).forEach((id) => {
        if (termIds.has(id) && ['known', 'fuzzy', 'unknown'].includes(unit.mastery[id])) {
          target.mastery[id] = unit.mastery[id];
        }
      });
    }

    if (unit.wrongCounts && typeof unit.wrongCounts === 'object') {
      Object.keys(unit.wrongCounts).forEach((id) => {
        const count = Number(unit.wrongCounts[id]);
        if (termIds.has(id) && Number.isFinite(count) && count > 0) target.wrongCounts[id] = Math.floor(count);
      });
    }

    if (unit.self && typeof unit.self === 'object') {
      if (unit.self.marks && typeof unit.self.marks === 'object') {
        Object.keys(unit.self.marks).forEach((key) => {
          const index = Number(key);
          if (Number.isInteger(index) && index >= 0 && index < dataUnit.sentences.length && ['good', 'fuzzy', 'bad'].includes(unit.self.marks[key])) {
            target.self.marks[key] = unit.self.marks[key];
          }
        });
      }
      if (unit.self.drafts && typeof unit.self.drafts === 'object') {
        Object.keys(unit.self.drafts).forEach((key) => {
          const index = Number(key);
          if (Number.isInteger(index) && index >= 0 && index < dataUnit.sentences.length && typeof unit.self.drafts[key] === 'string') {
            target.self.drafts[key] = unit.self.drafts[key];
          }
        });
      }
      if (typeof unit.self.updatedAt === 'string') target.self.updatedAt = unit.self.updatedAt;
    }

    return target;
  }

  function normalizeStore(raw) {
    const base = defaultStore();
    if (!raw || typeof raw !== 'object') return base;

    if (raw.prefs && typeof raw.prefs === 'object') {
      if (DATA.units.some((unit) => unit.id === raw.prefs.unitId)) base.prefs.unitId = raw.prefs.unitId;
      if (['fill', 'choice'].includes(raw.prefs.version)) base.prefs.version = raw.prefs.version;
      if (['quiz', 'recite'].includes(raw.prefs.func)) base.prefs.func = raw.prefs.func;
    }

    if (raw.units && typeof raw.units === 'object') {
      DATA.units.forEach((unit) => {
        base.units[unit.id] = normalizeUnitStore(unit, raw.units[unit.id]);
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
  setCurrentUnit(prefs.unitId);
  let saveTimer = null;

  function saveStore() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (error) {
      /* 无痕模式或空间不足时，练习本身仍可继续 */
    }
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saveStore();
    }, 250);
  }

  function unitStore() {
    return store.units[UNIT.id];
  }

  function adjustWrongCount(id, delta) {
    if (!TERM_MAP[id]) return;
    const counts = unitStore().wrongCounts;
    const current = counts[id] || 0;
    const next = Math.max(0, current + delta);
    if (next > 0) counts[id] = next;
    else delete counts[id];
  }

  function termMasteryCounts() {
    const mastery = unitStore().mastery;
    let known = 0;
    let fuzzy = 0;
    let unknown = 0;
    UNIT.terms.forEach((term) => {
      const level = mastery[term.id];
      if (level === 'known') known += 1;
      else if (level === 'fuzzy') fuzzy += 1;
      else if (level === 'unknown') unknown += 1;
    });
    return { known, fuzzy, unknown, unlearned: UNIT.terms.length - known - fuzzy - unknown };
  }

  function selfMarkCounts() {
    const marks = unitStore().self.marks;
    let good = 0;
    let fuzzy = 0;
    let bad = 0;
    UNIT.sentences.forEach((_, index) => {
      const mark = marks[index];
      if (mark === 'good') good += 1;
      else if (mark === 'fuzzy') fuzzy += 1;
      else if (mark === 'bad') bad += 1;
    });
    return { good, fuzzy, bad, done: good + fuzzy + bad };
  }

  function getWrongItems() {
    const counts = unitStore().wrongCounts;
    return UNIT.terms
      .filter((term) => (counts[term.id] || 0) > 0)
      .map((term) => ({ term, count: counts[term.id] }))
      .sort((a, b) => b.count - a.count || UNIT.terms.indexOf(a.term) - UNIT.terms.indexOf(b.term));
  }

  function titleCase(v) {
    return String(v || '').charAt(0).toUpperCase() + String(v || '').slice(1);
  }

  /* ---------------- term markup helpers ---------------- */
  function markClass(mark) {
    if (mark === 'yellow') return 'side-mark side-mark-yellow';
    if (mark === 'red') return 'side-mark side-mark-red';
    return '';
  }

  function markedText(text, mark) {
    const cls = markClass(mark);
    return `<span class="${cls}">${esc(text)}</span>`;
  }

  function termTagsHtml(term) {
    const tags = [];
    if (term.zhMark === 'yellow' || term.enMark === 'yellow') tags.push('<span class="tag tag-yellow">黄标 · 专业术语</span>');
    if (term.zhMark === 'red' || term.enMark === 'red') tags.push('<span class="tag tag-red">红标 · 亮点表达</span>');
    return tags.join('');
  }

  function blankColor(term) {
    return term.enMark || term.zhMark || 'ink';
  }

  function getTermSides(term, dir) {
    const zhToEn = dir === 'zh-en';
    const baseAccept = zhToEn ? (term.termAcceptEn || term.acceptEn) : term.acceptZh;
    const accept = Array.from(new Set([zhToEn ? term.en : term.zh, ...baseAccept]));
    return {
      zhToEn,
      prompt: zhToEn ? term.zh : term.en,
      promptLang: zhToEn ? 'zh' : 'en',
      promptMark: zhToEn ? term.zhMark : term.enMark,
      answer: zhToEn ? term.en : term.zh,
      answerLang: zhToEn ? 'en' : 'zh',
      answerMark: zhToEn ? term.enMark : term.zhMark,
      accept,
      hint: zhToEn ? term.hintEn : term.hintZh,
      distractors: zhToEn ? term.distractorsEn : term.distractorsZh
    };
  }

  function termContextHtml(term) {
    const sentence = UNIT.sentences[term.sentence];
    return `<div class="term-context">
      <p class="context-zh">${sentence.zhHtml}</p>
      <p class="context-en">${highlightInEnglish(sentence.en, term.en)}</p>
    </div>`;
  }

  function renderSegmented(name, label, options, current) {
    return `<div class="segmented" role="group" aria-label="${esc(label)}">${options
      .map((option) => {
        const active = option.value === current;
        return `<button type="button" class="seg-btn${active ? ' is-active' : ''}" data-pref="${name}" data-value="${option.value}" aria-pressed="${active}">${option.label}</button>`;
      })
      .join('')}</div>`;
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

  function bindGoPrefLinks(root) {
    root.querySelectorAll('[data-go-func], [data-go-version]').forEach((link) => {
      link.addEventListener('click', () => {
        let changed = false;
        if (link.dataset.goFunc && ['quiz', 'recite'].includes(link.dataset.goFunc)) {
          prefs.func = link.dataset.goFunc;
          changed = true;
        }
        if (link.dataset.goVersion && ['fill', 'choice'].includes(link.dataset.goVersion)) {
          prefs.version = link.dataset.goVersion;
          changed = true;
        }
        if (changed) saveStore();
      });
    });
  }

  function unitSelectHtml() {
    return `<label class="unit-select">
      <span class="control-label">切换单元</span>
      <select data-unit-select aria-label="选择单元">
        ${DATA.units
          .map((unit) => `<option value="${unit.id}"${unit.id === UNIT.id ? ' selected' : ''}>U${unit.no} · ${esc(unit.titleZh)}</option>`)
          .join('')}
      </select>
    </label>`;
  }

  function unitPagerHtml() {
    const index = DATA.units.findIndex((unit) => unit.id === UNIT.id);
    const prev = index > 0 ? DATA.units[index - 1] : null;
    const next = index >= 0 && index < DATA.units.length - 1 ? DATA.units[index + 1] : null;
    return `<div class="unit-pager" role="group" aria-label="单元翻页">
      <button type="button" class="chip-btn unit-step-btn" data-unit-step="-1"${prev ? '' : ' disabled'}${prev ? ` title="上一单元：U${prev.no} ${esc(prev.titleZh)}"` : ' title="已经是第一个单元"'}>${ICON.arrowLeft}<span>上一单元</span></button>
      <button type="button" class="chip-btn unit-step-btn" data-unit-step="1"${next ? '' : ' disabled'}${next ? ` title="下一单元：U${next.no} ${esc(next.titleZh)}"` : ' title="已经是最后一个单元"'}><span>下一单元</span>${ICON.arrow}</button>
    </div>`;
  }

  function unitToolsHtml() {
    return `<div class="unit-tools">
      ${unitSelectHtml()}
      ${unitPagerHtml()}
    </div>`;
  }

  function practiceChromeHtml(active, showModes = true) {
    const tabs = [
      { key: 'passage', href: '#/', label: '整篇' },
      { key: 'terms', href: '#/terms', label: '标注词' },
      { key: 'self', href: '#/self', label: '整段自译' }
    ];
    const modeControls = showModes
      ? `<div class="mode-controls">
          ${prefs.func === 'quiz'
            ? `<div class="control-group">
                <span class="control-label">版本</span>
                ${renderSegmented('version', '版本', [{ value: 'fill', label: '填空版' }, { value: 'choice', label: '选择版' }], prefs.version)}
              </div>`
            : ''}
          <div class="control-group">
            <span class="control-label">功能</span>
            ${renderSegmented('func', '功能', [{ value: 'quiz', label: '做题' }, { value: 'recite', label: '背诵' }], prefs.func)}
          </div>
        </div>`
      : '<p class="workspace-hint">只给中文 · 先写后对照</p>';
    return `<header class="practice-head">
        <div class="practice-head-row">
          <div>
            <p class="eyebrow">UNIT ${UNIT.no} / ${DATA.units.length}</p>
            <h1 class="page-title">${esc(UNIT.titleZh)}</h1>
            <p class="page-subtitle">${esc(UNIT.titleEn)} <span class="dot-sep">·</span> ${UNIT.sentences.length} 句 <span class="dot-sep">·</span> ${BLANK_ORDER.length} 空 <span class="dot-sep">·</span> ${UNIT.terms.length} 个标注词</p>
          </div>
          ${unitToolsHtml()}
        </div>
      </header>
      <div class="workspace-bar">
        <nav class="content-tabs" aria-label="练习内容">
          ${tabs
            .map(
              (tab) => `<a class="content-tab${tab.key === active ? ' is-active' : ''}" href="${tab.href}"${tab.key === active ? ' aria-current="page"' : ''}>${tab.label}</a>`
            )
            .join('')}
        </nav>
        ${modeControls}
      </div>`;
  }

  /* ---------------- routing state ---------------- */
  let route = parseRoute();
  let passageSession = null;
  let termSession = null;
  let selfView = { compare: false };
  let lastRouteName = null;

  function parseRoute() {
    const raw = (location.hash || '#/').replace(/^#\/?/, '');
    const [pathPart, queryPart] = raw.split('?');
    const segments = pathPart.split('/').filter(Boolean);
    const query = new URLSearchParams(queryPart || '');
    if (!segments.length) return { name: 'passage', query };
    if (['overview', 'records', 'terms', 'self', 'passage'].includes(segments[0])) {
      return { name: segments[0], query };
    }
    if (segments[0] === 'unit' && segments[1] && ['passage', 'terms', 'self'].includes(segments[2])) {
      return { name: segments[2], query };
    }
    return { name: 'passage', query };
  }

  function updateTopnav() {
    document.querySelectorAll('.topnav-link').forEach((link) => {
      const target = link.dataset.nav;
      let active = false;
      if (target === 'practice') active = ['passage', 'terms', 'self'].includes(route.name);
      if (target === 'overview') active = route.name === 'overview';
      if (target === 'records') active = route.name === 'records';
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function updateDocumentTitle() {
    const unitLabel = `U${UNIT.no} · ${UNIT.titleZh}`;
    const titles = {
      passage: `整篇中译英 · ${unitLabel} · 中医英语译练`,
      terms: `标注词 · ${unitLabel} · 中医英语译练`,
      self: `整段自译 · ${unitLabel} · 中医英语译练`,
      overview: '总览 · 中医英语译练',
      records: `练习记录 · ${unitLabel} · 中医英语译练`
    };
    document.title = titles[route.name] || `整篇中译英 · ${unitLabel} · 中医英语译练`;
  }

  function renderRoute() {
    route = parseRoute();
    if (route.name === 'self') selfView.compare = false;
    lastRouteName = route.name;
    updateTopnav();
    updateDocumentTitle();

    switch (route.name) {
      case 'passage':
        preparePassageSession();
        renderPassageView();
        break;
      case 'terms':
        prepareTermSession();
        renderTermsView();
        break;
      case 'self':
        renderSelfView();
        break;
      case 'records':
        renderRecordsView();
        break;
      case 'overview':
        renderOverviewView();
        break;
      default:
        preparePassageSession();
        renderPassageView();
    }
    window.scrollTo(0, 0);
  }

  function switchUnit(unitId) {
    if (!DATA.units.some((unit) => unit.id === unitId) || unitId === UNIT.id) return;
    const wasTermOverview = route.name === 'terms' && termSession && termSession.overview;
    prefs.unitId = unitId;
    saveStore();
    setCurrentUnit(unitId);
    passageSession = null;
    termSession = null;
    selfView.compare = false;
    updateDocumentTitle();
    if (route.name === 'terms') {
      prepareTermSession();
      if (wasTermOverview) termSession.overview = true;
      renderTermsView();
    } else if (route.name === 'self') {
      renderSelfView();
    } else if (route.name === 'records') {
      renderRecordsView();
    } else if (route.name === 'overview') {
      renderOverviewView();
    } else {
      preparePassageSession();
      renderPassageView();
    }
    window.scrollTo(0, 0);
  }

  /* ---------------- home ---------------- */
  function renderHomeView() {
    const us = unitStore();
    const mastery = termMasteryCounts();
    const self = selfMarkCounts();
    const passageTried = us.passage.fill.attempts + us.passage.choice.attempts > 0;
    const bestPassage = Math.max(us.passage.fill.best, us.passage.choice.best);
    const modeLabel = `${VERSION_LABEL[prefs.version]} · ${FUNC_LABEL[prefs.func]}`;
    const progressLine = `整篇最佳 ${passageTried ? `${bestPassage}%` : '—'} · 词掌握 ${mastery.known}/${UNIT.terms.length} · 自译自评 ${self.done}/${UNIT.sentences.length}`;

    const roadmap = DATA.roadmap
      .map(
        (item) => `<div class="roadmap-row">
          <span class="roadmap-no">U${item.no}</span>
          <span class="roadmap-name">${esc(item.titleZh)}<small>${esc(item.titleEn)}</small></span>
          <span class="roadmap-lock">${ICON.lock} 待接入</span>
        </div>`
      )
      .join('');

    appEl.innerHTML = `
      <div class="home-page">
        <section class="hero container">
          <div class="hero-copy">
            <p class="eyebrow"><span class="eyebrow-line"></span> MEDICAL ENGLISH · UNIT 1 已上线</p>
            <h1 class="hero-title">把中医英语，<br><span class="hero-highlight">练成自己的。</span></h1>
            <p class="hero-lead">用你标黄的专业术语、标红的亮点表达做线索：整篇挖空、四选一、遮罩背诵，还有只给中文的整段自译。</p>
            <div class="hero-actions">
              <a class="btn btn-primary" href="#/unit/u1/passage">开始 Unit 1 练习 ${ICON.arrow}</a>
              <a class="btn btn-secondary" href="#/unit/u1/self">试试整段自译</a>
            </div>
            <p class="hero-note">当前练法：<strong>${modeLabel}</strong><span class="hero-note-dot">·</span>下面的入口会跟着切换</p>
          </div>
          <div class="hero-art" aria-hidden="true">
            <div class="preview-paper">
              <div class="preview-top"><span class="preview-no">UNIT 1</span><span class="preview-title">头痛的分类与治疗</span></div>
              <p class="preview-zh">由感冒引起的头痛主要分为<mark class="hl hl-yellow">风寒型与风热型</mark>。</p>
              <p class="preview-en">Headaches caused by colds are mainly divided into two types: <span class="preview-blank">?</span> and <span class="preview-blank">?</span>.</p>
              <div class="preview-bottom"><span class="preview-stamp">12</span><span>个标注词</span><span class="preview-dots"><i class="dot-yellow"></i><i class="dot-red"></i></span></div>
            </div>
            <div class="hero-ink"></div>
          </div>
        </section>

        <section class="container unit-section">
          <div class="section-head">
            <div>
              <p class="eyebrow">START HERE</p>
              <h2 class="section-title">Unit 1 · 先做一篇</h2>
            </div>
            <p class="section-note">演示版已把这一篇的三种入口做完整：整篇、标注词、整段自译。后续 6 篇会沿用同一套结构接入。</p>
          </div>
          <article class="unit-card">
            <div class="unit-card-head">
              <div class="unit-num">01</div>
              <div class="unit-title-block">
                <p class="eyebrow">UNIT 1</p>
                <h3 class="unit-title">头痛的分类与治疗 <span>Headaches</span></h3>
                <p class="unit-summary">感冒引起的头痛 · 分类、治疗与整体思路</p>
              </div>
              <div class="unit-meta">
                <span>${UNIT.sentences.length} 句</span><span>${BLANK_ORDER.length} 空</span><span>${UNIT.terms.length} 个标注词</span>
              </div>
            </div>
            <div class="unit-mode-row">
              <div class="control-group">
                <span class="control-label">版式</span>
                ${renderSegmented('version', '版式', [{ value: 'fill', label: '填空版' }, { value: 'choice', label: '选择版' }], prefs.version)}
              </div>
              <div class="control-group">
                <span class="control-label">功能</span>
                ${renderSegmented('func', '功能', [{ value: 'quiz', label: '做题' }, { value: 'recite', label: '背诵' }], prefs.func)}
              </div>
              <p class="mode-help">这个开关会同时作用于「整篇」和「标注词」。</p>
            </div>
            <div class="unit-modules">
              <a class="module-card" href="#/unit/u1/passage">
                <span class="module-no">A</span>
                <span class="module-copy"><strong>整篇中译英</strong><small>${modeLabel} · ${UNIT.sentences.length} 句 · ${BLANK_ORDER.length} 空</small></span>
                <span class="module-go">${ICON.arrow}</span>
              </a>
              <a class="module-card" href="#/unit/u1/terms">
                <span class="module-no">B</span>
                <span class="module-copy"><strong>标注词专项</strong><small>${modeLabel} · ${UNIT.terms.length} 个词</small></span>
                <span class="module-go">${ICON.arrow}</span>
              </a>
              <a class="module-card" href="#/unit/u1/self">
                <span class="module-no">C</span>
                <span class="module-copy"><strong>整段自译</strong><small>只给中文 · 逐句对照 · 自评</small></span>
                <span class="module-go">${ICON.arrow}</span>
              </a>
            </div>
            <div class="unit-progress-row">
              <span class="unit-progress-text">${progressLine}</span>
              <a class="text-link" href="#/records">看记录 ${ICON.arrow}</a>
            </div>
          </article>
        </section>

        <section class="container roadmap-section">
          <div class="section-head">
            <div>
              <p class="eyebrow">NEXT</p>
              <h2 class="section-title">后面的 6 篇</h2>
            </div>
            <p class="section-note">结构相同：整篇 / 标注词 / 整段自译。</p>
          </div>
          <div class="roadmap">${roadmap}</div>
        </section>

        <section class="container how-section">
          <div class="section-head">
            <div>
              <p class="eyebrow">HOW IT WORKS</p>
              <h2 class="section-title">一轮怎么练</h2>
            </div>
          </div>
          <div class="how-grid">
            <article class="how-card"><span class="how-no">01</span><h3>做题</h3><p>填空版直接写，选择版点空选。交卷后按空计分，错处会亮出来。</p></article>
            <article class="how-card"><span class="how-no">02</span><h3>看解析</h3><p>错空自动进入“待巩固”，附上原句和标注说明，不用再翻回文档找。</p></article>
            <article class="how-card"><span class="how-no">03</span><h3>背诵与自译</h3><p>遮住整句或点空揭晓；最后只用中文，把整段自己译一遍，再逐句对照。</p></article>
          </div>
        </section>

        <div class="container">${renderFooter()}</div>
      </div>`;

    bindPrefControls(appEl, () => rerenderWithScroll(renderHomeView));
  }

  /* ---------------- passage helpers ---------------- */
  function makePassageSession() {
    return {
      key: `${UNIT.id}|${prefs.version}|${prefs.func}`,
      version: prefs.version,
      func: prefs.func,
      answers: {},
      submitted: false,
      results: {},
      stats: null,
      openBlankId: null,
      hintsOn: false,
      revealed: new Set(),
      veil: false,
      veilRevealed: new Set()
    };
  }

  function preparePassageSession() {
    const key = `${UNIT.id}|${prefs.version}|${prefs.func}`;
    if (!passageSession || passageSession.key !== key) passageSession = makePassageSession();
  }

  function countFilled(session) {
    return BLANK_ORDER.filter((id) => String(session.answers[id] || '').trim() !== '').length;
  }

  function syncPassageInputs() {
    appEl.querySelectorAll('[data-blank-id]').forEach((input) => {
      passageSession.answers[input.dataset.blankId] = input.value;
    });
  }

  function passageStatusText(session) {
    if (session.func === 'quiz') {
      if (session.submitted) {
        const got = session.stats.correct + session.stats.almost;
        return `已交卷 · 对 ${got} / ${BLANK_ORDER.length} 空`;
      }
      return `已填 ${countFilled(session)} / ${BLANK_ORDER.length}`;
    }
    return '点空格，揭晓答案';
  }

  function updatePassageStatus() {
    const target = appEl.querySelector('[data-passage-status]');
    if (target) target.textContent = passageStatusText(passageSession);
  }

  function renderResultBlank(id, session) {
    const term = TERM_MAP[id];
    const result = session.results[id] || { user: '', status: 'wrong' };
    const correct = term.en;
    const user = result.user || '';
    if (result.status === 'correct') {
      return `<span class="blank-result is-correct">${esc(user)}<span class="sr-only">（正确）</span></span>`;
    }
    if (result.status === 'almost') {
      return `<span class="blank-result is-almost">${esc(user)}<span class="result-fix">→ ${esc(correct)}</span><span class="sr-only">（拼写差一点）</span></span>`;
    }
    return `<span class="blank-result is-wrong">${user ? `<s>${esc(user)}</s>` : '<span class="result-empty">未填</span>'}<span class="result-fix">→ ${esc(correct)}</span><span class="sr-only">（错误）</span></span>`;
  }

  function renderPassageBlank(id) {
    const session = passageSession;
    const term = TERM_MAP[id];
    const meta = BLANK_META[id];
    const color = blankColor(term);

    if (session.func === 'quiz') {
      if (session.submitted) return renderResultBlank(id, session);
      if (session.version === 'fill') {
        const value = session.answers[id] || '';
        const width = value ? Math.max(4, Math.min(30, value.length + 1)) : Math.max(4, Math.min(9, term.en.length + 1));
        return `<input class="blank-input blank-${color}" type="text" data-blank-id="${id}" value="${esc(value)}" aria-label="第 ${meta.number} 空：${esc(term.zh)}" autocomplete="off" autocapitalize="off" spellcheck="false" style="--blank-chars:${width}">`;
      }
      const value = session.answers[id] || '';
      const open = session.openBlankId === id;
      return `<button type="button" class="blank-choice blank-${color}${value ? ' has-value' : ''}${open ? ' is-open' : ''}" data-choice-blank="${id}" aria-expanded="${open}" aria-label="第 ${meta.number} 空，点击选择">${esc(value || '选择答案')}</button>`;
    }

    const revealed = session.revealed.has(id);
    return `<button type="button" class="blank-choice blank-${color}${revealed ? ' is-revealed' : ''}" data-reveal-blank="${id}" aria-pressed="${revealed}" aria-label="第 ${meta.number} 空：${revealed ? esc(term.en) : '点击揭晓'}">${revealed ? esc(term.en) : '···'}</button>`;
  }

  function renderPassageEnglish(sentence, sentenceIndex) {
    const session = passageSession;
    if (session.func === 'recite' && session.veil) {
      if (!session.veilRevealed.has(sentenceIndex)) {
        return `<button type="button" class="sentence-veil" data-veil-index="${sentenceIndex}"><span class="veil-dots">•••</span><span class="veil-copy">点击显示本句</span></button>`;
      }
      return `<div class="sentence-full-wrap"><p class="sentence-full" lang="en">${esc(sentence.en)}</p><button type="button" class="veil-rehide" data-veil-hide="${sentenceIndex}" title="遮住本句">${ICON.x}<span>遮住</span></button></div>`;
    }
    return PARSED[sentenceIndex]
      .map((part) => {
        if (part.type === 'text') return esc(part.text);
        return renderPassageBlank(part.id);
      })
      .join('');
  }

  function renderPassageChoicePanel(id) {
    const term = TERM_MAP[id];
    const meta = BLANK_META[id];
    const options = getPassageOptions(term);
    const current = passageSession.answers[id] || '';
    return `<div class="sentence-options" role="group" aria-label="第 ${meta.number} 空的选项">
      <div class="sentence-options-head">
        <span class="sentence-options-kicker">第 ${meta.number} 空</span>
        <span class="sentence-options-term">${markedText(term.zh, term.zhMark)}</span>
        <span class="sentence-options-hint">选出最合适的英文</span>
      </div>
      <div class="inline-options">
        ${options
          .map((option, index) => {
            const selected = normEn(option.text) === normEn(current);
            return `<button type="button" class="inline-option${selected ? ' is-selected' : ''}" data-inline-option="${index}" data-blank-target="${id}" aria-pressed="${selected}">
              <span class="option-letter">${String.fromCharCode(65 + index)}</span>
              <span class="option-text">${esc(option.text)}</span>
            </button>`;
          })
          .join('')}
      </div>
    </div>`;
  }

  function renderPassageFooter(session) {
    if (session.func === 'quiz') {
      if (session.submitted) return '';
      return `<div class="passage-footer-note">未填的空按错计；答错的词会自动进入「待巩固」。</div>
        <div class="passage-footer-actions">
          <button type="button" class="btn btn-primary" data-action="passage-submit">交卷 ${ICON.arrow}</button>
          <button type="button" class="btn btn-ghost" data-action="passage-clear">清空作答</button>
        </div>`;
    }
    return `<div class="passage-footer-note">背诵模式不判分：点击空格会揭晓答案，再点一次可以遮回去。</div>
      <div class="passage-footer-actions">
        <button type="button" class="btn btn-secondary" data-action="passage-reveal-all">全部揭晓</button>
        <button type="button" class="btn btn-ghost" data-action="passage-reveal-none">全部遮住</button>
      </div>`;
  }

  function renderPassageResultBanner(session) {
    if (!session.submitted || !session.stats) return '';
    const { correct, almost, wrong, pct } = session.stats;
    const got = correct + almost;
    const total = BLANK_ORDER.length;
    const stat = unitStore().passage[session.version];
    const allRight = wrong === 0 && almost === 0;
    const detail = almost > 0 ? `含 ${almost} 处拼写小差` : '';

    return `<section class="result-banner" id="resultBanner">
      <div class="score-ring" style="--pct:${pct}" role="img" aria-label="正确率 ${pct}%"><span>${pct}<small>%</small></span></div>
      <div class="result-copy">
        <p class="eyebrow">本次结果</p>
        <h2 class="result-title">${allRight ? '全对，稳。' : `对 ${got} / ${total} 空`}</h2>
        <p class="result-detail">${detail ? `${detail}。` : ''}历史最佳 ${stat.best}% · 已练 ${stat.attempts} 次。${wrong > 0 ? `错 ${wrong} 空已记入「待巩固」。` : '没有新增错题。'}</p>
        <div class="result-actions">
          <button type="button" class="btn btn-primary" data-action="passage-retry">再做一次 ${ICON.arrow}</button>
        </div>
      </div>
    </section>`;
  }

  function renderReviewPanel(session) {
    if (!session.submitted) return '';
    const ids = BLANK_ORDER.filter((id) => {
      const result = session.results[id];
      return result && (result.status === 'wrong' || result.status === 'almost');
    });
    if (!ids.length) return '';

    const items = ids
      .map((id) => {
        const term = TERM_MAP[id];
        const meta = BLANK_META[id];
        const result = session.results[id];
        const sentence = UNIT.sentences[meta.sentence];
        const statusLabel = result.status === 'almost' ? '拼写小差' : '这次没写对';
        const userLine = result.user ? `你写的是 <s>${esc(result.user)}</s>` : '这一空没有填写';
        return `<article class="review-item">
          <div class="review-item-head">
            <span class="review-no">第 ${meta.number} 空</span>
            <span class="review-pair">${markedText(term.zh, term.zhMark)} <span class="pair-arrow">→</span> ${markedText(term.en, term.enMark)}</span>
            <div class="review-tags">${termTagsHtml(term)}</div>
          </div>
          <p class="review-status">${statusLabel} · ${userLine}</p>
          <p class="review-context">${highlightInEnglish(sentence.en, term.en)}</p>
          <p class="review-note"><span>小贴士</span>${esc(term.note)}</p>
        </article>`;
      })
      .join('');

    return `<section class="review-panel">
      <div class="review-panel-head">
        <div>
          <p class="eyebrow">REVIEW</p>
          <h2 class="section-title">需要再看一眼</h2>
        </div>
        <p class="section-note">按空对照原句和提示，回到空格处就懂了。</p>
      </div>
      <div class="review-list">${items}</div>
    </section>`;
  }

  function renderPassageView() {
    const session = passageSession;
    const openId = session.func === 'quiz' && session.version === 'choice' && !session.submitted ? session.openBlankId : null;
    const rows = UNIT.sentences
      .map((sentence, index) => `<div class="sentence-row">
        <div class="sentence-num">${pad2(index + 1)}</div>
        <div class="sentence-zh" lang="zh-CN">${sentence.zhHtml}</div>
        <div class="sentence-en" lang="en">${renderPassageEnglish(sentence, index)}</div>
        ${openId && BLANK_META[openId].sentence === index ? renderPassageChoicePanel(openId) : ''}
      </div>`)
      .join('');

    const footerHtml = renderPassageFooter(session);

    appEl.innerHTML = `<main class="page container practice-page passage-page">
      ${practiceChromeHtml('passage', true)}

      ${renderPassageResultBanner(session)}

      <section class="passage-card">
        <header class="passage-toolbar">
          <div class="legend">
            <span class="legend-item"><i class="legend-dot dot-yellow"></i>黄标 · 专业术语</span>
            <span class="legend-item"><i class="legend-dot dot-red"></i>红标 · 亮点表达</span>
          </div>
          <div class="passage-status" data-passage-status>${passageStatusText(session)}</div>
        </header>
        <div class="column-labels"><span>中文原文</span><span>英文译文${session.func === 'quiz' ? ` · ${VERSION_LABEL[session.version]}` : ''}</span></div>
        <div class="sentence-list">${rows}</div>
        ${footerHtml ? `<footer class="passage-footer">${footerHtml}</footer>` : ''}
      </section>

      ${renderReviewPanel(session)}
      ${renderFooter()}
    </main>`;

    bindPassageEvents();
  }

  function openChoiceDialog(config) {
    if (dialogEl.open) dialogEl.close();
    const { kicker, title, promptHtml, tagsHtml, options, selected, recite, term, onChoose } = config;
    const selectedNorm = selected ? normEn(selected) : '';

    dialogEl.innerHTML = `<div class="dialog-card">
      <div class="dialog-head">
        <div>
          <p class="dialog-kicker">${esc(kicker)}</p>
          <h2 class="dialog-title" id="dialogTitle">${esc(title)}</h2>
        </div>
        <button type="button" class="icon-btn dialog-close" data-dialog-close aria-label="关闭">${ICON.x}</button>
      </div>
      <div class="dialog-prompt">
        <div class="dialog-prompt-main">${promptHtml}</div>
        <div class="dialog-tags">${tagsHtml || ''}</div>
      </div>
      <div class="dialog-options" role="group" aria-label="选项">
        ${options
          .map(
            (option, index) => `<button type="button" class="option-btn${selectedNorm && normEn(option.text) === selectedNorm ? ' is-selected' : ''}" data-option-index="${index}">
              <span class="option-letter">${String.fromCharCode(65 + index)}</span>
              <span class="option-text">${esc(option.text)}</span>
            </button>`
          )
          .join('')}
      </div>
      <p class="dialog-hint">${recite ? '选完立即对答案，不记分。' : '选出最贴近原文的答案。'}</p>
    </div>`;

    dialogEl.showModal();
    attachDialogClose();

    dialogEl.querySelectorAll('[data-option-index]').forEach((button) => {
      button.addEventListener('click', () => {
        const option = options[Number(button.dataset.optionIndex)];
        onChoose(option.text);
        if (recite) {
          showReciteDialogFeedback({
            kicker,
            promptHtml,
            tagsHtml,
            chosen: option.text,
            correct: term.en,
            term
          });
        } else {
          dialogEl.close();
        }
      });
    });
  }

  function showReciteDialogFeedback({ kicker, promptHtml, tagsHtml, chosen, correct, term }) {
    const correctFlag = normEn(chosen) === normEn(correct);
    dialogEl.innerHTML = `<div class="dialog-card">
      <div class="dialog-head">
        <div>
          <p class="dialog-kicker">${esc(kicker)} · 已揭晓</p>
          <h2 class="dialog-title" id="dialogTitle">${correctFlag ? '选对了' : '再记一下'}</h2>
        </div>
        <button type="button" class="icon-btn dialog-close" data-dialog-close aria-label="关闭">${ICON.x}</button>
      </div>
      <div class="dialog-prompt">
        <div class="dialog-prompt-main">${promptHtml}</div>
        <div class="dialog-tags">${tagsHtml || ''}</div>
      </div>
      <div class="dialog-result ${correctFlag ? 'is-correct' : 'is-wrong'}">
        ${correctFlag ? '' : `<p class="dialog-chosen">你选了 <s>${esc(chosen)}</s></p>`}
        <p class="dialog-correct">正确答案：<strong>${esc(correct)}</strong></p>
      </div>
      <div class="dialog-note-wrap"><p class="dialog-note">${esc(term.note)}</p></div>
      <div class="dialog-actions"><button type="button" class="btn btn-primary" data-dialog-close>知道了</button></div>
    </div>`;
    attachDialogClose();
    const focusTarget = dialogEl.querySelector('.dialog-actions [data-dialog-close]');
    if (focusTarget) focusTarget.focus();
  }

  function attachDialogClose() {
    dialogEl.querySelectorAll('[data-dialog-close]').forEach((button) => {
      button.addEventListener('click', () => dialogEl.close());
    });
  }

  function getPassageOptions(term) {
    return seededShuffle([term.en, ...term.distractorsEn], term.id).map((text) => ({
      text,
      correct: normEn(text) === normEn(term.en)
    }));
  }

  function updateChoiceBlankButton(button, id, term) {
    const session = passageSession;
    const revealed = session.func === 'recite' && session.revealed.has(id);
    const value = session.answers[id] || '';
    const text = session.func === 'recite' ? (revealed ? term.en : '选择答案') : (value || '选择答案');
    button.textContent = text;
    button.classList.toggle('has-value', session.func === 'quiz' && Boolean(value));
    button.classList.toggle('is-revealed', revealed);
    const meta = BLANK_META[id];
    button.setAttribute('aria-label', `第 ${meta.number} 空，${revealed || (session.func === 'quiz' && value) ? `当前：${text}` : '点击选择'}`);
  }

  function handlePassageChoiceClick(button) {
    const session = passageSession;
    if (session.func !== 'quiz' || session.submitted) return;
    const id = button.dataset.choiceBlank;
    session.openBlankId = session.openBlankId === id ? null : id;
    rerenderWithScroll(renderPassageView);
    requestAnimationFrame(() => {
      const panel = appEl.querySelector('.sentence-options');
      const row = panel && panel.closest('.sentence-row');
      if (!row) return;
      const rect = row.getBoundingClientRect();
      if (rect.top < 8 || rect.bottom > window.innerHeight - 8) {
        row.scrollIntoView({ behavior: motionBehavior(), block: 'center' });
      }
    });
  }

  function updateRevealButton(button, id) {
    const term = TERM_MAP[id];
    const revealed = passageSession.revealed.has(id);
    button.textContent = revealed ? term.en : '···';
    button.classList.toggle('is-revealed', revealed);
    button.setAttribute('aria-pressed', String(revealed));
    const meta = BLANK_META[id];
    button.setAttribute('aria-label', `第 ${meta.number} 空：${revealed ? term.en : '点击揭晓'}`);
  }

  function submitPassage() {
    const session = passageSession;
    syncPassageInputs();
    session.openBlankId = null;
    if (countFilled(session) === 0) {
      showToast('还没有填写任何空格');
      return;
    }

    const results = {};
    let correct = 0;
    let almost = 0;
    let wrong = 0;

    BLANK_ORDER.forEach((id) => {
      const term = TERM_MAP[id];
      const user = session.answers[id] || '';
      const result = checkAnswer(user, term.acceptEn, 'en');
      results[id] = { user, status: result.status };
      if (result.status === 'correct') correct += 1;
      else if (result.status === 'almost') almost += 1;
      else wrong += 1;
    });

    const total = BLANK_ORDER.length;
    const pct = Math.round(((correct + almost) / total) * 100);

    BLANK_ORDER.forEach((id) => {
      const status = results[id].status;
      if (status === 'wrong') adjustWrongCount(id, 1);
      else adjustWrongCount(id, -1);
    });

    session.results = results;
    session.stats = { correct, almost, wrong, pct, total };
    session.submitted = true;

    const stat = unitStore().passage[session.version];
    stat.attempts += 1;
    stat.last = pct;
    stat.best = Math.max(stat.best, pct);
    stat.lastAt = new Date().toISOString();
    saveStore();

    renderPassageView();
    const banner = appEl.querySelector('#resultBanner');
    if (banner) banner.scrollIntoView({ behavior: motionBehavior(), block: 'start' });
  }

  function clearPassageAnswers() {
    const session = passageSession;
    session.answers = {};
    session.openBlankId = null;
    session.revealed.clear();
    session.veilRevealed.clear();
    rerenderWithScroll(renderPassageView);
  }

  function resetPassageSession() {
    const modeKey = `${UNIT.id}|${prefs.version}|${prefs.func}`;
    passageSession = makePassageSession();
    passageSession.key = modeKey;
    renderPassageView();
    window.scrollTo({ top: 0, behavior: motionBehavior() });
  }

  function setAllPassageRevealed(flag) {
    passageSession.revealed = new Set(flag ? BLANK_ORDER : []);
    rerenderWithScroll(renderPassageView);
  }

  function setAllVeilRevealed(flag) {
    passageSession.veilRevealed = new Set(flag ? UNIT.sentences.map((_, index) => index) : []);
    rerenderWithScroll(renderPassageView);
  }

  function bindPassageEvents() {
    bindPrefControls(appEl, () => {
      preparePassageSession();
      rerenderWithScroll(renderPassageView);
    });

    appEl.querySelectorAll('[data-blank-id]').forEach((input) => {
      input.addEventListener('input', () => {
        passageSession.answers[input.dataset.blankId] = input.value;
        input.classList.toggle('has-value', Boolean(input.value.trim()));
        input.style.setProperty('--blank-chars', Math.max(4, Math.min(30, input.value.length + 1)));
        passageSession.confirmSubmit = false;
        updatePassageStatus();
      });
    });

    appEl.querySelectorAll('[data-choice-blank]').forEach((button) => {
      button.addEventListener('click', () => handlePassageChoiceClick(button));
    });

    appEl.querySelectorAll('[data-inline-option]').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.blankTarget;
        const options = getPassageOptions(TERM_MAP[id]);
        const option = options[Number(button.dataset.inlineOption)];
        if (!option) return;
        passageSession.answers[id] = option.text;
        passageSession.openBlankId = null;
        rerenderWithScroll(renderPassageView);
      });
    });

    appEl.querySelectorAll('[data-reveal-blank]').forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.revealBlank;
        if (passageSession.revealed.has(id)) passageSession.revealed.delete(id);
        else passageSession.revealed.add(id);
        updateRevealButton(button, id);
      });
    });

    appEl.querySelectorAll('[data-veil-index]').forEach((button) => {
      button.addEventListener('click', () => {
        const index = Number(button.dataset.veilIndex);
        passageSession.veilRevealed.add(index);
        rerenderWithScroll(renderPassageView);
      });
    });

    appEl.querySelectorAll('[data-veil-hide]').forEach((button) => {
      button.addEventListener('click', () => {
        const index = Number(button.dataset.veilHide);
        passageSession.veilRevealed.delete(index);
        rerenderWithScroll(renderPassageView);
      });
    });

    const on = (selector, action) => {
      appEl.querySelectorAll(selector).forEach((element) => element.addEventListener('click', action));
    };

    on('[data-action="toggle-hints"]', () => {
      passageSession.hintsOn = !passageSession.hintsOn;
      rerenderWithScroll(renderPassageView);
    });
    on('[data-action="toggle-veil"]', () => {
      passageSession.veil = !passageSession.veil;
      passageSession.veilRevealed.clear();
      rerenderWithScroll(renderPassageView);
    });
    on('[data-action="passage-submit"]', submitPassage);
    on('[data-action="passage-clear"]', clearPassageAnswers);
    on('[data-action="passage-retry"]', resetPassageSession);
    on('[data-action="passage-reveal-all"]', () => setAllPassageRevealed(true));
    on('[data-action="passage-reveal-none"]', () => setAllPassageRevealed(false));
    on('[data-action="passage-veil-show-all"]', () => setAllVeilRevealed(true));
    on('[data-action="passage-veil-hide-all"]', () => setAllVeilRevealed(false));
  }

  /* ---------------- terms ---------------- */
  function makeTermSession(key, retry) {
    const us = unitStore();
    const list = UNIT.terms.filter((term) => (retry ? (us.wrongCounts[term.id] || 0) > 0 : true));
    const ids = list.map((term) => term.id);
    const order = ids.slice();
    return {
      key,
      retry,
      version: prefs.version,
      func: prefs.func,
      dir: 'zh-en',
      ids,
      order,
      index: 0,
      phase: order.length ? 'question' : 'empty',
      overview: false,
      current: null,
      log: [],
      quizStates: {},
      reciteStates: {},
      markLog: { known: 0, fuzzy: 0, unknown: 0 },
      finalized: false
    };
  }

  function prepareTermSession() {
    const retry = route.name === 'terms' && route.query.get('retry') === 'wrong';
    const key = [UNIT.id, prefs.version, prefs.func, retry ? 'retry' : 'normal'].join('|');
    if (!termSession || termSession.key !== key) termSession = makeTermSession(key, retry);
  }

  function currentTerm() {
    return TERM_MAP[termSession.order[termSession.index]];
  }

  function syncTermItemState() {
    const session = termSession;
    if (!session) return;
    if (!session.order.length) {
      session.phase = 'empty';
      session.current = null;
      return;
    }
    if (session.phase === 'summary') return;
    const term = currentTerm();
    if (!term) {
      session.current = null;
      session.phase = 'question';
      return;
    }
    if (session.func === 'quiz') {
      const state = session.quizStates[term.id];
      session.current = state || null;
      session.phase = state ? 'feedback' : 'question';
    } else {
      const state = session.reciteStates[term.id];
      const revealed = Boolean(state && state.revealed);
      session.current = revealed ? state : null;
      session.phase = revealed ? 'feedback' : 'question';
    }
  }

  function moveTerm(delta) {
    const session = termSession;
    if (!session || !session.order.length || session.phase === 'summary') return;
    const next = session.index + delta;
    if (next < 0 || next >= session.order.length) return;
    session.index = next;
    session.overview = false;
    syncTermItemState();
    rerenderWithScroll(renderTermsView);
  }

  function toggleTermOverview() {
    const session = termSession;
    if (!session || !session.order.length || session.phase === 'summary') return;
    session.overview = !session.overview;
    if (!session.overview) syncTermItemState();
    rerenderWithScroll(renderTermsView);
  }

  function showTermFromOverview(index) {
    const session = termSession;
    if (!session || !session.order.length) return;
    session.overview = false;
    session.index = Math.max(0, Math.min(session.order.length - 1, Number(index) || 0));
    syncTermItemState();
    rerenderWithScroll(renderTermsView);
  }

  function renderTermProgress() {
    const session = termSession;
    const total = session.order.length;
    const current = Math.min(session.index + 1, total);
    const width = total ? Math.round((current / total) * 100) : 0;
    const prevDisabled = session.index <= 0;
    const nextDisabled = session.index >= total - 1;
    return `<div class="term-progress-row">
      <span class="term-progress-text">第 ${current} / ${total} ${session.func === 'quiz' ? '题' : '张'}</span>
      <div class="progress-track" aria-hidden="true"><span style="width:${width}%"></span></div>
      <span class="term-progress-mode">${session.func === 'quiz' ? `${VERSION_LABEL[session.version]} · 做题` : '背诵'}</span>
      <div class="term-pager" role="group" aria-label="翻页">
        <button type="button" class="chip-btn term-step-btn" data-term-step="-1"${prevDisabled ? ' disabled' : ''} aria-label="上一个标注词">${ICON.arrowLeft}<span>上一页</span></button>
        <button type="button" class="chip-btn term-step-btn" data-term-step="1"${nextDisabled ? ' disabled' : ''} aria-label="下一个标注词"><span>下一页</span>${ICON.arrow}</button>
        <button type="button" class="chip-btn term-overview-btn" data-action="term-overview">词表总览</button>
      </div>
    </div>`;
  }

  function renderTermOptions(term, sides, session) {
    const options = seededShuffle([sides.answer, ...sides.distractors], `${term.id}-${session.dir}`);
    return `<div class="term-options">
      ${options
        .map(
          (option, index) => `<button type="button" class="term-option" data-term-option="${index}">
            <span class="option-letter">${String.fromCharCode(65 + index)}</span>
            <span class="option-text">${esc(option)}</span>
          </button>`
        )
        .join('')}
    </div>`;
  }

  function renderTermQuestionCard() {
    const session = termSession;
    const term = currentTerm();
    const sides = getTermSides(term, session.dir);
    const isChoice = session.func === 'quiz' && session.version === 'choice';
    const isRecite = session.func === 'recite';
    const instruction = isRecite ? '先在心里回忆，再翻面' : isChoice ? '选出最合适的一项' : '看中文，写出英文';

    let interaction = '';
    if (isChoice) {
      interaction = renderTermOptions(term, sides, session);
    } else if (isRecite) {
      interaction = `<div class="term-reveal-wrap">
        <button type="button" class="btn btn-primary term-reveal-btn" data-action="term-reveal">${ICON.flip}翻面看答案</button>
        <p class="term-muted">先在心里把答案说出来，再看。</p>
      </div>`;
    } else {
      interaction = `<form class="term-fill-form" data-term-form novalidate>
        <input class="term-fill-input" type="text" name="answer" placeholder="Type the English term…" aria-label="填写英文答案" autocomplete="off" autocapitalize="off" spellcheck="false">
        <button type="submit" class="btn btn-primary">检查 ${ICON.arrow}</button>
      </form>`;
    }

    return `<article class="term-card">
      <div class="term-card-top">
        <div class="term-tags">${termTagsHtml(term)}</div>
        <span class="term-source">Unit ${UNIT.no} · 第 ${term.sentence + 1} 句${isRecite ? '<span class="term-side-badge">正面</span>' : ''}</span>
      </div>
      <p class="term-instruction">${instruction}</p>
      <h2 class="term-prompt">${markedText(sides.prompt, sides.promptMark)}</h2>
      ${interaction}
      <p class="term-card-footnote">${isRecite ? '背诵模式不记分，但会把「会 / 模糊 / 不熟」记进本机记录。' : '提交后立即反馈；错词会进入「待巩固」。'}</p>
    </article>`;
  }

  function renderMarkButtons() {
    return `<div class="mark-row">
      <span class="mark-row-label">这张卡</span>
      <button type="button" class="mark-btn mark-known" data-mark-level="known">会</button>
      <button type="button" class="mark-btn mark-fuzzy" data-mark-level="fuzzy">模糊</button>
      <button type="button" class="mark-btn mark-unknown" data-mark-level="unknown">不熟</button>
    </div>`;
  }

  function renderTermFeedbackCard() {
    const session = termSession;
    const term = currentTerm();
    const sides = getTermSides(term, session.dir);
    const current = session.current || {};
    const isRecite = session.func === 'recite';
    const isChoice = session.func === 'quiz' && session.version === 'choice';
    const status = current.status || null;
    const last = session.index >= session.order.length - 1;
    const sentence = UNIT.sentences[term.sentence];

    let icon = ICON.flip;
    let label = isRecite ? '已翻面' : '参考答案';
    let statusClass = 'neutral';
    if (status === 'correct') {
      icon = ICON.check;
      label = isRecite ? '选对了' : '答对了';
      statusClass = 'correct';
    } else if (status === 'almost') {
      icon = ICON.hint;
      label = '差一点';
      statusClass = 'almost';
    } else if (status === 'wrong') {
      icon = ICON.x;
      label = isRecite ? '再看一眼' : '再看一遍';
      statusClass = 'wrong';
    }

    const showUserAnswer = current.userAnswer && status && status !== 'correct';
    const actions = isRecite
      ? `${renderMarkButtons()}
        <div class="term-actions">
          <button type="button" class="btn btn-secondary btn-small" data-action="term-flip-back">${ICON.flip}翻回正面</button>
        </div>`
      : `<div class="term-actions">
          <button type="button" class="btn btn-primary" data-action="term-next">${last ? '看结果' : '下一题'} ${ICON.arrow}</button>
        </div>`;

    return `<article class="term-card term-feedback-card">
      <div class="term-card-top">
        <div class="term-tags">${termTagsHtml(term)}</div>
        <span class="term-source">Unit ${UNIT.no} · 第 ${term.sentence + 1} 句${isRecite ? '<span class="term-side-badge">背面</span>' : ''}</span>
      </div>
      <div class="term-feedback-head">
        <span class="feedback-icon ${statusClass}">${icon}</span>
        <div>
          <p class="feedback-label">${label}</p>
          <h2 class="term-prompt term-prompt-small">${markedText(sides.prompt, sides.promptMark)}</h2>
        </div>
      </div>
      <div class="term-answer-block">
        <span class="answer-label">参考答案</span>
        <p class="term-answer">${markedText(sides.answer, sides.answerMark)}</p>
        ${showUserAnswer ? `<p class="your-answer">你${isChoice ? '选' : '写'}的是：<s>${esc(current.userAnswer)}</s></p>` : ''}
      </div>
      <div class="term-context">
        <p class="context-zh">${sentence.zhHtml}</p>
        <p class="context-en">${highlightInEnglish(sentence.en, term.en)}</p>
      </div>
      <p class="term-note"><span class="note-label">小贴士</span>${esc(term.note)}</p>
      ${actions}
    </article>`;
  }

  function renderTermSummary() {
    const session = termSession;
    const total = session.order.length;
    if (session.func === 'quiz') {
      const correct = session.log.filter((entry) => entry.status !== 'wrong').length;
      const skipped = Math.max(0, total - session.log.length);
      const pct = total ? Math.round((correct / total) * 100) : 0;
      const stat = unitStore().termQuiz[session.version];
      const wrongEntries = session.log.filter((entry) => entry.status === 'wrong');
      const wrongList = wrongEntries
        .map((entry) => {
          const term = TERM_MAP[entry.id];
          return `<span class="summary-term">${esc(term.zh)} <span class="summary-arrow">→</span> ${esc(term.en)}</span>`;
        })
        .join('');
      return `<article class="result-banner term-summary">
        <div class="score-ring" style="--pct:${pct}" role="img" aria-label="正确率 ${pct}%"><span>${pct}<small>%</small></span></div>
        <div class="result-copy">
          <p class="eyebrow">${skipped ? '这一组结束' : '这一组完成'}</p>
          <h2 class="result-title">对 ${correct} / ${total} 词</h2>
          <p class="result-detail">${skipped ? `有 ${skipped} 词未作答，本轮不计入成绩。` : ''}${wrongEntries.length ? '错词已记入「待巩固」，可以在「记录」里重练。' : skipped ? '' : '这一组全对。'}历史最佳 ${stat.best}% · 已练 ${stat.attempts} 次。</p>
          ${wrongEntries.length ? `<div class="summary-terms">${wrongList}</div>` : ''}
          <div class="result-actions">
            <button type="button" class="btn btn-primary" data-action="term-restart">再练一组 ${ICON.arrow}</button>
          </div>
        </div>
      </article>`;
    }
    const marks = session.markLog;
    const markedCount = Object.values(session.reciteStates).filter((state) => state.mark).length;
    const unmarked = Math.max(0, total - markedCount);
    return `<article class="result-banner term-summary recite-summary">
      <div class="recite-summary-seal">${session.markLog.known === total ? '熟' : '背'}</div>
      <div class="result-copy">
        <p class="eyebrow">${unmarked ? '这一轮结束' : '这一轮背完'}</p>
        <h2 class="result-title">${total} 张卡片</h2>
        <p class="result-detail">${unmarked ? `还有 ${unmarked} 张未标记。` : ''}标记会保存在本机记录里，可以到「记录」查看掌握情况。</p>
        <div class="mark-summary">
          <span class="mark-pill known">会 ${marks.known || 0}</span>
          <span class="mark-pill fuzzy">模糊 ${marks.fuzzy || 0}</span>
          <span class="mark-pill unknown">不熟 ${marks.unknown || 0}</span>
        </div>
        <div class="result-actions">
          <button type="button" class="btn btn-primary" data-action="term-restart">再背一遍 ${ICON.arrow}</button>
        </div>
      </div>
    </article>`;
  }

  function renderTermEmptyCard() {
    const session = termSession;
    const isRetry = session.retry;
    return `<article class="empty-card">
      <div class="empty-seal">${isRetry ? '净' : '空'}</div>
      <h2>${isRetry ? '错题本已经清空了' : '这里暂时没有词'}</h2>
      <p>${isRetry ? '去整篇或标注词里继续练，做错的词会自动出现在这里。' : '先去练整篇吧。'}</p>
      <div class="empty-actions">
        ${isRetry ? '<a class="btn btn-primary" href="#/terms">练全部词</a>' : '<a class="btn btn-primary" href="#/">做整篇练习</a>'}
      </div>
    </article>`;
  }

  function renderTermOverview() {
    const session = termSession;
    const total = session.order.length;
    const rows = session.order
      .map((id, index) => {
        const term = TERM_MAP[id];
        return `<button type="button" class="term-overview-item" data-term-jump="${index}">
          <span class="term-overview-no">${pad2(index + 1)}</span>
          <span class="term-overview-main">
            <span class="term-overview-pair">
              <span class="term-overview-zh">${markedText(term.zh, term.zhMark)}</span>
              <span class="pair-arrow">→</span>
              <span class="term-overview-en">${markedText(term.en, term.enMark)}</span>
            </span>
            <span class="term-overview-tags">${termTagsHtml(term)}</span>
          </span>
        </button>`;
      })
      .join('');
    return `<section class="term-overview">
      <header class="term-overview-head">
        <div>
          <p class="eyebrow">WORD LIST</p>
          <h2 class="section-title">${session.retry ? '错题词表总览' : '标注词总览'}</h2>
          <p class="section-note">共 ${total} 个词 · 点任意一条跳到卡片；不用先作答。</p>
        </div>
        <button type="button" class="btn btn-secondary btn-small" data-action="term-cards">${ICON.arrowLeft}回到卡片</button>
      </header>
      <div class="term-overview-list">${rows}</div>
    </section>`;
  }

  function renderTermsView() {
    const session = termSession;
    const retry = session.retry;
    const showOverview = Boolean(session.overview) && session.phase !== 'summary' && session.order.length > 0;
    const head = session.phase === 'summary' || showOverview
      ? ''
      : session.order.length
        ? renderTermProgress()
        : '';
    const stage = session.phase === 'summary'
      ? renderTermSummary()
      : session.order.length === 0
        ? renderTermEmptyCard()
        : showOverview
          ? renderTermOverview()
          : session.phase === 'feedback'
            ? renderTermFeedbackCard()
            : renderTermQuestionCard();

    appEl.innerHTML = `<main class="page container practice-page terms-page">
      ${practiceChromeHtml('terms', true)}

      ${retry ? `<div class="retry-banner">
        <span class="retry-title">${ICON.pen} 错题重练 · ${session.order.length} 词</span>
        <span class="retry-meta">当前：${session.func === 'quiz' ? `${VERSION_LABEL[session.version]} · 做题` : '背诵'}</span>
        <a class="text-link" href="#/terms">退出错题重练 ${ICON.arrow}</a>
      </div>` : ''}

      ${head}
      ${stage}
      ${renderFooter()}
    </main>`;

    bindTermsEvents();
  }

  function bindTermsEvents() {
    bindPrefControls(appEl, () => {
      const wasOverview = termSession && termSession.overview;
      prepareTermSession();
      if (wasOverview) termSession.overview = true;
      rerenderWithScroll(renderTermsView);
    });

    const session = termSession;

    if (session.phase === 'summary') {
      const restart = appEl.querySelector('[data-action="term-restart"]');
      if (restart) restart.addEventListener('click', restartTermSession);
      return;
    }

    if (!session.order.length) return;

    if (session.overview) {
      appEl.querySelectorAll('[data-term-jump]').forEach((button) => {
        button.addEventListener('click', () => showTermFromOverview(Number(button.dataset.termJump)));
      });
      const back = appEl.querySelector('[data-action="term-cards"]');
      if (back) back.addEventListener('click', toggleTermOverview);
      return;
    }

    const bindTermPager = () => {
      appEl.querySelectorAll('[data-term-step]').forEach((button) => {
        button.addEventListener('click', () => moveTerm(Number(button.dataset.termStep)));
      });
      const overview = appEl.querySelector('[data-action="term-overview"]');
      if (overview) overview.addEventListener('click', toggleTermOverview);
    };
    bindTermPager();

    if (session.func === 'quiz') {
      const form = appEl.querySelector('[data-term-form]');
      if (form) {
        const input = form.querySelector('.term-fill-input');
        form.addEventListener('submit', (event) => {
          event.preventDefault();
          const value = input.value.trim();
          if (!value) {
            showToast('先写下答案，再检查');
            input.focus();
            return;
          }
          answerTermQuestion(value);
        });
      }

      appEl.querySelectorAll('[data-term-option]').forEach((button) => {
        button.addEventListener('click', () => {
          const term = currentTerm();
          const sides = getTermSides(term, session.dir);
          const options = seededShuffle([sides.answer, ...sides.distractors], `${term.id}-${session.dir}`);
          answerTermQuestion(options[Number(button.dataset.termOption)]);
        });
      });

      const next = appEl.querySelector('[data-action="term-next"]');
      if (next) next.addEventListener('click', nextTermQuestion);
      return;
    }

    const reveal = appEl.querySelector('[data-action="term-reveal"]');
    if (reveal) reveal.addEventListener('click', revealTermAnswer);

    appEl.querySelectorAll('[data-mark-level]').forEach((button) => {
      button.addEventListener('click', () => markTerm(button.dataset.markLevel));
    });

    const flipBack = appEl.querySelector('[data-action="term-flip-back"]');
    if (flipBack) {
      flipBack.addEventListener('click', () => {
        const term = currentTerm();
        const state = termSession.reciteStates[term.id];
        if (state) state.revealed = false;
        syncTermItemState();
        rerenderWithScroll(renderTermsView);
      });
    }
  }

  function answerTermQuestion(userAnswer) {
    const session = termSession;
    if (session.phase !== 'question') return;
    const term = currentTerm();
    const sides = getTermSides(term, session.dir);
    const answerNorm = sides.answerLang === 'zh' ? normZh : normEn;
    const result = session.version === 'choice'
      ? { status: answerNorm(userAnswer) === answerNorm(sides.answer) ? 'correct' : 'wrong' }
      : checkAnswer(userAnswer, sides.accept, sides.answerLang);

    if (session.func === 'quiz') {
      if (result.status === 'wrong') adjustWrongCount(term.id, 1);
      else adjustWrongCount(term.id, -1);
      session.log.push({ id: term.id, status: result.status, userAnswer });
      session.quizStates[term.id] = { userAnswer, status: result.status };
    }

    session.current = { userAnswer, status: result.status };
    session.phase = 'feedback';
    saveStore();
    rerenderWithScroll(renderTermsView);
  }

  function revealTermAnswer() {
    const session = termSession;
    if (session.phase !== 'question') return;
    const term = currentTerm();
    const state = session.reciteStates[term.id] || { userAnswer: '', status: null, mark: null };
    state.revealed = true;
    session.reciteStates[term.id] = state;
    session.current = state;
    session.phase = 'feedback';
    rerenderWithScroll(renderTermsView);
  }

  function nextTermQuestion() {
    const session = termSession;
    if (session.index >= session.order.length - 1) {
      session.overview = false;
      session.phase = 'summary';
      if (session.func === 'quiz') finishTermQuiz();
    } else {
      session.index += 1;
      session.overview = false;
      syncTermItemState();
    }
    rerenderWithScroll(renderTermsView);
  }

  function finishTermQuiz() {
    const session = termSession;
    if (session.finalized) return;
    const total = session.order.length;
    if (session.log.length < total) {
      session.finalized = true;
      return;
    }
    const correct = session.log.filter((entry) => entry.status !== 'wrong').length;
    const pct = total ? Math.round((correct / total) * 100) : 0;
    const stat = unitStore().termQuiz[session.version];
    stat.attempts += 1;
    stat.last = pct;
    stat.best = Math.max(stat.best, pct);
    stat.lastAt = new Date().toISOString();
    session.finalized = true;
    saveStore();
  }

  function markTerm(level) {
    const session = termSession;
    const term = currentTerm();
    const state = session.reciteStates[term.id] || { userAnswer: '', status: null, mark: null };
    const previous = state.mark;
    if (previous !== level) {
      if (previous) session.markLog[previous] = Math.max(0, (session.markLog[previous] || 0) - 1);
      session.markLog[level] = (session.markLog[level] || 0) + 1;
      state.mark = level;
    }
    state.revealed = true;
    session.reciteStates[term.id] = state;
    session.current = state;
    unitStore().mastery[term.id] = level;
    saveStore();
    if (session.index >= session.order.length - 1) {
      session.overview = false;
      session.phase = 'summary';
    } else {
      session.index += 1;
      session.overview = false;
      syncTermItemState();
    }
    rerenderWithScroll(renderTermsView);
  }

  function restartTermSession() {
    const retry = termSession.retry;
    termSession = makeTermSession(termSession.key, retry);
    renderTermsView();
    window.scrollTo({ top: 0, behavior: motionBehavior() });
  }

  /* ---------------- self translation ---------------- */
  function selfProgressHtml() {
    const counts = selfMarkCounts();
    return `<span class="self-progress-main">已自评 <strong>${counts.done}</strong> / ${UNIT.sentences.length}</span>
      <span class="self-pill good">到位 ${counts.good}</span>
      <span class="self-pill fuzzy">差不多 ${counts.fuzzy}</span>
      <span class="self-pill bad">还不会 ${counts.bad}</span>`;
  }

  function updateSelfProgressUI() {
    const target = appEl.querySelector('[data-self-progress]');
    if (target) target.innerHTML = selfProgressHtml();
  }

  function tokenizeForDiff(text) {
    return String(text || '')
      .split(/\s+/)
      .filter((token) => token.replace(/[^A-Za-z0-9]/g, '') !== '');
  }

  function diffWords(userText, refText) {
    const userTokens = tokenizeForDiff(userText);
    const refTokens = tokenizeForDiff(refText);
    if (!userTokens.length) {
      return {
        userHtml: '<span class="compare-empty">（这一句还没写）</span>',
        refHtml: esc(refText)
      };
    }
    const normToken = (token) => token.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
    const uNorm = userTokens.map(normToken);
    const rNorm = refTokens.map(normToken);
    const m = userTokens.length;
    const n = refTokens.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i -= 1) {
      for (let j = n - 1; j >= 0; j -= 1) {
        if (uNorm[i] && uNorm[i] === rNorm[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
        else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    const userParts = [];
    const refParts = [];
    while (i < m && j < n) {
      if (uNorm[i] && uNorm[i] === rNorm[j]) {
        userParts.push({ text: userTokens[i], type: 'same' });
        refParts.push({ text: refTokens[j], type: 'same' });
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        userParts.push({ text: userTokens[i], type: 'extra' });
        i += 1;
      } else {
        refParts.push({ text: refTokens[j], type: 'missing' });
        j += 1;
      }
    }
    while (i < m) {
      userParts.push({ text: userTokens[i], type: 'extra' });
      i += 1;
    }
    while (j < n) {
      refParts.push({ text: refTokens[j], type: 'missing' });
      j += 1;
    }
    return {
      userHtml: userParts.length
        ? userParts
            .map((part) => (part.type === 'same' ? esc(part.text) : `<span class="diff-extra">${esc(part.text)}</span>`))
            .join(' ')
        : '<span class="compare-empty">（这一句还没写）</span>',
      refHtml: refParts
        .map((part) => (part.type === 'same' ? esc(part.text) : `<mark class="diff-missing">${esc(part.text)}</mark>`))
        .join(' ')
    };
  }

  function renderSelfRow(sentence, index, compared) {
    const us = unitStore();
    const draft = us.self.drafts[index] || '';
    const mark = us.self.marks[index] || '';
    const diff = diffWords(draft, sentence.en);
    return `<article class="self-row">
      <div class="self-row-head">
        <span class="sentence-num">${pad2(index + 1)}</span>
        <div class="self-zh" lang="zh-CN">${sentence.zhHtml}</div>
      </div>
      <textarea class="self-textarea" data-self-input="${index}" rows="3" placeholder="写下这一句的英文…" spellcheck="false" aria-label="第 ${index + 1} 句自译">${esc(draft)}</textarea>
      ${compared
        ? `<div class="self-compare" data-compare-row="${index}">
            <div class="compare-line">
              <span class="compare-label">你的写法</span>
              <div class="compare-text compare-user" data-compare-user="${index}">${diff.userHtml}</div>
            </div>
            <div class="compare-line">
              <span class="compare-label">参考译文</span>
              <div class="compare-text compare-ref" data-compare-ref="${index}">${diff.refHtml}</div>
            </div>
            <div class="self-mark-row">
              <span class="self-mark-label">这句怎么样？</span>
              <button type="button" class="self-mark-btn mark-good${mark === 'good' ? ' is-active' : ''}" data-self-mark="good" data-sentence="${index}">到位</button>
              <button type="button" class="self-mark-btn mark-fuzzy${mark === 'fuzzy' ? ' is-active' : ''}" data-self-mark="fuzzy" data-sentence="${index}">差不多</button>
              <button type="button" class="self-mark-btn mark-bad${mark === 'bad' ? ' is-active' : ''}" data-self-mark="bad" data-sentence="${index}">还不会</button>
            </div>
          </div>`
        : ''}
    </article>`;
  }

  function renderSelfView() {
    const us = unitStore();
    const compared = selfView.compare;

    appEl.innerHTML = `<main class="page container practice-page self-page">
      ${practiceChromeHtml('self', false)}

      <section class="self-intro">
        <p>不看英文译文，逐句写下你的译法。对照时只做词面提示，<strong>换一种说法不算错</strong>；最后的“到位 / 差不多 / 还不会”由你自己判断。</p>
        <div class="self-progress" data-self-progress>${selfProgressHtml()}</div>
      </section>

      ${compared ? `<p class="compare-legend"><mark class="diff-missing">黄色</mark> 是参考译文里你没写到的词；<span class="diff-extra sample">虚线</span> 是你多写或换用的词。只作词面提示，换一种说法不算错。</p>` : ''}

      <div class="self-list">
        ${UNIT.sentences.map((sentence, index) => renderSelfRow(sentence, index, compared)).join('')}
      </div>

      ${compared
        ? `<div class="self-bottom-actions"><button type="button" class="btn btn-secondary" data-action="self-hide">收起参考译文</button></div>`
        : `<div class="self-bottom-actions"><button type="button" class="btn btn-primary" data-action="self-compare">对照参考译文 ${ICON.arrow}</button></div>`}
      ${renderFooter()}
    </main>`;

    bindSelfEvents();
  }

  function bindSelfEvents() {
    const textareas = appEl.querySelectorAll('[data-self-input]');
    textareas.forEach((textarea) => {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
      textarea.addEventListener('input', () => {
        const index = Number(textarea.dataset.selfInput);
        unitStore().self.drafts[index] = textarea.value;
        unitStore().self.updatedAt = new Date().toISOString();
        textarea.style.height = 'auto';
        textarea.style.height = `${textarea.scrollHeight}px`;
        scheduleSave();

        if (selfView.compare) {
          const sentence = UNIT.sentences[index];
          const diff = diffWords(textarea.value, sentence.en);
          const userEl = appEl.querySelector(`[data-compare-user="${index}"]`);
          const refEl = appEl.querySelector(`[data-compare-ref="${index}"]`);
          if (userEl) userEl.innerHTML = diff.userHtml;
          if (refEl) refEl.innerHTML = diff.refHtml;
        }
      });
    });

    const compare = () => {
      const hasDraft = UNIT.sentences.some((_, index) => String(unitStore().self.drafts[index] || '').trim());
      if (!hasDraft) {
        showToast('先写下至少一句，再对照参考');
        return;
      }
      selfView.compare = true;
      rerenderWithScroll(renderSelfView);
    };

    appEl.querySelectorAll('[data-action="self-compare"]').forEach((button) => {
      button.addEventListener('click', compare);
    });

    appEl.querySelectorAll('[data-action="self-hide"]').forEach((button) => {
      button.addEventListener('click', () => {
        selfView.compare = false;
        rerenderWithScroll(renderSelfView);
      });
    });

    appEl.querySelectorAll('[data-self-mark]').forEach((button) => {
      button.addEventListener('click', () => {
        const index = Number(button.dataset.sentence);
        const level = button.dataset.selfMark;
        const self = unitStore().self;
        if (self.marks[index] === level) delete self.marks[index];
        else self.marks[index] = level;
        self.updatedAt = new Date().toISOString();
        saveStore();
        const row = button.closest('.self-compare');
        if (row) {
          row.querySelectorAll('[data-self-mark]').forEach((other) => {
            other.classList.toggle('is-active', other === button && self.marks[index] === level);
          });
        }
        updateSelfProgressUI();
      });
    });
  }

  /* ---------------- unit overview ---------------- */
  function openOverviewUnit(unitId) {
    if (!DATA.units.some((unit) => unit.id === unitId)) return;
    if (unitId === UNIT.id) return;
    prefs.unitId = unitId;
    saveStore();
    setCurrentUnit(unitId);
    passageSession = null;
    termSession = null;
    selfView.compare = false;
  }

  function renderOverviewView() {
    const totalSentences = DATA.units.reduce((sum, unit) => sum + unit.sentences.length, 0);
    const totalTerms = DATA.units.reduce((sum, unit) => sum + unit.terms.length, 0);
    const rows = DATA.units
      .map((unit) => {
        const isCurrent = unit.id === UNIT.id;
        return `<a class="overview-unit${isCurrent ? ' is-current' : ''}" href="#/" data-unit-open="${unit.id}">
          <span class="overview-unit-no">U${unit.no}</span>
          <span class="overview-unit-main">
            <span class="overview-unit-title">${esc(unit.titleZh)}${isCurrent ? '<span class="overview-current">当前</span>' : ''}</span>
            <span class="overview-unit-en">${esc(unit.titleEn)}</span>
            <span class="overview-unit-summary">${esc(unit.summary || '')}</span>
          </span>
          <span class="overview-unit-meta">
            <span>${unit.sentences.length} 句</span>
            <span>${unit.terms.length} 个标注词</span>
          </span>
          <span class="overview-unit-arrow" aria-hidden="true">${ICON.arrow}</span>
        </a>`;
      })
      .join('');

    appEl.innerHTML = `<main class="page container overview-page">
      <header class="page-head">
        <div>
          <p class="eyebrow">OVERVIEW</p>
          <h1 class="page-title">总览</h1>
          <p class="page-subtitle">${DATA.units.length} 个单元 <span class="dot-sep">·</span> ${totalSentences} 句 <span class="dot-sep">·</span> ${totalTerms} 个标注词</p>
        </div>
      </header>

      <section class="overview-list" aria-label="全部单元">
        ${rows}
      </section>
      ${renderFooter()}
    </main>`;
  }

  /* ---------------- records ---------------- */
  function renderWrongItem(item) {
    const { term, count } = item;
    return `<article class="wrong-item">
      <div class="wrong-item-top">
        <div class="term-tags">${termTagsHtml(term)}</div>
        <span class="wrong-count">错 ${count} 次</span>
      </div>
      <p class="wrong-pair">${markedText(term.zh, term.zhMark)} <span class="pair-arrow">→</span> ${markedText(term.en, term.enMark)}</p>
      <p class="wrong-note">${esc(term.note)}</p>
    </article>`;
  }

  function renderRecordsView() {
    const us = unitStore();
    const mastery = termMasteryCounts();
    const self = selfMarkCounts();
    const wrongItems = getWrongItems();

    const best = (stat) => (stat.attempts ? `${stat.best}%` : '—');
    const attemptNote = (stat) => (stat.attempts ? `最佳 · 练过 ${stat.attempts} 次` : '还没练过');

    const masteryCards = UNIT.terms
      .map((term) => {
        const level = us.mastery[term.id] || 'unlearned';
        const cls = `mastery-card level-${level}`;
        return `<div class="${cls}">
          <span class="mastery-card-status">${MARK_LABEL[level]}</span>
          <span class="mastery-card-zh">${markedText(term.zh, term.zhMark)}</span>
          <span class="mastery-card-en">${markedText(term.en, term.enMark)}</span>
        </div>`;
      })
      .join('');

    appEl.innerHTML = `<main class="page container records-page">
      <header class="page-head">
        <div>
          <p class="eyebrow">MY RECORD</p>
          <h1 class="page-title">练习记录</h1>
          <p class="page-subtitle">U${UNIT.no} · ${esc(UNIT.titleZh)} <span class="dot-sep">·</span> 整篇成绩、词掌握、错题与自评</p>
        </div>
        <div class="page-head-side">${unitToolsHtml()}</div>
      </header>

      <section class="stat-grid">
        <article class="stat-card">
          <div class="stat-card-head">
            <p class="eyebrow">整篇中译英</p>
          </div>
          <div class="stat-split">
            <div class="stat-item"><span class="stat-item-label">填空版</span><strong>${best(us.passage.fill)}</strong><small>${attemptNote(us.passage.fill)}</small></div>
            <div class="stat-item"><span class="stat-item-label">选择版</span><strong>${best(us.passage.choice)}</strong><small>${attemptNote(us.passage.choice)}</small></div>
          </div>
        </article>
        <article class="stat-card">
          <div class="stat-card-head">
            <p class="eyebrow">标注词做题</p>
          </div>
          <div class="stat-split">
            <div class="stat-item"><span class="stat-item-label">填空版</span><strong>${best(us.termQuiz.fill)}</strong><small>${attemptNote(us.termQuiz.fill)}</small></div>
            <div class="stat-item"><span class="stat-item-label">选择版</span><strong>${best(us.termQuiz.choice)}</strong><small>${attemptNote(us.termQuiz.choice)}</small></div>
          </div>
        </article>
        <article class="stat-card">
          <div class="stat-card-head">
            <p class="eyebrow">背诵掌握</p>
          </div>
          <div class="stat-big"><strong>${mastery.known}<span>/${UNIT.terms.length}</span></strong><small>已标记「会」</small></div>
          <div class="mastery-dots" aria-hidden="true">${UNIT.terms
            .map((term) => {
              const level = us.mastery[term.id] || 'unlearned';
              return `<span class="mastery-dot level-${level}" title="${esc(term.zh)} · ${MARK_LABEL[level]}"></span>`;
            })
            .join('')}</div>
          <p class="stat-note">模糊 ${mastery.fuzzy} · 不熟 ${mastery.unknown} · 未标 ${mastery.unlearned}</p>
        </article>
        <article class="stat-card">
          <div class="stat-card-head">
            <p class="eyebrow">整段自译</p>
          </div>
          <div class="stat-big"><strong>${self.done}<span>/${UNIT.sentences.length}</span></strong><small>已自评</small></div>
          <p class="stat-note">到位 ${self.good} · 差不多 ${self.fuzzy} · 还不会 ${self.bad}</p>
          <div class="self-bar" aria-hidden="true"><span style="width:${Math.round((self.done / UNIT.sentences.length) * 100)}%"></span></div>
        </article>
      </section>

      <section class="record-panel">
        <div class="section-head compact">
          <div>
            <p class="eyebrow">TO REVIEW</p>
            <h2 class="section-title">待巩固</h2>
          </div>
          ${wrongItems.length
            ? `<div class="review-actions">
                <a class="btn btn-small btn-secondary" href="#/terms?retry=wrong" data-go-func="quiz">重练错题</a>
              </div>`
            : ''}
        </div>
        ${wrongItems.length
          ? `<div class="wrong-list">${wrongItems.map(renderWrongItem).join('')}</div>`
          : `<div class="empty-card small"><p>目前没有待巩固的词。做题时答错的词会自动出现在这里。</p></div>`}
      </section>

      <section class="record-panel">
        <div class="section-head compact">
          <div>
            <p class="eyebrow">MASTERY</p>
            <h2 class="section-title">词掌握一览</h2>
          </div>
          <p class="section-note">点「背诵」标记后，这里会更新。</p>
        </div>
        <div class="mastery-grid">${masteryCards}</div>
      </section>

      <section class="records-danger">
        <div>
          <h3>清空本单元记录</h3>
          <p>会清除 U${UNIT.no} ${esc(UNIT.titleZh)} 的整篇成绩、词掌握、错题与自译草稿，不可撤销；练习偏好会保留。</p>
        </div>
        <button type="button" class="btn btn-danger-ghost" data-action="clear-records">清空本单元记录</button>
      </section>
      ${renderFooter()}
    </main>`;

    bindGoPrefLinks(appEl);

    const clearButton = appEl.querySelector('[data-action="clear-records"]');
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
            clearButton.textContent = '清空本单元记录';
            clearButton.classList.remove('is-confirming');
          }, 4000);
          return;
        }
        clearTimeout(timer);
        store.units[UNIT.id] = freshUnitStore();
        passageSession = null;
        termSession = null;
        selfView.compare = false;
        saveStore();
        showToast('本单元记录已清空');
        renderRecordsView();
        window.scrollTo({ top: 0, behavior: motionBehavior() });
      });
    }
  }

  /* ---------------- shared markup ---------------- */
  function renderFooter() {
    return `<footer class="site-footer">
      <span>内容来源：《翻译.docx》· 单元 1–7</span>
      <span>进度只保存在这台设备的浏览器</span>
    </footer>`;
  }

  /* ---------------- toast / dialog ---------------- */
  let toastTimer = null;
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2400);
  }

  dialogEl.addEventListener('click', (event) => {
    if (event.target === dialogEl) dialogEl.close();
  });

  document.addEventListener('change', (event) => {
    const target = event.target;
    if (target && target.matches && target.matches('[data-unit-select]')) {
      switchUnit(target.value);
    }
  });

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || !target.closest) return;
    const openLink = target.closest('[data-unit-open]');
    if (openLink) {
      openOverviewUnit(openLink.dataset.unitOpen);
      return;
    }
    const stepButton = target.closest('[data-unit-step]');
    if (stepButton && !stepButton.disabled) {
      const index = DATA.units.findIndex((unit) => unit.id === UNIT.id);
      const unit = DATA.units[index + Number(stepButton.dataset.unitStep)];
      if (unit) switchUnit(unit.id);
    }
  });

  /* ---------------- boot ---------------- */
  window.addEventListener('hashchange', renderRoute);
  renderRoute();
})();
