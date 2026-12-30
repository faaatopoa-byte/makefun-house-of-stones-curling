// audio-synth.js — every sound is synthesised with WebAudio, no audio files:
// granite rumble while a stone slides, the clack of a takeout, brush swish
// while sweeping, and a crowd swell when points land.

export class CurlingAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.rumbleGain = null;
    this.brushGain = null;
  }

  ensureStarted() {
    if (this.context || typeof window === 'undefined') return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.rumbleGain = this.makeNoiseLoop(90, 0);
    this.brushGain = this.makeNoiseLoop(2400, 0);
  }

  makeNoiseLoop(filterFrequency, initialGain) {
    const ctx = this.context;
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterFrequency < 500 ? 'lowpass' : 'bandpass';
    filter.frequency.value = filterFrequency;
    const gain = ctx.createGain();
    gain.gain.value = initialGain;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    return gain;
  }

  setStoneRumble(speed) {
    if (!this.context || !this.rumbleGain) return;
    const target = this.muted ? 0 : Math.min(0.22, speed * 0.045);
    this.rumbleGain.gain.setTargetAtTime(target, this.context.currentTime, 0.08);
  }

  setBrushSwish(active) {
    if (!this.context || !this.brushGain) return;
    const target = this.muted || !active ? 0 : 0.09;
    this.brushGain.gain.setTargetAtTime(target, this.context.currentTime, 0.05);
  }

  playStoneClack(impactSpeed) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const oscillator = ctx.createOscillator();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(1900, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(700, ctx.currentTime + 0.07);
    const gain = ctx.createGain();
    const volume = Math.min(0.5, 0.12 + impactSpeed * 0.09);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.18);
  }

  playCrowdSwell(bigMoment) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const gain = this.makeNoiseLoop(600, 0);
    const peak = bigMoment ? 0.16 : 0.07;
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(peak, ctx.currentTime + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.8);
  }

  playReleaseWhistle() {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const oscillator = ctx.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.22);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.setStoneRumble(0);
      this.setBrushSwish(false);
    }
    return this.muted;
  }
}
