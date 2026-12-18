type AudioContextConstructor = typeof AudioContext;

interface WindowWithWebkitAudio extends Window {
  AudioContext?: AudioContextConstructor;
  webkitAudioContext?: AudioContextConstructor;
}

/**
 * Procedural Web Audio API sound synthesizer for Shed to Trillionaire.
 * Lazy-initializes AudioContext on first user gesture and gracefully no-ops
 * in headless/jsdom environments where Web Audio is unavailable.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  // Looping ambient sound nodes
  private windNodes: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private backroomsNodes: {
    osc1: OscillatorNode;
    osc2: OscillatorNode;
    gain: GainNode;
  } | null = null;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.playSkyDropWind(false);
      this.playBackroomsHum(false);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const win = window as WindowWithWebkitAudio;
      const Ctor = win.AudioContext ?? win.webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }

    const ctx = this.ctx;
    if (!ctx) return null;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Ignore autoplay restriction errors until next user gesture
      });
    }

    return ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.12,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public playClick(): void {
    const pitchJitter = 0.94 + Math.random() * 0.12;
    this.playTone(520 * pitchJitter, 0.06, 'triangle', 0.12, 0, 780 * pitchJitter);
  }

  public playCash(): void {
    this.playTone(880, 0.09, 'sine', 0.11, 0);
    this.playTone(1318.5, 0.16, 'triangle', 0.12, 0.06);
  }

  public playUpgrade(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.playTone(freq, 0.14, 'triangle', 0.11, i * 0.055);
    });
  }

  public playJump(): void {
    this.playTone(220, 0.14, 'sine', 0.1, 0, 560);
  }

  public playEnterBuilding(): void {
    this.playTone(330, 0.09, 'sine', 0.09, 0);
    this.playTone(493.88, 0.14, 'sine', 0.1, 0.07);
  }

  public playSecretFound(): void {
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((freq, i) => {
      this.playTone(freq, 0.22, 'sine', 0.12, i * 0.075);
    });
  }

  public playAlarm(): void {
    this.playTone(620, 0.16, 'sawtooth', 0.08, 0, 440);
    this.playTone(620, 0.16, 'sawtooth', 0.08, 0.2, 440);
  }

  public playZap(): void {
    this.playTone(1400, 0.12, 'sawtooth', 0.1, 0, 180);
    this.playTone(900, 0.08, 'square', 0.06, 0.04, 240);
  }

  public playSkyDropWind(active: boolean): void {
    if (!active) {
      if (this.windNodes && this.ctx) {
        try {
          this.windNodes.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
          this.windNodes.source.stop(this.ctx.currentTime + 0.25);
        } catch {
          // Node may already be stopped
        }
      }
      this.windNodes = null;
      return;
    }

    if (this.windNodes) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const source = ctx.createBufferSource();
    source.buffer = this.createNoiseBuffer(ctx, 2.0);
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.35);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.windNodes = { source, gain };
  }

  public playBackroomsHum(active: boolean): void {
    if (!active) {
      if (this.backroomsNodes && this.ctx) {
        try {
          this.backroomsNodes.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
          this.backroomsNodes.osc1.stop(this.ctx.currentTime + 0.25);
          this.backroomsNodes.osc2.stop(this.ctx.currentTime + 0.25);
        } catch {
          // Nodes may already be stopped
        }
      }
      this.backroomsNodes = null;
      return;
    }

    if (this.backroomsNodes) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sine';
    osc1.frequency.value = 60;
    osc2.frequency.value = 120.5;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 0.4);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();

    this.backroomsNodes = { osc1, osc2, gain };
  }

  public playExplosion(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.createNoiseBuffer(ctx, 0.6);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(60, now + 0.55);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    source.start(now);
    source.stop(now + 0.6);

    this.playTone(110, 0.4, 'sine', 0.16, 0, 35);
  }

  public playVictoryFanfare(): void {
    const melody: { freq: number; delay: number; dur: number }[] = [
      { freq: 523.25, delay: 0.0, dur: 0.14 },
      { freq: 659.25, delay: 0.12, dur: 0.14 },
      { freq: 783.99, delay: 0.24, dur: 0.14 },
      { freq: 1046.5, delay: 0.36, dur: 0.45 },
      { freq: 783.99, delay: 0.46, dur: 0.2 },
      { freq: 1046.5, delay: 0.62, dur: 0.55 },
    ];
    for (const note of melody) {
      this.playTone(note.freq, note.dur, 'triangle', 0.14, note.delay);
    }
  }
}

export const audioEngine = new AudioEngine();
