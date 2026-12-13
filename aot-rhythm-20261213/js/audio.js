// Audio loading, decoding and transport.

let ctx = null;

export function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
  }
  return ctx;
}

export async function unlockAudio() {
  const c = audioContext();
  if (c.state === 'suspended') await c.resume();
  return c;
}

/** Decode any browser-supported audio file into an AudioBuffer. */
export async function decodeFile(file) {
  const ab = await file.arrayBuffer();
  const c = audioContext();
  return new Promise((resolve, reject) => {
    c.decodeAudioData(ab, resolve, (err) => reject(err || new Error('decode failed')));
  });
}

export async function decodeUrl(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('cannot load ' + url);
  const ab = await res.arrayBuffer();
  const c = audioContext();
  return new Promise((resolve, reject) => {
    c.decodeAudioData(ab, resolve, (err) => reject(err || new Error('decode failed')));
  });
}

export function mixToMono(buffer) {
  const n = buffer.length;
  const out = new Float32Array(n);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < n; i++) out[i] += ch[i];
  }
  if (buffer.numberOfChannels > 1) {
    const g = 1 / buffer.numberOfChannels;
    for (let i = 0; i < n; i++) out[i] *= g;
  }
  return out;
}

/** Simple one-shot playback with a precise start time. */
export class Transport {
  constructor() {
    this.ctx = audioContext();
    this.source = null;
    this.buffer = null;
    this.startAt = 0;
    this.offset = 0;
    this.playing = false;
  }

  play(buffer, { when, offset = 0, gain = 0.85 } = {}) {
    this.stop();
    this.buffer = buffer;
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.buffer = buffer;
    src.connect(g).connect(this.ctx.destination);
    const startAt = when !== undefined ? when : this.ctx.currentTime + 0.08;
    src.start(startAt, Math.max(0, offset));
    this.source = src;
    this.gainNode = g;
    this.startAt = startAt;
    this.offset = offset;
    this.playing = true;
    src.onended = () => { this.playing = false; };
    return src;
  }

  /** Current playback position in seconds (negative during the lead-in). */
  position() {
    if (!this.buffer) return 0;
    return this.ctx.currentTime - this.startAt + this.offset;
  }

  setVolume(v) {
    if (this.gainNode) this.gainNode.gain.value = v;
  }

  stop() {
    if (this.source) {
      try { this.source.onended = null; this.source.stop(); } catch { /* already stopped */ }
      this.source.disconnect();
    }
    this.source = null;
    this.playing = false;
  }
}
