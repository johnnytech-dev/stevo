import type { AudioHooks } from "./scene";

/**
 * Synthesised sounds for the rover (no audio files, so no third-party assets or licences):
 * an engine hum that follows speed, crash and landing thuds, a horn, and short chimes for
 * opening a stop, achievements, checkpoints and laps. Must be created after a user gesture.
 * This module is loaded lazily, only once the visitor interacts.
 */
export class RoverAudio implements AudioHooks {
  private ctx: AudioContext;
  private master: GainNode;
  private engineGain: GainNode;
  private engineFilter: BiquadFilterNode;
  private oscillators: OscillatorNode[];
  private noise: AudioBuffer;
  private lastImpact = 0;

  /** Pass a context created inside the gesture handler so the browser allows it to play. */
  constructor(muted: boolean, ctx?: AudioContext) {
    this.ctx = ctx ?? new AudioContext();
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

  /** Soft thud when the rover lands after a jump or ramp. */
  land(strength: number) {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.12 + strength * 0.25, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.26);
    this.impact(0.25 + strength * 0.35);
  }

  /** Plays a short sequence of soft bell-like notes. */
  private chime(notes: number[], spacing: number, volume: number, type: OscillatorType = "triangle") {
    const start = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      const t = start + i * spacing;
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(volume, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  /** Arriving at a stop and its panel opening. */
  padOpen() {
    this.chime([523.25, 783.99], 0.07, 0.07, "sine");
  }

  achievement() {
    this.chime([659.25, 830.61, 987.77, 1318.5], 0.08, 0.06);
  }

  checkpoint() {
    this.chime([880], 0.05, 0.07, "sine");
  }

  lap(best: boolean) {
    this.chime(best ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99], 0.09, 0.07);
  }

  /** Pauses all sound (tab hidden) and resumes it. */
  suspend() {
    if (this.ctx.state === "running") void this.ctx.suspend();
  }

  resume() {
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(muted: boolean) {
    this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }

  close() {
    void this.ctx.close();
  }
}
