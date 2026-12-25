// Tiny quiz-show stings with WebAudio. Starts only after a tap, and stays quiet if audio is refused.
let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(value: boolean): void {
  muted = value;
}

export function unlockAudio(): void {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq: number, start: number, length: number, type: OscillatorType, gain = 0.16): void {
  if (!ctx || muted) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = ctx.currentTime + start;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + length + 0.05);
}

export function stingRight(): void {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.32, "triangle"));
}

export function stingWrong(): void {
  tone(196, 0, 0.18, "square", 0.08);
  tone(147, 0.16, 0.3, "square", 0.08);
}

export function hornHonk(): void {
  tone(392, 0, 0.12, "sawtooth", 0.06);
  tone(392, 0.16, 0.12, "sawtooth", 0.06);
}
