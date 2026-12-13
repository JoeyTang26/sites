// Audio analysis: onset envelope, tempo/beat tracking, section detection.
// Pure JS so it runs identically in a Web Worker and in Node tests.

import { fft, makeHann, resampleLinear } from './dsp.js';

export const ANALYSIS_SR = 22050;
const FRAME = 1024;
const HOP = 256;

/**
 * @param {Float32Array} pcm mono samples
 * @param {number} sampleRate
 * @returns {{bpm:number, beatOffset:number, beats:number[], onsets:Array,
 *            sections:Array, energy:Float32Array, duration:number}}
 */
export function analyze(pcm, sampleRate) {
  const x = resampleLinear(pcm, sampleRate, ANALYSIS_SR);
  const sr = ANALYSIS_SR;
  const hopSec = HOP / sr;
  const duration = x.length / sr;

  const frameCount = Math.max(1, Math.floor((x.length - FRAME) / HOP) + 1);
  const win = makeHann(FRAME);
  const re = new Float32Array(FRAME);
  const im = new Float32Array(FRAME);
  const prevMag = new Float32Array(FRAME / 2 + 1);
  const prevMagLin = new Float32Array(FRAME / 2 + 1);
  const fluxAllLin = new Float32Array(frameCount);
  const fluxLowLin = new Float32Array(frameCount);
  const fluxMidLin = new Float32Array(frameCount);
  const fluxHighLin = new Float32Array(frameCount);

  const fluxLow = new Float32Array(frameCount);
  const fluxMid = new Float32Array(frameCount);
  const fluxHigh = new Float32Array(frameCount);
  const fluxAll = new Float32Array(frameCount);
  const rms = new Float32Array(frameCount);

  // band edges in bins (binHz = sr / FRAME ≈ 21.5 Hz)
  const LOW0 = 1, LOW1 = 8;
  const MID0 = 9, MID1 = 40;
  const HIGH0 = 41, HIGH1 = 200;

  for (let f = 0; f < frameCount; f++) {
    const off = f * HOP;
    for (let i = 0; i < FRAME; i++) {
      re[i] = (x[off + i] || 0) * win[i];
      im[i] = 0;
    }
    fft(re, im);
    let l = 0, m = 0, h = 0, all = 0, allLin = 0, lLin = 0, mLin = 0, hLin = 0, sum = 0;
    const half = FRAME / 2;
    for (let k = 1; k <= half; k++) {
      const magLin = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
      const dLin = magLin - prevMagLin[k];
      if (dLin > 0) {
        allLin += dLin;
        if (k >= LOW0 && k <= LOW1) lLin += dLin;
        else if (k >= MID0 && k <= MID1) mLin += dLin;
        else if (k >= HIGH0 && k <= HIGH1) hLin += dLin;
      }
      prevMagLin[k] = magLin;

      const mag = Math.log1p(magLin * 30);
      const d = mag - prevMag[k];
      if (d > 0) {
        all += d;
        if (k >= LOW0 && k <= LOW1) l += d;
        else if (k >= MID0 && k <= MID1) m += d;
        else if (k >= HIGH0 && k <= HIGH1) h += d;
      }
      prevMag[k] = mag;
      sum += mag * mag;
    }
    fluxAllLin[f] = allLin;
    fluxLowLin[f] = lLin;
    fluxMidLin[f] = mLin;
    fluxHighLin[f] = hLin;
    fluxLow[f] = l;
    fluxMid[f] = m;
    fluxHigh[f] = h;
    fluxAll[f] = all;
    rms[f] = Math.sqrt(sum);
  }

  normInPlace(fluxLow);
  normInPlace(fluxMid);
  normInPlace(fluxHigh);
  normInPlace(fluxAll);

  // Weighted onset strength: kick and snare dominate, hats add detail.
  const onsetEnv = new Float32Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    onsetEnv[i] = 0.5 * fluxLow[i] + 0.32 * fluxMid[i] + 0.18 * fluxHigh[i] + 0.25 * fluxAll[i];
  }
  normInPlace(onsetEnv);
  smoothInPlace(onsetEnv, 1);

  // Tempo comes from the linear-magnitude envelope: log compression boosts the
  // high band and makes the autocorrelation jump to 3:2 or 2:1 metrical levels.
  normInPlace(fluxLowLin); normInPlace(fluxMidLin); normInPlace(fluxHighLin); normInPlace(fluxAllLin);
  const tempoEnv = new Float32Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    tempoEnv[i] = 0.5 * fluxLowLin[i] + 0.32 * fluxMidLin[i] + 0.18 * fluxHighLin[i] + 0.25 * fluxAllLin[i];
  }
  normInPlace(tempoEnv);
  smoothInPlace(tempoEnv, 1);

  const peaks = pickPeaks(onsetEnv, hopSec);
  const onsets = peaks.map((p) => {
    const total = fluxLow[p.i] + fluxMid[p.i] + fluxHigh[p.i] + 1e-6;
    return {
      t: p.t,
      s: p.s,
      low: fluxLow[p.i] / total,
      mid: fluxMid[p.i] / total,
      high: fluxHigh[p.i] / total,
    };
  });

  const { bpm, beatOffset, beats } = estimateTempo(tempoEnv, hopSec, duration);

  const energy = sectionEnergy(rms, hopSec);
  const density = onsetDensity(onsets, duration);
  const sections = detectSections(energy, density, beats, duration);

  return { bpm, beatOffset, beats, onsets, sections, energy, duration, hopSec, frameCount };
}

function normInPlace(a) {
  let max = 0;
  for (let i = 0; i < a.length; i++) if (a[i] > max) max = a[i];
  if (max <= 0) return a;
  const g = 1 / max;
  for (let i = 0; i < a.length; i++) a[i] *= g;
  return a;
}

function smoothInPlace(a, radius) {
  if (radius <= 0) return a;
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) {
    let s = 0, n = 0;
    for (let j = -radius; j <= radius; j++) {
      const k = i + j;
      if (k >= 0 && k < a.length) { s += a[k]; n++; }
    }
    out[i] = s / n;
  }
  a.set(out);
  return a;
}

function pickPeaks(env, hopSec) {
  const n = env.length;
  const W = 14; // ~160 ms local window
  const out = [];
  let lastT = -1;
  for (let i = 1; i < n - 1; i++) {
    if (env[i] < 0.03) continue;
    if (!(env[i] >= env[i - 1] && env[i] > env[i + 1])) continue;
    let s = 0, s2 = 0, c = 0;
    for (let j = i - W; j <= i + W; j++) {
      if (j < 0 || j >= n) continue;
      s += env[j]; s2 += env[j] * env[j]; c++;
    }
    const mean = s / c;
    const std = Math.sqrt(Math.max(0, s2 / c - mean * mean));
    if (env[i] < mean + 0.9 * std + 0.01) continue;
    const t = i * hopSec;
    if (t - lastT < 0.07) {
      if (out.length && env[i] > out[out.length - 1].s) {
        out[out.length - 1] = { i, t, s: env[i] };
        lastT = t;
      }
      continue;
    }
    out.push({ i, t, s: env[i] });
    lastT = t;
  }
  return out;
}

function estimateTempo(env, hopSec, duration) {
  const n = env.length;
  const mean = env.reduce((a, b) => a + b, 0) / n;
  const centered = new Float32Array(n);
  for (let i = 0; i < n; i++) centered[i] = env[i] - mean;

  const minLag = Math.max(8, Math.round(0.28 / hopSec));
  const maxLag = Math.min(Math.floor(n / 2) - 2, Math.round(1.35 / hopSec));
  const acf = new Float32Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag; lag++) {
    let s = 0;
    for (let i = 0; i + lag < n; i++) s += centered[i] * centered[i + lag];
    acf[lag] = s / (n - lag);
  }
  // bias correction so long lags do not win by default
  for (let lag = minLag; lag <= maxLag; lag++) acf[lag] *= 1 + 0.35 * (lag / maxLag);

  const candidates = [];
  for (let lag = minLag + 1; lag < maxLag; lag++) {
    if (acf[lag] > acf[lag - 1] && acf[lag] >= acf[lag + 1] && acf[lag] > 0) {
      let bpm = 60 / (lag * hopSec);
      while (bpm < 70) bpm *= 2;
      while (bpm >= 180) bpm /= 2;
      candidates.push({ bpm, score: acf[lag] + 0.5 * (acf[lag * 2] || 0) });
    }
  }
  candidates.sort((a, b) => b.score - a.score);

  const seeds = candidates.slice(0, 5).map((c) => c.bpm);
  if (!seeds.length) seeds.push(120);

  let best = { bpm: seeds[0], phase: 0, score: -1 };
  for (const seed of seeds) {
    for (let bpm = Math.max(60, seed - 4); bpm <= Math.min(200, seed + 4); bpm += 0.25) {
      const period = 60 / bpm / hopSec;
      if (period < 8) continue;
      const phase = bestPhase(env, period);
      const score = combScore(env, period, phase);
      if (score > best.score) best = { bpm, phase, score };
    }
  }

  const period = 60 / best.bpm / hopSec;
  const beats = [];
  for (let k = 0; ; k++) {
    const idx = best.phase + k * period;
    const t = idx * hopSec;
    if (t > duration + hopSec) break;
    if (t >= -hopSec) beats.push(Math.max(0, t));
    if (k > 4096) break;
  }
  return { bpm: round(best.bpm, 2), beatOffset: beats[0] || 0, beats };
}

function bestPhase(env, period) {
  const steps = Math.max(8, Math.round(period * 2));
  let best = 0, bestScore = -1;
  for (let s = 0; s < steps; s++) {
    const phase = (s / steps) * period;
    const score = combScore(env, period, phase);
    if (score > bestScore) { bestScore = score; best = phase; }
  }
  return best;
}

function combScore(env, period, phase) {
  let sum = 0, count = 0;
  for (let k = 0; ; k++) {
    const pos = phase + k * period;
    if (pos >= env.length) break;
    const i = Math.round(pos);
    let v = env[i] || 0;
    if (i > 0) v = Math.max(v, env[i - 1] * 0.7);
    if (i + 1 < env.length) v = Math.max(v, env[i + 1] * 0.7);
    sum += v;
    count++;
    if (k > 4096) break;
  }
  return count ? sum / count : 0;
}

function sectionEnergy(rms, hopSec) {
  const winSec = 0.5;
  const per = Math.max(1, Math.round(winSec / hopSec));
  const count = Math.max(1, Math.floor(rms.length / per));
  const raw = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    let s = 0;
    for (let j = 0; j < per; j++) {
      const v = rms[i * per + j] || 0;
      s += v * v;
    }
    raw[i] = Math.sqrt(s / per);
  }
  return normalizeCurve(smoothCurve(raw, 2));
}

function onsetDensity(onsets, duration) {
  const winSec = 0.5;
  const count = Math.max(1, Math.floor(duration / winSec) + 1);
  const raw = new Float32Array(count);
  for (const o of onsets) {
    const i = Math.min(count - 1, Math.max(0, Math.floor(o.t / winSec)));
    raw[i] += 0.5 + o.s;
  }
  return normalizeCurve(smoothCurve(raw, 3));
}

function smoothCurve(a, radius) {
  if (radius <= 0) return a;
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) {
    let s = 0, c = 0;
    for (let j = i - radius; j <= i + radius; j++) {
      if (j >= 0 && j < a.length) { s += a[j]; c++; }
    }
    out[i] = s / Math.max(1, c);
  }
  return out;
}

function normalizeCurve(a) {
  let max = 0;
  for (let i = 0; i < a.length; i++) if (a[i] > max) max = a[i];
  const out = new Float32Array(a.length);
  if (max <= 0) return out;
  for (let i = 0; i < a.length; i++) out[i] = a[i] / max;
  return out;
}

function detectSections(energy, density, beats, duration) {
  const winSec = 0.5;
  const count = Math.max(energy.length, density.length);
  const score = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    score[i] = 0.55 * (energy[i] || 0) + 0.45 * (density[i] || 0);
  }
  const sorted = Array.from(score).sort((a, b) => a - b);
  const q = (p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))];
  const low = q(0.05), high = q(0.95);
  const range = high - low;
  const level = new Uint8Array(count);
  if (range < 0.12) {
    level.fill(1);
  } else {
    const lo = low + 0.38 * range;
    const hi = low + 0.7 * range;
    for (let i = 0; i < count; i++) level[i] = score[i] < lo ? 0 : score[i] < hi ? 1 : 2;
  }

  const runs = [];
  let start = 0;
  for (let i = 1; i <= count; i++) {
    if (i === count || level[i] !== level[start]) {
      runs.push({ start, end: i, level: level[start] });
      start = i;
    }
  }
  const merged = [];
  for (const r of runs) {
    const dur = (r.end - r.start) * winSec;
    if (merged.length && dur < 3.5) {
      merged[merged.length - 1].end = r.end;
    } else {
      merged.push({ ...r });
    }
  }
  const joined = [];
  for (const r of merged) {
    const last = joined[joined.length - 1];
    if (last && last.level === r.level) last.end = r.end;
    else joined.push({ ...r });
  }
  const sections = [];
  joined.forEach((r, i) => {
    const t0 = i === 0 ? 0 : snapToBeat(r.start * winSec, beats);
    const t1 = i === joined.length - 1 ? duration : snapToBeat(r.end * winSec, beats);
    if (t1 - t0 < 1.2) return;
    let e = 0, c = 0;
    for (let j = r.start; j < r.end && j < count; j++) { e += score[j]; c++; }
    sections.push({ start: t0, end: t1, level: r.level, energy: c ? e / c : 0.5 });
  });
  return sections;
}

function snapToBeat(t, beats) {
  if (!beats || !beats.length) return t;
  let best = beats[0], bestD = Infinity;
  for (const b of beats) {
    const d = Math.abs(b - t);
    if (d < bestD) { bestD = d; best = b; }
  }
  return bestD < 0.45 ? best : t;
}

function round(v, d) {
  const m = 10 ** d;
  return Math.round(v * m) / m;
}
