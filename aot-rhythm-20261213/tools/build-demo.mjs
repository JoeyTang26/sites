// Pre-generate the built-in demo chart so the published site opens the
// difficulty picker instantly instead of waiting for the 370 KB audio.
//   node tools/build-demo.mjs
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { analyze } from '../js/analysis/analyze.js';
import { generateChart, PRESETS } from '../js/analysis/chartgen.js';

const SR = 44100;
const src = 'assets/demo.mp3';
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', src, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], {
  maxBuffer: 1 << 29,
});
const buf = raw;
const usable = buf.length - (buf.length % 4);
const pcm = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + usable));

const a = analyze(pcm, SR);
const charts = {};
for (const k of ['EZ', 'HD', 'IN']) {
  charts[k] = generateChart(a, PRESETS[k], { seed: 424242, title: 'Walls of Sound', artist: 'AOT Rhythm · synth' });
}
const info = {
  bpm: Math.round(a.bpm * 100) / 100,
  duration: Math.round(a.duration * 10) / 10,
  onsets: a.onsets.length,
  sections: a.sections.length,
  levels: { EZ: charts.EZ.meta.level, HD: charts.HD.meta.level, IN: charts.IN.meta.level },
  notes: { EZ: charts.EZ.notes.length, HD: charts.HD.notes.length, IN: charts.IN.notes.length },
  source: 'offline',
};

fs.mkdirSync('charts', { recursive: true });
fs.writeFileSync('charts/demo.json', JSON.stringify({ version: 2, charts, info }));
console.log('charts/demo.json', info);
