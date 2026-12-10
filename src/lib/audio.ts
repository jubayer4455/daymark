import type { AmbientSound } from '../types';

class FocusAudioEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private currentMode: AmbientSound = 'off';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setAmbient(mode: AmbientSound): void {
    if (mode === this.currentMode && this.sourceNode) return;
    this.stopAmbient();
    this.currentMode = mode;
    if (mode === 'off') return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Generate soft brown/pink noise offline with zero external audio files.
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      data[i] = lastOut * (mode === 'brown' ? 3.2 : 2.1);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = mode === 'brown' ? 'lowpass' : 'bandpass';
    filter.frequency.value = mode === 'brown' ? 340 : 950;
    filter.Q.value = mode === 'brown' ? 0.7 : 0.45;

    const gain = ctx.createGain();
    gain.gain.value = mode === 'brown' ? 0.16 : 0.1;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.sourceNode = src;
    this.gainNode = gain;
  }

  stopAmbient(): void {
    try {
      this.sourceNode?.stop();
      this.sourceNode?.disconnect();
      this.gainNode?.disconnect();
    } catch {
      // Ignore already stopped audio nodes
    }
    this.sourceNode = null;
    this.gainNode = null;
    this.currentMode = 'off';
  }

  playChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.72);
    });
  }
}

export const focusAudio = new FocusAudioEngine();
