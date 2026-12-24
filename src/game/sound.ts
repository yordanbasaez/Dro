// Synthesized Web Audio API sound effects (zero external audio files needed)

let audioCtx: AudioContext | null = null;
let muted = false;

export function setSoundMuted(value: boolean) {
  muted = value;
}

export function isSoundMuted(): boolean {
  return muted;
}

function getCtx(): AudioContext | null {
  if (muted) return null;
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  freq: number,
  endFreq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.08,
  delay = 0
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function noiseBurst(duration: number, volume = 0.05, filterFreq = 900, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, now);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(now);
}

export const sfx = {
  click() {
    tone(520, 420, 0.06, 'sine', 0.05);
  },
  selectSpell() {
    tone(440, 660, 0.09, 'triangle', 0.06);
  },
  step() {
    tone(190, 110, 0.07, 'triangle', 0.045);
  },
  portalOpen() {
    tone(320, 980, 0.22, 'sine', 0.08);
    tone(480, 1260, 0.25, 'triangle', 0.05, 0.04);
  },
  portalWarp() {
    tone(920, 260, 0.16, 'sine', 0.08);
    tone(320, 1100, 0.22, 'sine', 0.07, 0.08);
  },
  slash() {
    noiseBurst(0.14, 0.08, 1200);
    tone(280, 95, 0.14, 'sawtooth', 0.07);
  },
  arrow() {
    tone(680, 240, 0.12, 'triangle', 0.06);
    noiseBurst(0.09, 0.045, 2200, 0.03);
  },
  gunshot(tier: 'miss' | 'red' | 'green' | 'yellow' = 'miss') {
    // Punchy revolver crack + powder snap
    noiseBurst(0.18, 0.12, 750);
    noiseBurst(0.09, 0.1, 2100, 0.01);
    tone(240, 52, 0.19, 'sawtooth', 0.11);
    if (tier === 'red') {
      tone(440, 520, 0.12, 'triangle', 0.06, 0.05);
    } else if (tier === 'green') {
      tone(523.25, 659.25, 0.16, 'triangle', 0.075, 0.05);
      tone(659.25, 783.99, 0.18, 'sine', 0.06, 0.11);
    } else if (tier === 'yellow') {
      // Western brass ricochet bell for +200% crit!
      tone(880, 1320, 0.24, 'triangle', 0.09, 0.04);
      tone(1320, 1760, 0.28, 'sine', 0.075, 0.1);
      tone(1046.5, 1046.5, 0.34, 'sine', 0.06, 0.18);
    }
  },
  fire() {
    noiseBurst(0.28, 0.09, 420);
    tone(180, 65, 0.26, 'sawtooth', 0.07);
  },
  water() {
    tone(420, 740, 0.16, 'sine', 0.07);
    noiseBurst(0.18, 0.05, 1600, 0.04);
  },
  earth() {
    tone(130, 52, 0.24, 'square', 0.06);
    noiseBurst(0.2, 0.08, 300);
  },
  air() {
    noiseBurst(0.22, 0.07, 1900);
    tone(520, 880, 0.15, 'sine', 0.045);
  },
  heal() {
    tone(440, 554, 0.14, 'sine', 0.06);
    tone(554, 659, 0.16, 'sine', 0.06, 0.09);
    tone(659, 880, 0.22, 'sine', 0.06, 0.18);
  },
  shield() {
    tone(310, 465, 0.15, 'triangle', 0.07);
    tone(620, 620, 0.18, 'sine', 0.05, 0.06);
  },
  dragonRoar() {
    tone(150, 58, 0.42, 'sawtooth', 0.09);
    noiseBurst(0.38, 0.09, 360, 0.04);
  },
  howl() {
    tone(240, 480, 0.22, 'sawtooth', 0.06);
    tone(480, 320, 0.28, 'triangle', 0.06, 0.16);
    noiseBurst(0.18, 0.05, 800, 0.04);
  },
  fusionRoar() {
    tone(110, 260, 0.2, 'sawtooth', 0.1);
    tone(260, 72, 0.42, 'sawtooth', 0.11, 0.16);
    noiseBurst(0.36, 0.11, 520, 0.1);
    tone(523.25, 783.99, 0.24, 'triangle', 0.07, 0.22);
  },
  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => tone(n, n * 1.02, 0.28, 'triangle', 0.08, idx * 0.1));
  },
  defeat() {
    const notes = [330, 293.66, 246.94, 196];
    notes.forEach((n, idx) => tone(n, n * 0.96, 0.3, 'sawtooth', 0.06, idx * 0.12));
  },
  levelUp() {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => tone(n, n, 0.22, 'sine', 0.08, idx * 0.08));
  },
};
