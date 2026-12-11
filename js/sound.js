// Opt-in sound. Off by default; everything is synthesised (no audio files).
// Road hum that rises with scroll speed, a soft relay tick on slot changes, a whoosh past each board.
let ctx = null, master = null, hum = null, hiss = null, on = false;

function noiseBuffer(c, brown) {
  const len = c.sampleRate * 2; const b = c.createBuffer(1, len, c.sampleRate); const d = b.getChannelData(0); let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  return b;
}
function loop(buf, type, freq, q = 0.7) {
  const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(); return { g, f };
}
function init() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  hum = loop(noiseBuffer(ctx, true), 'lowpass', 140);
  hiss = loop(noiseBuffer(ctx, false), 'bandpass', 1800, 0.6);
}
export function toggle() {
  if (!ctx) init();
  on = !on;
  if (on) ctx.resume();
  const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(on ? 0.7 : 0, t, 0.15);
  if (!on) setTimeout(() => { if (!on) ctx.suspend(); }, 600);
  return on;
}
export const isOn = () => on;
// speed: 0..1 from scroll velocity; inDrive: louder road while the drive is on screen
export function setSpeed(speed, inDrive) {
  if (!on) return; const t = ctx.currentTime; const base = inDrive ? 0.16 : 0.035;
  hum.g.gain.setTargetAtTime(base + speed * 0.22, t, 0.2);
  hiss.g.gain.setTargetAtTime((inDrive ? 0.012 : 0.003) + speed * 0.05, t, 0.2);
  hum.f.frequency.setTargetAtTime(110 + speed * 160, t, 0.3);
}
export function tick() {
  if (!on) return; const t = ctx.currentTime; const p = 0.95 + Math.random() * 0.1;
  const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 1900 * p;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400 * p; f.Q.value = 6;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + 0.06);
}
export function whoosh() {
  if (!on) return; const t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = noiseBuffer(ctx, false);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1600, t + 0.35); f.frequency.exponentialRampToValueAtTime(500, t + 0.8);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 0.9);
}
