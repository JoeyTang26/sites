// Judgment/scoring smoke test (no DOM).
import { Game } from '../js/game/engine.js';
import { notePos, sampleLine } from '../js/game/chart.js';

const lines = [{ id: 0, keyframes: [[0, 500, 430, 0, 1, 1], [10, 500, 430, 0, 1, 1]] }];
function mk(notes) {
  return {
    meta: { duration: 10, approach: 1, difficulty: 'IN', level: 13, title: 't', artist: 'a' },
    lines,
    notes,
  };
}
const at = (n, t) => notePos(lines, n, t, 1);

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + ' ' + extra); }
};

// 1. timing windows
{
  const g = new Game(mk([
    { t: 2, l: 0, dx: 0, dy: -30, type: 'tap', dur: 0 },
    { t: 3, l: 0, dx: 0, dy: -30, type: 'tap', dur: 0 },
    { t: 4, l: 0, dx: 0, dy: -30, type: 'tap', dur: 0 },
    { t: 5, l: 0, dx: 0, dy: -30, type: 'tap', dur: 0 },
  ]));
  g.down(1, ...at(g.notes[0], 2.0), 2.0);
  g.down(2, ...at(g.notes[1], 3.12), 3.12);
  g.down(3, ...at(g.notes[2], 4.18), 4.18);
  g.update(5.5);
  check('perfect hit', g.stats.perfect === 1, JSON.stringify(g.stats));
  check('good hit', g.stats.good === 1);
  check('bad hit', g.stats.bad === 1);
  check('miss', g.stats.miss === 1);
  check('combo resets on bad', g.stats.combo === 0);
}

// 2. hold
{
  const g = new Game(mk([{ t: 6, l: 0, dx: 0, dy: -30, type: 'hold', dur: 1 }]));
  g.down(1, ...at(g.notes[0], 6.0), 6.0);
  g.update(6.4);
  check('hold active', g.notes[0].state === 'holding');
  g.update(7.05);
  check('hold completes', g.notes[0].state === 'done' && g.stats.perfect === 1, JSON.stringify(g.stats));

  const g2 = new Game(mk([{ t: 6, l: 0, dx: 0, dy: -30, type: 'hold', dur: 1 }]));
  g2.down(1, ...at(g2.notes[0], 6.0), 6.0);
  g2.update(6.2);
  g2.up(1);
  check('hold released early is penalised', g2.stats.miss === 1 || g2.stats.good === 1, JSON.stringify(g2.stats));
}

// 3. drag: no press needed, pointer proximity is enough
{
  const g = new Game(mk([{ t: 8, l: 0, dx: 0, dy: -30, type: 'drag', dur: 0 }]));
  g.down(1, ...at(g.notes[0], 7.98), 7.98);
  g.update(8.0);
  check('drag auto-hits', g.notes[0].state === 'done', JSON.stringify(g.stats));
}

// 4. autoplay clears the whole chart
{
  const notes = [];
  for (let i = 0; i < 40; i++) notes.push({ t: 0.5 + i * 0.2, l: 0, dx: (i % 2 ? 60 : -60), dy: -30, type: 'tap', dur: 0 });
  const g = new Game(mk(notes), { autoplay: true });
  for (let t = 0; t < 10; t += 1 / 60) g.update(t);
  check('autoplay all perfect', g.stats.perfect === 40, JSON.stringify(g.stats));
  check('autoplay score 1e6', g.score() === 1000000, String(g.score()));
  check('autoplay rank phi', g.rank() === 'φ');
}

// 4b. autoplay must also nail drag notes and holds
{
  const notes = [];
  for (let i = 0; i < 12; i++) {
    const type = i % 3 === 0 ? 'drag' : i % 5 === 0 ? 'hold' : 'tap';
    notes.push({ t: 1 + i * 0.5, l: 0, dx: (i % 2 ? 80 : -80), dy: -30, type, dur: type === 'hold' ? 0.6 : 0 });
  }
  const g = new Game(mk(notes), { autoplay: true });
  for (let t = 0; t < 12; t += 1 / 60) g.update(t);
  check('autoplay mixed types all perfect', g.stats.perfect === notes.length, JSON.stringify(g.stats));
}

// 5. line sampling
{
  const line = { id: 0, keyframes: [[0, 500, 400, 0, 1, 1], [2, 500, 500, 0.2, 1, 1]] };
  const a = sampleLine(line, 0);
  const b = sampleLine(line, 1);
  const c = sampleLine(line, 2);
  check('kf start', a.y === 400);
  check('kf interp', b.y > 400 && b.y < 500, String(b.y));
  check('kf end', Math.abs(c.y - 500) < 1e-9);
  check('rot interp', b.rot > 0 && b.rot < 0.2);
}

// 6. score curve
{
  const g = new Game(mk([
    { t: 1, l: 0, dx: 0, dy: -30, type: 'tap', dur: 0 },
    { t: 2, l: 0, dx: 0, dy: -30, type: 'tap', dur: 0 },
  ]));
  g.down(1, ...at(g.notes[0], 1.0), 1.0);
  g.update(3);
  check('partial score below 1e6', g.score() < 1000000 && g.score() > 0, String(g.score()));
  check('accuracy reflects miss', g.accuracy() < 1);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
