// Subtle procedural WebAudio sound effects for liep.io (soft tactile Diep pops, rail cracks, level chimes)

class SoundEngine {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.lastShotAt = 0;
    this.lastPopAt = 0;
    this.lastPickupAt = 0;
  }

  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playShot(kind = 'bullet', volume = 0.08) {
    const nowMs = performance.now();
    if (nowMs - this.lastShotAt < 42) return;
    this.lastShotAt = nowMs;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (kind === 'railSlug') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(680, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.14);
      gain.gain.setValueAtTime(volume * 1.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    } else if (kind === 'teslaArc') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(920, t);
      osc.frequency.exponentialRampToValueAtTime(260, t + 0.09);
      gain.gain.setValueAtTime(volume * 0.75, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
    } else if (kind === 'vortexOrb') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.22);
      gain.gain.setValueAtTime(volume * 1.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
    } else if (kind === 'plasmaBeam') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, t);
      osc.frequency.exponentialRampToValueAtTime(340, t + 0.06);
      gain.gain.setValueAtTime(volume * 0.5, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    } else if (kind === 'gojoBlue') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(115, t + 0.18);
      gain.gain.setValueAtTime(volume * 1.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    } else if (kind === 'gojoRed') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.16);
      gain.gain.setValueAtTime(volume * 1.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    } else {
      osc.type = 'triangle';
      const base = kind === 'heavy' ? 135 : 220 + Math.random() * 45;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.085);
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  playPop(big = false) {
    const nowMs = performance.now();
    if (!big && nowMs - this.lastPopAt < 55) return;
    this.lastPopAt = nowMs;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(big ? 240 : 420 + Math.random() * 140, t);
    osc.frequency.exponentialRampToValueAtTime(big ? 62 : 180, t + (big ? 0.19 : 0.07));
    gain.gain.setValueAtTime(big ? 0.14 : 0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.20 : 0.075));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  playPickup(big = false) {
    const nowMs = performance.now();
    if (!big && nowMs - this.lastPickupAt < 42) return;
    this.lastPickupAt = nowMs;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = big ? 620 : 540 + Math.random() * 170;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.42, t + (big ? 0.11 : 0.065));
    gain.gain.setValueAtTime(big ? 0.095 : 0.052, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.12 : 0.075));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playLevelUp(apex = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const notes = apex ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const t = ctx.currentTime + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playBossWarn() {
    const ctx = this.ensure();
    if (!ctx) return;
    [146.8, 138.6].forEach((freq, idx) => {
      const t = ctx.currentTime + idx * 0.22;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  playGojoPurple() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Deep imaginary warp + high resonant harmonic discharge
    [98, 293.66, 587.33].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 44 : freq * 1.45, t + 0.42);
      gain.gain.setValueAtTime(idx === 0 ? 0.13 : 0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  playDomainExpansion() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Iconic crystalline Six Eyes chime + deep cosmic void drop
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, t);
    sub.frequency.exponentialRampToValueAtTime(36, t + 0.72);
    subG.gain.setValueAtTime(0.16, t);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 0.78);
    sub.connect(subG);
    subG.connect(ctx.destination);
    sub.start(t);
    sub.stop(t + 0.8);

    [784, 1174.66, 1567.98].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.055);
      gain.gain.setValueAtTime(0.07, t + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.055 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.055);
      osc.stop(t + idx * 0.055 + 0.58);
    });
  }

  playBoost() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.14);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  playPortal() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    [340, 680].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.04);
      osc.frequency.exponentialRampToValueAtTime(f * 1.85, t + i * 0.04 + 0.18);
      gain.gain.setValueAtTime(0.085, t + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.04 + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + i * 0.04);
      osc.stop(t + i * 0.04 + 0.22);
    });
  }

  playStreak(tier = 1) {
    const ctx = this.ensure();
    if (!ctx) return;
    const base = 440 * Math.pow(1.06, Math.min(8, tier));
    const notes = tier >= 3 ? [base, base * 1.25, base * 1.5, base * 2] : [base, base * 1.25, base * 1.5];
    notes.forEach((freq, idx) => {
      const t = ctx.currentTime + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.095, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playAchievement() {
    const ctx = this.ensure();
    if (!ctx) return;
    [587.33, 739.99, 880, 1174.66].forEach((freq, idx) => {
      const t = ctx.currentTime + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playVictory() {
    const ctx = this.ensure();
    if (!ctx) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      const t = ctx.currentTime + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.105, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }
}

export const sfx = new SoundEngine();
