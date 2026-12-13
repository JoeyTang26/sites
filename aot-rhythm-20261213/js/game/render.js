// Canvas renderer for the play field.

import { sampleLine, noteProgress, APPROACH_DIST } from './chart.js';
import { WORLD_W, WORLD_H } from '../analysis/chartgen.js';

const LABELS = { perfect: 'PERFECT', good: 'GOOD', bad: 'BAD', miss: 'MISS' };

const COLORS = {
  tap: '#67e8ff',
  tapCore: '#e9fdff',
  drag: '#ffd166',
  flick: '#ff5d8f',
  hold: '#5ad1ff',
  line: '#8ef6ff',
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = 1;
    this.w = 1;
    this.h = 1;
    this.scale = 1;
    this.ox = 0;
    this.oy = 0;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }
    this.dpr = dpr;
    this.w = w;
    this.h = h;
    this.scale = Math.min(w / WORLD_W, h / WORLD_H);
    this.ox = (w - WORLD_W * this.scale) / 2;
    this.oy = (h - WORLD_H * this.scale) / 2;
    const probe = document.getElementById('safe-probe');
    if (probe) {
      const cs = getComputedStyle(probe);
      this.insetLeft = parseFloat(cs.paddingLeft) || 0;
      this.insetRight = parseFloat(cs.paddingRight) || 0;
    }
  }

  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (clientX - rect.left - this.ox) / this.scale;
    const y = (clientY - rect.top - this.oy) / this.scale;
    return [x, y];
  }

  render(state) {
    const { game, t, chart, bpm } = state;
    this.resize();
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawBackground(t, bpm, chart);
    ctx.save();
    ctx.translate(this.ox, this.oy);
    ctx.scale(this.scale, this.scale);
    this.drawLines(game, t);
    this.drawNotes(game, t);
    this.drawEffects(game, t);
    ctx.restore();
    this.drawHud(state);
  }

  drawBackground(t, bpm, chart) {
    const ctx = this.ctx;
    const { w, h } = this;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#070b18');
    g.addColorStop(0.55, '#0a1024');
    g.addColorStop(1, '#05070f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const beat = 60 / (bpm || 120);
    const phase = (t / beat) % 1;
    const pulse = Math.max(0, 1 - phase * 3.2);
    const cx = w / 2;
    const cy = h * 0.42;
    const rad = Math.max(w, h) * (0.55 + 0.06 * pulse);
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    rg.addColorStop(0, `rgba(70,150,255,${0.05 + 0.05 * pulse})`);
    rg.addColorStop(0.6, 'rgba(40,80,180,0.025)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);

    // faint grid, sells the sense of motion
    ctx.strokeStyle = 'rgba(120,200,255,0.045)';
    ctx.lineWidth = 1;
    const step = h / 12;
    for (let y = (t * 18) % step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  drawLines(game, t) {
    const ctx = this.ctx;
    for (const line of game.lines) {
      const p = sampleLine(line, t);
      if (p.alpha <= 0.01) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(p.scale, p.scale);
      ctx.globalAlpha = p.alpha;

      const half = 400;
      ctx.shadowColor = 'rgba(120,240,255,0.85)';
      ctx.shadowBlur = 26;
      ctx.strokeStyle = 'rgba(142,246,255,0.85)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-half, 0);
      ctx.lineTo(half, 0);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-half, 0);
      ctx.lineTo(half, 0);
      ctx.stroke();

      // end caps
      ctx.fillStyle = 'rgba(160,250,255,0.9)';
      for (const sx of [-half, half]) {
        ctx.beginPath();
        ctx.arc(sx, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawNotes(game, t) {
    const ctx = this.ctx;
    const approach = game.approach;
    for (const line of game.lines) {
      const p = sampleLine(line, t);
      if (p.alpha <= 0.01) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(p.scale, p.scale);
      for (const n of game.notes) {
        if (n.l !== line.id) continue;
        if (n.state === 'done') continue;
        if (t < n.t - approach - 0.15) continue;
        if (t > n.t + 0.35) continue;
        const prog = noteProgress(n, t, approach);
        if (prog <= 0) continue;
        const off = -APPROACH_DIST * (1 - prog);
        const x = n.dx;
        const y = n.dy + off;
        const appear = Math.min(1, prog * 5);
        ctx.globalAlpha = appear * Math.min(1, p.alpha);
        this.drawNote(ctx, n, x, y, prog, t);
      }
      ctx.restore();
    }
  }

  drawNote(ctx, n, x, y, prog, t) {
    const near = Math.abs(n.t - t) < 0.14;
    ctx.save();
    ctx.translate(x, y);

    if (n.type === 'hold') {
      const speed = APPROACH_DIST / 1.05;
      const full = Math.max(24, n.dur * speed);
      const held = n.state === 'holding' ? Math.min(1, n.holding / Math.max(0.01, n.dur)) : 0;
      const len = full * (1 - held * 0.85);
      const grad = ctx.createLinearGradient(0, -len, 0, 0);
      grad.addColorStop(0, 'rgba(90,209,255,0.05)');
      grad.addColorStop(1, 'rgba(90,209,255,0.75)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      roundRect(ctx, -13, -len, 26, len, 13);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,240,255,0.65)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    if (n.type === 'flick') {
      ctx.shadowColor = COLORS.flick;
      ctx.shadowBlur = near ? 26 : 14;
      ctx.fillStyle = COLORS.flick;
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(22, 8);
      ctx.lineTo(0, 0);
      ctx.lineTo(-22, 8);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(10, 2);
      ctx.lineTo(-10, 2);
      ctx.closePath();
      ctx.fill();
    } else if (n.type === 'drag') {
      ctx.shadowColor = COLORS.drag;
      ctx.shadowBlur = near ? 22 : 10;
      ctx.fillStyle = COLORS.drag;
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.lineTo(19, 0);
      ctx.lineTo(0, 19);
      ctx.lineTo(-19, 0);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(30,22,0,0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.shadowColor = COLORS.tap;
      ctx.shadowBlur = near ? 28 : 12;
      ctx.fillStyle = COLORS.tap;
      ctx.beginPath();
      roundRect(ctx, -21, -21, 42, 42, 12);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = COLORS.tapCore;
      ctx.beginPath();
      roundRect(ctx, -11, -11, 22, 22, 6);
      ctx.fill();
    }
    ctx.restore();
  }

  drawEffects(game, t) {
    const ctx = this.ctx;
    for (const e of game.effects) {
      const age = t - e.born;
      if (age < 0 || age > 0.45) continue;
      const k = age / 0.45;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.9;
      const color =
        e.kind === 'perfect' ? 'rgba(140,250,255,1)' :
        e.kind === 'good' ? 'rgba(160,220,140,1)' :
        e.kind === 'bad' ? 'rgba(255,180,80,1)' :
        e.kind === 'holdstart' ? 'rgba(120,220,255,1)' :
        'rgba(255,110,150,1)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 3 * (1 - k) + 0.6;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 8 + k * 46, 0, Math.PI * 2);
      ctx.stroke();

      const label = LABELS[e.kind];
      if (label) {
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.font = `700 ${Math.round(17 - 5 * k)}px system-ui, sans-serif`;
        ctx.fillText(label, e.x, e.y - 28 - k * 36);
      }
      ctx.restore();
    }
  }

  drawHud(state) {
    const ctx = this.ctx;
    const { game, chart, t } = state;
    const { w, h } = this;
    const s = game.stats;
    const score = game.score();
    const padL = 22 + (this.insetLeft || 0);
    const padR = 22 + (this.insetRight || 0);

    ctx.save();
    ctx.textBaseline = 'alphabetic';

    // score
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(235,250,255,0.96)';
    ctx.font = `700 ${Math.round(Math.min(48, w * 0.055))}px ui-monospace, Menlo, monospace`;
    ctx.fillText(String(score).padStart(7, '0'), w - padR, 46);
    ctx.font = `500 ${Math.round(Math.min(15, w * 0.018))}px system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(150,200,230,0.8)';
    ctx.fillText(`${(game.accuracy() * 100).toFixed(2)}%  ·  ${chart.meta.difficulty} Lv${chart.meta.level}`, w - padR, 68);

    // song
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(150,200,230,0.75)';
    ctx.font = `500 ${Math.round(Math.min(14, w * 0.017))}px system-ui, sans-serif`;
    ctx.fillText(chart.meta.title.slice(0, 40), padL, 40);
    ctx.fillStyle = 'rgba(110,150,190,0.6)';
    ctx.fillText(chart.meta.artist.slice(0, 40), padL, 60);

    // combo
    if (s.combo > 1) {
      ctx.textAlign = 'center';
      const scale = 1 + Math.min(0.25, (t - (game.lastJudge ? game.lastJudge.at : 0)) * 0);
      ctx.save();
      ctx.translate(w / 2, h * 0.2);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.font = `800 ${Math.round(Math.min(96, w * 0.1))}px ui-monospace, Menlo, monospace`;
      ctx.fillText(String(s.combo), 0, 0);
      ctx.restore();
    }

    // progress
    const pad = 22 + (this.insetLeft || 0);
    const barW = w - pad * 2;
    const p = game.progress(t);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(pad, h - 16, barW, 4);
    ctx.fillStyle = 'rgba(120,230,255,0.8)';
    ctx.fillRect(pad, h - 16, barW * p, 4);

    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
