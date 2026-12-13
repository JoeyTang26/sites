// Chart helpers: sample a judgment line's pose and place notes in world space.

export const APPROACH_DIST = 150;

export function sampleLine(line, t) {
  const kf = line && line.keyframes;
  if (!kf || !kf.length) return { x: 500, y: 430, rot: 0, alpha: 1, scale: 1 };
  const first = kf[0];
  const last = kf[kf.length - 1];
  if (t <= first[0]) return pose(first);
  if (t >= last[0]) return pose(last);
  let lo = 0, hi = kf.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (kf[mid][0] <= t) lo = mid; else hi = mid;
  }
  const a = kf[lo], b = kf[hi];
  const span = b[0] - a[0] || 1;
  let u = (t - a[0]) / span;
  u = u * u * (3 - 2 * u);
  return {
    x: a[1] + (b[1] - a[1]) * u,
    y: a[2] + (b[2] - a[2]) * u,
    rot: a[3] + (b[3] - a[3]) * u,
    alpha: a[4] + (b[4] - a[4]) * u,
    scale: a[5] + (b[5] - a[5]) * u,
  };
}

function pose(k) {
  return { x: k[1], y: k[2], rot: k[3], alpha: k[4], scale: k[5] };
}

export function localToWorld(p, dx, dy) {
  const c = Math.cos(p.rot), s = Math.sin(p.rot);
  const lx = dx * p.scale, ly = dy * p.scale;
  return [p.x + lx * c - ly * s, p.y + lx * s + ly * c];
}

export function noteProgress(note, t, approach) {
  return Math.min(1, Math.max(0, 1 - (note.t - t) / approach));
}

/** Visual position of a note at time t, including its approach offset. */
export function notePos(lines, note, t, approach) {
  const line = lines[note.l] || lines[0];
  const p = sampleLine(line, t);
  const prog = noteProgress(note, t, approach);
  const off = -APPROACH_DIST * (1 - prog);
  return localToWorld(p, note.dx, note.dy + off);
}
