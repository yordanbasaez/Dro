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
  spartanGuard() {
    // Deep bronze horn warcry + shield clang + forceful release boom
    tone(110, 146.83, 0.34, 'sawtooth', 0.075, 0);
    tone(164.81, 220, 0.36, 'sawtooth', 0.06, 0.02);
    tone(520, 190, 0.18, 'triangle', 0.09, 0.16);
    noiseBurst(0.28, 0.11, 480, 0.18);
    tone(130, 48, 0.32, 'square', 0.065, 0.2);
  },
  spartanDrag() {
    // Heavy spear launch whoosh + chain yank + floor slam
    noiseBurst(0.22, 0.085, 1650, 0);
    tone(420, 140, 0.2, 'sawtooth', 0.065, 0);
    tone(220, 560, 0.18, 'triangle', 0.075, 0.26);
    noiseBurst(0.16, 0.07, 1100, 0.26);
  },
  spartanFireCharge() {
    // Roaring fiery dash + metallic shield smash
    noiseBurst(0.34, 0.11, 520, 0);
    tone(160, 340, 0.18, 'sawtooth', 0.075, 0);
    tone(240, 62, 0.28, 'sawtooth', 0.095, 0.16);
    noiseBurst(0.2, 0.1, 340, 0.16);
  },
  spartanThrust() {
    // Razor-sharp spear thrust zip + bronze pierce ring
    noiseBurst(0.12, 0.09, 2400, 0);
    tone(620, 190, 0.14, 'sawtooth', 0.075, 0);
    tone(980, 440, 0.12, 'triangle', 0.065, 0.05);
  },
  spartanAuu() {
    // Stylized triple Spartan chorus chant "¡AU! ¡AU! ¡AU!" + heavy leap landing crack
    const ctx = getCtx();
    if (!ctx) return;
    const shout = (delay: number, pitch: number, dur: number) => {
      const now = ctx.currentTime + delay;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(3.2, now);
      // Formant sweep A (~680 Hz) -> U (~360 Hz)
      filter.frequency.setValueAtTime(680, now);
      filter.frequency.exponentialRampToValueAtTime(360, now + dur);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.14, now + 0.035);
      master.gain.setValueAtTime(0.12, now + dur * 0.55);
      master.gain.exponentialRampToValueAtTime(0.001, now + dur);

      const detunes = [1, 1.015, 0.985, 1.498];
      detunes.forEach((mult, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(pitch * mult, now);
        osc.frequency.exponentialRampToValueAtTime(pitch * mult * 0.92, now + dur);
        osc.connect(filter);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      });

      filter.connect(master);
      master.connect(ctx.destination);
      noiseBurst(dur * 0.85, 0.055, 760, delay);
    };

    shout(0.0, 128, 0.25);
    shout(0.32, 134, 0.25);
    shout(0.64, 146, 0.34);

    // Ground crack slam on landing
    tone(120, 40, 0.34, 'square', 0.08, 0.22);
    noiseBurst(0.26, 0.12, 260, 0.22);
  },
  rogueBurrow() {
    // Subterranean earth rumble + racing dirt crunch + pop-up emergence
    noiseBurst(0.42, 0.09, 280, 0);
    tone(95, 58, 0.36, 'sawtooth', 0.065, 0);
    noiseBurst(0.18, 0.075, 520, 0.18);
    tone(180, 460, 0.14, 'triangle', 0.08, 0.34);
    noiseBurst(0.16, 0.08, 920, 0.34);
  },
  rogueKick() {
    // Swift whip whoosh + heavy boot thud + outward blast push
    noiseBurst(0.14, 0.085, 1950, 0);
    tone(420, 72, 0.2, 'sawtooth', 0.1, 0.07);
    noiseBurst(0.2, 0.12, 420, 0.07);
    noiseBurst(0.18, 0.07, 1400, 0.14);
  },
  rogueDetonate() {
    // Classic TNT plunger clack -> rapid fuse spark -> comic KBOOM explosion
    tone(760, 320, 0.06, 'square', 0.07, 0);
    tone(220, 140, 0.08, 'triangle', 0.09, 0.06);
    noiseBurst(0.08, 0.08, 1800, 0.08);
    noiseBurst(0.54, 0.14, 320, 0.16);
    tone(160, 38, 0.48, 'sawtooth', 0.12, 0.16);
    noiseBurst(0.32, 0.1, 880, 0.2);
  },
  beastClaw() {
    // Three rapid slashing claw rips
    [0, 0.075, 0.15].forEach((d, idx) => {
      noiseBurst(0.11, 0.09, 1700 + idx * 240, d);
      tone(520 - idx * 55, 160, 0.1, 'sawtooth', 0.065, d);
    });
  },
  beastBite() {
    // Snapping heavy jaw crunch + feral low growl
    tone(180, 62, 0.2, 'sawtooth', 0.1, 0);
    noiseBurst(0.11, 0.12, 1150, 0.06);
    tone(420, 90, 0.1, 'square', 0.08, 0.07);
    noiseBurst(0.22, 0.09, 340, 0.09);
  },
  beastRoarLeap() {
    // Primal werewolf roar + leaping wind whoosh + seismic four-paw slam
    tone(150, 290, 0.18, 'sawtooth', 0.1, 0);
    tone(290, 74, 0.38, 'sawtooth', 0.11, 0.14);
    noiseBurst(0.34, 0.1, 560, 0.04);
    noiseBurst(0.24, 0.12, 260, 0.28);
    tone(125, 42, 0.32, 'square', 0.08, 0.28);
  },
  portalDash() {
    // Swift shimmering celeste Wakfu dash across portals
    tone(480, 1480, 0.14, 'sine', 0.09, 0);
    noiseBurst(0.18, 0.075, 2400, 0.02);
    tone(1220, 380, 0.16, 'triangle', 0.065, 0.08);
  },
  portalSweep() {
    // Descending vertical portal swallow sweep
    tone(960, 210, 0.3, 'sine', 0.09, 0);
    tone(680, 160, 0.28, 'triangle', 0.055, 0.04);
    noiseBurst(0.24, 0.055, 1400, 0.04);
  },
  wakfuKamehameha() {
    // Rising Wakfu charge -> massive beam blast -> staggered overhead lightning strikes
    tone(260, 920, 0.2, 'sine', 0.08, 0);
    tone(420, 1380, 0.2, 'triangle', 0.06, 0.02);
    // Main energy beam boom
    tone(180, 620, 0.42, 'sawtooth', 0.085, 0.18);
    noiseBurst(0.46, 0.11, 1600, 0.18);
    // Overhead portal Wakfu lightning rain
    [0.24, 0.34, 0.44, 0.54, 0.64].forEach((d, idx) => {
      noiseBurst(0.12, 0.09, 2600 + idx * 180, d);
      tone(1180 - idx * 70, 240, 0.13, 'sawtooth', 0.065, d);
    });
  },
  dimensionalTornado() {
    // Colossal sky portal tear + roaring swirling cyan cyclone vortex
    tone(180, 520, 0.32, 'sine', 0.09, 0);
    tone(110, 280, 0.72, 'sawtooth', 0.075, 0.06);
    noiseBurst(0.95, 0.12, 920, 0.08);
    noiseBurst(0.75, 0.09, 1950, 0.18);
    tone(880, 320, 0.58, 'triangle', 0.06, 0.26);
  },
};
