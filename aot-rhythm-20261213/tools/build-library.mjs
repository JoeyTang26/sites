// Build the playable library from a folder of audio files.
//   node tools/build-library.mjs [sourceDir] [--force]
// Produces: audio/<id>.mp3, charts/<id>.json, library.json
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { SONGS } from '../js/songs.js';
import { analyze } from '../js/analysis/analyze.js';
import { generateChart, PRESETS } from '../js/analysis/chartgen.js';

const run = promisify(execFile);
const CHART_VERSION = 2;
const SR = 44100;
const force = process.argv.includes('--force');
const SRC =
  process.argv.slice(2).find((a) => !a.startsWith('--')) ||
  process.env.AOT_MUSIC_DIR ||
  path.join(os.homedir(), 'Music', '巨人');
const OUT_AUDIO = 'audio';
const OUT_CHARTS = 'charts';

fs.mkdirSync(OUT_AUDIO, { recursive: true });
fs.mkdirSync(OUT_CHARTS, { recursive: true });

const byId = new Map(SONGS.map((s) => [s.id, s]));
const norm = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function mapFile(name) {
  const m = name.match(/^(\d+)\s*[-.]\s*/);
  if (m) {
    const n = Number(m[1]);
    return n >= 1 && n <= 46 ? 'aot' + String(n).padStart(2, '0') : 'ex' + n;
  }
  if (/call of silence/i.test(name)) return 'aot34';
  return null;
}

const files = fs
  .readdirSync(SRC)
  .filter((f) => /\.(flac|mp3|m4a|wav|ogg|aif|aiff)$/i.test(f))
  .sort();

const jobs = [];
for (const file of files) {
  const id = mapFile(file);
  if (!id) { console.log(`skip (no mapping): ${file}`); continue; }
  if (!byId.has(id)) { console.log(`skip (unknown id ${id}): ${file}`); continue; }
  const song = byId.get(id);
  const ok = norm(file).includes(norm(song.title).slice(0, 8)) || norm(file).includes(norm(song.title));
  if (!ok) console.log(`warn: title mismatch [${id}] "${song.title}" <- "${file}"`);
  jobs.push({ file, id, song });
}

console.log(`\n${jobs.length} files -> ${jobs.length} songs\n`);

async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return out;
}

// ── 1. transcode ─────────────────────────────────────────────
let done = 0;
await pool(jobs, 4, async (job) => {
  const out = path.join(OUT_AUDIO, job.id + '.mp3');
  const src = path.join(SRC, job.file);
  const fresh = fs.existsSync(out) && fs.statSync(out).mtimeMs > fs.statSync(src).mtimeMs;
  if (!force && fresh) return;
  await run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vn', '-codec:a', 'libmp3lame', '-q:a', '4', '-map_metadata', '-1', out], {
    maxBuffer: 1 << 26,
  });
  done++;
  process.stdout.write(`\r转码 ${done}/${jobs.length} …`);
});
console.log(`\r转码完成 ${done} 个（其余复用缓存）      `);

// ── 2. analyse + charts ──────────────────────────────────────
const manifest = { version: CHART_VERSION, generatedAt: new Date().toISOString(), songs: {} };
let n = 0;
for (const job of jobs) {
  n++;
  const mp3 = path.join(OUT_AUDIO, job.id + '.mp3');
  const chartPath = path.join(OUT_CHARTS, job.id + '.json');
  const fresh = fs.existsSync(chartPath) && fs.statSync(chartPath).mtimeMs > fs.statSync(mp3).mtimeMs;

  if (!force && fresh) {
    const cached = JSON.parse(fs.readFileSync(chartPath, 'utf8'));
    manifest.songs[job.id] = cached.meta;
    process.stdout.write(`\r分析 ${n}/${jobs.length}（缓存）…`);
    continue;
  }

  const raw = await run('ffmpeg', ['-v', 'error', '-i', mp3, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], {
    maxBuffer: 1 << 29,
    encoding: 'buffer',
  });
  const buf = raw.stdout;
  const usable = buf.length - (buf.length % 4);
  const pcm = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + usable));

  const t0 = performance.now();
  const analysis = analyze(pcm, SR);
  const ms = Math.round(performance.now() - t0);

  const charts = {};
  const levels = {};
  const notes = {};
  let seed = 1337;
  for (const ch of job.id + job.song.title) seed = ((seed << 5) + seed + ch.charCodeAt(0)) | 0;
  seed = Math.abs(seed) || 1;

  for (const key of ['EZ', 'HD', 'IN']) {
    const c = generateChart(analysis, PRESETS[key], { seed, title: job.song.title, artist: job.song.artist });
    charts[key] = c;
    levels[key] = c.meta.level;
    notes[key] = c.notes.length;
  }

  const meta = {
    audio: `audio/${job.id}.mp3`,
    bpm: Math.round(analysis.bpm * 100) / 100,
    duration: Math.round(analysis.duration * 10) / 10,
    onsets: analysis.onsets.length,
    sections: analysis.sections.length,
    levels,
    notes,
    analysisMs: ms,
  };
  manifest.songs[job.id] = meta;

  fs.writeFileSync(
    chartPath,
    JSON.stringify({ version: CHART_VERSION, charts, info: { ...meta, source: 'offline' } })
  );
  process.stdout.write(`\r分析 ${n}/${jobs.length} …`);
}
console.log(`\r分析完成 ${jobs.length} 首                    `);

fs.writeFileSync('library.json', JSON.stringify(manifest, null, 1));

// ── 3. report ────────────────────────────────────────────────
const rows = Object.entries(manifest.songs).map(([id, m]) => ({
  id,
  title: byId.get(id)?.title || id,
  bpm: m.bpm,
  dur: m.duration,
  levels: m.levels,
  notes: m.notes,
}));
console.log('\n已生成 library.json\n');
console.log('id      等级      音符        BPM    时长  曲名');
for (const r of rows.sort((a, b) => a.id.localeCompare(b.id))) {
  console.log(
    `${r.id.padEnd(7)} ${`EZ${r.levels.EZ}/HD${r.levels.HD}/IN${r.levels.IN}`.padEnd(15)} ` +
    `${String(r.notes.IN).padStart(5)}   ${String(r.bpm).padStart(6)}  ${String(Math.round(r.dur)).padStart(4)}s  ${r.title}`
  );
}
const missing = SONGS.filter((s) => !manifest.songs[s.id] && s.era !== 'DEMO');
console.log(`\n未导入 ${missing.length} 首：${missing.map((s) => s.id).join(', ')}`);
