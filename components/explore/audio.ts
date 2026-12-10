import type { AudioHooks } from "./scene";

/**
 * Synthesised sounds for the rover (no audio files): an engine hum that follows speed,
 * crash thuds and a horn. Must be created after a user gesture.
 */
export class RoverAudio implements AudioHooks {
  private ctx: AudioContext;
  private master: GainNode;
  private engineGain: GainNode;
  private engineFilter: BiquadFilterNode;
  private oscillators: OscillatorNode[];
  private noise: AudioBuffer;
  private lastImpact = 0;

  constructor(muted: boolean) {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = muted ? 0 : 0.8;
    this.master.connect(this.ctx.destination);

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 400;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);

    this.oscillators = [
      { type: "sawtooth" as OscillatorType, ratio: 1 },
      { type: "square" as OscillatorType, ratio: 0.5 },
    ].map(({ type, ratio }) => {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = 55 * ratio;
      osc.connect(this.engineFilter);
      osc.start();
      return osc;
    });

    // One second of white noise, reused for every crash.
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  engine(speed: number, throttle: boolean) {
    const now = this.ctx.currentTime;
    const base = 50 + speed * 130 + (throttle ? 12 : 0);
    this.oscillators[0].frequency.setTargetAtTime(base, now, 0.08);
    this.oscillators[1].frequency.setTargetAtTime(base * 0.5, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(350 + speed * 1500 + (throttle ? 250 : 0), now, 0.1);
    this.engineGain.gain.setTargetAtTime(0.025 + speed * 0.05 + (throttle ? 0.02 : 0), now, 0.1);
  }

  impact(strength: number) {
    const now = this.ctx.currentTime;
    if (now - this.lastImpact < 0.12) return;
    this.lastImpact = now;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 300 + strength * 700;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.6 * strength, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.32);
  }

  honk() {
    const now = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.15, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    gain.connect(this.master);
    for (const freq of [392, 494]) {
      const osc = this.ctx.createOscillator();
      osc.type = "square";
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  setMuted(muted: boolean) {
    this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }

  close() {
    void this.ctx.close();
  }
}
