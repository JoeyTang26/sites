// Node smoke test for the analysis pipeline. Run: node tools/test-analyze.mjs [file.wav]
import fs from 'node:fs';
import { analyze } from '../js/analysis/analyze.js';

function readWav(path) {
  const buf = fs.readFileSync(path);
  if (buf.toString('ascii', 0, 4) !== 'RIFF') throw new Error('not a wav');
  let pos = 12;
  let fmt = null;
  let data = null;
  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    const body = pos + 8;
    if (id === 'fmt ') {
      fmt = {
        format: buf.readUInt16LE(body),
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        bits: buf.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      data = buf.subarray(body, body + size);
    }
    pos = body + size + (size & 1);
  }
  if (!fmt || !data) throw new Error('missing fmt/data');
  if (fmt.bits !== 16) throw new Error('only 16-bit pcm supported in this test');
  const n = data.length / 2 / fmt.channels;
  const chans = Array.from({ length: fmt.channels }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < fmt.channels; c++) {
      chans[c][i] = data.readInt16LE((i * fmt.channels + c) * 2) / 32768;
    }
  }
  const mono = new Float32Array(n);
  for (let c = 0; c < fmt.channels; c++) for (let i = 0; i < n; i++) mono[i] += chans[c][i] / fmt.channels;
  return { pcm: mono, sampleRate: fmt.sampleRate };
}

const file = process.argv[2] || 'assets/demo.wav';
const { pcm, sampleRate } = readWav(file);
console.log(`file=${file} sr=${sampleRate} dur=${(pcm.length / sampleRate).toFixed(2)}s`);

const t0 = performance.now();
const a = analyze(pcm, sampleRate);
const ms = performance.now() - t0;

console.log(`analyze ${ms.toFixed(0)} ms`);
console.log('bpm', a.bpm, 'beatOffset', a.beatOffset.toFixed(3), 'beats', a.beats.length);
console.log('onsets', a.onsets.length, 'first', a.onsets.slice(0, 6).map((o) => o.t.toFixed(2)).join(', '));
console.log('sections', a.sections.map((s) => `${s.start.toFixed(1)}-${s.end.toFixed(1)} L${s.level}`).join(' | '));

// sanity: demo is 128 BPM
const err = Math.abs(a.bpm - 128);
console.log(err < 1.5 ? 'PASS bpm' : 'FAIL bpm, expected 128');

// beat spacing regularity
const gaps = [];
for (let i = 1; i < a.beats.length; i++) gaps.push(a.beats[i] - a.beats[i - 1]);
const avg = gaps.reduce((x, y) => x + y, 0) / gaps.length;
console.log('avg beat gap', avg.toFixed(4), 'expected', (60 / 128).toFixed(4));
