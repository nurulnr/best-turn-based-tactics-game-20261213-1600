// All sound is synthesized with Web Audio — no files, no network.
// A soft plucked-string loop under the battle, one-shot effects on top.
let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;
let step = 0;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return true;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', vol = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ensure()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.18, delay = 0, low = 400, high = 3000 } = {}) {
  if (!ensure()) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass';
  filter.frequency.setValueAtTime(low, t);
  filter.frequency.exponentialRampToValueAtTime(high, t + dur);
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

export const sfx = {
  select() { tone(660, 0.09, { type: 'triangle', vol: 0.12 }); },
  move() { noise(0.07, { vol: 0.05, low: 300, high: 700 }); },
  confirm() { tone(523, 0.1, { type: 'triangle', vol: 0.14 }); tone(784, 0.14, { type: 'triangle', vol: 0.12, delay: 0.07 }); },
  cancel() { tone(330, 0.1, { type: 'triangle', vol: 0.1, slideTo: 220 }); },
  sword() { noise(0.16, { vol: 0.22, low: 2400, high: 500 }); tone(180, 0.12, { type: 'square', vol: 0.06, slideTo: 90 }); },
  bow() { noise(0.12, { vol: 0.14, low: 900, high: 2600 }); tone(880, 0.1, { vol: 0.05, slideTo: 440 }); },
  magic() { tone(392, 0.35, { type: 'sawtooth', vol: 0.07, slideTo: 1175 }); noise(0.3, { vol: 0.1, low: 600, high: 3400 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.28, { type: 'sine', vol: 0.11, delay: i * 0.09 })); },
  hurt() { tone(160, 0.16, { type: 'square', vol: 0.1, slideTo: 80 }); },
  miss() { noise(0.14, { vol: 0.09, low: 1600, high: 3200 }); },
  fall() { tone(294, 0.4, { type: 'triangle', vol: 0.14, slideTo: 98 }); noise(0.3, { vol: 0.1, low: 200, high: 500 }); },
  horn(enemy) {
    const base = enemy ? 174 : 261;
    tone(base, 0.42, { type: 'sawtooth', vol: 0.08 });
    tone(base * 1.5, 0.42, { type: 'sawtooth', vol: 0.05, delay: 0.02 });
  },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.15, delay: i * 0.14 })); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, { type: 'triangle', vol: 0.14, delay: i * 0.17 })); },
};

// A slow dorian pluck pattern, quiet enough to think over.
const SCALE = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];
const PATTERN = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 2];
export function startMusic() {
  if (musicTimer || !ensure()) return;
  musicTimer = setInterval(() => {
    if (muted || !ctx || ctx.state !== 'running') return;
    const note = SCALE[PATTERN[step % PATTERN.length]];
    tone(note, 0.9, { type: 'triangle', vol: 0.045 });
    if (step % 8 === 0) tone(note / 2, 1.8, { type: 'sine', vol: 0.05 });
    step++;
  }, 460);
}
