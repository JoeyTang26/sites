// Game state: input, judgment, scoring. No DOM, no drawing.

import { notePos, APPROACH_DIST } from './chart.js';

export const PERFECT = 0.08;
export const GOOD = 0.16;
export const BAD = 0.2;
export const HIT_RADIUS = 66;
export const HOLD_RADIUS = 96;
export const DRAG_WINDOW = 0.13;

export class Game {
  constructor(chart, opts = {}) {
    this.chart = chart;
    this.lines = chart.lines;
    this.approach = (chart.meta && chart.meta.approach) || 1.1;
    this.notes = chart.notes.map((n, i) => ({
      ...n,
      i,
      state: 'idle',      // idle | holding | done
      result: null,
      pointer: null,
      headDelta: 0,
      holding: 0,
    }));
    this.pointers = new Map();
    this.autoplay = !!opts.autoplay;
    this.stats = { perfect: 0, good: 0, bad: 0, miss: 0, combo: 0, maxCombo: 0 };
    this.total = this.notes.length || 1;
    this.finished = false;
    this.effects = [];
    this.lastJudge = null;
  }

  visual(n, t) {
    return notePos(this.lines, n, t, this.approach);
  }

  // ── input ────────────────────────────────────────────────────
  down(id, x, y, t) {
    this.pointers.set(id, { x, y });
    if (this.autoplay) return;
    let best = null;
    let bestScore = Infinity;
    for (const n of this.notes) {
      if (n.state !== 'idle') continue;
      if (n.type === 'drag') continue;
      const dt = Math.abs(n.t - t);
      if (dt > BAD) continue;
      const [nx, ny] = this.visual(n, t);
      const d = Math.hypot(nx - x, ny - y);
      if (d > HIT_RADIUS) continue;
      const score = dt * 2 + d / 600;
      if (score < bestScore) { bestScore = score; best = n; }
    }
    if (!best) return;
    if (best.type === 'hold') {
      best.state = 'holding';
      best.pointer = id;
      best.headDelta = t - best.t;
      best.holding = 0;
      this.pushEffect(best, 'holdstart');
    } else {
      this.judge(best, t - best.t);
    }
  }

  move(id, x, y) {
    const p = this.pointers.get(id);
    if (p) { p.x = x; p.y = y; } else this.pointers.set(id, { x, y });
  }

  up(id) {
    this.pointers.delete(id);
    for (const n of this.notes) {
      if (n.state === 'holding' && n.pointer === id) this.breakHold(n);
    }
  }

  breakHold(n) {
    const progress = n.dur > 0 ? (n.holding / n.dur) : 1;
    this.apply(n, progress > 0.72 ? 'good' : 'miss');
  }

  // ── judgment ─────────────────────────────────────────────────
  judge(n, delta) {
    const a = Math.abs(delta);
    const result = a <= PERFECT ? 'perfect' : a <= GOOD ? 'good' : a <= BAD ? 'bad' : 'miss';
    this.apply(n, result);
  }

  apply(n, result) {
    if (n.state === 'done') return;
    n.state = 'done';
    n.result = result;
    this.stats[result]++;
    if (result === 'bad' || result === 'miss') {
      this.stats.combo = 0;
    } else {
      this.stats.combo++;
      if (this.stats.combo > this.stats.maxCombo) this.stats.maxCombo = this.stats.combo;
    }
    this.lastJudge = { result, at: n.t, note: n };
    this.pushEffect(n, result);
  }

  pushEffect(n, kind) {
    const [x, y] = this.visual(n, n.t);
    this.effects.push({ x, y, kind, born: n.t, life: 0.45 });
    if (this.effects.length > 160) this.effects.shift();
  }

  // ── per-frame ────────────────────────────────────────────────
  update(t) {
    for (const n of this.notes) {
      if (n.state === 'done') continue;

      if (n.state === 'holding') {
        n.holding = Math.min(n.dur, Math.max(0, t - n.t));
        const p = this.pointers.get(n.pointer);
        const [nx, ny] = this.visual(n, t);
        const inside = p && Math.hypot(p.x - nx, p.y - ny) <= HOLD_RADIUS;
        if (!inside && !this.autoplay) { this.breakHold(n); continue; }
        if (t >= n.t + n.dur) {
          const a = Math.abs(n.headDelta);
          this.apply(n, a <= PERFECT ? 'perfect' : a <= GOOD ? 'good' : 'bad');
        }
        continue;
      }

      if (n.type === 'drag') {
        const dt = t - n.t;
        if (Math.abs(dt) <= DRAG_WINDOW && (this.autoplay || this.pointers.size)) {
          const [nx, ny] = this.visual(n, t);
          let hit = this.autoplay;
          if (!hit) {
            for (const p of this.pointers.values()) {
              if (Math.hypot(p.x - nx, p.y - ny) <= HIT_RADIUS) { hit = true; break; }
            }
          }
          if (hit) { this.judge(n, this.autoplay ? 0 : dt); continue; }
        }
      }

      if (this.autoplay && t >= n.t) {
        if (n.type === 'hold') {
          n.state = 'holding';
          n.pointer = 'auto';
          n.headDelta = 0;
          n.holding = 0;
          this.pushEffect(n, 'holdstart');
        } else {
          this.apply(n, 'perfect');
        }
        continue;
      }

      if (!this.autoplay && n.type !== 'drag' && t > n.t + BAD) {
        this.apply(n, 'miss');
        continue;
      }
      if (!this.autoplay && n.type === 'drag' && t > n.t + DRAG_WINDOW) {
        this.apply(n, 'miss');
      }
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      if (t - this.effects[i].born > 1.2) this.effects.splice(i, 1);
    }
  }

  accuracy() {
    // Phigros-style: accuracy is weighted against the whole chart, so the
    // score climbs as notes are cleared instead of starting near 900k.
    const s = this.stats;
    return (s.perfect + s.good * 0.65) / this.total;
  }

  score() {
    return Math.round(900000 * this.accuracy() + 100000 * (this.stats.maxCombo / this.total));
  }

  rank() {
    const s = this.stats;
    if (s.perfect === this.total) return 'φ';
    if (s.miss + s.bad > this.total * 0.4) return 'F';
    const sc = this.score();
    if (sc >= 960000) return 'V';
    if (sc >= 920000) return 'S';
    if (sc >= 880000) return 'A';
    if (sc >= 820000) return 'B';
    if (sc >= 700000) return 'C';
    return 'F';
  }

  progress(t) {
    return Math.min(1, Math.max(0, t / (this.chart.meta.duration || 1)));
  }
}

export { APPROACH_DIST };
