(function () {
  "use strict";

  const QUIZ = window.QUIZ_DATA;
  const KNOW = window.KNOWLEDGE_DATA;
  if (!QUIZ || !QUIZ.questions || !QUIZ.subjects || !KNOW || !KNOW.subjects) return;

  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = value => String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));

  const TYPE_LABELS = { mcq: "单选", multi: "多选", match: "B 型", term: "名解", fill: "填空", short: "简答", essay: "简答 / 论述" };
  const TYPE_PRIORITY = { mcq: 0, multi: 1, match: 2, fill: 3, term: 4, short: 5, essay: 6 };

  const state = {
    mode: "quiz",
    subject: QUIZ.subjects[0] ? QUIZ.subjects[0].id : "",
    source: "all",
    chapter: "all",
    type: "all",
    shuffle: false,
    list: [],
    index: 0,
    results: new Map()
  };

  /* ---------- shared shell ---------- */

  function quizSubject() {
    return QUIZ.subjects.find(item => item.id === state.subject) || QUIZ.subjects[0];
  }

  function knowledgeSubject() {
    return KNOW.subjects.find(item => item.id === state.subject) || KNOW.subjects[0];
  }

  function setAccent() {
    const subject = quizSubject();
    if (subject) document.body.style.setProperty("--accent", subject.accent);
  }

  function setTitle() {
    document.title = state.mode === "quiz" ? "历年真题+蓝医棱镜 · 四科" : "经验知识 · 四科";
  }

  function renderHeader() {
    const subject = quizSubject();
    const mark = $("#brand-mark");
    if (mark && subject) mark.style.background = subject.accent;
    const count = $("#header-count");
    if (count) count.textContent = state.mode === "quiz" ? `${QUIZ.questions.length.toLocaleString()} 题` : "4 科";
  }

  function renderModeTabs() {
    const root = $("#mode-tabs");
    if (!root) return;
    root.innerHTML = `
      <button class="mode-tab ${state.mode === "quiz" ? "is-active" : ""}" type="button" data-mode="quiz">
        <strong>历年真题+蓝医棱镜</strong><small>1,528 题 · 刷题</small>
      </button>
      <button class="mode-tab ${state.mode === "knowledge" ? "is-active" : ""}" type="button" data-mode="knowledge">
        <strong>经验知识</strong><small>章节知识 · 学习经验</small>
      </button>`;
    all("[data-mode]", root).forEach(button => button.addEventListener("click", () => switchMode(button.dataset.mode)));
  }

  function renderSubjectTabs() {
    const root = $("#subject-tabs");
    if (!root) return;
    root.innerHTML = QUIZ.subjects.map(item => `<button class="subject-tab ${item.id === state.subject ? "is-active" : ""}" type="button" data-subject="${esc(item.id)}">${esc(item.cn)}</button>`).join("");
    all("[data-subject]", root).forEach(button => button.addEventListener("click", () => switchSubject(button.dataset.subject)));
  }

  function switchMode(mode) {
    state.mode = mode === "knowledge" ? "knowledge" : "quiz";
    const quizView = $("#quiz-view");
    const knowledgeView = $("#knowledge-view");
    if (quizView) quizView.hidden = state.mode !== "quiz";
    if (knowledgeView) knowledgeView.hidden = state.mode !== "knowledge";
    renderModeTabs();
    renderHeader();
    setTitle();
    if (state.mode === "knowledge") renderKnowledge();
    else renderQuestion();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function switchSubject(subjectId) {
    state.subject = subjectId;
    state.source = "all";
    state.chapter = "all";
    state.type = "all";
    state.shuffle = false;
    state.results = new Map();
    setAccent();
    renderHeader();
    renderSubjectTabs();
    buildQuizList();
    renderKnowledge();
    setTitle();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- quiz ---------- */

  function chapterNumber(value) {
    return Number(String(value).replace(/^0+/, "")) || 0;
  }

  function matchesSource(question) {
    return state.source === "all" || question.origin === state.source;
  }

  function inChapter(question, chapter) {
    if (chapter === "all") return true;
    const target = chapterNumber(chapter);
    const numbers = (question.chapterNos && question.chapterNos.length) ? question.chapterNos : [question.chapterNo];
    return numbers.some(number => chapterNumber(number) === target);
  }

  function matchesType(question) {
    if (state.type === "all") return true;
    if (state.type === "choice") return question.type === "mcq" || question.type === "multi";
    if (state.type === "term") return question.type === "term";
    if (state.type === "fill") return question.type === "fill";
    if (state.type === "match") return question.type === "match";
    if (state.type === "short") return question.type === "short" || question.type === "essay";
    return true;
  }

  function sortQuestions(list) {
    return list.sort((a, b) => {
      const chapterA = chapterNumber(a.chapterNo);
      const chapterB = chapterNumber(b.chapterNo);
      if (chapterA !== chapterB) return chapterA - chapterB;
      const typeA = TYPE_PRIORITY[a.type] == null ? 9 : TYPE_PRIORITY[a.type];
      const typeB = TYPE_PRIORITY[b.type] == null ? 9 : TYPE_PRIORITY[b.type];
      if (typeA !== typeB) return typeA - typeB;
      const sourceCompare = String(a.source).localeCompare(String(b.source), "zh");
      if (sourceCompare) return sourceCompare;
      return (a.num || 0) - (b.num || 0);
    });
  }

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function chapterOptions() {
    const subject = quizSubject();
    return [
      `<option value="all">全部章节</option>`,
      ...(subject ? subject.chapters : []).map(chapter => `<option value="${esc(chapter.no)}">${esc(chapter.no)} ${esc(chapter.title)}</option>`)
    ].join("");
  }

  function buildQuizList() {
    let list = QUIZ.questions.filter(question =>
      question.subject === state.subject &&
      matchesSource(question) &&
      inChapter(question, state.chapter) &&
      matchesType(question)
    );
    list = state.shuffle ? shuffle(list.slice()) : sortQuestions(list.slice());
    state.list = list;
    state.index = 0;
    state.results = new Map();
    renderControls();
    renderQuestion();
  }

  function renderControls() {
    const sourceSelect = $("#source-select");
    const chapterSelect = $("#chapter-select");
    const typeSelect = $("#type-select");
    const shuffleButton = $("#shuffle-btn");
    if (sourceSelect) sourceSelect.value = state.source;
    if (chapterSelect) {
      chapterSelect.innerHTML = chapterOptions();
      chapterSelect.value = state.chapter;
    }
    if (typeSelect) typeSelect.value = state.type;
    if (shuffleButton) shuffleButton.classList.toggle("is-on", state.shuffle);
  }

  function countResults() {
    let answered = 0;
    let correct = 0;
    state.results.forEach(result => {
      if (result && result.done) {
        answered += 1;
        if (result.correct) correct += 1;
      }
    });
    return { answered, correct };
  }

  function renderStats() {
    const total = state.list.length;
    const progress = $("#progress");
    const score = $("#score");
    if (progress) progress.textContent = total ? `第 ${state.index + 1} / ${total} 题` : "没有题目";
    if (score) {
      const { answered, correct } = countResults();
      score.textContent = total ? `已答 ${answered} · 答对 ${correct}` : "";
    }
  }

  function displayPrompt(question) {
    let prompt = String(question.prompt || "").trim();
    if (["mcq", "multi"].includes(question.type) && !/[（(][^）)]*[)）]/.test(prompt) && !/[。？！?!：:]$/.test(prompt)) {
      prompt += "（ ）";
    }
    return prompt;
  }

  function correctLabels(question) {
    if (question.type === "multi") {
      return String(question.answer || "").replace(/[^A-Z]/g, "").split("").filter(Boolean);
    }
    return [String(question.answer || "")];
  }

  function optionClasses(question, label, result) {
    const classes = ["option"];
    const selected = result && Array.isArray(result.selected) && result.selected.includes(label);
    if (!result || !result.done) {
      if (selected) classes.push("is-selected");
      return classes.join(" ");
    }
    const correct = correctLabels(question).includes(label);
    if (correct) classes.push(result.correct ? "is-correct" : "is-answer");
    if (!correct && selected) classes.push("is-wrong");
    return classes.join(" ");
  }

  function renderFeedback(question, result) {
    if (!result || !result.done) return "";
    const head = result.correct ? "回答正确" : "回答错误";
    const cls = result.correct ? "correct" : "wrong";
    const answer = question.type === "multi" ? correctLabels(question).join("") : (question.answer || "（未给出答案）");
    return `<div class="feedback">
      <div class="feedback-head ${cls}">${head}<span class="feedback-label">正确答案</span></div>
      <p class="answer-text">${esc(answer)}</p>
      ${question.explanation ? `<p class="explanation">解析：${esc(question.explanation)}</p>` : ""}
    </div>`;
  }

  function renderSelf(question, result) {
    const revealed = result && result.revealed;
    if (!revealed) {
      return `<div class="submit-row"><button class="action-btn" type="button" data-action="reveal">查看答案</button></div>`;
    }
    const done = result.done;
    const answer = question.answer || "（未给出答案）";
    return `<div class="feedback">
      ${done ? `<div class="feedback-head ${result.correct ? "correct" : "wrong"}">${result.correct ? "已标记：答对" : "已标记：没答对"}</div>` : `<div class="feedback-head"><span class="feedback-label">参考答案</span></div>`}
      <p class="answer-text">${esc(answer)}</p>
      ${question.explanation ? `<p class="explanation">解析：${esc(question.explanation)}</p>` : ""}
      ${done ? "" : `<div class="self-check"><button class="action-btn yes" type="button" data-action="self-correct">我答对了</button><button class="action-btn no" type="button" data-action="self-wrong">没答对</button></div>`}
    </div>`;
  }

  function renderQuestionCard(question, result) {
    const meta = [
      `<span class="tag kind">${esc(question.kind)}</span>`,
      `<span class="tag">${esc(question.source)}${question.year ? " · " + esc(question.year) : ""}</span>`,
      `<span class="tag">${esc(TYPE_LABELS[question.type] || question.type)}</span>`
    ].join("");
    if (question.options && question.options.length && (question.type === "mcq" || question.type === "multi")) {
      const answered = result && result.done;
      const options = question.options.map(option => {
        const classes = optionClasses(question, option.label, result);
        return `<button class="${classes}" type="button" data-option="${esc(option.label)}" ${answered ? "disabled" : ""}>
          <span class="letter">${esc(option.label)}</span><span class="text">${esc(option.text)}</span>
        </button>`;
      }).join("");
      const multi = question.type === "multi";
      return `<div class="q-meta">${meta}</div>
        <p class="q-prompt">${esc(displayPrompt(question))}</p>
        <div class="options">${options}</div>
        ${multi && !answered ? `<div class="submit-row"><button class="action-btn" type="button" data-action="submit-multi">提交答案</button></div>` : ""}
        ${answered ? renderFeedback(question, result) : ""}`;
    }
    return `<div class="q-meta">${meta}</div>
      <p class="q-prompt">${esc(displayPrompt(question))}</p>
      ${renderSelf(question, result)}`;
  }

  function renderQuestion() {
    const card = $("#question-card");
    if (!card) return;
    const question = state.list[state.index];
    if (!question) {
      const emptyMessage = state.source === "blue" && ["regional-anatomy", "genetics"].includes(state.subject)
        ? "蓝医棱镜目前只有生理学和生物化学题目。"
        : "这个筛选下没有题目。";
      card.innerHTML = `<div class="empty-state">${emptyMessage}</div>`;
      renderStats();
      updateNav();
      return;
    }
    const result = state.results.get(question.id) || null;
    card.innerHTML = renderQuestionCard(question, result);
    renderStats();
    updateNav();
  }

  function updateNav() {
    const previous = $("#prev-btn");
    const next = $("#next-btn");
    if (previous) previous.disabled = state.index <= 0;
    if (next) next.disabled = state.index >= state.list.length - 1;
  }

  function currentQuestion() {
    return state.list[state.index] || null;
  }

  function setResult(question, patch) {
    const previous = state.results.get(question.id) || {};
    state.results.set(question.id, { ...previous, ...patch });
  }

  function handleCardClick(event) {
    const button = event.target.closest("button");
    if (!button) return;
    const question = currentQuestion();
    if (!question) return;

    if (button.dataset.option) {
      const result = state.results.get(question.id) || {};
      if (result.done) return;
      if (question.type === "mcq") {
        const correct = button.dataset.option === String(question.answer || "");
        setResult(question, { selected: [button.dataset.option], done: true, correct });
        renderQuestion();
      } else if (question.type === "multi") {
        const selected = new Set(result.selected || []);
        if (selected.has(button.dataset.option)) selected.delete(button.dataset.option);
        else selected.add(button.dataset.option);
        setResult(question, { selected: Array.from(selected) });
        renderQuestion();
      }
      return;
    }

    if (button.dataset.action === "submit-multi") {
      const result = state.results.get(question.id) || {};
      const selected = new Set(result.selected || []);
      const correct = new Set(correctLabels(question));
      const same = selected.size === correct.size && Array.from(selected).every(item => correct.has(item));
      setResult(question, { done: true, correct: same });
      renderQuestion();
    }
  }

  function handleAction(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const question = currentQuestion();
    if (!question) return;
    if (button.dataset.action === "reveal") {
      setResult(question, { revealed: true });
    } else if (button.dataset.action === "self-correct") {
      setResult(question, { revealed: true, done: true, correct: true });
    } else if (button.dataset.action === "self-wrong") {
      setResult(question, { revealed: true, done: true, correct: false });
    }
    renderQuestion();
  }

  function bindQuizEvents() {
    const sourceSelect = $("#source-select");
    const chapterSelect = $("#chapter-select");
    const typeSelect = $("#type-select");
    if (sourceSelect) sourceSelect.addEventListener("change", () => {
      state.source = sourceSelect.value;
      buildQuizList();
    });
    if (chapterSelect) chapterSelect.addEventListener("change", () => {
      state.chapter = chapterSelect.value;
      buildQuizList();
    });
    if (typeSelect) typeSelect.addEventListener("change", () => {
      state.type = typeSelect.value;
      buildQuizList();
    });
    const shuffleButton = $("#shuffle-btn");
    if (shuffleButton) shuffleButton.addEventListener("click", () => {
      state.shuffle = !state.shuffle;
      buildQuizList();
    });
    const resetButton = $("#reset-btn");
    if (resetButton) resetButton.addEventListener("click", () => {
      state.results = new Map();
      state.index = 0;
      renderQuestion();
    });
    const previous = $("#prev-btn");
    const next = $("#next-btn");
    if (previous) previous.addEventListener("click", () => {
      if (state.index > 0) {
        state.index -= 1;
        renderQuestion();
      }
    });
    if (next) next.addEventListener("click", () => {
      if (state.index < state.list.length - 1) {
        state.index += 1;
        renderQuestion();
      }
    });
    const card = $("#question-card");
    if (card) card.addEventListener("click", handleCardClick);
    const view = $("#quiz-view");
    if (view) view.addEventListener("click", handleAction);
  }

  /* ---------- knowledge ---------- */

  function hasSpecial(current) {
    return (current.hotspots && current.hotspots.length) ||
      (current.identify && current.identify.length) ||
      (current.formulas && current.formulas.length) ||
      (current.inheritanceTable && current.inheritanceTable.length) ||
      (current.syndromeTable && current.syndromeTable.length);
  }

  function renderKnowledgeHero(current) {
    const root = $("#subject-hero");
    if (!root) return;
    root.innerHTML = `<div class="hero-eyebrow">EXPERIENCE &amp; KNOWLEDGE · ${esc(current.en || "")}</div>
      <h1 class="hero-title">${esc(current.cn)}</h1>
      <p class="hero-tagline">${esc(current.tagline || "")}</p>
      <p class="hero-desc">${esc(current.description || "")}</p>`;
  }

  function renderKnowledgeNav(current) {
    const root = $("#section-nav");
    if (!root) return;
    const items = [["k-chapters", "章节知识"], ["k-experience", "学习经验"], ["k-exam", "考情"]];
    if (hasSpecial(current)) items.push(["k-special", "速查"]);
    root.innerHTML = items.map(([id, label]) => `<a href="#${id}">${label}</a>`).join("");
  }

  function knowledgeChapterHtml(chapter, index) {
    const tips = (chapter.tips || []).map(tip => `<div class="chapter-tip">
      <p>${esc(tip.text)}</p><span class="source-tag">经验 · ${esc(tip.source)}</span>
    </div>`).join("");
    return `<details class="chapter" ${index === 0 ? "open" : ""}>
      <summary>
        <span class="chapter-no">${esc(chapter.no)}</span>
        <span class="chapter-title"><strong>${esc(chapter.title)}</strong><small>${esc(chapter.subtitle || "")}</small></span>
        <span class="chapter-tags">${(chapter.tags || []).map(tag => `<span>${esc(tag)}</span>`).join("")}</span>
      </summary>
      <div class="chapter-body">
        <ul class="points">${(chapter.points || []).map(point => `<li>${esc(point)}</li>`).join("")}</ul>
        ${(chapter.mustKnow || []).length ? `<div class="must"><b>必须拿下</b>${chapter.mustKnow.map(item => `<span>${esc(item)}</span>`).join("")}</div>` : ""}
        ${tips ? `<div class="chapter-tips"><div class="tips-title">本章经验</div>${tips}</div>` : ""}
      </div>
    </details>`;
  }

  function renderKnowledgeChapters(current) {
    return `<section class="subject-section" id="k-chapters">
      <div class="section-head"><h2>章节知识</h2><p>${current.chapters.length} 章 · 考点与本章经验</p></div>
      <div class="chapters">${current.chapters.map(knowledgeChapterHtml).join("")}</div>
    </section>`;
  }

  function renderKnowledgeExperience(current) {
    return `<section class="subject-section" id="k-experience">
      <div class="section-head"><h2>学习经验</h2><p>来自投稿者与公开推文，适合校准方向</p></div>
      <div class="advice-grid">${(current.advice || []).map(item => `<article class="advice-card"><h3>${esc(item.title)}</h3><p>${esc(item.body)}</p></article>`).join("")}</div>
      ${(current.plan || []).length ? `<div class="plan">${current.plan.map(step => `<div class="plan-step"><div class="phase">${esc(step.phase)}</div><h3>${esc(step.title)}</h3><p>${esc(step.detail)}</p></div>`).join("")}</div>` : ""}
    </section>`;
  }

  function renderKnowledgeExam(current) {
    return `<section class="subject-section" id="k-exam">
      <div class="section-head"><h2>考情</h2><p>不同专业、年份的卷型差异很大，不要直接套用</p></div>
      <div class="exam-grid">${(current.examPatterns || []).map(item => `<div class="exam-card"><h3>${esc(item.title)}</h3><p>${esc(item.detail)}</p></div>`).join("")}</div>
      ${(current.trends || []).length ? `<div class="trend-grid">${current.trends.map(item => `<div class="trend"><div class="label">${esc(item.label)}</div><h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></div>`).join("")}</div>` : ""}
    </section>`;
  }

  function renderKnowledgeSpecial(current) {
    const blocks = [];
    if (current.hotspots && current.hotspots.length) {
      blocks.push(`<div class="special-block"><h3>重点结构</h3>${current.hotspots.map(item => `<div class="hotspot"><span class="hot-tag">${esc(item.tag || "")}</span><div><strong>${esc(item.title)}</strong><p>${esc(item.detail || "")}</p></div></div>`).join("")}</div>`);
    }
    if (current.identify && current.identify.length) {
      blocks.push(`<div class="special-block"><h3>指认清单 · ${current.identify.length} 项</h3><ul class="identify-list">${current.identify.map(item => `<li>${esc(item)}</li>`).join("")}</ul></div>`);
    }
    if (current.formulas && current.formulas.length) {
      blocks.push(`<div class="special-block"><h3>公式速查</h3>${current.formulas.map(item => `<div class="formula-card"><div class="formula-label">${esc(item.label)}</div><div class="formula">${esc(item.formula)}</div><p class="formula-note">${esc(item.note || "")}</p></div>`).join("")}</div>`);
    }
    if (current.inheritanceTable && current.inheritanceTable.length) {
      blocks.push(`<div class="special-block"><h3>遗传方式速查</h3><div class="table-wrap"><table><thead><tr><th>类型</th><th>名称</th><th>系谱线索</th><th>例子</th></tr></thead><tbody>${current.inheritanceTable.map(row => `<tr><td>${esc(row.type)}</td><td>${esc(row.label)}</td><td>${esc(row.clues)}</td><td>${esc(row.examples || "")}</td></tr>`).join("")}</tbody></table></div></div>`);
    }
    if (current.syndromeTable && current.syndromeTable.length) {
      blocks.push(`<div class="special-block"><h3>综合征速查</h3><div class="table-wrap"><table><thead><tr><th>疾病</th><th>遗传方式</th><th>关键点</th></tr></thead><tbody>${current.syndromeTable.map(row => `<tr><td>${esc(row.disease)}</td><td>${esc(row.genetics)}</td><td>${esc(row.key)}</td></tr>`).join("")}</tbody></table></div></div>`);
    }
    return blocks.length ? `<section class="subject-section" id="k-special">
      <div class="section-head"><h2>速查</h2><p>复习到后期再回来看</p></div>${blocks.join("")}
    </section>` : "";
  }

  function renderKnowledge() {
    const current = knowledgeSubject();
    if (!current) return;
    renderKnowledgeHero(current);
    renderKnowledgeNav(current);
    const content = $("#subject-content");
    if (content) {
      content.innerHTML = `${renderKnowledgeChapters(current)}${renderKnowledgeExperience(current)}${renderKnowledgeExam(current)}${renderKnowledgeSpecial(current)}`;
    }
  }

  /* ---------- boot ---------- */

  setAccent();
  renderModeTabs();
  renderSubjectTabs();
  renderHeader();
  renderKnowledge();
  bindQuizEvents();
  buildQuizList();
  setTitle();
})();
