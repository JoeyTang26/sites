// App shell: library, import, analysis, difficulty picker, results.

import { SONGS, ERAS } from './songs.js';
import { store, loadSettings, saveSettings, loadScores, saveScore } from './storage.js';
import { decodeFile, decodeUrl, mixToMono, unlockAudio, audioContext } from './audio.js';
import { PlaySession } from './game/play.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const CHART_VERSION = 2;
const LS_CUSTOM = 'aot-rhythm:custom';

let settings = loadSettings();
let scores = loadScores();
let customSongs = loadCustom();
let allSongs = [];
const ready = new Map();
const remote = new Map();
const audioCache = new Map();
let session = null;
let lastPlay = null;
let jobSeq = 0;
let regenSalt = 0;

const pending = new Map();
const worker = new Worker(new URL('./analysis/worker.js', import.meta.url), { type: 'module' });
worker.onmessage = (e) => {
  const p = pending.get(e.data.id);
  if (!p) return;
  pending.delete(e.data.id);
  if (e.data.ok) p.resolve(e.data);
  else p.reject(new Error(e.data.error || 'analysis failed'));
};

// ── helpers ───────────────────────────────────────────────────
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return Math.abs(h) || 1;
}

function fmtTime(sec) {
  if (!sec || !isFinite(sec)) return '—';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function loadCustom() {
  try { return JSON.parse(localStorage.getItem(LS_CUSTOM) || '[]'); } catch { return []; }
}
function saveCustom() {
  localStorage.setItem(LS_CUSTOM, JSON.stringify(customSongs));
}

function buildAllSongs() {
  return [...SONGS, ...customSongs];
}

function showScreen(name) {
  for (const el of $$('.screen')) el.classList.toggle('active', el.id === `screen-${name}`);
}

function showModal(panel) {
  const m = $('#modal');
  m.classList.remove('hidden');
  m.scrollTop = 0;
  panel.scrollTop = 0;
}
function hideModal() { $('#modal').classList.add('hidden'); }

function showLoading(title, sub) {
  $('#loading-title').textContent = title || '分析音频…';
  $('#loading-sub').textContent = sub || '正在听节拍、鼓点和段落';
  $('#loading').classList.remove('hidden');
}
function hideLoading() { $('#loading').classList.add('hidden'); }

let toastTimer = 0;
function toast(msg) {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    Object.assign(el.style, {
      position: 'fixed', left: '50%', bottom: '36px', transform: 'translateX(-50%)',
      background: 'rgba(20,30,50,.96)', border: '1px solid rgba(120,200,255,.25)',
      color: '#dff3ff', padding: '10px 18px', borderRadius: '10px', zIndex: 99,
      fontSize: '13px', maxWidth: '80vw', textAlign: 'center',
    });
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .4s'; }, 2600);
}

function bestFor(songId) {
  const keys = ['EZ', 'HD', 'IN'];
  let best = 0;
  for (const k of keys) {
    const s = scores[`${songId}:${k}`];
    if (s && s.score > best) best = s.score;
  }
  return best;
}

function pickFile() {
  return new Promise((resolve) => {
    const input = $('#file-input');
    input.value = '';
    let done = false;
    const finish = (f) => {
      if (done) return;
      done = true;
      input.onchange = null;
      window.removeEventListener('focus', onFocus);
      resolve(f || null);
    };
    input.onchange = () => finish(input.files && input.files[0]);
    const onFocus = () => setTimeout(() => { if (!input.files || !input.files.length) finish(null); }, 500);
    window.addEventListener('focus', onFocus);
    input.click();
  });
}

// ── library ───────────────────────────────────────────────────
async function loadLibrary() {
  try {
    const res = await fetch('library.json', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    for (const [id, meta] of Object.entries(data.songs || {})) remote.set(id, meta);
  } catch { /* offline or not built yet */ }
}

function levelsOf(entry) {
  const out = {};
  for (const k of ['EZ', 'HD', 'IN']) out[k] = entry.charts[k].meta.level;
  return out;
}

function renderLibrary() {
  const grid = $('#grid');
  const eraOrder = ['DEMO', 'CUSTOM', 'S1', 'S2', 'S3', 'TFS', 'FINALE', 'MOVIE', 'INSERT', 'CHAR'];
  const frag = document.createDocumentFragment();
  for (const era of eraOrder) {
    const items = allSongs.filter((s) => s.era === era);
    if (!items.length) continue;
    const sec = document.createElement('section');
    const title = document.createElement('div');
    title.className = 'era-title';
    title.innerHTML = `<h3>${esc(ERAS[era] || '我的导入')}</h3><span>${items.length} 首</span><i></i>`;
    sec.appendChild(title);

    const cards = document.createElement('div');
    cards.className = 'cards';
    for (const song of items) {
      const meta = remote.get(song.id);
      const has = ready.has(song.id) || !!meta;
      const best = bestFor(song.id);
      const lv = ready.has(song.id) ? levelsOf(ready.get(song.id)) : meta ? meta.levels : null;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'card' + (has ? ' ready' : '');
      el.dataset.id = song.id;
      el.innerHTML = `
        <div class="title">${esc(song.title)}</div>
        <div class="cn">${esc(song.cn && song.cn !== '—' ? song.cn : '')}</div>
        ${lv ? `<div class="lvrow"><span>EZ ${lv.EZ}</span><span>HD ${lv.HD}</span><span>IN ${lv.IN}</span></div>` : ''}
        ${best ? `<div class="best">BEST ${String(best).padStart(7, '0')}</div>` : ''}
        <div class="meta">
          <span class="kind">${esc(song.kind)}</span>
          <span class="status">${has ? '已就绪' : song.demo ? '内置' : '导入音频'}</span>
        </div>`;
      el.addEventListener('click', () => openSong(song));
      cards.appendChild(el);
    }
    sec.appendChild(cards);
    frag.appendChild(sec);
  }
  grid.replaceChildren(frag);

  const total = allSongs.length;
  const doneCount = allSongs.filter((s) => ready.has(s.id) || remote.has(s.id)).length;
  $('#lib-stats').textContent = `曲目 ${total} · 已就绪 ${doneCount}`;
}

// ── audio + analysis ──────────────────────────────────────────
const pendingAudio = new Map();

function getAudioBuffer(song) {
  const cached = audioCache.get(song.id);
  if (cached) return Promise.resolve(cached);
  if (pendingAudio.has(song.id)) return pendingAudio.get(song.id);
  const p = loadAudioBuffer(song).finally(() => pendingAudio.delete(song.id));
  pendingAudio.set(song.id, p);
  return p;
}

async function loadAudioBuffer(song) {
  const cached = audioCache.get(song.id);
  if (cached) return cached;

  if (song.demo) {
    const buf = await decodeUrl(song.src);
    audioCache.set(song.id, buf);
    return buf;
  }

  const rec = await store.getFile(song.id);
  if (rec && rec.blob) {
    const buf = await decodeFile(rec.blob);
    audioCache.set(song.id, buf);
    return buf;
  }

  const meta = remote.get(song.id);
  if (meta && meta.audio) {
    const buf = await decodeUrl(meta.audio);
    audioCache.set(song.id, buf);
    return buf;
  }

  const file = await pickFile();
  if (!file) return null;
  const buf = await decodeFile(file).catch(() => null);
  if (!buf) { toast('这个文件解码失败，换一个 mp3 / m4a / wav 试试'); return null; }
  audioCache.set(song.id, buf);
  await store.putFile(song.id, file, file.name).catch(() => {});
  return buf;
}

function analyzeBuffer(buffer, song, salt = 0) {
  const mono = mixToMono(buffer);
  const id = ++jobSeq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker.postMessage(
      {
        id,
        pcm: mono,
        sampleRate: buffer.sampleRate,
        seed: hash(song.id + ':' + song.title) + salt * 7919,
        title: song.title,
        artist: song.artist,
      },
      [mono.buffer]
    );
  });
}

async function ensureReady(song, opts = {}) {
  if (ready.has(song.id)) return ready.get(song.id);

  if (!opts.force && song.demo) {
    try {
      const res = await fetch('charts/demo.json', { cache: 'force-cache' });
      if (res.ok) {
        const data = await res.json();
        if (data.version === CHART_VERSION && data.charts) {
          const entry = {
            charts: data.charts,
            info: { ...data.info, onsetCount: data.info.onsets, source: 'offline' },
          };
          ready.set(song.id, entry);
          return entry;
        }
      }
    } catch { /* fall back to local analysis */ }
  }

  if (!opts.force && remote.has(song.id)) {
    showLoading('加载谱面…', `${song.title} · 已离线生成`);
    try {
      const res = await fetch(`charts/${song.id}.json`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.version === CHART_VERSION && data.charts) {
          const entry = {
            charts: data.charts,
            info: { ...data.info, onsetCount: data.info.onsetCount ?? data.info.onsets, source: 'offline' },
          };
          ready.set(song.id, entry);
          return entry;
        }
      }
    } catch { /* fall back to analysing in the browser */ } finally {
      hideLoading();
    }
  }

  const buffer = await getAudioBuffer(song);
  if (!buffer) return null;
  showLoading('分析音频…', `${song.title} · 正在听节拍、鼓点和段落`);
  try {
    const res = await analyzeBuffer(buffer, song, opts.salt || 0);
    const entry = { charts: res.charts, info: res.info };
    ready.set(song.id, entry);
    store.putCharts(song.id, { version: CHART_VERSION, ...entry }).catch(() => {});
    return entry;
  } finally {
    hideLoading();
  }
}

function askForAudio(song) {
  return new Promise((resolve) => {
    const panel = $('#modal-panel');
    panel.innerHTML = `
      <h2>选择音频文件</h2>
      <p class="muted">《${esc(song.title)}》还没有绑定音频。请选择你本地的 mp3 / m4a / wav 文件；
      分析全程在当前浏览器内完成，文件不会上传。</p>
      <div class="row"><button class="primary" id="pick-yes" type="button">选择文件</button>
        <button class="ghost" id="pick-no" type="button">取消</button></div>`;
    showModal(panel);
    panel.querySelector('#pick-yes').onclick = () => { hideModal(); resolve(true); };
    panel.querySelector('#pick-no').onclick = () => { hideModal(); resolve(false); };
    $('#modal').onclick = (e) => { if (e.target.id === 'modal') { hideModal(); resolve(false); } };
  });
}

async function openSong(song) {
  if (session) return;
  if (!song.demo && !audioCache.has(song.id) && !remote.has(song.id)) {
    const rec = await store.getFile(song.id).catch(() => null);
    if (!rec) {
      const ok = await askForAudio(song);
      if (!ok) return;
    }
  }
  const prebuilt = song.demo || remote.has(song.id) || ready.has(song.id);
  if (!prebuilt) {
    showLoading('读取音频…', `${song.title} · 第一次加载会慢一点，之后走缓存`);
    try {
      const buffer = await getAudioBuffer(song);
      if (!buffer) { hideLoading(); return; }
    } catch (err) {
      hideLoading();
      toast('音频加载失败：' + (err.message || err));
      return;
    }
  }
  const entry = await ensureReady(song).catch((err) => {
    console.error(err);
    toast('分析失败：' + (err.message || err));
    return null;
  });
  hideLoading();
  if (!entry) return;
  if (!audioCache.has(song.id)) getAudioBuffer(song).catch(() => {});
  renderLibrary();
  openDifficulty(song, entry);
}

// ── difficulty picker ─────────────────────────────────────────
function openDifficulty(song, entry) {
  const panel = $('#modal-panel');
  const info = entry.info || {};
  const cards = ['EZ', 'HD', 'IN'].map((k) => {
    const ch = entry.charts[k];
    const best = scores[`${song.id}:${k}`];
    return `<button class="diff-btn ${k.toLowerCase()}" data-diff="${k}" type="button">
      <b>${k}</b>
      <span class="lv">Lv.${ch.meta.level}</span>
      <small>${ch.notes.length} notes${best ? ` · best ${best.score}` : ''}</small>
    </button>`;
  }).join('');

  panel.innerHTML = `
    <h2>${esc(song.title)}</h2>
    <p class="muted">${esc(song.cn && song.cn !== '—' ? song.cn : '')} ${esc(song.artist)}</p>
    <div class="meta-line">
      <span>BPM <b>${info.bpm ? info.bpm.toFixed(1) : '—'}</b></span>
      <span>时长 <b>${fmtTime(info.duration)}</b></span>
      <span>鼓点 <b>${info.onsetCount ?? '—'}</b></span>
      <span>${info.source === 'offline' ? '谱面 <b>离线生成</b>' : `分析 <b>${info.ms ?? 0} ms</b>`}</span>
    </div>
    <div class="diff-grid">${cards}</div>
    <label class="check"><input type="checkbox" id="opt-auto" ${settings.autoplay ? 'checked' : ''} />
      <span>AUTO 演示（自动全 PERFECT，可先看谱）</span></label>
    <div class="row"><button class="ghost" id="opt-regen" type="button">换个谱面</button>
      <button class="ghost" id="opt-cancel" type="button">关闭</button></div>
  `;
  showModal(panel);

  panel.querySelector('#opt-cancel').onclick = hideModal;
  panel.querySelector('#opt-regen').onclick = async () => {
    ready.delete(song.id);
    store.putCharts(song.id, null).catch(() => {});
    hideModal();
    const fresh = await ensureReady(song, { salt: ++regenSalt, force: true });
    if (fresh) { renderLibrary(); openDifficulty(song, fresh); }
  };

  for (const btn of panel.querySelectorAll('[data-diff]')) {
    btn.onclick = () => {
      const diff = btn.dataset.diff;
      settings.autoplay = panel.querySelector('#opt-auto').checked;
      saveSettings(settings);
      hideModal();
      startPlay(song, entry.charts[diff]);
    };
  }
}

// ── play + result ─────────────────────────────────────────────
async function startPlay(song, chart) {
  let buffer = audioCache.get(song.id);
  if (!buffer) {
    showLoading('准备音频…', song.title);
    buffer = await getAudioBuffer(song).catch(() => null);
    hideLoading();
  }
  if (!buffer) { toast('音频还没下载好，稍后再试'); return; }
  if (session) { session.destroy(); session = null; }
  lastPlay = { song, chart };
  showScreen('play');
  session = new PlaySession({
    song,
    chart,
    buffer,
    settings,
    onFinish: showResult,
    onQuit: () => { session = null; backToLibrary(); },
  });
  session.start();
}

function backToLibrary() {
  if (session) { session.destroy(); session = null; }
  showScreen('library');
  renderLibrary();
}

function showResult(r) {
  const { song, chart, stats, score, accuracy, rank } = r;
  showScreen('result');
  const rankEl = $('#res-rank');
  rankEl.textContent = rank;
  rankEl.className = 'rank ' + (
    rank === 'φ' ? 'phi' : rank === 'V' ? 'v' : rank === 'S' ? 's' :
    rank === 'A' ? 'a' : rank === 'B' ? 'b' : rank === 'C' ? 'c' : 'f'
  );
  $('#res-title').textContent = song.title;
  $('#res-sub').textContent = song.artist;
  $('#res-score').textContent = String(score).padStart(7, '0');
  $('#res-diff').textContent = `${chart.meta.difficulty} Lv.${chart.meta.level}`;
  $('#res-perfect').textContent = stats.perfect;
  $('#res-good').textContent = stats.good;
  $('#res-bad').textContent = stats.bad;
  $('#res-miss').textContent = stats.miss;
  $('#res-combo').textContent = stats.maxCombo;
  $('#res-acc').textContent = (accuracy * 100).toFixed(2) + '%';

  const fc = stats.miss === 0 && stats.bad === 0;
  $('#res-fc').classList.toggle('hidden', !fc);

  const prev = scores[`${song.id}:${chart.meta.difficulty}`];
  const isBest = !prev || score > prev.score;
  $('#res-best').classList.toggle('hidden', !isBest);
  scores = loadScores();
  saveScore(song.id, chart.meta.difficulty, {
    score, rank, accuracy, at: Date.now(),
  });
  scores = loadScores();

  if (session) { session.destroy(); session = null; }
  renderLibrary();
}

// ── settings + calibration ────────────────────────────────────
function openSettings() {
  const panel = $('#modal-panel');
  panel.innerHTML = `
    <h2>设置</h2>
    <p class="muted">延迟校准能让判定更跟手，蓝牙耳机尤其需要。</p>
    <label class="field"><span>判定延迟 <b id="set-off-v">${settings.offsetMs} ms</b></span>
      <input type="range" id="set-off" min="-200" max="200" step="5" value="${settings.offsetMs}" /></label>
    <label class="field"><span>音量 <b id="set-vol-v">${Math.round(settings.volume * 100)}%</b></span>
      <input type="range" id="set-vol" min="0" max="100" step="1" value="${Math.round(settings.volume * 100)}" /></label>
    <label class="check"><input type="checkbox" id="set-auto" ${settings.autoplay ? 'checked' : ''} />
      <span>默认 AUTO 演示</span></label>
    <div class="row">
      <button class="ghost" id="btn-calib" type="button">延迟校准</button>
      <button class="ghost" id="btn-clear" type="button">清空导入</button>
      <button class="primary" id="btn-close-set" type="button">完成</button>
    </div>`;
  showModal(panel);

  const off = panel.querySelector('#set-off');
  off.oninput = () => {
    settings.offsetMs = Number(off.value);
    panel.querySelector('#set-off-v').textContent = settings.offsetMs + ' ms';
    saveSettings(settings);
  };
  const vol = panel.querySelector('#set-vol');
  vol.oninput = () => {
    settings.volume = Number(vol.value) / 100;
    panel.querySelector('#set-vol-v').textContent = vol.value + '%';
    saveSettings(settings);
  };
  panel.querySelector('#set-auto').onchange = (e) => {
    settings.autoplay = e.target.checked;
    saveSettings(settings);
  };
  panel.querySelector('#btn-calib').onclick = openCalibration;
  panel.querySelector('#btn-close-set').onclick = hideModal;
  panel.querySelector('#btn-clear').onclick = async () => {
    if (!confirm('清空所有已导入的音频和生成的谱面？')) return;
    await store.clearAll().catch(() => {});
    customSongs = [];
    saveCustom();
    allSongs = buildAllSongs();
    ready.clear();
    audioCache.clear();
    hideModal();
    renderLibrary();
    toast('已清空');
  };
}

function openCalibration() {
  const panel = $('#modal-panel');
  panel.innerHTML = `
    <h2>延迟校准</h2>
    <p class="muted">跟着"嗒"声，在这个区域点击 8 次。</p>
    <div id="tap-zone" style="margin:16px 0;height:200px;border-radius:14px;border:1px dashed rgba(120,200,255,.35);
      display:grid;place-items:center;color:#8fc8e8;font-size:13px;letter-spacing:.1em;user-select:none;">
      点击这里
    </div>
    <p class="mono" id="calib-info" style="color:#7f9ab8;font-size:12.5px;">等待第一声…</p>
    <div class="row"><button class="ghost" id="btn-calib-cancel" type="button">取消</button></div>`;
  showModal(panel);

  const ctx = audioContext();
  const t0 = ctx.currentTime + 0.9;
  const interval = 0.5;
  const clicks = Array.from({ length: 8 }, (_, i) => t0 + i * interval);
  const taps = [];
  let finished = false;

  for (const at of clicks) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.value = 1180;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.35, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    osc.connect(g).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.08);
  }

  const zone = panel.querySelector('#tap-zone');
  const info = panel.querySelector('#calib-info');
  const finish = () => {
    if (finished) return;
    finished = true;
    const deltas = taps
      .map((tp) => {
        let best = null;
        for (const c of clicks) {
          const d = tp - c;
          if (best === null || Math.abs(d) < Math.abs(best)) best = d;
        }
        return best;
      })
      .filter((d) => d !== null && Math.abs(d) < 0.28)
      .sort((a, b) => a - b);
    if (deltas.length < 4) {
      info.textContent = '有效点击太少，再校准一次吧。';
      return;
    }
    const med = deltas[Math.floor(deltas.length / 2)];
    settings.offsetMs = Math.max(-200, Math.min(200, Math.round(-med * 1000 / 5) * 5));
    saveSettings(settings);
    info.textContent = `测得偏移 ${Math.round(med * 1000)} ms → 判定延迟设为 ${settings.offsetMs} ms`;
    setTimeout(() => { if (!document.hidden) openSettings(); }, 1400);
  };

  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    taps.push(ctx.currentTime);
    info.textContent = `已点击 ${taps.length} / 8`;
    if (taps.length >= 8) finish();
  });

  setTimeout(finish, (t0 + 8 * interval - ctx.currentTime + 0.15) * 1000);
  panel.querySelector('#btn-calib-cancel').onclick = openSettings;
}

function warmDemo() {
  const demo = allSongs.find((s) => s.id === 'demo');
  if (!demo) return;
  const run = () => { getAudioBuffer(demo).catch(() => {}); };
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 1500 });
  else setTimeout(run, 800);
}

// ── boot ──────────────────────────────────────────────────────
function wireChrome() {
  $('#btn-settings').onclick = openSettings;
  $('#btn-import').onclick = importSong;

  $('#btn-pause').onclick = () => session && session.setPaused(true);
  $('#btn-resume').onclick = () => session && session.setPaused(false);
  $('#btn-quit').onclick = () => session && session.quit();
  $('#btn-rotate-back').onclick = () => session && session.quit();
  $('#btn-restart').onclick = () => { if (session) session = session.restart(); };

  const off = $('#pause-offset');
  const offV = $('#pause-offset-v');
  off.value = settings.offsetMs;
  offV.textContent = `${settings.offsetMs} ms`;
  off.oninput = () => {
    settings.offsetMs = Number(off.value);
    offV.textContent = `${settings.offsetMs} ms`;
    saveSettings(settings);
    if (session) session.setOffset(settings.offsetMs);
  };
  $('#pause-auto').onchange = (e) => {
    settings.autoplay = e.target.checked;
    saveSettings(settings);
    if (session) session.setAutoplay(settings.autoplay);
  };

  $('#btn-back').onclick = backToLibrary;
  $('#btn-again').onclick = () => {
    if (!lastPlay) return backToLibrary();
    showScreen('play');
    if (session) { session.destroy(); session = null; }
    session = new PlaySession({
      song: lastPlay.song,
      chart: lastPlay.chart,
      buffer: audioCache.get(lastPlay.song.id),
      settings,
      onFinish: showResult,
      onQuit: () => { session = null; backToLibrary(); },
    });
    session.start();
  };

  $('#modal').addEventListener('click', (e) => {
    if (e.target.id === 'modal') hideModal();
  });
}

async function importSong() {
  const file = await pickFile();
  if (!file) return;
  await unlockAudio();
  const id = 'custom-' + hash(`${file.name}:${file.size}:${file.lastModified}`);
  let song = allSongs.find((s) => s.id === id);
  if (!song) {
    song = {
      id,
      title: file.name.replace(/\.[^.]+$/, ''),
      cn: '本地导入',
      artist: '本地音频',
      era: 'CUSTOM',
      kind: 'IMPORT',
      demo: false,
    };
    customSongs.unshift(song);
    saveCustom();
    allSongs = buildAllSongs();
  }
  showLoading('读取音频…', file.name);
  try {
    const buffer = await decodeFile(file);
    audioCache.set(id, buffer);
    await store.putFile(id, file, file.name).catch(() => {});
    hideLoading();
    renderLibrary();
    await openSong(song);
  } catch (err) {
    hideLoading();
    toast('这个文件解码失败：' + (err.message || err));
  }
}

async function restoreCaches() {
  try {
    for (const song of allSongs) {
      const rec = await store.getCharts(song.id).catch(() => null);
      if (rec && rec.charts && rec.version === CHART_VERSION) {
        ready.set(song.id, { charts: rec.charts, info: rec.info });
      }
    }
  } catch { /* ignore */ }
  renderLibrary();
}

async function boot() {
  allSongs = buildAllSongs();
  wireChrome();
  renderLibrary();
  await loadLibrary();
  renderLibrary();
  await unlockAudio().catch(() => {});
  await restoreCaches();
  warmDemo();
}

// debug hook used by the headless test harness
window.__AOT = {
  songs: () => allSongs,
  ready: () => ready,
  ensureReady,
  openSong,
  startPlay,
  settings,
  getSession: () => session,
};

boot();
