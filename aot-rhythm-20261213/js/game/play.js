// Play screen controller: audio transport + loop + input wiring.

import { Game } from './engine.js';
import { Renderer } from './render.js';
import { Transport, audioContext, unlockAudio } from '../audio.js';

const LEAD_IN = 2.4;

export class PlaySession {
  constructor({ song, chart, buffer, settings, onFinish, onQuit }) {
    this.song = song;
    this.chart = chart;
    this.buffer = buffer;
    this.settings = settings;
    this.onFinish = onFinish;
    this.onQuit = onQuit;
    this.canvas = document.getElementById('game');
    this.renderer = new Renderer(this.canvas);
    this.game = new Game(chart, { autoplay: !!settings.autoplay });
    this.transport = new Transport();
    this.offsetSec = (settings.offsetMs || 0) / 1000;
    this.dead = false;
    this.paused = false;
    this.finished = false;
    this.raf = 0;
    this.bind();
  }

  time() {
    return this.transport.position() + this.offsetSec;
  }

  async requestWakeLock() {
    try {
      if ('wakeLock' in navigator) {
        this.wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch { /* not supported or denied */ }
  }

  isPortrait() {
    return window.innerHeight > window.innerWidth && window.innerWidth < 820;
  }

  async start() {
    await unlockAudio();
    if (this.isPortrait()) {
      // do not start blindly: wait until the phone is turned sideways
      this.waitingRotate = true;
      return;
    }
    this.begin();
  }

  begin() {
    if (this.dead || this.finished || this.transport.playing) return;
    this.requestWakeLock();
    const ctx = audioContext();
    this.transport.play(this.buffer, {
      when: ctx.currentTime + LEAD_IN,
      gain: this.settings.volume ?? 0.85,
    });
    this.loop();
  }

  bind() {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    this.onDown = (e) => {
      if (this.paused || this.finished) return;
      e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      const [x, y] = this.renderer.toWorld(e.clientX, e.clientY);
      this.game.down(e.pointerId, x, y, this.time());
    };
    this.onMove = (e) => {
      if (this.paused || this.finished) return;
      if (e.buttons === 0 && e.pointerType === 'mouse') return;
      const [x, y] = this.renderer.toWorld(e.clientX, e.clientY);
      this.game.move(e.pointerId, x, y);
    };
    this.onUp = (e) => {
      this.game.up(e.pointerId);
    };
    c.addEventListener('pointerdown', this.onDown);
    c.addEventListener('pointermove', this.onMove);
    c.addEventListener('pointerup', this.onUp);
    c.addEventListener('pointercancel', this.onUp);
    window.addEventListener('resize', this.onResize = () => {
      this.renderer.resize();
      const portrait = this.isPortrait();
      if (this.waitingRotate && !portrait) {
        this.waitingRotate = false;
        this.begin();
        return;
      }
      if (portrait && !this.paused && !this.finished && this.transport.playing) this.setPaused(true);
    });
    this.onKey = (e) => {
      if (e.key === 'Escape') this.togglePause();
    };
    window.addEventListener('keydown', this.onKey);
    this.onVis = () => {
      if (document.hidden && !this.paused && !this.finished) this.setPaused(true);
    };
    document.addEventListener('visibilitychange', this.onVis);
  }

  unbind() {
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKey);
    document.removeEventListener('visibilitychange', this.onVis);
  }

  togglePause() {
    this.setPaused(!this.paused);
  }

  setPaused(v) {
    if (this.finished || this.dead) return;
    const ctx = audioContext();
    this.paused = v;
    document.getElementById('pause-overlay').classList.toggle('hidden', !v);
    document.getElementById('pause-song').textContent =
      `${this.chart.meta.title} · ${this.chart.meta.difficulty} Lv${this.chart.meta.level}`;
    document.getElementById('pause-auto').checked = !!this.game.autoplay;
    const off = document.getElementById('pause-offset');
    off.value = this.settings.offsetMs || 0;
    document.getElementById('pause-offset-v').textContent = `${this.settings.offsetMs || 0} ms`;
    if (v) ctx.suspend(); else ctx.resume();
  }

  setAutoplay(v) {
    this.game.autoplay = !!v;
  }

  setOffset(ms) {
    this.settings.offsetMs = ms;
    this.offsetSec = ms / 1000;
  }

  loop() {
    if (this.dead) return;
    const t = this.time();
    if (!this.paused && !this.finished) {
      this.game.update(t);
      this.updateCountdown(t);
      if (t > (this.chart.meta.duration || 0) + 1.4 || t > (this.buffer.duration || 0) + 1.2) {
        this.finish();
        return;
      }
    }
    this.renderer.render({
      game: this.game,
      t,
      chart: this.chart,
      bpm: this.chart.meta.bpm,
    });
    this.raf = requestAnimationFrame(() => this.loop());
  }

  updateCountdown(t) {
    const el = document.getElementById('countdown');
    if (t < 0) {
      el.classList.add('show');
      const n = Math.ceil(-t / (LEAD_IN / 3));
      el.textContent = n > 0 ? String(Math.min(3, n)) : 'GO';
    } else if (t < 0.35) {
      el.classList.add('show');
      el.textContent = 'GO';
    } else {
      el.classList.remove('show');
    }
  }

  finish() {
    if (this.finished) return;
    this.finished = true;
    document.getElementById('countdown').classList.remove('show');
    const result = {
      song: this.song,
      chart: this.chart,
      stats: { ...this.game.stats },
      score: this.game.score(),
      accuracy: this.game.accuracy(),
      rank: this.game.rank(),
    };
    this.transport.stop();
    window.setTimeout(() => {
      if (!this.dead) this.onFinish(result);
    }, 420);
  }

  restart() {
    const { song, chart, buffer, settings, onFinish, onQuit } = this;
    this.destroy();
    const next = new PlaySession({ song, chart, buffer, settings, onFinish, onQuit });
    next.start();
    return next;
  }

  destroy() {
    this.dead = true;
    if (this.wakeLock) { try { this.wakeLock.release(); } catch { /* ignore */ } this.wakeLock = null; }
    cancelAnimationFrame(this.raf);
    this.transport.stop();
    this.unbind();
    const ctx = audioContext();
    if (ctx.state === 'suspended') ctx.resume();
    document.getElementById('countdown').classList.remove('show');
    document.getElementById('pause-overlay').classList.add('hidden');
  }

  quit() {
    this.destroy();
    this.onQuit && this.onQuit();
  }
}
