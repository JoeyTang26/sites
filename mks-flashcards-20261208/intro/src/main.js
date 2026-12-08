(function () {
  "use strict";

  const STORE_KEY = "mks-intro-flash-v1";
  const $ = (id) => document.getElementById(id);
  const chName = (id) => CHAPTERS.find((c) => c.id === id).name;
  const cardById = (id) => CARDS.find((c) => c.id === id);

  // ---------- 状态 ----------
  let store = { status: {}, lastChapter: "what", shuffle: false };
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) store = Object.assign(store, JSON.parse(raw));
  } catch (e) { /* 隐私模式等场景下降级为内存态 */ }
  const save = () => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {}
  };

  let view = "home";
  let queue = [];      // 当前学习队列（卡片 id）
  let idx = 0;
  let flipped = false;
  let studyCh = store.lastChapter;
  let browseCh = "all";
  let browseQuery = "";

  const markedCount = (ids) => ids.filter((id) => store.status[id]).length;
  const chapterCards = (ch) => CARDS.filter((c) => c.ch === ch).map((c) => c.id);

  // ---------- 视图切换 ----------
  const VIEWS = ["home", "study", "browse"];
  function showView(name) {
    view = name;
    VIEWS.forEach((v) => { $("view-" + v).hidden = v !== name; });
    window.scrollTo(0, 0);
    if (name === "home") renderHome();
    if (name === "browse") renderBrowse();
  }

  // ---------- 首页 ----------
  function renderHome() {
    $("stat-total").textContent = CARDS.length;
    $("stat-known").textContent = CARDS.filter((c) => store.status[c.id] === "known").length;
    $("stat-unknown").textContent = CARDS.filter((c) => store.status[c.id] === "unknown").length;

    const list = $("chapter-list");
    list.innerHTML = "";
    CHAPTERS.forEach((ch, i) => {
      const ids = chapterCards(ch.id);
      const known = ids.filter((id) => store.status[id] === "known").length;
      const li = document.createElement("li");
      li.className = "chapter-item";
      li.innerHTML =
        '<span class="chapter-no" aria-hidden="true">' + ["一","二","三","四","五"][i] + '</span>' +
        '<div class="chapter-info">' +
          '<p class="chapter-name">' + ch.name + '</p>' +
          '<div class="chapter-prog">' +
            '<div class="track"><i style="width:' + Math.round((known / ids.length) * 100) + '%"></i></div>' +
            '<span>已掌握 ' + known + ' / ' + ids.length + '</span>' +
          '</div>' +
        '</div>';
      const btn = document.createElement("button");
      btn.className = "btn";
      btn.textContent = "学习";
      btn.setAttribute("aria-label", "学习章节：" + ch.name);
      btn.addEventListener("click", () => startStudy(ch.id));
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  // ---------- 学习 ----------
  function buildQueue(ch, onlyUnknown) {
    let ids = chapterCards(ch);
    if (onlyUnknown) ids = ids.filter((id) => store.status[id] === "unknown");
    if (store.shuffle) {
      ids = ids.slice();
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
    }
    return ids;
  }

  function startStudy(ch, onlyUnknown) {
    studyCh = ch;
    store.lastChapter = ch;
    save();
    queue = buildQueue(ch, onlyUnknown);
    idx = 0;
    $("chapter-select").value = ch;
    $("study-main").hidden = false;
    $("study-done").hidden = true;
    showView("study");
    renderCard();
  }

  function currentCard() { return cardById(queue[idx]); }

  function statusLabel(id) {
    const s = store.status[id];
    return s === "known" ? "已掌握" : s === "unknown" ? "还不熟" : "";
  }

  function renderCard() {
    if (!queue.length) { showDone(); return; }
    const card = currentCard();
    flipped = false;
    $("card-inner").classList.remove("flipped");
    $("btn-flip").setAttribute("aria-pressed", "false");
    $("card-chapter").textContent = chName(card.ch);
    $("card-q").textContent = card.q;
    $("card-a").innerHTML = card.a;
    $("study-pos").textContent = (idx + 1) + " / " + queue.length;
    $("study-bar").style.width = Math.round((markedCount(queue) / queue.length) * 100) + "%";
    ["f", "b"].forEach((side) => {
      const el = $("card-status-" + side);
      el.textContent = statusLabel(card.id);
      el.className = "card-status " + (store.status[card.id] || "");
    });
    $("btn-known").classList.toggle("active-known", store.status[card.id] === "known");
    $("btn-unknown").classList.toggle("active-unknown", store.status[card.id] === "unknown");
    if (view === "study") $("card-stage").focus({ preventScroll: true });
  }

  function flip() {
    flipped = !flipped;
    $("card-inner").classList.toggle("flipped", flipped);
    $("btn-flip").setAttribute("aria-pressed", String(flipped));
  }

  function goTo(n) {
    idx = (n + queue.length) % queue.length;
    renderCard();
  }

  function mark(kind) {
    const id = queue[idx];
    store.status[id] = kind;
    save();
    renderCard();
    setTimeout(() => {
      if (view !== "study") return;
      if (queue.every((cid) => store.status[cid])) { showDone(); return; }
      for (let step = 1; step <= queue.length; step++) {
        const n = (idx + step) % queue.length;
        if (!store.status[queue[n]]) { goTo(n); return; }
      }
    }, 240);
  }

  function showDone() {
    $("study-main").hidden = true;
    $("study-done").hidden = false;
    const known = queue.filter((id) => store.status[id] === "known").length;
    const unknown = queue.filter((id) => store.status[id] === "unknown").length;
    $("done-known").textContent = known;
    $("done-unknown").textContent = unknown;
    $("done-title").textContent = "「" + chName(studyCh) + "」过完了";
    $("btn-retry-unknown").disabled = unknown === 0;
    $("btn-retry-unknown").style.display = unknown === 0 ? "none" : "";
  }

  // ---------- 浏览 ----------
  function renderBrowse() {
    const chips = $("browse-chips");
    chips.innerHTML = "";
    [{ id: "all", name: "全部" }].concat(CHAPTERS).forEach((ch) => {
      const b = document.createElement("button");
      b.className = "chip";
      b.textContent = ch.name;
      b.setAttribute("aria-pressed", String(browseCh === ch.id));
      b.addEventListener("click", () => { browseCh = ch.id; renderBrowse(); });
      chips.appendChild(b);
    });

    const q = browseQuery.trim();
    const list = CARDS.filter((c) =>
      (browseCh === "all" || c.ch === browseCh) &&
      (!q || c.q.includes(q) || c.a.includes(q))
    );
    $("browse-count").textContent = "共 " + list.length + " 张卡片，点击任意一张展开答案";
    const box = $("browse-list");
    box.innerHTML = "";
    if (!list.length) {
      box.innerHTML = '<p class="empty">没有匹配的卡片，换个关键词试试。</p>';
      return;
    }
    list.forEach((c) => {
      const d = document.createElement("details");
      d.className = "card-row";
      const s = store.status[c.id] || "new";
      const label = s === "known" ? "已掌握" : s === "unknown" ? "还不熟" : "未学习";
      d.innerHTML =
        '<summary><span class="row-dot ' + s + '">' + label + '</span>' +
        '<span class="row-q">' + c.q + '</span></summary>' +
        '<div class="row-a">' + c.a + '</div>';
      box.appendChild(d);
    });
  }

  // ---------- 事件 ----------
  $("btn-start").addEventListener("click", () => startStudy(store.lastChapter));
  $("btn-browse").addEventListener("click", () => showView("browse"));
  document.querySelectorAll("[data-go-home]").forEach((b) =>
    b.addEventListener("click", () => showView("home"))
  );
  $("btn-reset-all").addEventListener("click", () => {
    if (window.confirm("确定清除全部学习进度吗？此操作不可撤销。")) {
      store.status = {};
      save();
      renderHome();
    }
  });

  const select = $("chapter-select");
  CHAPTERS.forEach((ch) => {
    const o = document.createElement("option");
    o.value = ch.id;
    o.textContent = ch.name;
    select.appendChild(o);
  });
  select.addEventListener("change", () => startStudy(select.value));

  $("btn-shuffle").setAttribute("aria-pressed", String(store.shuffle));
  $("btn-shuffle").addEventListener("click", () => {
    store.shuffle = !store.shuffle;
    save();
    $("btn-shuffle").setAttribute("aria-pressed", String(store.shuffle));
    const currentId = queue[idx];
    queue = buildQueue(studyCh, false);
    const at = queue.indexOf(currentId);
    idx = at >= 0 ? at : 0;
    renderCard();
  });

  $("btn-flip").addEventListener("click", flip);
  $("card-inner").addEventListener("click", flip);
  $("btn-prev").addEventListener("click", () => goTo(idx - 1));
  $("btn-next").addEventListener("click", () => goTo(idx + 1));
  $("btn-known").addEventListener("click", () => mark("known"));
  $("btn-unknown").addEventListener("click", () => mark("unknown"));
  $("btn-retry-unknown").addEventListener("click", () => startStudy(studyCh, true));
  $("btn-restart-chapter").addEventListener("click", () => startStudy(studyCh, false));

  $("search").addEventListener("input", (e) => {
    browseQuery = e.target.value;
    renderBrowse();
    $("search").focus();
  });

  document.addEventListener("keydown", (e) => {
    if (view !== "study" || !$("study-done").hidden) return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea") return;
    if (e.key === " " && tag !== "button") { e.preventDefault(); flip(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); goTo(idx - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); goTo(idx + 1); }
    else if (e.key === "1") { mark("unknown"); }
    else if (e.key === "2") { mark("known"); }
  });

  // ---------- 启动 ----------
  showView("home");
})();
