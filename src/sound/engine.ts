import { SPIN_MS } from "../display/motion";
import type { Cue } from "./cues";
import { TUNES } from "./melodies";
import { wheelTickTimes } from "./wheelTicks";

export type SoundSettings = { music: boolean; effects: boolean; volume: number };
export type SoundState = SoundSettings & { ready: boolean };

const STORAGE_KEY = "photo-match-sound";
const DEFAULTS: SoundSettings = { music: true, effects: true, volume: 0.7 };
const MUSIC_LEVEL = 0.22;
const EFFECTS_LEVEL = 0.8;

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function loadSettings(): SoundSettings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") };
  } catch {
    return DEFAULTS;
  }
}

/**
 * All game sound, synthesized in the browser: no audio files. Runs in the MC window,
 * which is allowed to play sound once the MC has clicked or typed on it.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private musicDuck!: GainNode;
  private effectsBus!: GainNode;
  private noise!: AudioBuffer;
  private settings = loadSettings();
  private active = false;
  private musicTimer: number | null = null;
  private musicRun: GainNode | null = null;
  private state: SoundState = { ...this.settings, ready: false };
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getState = () => this.state;

  private emit() {
    this.state = { ...this.settings, ready: this.ctx?.state === "running" };
    this.listeners.forEach((l) => l());
  }

  /** Browsers allow sound only after the person clicks or types on the page; call this on any of those. */
  unlock() {
    if (!this.ctx) this.build();
    if (this.ctx!.state === "suspended") void this.ctx!.resume();
  }

  /** Music plays only while the MC screen is open and signed in. */
  setActive(active: boolean) {
    this.active = active;
    this.syncMusic();
  }

  update(change: Partial<SoundSettings>) {
    this.settings = { ...this.settings, ...change };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    this.applyLevels();
    this.syncMusic();
    this.emit();
  }

  play(cue: Cue, wheel?: { degrees: number; slices: number }) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running" || !this.settings.effects) return;
    const at = ctx.currentTime + cue.delayMs / 1000;
    switch (cue.sound) {
      case "spin":
        if (!wheel) return;
        for (const ms of wheelTickTimes(wheel.degrees, wheel.slices)) this.tick(at + ms / 1000);
        this.bell(hz(88), at + SPIN_MS / 1000, 1.4, 0.35);
        this.bell(hz(95), at + SPIN_MS / 1000 + 0.06, 1.2, 0.15);
        return;
      case "flip":
        return this.whoosh(at);
      case "match":
        this.duck(at, 1.4);
        [72, 76, 79, 84].forEach((m, i) => this.bell(hz(m), at + i * 0.08, 1.1, 0.45));
        [88, 91, 96].forEach((m, i) => this.bell(hz(m), at + 0.34 + i * 0.05, 0.8, 0.14));
        return;
      case "miss":
        this.duck(at, 2.2);
        return this.sadTrombone(at);
      case "win":
        this.duck(at, 3.5);
        return this.fanfare(at);
    }
  }

  // ---------- Setup ----------

  private build() {
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.effectsBus = ctx.createGain();
    this.effectsBus.connect(this.master);
    this.musicDuck = ctx.createGain();
    this.musicDuck.connect(this.master);
    this.musicBus = ctx.createGain();
    this.musicBus.connect(this.musicDuck);
    // A soft echo makes the music box feel like it's in the room.
    const echo = ctx.createDelay(1);
    echo.delayTime.value = 0.32;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const echoLevel = ctx.createGain();
    echoLevel.gain.value = 0.45;
    this.musicBus.connect(echo);
    echo.connect(feedback);
    feedback.connect(echo);
    echo.connect(echoLevel);
    echoLevel.connect(this.musicDuck);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    ctx.addEventListener("statechange", () => {
      this.syncMusic();
      this.emit();
    });
    this.applyLevels();
    this.emit();
  }

  private applyLevels() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Squared so the slider feels even to the ear.
    this.master.gain.setTargetAtTime(this.settings.volume ** 2, now, 0.03);
    this.effectsBus.gain.setTargetAtTime(this.settings.effects ? EFFECTS_LEVEL : 0, now, 0.03);
    this.musicBus.gain.setTargetAtTime(MUSIC_LEVEL, now, 0.03);
  }

  // ---------- Music ----------

  private syncMusic() {
    const shouldPlay = this.active && this.settings.music && this.ctx?.state === "running";
    if (shouldPlay && this.musicTimer === null) this.startMusic();
    if (!shouldPlay && this.musicTimer !== null) this.stopMusic();
  }

  private startMusic() {
    const ctx = this.ctx!;
    const run = ctx.createGain();
    run.connect(this.musicBus);
    this.musicRun = run;
    let tune = 0;
    let i = 0;
    let t = ctx.currentTime + 0.4;
    const schedule = () => {
      // If the timer was held up, skip ahead rather than play a pile of late notes at once.
      if (t < ctx.currentTime) t = ctx.currentTime + 0.05;
      while (t < ctx.currentTime + 1.5) {
        const { bpm, notes } = TUNES[tune];
        const beat = 60 / bpm;
        if (i >= notes.length) {
          tune = (tune + 1) % TUNES.length;
          i = 0;
          t += 3 * beat;
          continue;
        }
        const note = notes[i++];
        if (note.midi !== null) this.musicBox(run, hz(note.midi), t, note.beats * beat);
        t += note.beats * beat;
      }
    };
    schedule();
    this.musicTimer = window.setInterval(schedule, 250);
  }

  private stopMusic() {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    const run = this.musicRun;
    this.musicRun = null;
    if (!run || !this.ctx) return;
    run.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    window.setTimeout(() => run.disconnect(), 600);
  }

  private duck(at: number, seconds: number) {
    const g = this.musicDuck.gain;
    g.cancelScheduledValues(at);
    g.setTargetAtTime(0.25, at, 0.05);
    g.setTargetAtTime(1, at + seconds, 0.4);
  }

  // ---------- Instruments ----------

  private envelope(out: AudioNode, at: number, peak: number, decay: number, attack = 0.005) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    g.connect(out);
    return g;
  }

  private osc(type: OscillatorType, freq: number, out: AudioNode, at: number, stopAt: number) {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    o.connect(out);
    o.start(at);
    o.stop(stopAt);
    return o;
  }

  private musicBox(out: AudioNode, freq: number, at: number, length: number) {
    const decay = Math.max(0.7, length * 1.8);
    const env = this.envelope(out, at, 0.5, decay);
    this.osc("sine", freq, env, at, at + decay + 0.05);
    const shine = this.envelope(out, at, 0.12, decay * 0.4);
    this.osc("sine", freq * 2, shine, at, at + decay + 0.05);
  }

  private bell(freq: number, at: number, decay: number, peak: number) {
    const env = this.envelope(this.effectsBus, at, peak, decay);
    this.osc("sine", freq, env, at, at + decay + 0.05);
    const partial = this.envelope(this.effectsBus, at, peak * 0.3, decay * 0.5);
    this.osc("sine", freq * 2.76, partial, at, at + decay + 0.05);
  }

  private tick(at: number) {
    const env = this.envelope(this.effectsBus, at, 0.22, 0.03, 0.001);
    this.osc("square", 1900, env, at, at + 0.05);
  }

  private whoosh(at: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(500, at);
    filter.frequency.exponentialRampToValueAtTime(3200, at + 0.18);
    src.connect(filter);
    // Band-passed noise loses most of its energy, so it needs a stronger push than the tones.
    filter.connect(this.envelope(this.effectsBus, at, 2, 0.22, 0.03));
    src.start(at);
    src.stop(at + 0.3);
  }

  private brass(freq: number, at: number, length: number, peak: number, out: AudioNode = this.effectsBus) {
    const ctx = this.ctx!;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 1;
    filter.frequency.setValueAtTime(700, at);
    filter.frequency.exponentialRampToValueAtTime(2600, at + 0.06);
    filter.frequency.exponentialRampToValueAtTime(1400, at + length);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(peak, at + 0.03);
    env.gain.setValueAtTime(peak, at + Math.max(0.03, length - 0.08));
    env.gain.exponentialRampToValueAtTime(0.0001, at + length + 0.12);
    filter.connect(env);
    env.connect(out);
    this.osc("sawtooth", freq, filter, at, at + length + 0.15);
    this.osc("sawtooth", freq * 1.004, filter, at, at + length + 0.15);
  }

  private sadTrombone(at: number) {
    const ctx = this.ctx!;
    const steps: [number, number][] = [
      [62, 0.32],
      [61, 0.32],
      [60, 0.32],
      [59, 1.1],
    ];
    let t = at;
    steps.forEach(([midi, length], i) => {
      const last = i === steps.length - 1;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = 3;
      filter.frequency.setValueAtTime(400, t);
      filter.frequency.exponentialRampToValueAtTime(1100, t + 0.08);
      filter.frequency.exponentialRampToValueAtTime(last ? 300 : 700, t + length);
      const env = this.envelope(this.effectsBus, t, 0.5, length, 0.04);
      filter.connect(env);
      const o = this.osc("sawtooth", hz(midi), filter, t, t + length + 0.1);
      o.frequency.exponentialRampToValueAtTime(hz(midi - 0.4), t + length);
      if (last) {
        // The last, long "waaah" wobbles.
        const wobble = ctx.createOscillator();
        wobble.frequency.value = 5.5;
        const depth = ctx.createGain();
        depth.gain.value = 4;
        wobble.connect(depth);
        depth.connect(o.frequency);
        wobble.start(t);
        wobble.stop(t + length + 0.1);
      }
      t += length;
    });
  }

  private fanfare(at: number) {
    const line: [number, number, number][] = [
      [67, 0, 0.13],
      [72, 0.15, 0.13],
      [76, 0.3, 0.13],
      [79, 0.45, 0.38],
      [76, 0.9, 0.14],
      [79, 1.07, 1.0],
    ];
    for (const [midi, start, length] of line) this.brass(hz(midi), at + start, length, 0.32);
    for (const midi of [60, 64, 67]) this.brass(hz(midi), at + 1.07, 1.0, 0.14);
    [84, 88, 91, 96].forEach((m, i) => this.bell(hz(m), at + 1.1 + i * 0.07, 1.2, 0.12));
  }
}

export const sound = new SoundEngine();
