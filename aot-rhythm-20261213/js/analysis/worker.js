// Web Worker: analysis + three charts, off the main thread.
import { analyze } from './analyze.js';
import { generateChart, PRESETS } from './chartgen.js';

self.onmessage = (e) => {
  const { id, sampleRate, seed, title, artist } = e.data;
  const pcm = e.data.pcm instanceof Float32Array ? e.data.pcm : new Float32Array(e.data.pcm);
  const pcmLen = pcm.length;
  try {
    const t0 = performance.now();
    const analysis = analyze(pcm, sampleRate);
    const charts = {};
    for (const key of ['EZ', 'HD', 'IN']) {
      charts[key] = generateChart(analysis, PRESETS[key], { seed, title, artist });
    }
    self.postMessage({
      id,
      ok: true,
      charts,
      info: {
        bpm: analysis.bpm,
        duration: analysis.duration,
        onsetCount: analysis.onsets.length,
        sections: analysis.sections.length,
        pcmLen,
        inRate: sampleRate,
        ms: Math.round(performance.now() - t0),
      },
      energy: analysis.energy,
    });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err && err.stack || err) });
  }
};
