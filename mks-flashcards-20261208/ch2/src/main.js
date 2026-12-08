import { cards } from './cards.js';

const STORAGE_KEY = 'practice-and-knowledge-flashcards-v1';
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const state = {
  section: '全部',
  onlyUnmastered: false,
  shuffled: false,
  order: cards.map(card => card.id),
  index: 0,
  flipped: false,
  mastered: loadProgress()
};

const el = {
  sectionNav: document.querySelector('#sectionNav'),
  unmasteredButton: document.querySelector('#unmasteredButton'),
  shuffleButton: document.querySelector('#shuffleButton'),
  shuffleLabel: document.querySelector('#shuffleLabel'),
  resetButton: document.querySelector('#resetButton'),
  studyContent: document.querySelector('#studyContent'),
  emptyState: document.querySelector('#emptyState'),
  showAllButton: document.querySelector('#showAllButton'),
  emptyResetButton: document.querySelector('#emptyResetButton'),
  positionLabel: document.querySelector('#positionLabel'),
  positionFill: document.querySelector('#positionFill'),
  cardTag: document.querySelector('#cardTag'),
  flashcard: document.querySelector('#flashcard'),
  cardFront: document.querySelector('#cardFront'),
  cardBack: document.querySelector('#cardBack'),
  questionText: document.querySelector('#questionText'),
  answerText: document.querySelector('#answerText'),
  frontIndex: document.querySelector('#frontIndex'),
  backIndex: document.querySelector('#backIndex'),
  frontMasteredBadge: document.querySelector('#frontMasteredBadge'),
  backMasteredBadge: document.querySelector('#backMasteredBadge'),
  prevButton: document.querySelector('#prevButton'),
  nextButton: document.querySelector('#nextButton'),
  masterButton: document.querySelector('#masterButton'),
  masterLabel: document.querySelector('#masterLabel'),
  sideProgressText: document.querySelector('#sideProgressText'),
  masteryFill: document.querySelector('#masteryFill'),
  toast: document.querySelector('#toast')
};

let toastTimer;

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(saved)) return new Set();
    const validIds = new Set(cards.map(card => card.id));
    return new Set(saved.filter(id => validIds.has(id)));
  } catch {
    return new Set();
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.mastered]));
  } catch {
    showToast('浏览器未允许保存进度，本次学习仍可继续');
  }
}

function getVisibleCards() {
  const byId = new Map(cards.map(card => [card.id, card]));
  const ordered = state.shuffled ? state.order.map(id => byId.get(id)) : cards;
  return ordered.filter(card => {
    const inSection = state.section === '全部' || card.section === state.section;
    const matchesMastery = !state.onlyUnmastered || !state.mastered.has(card.id);
    return inSection && matchesMastery;
  });
}

function shortSection(section) {
  return section.split('　')[0];
}

function render() {
  const visible = getVisibleCards();
  const isEmpty = visible.length === 0;
  el.studyContent.hidden = isEmpty;
  el.emptyState.classList.toggle('visible', isEmpty);
  updateOverallProgress();

  if (isEmpty) return;

  state.index = Math.max(0, Math.min(state.index, visible.length - 1));
  const card = visible[state.index];
  const isMastered = state.mastered.has(card.id);
  const number = String(card.id).padStart(2, '0');

  el.positionLabel.textContent = `第 ${String(state.index + 1).padStart(2, '0')} / ${String(visible.length).padStart(2, '0')} 张`;
  el.positionFill.style.width = `${((state.index + 1) / visible.length) * 100}%`;
  el.cardTag.textContent = card.tag ? `${shortSection(card.section)} · ${card.tag}` : shortSection(card.section);
  el.questionText.textContent = card.q;
  el.answerText.textContent = card.a;
  el.frontIndex.textContent = number;
  el.backIndex.textContent = number;
  el.flashcard.classList.toggle('is-flipped', state.flipped);
  el.flashcard.setAttribute('aria-pressed', String(state.flipped));
  el.flashcard.setAttribute('aria-label', state.flipped ? `第${card.id}张答案，点击返回问题` : `第${card.id}张问题，点击显示答案`);
  el.cardFront.setAttribute('aria-hidden', String(state.flipped));
  el.cardBack.setAttribute('aria-hidden', String(!state.flipped));
  el.frontMasteredBadge.classList.toggle('visible', isMastered);
  el.backMasteredBadge.classList.toggle('visible', isMastered);
  el.prevButton.disabled = state.index === 0;
  el.nextButton.disabled = state.index === visible.length - 1;
  el.masterButton.setAttribute('aria-pressed', String(isMastered));
  el.masterLabel.textContent = isMastered ? '已掌握 · 点击撤销' : '标记为已掌握';

  document.querySelector('.question-wrap').scrollTop = 0;
  document.querySelector('.answer-wrap').scrollTop = 0;
}

function updateOverallProgress() {
  const count = state.mastered.size;
  el.sideProgressText.textContent = `${count} / ${cards.length}`;
  el.masteryFill.style.width = `${(count / cards.length) * 100}%`;
  el.unmasteredButton.setAttribute('aria-pressed', String(state.onlyUnmastered));
  el.shuffleButton.setAttribute('aria-pressed', String(state.shuffled));
  el.shuffleLabel.textContent = state.shuffled ? '恢复顺序' : '随机顺序';
}

function animateCard() {
  if (reduceMotion.matches) return;
  el.flashcard.animate(
    [
      { opacity: 0.35, transform: 'translateY(8px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ],
    { duration: 180, easing: 'cubic-bezier(.16,1,.3,1)' }
  );
}

function goToCard(nextIndex) {
  const visible = getVisibleCards();
  if (nextIndex < 0 || nextIndex >= visible.length) return;
  state.index = nextIndex;
  state.flipped = false;
  render();
  animateCard();
}

function toggleMastered() {
  const visible = getVisibleCards();
  const card = visible[state.index];
  if (!card) return;

  if (state.mastered.has(card.id)) {
    state.mastered.delete(card.id);
    showToast(`第 ${card.id} 张已移回未掌握`);
  } else {
    state.mastered.add(card.id);
    showToast(`第 ${card.id} 张已标记为掌握`);
    if (state.onlyUnmastered) state.flipped = false;
  }
  saveProgress();
  render();
}

function resetProgress() {
  if (state.mastered.size === 0) {
    showToast('当前没有需要重置的进度');
    return;
  }
  if (!window.confirm('确定清空全部已掌握标记吗？卡片内容不会改变。')) return;
  state.mastered.clear();
  state.index = 0;
  state.flipped = false;
  saveProgress();
  render();
  showToast('学习进度已重置');
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  el.toast.textContent = message;
  el.toast.classList.add('visible');
  toastTimer = window.setTimeout(() => el.toast.classList.remove('visible'), 2200);
}

el.sectionNav.addEventListener('click', event => {
  const button = event.target.closest('[data-section]');
  if (!button) return;
  state.section = button.dataset.section;
  state.index = 0;
  state.flipped = false;
  el.sectionNav.querySelectorAll('[data-section]').forEach(item => {
    item.setAttribute('aria-pressed', String(item === button));
  });
  render();
  animateCard();
});

el.flashcard.addEventListener('click', () => {
  state.flipped = !state.flipped;
  render();
});

el.prevButton.addEventListener('click', () => goToCard(state.index - 1));
el.nextButton.addEventListener('click', () => goToCard(state.index + 1));
el.masterButton.addEventListener('click', toggleMastered);

el.unmasteredButton.addEventListener('click', () => {
  state.onlyUnmastered = !state.onlyUnmastered;
  state.index = 0;
  state.flipped = false;
  render();
  showToast(state.onlyUnmastered ? '正在只看未掌握卡片' : '已显示全部卡片');
});

el.shuffleButton.addEventListener('click', () => {
  const visible = getVisibleCards();
  const currentId = visible[state.index]?.id;
  state.shuffled = !state.shuffled;
  if (state.shuffled) {
    state.order = cards.map(card => card.id);
    for (let i = state.order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.order[i], state.order[j]] = [state.order[j], state.order[i]];
    }
  }
  state.flipped = false;
  const newVisible = getVisibleCards();
  const preservedIndex = newVisible.findIndex(card => card.id === currentId);
  state.index = preservedIndex >= 0 ? preservedIndex : 0;
  render();
  animateCard();
  showToast(state.shuffled ? '已切换为随机顺序' : '已恢复教材顺序');
});

el.resetButton.addEventListener('click', resetProgress);
el.emptyResetButton.addEventListener('click', resetProgress);
el.showAllButton.addEventListener('click', () => {
  state.onlyUnmastered = false;
  state.index = 0;
  state.flipped = false;
  render();
});

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;

  if (event.key === 'ArrowRight') {
    event.preventDefault();
    goToCard(state.index + 1);
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    goToCard(state.index - 1);
  } else if (event.key.toLowerCase() === 'm') {
    event.preventDefault();
    toggleMastered();
  } else if (event.code === 'Space' && target.tagName !== 'BUTTON' && getVisibleCards().length) {
    event.preventDefault();
    state.flipped = !state.flipped;
    render();
  }
});

render();
