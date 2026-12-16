class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, endFreq: number, duration: number, type: OscillatorType = 'square', vol = 0.08) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), ctx.currentTime + duration);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  shoot() { this.playTone(620, 260, 0.06, 'square', 0.045); }
  hit() { this.playTone(180, 70, 0.08, 'sawtooth', 0.065); }
  crit() { this.playTone(880, 420, 0.09, 'triangle', 0.075); }
  graze() { this.playTone(1350, 1800, 0.035, 'sine', 0.035); }
  laser() { this.playTone(320, 95, 0.28, 'sawtooth', 0.09); }
  dash() { this.playTone(320, 740, 0.12, 'triangle', 0.08); }
  skill() { this.playTone(440, 880, 0.22, 'sawtooth', 0.09); }
  coin() { this.playTone(980, 1480, 0.1, 'sine', 0.07); }
  levelUp() {
    this.playTone(523, 659, 0.12, 'square', 0.08);
    setTimeout(() => this.playTone(659, 784, 0.12, 'square', 0.08), 100);
    setTimeout(() => this.playTone(784, 1046, 0.22, 'square', 0.09), 200);
  }
  bossWarn() {
    this.playTone(160, 110, 0.3, 'sawtooth', 0.1);
    setTimeout(() => this.playTone(160, 110, 0.3, 'sawtooth', 0.1), 320);
  }
  victory() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.playTone(f, f * 1.05, 0.18, 'triangle', 0.09), i * 130);
    });
  }
}

export const sfx = new SoundEngine();
