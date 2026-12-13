// Chart generator: turns analysis output into a Phigros-style chart.
// Deterministic for a given (analysis, preset, seed).

export const WORLD_W = 1000;
export const WORLD_H = 562.5;

export const PRESETS = {
  EZ: {
    key: 'EZ', baseLevel: 4, nps: 2.1, minGap: 0.17, maxChord: 1, chordChance: 0.04,
    holdChance: 0.32, flickChance: 0.05, dragChance: 0.1, fillChance: 0,
    approach: 1.35, twoLines: false, motion: 0.55,
  },
  HD: {
    key: 'HD', baseLevel: 9, nps: 3.8, minGap: 0.1, maxChord: 2, chordChance: 0.12,
    holdChance: 0.24, flickChance: 0.11, dragChance: 0.15, fillChance: 0.35,
    approach: 1.1, twoLines: false, motion: 0.9,
  },
  IN: {
    key: 'IN', baseLevel: 13, nps: 6.0, minGap: 0.068, maxChord: 3, chordChance: 0.2,
    holdChance: 0.18, flickChance: 0.15, dragChance: 0.17, fillChance: 0.8,
    approach: 0.95, twoLines: true, motion: 1.15,
  },
};

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = (v) => Math.round(v * 10) / 10;
const r3 = (v) => Math.round(v * 1000) / 1000;

export function generateChart(analysis, preset, opts = {}) {
  const rand = mulberry32(opts.seed || 1337);
  const { bpm, beats, onsets, sections, duration } = analysis;
  const beat = 60 / bpm;
  const step = beat / 4;
  let anchor = beats.length ? beats[0] : 0;

  // flux peaks lag the attack a little: align the grid to the median residual
  const residuals = [];
  for (const o of onsets) {
    let r = (o.t - anchor) % step;
    if (r < 0) r += step;
    if (r > step / 2) r -= step;
    residuals.push(r);
  }
  if (residuals.length > 8) {
    residuals.sort((a, b) => a - b);
    const med = residuals[Math.floor(residuals.length / 2)];
    if (Math.abs(med) < step * 0.25) anchor += med;
  }

  const tol = Math.min(0.09, step * 0.34);
  const events = new Map();
  for (const o of onsets) {
    if (o.s < 0.06) continue;
    const k = Math.round((o.t - anchor) / step);
    const tq = anchor + k * step;
    if (tq < 0.25 || tq > duration - 0.7) continue;
    if (Math.abs(o.t - tq) > tol) continue;
    const key = Math.round(tq * 1000);
    const e = events.get(key) || { t: tq, s: 0, low: 0, mid: 0, high: 0, n: 0 };
    e.s = Math.max(e.s, o.s);
    e.low += o.low; e.mid += o.mid; e.high += o.high; e.n++;
    events.set(key, e);
  }

  const list = Array.from(events.values()).sort((a, b) => a.t - b.t);
  for (const e of list) {
    e.low /= e.n; e.mid /= e.n; e.high /= e.n;
    const phase = (((e.t - anchor) / beat) % 1 + 1) % 1;
    const offBeat = Math.min(phase, 1 - phase);
    e.onBeat = offBeat < 0.12;
    e.score = e.s + (e.onBeat ? 0.14 : 0) + (e.n > 1 ? 0.1 : 0);
  }

  const scores = list.map((e) => e.score).sort((a, b) => a - b);
  const q = (p) => scores.length ? scores[Math.min(scores.length - 1, Math.max(0, Math.floor(p * (scores.length - 1))))] : 0;
  const weakCut = q(0.14);
  const midCut = q(0.5);
  const strongCut = q(0.8);

  const sectionAt = (t) => sections.find((s) => t >= s.start && t < s.end) || sections[sections.length - 1] || { level: 1, energy: 0.6 };

  // ── density selection ────────────────────────────────────────
  const picked = [];
  let head = 0;
  let lastT = -99;
  for (const e of list) {
    if (e.t - lastT < preset.minGap) continue;
    while (head < picked.length && e.t - picked[head].t > 1.5) head++;
    const sec = sectionAt(e.t);
    const scale = sec.level === 0 ? 0.5 : sec.level === 2 ? 1.15 : 0.88;
    const budget = preset.nps * scale * 1.55;
    const crowded = picked.length - head >= budget;
    if (crowded && e.score < strongCut) continue;
    if (e.score < weakCut && !e.onBeat) continue;
    if (e.score < midCut && rand() < 0.3) continue;
    picked.push(e);
    lastT = e.t;
  }

  // ── optional off-grid fills (they land on 1/8 notes, still musical) ──
  const finalEvents = [];
  for (let i = 0; i < picked.length; i++) {
    const e = picked[i];
    finalEvents.push(e);
    const next = picked[i + 1];
    if (!next || !preset.fillChance) continue;
    const gap = next.t - e.t;
    if (gap < step * 2.2) continue;
    if (sectionAt(e.t).level < 1) continue;
    if (rand() > preset.fillChance) continue;
    const tGhost = e.t + step * 2;
    if (tGhost > next.t - step * 0.8) continue;
    finalEvents.push({ t: tGhost, s: 0.28, low: 0.33, mid: 0.33, high: 0.34, n: 1, onBeat: false, ghost: true });
  }
  finalEvents.sort((a, b) => a.t - b.t);

  // ── notes ────────────────────────────────────────────────────
  const useTwoLines = preset.twoLines && sections.some((s) => s.level === 2 && s.end - s.start > 10);
  const notes = [];
  let side = 1;
  for (let i = 0; i < finalEvents.length; i++) {
    const e = finalEvents[i];
    const next = finalEvents[i + 1];
    const gapToNext = next ? next.t - e.t : 2;
    const sec = sectionAt(e.t);

    let line = 0;
    if (useTwoLines && sec.level === 2 && e.t > sec.start + 1 && e.t < sec.end - 1 && !e.ghost) {
      if (rand() < 0.4) line = 1;
    }

    let chordSize = 1;
    if (preset.maxChord > 1) {
      const p = preset.chordChance * (e.onBeat ? 1.7 : 0.8) * (e.s > 0.6 ? 1.5 : 1);
      if (rand() < p) chordSize = 2;
      if (chordSize === 2 && preset.maxChord >= 3 && e.s > 0.82 && rand() < 0.35) chordSize = 3;
    }

    let type = 'tap';
    let dur = 0;
    const canHold = gapToNext > Math.max(0.34, preset.minGap * 2.4) && chordSize === 1;
    if (canHold && e.low > 0.33 && rand() < preset.holdChance) {
      type = 'hold';
      const target = Math.min(gapToNext * 0.82, 1.5);
      dur = Math.max(step * 2, Math.round(target / step) * step);
    } else if (e.high > 0.42 && rand() < preset.dragChance) {
      type = 'drag';
    } else if ((e.onBeat || e.s > strongCut) && rand() < preset.flickChance) {
      type = 'flick';
    }

    const baseDx = side * (55 + rand() * 135);
    side = -side;
    const dy = -(16 + rand() * 78);

    for (let c = 0; c < chordSize; c++) {
      const spread = chordSize === 1 ? 0 : (c - (chordSize - 1) / 2) * 116;
      notes.push({
        t: r3(e.t + c * 0.0012),
        l: line,
        dx: r1(clamp(baseDx + spread + (rand() - 0.5) * 30, -330, 330)),
        dy: r1(clamp(dy - Math.abs(spread) * 0.06, -155, -6)),
        type: c > 0 && type === 'hold' ? 'tap' : type,
        dur: c === 0 && type === 'hold' ? r3(dur) : 0,
      });
    }
  }
  notes.sort((a, b) => a.t - b.t);

  // ── judgment lines ───────────────────────────────────────────
  const lines = buildLines(sections, duration, preset, useTwoLines);

  const nps = notes.length / Math.max(1, duration);
  // chord ratio: simultaneous notes make a chart read harder than raw NPS says
  let chordNotes = 0;
  for (let i = 1; i < notes.length; i++) if (Math.abs(notes[i].t - notes[i - 1].t) < 0.012) chordNotes++;
  const chordRatio = chordNotes / Math.max(1, notes.length);
  // calibrated against the 39-song library so IN spans 11-16, HD 6-11, EZ 2-5
  const CURVE = { EZ: [-3.7, 4.4], HD: [0.35, 2.94], IN: [6.44, 1.93] }[preset.key];
  const level = clamp(Math.round(CURVE[0] + CURVE[1] * nps), 1, 16);

  return {
    meta: {
      title: opts.title || 'Untitled',
      artist: opts.artist || '',
      difficulty: preset.key,
      level,
      bpm: r3(bpm),
      duration: r3(duration),
      noteCount: notes.length,
      seed: opts.seed || 1337,
      approach: preset.approach,
      version: 1,
    },
    lines,
    notes,
  };
}

function buildLines(sections, duration, preset, twoLines) {
  const motion = preset.motion;
  const sample = 0.2;
  const n = Math.ceil(duration / sample) + 1;

  const poseFor = (sec, t) => {
    const lv = sec ? sec.level : 1;
    if (lv === 0) return { y: 456 - 8 * Math.sin(t * 0.5), rot: 0.015 * Math.sin(t * 0.4), scale: 1 };
    if (lv === 1) {
      return {
        y: 438 + 20 * motion * Math.sin(t * 0.55 + 1.1),
        rot: 0.09 * motion * Math.sin(t * 0.42),
        scale: 1,
      };
    }
    return {
      y: 426 + 44 * motion * Math.sin(t * 0.7 + 0.6),
      rot: 0.24 * motion * Math.sin(t * 0.63 + 0.3),
      scale: 1 + 0.02 * Math.sin(t * 1.3),
    };
  };

  const kf0 = [];
  const kf1 = [];
 let prev0 = null;
  for (let i = 0; i < n; i++) {
    const t = i * sample;
    const sec = sections.find((s) => t >= s.start && t < s.end) || sections[sections.length - 1];
    const p0 = poseFor(sec, t);
    if (prev0) {
      const w = clamp((t - (sec ? sec.start : 0)) / 0.7, 0.3, 1);
      p0.y = prev0.y + (p0.y - prev0.y) * w;
      p0.rot = prev0.rot + (p0.rot - prev0.rot) * w;
    }
    kf0.push([r3(t), 500, r1(p0.y), r3(p0.rot), 1, r3(p0.scale)]);
    prev0 = p0;

    if (twoLines) {
      let alpha = 0;
      if (sec && sec.level === 2) {
        alpha = clamp((t - sec.start - 0.5) / 0.8, 0, 1) * clamp((sec.end - t - 0.5) / 0.8, 0, 1);
      }
      kf1.push([
        r3(t), 500,
        r1(212 + 26 * motion * Math.sin(t * 0.62 + 2.4)),
        r3(-0.2 * motion * Math.sin(t * 0.55 + 1.7)),
        r3(alpha), 0.9,
      ]);
    }
  }

  const lines = [{ id: 0, keyframes: kf0 }];
  if (twoLines) lines.push({ id: 1, keyframes: kf1 });
  return lines;
}
