// Ember vs Tide — tiny WebAudio synth: kicks, whistle, post clang,
// crowd roar on goals. No audio files, created lazily on first gesture.

let ctx = null;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain, filterFreq, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = filterFreq; filter.Q.value = 0.7;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
}

export function playCue(cue) {
  if (!ctx) return;
  switch (cue) {
    case 'kick': tone(120, 0.09, 'sine', 0.16, 55); break;
    case 'tackle': noise(0.12, 0.10, 500); tone(80, 0.1, 'triangle', 0.1, 50); break;
    case 'post': tone(1180, 0.5, 'triangle', 0.10, 1140); tone(1770, 0.32, 'sine', 0.05); break;
    case 'save': noise(0.16, 0.12, 900); tone(200, 0.12, 'sine', 0.08, 120); break;
    case 'whistle':
      tone(2350, 0.28, 'square', 0.035);
      tone(2350, 0.28, 'square', 0.03, null, 0.02);
      break;
    case 'goal':
      noise(1.6, 0.22, 1100);           // crowd roar
      noise(1.2, 0.14, 700, 0.15);
      tone(523, 0.22, 'triangle', 0.10);
      tone(659, 0.22, 'triangle', 0.10, null, 0.14);
      tone(784, 0.4, 'triangle', 0.12, null, 0.28);
      break;
  }
}
