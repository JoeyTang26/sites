import { cards } from "./cards.js";

const $ = id => document.getElementById(id);
const storageKey = "chapter-five-flashcards-v1";
let known = new Set();
let review = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
  known = new Set((saved.known || []).filter(n => Number.isInteger(n) && n >= 0 && n < cards.length));
  review = new Set((saved.review || []).filter(n => Number.isInteger(n) && n >= 0 && n < cards.length));
} catch {}

let order = cards.map((_, n) => n);
let pos = 0;
let filter = "all";
let section = "all";
let flipped = false;
let toastTimer;

const sections = [...new Set(cards.map(card => card.chapter))];
sections.forEach(name => {
  const option = document.createElement("option");
  option.value = name;
  option.textContent = name;
  $("section").append(option);
});

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ known: [...known], review: [...review] }));
  } catch {}
}

function visibleCards() {
  return order.filter(n => {
    const inSection = section === "all" || cards[n].chapter === section;
    const inFilter = filter === "all" || (filter === "known" ? known.has(n) : review.has(n));
    return inSection && inFilter;
  });
}

function statusFor(n) {
  if (known.has(n)) return "已掌握";
  if (review.has(n)) return "待复习";
  return "未标记";
}

function notify(message) {
  clearTimeout(toastTimer);
  $("toast").textContent = message;
  $("toast").classList.add("show");
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 1600);
}

function updateCounts() {
  $("allCount").textContent = cards.length;
  $("knownCount").textContent = known.size;
  $("reviewCount").textContent = review.size;
  $("progressText").textContent = `已掌握 ${known.size} 张`;
  $("progressBar").style.width = `${known.size / cards.length * 100}%`;
  document.querySelectorAll("[data-filter]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
  });
  const filterName = { all: "全部卡片", known: "已掌握卡片", review: "再复习卡片" }[filter];
  $("deckStatus").textContent = `${section === "all" ? "全部章节" : section} · ${filterName}`;
}

function render() {
  updateCounts();
  const visible = visibleCards();
  const hasCards = visible.length > 0;
  $("cardWrap").style.display = hasCards ? "block" : "none";
  $("controls").style.display = hasCards ? "flex" : "none";
  $("empty").style.display = hasCards ? "none" : "block";
  if (!hasCards) {
    $("counter").textContent = "本组 0 张";
    return;
  }
  pos = Math.min(Math.max(pos, 0), visible.length - 1);
  const n = visible[pos];
  const card = cards[n];
  $("counter").textContent = `第 ${String(pos + 1).padStart(2, "0")} / ${visible.length} 张`;
  $("question").textContent = card.q;
  $("answer").textContent = card.a;
  $("frontSource").textContent = card.s;
  $("backSource").textContent = card.s;
  $("frontImportance").textContent = `重要度 ${card.i}`;
  $("backImportance").textContent = `重要度 ${card.i}`;
  $("frontStatus").textContent = statusFor(n);
  $("flashcard").classList.toggle("is-flipped", flipped);
  $("flashcard").setAttribute("aria-label", `${flipped ? "答案" : "问题"}：${flipped ? card.a : card.q}。点击翻面`);
  $("front").setAttribute("aria-hidden", String(flipped));
  $("back").setAttribute("aria-hidden", String(!flipped));
  $("known").classList.toggle("active", known.has(n));
  $("review").classList.toggle("active", review.has(n));
  $("known").setAttribute("aria-pressed", String(known.has(n)));
  $("review").setAttribute("aria-pressed", String(review.has(n)));
  $("prev").disabled = visible.length <= 1;
  $("next").disabled = visible.length <= 1;
}

function flip() {
  if (!visibleCards().length) return;
  flipped = !flipped;
  render();
}

function move(direction) {
  const visible = visibleCards();
  if (visible.length <= 1) return;
  pos = (pos + direction + visible.length) % visible.length;
  flipped = false;
  render();
}

function mark(type) {
  const visible = visibleCards();
  if (!visible.length) return;
  const n = visible[pos];
  if (type === "known") {
    known.add(n);
    review.delete(n);
    notify("已标记为掌握");
  } else {
    review.add(n);
    known.delete(n);
    notify("已加入再复习");
  }
  save();
  const remaining = visibleCards();
  if (remaining.length) {
    pos = filter === "all" ? (pos + 1) % remaining.length : Math.min(pos, remaining.length - 1);
  }
  flipped = false;
  render();
}

document.querySelectorAll("[data-filter]").forEach(button => {
  button.addEventListener("click", () => {
    filter = button.dataset.filter;
    pos = 0;
    flipped = false;
    render();
  });
});

$("section").addEventListener("change", event => {
  section = event.target.value;
  pos = 0;
  flipped = false;
  render();
});
$("flashcard").addEventListener("click", flip);
$("flip").addEventListener("click", flip);
$("prev").addEventListener("click", () => move(-1));
$("next").addEventListener("click", () => move(1));
$("known").addEventListener("click", () => mark("known"));
$("review").addEventListener("click", () => mark("review"));
$("shuffle").addEventListener("click", () => {
  for (let n = order.length - 1; n > 0; n--) {
    const j = Math.floor(Math.random() * (n + 1));
    [order[n], order[j]] = [order[j], order[n]];
  }
  pos = 0;
  flipped = false;
  render();
  notify("卡片顺序已打乱");
});
$("reset").addEventListener("click", () => {
  if (!window.confirm("确定清空“已掌握”和“再复习”记录吗？")) return;
  known.clear();
  review.clear();
  save();
  filter = "all";
  section = "all";
  $("section").value = "all";
  pos = 0;
  flipped = false;
  render();
  notify("学习记录已重置");
});
$("showAll").addEventListener("click", () => {
  filter = "all";
  section = "all";
  $("section").value = "all";
  pos = 0;
  flipped = false;
  render();
});
$("flashcard").addEventListener("keydown", event => {
  if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
    flip();
  }
});
document.addEventListener("keydown", event => {
  if (["SELECT", "INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
  if (event.key === "ArrowRight") {
    event.preventDefault();
    move(1);
  }
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    move(-1);
  }
});

render();
