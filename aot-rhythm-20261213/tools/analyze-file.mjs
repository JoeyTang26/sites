// Offline chart report: any audio file -> analysis + three charts.
// Usage: node tools/analyze-file.mjs <audio> [--json out.json]
// Needs ffmpeg on PATH (it decodes every format the browser can't).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { analyze } from '../js/analysis/analyze.js';
import { generateChart, PRESETS } from '../js/analysis/chartgen.js';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const jsonIdx = args.indexOf('--json');
const jsonOut = jsonIdx >= 0 ? args[jsonIdx + 1] : null;

if (!file) {
  console.error('usage: node tools/analyze-file.mjs <audio> [--json out.json]');
  process.exit(1);
}
if (!fs.existsSync(file)) {
  console.error('file not found:', file);
  process.exit(1);
}

const SR = 44100;
const t0 = performance.now();
const raw = execFileSync(
  'ffmpeg',
  ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'],
  { maxBuffer: 1024 * 1024 * 512 }
);
const usable = raw.length - (raw.length % 4);
const pcm = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + usable));
const decodeMs = performance.now() - t0;

const t1 = performance.now();
const a = analyze(pcm, SR);
const analysisMs = performance.now() - t1;

const charts = {};
const t2 = performance.now();
for (const k of ['EZ', 'HD', 'IN']) charts[k] = generateChart(a, PRESETS[k], { seed: 7, title: file });

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const bar = (v, n = 28) => '█'.repeat(Math.round(v * n)).padEnd(n, '·');

console.log('');
console.log(`文件      ${file}`);
console.log(`时长      ${mmss(a.duration)}   BPM ${a.bpm}   鼓点 ${a.onsets.length}   段落 ${a.sections.length}`);
console.log(`耗时      解码 ${decodeMs.toFixed(0)}ms · 分析 ${analysisMs.toFixed(0)}ms · 生成 ${(performance.now() - t2).toFixed(0)}ms`);
console.log('');
console.log('段落（能量·鼓点密度）');
for (const s of a.sections.slice(0, 14)) {
  console.log(`  ${mmss(s.start).padStart(5)} – ${mmss(s.end).padStart(5)}  L${s.level}  ${bar(s.energy)}`);
}
console.log('');
console.log('难度       等级   音符     NPS    最长空档');
for (const k of ['EZ', 'HD', 'IN']) {
  const c = charts[k];
  const ns = c.notes;
  let gap = 0;
  for (let i = 1; i < ns.length; i++) gap = Math.max(gap, ns[i].t - ns[i - 1].t);
  const types = ns.reduce((m, n) => ((m[n.type] = (m[n.type] || 0) + 1), m), {});
  console.log(
    `  ${k}        Lv${String(c.meta.level).padStart(2)}   ${String(ns.length).padStart(5)}   ` +
    `${(ns.length / a.duration).toFixed(2).padStart(4)}   ${gap.toFixed(1)}s   ` +
    `tap${types.tap || 0} hold${types.hold || 0} drag${types.drag || 0} flick${types.flick || 0}`
  );
}

if (jsonOut) {
  fs.writeFileSync(jsonOut, JSON.stringify({ analysis: { bpm: a.bpm, duration: a.duration, sections: a.sections }, charts }, null, 1));
  console.log(`\n已写出 ${jsonOut}`);
}

// quick sanity warnings
const warns = [];
if (a.onsets.length / a.duration < 1.2) warns.push('鼓点太少：清唱/纯钢琴/氛围类，谱面会很空');
if (a.bpm < 70 || a.bpm > 190) warns.push('BPM 落在常见区间外，可能是半速/倍速误判');
if (charts.IN.notes.length < a.duration * 2) warns.push('IN 密度偏低：这首歌更适合 HD/EZ');
if (warns.length) {
  console.log('\n提示');
  for (const w of warns) console.log('  · ' + w);
}
