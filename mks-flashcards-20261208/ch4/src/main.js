import { cards } from "./cards.js";

const sectionNames = {
  1: "第一节 商品经济和价值规律",
  2: "第二节 资本主义经济制度",
  3: "第三节 资本主义上层建筑"
};
const STORAGE_KEY = "capitalism-chapter4-flashcards-v1";
const validIds = new Set(cards.map(card => card.id));

const state = {
  filter: "all",
  indices: { all: 0, 1: 0, 2: 0, 3: 0 },
  known: new Set(),
  review: new Set(),
  flipped: false
};

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  if (saved && typeof saved === "object") {
    if (["all", "1", "2", "3"].includes(saved.filter)) state.filter = saved.filter;
    for (const key of Object.keys(state.indices)) {
      const value = Number(saved.indices?.[key]);
      if (Number.isInteger(value) && value >= 0) state.indices[key] = value;
    }
    state.known = new Set((saved.known || []).filter(id => validIds.has(id)));
    state.review = new Set((saved.review || []).filter(id => validIds.has(id) && !state.known.has(id)));
  }
} catch {
  // A blocked or malformed local store should never prevent studying.
}

const el = {
  topic: document.querySelector("#topic"),
  importance: document.querySelector("#importance"),
  question: document.querySelector("#question"),
  answer: document.querySelector("#answer"),
  source: document.querySelector("#source"),
  counter: document.querySelector("#counter"),
  segments: document.querySelector("#segments"),
  flashcard: document.querySelector("#flashcard"),
  cardFront: document.querySelector("#cardFront"),
  cardBack: document.querySelector("#cardBack"),
  prevButton: document.querySelector("#prevButton"),
  flipButton: document.querySelector("#flipButton"),
  nextButton: document.querySelector("#nextButton"),
  randomButton: document.querySelector("#randomButton"),
  reviewButton: document.querySelector("#reviewButton"),
  knownButton: document.querySelector("#knownButton"),
  resetButton: document.querySelector("#resetButton"),
  knownCount: document.querySelector("#knownCount"),
  reviewCount: document.querySelector("#reviewCount"),
  rangeCount: document.querySelector("#rangeCount"),
  chapterButtons: [...document.querySelectorAll(".chapter-button")]
};

el.counter.setAttribute("aria-live", "polite");

function currentDeck() {
  return state.filter === "all" ? cards : cards.filter(card => String(card.section) === state.filter);
}

function currentIndex() {
  const deck = currentDeck();
  const index = Math.min(state.indices[state.filter], deck.length - 1);
  state.indices[state.filter] = Math.max(0, index);
  return state.indices[state.filter];
}

function currentCard() {
  return currentDeck()[currentIndex()];
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      filter: state.filter,
      indices: state.indices,
      known: [...state.known],
      review: [...state.review]
    }));
  } catch {
    // The interface remains fully functional for the current session.
  }
}

function setStat(element, value, suffix) {
  const small = document.createElement("small");
  small.textContent = suffix;
  element.replaceChildren(document.createTextNode(`${value} `), small);
}

function render() {
  const deck = currentDeck();
  const index = currentIndex();
  const card = deck[index];
  const isKnown = state.known.has(card.id);
  const needsReview = state.review.has(card.id);

  el.topic.textContent = card.topic;
  el.importance.textContent = `${"★".repeat(card.importance)}${"☆".repeat(3 - card.importance)}`;
  el.importance.setAttribute("aria-label", `重要度 ${card.importance} 星，共 3 星`);
  el.question.textContent = card.q;
  el.answer.textContent = card.a;
  el.source.textContent = `出处：第四章 · ${sectionNames[card.section]}`;
  el.counter.textContent = `${String(index + 1).padStart(2, "0")} / ${String(deck.length).padStart(2, "0")}`;

  el.flashcard.classList.toggle("is-flipped", state.flipped);
  el.flashcard.setAttribute("aria-pressed", String(state.flipped));
  el.flashcard.setAttribute("aria-label", state.flipped ? "返回问题" : "显示答案");
  el.cardFront.setAttribute("aria-hidden", String(state.flipped));
  el.cardBack.setAttribute("aria-hidden", String(!state.flipped));
  el.flipButton.textContent = state.flipped ? "返回问题" : "显示答案";

  el.knownButton.setAttribute("aria-pressed", String(isKnown));
  el.knownButton.textContent = isKnown ? "✓ 已掌握" : "已掌握";
  el.reviewButton.setAttribute("aria-pressed", String(needsReview));
  el.reviewButton.textContent = needsReview ? "✓ 还需复习" : "还需复习";

  el.chapterButtons.forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.filter === state.filter));
  });

  setStat(el.knownCount, state.known.size, `/ ${cards.length}`);
  setStat(el.reviewCount, state.review.size, "张");
  setStat(el.rangeCount, deck.length, "张");

  const fragment = document.createDocumentFragment();
  let knownInDeck = 0;
  deck.forEach((item, itemIndex) => {
    const segment = document.createElement("span");
    segment.className = "segment";
    if (state.known.has(item.id)) {
      segment.classList.add("is-known");
      knownInDeck += 1;
    } else if (state.review.has(item.id)) {
      segment.classList.add("is-review");
    }
    if (itemIndex === index) segment.classList.add("is-current");
    fragment.appendChild(segment);
  });
  el.segments.replaceChildren(fragment);
  el.segments.setAttribute("aria-valuemin", "0");
  el.segments.setAttribute("aria-valuemax", String(deck.length));
  el.segments.setAttribute("aria-valuenow", String(knownInDeck));
  el.segments.setAttribute("aria-valuetext", `当前范围 ${deck.length} 张，已掌握 ${knownInDeck} 张`);

  saveProgress();
}

function navigate(step) {
  const deck = currentDeck();
  state.indices[state.filter] = (currentIndex() + step + deck.length) % deck.length;
  state.flipped = false;
  render();
}

function randomCard() {
  const deck = currentDeck();
  if (deck.length < 2) return;
  const offset = 1 + Math.floor(Math.random() * (deck.length - 1));
  state.indices[state.filter] = (currentIndex() + offset) % deck.length;
  state.flipped = false;
  render();
}

function toggleFlip() {
  state.flipped = !state.flipped;
  render();
}

function markCard(type) {
  const id = currentCard().id;
  if (type === "known") {
    if (state.known.has(id)) state.known.delete(id);
    else state.known.add(id);
    state.review.delete(id);
  } else {
    if (state.review.has(id)) state.review.delete(id);
    else state.review.add(id);
    state.known.delete(id);
  }
  render();
}

el.prevButton.addEventListener("click", () => navigate(-1));
el.nextButton.addEventListener("click", () => navigate(1));
el.flipButton.addEventListener("click", toggleFlip);
el.flashcard.addEventListener("click", () => {
  if (suppressNextClick) return;
  toggleFlip();
});
el.randomButton.addEventListener("click", randomCard);
el.knownButton.addEventListener("click", () => markCard("known"));
el.reviewButton.addEventListener("click", () => markCard("review"));

el.chapterButtons.forEach(button => {
  button.addEventListener("click", () => {
    state.filter = button.dataset.filter;
    state.flipped = false;
    render();
  });
});

el.resetButton.addEventListener("click", () => {
  if (!window.confirm("确定清除全部已掌握和复习标记吗？")) return;
  state.known.clear();
  state.review.clear();
  state.indices = { all: 0, 1: 0, 2: 0, 3: 0 };
  state.filter = "all";
  state.flipped = false;
  render();
});

window.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target.closest("input, textarea, select, [contenteditable='true']")) return;
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    navigate(-1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    navigate(1);
  } else if (event.code === "Space") {
    if (event.target.closest("button")) return;
    event.preventDefault();
    toggleFlip();
  } else if (event.key.toLowerCase() === "s") {
    event.preventDefault();
    randomCard();
  } else if (event.key === "1") {
    event.preventDefault();
    markCard("review");
  } else if (event.key === "2") {
    event.preventDefault();
    markCard("known");
  }
});

let touchStart = null;
let suppressNextClick = false;
el.flashcard.addEventListener("touchstart", event => {
  if (event.touches.length !== 1) return;
  touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
}, { passive: true });

el.flashcard.addEventListener("touchend", event => {
  if (!touchStart || !event.changedTouches.length) return;
  const dx = event.changedTouches[0].clientX - touchStart.x;
  const dy = event.changedTouches[0].clientY - touchStart.y;
  touchStart = null;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    suppressNextClick = true;
    navigate(dx < 0 ? 1 : -1);
    window.setTimeout(() => { suppressNextClick = false; }, 350);
  }
}, { passive: true });

for (const filter of ["all", "1", "2", "3"]) {
  const count = filter === "all" ? cards.length : cards.filter(card => String(card.section) === filter).length;
  document.querySelector(`[data-count="${filter}"]`).textContent = count;
}

render();
