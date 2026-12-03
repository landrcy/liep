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
}

export const sfx = new SoundEngine();
