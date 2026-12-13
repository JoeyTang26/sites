#!/usr/bin/env python3
"""Synthesize a royalty-free demo track for the rhythm game.

128 BPM, A minor, 24 bars (~45 s), with intro / verse / chorus / outro so the
section detector has something real to find.
"""
import sys
import numpy as np
import wave

SR = 44100
BPM = float(sys.argv[1]) if len(sys.argv) > 1 else 128.0
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/demo.wav'
BEAT = 60.0 / BPM
BAR = 4 * BEAT
BARS = 24
TOTAL = BARS * BAR + 2.0
N = int(TOTAL * SR)
rng = np.random.default_rng(7)


def env(n, a=0.005, d=0.15, sr=SR):
    t = np.arange(n) / sr
    atk = np.clip(t / max(a, 1e-5), 0, 1)
    return atk * np.exp(-t / max(d, 1e-5))


def kick(dur=0.35):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 118 * np.exp(-t * 26) + 46
    phase = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(phase) * env(n, 0.002, 0.12)


def snare(dur=0.28):
    n = int(dur * SR)
    noise = rng.standard_normal(n)
    # cheap high-pass
    hp = np.diff(np.concatenate([[0.0], noise]))
    tone = np.sin(2 * np.pi * 190 * np.arange(n) / SR) * 0.5
    return (hp * 0.55 + tone) * env(n, 0.001, 0.09)


def hat(dur=0.06, open_=False):
    n = int(dur * SR)
    noise = rng.standard_normal(n)
    hp = np.diff(np.concatenate([[0.0], noise, [0.0]]))[:n]
    return hp * env(n, 0.001, 0.03 if open_ else 0.012) * 0.6


def saw(freq, n, detune=0.0):
    t = np.arange(n) / SR
    return 2 * ((freq * (1 + detune) * t) % 1.0) - 1


def lowpass(x, cutoff=1200):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.zeros_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = a * acc + (1 - a) * x[i]
        y[i] = acc
    return y


def add(buf, sig, at):
    i = int(at * SR)
    if i < 0:
        return
    n = min(len(sig), len(buf) - i)
    if n > 0:
        buf[i:i + n] += sig[:n]


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def main():
    mix = np.zeros(N)
    # Am - F - C - G
    prog = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [48, 52, 55]), (55, [55, 59, 62])]

    for bar in range(BARS):
        t0 = bar * BAR
        root, chord = prog[bar % 4]
        section = "intro" if bar < 4 else "verse" if bar < 8 else "chorus" if bar < 20 else "outro"

        # pad everywhere
        n = int(BAR * SR)
        pad = np.zeros(n)
        for note in chord:
            pad += saw(midi(note + 12), n, 0.0) * 0.5
            pad += saw(midi(note + 12), n, 0.004) * 0.5
        pad = lowpass(pad, 900) * 0.10
        pad *= np.minimum(1.0, np.arange(n) / (0.25 * SR))
        add(mix, pad, t0)

        if section in ("verse", "chorus", "outro") or bar >= 2:
            for b in range(4):
                add(mix, kick() * (0.9 if section == "chorus" else 0.7), t0 + b * BEAT)
        if section in ("chorus", "verse"):
            add(mix, snare() * 0.55, t0 + 1 * BEAT)
            add(mix, snare() * 0.55, t0 + 3 * BEAT)
        if section != "intro":
            for b in range(8):
                add(mix, hat(open_=(b % 4 == 3)) * 0.35, t0 + b * BEAT / 2)

        if section in ("chorus", "verse"):
            n = int(BAR * SR)
            bass = saw(midi(root - 12), n) * 0.35
            bass = lowpass(bass, 260)
            bass *= np.exp(-np.arange(n) / SR / (BAR * 0.7))
            add(mix, bass, t0)

        if section == "chorus":
            # arpeggio lead, 1/8 notes
            pattern = [0, 1, 2, 3, 2, 1, 2, 0]
            for i in range(8):
                note = chord[pattern[i] % len(chord)] + 24
                n = int(BEAT / 2 * SR)
                sig = saw(midi(note), n) * env(n, 0.002, 0.07) * 0.16
                add(mix, sig, t0 + i * BEAT / 2)
            # extra snare fill on bar 20
            if bar == 19:
                for i in range(4):
                    add(mix, snare() * 0.4, t0 + 3 * BEAT + i * BEAT / 4)

    # fade in/out
    fade = int(0.4 * SR)
    mix[:fade] *= np.linspace(0, 1, fade)
    mix[-fade:] *= np.linspace(1, 0, fade)
    mix = mix / (np.max(np.abs(mix)) + 1e-9) * 0.85

    left = mix.copy()
    right = np.roll(mix, 90) * 0.35 + mix * 0.75
    stereo = np.stack([left, right], axis=1)
    pcm = (np.clip(stereo, -1, 1) * 32767).astype("<i2")

    with wave.open(OUT, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    print("wrote", OUT, round(TOTAL, 2), "s", pcm.shape)


if __name__ == "__main__":
    main()
