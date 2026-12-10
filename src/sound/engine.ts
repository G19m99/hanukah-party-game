import { SPIN_MS } from "../display/motion";
import {
  BANANA,
  BALLOON,
  BONKS,
  DRAIN,
  DREIDEL_LANDS,
  ERROR_STEP_S,
  ERROR_WINDOWS,
  FIREWORK_RISE,
  FIREWORK_SHELLS,
  GAME_OVER_TYPING,
  LEVEL_UP_AT,
  MELT_DRIPS,
  MELT_SPLAT,
  MENORAH,
  ROCKET,
} from "../display/celebrations";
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
      // Celebrations: each jingle follows its scene on the projector (celebration.css).
      case "crying":
        this.duck(at, 2.4);
        return this.sadTrombone(at);
      default:
        this.duck(at, 3.2);
        return this.jingles[cue.sound](at);
    }
  }

  private readonly jingles = {
    money: (at: number) => this.money(at),
    jackpot: (at: number) => this.jackpot(at),
    disco: (at: number) => this.disco(at),
    airhorn: (at: number) => this.airhorn(at),
    rocket: (at: number) => this.rocket(at),
    error: (at: number) => this.errorBuzz(at),
    bonk: (at: number) => this.bonk(at),
    crickets: (at: number) => this.crickets(at),
    glitch: (at: number) => this.glitch(at),
    fireworks: (at: number) => this.fireworks(at),
    dreidel: (at: number) => this.dreidel(at),
    menorah: (at: number) => this.menorah(at),
    fire: (at: number) => this.onFire(at),
    levelup: (at: number) => this.levelUp(at),
    gameover: (at: number) => this.gameOver(at),
    banana: (at: number) => this.bananaSlip(at),
    balloon: (at: number) => this.balloonDeflate(at),
    drain: (at: number) => this.drainGurgle(at),
    melt: (at: number) => this.meltDown(at),
  };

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

  // ---------- Building blocks for the celebration jingles ----------

  /** Filtered noise: hats, claps, crashes, rumbles and wind. The frequency can sweep to `sweepTo`. */
  private noiseHit(
    at: number,
    length: number,
    peak: number,
    filter: { type: BiquadFilterType; freq: number; q?: number; sweepTo?: number },
    attack = 0.002,
  ) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filter.type;
    f.Q.value = filter.q ?? 1;
    f.frequency.setValueAtTime(filter.freq, at);
    if (filter.sweepTo) f.frequency.exponentialRampToValueAtTime(filter.sweepTo, at + length);
    src.connect(f);
    f.connect(this.envelope(this.effectsBus, at, peak, length, attack));
    src.start(at);
    src.stop(at + attack + length + 0.05);
  }

  /** A plain tone; `glideTo` bends the pitch over its length. */
  private beep(freq: number, at: number, length: number, peak: number, type: OscillatorType = "square", glideTo?: number) {
    const env = this.envelope(this.effectsBus, at, peak, length, 0.004);
    const o = this.osc(type, freq, env, at, at + length + 0.05);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + length);
  }

  private kick(at: number, peak = 0.7) {
    this.beep(150, at, 0.28, peak, "sine", 42);
  }

  private hat(at: number, peak = 0.25) {
    this.noiseHit(at, 0.045, peak, { type: "highpass", freq: 7000 });
  }

  private clap(at: number, peak = 0.6) {
    this.noiseHit(at, 0.13, peak, { type: "bandpass", freq: 1500, q: 0.9 });
  }

  /** A round, plucky bass note. */
  private bass(midi: number, at: number, length: number, peak = 0.35) {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 4;
    f.frequency.setValueAtTime(1400, at);
    f.frequency.exponentialRampToValueAtTime(260, at + length);
    f.connect(this.envelope(this.effectsBus, at, peak, length, 0.006));
    this.osc("sawtooth", hz(midi), f, at, at + length + 0.05);
  }

  // ---------- Celebration jingles (times are seconds into the scene) ----------

  /** Cash register, then a short funky riff. */
  private money(at: number) {
    this.noiseHit(at, 0.07, 1.2, { type: "bandpass", freq: 3800, q: 1.5 });
    this.bell(hz(91), at + 0.04, 0.9, 0.3);
    this.bell(hz(98), at + 0.08, 1.1, 0.25);
    this.noiseHit(at + 0.16, 0.22, 0.5, { type: "highpass", freq: 5000 });
    const step = 60 / 112 / 2;
    const t0 = at + 0.45;
    [40, 40, 43, 45, 47, 45, 43, 52, 40].forEach((m, i) => this.bass(m, t0 + i * step, i === 8 ? 0.5 : step * 0.9));
    for (const i of [1, 3, 5]) for (const m of [64, 67, 71]) this.brass(hz(m), t0 + i * step, 0.1, 0.09);
    for (const m of [64, 67, 71, 74]) this.brass(hz(m), t0 + 8 * step, 0.55, 0.09);
    [88, 91, 96, 100].forEach((m, i) => this.bell(hz(m), t0 + 8 * step + 0.1 + i * 0.06, 0.8, 0.1));
  }

  /** Reels ticking, a ding as each one stops, then the payout. */
  private jackpot(at: number) {
    const stops = [0.9, 1.2, 1.5];
    for (let t = 0.05; t < 1.5; t += 0.07) {
      const spinning = stops.filter((s) => s > t).length;
      this.tick(at + t);
      if (spinning === 0) break;
    }
    stops.forEach((s, i) => {
      this.noiseHit(at + s, 0.06, 0.6, { type: "lowpass", freq: 900 });
      this.bell(hz([79, 83, 86][i]), at + s, 0.7, 0.28);
    });
    [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => this.bell(hz(m), at + 1.55 + i * 0.06, 0.9, 0.2));
    for (let i = 0; i < 12; i++) this.bell(hz([96, 100, 98, 103][i % 4]), at + 1.95 + i * 0.065, 0.35, 0.08);
  }

  /** Four on the floor at 124 beats a minute, with an octave bassline. */
  private disco(at: number) {
    const beat = 60 / 124;
    this.beep(1800, at, 0.18, 0.1, "square", 300);
    this.beep(1800, at + 0.22, 0.18, 0.08, "square", 300);
    for (let b = 0; b < 6; b++) {
      const t = at + 0.45 + b * beat;
      this.kick(t);
      this.hat(t + beat / 2);
      if (b % 2 === 1) this.clap(t);
      const root = b < 4 ? 40 : 45;
      this.bass(root, t, beat * 0.45, 0.28);
      this.bass(root + 12, t + beat / 2, beat * 0.45, 0.24);
    }
    for (const m of [64, 67, 71]) this.brass(hz(m), at + 0.45 + 4 * beat, 0.3, 0.08);
  }

  /** BWAH, BWAH, BWAAAAAH, a confetti pop, then a quick brass flourish. */
  private airhorn(at: number) {
    const blast = (t: number, length: number) => {
      for (const [m, peak] of [
        [68, 0.13],
        [68.25, 0.11],
        [75, 0.1],
        [75.2, 0.08],
      ] as const) {
        const ctx = this.ctx!;
        const f = ctx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 3200;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t);
        env.gain.exponentialRampToValueAtTime(peak, t + 0.02);
        env.gain.setValueAtTime(peak, t + length - 0.05);
        env.gain.exponentialRampToValueAtTime(0.0001, t + length + 0.06);
        f.connect(env);
        env.connect(this.effectsBus);
        const o = this.osc("sawtooth", hz(m) * 0.9, f, t, t + length + 0.1);
        o.frequency.exponentialRampToValueAtTime(hz(m), t + 0.05);
      }
    };
    blast(at, 0.18);
    blast(at + 0.28, 0.18);
    blast(at + 0.56, 0.9);
    this.noiseHit(at + 0.02, 0.1, 0.5, { type: "bandpass", freq: 1200 });
    this.noiseHit(at + 0.58, 0.18, 0.9, { type: "bandpass", freq: 1100 });
    [72, 76, 79, 84].forEach((m, i) => this.brass(hz(m), at + 1.6 + i * 0.1, i === 3 ? 0.7 : 0.09, 0.2));
  }

  /** Lift-off rumble and whoosh with a rising arpeggio, and a sparkle as it reaches the moon. */
  private rocket(at: number) {
    const start = at + ROCKET.start;
    const flight = ROCKET.flight;
    this.noiseHit(start, flight, 1.8, { type: "lowpass", freq: 180, sweepTo: 600 }, 0.25);
    this.noiseHit(start, flight, 1.6, { type: "bandpass", freq: 300, q: 2, sweepTo: 5000 }, 0.4);
    [60, 64, 67, 72, 76, 79, 84, 88].forEach((m, i) => this.beep(hz(m), start + 0.05 + i * 0.12, 0.11, 0.17, "triangle"));
    const arrive = start + flight;
    this.bell(hz(84), arrive - 0.1, 1.3, 0.25);
    [96, 100, 103, 108].forEach((m, i) => this.bell(hz(m), arrive + i * 0.07, 0.7, 0.08));
  }

  /** A buzz for each error window, a bit higher each time, then an "uh-oh". */
  private errorBuzz(at: number) {
    ERROR_WINDOWS.forEach((_, i) => {
      const t = at + i * ERROR_STEP_S;
      this.beep(hz(50 + i), t, 0.16, 0.28);
      this.beep(hz(50.15 + i), t, 0.16, 0.2, "sawtooth");
    });
    this.beep(hz(64), at + 1.5, 0.15, 0.26);
    this.beep(hz(57), at + 1.68, 0.4, 0.3);
  }

  /** Whoosh, BONK, boing; a smaller second bonk; then birds tweeting round the saying. */
  private bonk(at: number) {
    this.whoosh(at + BONKS[0] - 0.25);
    BONKS.forEach((t, i) => {
      const size = i === 0 ? 1 : 0.6;
      this.beep(260, at + t, 0.2, 0.75 * size, "sine", 55);
      this.noiseHit(at + t, 0.05, 1.4 * size, { type: "bandpass", freq: 850, q: 3 });
      this.boing(at + t + 0.08, 0.6 + 0.2 * size, 0.3 * size);
    });
    for (const t of [1.95, 2.2, 2.45]) this.beep(2600, at + t, 0.09, 0.06, "sine", 3600);
  }

  private boing(at: number, length: number, peak: number) {
    const ctx = this.ctx!;
    const env = this.envelope(this.effectsBus, at, peak, length, 0.01);
    const o = this.osc("sine", 190, env, at, at + length + 0.05);
    o.frequency.exponentialRampToValueAtTime(330, at + length);
    const wobble = ctx.createOscillator();
    wobble.frequency.setValueAtTime(16, at);
    wobble.frequency.exponentialRampToValueAtTime(5, at + length);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(90, at);
    depth.gain.exponentialRampToValueAtTime(15, at + length);
    wobble.connect(depth);
    depth.connect(o.frequency);
    wobble.start(at);
    wobble.stop(at + length + 0.05);
  }

  /** Two crickets chirping in a quiet breeze. */
  private crickets(at: number) {
    this.noiseHit(at + 0.1, 2.8, 0.45, { type: "lowpass", freq: 420 }, 0.8);
    [0.3, 0.65, 1.0, 1.35, 1.7, 2.05, 2.4].forEach((t, i) => {
      const freq = i % 2 === 0 ? 4300 : 4750;
      for (let p = 0; p < 3; p++) this.beep(freq, at + t + p * 0.065, 0.035, 0.24, "sine");
    });
  }

  /** A crash, digital blips and stutters, then the power going down. */
  private glitch(at: number) {
    this.noiseHit(at, 0.5, 0.6, { type: "lowpass", freq: 8000, sweepTo: 300 });
    this.beep(90, at, 0.35, 0.35, "sine", 40);
    [1200, 300, 2400, 600, 1800, 150, 900, 3000, 450, 1500, 220, 2700].forEach((f, i) =>
      this.beep(f, at + 0.15 + i * 0.08, 0.045, 0.09),
    );
    for (let t = 0.95; t < 1.6; t += 0.06) this.noiseHit(at + t, 0.025, 0.45, { type: "bandpass", freq: 2500 });
    this.noiseHit(at + 1.7, 0.2, 0.6, { type: "highpass", freq: 1500 });
    this.beep(900, at + 2.35, 0.75, 0.22, "sawtooth", 35);
  }

  /** A pitch that wobbles: `rate` and `depth` (Hz) ramp from their first to their second value. */
  private vibrato(o: OscillatorNode, at: number, length: number, rate: [number, number], depth: [number, number]) {
    const ctx = this.ctx!;
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(rate[0], at);
    lfo.frequency.exponentialRampToValueAtTime(rate[1], at + length);
    const amount = ctx.createGain();
    amount.gain.setValueAtTime(depth[0], at);
    amount.gain.exponentialRampToValueAtTime(depth[1], at + length);
    lfo.connect(amount);
    amount.connect(o.frequency);
    lfo.start(at);
    lfo.stop(at + length + 0.05);
  }

  /** A crunchy guitar-ish chord. */
  private powerChord(midis: number[], at: number, length: number, peak: number) {
    const ctx = this.ctx!;
    const drive = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / 255) * 2 - 1) * 4);
    drive.curve = curve;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2200;
    const pre = ctx.createGain();
    pre.gain.value = 0.5;
    pre.connect(drive);
    drive.connect(tone);
    tone.connect(this.envelope(this.effectsBus, at, peak, length, 0.01));
    for (const m of midis) {
      this.osc("sawtooth", hz(m), pre, at, at + length + 0.05);
      this.osc("sawtooth", hz(m) * 1.006, pre, at, at + length + 0.05);
    }
  }

  /** Whistling shells, bangs and crackle. */
  private fireworks(at: number) {
    FIREWORK_SHELLS.forEach((t, i) => {
      const start = at + t;
      this.beep(500 + i * 60, start, FIREWORK_RISE * 0.95, 0.06, "sine", 1700 + i * 100);
      const burst = start + FIREWORK_RISE;
      this.noiseHit(burst, 0.5, 0.8, { type: "lowpass", freq: 1800, sweepTo: 350 });
      this.beep(75, burst, 0.35, 0.35, "sine", 35);
      [0.15, 0.19, 0.25, 0.28, 0.34, 0.39, 0.42, 0.48, 0.53, 0.59].forEach((c) =>
        this.noiseHit(burst + c, 0.02, 0.35, { type: "highpass", freq: 4000 }),
      );
    });
  }

  /** The dreidel whirrs, slowing down, then lands with a clunk and a ding, and the gelt pours out. */
  private dreidel(at: number) {
    const ctx = this.ctx!;
    this.whoosh(at);
    const spin = at + 0.35;
    const length = DREIDEL_LANDS - 0.35;
    const env = this.envelope(this.effectsBus, spin, 0.28, length, 0.05);
    const pulse = ctx.createGain();
    pulse.gain.value = 0.5;
    pulse.connect(env);
    const o = this.osc("triangle", 230, pulse, spin, spin + length + 0.05);
    o.frequency.exponentialRampToValueAtTime(150, spin + length);
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(24, spin);
    lfo.frequency.exponentialRampToValueAtTime(5, spin + length);
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth);
    depth.connect(pulse.gain);
    lfo.start(spin);
    lfo.stop(spin + length + 0.05);
    const land = at + DREIDEL_LANDS;
    this.noiseHit(land, 0.08, 0.8, { type: "lowpass", freq: 700 });
    this.bell(hz(84), land, 1.0, 0.25);
    this.bell(hz(91), land + 0.08, 1.0, 0.2);
    for (let i = 0; i < 12; i++) this.bell(hz([96, 100, 98, 103][i % 4]), land + 0.12 + i * 0.07, 0.35, 0.08);
  }

  /** A strike and a chime for each candle, rising up the scale, then all of them together. */
  private menorah(at: number) {
    const light = (t: number, midi: number) => {
      this.noiseHit(at + t, 0.05, 0.25, { type: "bandpass", freq: 2200 });
      this.bell(hz(midi), at + t + 0.02, 0.9, 0.2);
    };
    light(MENORAH.shamash, 67);
    [72, 74, 76, 77, 79, 81, 83, 84].forEach((m, i) => light(MENORAH.first + i * MENORAH.step, m));
    const flare = at + MENORAH.flare;
    for (const m of [84, 88, 91]) this.bell(hz(m), flare, 1.3, 0.16);
    [96, 100, 103, 108].forEach((m, i) => this.bell(hz(m), flare + 0.12 + i * 0.06, 0.8, 0.07));
    for (const m of [60, 64, 67]) this.brass(hz(m), flare, 0.9, 0.07);
  }

  /** WHOOSH, crackling flames and two crunchy power chords. */
  private onFire(at: number) {
    this.noiseHit(at, 0.5, 1.4, { type: "bandpass", freq: 200, q: 1.2, sweepTo: 3000 }, 0.15);
    for (let i = 0; i < 30; i++) {
      const t = 0.3 + i * 0.077 + ((i * 37) % 10) / 250;
      this.noiseHit(at + t, 0.025, 0.3 + ((i * 13) % 5) * 0.06, { type: "highpass", freq: 3000 });
    }
    this.powerChord([40, 47, 52], at + 0.45, 0.4, 0.24);
    this.powerChord([45, 52, 57], at + 0.9, 1.3, 0.24);
  }

  /** 8-bit: the XP bar ticks up, then a power-up tune. */
  private levelUp(at: number) {
    for (let i = 0; i < 12; i++) this.beep(hz(60 + i * 2), at + i * 0.1, 0.05, 0.14);
    const up = at + LEVEL_UP_AT;
    [72, 76, 79, 84, 88, 91].forEach((m, i) => this.beep(hz(m), up + i * 0.06, 0.06, 0.16));
    for (const m of [84, 88, 91]) this.beep(hz(m), up + 0.38, 0.45, 0.09);
    this.beep(hz(48), up + 0.38, 0.45, 0.35, "triangle");
  }

  /** 8-bit: the letters type out, then a sad tune that sinks and wobbles. */
  private gameOver(at: number) {
    for (let i = 0; i < GAME_OVER_TYPING.letters; i++) {
      this.beep(880, at + GAME_OVER_TYPING.from + i * GAME_OVER_TYPING.step, 0.03, 0.1);
    }
    const t = at + 1.05;
    [67, 64, 60].forEach((m, i) => {
      this.beep(hz(m), t + i * 0.22, 0.2, 0.2);
      this.beep(hz(m - 12), t + i * 0.22, 0.2, 0.3, "triangle");
    });
    const last = t + 0.66;
    const env = this.envelope(this.effectsBus, last, 0.2, 0.9, 0.01);
    const o = this.osc("square", hz(55), env, last, last + 0.95);
    o.frequency.exponentialRampToValueAtTime(hz(50), last + 0.9);
    this.vibrato(o, last, 0.9, [6, 6], [4, 12]);
  }

  /** A swish, a slide whistle up and down, and a thud. */
  private bananaSlip(at: number) {
    this.noiseHit(at + 0.3, 0.35, 0.4, { type: "bandpass", freq: 1500 });
    this.beep(500, at + BANANA.slip, 0.25, 0.22, "sine", 1800);
    this.beep(1800, at + BANANA.slip + 0.25, 0.4, 0.22, "sine", 350);
    const land = at + BANANA.land;
    this.beep(140, land, 0.3, 0.8, "sine", 40);
    this.noiseHit(land, 0.15, 0.9, { type: "lowpass", freq: 600 });
    for (const t of [1.6, 1.85, 2.1]) this.beep(2600, at + t, 0.09, 0.06, "sine", 3600);
  }

  /** It squeaks up, then the air rushes out in a wandering squeal, and it lands with a flop. */
  private balloonDeflate(at: number) {
    this.beep(300, at, 0.2, 0.08, "sine", 700);
    const start = at + BALLOON.letGo;
    const length = BALLOON.flop - BALLOON.letGo - 0.1;
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1400;
    f.Q.value = 0.8;
    f.connect(this.envelope(this.effectsBus, start, 0.6, length, 0.03));
    const o = this.osc("sawtooth", 800, f, start, start + length + 0.05);
    o.frequency.setValueCurveAtTime(new Float32Array([800, 1150, 650, 1000, 520, 900, 600, 760, 420, 380]), start, length);
    this.vibrato(o, start, length, [18, 9], [60, 30]);
    const flop = at + BALLOON.flop;
    this.beep(180, flop, 0.2, 0.35, "sine", 60);
    this.noiseHit(flop, 0.1, 0.4, { type: "lowpass", freq: 800 });
  }

  /** Gurgling water with bubbles, then a glug, glug. */
  private drainGurgle(at: number) {
    const ctx = this.ctx!;
    const start = at + 0.4;
    const length = DRAIN.gone - 0.4;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 4;
    f.frequency.value = 500;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 7;
    const depth = ctx.createGain();
    depth.gain.value = 250;
    lfo.connect(depth);
    depth.connect(f.frequency);
    src.connect(f);
    f.connect(this.envelope(this.effectsBus, start, 2.4, length, 0.2));
    src.start(start);
    src.stop(start + length + 0.3);
    lfo.start(start);
    lfo.stop(start + length + 0.3);
    [400, 650, 500, 820, 450, 700, 560, 900, 480, 760, 520, 640, 430, 880].forEach((freq, i) =>
      this.beep(freq, at + DRAIN.from - 0.35 + i * 0.12 + (i % 3) * 0.02, 0.05, 0.18, "sine", freq * 1.8),
    );
    for (const t of [DRAIN.gone + 0.05, DRAIN.gone + 0.25]) this.beep(320, at + t, 0.18, 0.35, "sine", 90);
  }

  /** A note that sags and warbles as it melts, with drips and a splat. */
  private meltDown(at: number) {
    const start = at + 0.6;
    const env = this.envelope(this.effectsBus, start, 0.38, 2.1, 0.1);
    const o = this.osc("triangle", 660, env, start, start + 2.25);
    o.frequency.exponentialRampToValueAtTime(220, start + 2.0);
    this.vibrato(o, start, 2.0, [5, 8], [5, 30]);
    for (const t of MELT_DRIPS) this.beep(1300, at + t + 0.1, 0.07, 0.25, "sine", 600);
    this.noiseHit(at + MELT_SPLAT, 0.2, 0.7, { type: "lowpass", freq: 900 });
  }
}

export const sound = new SoundEngine();
