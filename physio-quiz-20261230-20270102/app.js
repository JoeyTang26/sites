(function () {
  'use strict';

  const DATA = window.QUIZ_DATA;
  if (!DATA || !Array.isArray(DATA.parts) || !DATA.parts.length) {
    document.body.innerHTML = '<main style="padding:60px 24px;font-family:sans-serif;text-align:center"><h1>题库数据未加载</h1><p>请确认 data.js 与 index.html 在同一目录。</p></main>';
    return;
  }

  const CN_NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
  const PART_MAP = new Map();
  const Q_BY_ID = new Map();
  const ALL_QUESTIONS = [];
  const FILTERS = [
    ['all', '全部题目'],
    ['todo', '未做'],
    ['wrong', '错题 / 待复习'],
    ['marked', '已标记'],
    ['noted', '有批注']
  ];
  const TYPES = [
    ['all', '全部题型'],
    ['choice', '选择题'],
    ['big', '大题（名解/问答）'],
    ['noun', '名词解释'],
    ['blank', '填空题'],
    ['essay', '问答题']
  ];
  const STORE_KEY = 'physio-quiz-web-v1';

  DATA.parts.forEach(part => {
    PART_MAP.set(part.id, part);
    part.chapters.forEach(chapter => {
      chapter.questions.forEach(q => {
        Q_BY_ID.set(q.id, q);
        ALL_QUESTIONS.push(q);
      });
    });
  });

  let storageOK = true;
  let store = loadStore();
  let ui = normalizeUI(store.ui);
  let sessionIds = [];
  let noteSaveTimer = null;
  let textSaveTimer = null;
  let toastTimer = null;
  let noteSearch = '';
  let mobileNoteOpen = false;

  function loadStore() {
    const base = { progress: {}, notes: {}, bookmarks: {}, ui: null };
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      return {
        progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
        notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
        bookmarks: parsed.bookmarks && typeof parsed.bookmarks === 'object' ? parsed.bookmarks : {},
        ui: parsed.ui || null
      };
    } catch (err) {
      storageOK = false;
      return base;
    }
  }

  function persist() {
    store.ui = {
      view: ui.view, partId: ui.partId, chapterKey: ui.chapterKey, qid: ui.qid, filter: ui.filter, typeFilter: ui.typeFilter
    };
    if (!storageOK) return;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
    } catch (err) {
      storageOK = false;
    }
  }

  function normalizeUI(raw) {
    const firstPart = DATA.parts[0];
    const next = {
      view: 'practice',
      partId: firstPart.id,
      chapterKey: firstPart.chapters[0] ? firstPart.chapters[0].key : null,
      qid: null,
      filter: 'all',
      typeFilter: 'all'
    };
    if (raw && typeof raw === 'object') {
      if (raw.view === 'notes' || raw.view === 'practice') next.view = raw.view;
      if (raw.filter && FILTERS.some(x => x[0] === raw.filter)) next.filter = raw.filter;
      if (raw.typeFilter && TYPES.some(x => x[0] === raw.typeFilter)) next.typeFilter = raw.typeFilter;
      if (Q_BY_ID.has(raw.qid)) {
        const q = Q_BY_ID.get(raw.qid);
        next.partId = q.partId;
        next.chapterKey = q.chapterKey;
        next.qid = raw.qid;
      } else {
        if (PART_MAP.has(raw.partId)) next.partId = raw.partId;
        const p = PART_MAP.get(next.partId);
        if (raw.chapterKey && p.chapters.some(c => c.key === raw.chapterKey)) next.chapterKey = raw.chapterKey;
        else if (p.chapters[0]) next.chapterKey = p.chapters[0].key;
      }
    }
    return next;
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
  }

  function currentPart() { return PART_MAP.get(ui.partId); }

  function currentChapter() {
    const part = currentPart();
    if (!part) return null;
    return part.chapters.find(c => c.key === ui.chapterKey) || part.chapters[0] || null;
  }

  function currentQ() {
    return ui.qid ? Q_BY_ID.get(ui.qid) || null : null;
  }

  function recOf(qid) {
    return store.progress[qid] || null;
  }

  function ensureRec(qid) {
    if (!store.progress[qid] || typeof store.progress[qid] !== 'object') {
      store.progress[qid] = {
        draft: [], submitted: false, correct: null,
        text: '', revealed: false, selfGrade: null, updatedAt: 0
      };
    }
    return store.progress[qid];
  }

  function isAnswered(q) {
    const r = recOf(q.id);
    if (!r) return false;
    return q.mode === 'choice' ? !!r.submitted : !!(r.revealed || r.selfGrade);
  }

  function isWrong(q) {
    const r = recOf(q.id);
    if (!r) return false;
    if (q.mode === 'choice') return !!(r.submitted && r.correct === false);
    return r.selfGrade === 'review';
  }

  function hasNote(qid) {
    const n = store.notes[qid];
    return !!(n && String(n.text || '').trim());
  }

  function isBookmarked(qid) {
    return !!store.bookmarks[qid];
  }

  function countNotes() {
    return Object.keys(store.notes).filter(qid => hasNote(qid)).length;
  }

  function chapterAnswered(chapter) {
    return chapter.questions.reduce((n, q) => n + (isAnswered(q) ? 1 : 0), 0);
  }

  function filterQuestions(chapter) {
    const f = ui.filter;
    const t = ui.typeFilter;
    return chapter.questions.filter(q => {
      if (f === 'todo' && isAnswered(q)) return false;
      if (f === 'wrong' && !isWrong(q)) return false;
      if (f === 'marked' && !isBookmarked(q.id)) return false;
      if (f === 'noted' && !hasNote(q.id)) return false;
      if (t === 'choice' && q.mode !== 'choice') return false;
      if (t === 'big' && !(q.type === 'noun' || q.type === 'essay')) return false;
      if (t === 'noun' && q.type !== 'noun') return false;
      if (t === 'blank' && q.type !== 'blank') return false;
      if (t === 'essay' && q.type !== 'essay') return false;
      return true;
    });
  }

  function recomputeSession(targetQid) {
    const chapter = currentChapter();
    if (!chapter) {
      sessionIds = [];
      ui.qid = null;
      return;
    }
    sessionIds = filterQuestions(chapter).map(q => q.id);
    let candidate = targetQid || ui.qid;
    if (!sessionIds.includes(candidate)) candidate = sessionIds[0] || null;
    ui.qid = candidate;
  }

  function ensureCurrentQuestion() {
    if (!ui.qid) return;
    if (!Q_BY_ID.has(ui.qid)) ui.qid = null;
  }

  function formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function formatDate(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function letterText(answer) {
    return String(answer || '').split('').sort().join('、');
  }

  function showToast(message) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 1800);
  }

  function currentStats() {
    let answered = 0;
    ALL_QUESTIONS.forEach(q => { if (isAnswered(q)) answered += 1; });
    return { answered, total: DATA.meta.total };
  }

  function renderHeader() {
    const stats = currentStats();
    document.getElementById('headerAnswered').textContent = stats.answered;
    document.getElementById('headerTotal').textContent = stats.total;
    const pct = stats.total ? Math.round(stats.answered / stats.total * 100) : 0;
    document.getElementById('headerBar').style.width = pct + '%';
    const noteCount = countNotes();
    document.getElementById('navNoteCount').textContent = noteCount;
    document.getElementById('footerCount').textContent = '共 ' + DATA.meta.total + ' 题';
  }

  function applyView() {
    const practice = document.getElementById('practiceView');
    const notes = document.getElementById('notesView');
    practice.classList.toggle('hidden', ui.view !== 'practice');
    notes.classList.toggle('hidden', ui.view !== 'notes');
    document.querySelectorAll('.nav-btn[data-view]').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.view === ui.view);
    });
  }

  function renderAll() {
    ensureCurrentQuestion();
    renderHeader();
    renderMobilePicker();
    applyView();
    if (ui.view === 'practice') {
      renderSidebar();
      renderChapterBar();
      renderQuestion();
      renderNotePanel();
    } else {
      document.getElementById('noteSearch').value = noteSearch;
      renderNotesList();
    }
  }

  function refreshAfterAnswer() {
    renderHeader();
    renderSidebar();
    renderChapterBar();
    renderQuestion();
  }

  function renderSidebar() {
    const box = document.getElementById('sidebar');
    const part = currentPart();
    if (!part) return;
    const oldScroll = box.scrollTop;
    let html = '';
    html += '<div class="side-block"><div class="side-label">题库</div>';
    DATA.parts.forEach(p => {
      html += `<button class="part-tab ${p.id === ui.partId ? 'is-active' : ''}" type="button" data-part="${p.id}">
        <span class="part-tab-main"><strong>${esc(p.short)}</strong><small>${esc(p.title)}</small></span>
        <span class="part-count">${p.count}题</span>
      </button>`;
    });
    html += '</div>';
    html += '<div class="side-block"><div class="side-label">章节</div><div class="chapter-list">';
    part.chapters.forEach(ch => {
      const done = chapterAnswered(ch);
      const pct = ch.count ? Math.round(done / ch.count * 100) : 0;
      html += `<button class="chapter-btn ${ch.key === ui.chapterKey ? 'is-active' : ''}" type="button" data-chapter="${esc(ch.key)}" aria-current="${ch.key === ui.chapterKey ? 'true' : 'false'}">
        <span class="chapter-btn-top"><span class="chapter-btn-title">第${CN_NUM[ch.no]}章　${esc(ch.title)}</span><span class="chapter-btn-num">${ch.count}题</span></span>
        <span class="chapter-progress"><span style="width:${pct}%"></span></span>
      </button>`;
    });
    html += '</div></div>';
    html += `<div class="side-summary">当前题库已做 ${part.chapters.reduce((n, ch) => n + chapterAnswered(ch), 0)} / ${part.count} 题</div>`;
    box.innerHTML = html;
    box.scrollTop = oldScroll;
  }

  function renderMobilePicker() {
    const part = currentPart();
    if (!part) return;
    const box = document.getElementById('mobilePicker');
    let html = `<select id="mobilePart" aria-label="选择题库">`;
    DATA.parts.forEach(p => {
      html += `<option value="${p.id}" ${p.id === ui.partId ? 'selected' : ''}>第${CN_NUM[p.id]}篇 · ${esc(p.short)}</option>`;
    });
    html += '</select><select id="mobileChapter" aria-label="选择章节">';
    part.chapters.forEach(ch => {
      html += `<option value="${esc(ch.key)}" ${ch.key === ui.chapterKey ? 'selected' : ''}>第${CN_NUM[ch.no]}章 ${esc(ch.title)}</option>`;
    });
    html += '</select>';
    box.innerHTML = html;
  }

  function renderChapterBar() {
    const box = document.getElementById('chapterBar');
    const part = currentPart();
    const chapter = currentChapter();
    if (!part || !chapter) { box.innerHTML = ''; return; }
    const q = currentQ();
    const total = chapter.count;
    const done = chapterAnswered(chapter);
    const pct = total ? Math.round(done / total * 100) : 0;
    const pos = q ? sessionIds.indexOf(q.id) + 1 : 0;
    let filterHtml = '';
    FILTERS.forEach(([value, label]) => {
      filterHtml += `<option value="${value}" ${value === ui.filter ? 'selected' : ''}>${esc(label)}</option>`;
    });
    let typeHtml = '';
    TYPES.forEach(([value, label]) => {
      typeHtml += `<option value="${value}" ${value === ui.typeFilter ? 'selected' : ''}>${esc(label)}</option>`;
    });
    box.innerHTML = `
      <div class="chapter-bar">
        <div class="chapter-now">
          <div class="breadcrumb">第${CN_NUM[part.id]}篇 · ${esc(part.short)}</div>
          <div class="chapter-name"><span class="chapter-no">第${CN_NUM[chapter.no]}章</span>${esc(chapter.title)}</div>
        </div>
        <div class="chapter-tools">
          <div class="filter-wrap"><label for="typeSelect">题型</label><select id="typeSelect" class="filter-select" aria-label="题型筛选">${typeHtml}</select></div>
          <div class="filter-wrap"><label for="filterSelect">状态</label><select id="filterSelect" class="filter-select" aria-label="题目筛选">${filterHtml}</select></div>
          <span class="question-count">${q ? `第 ${pos} / ${sessionIds.length} 题` : `0 / ${sessionIds.length} 题`}</span>
        </div>
      </div>
      <div class="chapter-progress-wrap">
        <div class="chapter-progress-line"><span style="width:${pct}%"></span></div>
      </div>`;
  }

  function emptyQuestionHtml(message, actionLabel) {
    return `<div class="empty-state">
      <div class="empty-mark">○</div>
      <h3>${esc(message)}</h3>
      <p>当前题型或状态下没有题目。可以切换筛选条件，或回到全部题目继续练习。</p>
      <button class="btn btn-primary" type="button" data-action="filter-all">${esc(actionLabel)}</button>
    </div>`;
  }

  function renderQuestion() {
    const card = document.getElementById('questionCard');
    const q = currentQ();
    if (!q) {
      card.innerHTML = emptyQuestionHtml('没有符合条件的题目', '查看全部题目');
      return;
    }
    const rec = recOf(q.id);
    const marked = isBookmarked(q.id);
    const noted = hasNote(q.id);
    let html = `<div class="q-meta">
      <span class="type-pill">${esc(q.typeLabel)}</span>
      <span class="q-number">第 ${q.num} 题</span>
      <button class="note-toggle-btn ${noted ? 'has-note' : ''}" type="button" data-action="toggle-note" aria-expanded="${mobileNoteOpen}">${mobileNoteOpen ? '收起批注' : '批注'}</button>
      <button class="star-btn ${marked ? 'is-on' : ''}" type="button" data-action="bookmark" aria-pressed="${marked}">${marked ? '★ 已标记' : '☆ 标记'}</button>
    </div>`;
    html += `<h2 class="q-stem">${esc(q.stem)}</h2>`;
    if (q.type === 'B' && q.groupStart) {
      html += `<p class="q-note">B型题 · 第 ${q.groupStart}—${q.groupEnd} 题共用备选答案</p>`;
    }
    html += q.mode === 'choice' ? choiceHtml(q, rec) : textHtml(q, rec);
    html += navHtml(q);
    card.innerHTML = html;
  }

  function analysisHtml(q) {
    const a = q && q.analysis;
    if (!a) return '';
    const note = a.note ? `<div class="analysis-note ${a.kind === 'amb' ? 'is-ambiguous' : ''}">${esc(a.note)}</div>` : '';
    const text = (a.text || []).map(t => `<p>${esc(t)}</p>`).join('');
    const quotes = (a.quotes || []).map(t => `<p>${esc(t)}</p>`).join('');
    return `<details class="analysis-box">
      <summary><span class="analysis-title">解析</span><span class="analysis-tag">解析版</span></summary>
      ${note}
      <div class="analysis-text">${text}</div>
      ${quotes ? `<div class="analysis-quote"><div class="analysis-quote-label">教材原话</div>${quotes}</div>` : ''}
    </details>`;
  }

  function choiceHtml(q, rec) {
    const submitted = !!(rec && rec.submitted);
    const draft = rec && Array.isArray(rec.draft) ? rec.draft : [];
    const correct = String(q.answer || '').split('');
    let html = '<div class="options">';
    q.options.forEach(opt => {
      const selected = draft.includes(opt.key);
      const isCorrect = submitted && correct.includes(opt.key);
      const isWrong = submitted && selected && !correct.includes(opt.key);
      let cls = 'option';
      if (selected) cls += ' selected';
      if (isCorrect) cls += ' correct';
      if (isWrong) cls += ' wrong';
      html += `<button class="${cls}" type="button" data-option="${esc(opt.key)}" aria-pressed="${selected}" ${submitted ? 'disabled' : ''}>
        <span class="letter">${esc(opt.key)}</span><span class="opt-text">${esc(opt.text)}</span>
      </button>`;
    });
    html += '</div>';
    if (submitted) {
      const ok = rec.correct === true;
      html += `<div class="q-feedback ${ok ? 'ok' : 'bad'}">
        <div class="feedback-main"><strong>${ok ? '回答正确' : '回答错误'}</strong>
        <span class="feedback-sub">正确答案：<span class="answer-letters">${esc(letterText(q.answer))}</span></span></div>
      </div>`;
      html += analysisHtml(q);
      html += `<div class="q-actions"><button class="btn" type="button" data-action="reset">重做本题</button></div>`;
    } else {
      html += `<p class="q-hint">${q.selection === 'multiple' ? '多选题：可选择多个选项，再提交答案。' : '单选题：请选择一个选项。'}　快捷键：1-5 对应 A-E，Enter 提交。</p>`;
      html += `<div class="q-actions">
        <button class="btn btn-primary" type="button" data-action="submit" ${draft.length ? '' : 'disabled'}>提交答案</button>
      </div>`;
    }
    return html;
  }

  function textHtml(q, rec) {
    const text = rec && typeof rec.text === 'string' ? rec.text : '';
    const revealed = !!(rec && rec.revealed);
    const grade = rec && rec.selfGrade ? rec.selfGrade : '';
    let html = `<p class="text-label">作答草稿（可选，自动保存）</p>
      <textarea id="qTextAttempt" class="text-attempt" placeholder="在这里写下你的答案……">${esc(text)}</textarea>`;
    if (!revealed) {
      html += `<div class="q-actions"><button class="btn btn-primary" type="button" data-action="reveal">查看参考答案</button></div>`;
    } else {
      html += `<div class="reference-box"><div class="ref-label">参考答案</div><div class="reference-text">${esc(q.answer)}</div></div>`;
      html += `<div class="self-grade"><span class="self-grade-label">自评：</span>
        <button class="btn ${grade === 'known' ? 'is-on' : ''}" type="button" data-grade="known">已掌握</button>
        <button class="btn ${grade === 'review' ? 'is-review is-on' : ''}" type="button" data-grade="review">还需复习</button>
      </div>`;
      html += `<div class="q-actions"><button class="btn" type="button" data-action="reset">重做本题</button></div>`;
    }
    return html;
  }

  function navHtml(q) {
    const idx = sessionIds.indexOf(q.id);
    const total = sessionIds.length;
    return `<div class="q-nav">
      <button class="btn" type="button" data-action="prev" ${idx <= 0 ? 'disabled' : ''}>← 上一题</button>
      <span class="q-nav-mid">第 ${idx + 1} / ${total} 题</span>
      <button class="btn" type="button" data-action="next" ${idx >= total - 1 ? 'disabled' : ''}>下一题 →</button>
    </div>`;
  }

  function renderNotePanel() {
    const panel = document.getElementById('notePanel');
    panel.classList.toggle('is-mobile-open', mobileNoteOpen);
    const q = currentQ();
    if (!q) {
      panel.innerHTML = `<div class="empty-state" style="padding:30px 8px"><div class="empty-mark">✎</div><h3>写批注</h3><p>选择题目后，可在这里记录理解、易错点或记忆方法。</p></div>`;
      return;
    }
    const note = store.notes[q.id];
    const text = note && typeof note.text === 'string' ? note.text : '';
    panel.innerHTML = `<div class="note-head">
        <div><h3>我的批注 <small>针对本题 · 自动保存</small></h3></div>
        <button class="btn btn-subtle btn-small" type="button" data-action="open-notes">全部笔记</button>
      </div>
      <textarea id="noteInput" class="note-input" placeholder="写下你的理解、易错点、记忆口诀……">${esc(text)}</textarea>
      <div class="note-foot">
        <span class="note-status ${text ? 'saved' : ''}" id="noteStatus">${text ? '已保存 ' + formatTime(note.updatedAt) : '尚未填写'}</span>
        <button class="note-link" type="button" data-action="clear-note" ${text ? '' : 'disabled'}>清空批注</button>
      </div>
      <p class="note-tip">批注只保存在本机浏览器；可在“我的笔记”导出备份。</p>`;
  }

  function renderNotesList() {
    const list = document.getElementById('notesList');
    const query = noteSearch.trim().toLowerCase();
    const entries = Object.keys(store.notes)
      .map(qid => ({ qid, note: store.notes[qid], q: Q_BY_ID.get(qid) }))
      .filter(item => item.note && String(item.note.text || '').trim())
      .filter(item => {
        if (!query) return true;
        const source = item.q ? String(item.q.stem || '') + '\n' + String(item.q.typeLabel || '') : item.qid + '\n已移出当前题库';
        return (source + '\n' + String(item.note.text || '')).toLowerCase().includes(query);
      })
      .sort((a, b) => (b.note.updatedAt || 0) - (a.note.updatedAt || 0));
    const countEl = document.getElementById('notesCount');
    countEl.textContent = query ? `找到 ${entries.length} 条` : `共 ${entries.length} 条`;
    if (!entries.length) {
      const noNotesAtAll = countNotes() === 0;
      list.innerHTML = `<div class="empty-state">
        <div class="empty-mark">✎</div>
        <h3>${noNotesAtAll ? '还没有批注' : '没有匹配的批注'}</h3>
        <p>${noNotesAtAll ? '刷题时在右侧“我的批注”写下笔记，会自动保存在这里。' : '换一个关键词试试，或者清除搜索条件。'}</p>
        <button class="btn btn-primary" type="button" data-action="${noNotesAtAll ? 'goto-practice' : 'clear-search'}">${noNotesAtAll ? '去刷题' : '清除搜索'}</button>
      </div>`;
      return;
    }
    let html = '<div class="notes-list">';
    entries.forEach(item => {
      const q = item.q;
      const meta = q
        ? `第${CN_NUM[q.partId]}篇 · ${esc(q.partShort)} · 第${CN_NUM[q.chapterNo]}章 ${esc(q.chapterTitle)} · 第 ${q.num} 题 · ${esc(q.typeLabel)}`
        : `已移出当前题库 · 题号 ${esc(item.qid)}`;
      const openBtn = q
        ? `<button class="btn btn-small" type="button" data-action="open-question" data-qid="${esc(q.id)}">打开题目</button>`
        : '';
      html += `<article class="note-item">
        <div class="note-item-top">
          <div class="note-item-meta">${meta}</div>
          ${openBtn}
        </div>
        <p class="note-item-question">${q ? esc(q.stem) : '（该题已移出当前题库，批注仍保留）'}</p>
        <p class="note-item-body">${esc(item.note.text)}</p>
        <div class="note-item-date">批注于 ${formatDate(item.note.updatedAt)}</div>
      </article>`;
    });
    html += '</div>';
    list.innerHTML = html;
  }

  function handleOption(letter) {
    const q = currentQ();
    if (!q || q.mode !== 'choice') return;
    const rec = ensureRec(q.id);
    if (rec.submitted) return;
    const draft = Array.isArray(rec.draft) ? rec.draft.slice() : [];
    if (q.selection === 'multiple') {
      const i = draft.indexOf(letter);
      if (i >= 0) draft.splice(i, 1); else draft.push(letter);
      draft.sort();
    } else {
      draft.splice(0, draft.length, letter);
    }
    rec.draft = draft;
    rec.updatedAt = Date.now();
    persist();
    refreshAfterAnswer();
  }

  function submitChoice() {
    const q = currentQ();
    if (!q || q.mode !== 'choice') return;
    const rec = ensureRec(q.id);
    if (rec.submitted) return;
    const draft = Array.isArray(rec.draft) ? rec.draft.slice() : [];
    if (!draft.length) return;
    const chosen = draft.slice().sort().join('');
    const correct = String(q.answer || '').split('').sort().join('');
    rec.submitted = true;
    rec.correct = chosen === correct;
    rec.updatedAt = Date.now();
    persist();
    refreshAfterAnswer();
  }

  function resetQuestion() {
    const q = currentQ();
    if (!q) return;
    delete store.progress[q.id];
    persist();
    refreshAfterAnswer();
  }

  function revealText() {
    const q = currentQ();
    if (!q || q.mode !== 'text') return;
    const rec = ensureRec(q.id);
    rec.revealed = true;
    rec.updatedAt = Date.now();
    persist();
    refreshAfterAnswer();
  }

  function setSelfGrade(grade) {
    const q = currentQ();
    if (!q || q.mode !== 'text') return;
    const rec = ensureRec(q.id);
    rec.revealed = true;
    rec.selfGrade = rec.selfGrade === grade ? null : grade;
    rec.updatedAt = Date.now();
    persist();
    refreshAfterAnswer();
  }

  function toggleBookmark() {
    const q = currentQ();
    if (!q) return;
    if (store.bookmarks[q.id]) delete store.bookmarks[q.id]; else store.bookmarks[q.id] = true;
    persist();
    renderHeader();
    renderQuestion();
  }

  function clearSelection() {
    const q = currentQ();
    if (!q) return;
    const rec = ensureRec(q.id);
    if (rec.submitted) return;
    rec.draft = [];
    rec.updatedAt = Date.now();
    persist();
    refreshAfterAnswer();
  }

  function goPrev() {
    mobileNoteOpen = false;
    const idx = sessionIds.indexOf(ui.qid);
    if (idx > 0) {
      ui.qid = sessionIds[idx - 1];
      persist();
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function goNext() {
    mobileNoteOpen = false;
    const idx = sessionIds.indexOf(ui.qid);
    if (idx >= 0 && idx < sessionIds.length - 1) {
      ui.qid = sessionIds[idx + 1];
      persist();
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function setView(view) {
    ui.view = view;
    if (view === 'notes') {
      noteSearch = '';
      document.getElementById('noteSearch').value = '';
    }
    persist();
    renderAll();
  }

  function jumpToQuestion(qid) {
    mobileNoteOpen = false;
    const q = Q_BY_ID.get(qid);
    if (!q) return;
    ui.view = 'practice';
    ui.partId = q.partId;
    ui.chapterKey = q.chapterKey;
    ui.filter = 'all';
    ui.typeFilter = 'all';
    ui.qid = qid;
    const chapter = currentChapter();
    sessionIds = chapter.questions.map(x => x.id);
    persist();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function selectPart(partId) {
    mobileNoteOpen = false;
    if (!PART_MAP.has(partId)) return;
    const part = PART_MAP.get(partId);
    ui.partId = partId;
    if (!part.chapters.some(c => c.key === ui.chapterKey)) ui.chapterKey = part.chapters[0].key;
    ui.qid = null;
    recomputeSession();
    persist();
    renderAll();
  }

  function selectChapter(key) {
    mobileNoteOpen = false;
    const part = currentPart();
    if (!part || !part.chapters.some(c => c.key === key)) return;
    ui.chapterKey = key;
    ui.qid = null;
    recomputeSession();
    persist();
    renderAll();
  }

  function changeFilter(filter) {
    if (!FILTERS.some(f => f[0] === filter)) return;
    ui.filter = filter;
    recomputeSession();
    persist();
    renderAll();
  }

  function changeTypeFilter(type) {
    if (!TYPES.some(f => f[0] === type)) return;
    ui.typeFilter = type;
    recomputeSession();
    persist();
    renderAll();
  }

  function resetFilters() {
    ui.filter = 'all';
    ui.typeFilter = 'all';
    recomputeSession();
    persist();
    renderAll();
  }

  function clearNote() {
    const q = currentQ();
    if (!q || !hasNote(q.id)) return;
    if (!window.confirm('清空这题的批注？')) return;
    delete store.notes[q.id];
    persist();
    renderHeader();
    renderNotePanel();
  }

  function saveNoteInput(value) {
    const qid = ui.qid;
    if (!qid) return;
    clearTimeout(noteSaveTimer);
    if (value.trim()) store.notes[qid] = { text: value, updatedAt: Date.now() };
    else delete store.notes[qid];
    const status = document.getElementById('noteStatus');
    if (status) {
      status.textContent = '正在保存…';
      status.classList.remove('saved');
    }
    noteSaveTimer = setTimeout(() => {
      persist();
      renderHeader();
      const q = currentQ();
      const st = document.getElementById('noteStatus');
      if (st && q && q.id === qid) {
        if (hasNote(qid)) {
          st.textContent = '已保存 ' + formatTime(store.notes[qid].updatedAt);
          st.classList.add('saved');
        } else {
          st.textContent = '尚未填写';
          st.classList.remove('saved');
        }
      }
    }, 320);
  }

  function saveTextAttempt(value) {
    const qid = ui.qid;
    if (!qid) return;
    const q = Q_BY_ID.get(qid);
    if (!q || q.mode !== 'text') return;
    const rec = ensureRec(qid);
    rec.text = value;
    rec.updatedAt = Date.now();
    clearTimeout(textSaveTimer);
    textSaveTimer = setTimeout(persist, 350);
  }

  function exportData() {
    const payload = {
      version: 1,
      app: 'physio-quiz-web',
      exportedAt: new Date().toISOString(),
      progress: store.progress,
      notes: store.notes,
      bookmarks: store.bookmarks
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
    a.href = url;
    a.download = `生理学刷题记录-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('已导出备份');
  }

  function csvCell(value) {
    const text = String(value == null ? '' : value);
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }

  function recordOutcome(q, rec) {
    if (q.mode === 'choice') {
      if (!rec.submitted) return '未提交';
      return rec.correct ? '正确' : '错误';
    }
    if (rec.selfGrade === 'known') return '已掌握';
    if (rec.selfGrade === 'review') return '还需复习';
    if (rec.revealed) return '已看参考答案';
    if (rec.text) return '草稿';
    return '未提交';
  }

  function recordMyAnswer(q, rec) {
    if (q && q.mode === 'text') return rec.text || '';
    const draft = Array.isArray(rec.draft) ? rec.draft.slice().sort() : [];
    if (draft.length) return draft.join('、');
    return rec.text || '';
  }

  function exportRecordCsv() {
    const byId = new Map(ALL_QUESTIONS.map((q, i) => [q.id, i]));
    const entries = Object.keys(store.progress)
      .map(qid => ({ qid, rec: store.progress[qid] }))
      .filter(item => item.rec && typeof item.rec === 'object')
      .sort((a, b) => {
        const ai = byId.has(a.qid) ? byId.get(a.qid) : 1000000;
        const bi = byId.has(b.qid) ? byId.get(b.qid) : 1000000;
        return ai - bi || a.qid.localeCompare(b.qid);
      });
    if (!entries.length) {
      showToast('还没有做题记录');
      return;
    }
    const rows = [[
      '来源', '章节', '题号', '题型', '题干', '我的作答', '正确答案',
      '判定', '批注', '标记', '更新时间'
    ]];
    entries.forEach(({ qid, rec }) => {
      const q = Q_BY_ID.get(qid);
      const note = store.notes[qid] && store.notes[qid].text ? store.notes[qid].text : '';
      if (q) {
        rows.push([
          '第' + CN_NUM[q.partId] + '篇 · ' + q.partShort,
          '第' + CN_NUM[q.chapterNo] + '章 ' + q.chapterTitle,
          q.num,
          q.typeLabel,
          q.stem,
          recordMyAnswer(q, rec),
          q.answer,
          recordOutcome(q, rec),
          note,
          store.bookmarks[qid] ? '是' : '',
          formatDate(rec.updatedAt)
        ]);
      } else {
        rows.push([
          '已移出当前题库', '', qid, '', '（该题已不在当前题库）',
          recordMyAnswer(null, rec), '', '已移出当前题库',
          note, store.bookmarks[qid] ? '是' : '', formatDate(rec.updatedAt)
        ]);
      }
    });
    const csv = '\ufeff' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
    a.href = url;
    a.download = `生理学做题记录-${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('已导出做题记录（CSV），本机记录保留');
  }

  function sanitizeImport(data) {
    if (!data || typeof data !== 'object') throw new Error('invalid');
    const next = { progress: {}, notes: {}, bookmarks: {} };
    if (data.progress && typeof data.progress === 'object') {
      Object.keys(data.progress).forEach(qid => {
        if (data.progress[qid] && typeof data.progress[qid] === 'object') next.progress[qid] = data.progress[qid];
      });
    }
    if (data.notes && typeof data.notes === 'object') {
      Object.keys(data.notes).forEach(qid => {
        const n = data.notes[qid];
        if (n && typeof n.text === 'string') next.notes[qid] = { text: n.text, updatedAt: n.updatedAt || Date.now() };
      });
    }
    if (data.bookmarks && typeof data.bookmarks === 'object') {
      Object.keys(data.bookmarks).forEach(qid => {
        if (data.bookmarks[qid]) next.bookmarks[qid] = true;
      });
    }
    return next;
  }

  function importFromFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!window.confirm('导入会覆盖当前浏览器中的做题记录、批注和标记，继续吗？')) return;
        const clean = sanitizeImport(data);
        store.progress = clean.progress;
        store.notes = clean.notes;
        store.bookmarks = clean.bookmarks;
        noteSearch = '';
        document.getElementById('noteSearch').value = '';
        persist();
        recomputeSession();
        renderAll();
        showToast('记录已导入');
      } catch (err) {
        showToast('文件格式不正确');
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function clearAllData() {
    if (!window.confirm('清空所有做题记录、批注和标记？此操作不可撤销。')) return;
    store.progress = {};
    store.notes = {};
    store.bookmarks = {};
    noteSearch = '';
    document.getElementById('noteSearch').value = '';
    persist();
    recomputeSession();
    renderAll();
    showToast('已清空全部记录');
  }

  function goRandom() {
    mobileNoteOpen = false;
    if (!sessionIds.length) return;
    if (sessionIds.length === 1) return;
    let idx = sessionIds.indexOf(ui.qid);
    let next = idx;
    while (next === idx) next = Math.floor(Math.random() * sessionIds.length);
    ui.qid = sessionIds[next];
    persist();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // navigation buttons
  document.querySelectorAll('.nav-btn[data-view]').forEach(btn => {
    btn.addEventListener('click', () => setView(btn.dataset.view));
  });
  document.getElementById('brandLink').addEventListener('click', () => setView('practice'));

  // delegated clicks
  document.addEventListener('click', e => {
    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      const action = actionEl.dataset.action;
      if (action === 'bookmark') { toggleBookmark(); return; }
      if (action === 'toggle-note') {
        mobileNoteOpen = !mobileNoteOpen;
        renderQuestion();
        renderNotePanel();
        if (mobileNoteOpen) document.getElementById('notePanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (action === 'submit') { submitChoice(); return; }
      if (action === 'reset') { resetQuestion(); return; }
      if (action === 'reveal') { revealText(); return; }
      if (action === 'prev') { goPrev(); return; }
      if (action === 'next') { goNext(); return; }
      if (action === 'random') { goRandom(); return; }
      if (action === 'clear-selection') { clearSelection(); return; }
      if (action === 'clear-note') { clearNote(); return; }
      if (action === 'open-notes') { setView('notes'); return; }
      if (action === 'goto-practice') { setView('practice'); return; }
      if (action === 'filter-all') { resetFilters(); return; }
      if (action === 'clear-search') { noteSearch = ''; document.getElementById('noteSearch').value = ''; renderNotesList(); return; }
      if (action === 'open-question') { jumpToQuestion(actionEl.dataset.qid); return; }
      return;
    }
    const partEl = e.target.closest('[data-part]');
    if (partEl) { selectPart(Number(partEl.dataset.part)); return; }
    const chapterEl = e.target.closest('[data-chapter]');
    if (chapterEl) { selectChapter(chapterEl.dataset.chapter); return; }
    const optionEl = e.target.closest('[data-option]');
    if (optionEl) { handleOption(optionEl.dataset.option); return; }
    const gradeEl = e.target.closest('[data-grade]');
    if (gradeEl) { setSelfGrade(gradeEl.dataset.grade); return; }
  });

  // delegated changes
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'filterSelect') changeFilter(t.value);
    else if (t.id === 'typeSelect') changeTypeFilter(t.value);
    else if (t.id === 'mobilePart') selectPart(Number(t.value));
    else if (t.id === 'mobileChapter') selectChapter(t.value);
  });

  // delegated inputs
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'noteInput') saveNoteInput(t.value);
    else if (t.id === 'qTextAttempt') saveTextAttempt(t.value);
    else if (t.id === 'noteSearch') { noteSearch = t.value; renderNotesList(); }
  });

  // import / export / clear
  document.getElementById('exportBtn').addEventListener('click', exportData);
  document.getElementById('exportCsvBtn').addEventListener('click', exportRecordCsv);
  document.getElementById('importBtn').addEventListener('click', () => document.getElementById('importFile').click());
  document.getElementById('importFile').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    importFromFile(file);
    e.target.value = '';
  });
  document.getElementById('clearAllBtn').addEventListener('click', clearAllData);

  // keyboard shortcuts
  document.addEventListener('keydown', e => {
    const t = e.target;
    const tag = t && t.tagName ? t.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (ui.view !== 'practice') return;
    const q = currentQ();
    if (!q) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); return; }
    if (q.mode === 'choice' && !(recOf(q.id) && recOf(q.id).submitted)) {
      const k = e.key.toUpperCase();
      const digit = ['1', '2', '3', '4', '5'].includes(e.key) ? e.key : '';
      const letter = digit ? 'ABCDE'[Number(digit) - 1] : (['A', 'B', 'C', 'D', 'E'].includes(k) ? k : '');
      if (letter && q.options.some(o => o.key === letter)) {
        e.preventDefault(); handleOption(letter); return;
      }
      if (e.key === 'Enter' && !(t && t.closest && t.closest('button'))) {
        e.preventDefault(); submitChoice(); return;
      }
    }
  });

  // initial render
  ensureCurrentQuestion();
  recomputeSession();
  document.getElementById('headerTotal').textContent = DATA.meta.total;
  document.getElementById('noteSearch').value = noteSearch;
  renderAll();
})();
