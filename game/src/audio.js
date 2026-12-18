// All sound is synthesized with WebAudio — no audio files. Short card
// flips, lane-clash thuds, shield chimes, win/lose jingles, and a quiet
// two-oscillator pad under the duel. M or the speaker button mutes.

let ctx = null;
let master = null;
let padNodes = null;
export let muted = false;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  } catch { return false; }
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

function tone(freq, dur, { type = 'sine', gain = 0.2, slide = 0, delay = 0 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(amp).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, { gain = 0.15, freq = 1800, delay = 0 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const amp = ctx.createGain(); amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(master);
  src.start(t0);
}

export const sfx = {
  flip()   { noise(0.09, { gain: 0.12, freq: 2600 }); tone(620, 0.07, { type: 'triangle', gain: 0.05, slide: 240 }); },
  place()  { noise(0.07, { gain: 0.16, freq: 500 }); tone(150, 0.12, { type: 'sine', gain: 0.22, slide: -60 }); },
  select() { tone(880, 0.06, { type: 'triangle', gain: 0.08 }); },
  denied() { tone(190, 0.14, { type: 'square', gain: 0.06, slide: -60 }); },
  shield() { tone(1046, 0.18, { type: 'triangle', gain: 0.12 }); tone(1568, 0.22, { type: 'triangle', gain: 0.08, delay: 0.05 }); },
  burn()   { noise(0.25, { gain: 0.14, freq: 900 }); tone(320, 0.25, { type: 'sawtooth', gain: 0.05, slide: -180 }); },
  draw()   { noise(0.08, { gain: 0.08, freq: 3200 }); },
  steal()  { tone(740, 0.16, { type: 'triangle', gain: 0.1, slide: -320 }); },
  heal()   { tone(523, 0.16, { type: 'sine', gain: 0.1 }); tone(784, 0.2, { type: 'sine', gain: 0.1, delay: 0.07 }); },
  combo(n) { tone(660 + n * 160, 0.14, { type: 'triangle', gain: 0.14 }); tone(990 + n * 160, 0.16, { type: 'triangle', gain: 0.1, delay: 0.05 }); },
  clash()  { noise(0.16, { gain: 0.2, freq: 700 }); tone(110, 0.22, { type: 'sine', gain: 0.3, slide: -50 }); },
  hurt()   { tone(220, 0.2, { type: 'sawtooth', gain: 0.1, slide: -110 }); },
  draft()  { [523, 659, 784].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.1, delay: i * 0.07 })); },
  win()    { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, { type: 'triangle', gain: 0.16, delay: i * 0.13 })); },
  lose()   { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, { type: 'triangle', gain: 0.16, delay: i * 0.17 })); },
};

/** A slow, warm pad (A minor) that breathes under the duel. */
export function startPad() {
  if (!ensure() || padNodes) return;
  const gain = ctx.createGain(); gain.gain.value = 0.045;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
  gain.connect(filter).connect(master);
  const oscs = [110, 164.8, 220].map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i === 2 ? 'triangle' : 'sine';
    o.frequency.value = f;
    o.detune.value = i * 4 - 4;
    o.connect(gain); o.start();
    return o;
  });
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.08;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain).connect(gain.gain); lfo.start();
  padNodes = { oscs, lfo, gain };
}
