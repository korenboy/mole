/* Generates original short UI sounds as 16-bit PCM mono WAV (22050 Hz). Run: node scripts/generate-sounds.mjs */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 22050;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');
mkdirSync(OUT, { recursive: true });

// Deterministic noise so output is reproducible.
let seed = 12345;
const noise = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 0x80000000 - 1;
};

const buf = (sec) => new Float32Array(Math.round(sec * RATE));
const env = (t, attack, decay) => (t < attack ? t / attack : Math.exp(-(t - attack) * decay));

function tone(
  out,
  { start = 0, dur, freq, freqEnd = freq, gain = 0.6, attack = 0.005, decay = 8, type = 'sine' },
) {
  const s0 = Math.round(start * RATE);
  const n = Math.round(dur * RATE);
  let phase = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / RATE;
    const f = freq + ((freqEnd - freq) * i) / n;
    phase += (2 * Math.PI * f) / RATE;
    let v = Math.sin(phase);
    if (type === 'tri') v = (2 / Math.PI) * Math.asin(v);
    if (type === 'sq') v = Math.tanh(v * 3) * 0.7;
    const fade = Math.min(1, (n - i) / (0.01 * RATE));
    out[s0 + i] += v * env(t, attack, decay) * gain * fade;
  }
}

function noiseBurst(out, { start = 0, dur, gain = 0.4, attack = 0.002, decay = 20, lp = 0.3 }) {
  const s0 = Math.round(start * RATE);
  const n = Math.round(dur * RATE);
  let prev = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / RATE;
    prev += lp * (noise() - prev);
    out[s0 + i] += prev * env(t, attack, decay) * gain;
  }
}

function write(name, samples) {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const norm = peak > 0.95 ? 0.95 / peak : 1;
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) =>
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * norm)) * 32767), i * 2),
  );
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  const file = join(OUT, `${name}.wav`);
  writeFileSync(file, Buffer.concat([h, data]));
  console.log(`${name}.wav ${Math.round((44 + data.length) / 1024)} KB`);
}

// stamp: low thud + noise transient
{
  const o = buf(0.45);
  tone(o, { dur: 0.4, freq: 130, freqEnd: 48, gain: 0.9, attack: 0.002, decay: 9 });
  noiseBurst(o, { dur: 0.12, gain: 0.5, decay: 35, lp: 0.15 });
  write('stamp', o);
}
// reveal: paper swish (filtered noise swell) + soft rise
{
  const o = buf(0.5);
  const n = o.length;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    prev += (0.08 + 0.4 * t) * (noise() - prev);
    o[i] += prev * Math.sin(Math.PI * t) ** 1.5 * 0.7;
  }
  tone(o, { start: 0.18, dur: 0.25, freq: 520, freqEnd: 780, gain: 0.12, attack: 0.05, decay: 6 });
  write('reveal', o);
}
// tick: very short soft click
{
  const o = buf(0.06);
  tone(o, { dur: 0.05, freq: 1400, gain: 0.5, attack: 0.001, decay: 70 });
  noiseBurst(o, { dur: 0.02, gain: 0.15, decay: 120, lp: 0.6 });
  write('tick', o);
}
// timerEnd: 3 beeps
{
  const o = buf(1.15);
  for (let k = 0; k < 3; k++) {
    tone(o, {
      start: k * 0.38,
      dur: 0.28,
      freq: 880,
      gain: 0.55,
      attack: 0.005,
      decay: 3,
      type: 'sq',
    });
    tone(o, { start: k * 0.38, dur: 0.28, freq: 1320, gain: 0.15, attack: 0.005, decay: 4 });
  }
  write('timerEnd', o);
}
// success: rising major arpeggio chime
{
  const o = buf(0.9);
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    tone(o, {
      start: i * 0.1,
      dur: 0.6,
      freq: f,
      gain: 0.35,
      attack: 0.004,
      decay: 5,
      type: 'tri',
    });
    tone(o, { start: i * 0.1, dur: 0.6, freq: f * 2, gain: 0.08, attack: 0.004, decay: 7 });
  });
  write('success', o);
}
// fail: falling low tone
{
  const o = buf(0.7);
  tone(o, { dur: 0.6, freq: 220, freqEnd: 110, gain: 0.6, attack: 0.01, decay: 4, type: 'tri' });
  tone(o, {
    start: 0.12,
    dur: 0.5,
    freq: 165,
    freqEnd: 82,
    gain: 0.35,
    attack: 0.01,
    decay: 4,
    type: 'tri',
  });
  write('fail', o);
}
// tap: tiny click
{
  const o = buf(0.05);
  tone(o, { dur: 0.04, freq: 900, freqEnd: 600, gain: 0.45, attack: 0.001, decay: 80 });
  write('tap', o);
}
