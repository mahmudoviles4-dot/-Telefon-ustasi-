/**
 * Procedural Web Audio synthesizer for realistic electronics repair workshop SFX.
 * Zero external audio files required.
 */
class WorkshopAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private heatGain: GainNode | null = null;
  private heatFilter: BiquadFilterNode | null = null;
  private heatSource: AudioBufferSourceNode | null = null;
  public muted = false;
  public volume = 0.7;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 0.8;
    }
    this.noiseBuffer = buf;
  }

  private outGain(scale = 1): number {
    if (this.muted) return 0;
    return Math.max(0.0001, this.volume * scale);
  }

  playClick(pitch = 900) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.35, now + 0.035);
    g.gain.setValueAtTime(this.outGain(0.18), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playScrewdriver(tighten = false) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const count = 4;
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const base = tighten ? 420 + i * 45 : 620 - i * 40;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.65, t + 0.032);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 2.2;
      g.gain.setValueAtTime(this.outGain(0.11), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
      osc.connect(filter).connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.042);
    }
    // Magnetic tray metallic tick at end
    const tick = ctx.createOscillator();
    const tg = ctx.createGain();
    tick.type = 'sine';
    tick.frequency.setValueAtTime(tighten ? 1400 : 2850, now + 0.24);
    tg.gain.setValueAtTime(this.outGain(0.07), now + 0.24);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.29);
    tick.connect(tg).connect(ctx.destination);
    tick.start(now + 0.24);
    tick.stop(now + 0.3);
  }

  playMetalClink() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    [2100, 3420, 4800].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(this.outGain(0.06 / (i + 1)), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09 + i * 0.02);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    });
  }

  playGlassCrack() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(this.outGain(0.3), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.15);
  }

  playSuctionPop() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.08);
    g.gain.setValueAtTime(this.outGain(0.24), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playPrySnap() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1350, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.03);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1600;
    g.gain.setValueAtTime(this.outGain(0.14), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(f).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  setHeatGunActive(active: boolean, tempC = 180) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    if (active && !this.muted) {
      if (!this.heatSource) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 1.4;
        const g = ctx.createGain();
        g.gain.value = 0.0001;
        src.connect(filter).connect(g).connect(ctx.destination);
        src.start();
        this.heatSource = src;
        this.heatFilter = filter;
        this.heatGain = g;
      }
      const freq = 320 + ((tempC - 100) / 250) * 580;
      this.heatFilter?.frequency.setTargetAtTime(freq, ctx.currentTime, 0.05);
      this.heatGain?.gain.setTargetAtTime(this.outGain(0.22), ctx.currentTime, 0.06);
    } else if (this.heatGain) {
      this.heatGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
    }
  }

  playSolderSizzle() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 3400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(this.outGain(0.22), now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.38);
  }

  playBrushScrub() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2100;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(this.outGain(0.14), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.18);
  }

  playMultimeterBeep(isShort = false) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(isShort ? 2680 : 1920, now);
    g.gain.setValueAtTime(this.outGain(isShort ? 0.09 : 0.05), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (isShort ? 0.24 : 0.09));
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isShort ? 0.26 : 0.1));
  }

  playVibration() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, now);
    g.gain.setValueAtTime(this.outGain(0.22), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playPhoneStartup() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(this.outGain(0.12), t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  playChargingChime() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const t = now + i * 0.1;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(this.outGain(0.14), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playSpeakerTest(damaged = false) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, i) => {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = damaged ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(damaged ? freq * (0.9 + Math.random() * 0.18) : freq, t);
      g.gain.setValueAtTime(this.outGain(damaged ? 0.07 : 0.12), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  playSuccess() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(this.outGain(0.14), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  playWarning() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    [320, 240].forEach((freq, i) => {
      const t = now + i * 0.12;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(this.outGain(0.1), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }
}

export const audio = new WorkshopAudio();
