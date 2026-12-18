// Sintetizador de efeitos sonoros estilo Videogame + Tabuleiro usando Web Audio API
class SoundEffectsService {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureCtx(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.08, delay = 0) {
    const ctx = this.ensureCtx();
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

  playMenuHover() {
    this.playTone(520, 0.045, 'triangle', 0.03);
  }

  playMenuSelect() {
    this.playTone(660, 0.06, 'triangle', 0.06, 0);
    this.playTone(880, 0.09, 'triangle', 0.06, 0.05);
  }

  playMove() {
    this.playTone(240, 0.06, 'sine', 0.1, 0);
    this.playTone(170, 0.05, 'triangle', 0.06, 0.02);
  }

  playCapture() {
    this.playTone(320, 0.06, 'sawtooth', 0.07, 0);
    this.playTone(180, 0.09, 'triangle', 0.1, 0.03);
  }

  playCheck() {
    this.playTone(740, 0.08, 'square', 0.05, 0);
    this.playTone(987, 0.14, 'square', 0.05, 0.07);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this.playTone(n, 0.18, 'triangle', 0.09, idx * 0.1));
  }

  playDefeat() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => this.playTone(n, 0.22, 'sine', 0.08, idx * 0.12));
  }

  playCoachGood() {
    this.playTone(587.33, 0.08, 'triangle', 0.06, 0);
    this.playTone(880, 0.14, 'triangle', 0.06, 0.07);
  }

  playCoachWarn() {
    this.playTone(330, 0.1, 'sawtooth', 0.05, 0);
    this.playTone(277.18, 0.14, 'sawtooth', 0.05, 0.08);
  }
}

export const sfx = new SoundEffectsService();
