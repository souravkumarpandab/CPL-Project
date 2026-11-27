class SoundEffects {
  constructor() {
    this.muted = false;
    this.ctx = null;
  }

  getContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration = 0.12, type = 'triangle', volume = 0.16, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  bid() {
    this.playTone(587.33, 0.08, 'triangle', 0.15, 0);
    this.playTone(880, 0.14, 'triangle', 0.18, 0.05);
  }

  sold() {
    // Celebratory chord + gavel slam
    this.playTone(150, 0.22, 'sine', 0.3, 0);
    this.playTone(523.25, 0.28, 'triangle', 0.18, 0.06);
    this.playTone(659.25, 0.28, 'triangle', 0.18, 0.14);
    this.playTone(783.99, 0.35, 'triangle', 0.2, 0.22);
    this.playTone(1046.5, 0.5, 'triangle', 0.22, 0.32);
  }

  unsold() {
    this.playTone(320, 0.18, 'sawtooth', 0.08, 0);
    this.playTone(230, 0.3, 'sawtooth', 0.08, 0.14);
  }

  nextPlayer() {
    this.playTone(440, 0.08, 'sine', 0.1, 0);
    this.playTone(660, 0.12, 'sine', 0.12, 0.06);
  }
}

export const soundFx = new SoundEffects();
