import fs from 'node:fs';
import { analyze } from '../js/analysis/analyze.js';
import { generateChart, PRESETS, WORLD_W, WORLD_H } from '../js/analysis/chartgen.js';

function readWav(path) {
  const buf = fs.readFileSync(path);
  let pos = 12, fmt = null, data = null;
  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    const b = pos + 8;
    if (id === 'fmt ') fmt = { ch: buf.readUInt16LE(b + 2), sr: buf.readUInt32LE(b + 4) };
    else if (id === 'data') data = buf.subarray(b, b + size);
    pos = b + size + (size & 1);
  }
  const n = data.length / 2 / fmt.ch;
  const mono = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < fmt.ch; c++) s += data.readInt16LE((i * fmt.ch + c) * 2) / 32768; mono[i] = s / fmt.ch; }
  return { pcm: mono, sampleRate: fmt.sr };
}

const file = process.argv[2] || 'assets/demo.wav';
const { pcm, sampleRate } = readWav(file);
const a = analyze(pcm, sampleRate);
console.log(`bpm=${a.bpm} duration=${a.duration.toFixed(1)} onsets=${a.onsets.length} sections=${a.sections.length}`);

for (const key of ['EZ', 'HD', 'IN']) {
  const t0 = performance.now();
  const chart = generateChart(a, PRESETS[key], { seed: 42, title: 'demo' });
  const ms = performance.now() - t0;
  const ns = chart.notes;
  const byType = ns.reduce((m, n) => (m[n.type] = (m[n.type] || 0) + 1, m), {});
  let minGap = 9, outOfRange = 0, badTime = 0, holdOverlap = 0;
  for (let i = 1; i < ns.length; i++) {
    const g = ns[i].t - ns[i - 1].t;
    if (g < minGap) minGap = g;
    if (ns[i].t < ns[i - 1].t) badTime++;
  }
  for (const n of ns) {
    if (Math.abs(n.dx) > 340 || n.dy > 0 || n.dy < -160) outOfRange++;
    if (n.type === 'hold' && n.dur <= 0) holdOverlap++;
  }
  const last = ns[ns.length - 1];
  console.log(
    `${key} Lv${chart.meta.level} notes=${ns.length} nps=${(ns.length / a.duration).toFixed(2)} ` +
    `types=${JSON.stringify(byType)} minGap=${minGap.toFixed(3)} lines=${chart.lines.length} ` +
    `oor=${outOfRange} badTime=${badTime} badHold=${holdOverlap} last=${last ? last.t.toFixed(1) : '-'} gen=${ms.toFixed(0)}ms`
  );
  if (key === 'IN') {
    const kf = chart.lines[0].keyframes;
    console.log('  line0 keyframes', kf.length, 'y range', Math.min(...kf.map(k => k[2])).toFixed(1), Math.max(...kf.map(k => k[2])).toFixed(1));
    if (chart.lines[1]) {
      const k2 = chart.lines[1].keyframes;
      console.log('  line1 keyframes', k2.length, 'alpha>0 at', k2.filter(k => k[4] > 0.5).length);
    }
  }
}
