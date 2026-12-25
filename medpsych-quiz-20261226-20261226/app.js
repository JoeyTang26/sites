(function () {
  "use strict";

  const DATA = window.QUIZ_DATA;
  if (!DATA || !Array.isArray(DATA.questions)) return;

  const QUESTIONS = DATA.questions;
  const LETTERS = ["A", "B", "C", "D", "E"];
  const STORE_KEY = "medpsych.quiz.wrong.v1";
  const EXAM_SIZE = 20;
  const TYPE_LABEL = { "单选": "单选题", "多选": "多选题", "判断": "判断题" };
  const CHAPTER_SHORT = {
    1: "第1章 绪论",
    2: "第2章 心理学基础",
    3: "第3章 心理发展与健康",
    4: "第5章 心理评估",
    5: "第6章 心理应激",
    6: "第7章 心身疾病",
    7: "第8章 病人心理与医患关系",
    8: "第4/9/10章 理论流派与心理干预"
  };

  const QUESTION_IDS = new Set(QUESTIONS.map(q => q.id));
  const UNIT_INFO = (DATA.chapters || []).map(u => ({
    id: u.id,
    name: CHAPTER_SHORT[u.id] || u.label,
    count: u.count
  }));

  const $ = id => document.getElementById(id);
  const esc = value => String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  const state = {
    selectedUnits: new Set(UNIT_INFO.map(u => u.id)),
    shuffleQuestions: true,
    shuffleOptions: false,
    quiz: [],
    sessionIds: [],
    index: 0,
    answers: [],
    pending: [],
    startedAt: 0,
    finishedAt: 0,
    timerId: null,
    wrongOnly: false,
    exam: false
  };

  let currentScreen = "setup";
  let lastOverviewFocus = null;

  /* ================= 错题本 ================= */
  function loadWrongBook() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.filter(id => QUESTION_IDS.has(id)) : []);
    } catch (e) {
      return new Set();
    }
  }

  let wrongBook = loadWrongBook();

  function saveWrongBook() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify([...wrongBook]));
    } catch (e) { /* 隐私模式或 file:// 受限时忽略 */ }
  }

  /* ================= 工具 ================= */
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function formatDuration(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    const m = String(Math.floor(total / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function chapterName(id) {
    for (const u of UNIT_INFO) {
      if (String(u.id) === String(id)) return u.name;
    }
    return "第" + id + "章";
  }

  function typeLabel(type) {
    return TYPE_LABEL[type] || "单选题";
  }

  function answerIndices(q) {
    return String(q.answer).split("").map(c => c.charCodeAt(0) - 65)
      .filter(i => i >= 0 && i < q.options.length).sort((a, b) => a - b);
  }

  function prepareQuestion(q) {
    const correct = answerIndices(q);
    const pairs = q.options.map((text, i) => ({ text, correct: correct.includes(i) }));
    if (state.shuffleOptions) shuffle(pairs);
    return {
      ...q,
      options: pairs.map(p => p.text),
      correctIndices: pairs.map((p, i) => p.correct ? i : -1).filter(i => i >= 0)
    };
  }

  function lettersOf(q, indices) {
    return indices.slice().sort((a, b) => a - b).map(i => LETTERS[i] || "?").join("、");
  }

  function selectedLabel(q, indices) {
    return indices.slice().sort((a, b) => a - b).map(i => `${LETTERS[i]}. ${q.options[i]}`).join("；");
  }

  function answerLabel(q, indices) {
    return selectedLabel(q, indices);
  }

  function getCounts() {
    let correct = 0;
    let wrong = 0;
    state.answers.forEach(a => {
      if (!a) return;
      if (a.correct) correct++;
      else wrong++;
    });
    const total = state.quiz.length;
    return { total, correct, wrong, answered: correct + wrong, unanswered: total - correct - wrong };
  }

  function restartAnimation(el) {
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "rise .22s ease both";
  }

  /* ================= 计时 ================= */
  function updateTimer() {
    const el = $("quizTime");
    if (el && state.startedAt) el.textContent = formatDuration(Date.now() - state.startedAt);
  }

  function startTimer() {
    stopTimer();
    updateTimer();
    state.timerId = setInterval(updateTimer, 1000);
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  /* ================= 页面切换 ================= */
  function showScreen(name) {
    currentScreen = name;
    $("screen-setup").hidden = name !== "setup";
    $("screen-quiz").hidden = name !== "quiz";
    $("screen-result").hidden = name !== "result";
    if (name !== "quiz") stopTimer();
    if (name !== "quiz") closeOverview(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ================= 首页 ================= */
  function renderUnitGrid() {
    $("unitGrid").innerHTML = UNIT_INFO.map(u => {
      const pressed = state.selectedUnits.has(u.id);
      return `<button type="button" class="unit-card" data-unit="${u.id}" aria-pressed="${pressed}">
        <span class="check" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none"><path d="M3 8.5l3.2 3.2L13 4.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        <span class="u-body"><span class="u-top">${esc(u.name)}</span></span>
        <span class="u-count">${u.count} 题</span>
      </button>`;
    }).join("");

    $("unitGrid").querySelectorAll(".unit-card").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.unit);
        if (state.selectedUnits.has(id)) state.selectedUnits.delete(id);
        else state.selectedUnits.add(id);
        btn.setAttribute("aria-pressed", String(state.selectedUnits.has(id)));
        updateSetupSummary();
      });
    });

    updateSetupSummary();
  }

  function selectedQuestions() {
    return QUESTIONS.filter(q => state.selectedUnits.has(q.chapterId));
  }

  function updateSetupSummary() {
    const total = selectedQuestions().length;
    $("selectionHint").textContent = total
      ? `已选 ${state.selectedUnits.size} 个章节，共 ${total} 道题。`
      : "还没有选择章节，请至少选择一个。";
    $("btnStart").disabled = total === 0;
    $("btnStart").textContent = total ? `开始测验 · ${total} 题` : "请选择章节";
    $("startHint").textContent = total ? "" : "选好章节后才能开始。";
    renderWrongBookBar();
  }

  function renderWrongBookBar() {
    const n = wrongBook.size;
    const bar = $("wrongBookBar");
    bar.hidden = n === 0;
    if (n === 0) return;
    $("wrongCount").textContent = n;
    $("btnRedoWrong").textContent = `重做错题 · ${n} 题`;
  }

  function showSetup() {
    stopTimer();
    renderUnitGrid();
    renderWrongBookBar();
    showScreen("setup");
  }

  /* ================= 开始一轮 ================= */
  function startQuiz(ids, opts = {}) {
    const validIds = ids.filter(id => QUESTION_IDS.has(id));
    if (!validIds.length) {
      alert("没有可用的题目。");
      return;
    }
    state.sessionIds = validIds.slice();
    state.wrongOnly = !!opts.wrongOnly;
    state.exam = !!opts.exam;
    let list = validIds.map(id => QUESTIONS.find(q => q.id === id))
      .filter(Boolean).map(prepareQuestion);
    if (state.shuffleQuestions && !opts.keepOrder) shuffle(list);

    state.quiz = list;
    state.index = 0;
    state.answers = new Array(list.length).fill(null);
    state.pending = new Array(list.length).fill(null);
    state.startedAt = Date.now();
    state.finishedAt = 0;

    showScreen("quiz");
    startTimer();
    renderQuestion();
  }

  function startFromSetup() {
    const qs = selectedQuestions();
    if (!qs.length) return;
    startQuiz(qs.map(q => q.id));
  }

  function startExam() {
    const pool = QUESTIONS.map(q => q.id);
    shuffle(pool);
    const picked = new Set(pool.slice(0, Math.min(EXAM_SIZE, pool.length)));
    const ids = QUESTIONS.filter(q => picked.has(q.id)).map(q => q.id);
    startQuiz(ids, { exam: true });
  }

  /* ================= 答题 ================= */
  function updateScorePills() {
    const c = getCounts();
    $("quizCorrect").textContent = c.correct;
    $("quizWrong").textContent = c.wrong;
    $("quizUnanswered").textContent = c.unanswered;
  }

  function updateNavButtons() {
    $("btnPrev").disabled = state.index <= 0;
    $("btnNext").textContent = state.index === state.quiz.length - 1 ? "查看结果 →" : "下一题 →";
  }

  function resetFeedback() {
    const fb = $("feedback");
    fb.hidden = true;
    fb.className = "feedback";
    $("feedbackChoice").textContent = "";
    $("feedbackAnswer").textContent = "";
  }

  function paintAnsweredState(focusNext) {
    const q = state.quiz[state.index];
    const result = state.answers[state.index];
    if (!result) return;

    $("options").querySelectorAll(".option").forEach((btn, idx) => {
      btn.disabled = true;
      btn.classList.remove("selected");
      if (q.correctIndices.includes(idx)) btn.classList.add("correct");
      else if (result.selected.includes(idx)) btn.classList.add("wrong");
      else btn.classList.add("dim");
    });

    const fb = $("feedback");
    fb.hidden = false;
    fb.className = "feedback " + (result.correct ? "ok" : "bad");
    $("feedbackIcon").textContent = result.correct ? "✓" : "✕";
    $("feedbackTitle").textContent = result.correct ? "回答正确" : "回答错误";
    $("feedbackAnswer").innerHTML = "正确答案：<b>" + esc(answerLabel(q, q.correctIndices)) + "</b>";
    $("feedbackChoice").textContent = result.correct
      ? ""
      : `你的选择：${selectedLabel(q, result.selected)}`;

    $("btnSubmit").hidden = true;
    if (focusNext) $("btnNext").focus({ preventScroll: true });
  }

  function renderQuestion() {
    const q = state.quiz[state.index];
    const total = state.quiz.length;

    $("questionTag").textContent = chapterName(q.chapterId);
    $("qtype").textContent = typeLabel(q.type);
    $("definition").textContent = q.stem;

    resetFeedback();

    $("options").innerHTML = q.options.map((text, i) =>
      `<button type="button" class="option" data-index="${i}">
        <span class="letter">${LETTERS[i]}</span>
        <span class="opt-text">${esc(text)}</span>
      </button>`
    ).join("");

    $("options").querySelectorAll(".option").forEach(btn => {
      btn.addEventListener("click", () => chooseOption(Number(btn.dataset.index)));
    });

    const answer = state.answers[state.index];
    if (answer) {
      paintAnsweredState(false);
    } else if (q.type === "多选") {
      const pending = state.pending[state.index] || [];
      $("btnSubmit").hidden = false;
      $("btnSubmit").disabled = pending.length === 0;
      $("options").querySelectorAll(".option").forEach((btn, idx) => {
        if (pending.includes(idx)) btn.classList.add("selected");
      });
    } else {
      $("btnSubmit").hidden = true;
    }

    $("progressLabel").textContent = `${state.index + 1} / ${total}`;
    $("progressFill").style.width = `${((state.index + 1) / total) * 100}%`;
    updateScorePills();
    updateNavButtons();
    updateTimer();
    restartAnimation($("questionCard"));
  }

  function chooseOption(i) {
    if (state.answers[state.index]) return;
    const q = state.quiz[state.index];

    if (q.type === "多选") {
      const pending = (state.pending[state.index] || []).slice();
      const pos = pending.indexOf(i);
      if (pos >= 0) pending.splice(pos, 1);
      else pending.push(i);
      state.pending[state.index] = pending;
      $("options").querySelectorAll(".option").forEach((btn, idx) => {
        btn.classList.toggle("selected", pending.includes(idx));
      });
      $("btnSubmit").hidden = false;
      $("btnSubmit").disabled = pending.length === 0;
      return;
    }

    recordAnswer([i]);
  }

  function recordAnswer(indices) {
    if (state.answers[state.index]) return;
    const q = state.quiz[state.index];
    const selected = indices.slice().sort((a, b) => a - b);
    const correct = selected.length === q.correctIndices.length &&
      selected.every((v, i) => v === q.correctIndices[i]);

    state.answers[state.index] = { selected, correct };
    state.pending[state.index] = [];
    if (correct) wrongBook.delete(q.id);
    else wrongBook.add(q.id);
    saveWrongBook();

    updateScorePills();
    paintAnsweredState(true);
    updateNavButtons();
  }

  function submitMulti() {
    const pending = state.pending[state.index] || [];
    if (!pending.length) return;
    recordAnswer(pending);
  }

  function goTo(index) {
    if (index < 0 || index >= state.quiz.length) return;
    state.index = index;
    renderQuestion();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function prevQuestion() {
    if (state.index > 0) goTo(state.index - 1);
  }

  function nextQuestion() {
    if (state.index + 1 < state.quiz.length) goTo(state.index + 1);
    else finishQuiz();
  }

  function finishQuiz() {
    const counts = getCounts();
    if (counts.unanswered > 0) {
      if (!confirm(`还有 ${counts.unanswered} 题未作答，确定结束本轮吗？`)) return;
    }
    closeOverview(false);
    stopTimer();
    showResult();
  }

  function quitQuiz() {
    const counts = getCounts();
    const hasPending = state.pending.some(p => p && p.length);
    if ((counts.answered > 0 || hasPending) &&
        !confirm("退出本轮测验吗？本轮进度不会保存。")) return;
    stopTimer();
    showSetup();
  }

  /* ================= 总览 ================= */
  function openOverview() {
    if (currentScreen !== "quiz") return;
    lastOverviewFocus = document.activeElement;
    $("overviewModal").hidden = false;
    document.body.classList.add("modal-open");
    renderOverview();
    $("btnOverviewClose").focus({ preventScroll: true });
  }

  function closeOverview(restoreFocus = true) {
    const modal = $("overviewModal");
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (restoreFocus && lastOverviewFocus && typeof lastOverviewFocus.focus === "function") {
      lastOverviewFocus.focus({ preventScroll: true });
    }
  }

  function renderOverview() {
    const counts = getCounts();
    $("overviewSub").textContent =
      `已答 ${counts.answered} / ${counts.total} · 答对 ${counts.correct} · 答错 ${counts.wrong} · 未答 ${counts.unanswered}`;

    $("overviewGrid").innerHTML = state.quiz.map((q, i) => {
      const ans = state.answers[i];
      let status = "unanswered";
      let label = "未答";
      if (ans) {
        status = ans.correct ? "correct" : "wrong";
        label = ans.correct ? "答对" : "答错";
      }
      const current = i === state.index ? " current" : "";
      const currentAttr = i === state.index ? ' aria-current="true"' : "";
      return `<button type="button" class="ov-item ${status}${current}" data-index="${i}" aria-label="第 ${i + 1} 题，${label}${i === state.index ? "，当前题" : ""}"${currentAttr}>${i + 1}</button>`;
    }).join("");

    $("overviewGrid").querySelectorAll(".ov-item").forEach(btn => {
      btn.addEventListener("click", () => {
        closeOverview(false);
        goTo(Number(btn.dataset.index));
      });
    });

    const current = $("overviewGrid").querySelector(".ov-item.current");
    if (current) current.scrollIntoView({ block: "center" });
  }

  /* ================= 结果 ================= */
  function titleFor(pct) {
    if (pct === 100) return "全部答对";
    if (pct >= 90) return "非常稳，保持住";
    if (pct >= 75) return "表现不错，再巩固一下";
    if (pct >= 60) return "基础有了，重点看错题";
    return "先把错题过一轮";
  }

  function subtitleFor(pct, isExam) {
    if (isExam) {
      if (pct === 100) return "这 20 题全部答对，可以再抽一套保持手感。";
      if (pct >= 90) return "只差一点点，把错题重做一遍再抽一套。";
      if (pct >= 75) return "大部分都掌握了，错题再练一次就稳了。";
      if (pct >= 60) return "基础有了，先吃透这次的错题。";
      return "错题已经收进错题本，重做一轮再来。";
    }
    if (pct === 100) return "这一轮没有错题，可以换个章节继续挑战。";
    if (pct >= 90) return "只差一点点，把错题重做一遍会更牢。";
    if (pct >= 75) return "大部分都掌握了，错题再练一次就稳了。";
    if (pct >= 60) return "先别开新章节，把这次的错题吃透。";
    return "错题已经收进错题本，重做一轮再来。";
  }

  function showResult() {
    const c = getCounts();
    const pct = c.total ? Math.round(c.correct / c.total * 100) : 0;
    const elapsed = state.finishedAt ? state.finishedAt - state.startedAt : Date.now() - state.startedAt;

    $("scorePct").textContent = pct + "%";
    $("scoreRing").style.setProperty("--pct", pct + "%");
    $("resultTitle").textContent = titleFor(pct);
    $("resultSub").textContent = subtitleFor(pct, state.exam);
    $("resultCorrect").textContent = c.correct;
    $("resultTotal").textContent = c.total;
    $("resultWrong").textContent = c.wrong;
    $("resultUnanswered").textContent = c.unanswered;
    $("resultTime").textContent = formatDuration(elapsed);

    const wrongs = state.quiz
      .map((q, i) => ({ q, ans: state.answers[i] }))
      .filter(item => !item.ans || !item.ans.correct);
    const card = $("reviewCard");
    if (wrongs.length) {
      card.hidden = false;
      $("reviewCount").textContent = wrongs.length;
      $("reviewList").innerHTML = wrongs.map(({ q, ans }) => {
        const yours = ans
          ? `你的选择：${selectedLabel(q, ans.selected)}`
          : "你的选择：未作答";
        return `<div class="review-item">
          <div class="review-top">
            <span class="tag">${esc(chapterName(q.chapterId))}</span>
            <span class="qtype">${esc(typeLabel(q.type))}</span>
          </div>
          <p class="review-def">${esc(q.stem)}</p>
          <p class="review-answer">正确答案：<b>${esc(answerLabel(q, q.correctIndices))}</b></p>
          <p class="review-yours">${esc(yours)}</p>
        </div>`;
      }).join("");
    } else {
      card.hidden = true;
      $("reviewList").innerHTML = "";
    }
    $("reviewNote").hidden = c.unanswered === 0;

    const redo = $("btnRedoWrongResult");
    const n = wrongBook.size;
    redo.disabled = n === 0;
    redo.textContent = n ? `重做错题 · ${n} 题` : "错题本已清空";
    $("btnRetry").textContent = state.exam ? `再抽一套 · ${EXAM_SIZE} 题` : "再测一次";
    $("btnBackSetup").textContent = state.exam ? "返回首页" : "重新选择章节";

    showScreen("result");
  }

  /* ================= 事件 ================= */
  function bindEvents() {
    $("brandHome").addEventListener("click", () => {
      if (currentScreen === "quiz") {
        const c = getCounts();
        const hasPending = state.pending.some(p => p && p.length);
        if ((c.answered > 0 || hasPending) &&
            !confirm("退出本轮测验吗？本轮进度不会保存。")) return;
      }
      stopTimer();
      showSetup();
    });

    $("btnSelectAll").addEventListener("click", () => {
      state.selectedUnits = new Set(UNIT_INFO.map(u => u.id));
      renderUnitGrid();
    });

    $("btnClearAll").addEventListener("click", () => {
      state.selectedUnits = new Set();
      renderUnitGrid();
    });

    $("optShuffleQuestions").addEventListener("change", e => {
      state.shuffleQuestions = e.target.checked;
    });

    $("optShuffleOptions").addEventListener("change", e => {
      state.shuffleOptions = e.target.checked;
    });

    $("btnStart").addEventListener("click", startFromSetup);
    $("btnExam").addEventListener("click", startExam);

    $("btnRedoWrong").addEventListener("click", () => {
      if (wrongBook.size) startQuiz([...wrongBook], { wrongOnly: true });
    });

    $("btnClearWrong").addEventListener("click", () => {
      if (!wrongBook.size) return;
      if (!confirm("确定清空错题本吗？此操作不可撤销。")) return;
      wrongBook.clear();
      saveWrongBook();
      renderWrongBookBar();
    });

    $("btnQuit").addEventListener("click", quitQuiz);
    $("btnPrev").addEventListener("click", prevQuestion);
    $("btnNext").addEventListener("click", nextQuestion);
    $("btnSubmit").addEventListener("click", submitMulti);
    $("btnOverview").addEventListener("click", openOverview);
    $("btnOverviewClose").addEventListener("click", () => closeOverview());
    $("btnOverviewContinue").addEventListener("click", () => closeOverview());
    $("btnOverviewFinish").addEventListener("click", finishQuiz);
    $("overviewBackdrop").addEventListener("click", () => closeOverview());

    $("btnRedoWrongResult").addEventListener("click", () => {
      if (wrongBook.size) startQuiz([...wrongBook], { wrongOnly: true });
    });

    $("btnRetry").addEventListener("click", () => {
      if (state.exam) startExam();
      else startQuiz(state.sessionIds, { wrongOnly: state.wrongOnly });
    });

    $("btnBackSetup").addEventListener("click", showSetup);

    document.addEventListener("keydown", e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (!$("overviewModal").hidden) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeOverview();
        }
        return;
      }
      if (currentScreen !== "quiz") return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        prevQuestion();
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        nextQuestion();
        return;
      }
      if (e.key === "Enter") {
        if (e.target instanceof HTMLElement && e.target.closest("button")) return;
        e.preventDefault();
        const q = state.quiz[state.index];
        if (!state.answers[state.index] && q.type === "多选" &&
            (state.pending[state.index] || []).length) {
          submitMulti();
        } else {
          nextQuestion();
        }
        return;
      }

      if (e.target instanceof HTMLElement &&
          ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (!state.answers[state.index] && /^[A-Ea-e1-5]$/.test(e.key)) {
        const letter = e.key.toUpperCase();
        const index = letter >= "1" && letter <= "5"
          ? Number(letter) - 1
          : letter.charCodeAt(0) - 65;
        if (index >= 0 && index < state.quiz[state.index].options.length) {
          e.preventDefault();
          chooseOption(index);
        }
      }
    });
  }

  function init() {
    const total = QUESTIONS.length;
    const multi = QUESTIONS.filter(q => q.type === "多选").length;
    if ($("statTotal")) $("statTotal").textContent = total;
    if ($("statUnits")) $("statUnits").textContent = UNIT_INFO.length;
    if ($("statMulti")) $("statMulti").textContent = multi;
    renderUnitGrid();
    renderWrongBookBar();
    showSetup();
  }

  bindEvents();
  init();
})();
