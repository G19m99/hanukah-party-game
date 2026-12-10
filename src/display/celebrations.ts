import { CELEBRATIONS, type Celebration } from "../../convex/logic";
import { CELEBRATION_MS, OUTCOME_DELAY_MS } from "./motion";
import type { Outcome } from "./reactions";

/** A celebration the projector can draw, or "plain": just the saying (an older game picked none). */
export type Scene = Celebration | "plain";

/** How long a scene runs: from when the photo shows until the celebration is over. */
export const SCENE_S = (CELEBRATION_MS - OUTCOME_DELAY_MS) / 1000;

/** The scene for a result: the celebration the game picked, if it belongs to the outcome. */
export function sceneFor(outcome: Outcome, celebration: string | undefined): Scene {
  const fits = (CELEBRATIONS[outcome] as readonly string[]).includes(celebration ?? "");
  return fits ? (celebration as Celebration) : "plain";
}

/**
 * One moving thing in a scene. Position is in % of the screen (or of its group), size in vh;
 * the look and the motion come from `.piece.<kind>` in celebration.css.
 */
export type Piece = {
  kind:
    | "bill"
    | "coin"
    | "sparkle"
    | "confetti"
    | "puff"
    | "star"
    | "dizzy"
    | "chirp"
    | "bar"
    | "shell"
    | "spark"
    | "flame"
    | "ember"
    | "pixel"
    | "swirl"
    | "drip"
    | "sob"
    | "tear";
  glyph?: string;
  left: number;
  top: number;
  size: number;
  delay: number;
  duration: number;
  /** Travel in vw and vh, turn in degrees, colour as a hue: each kind uses the ones it needs. */
  dx?: number;
  dy?: number;
  spin?: number;
  hue?: number;
};

const pick = <T>(items: readonly T[], random: () => number) => items[Math.floor(random() * items.length)];
const between = (lo: number, hi: number, random: () => number) => lo + random() * (hi - lo);

/** Rocket flight, shared with the CSS: it leaves at 0.1 s and is off the screen 1.3 s later. */
export const ROCKET = { start: 0.1, flight: 1.3 } as const;
/** Where the error windows pop up (% of the screen), one every quarter second. */
export const ERROR_WINDOWS = [
  { text: "Error 404: match not found", left: 5, top: 13 },
  { text: "match.exe stopped responding", left: 56, top: 9 },
  { text: "Task failed successfully", left: 10, top: 58 },
  { text: "Those two photos don't match", left: 58, top: 60 },
  { text: "Did you try turning it off?", left: 31, top: 30 },
  { text: "Not enough latkes to continue", left: 36, top: 72 },
] as const;
export const ERROR_STEP_S = 0.25;
/** When the hammer lands, in seconds into the scene (the CSS and the jingle use the same times). */
export const BONKS = [0.45, 1.35] as const;
/** Fireworks: when each shell leaves the ground, and how long it takes to burst. */
export const FIREWORK_SHELLS = [0, 0.3, 0.6, 0.9, 1.2] as const;
export const FIREWORK_RISE = 0.6;
/** The dreidel spins from 0.35 s and lands on gimel at 1.7 s. */
export const DREIDEL_LANDS = 1.7;
/** Menorah: the shamash, then the eight candles left to right, then they all flare. */
export const MENORAH = { shamash: 0.45, first: 0.65, step: 0.14, flare: 1.85 } as const;
export const LEVEL_UP_AT = 1.2;
/** Game over types out one letter at a time. */
export const GAME_OVER_TYPING = { from: 0.2, step: 0.09, letters: 9 } as const;
export const BANANA = { slip: 0.75, land: 1.2 } as const;
export const BALLOON = { letGo: 0.6, flop: 2.45 } as const;
export const DRAIN = { from: 0.8, gone: 2.2 } as const;
/** Melting: when each drip starts to run, and when the puddle splats. */
export const MELT_DRIPS = [0.8, 1.1, 1.4, 1.7, 2.0] as const;
export const MELT_SPLAT = 2.4;

/** The moving pieces for a scene, placed at random. Every one is done before the scene ends. */
export function piecesFor(scene: Scene, random: () => number): Piece[] {
  const r = (lo: number, hi: number) => between(lo, hi, random);
  const times = (n: number, make: (i: number) => Piece) => Array.from({ length: n }, (_, i) => make(i));
  switch (scene) {
    case "money":
      return times(22, () => ({
        kind: "bill",
        glyph: pick(["💸", "💰", "🤑", "💵"], random),
        left: r(0, 95),
        top: -16,
        size: r(6, 11),
        delay: r(0, 1.3),
        duration: r(1.3, 1.8),
        spin: r(15, 35),
      }));
    case "jackpot":
      // Gelt bursts out of the machine once the third reel stops.
      return times(20, () => ({
        kind: "coin",
        left: 50,
        top: 34,
        size: r(4, 7),
        delay: r(1.5, 1.62),
        duration: r(1.2, 1.45),
        dx: r(-48, 48),
        dy: r(-34, -12),
        spin: r(-720, 720),
      }));
    case "disco":
      return times(14, () => ({
        kind: "sparkle",
        glyph: "✨",
        left: r(3, 95),
        top: r(5, 80),
        size: r(4, 7),
        delay: r(0.4, 2.3),
        duration: 0.7,
      }));
    case "airhorn":
      // Two confetti cannons in the bottom corners: a small puff with the first blast, the big one with the long blast.
      return times(52, (i) => {
        const side = i % 2 === 0 ? 1 : -1;
        const big = i >= 16;
        return {
          kind: "confetti",
          left: side === 1 ? 4 : 94,
          top: 88,
          size: r(1.4, 2.4),
          delay: big ? r(0.56, 0.66) : r(0.02, 0.1),
          duration: r(2.0, 2.35),
          dx: side * r(big ? 12 : 5, big ? 48 : 20),
          dy: -r(big ? 55 : 25, big ? 88 : 45),
          spin: r(360, 1080) * side,
          hue: r(0, 360),
        };
      });
    case "rocket": {
      // Puffs of smoke along the rocket's path (its tail is near the bottom-left of the emoji).
      const puffs = times(9, (i) => {
        const f = 0.1 + i * 0.1;
        return {
          kind: "puff" as const,
          glyph: "💨",
          left: -10 + f * 120,
          top: 105 - f * 125 + 10,
          size: r(7, 10),
          delay: ROCKET.start + f * ROCKET.flight,
          duration: 1.2,
        };
      });
      const stars = times(14, () => ({
        kind: "star" as const,
        glyph: pick(["✨", "⭐", "🌟"], random),
        left: r(2, 95),
        top: r(4, 85),
        size: r(4, 7),
        delay: r(0.3, 2.2),
        duration: 0.8,
      }));
      return [...puffs, ...stars];
    }
    case "bonk":
      // Stars circling the headline after the first bonk.
      return times(4, (i) => ({
        kind: "dizzy",
        glyph: "💫",
        left: 50,
        top: 50,
        size: 8,
        delay: BONKS[0] + 0.05,
        duration: 2.5,
        spin: i * 90,
      }));
    case "crickets":
      return [0.3, 0.65, 1.0, 1.35, 1.7, 2.05, 2.4].map((delay, i) => ({
        kind: "chirp",
        glyph: "chirp",
        left: i % 2 === 0 ? 17 : 77,
        top: 66,
        size: 4.6,
        delay,
        duration: 0.7,
      }));
    case "crying": {
      const sobs = times(16, (i) => {
        const delay = r(0.05, 1.3);
        return {
          kind: "sob" as const,
          glyph: ["😭", "😢", "😭", "🥺"][i % 4],
          left: r(3, 90),
          top: r(4, 78),
          size: r(9, 15),
          delay,
          duration: 3.05 - delay,
        };
      });
      const tears = times(14, () => ({
        kind: "tear" as const,
        glyph: "💧",
        left: r(5, 95),
        top: r(15, 55),
        size: r(2.5, 4),
        delay: r(0.5, 2.3),
        duration: 0.65,
      }));
      return [...sobs, ...tears];
    }
    case "fireworks":
      return FIREWORK_SHELLS.flatMap((t) => {
        const left = r(12, 88);
        const top = r(14, 42);
        const hue = r(0, 360);
        const shell: Piece = { kind: "shell", left, top: 100, size: 1.6, delay: t, duration: FIREWORK_RISE, dy: top - 100, hue };
        const sparks = times(20, (i): Piece => {
          const angle = (i / 20) * 2 * Math.PI + r(-0.12, 0.12);
          const reach = r(16, 27); // in vh; across, a vw is wider, so scale it to keep the burst round
          return {
            kind: "spark",
            left,
            top,
            size: r(1.8, 2.6),
            delay: t + FIREWORK_RISE,
            duration: r(1.0, 1.15),
            dx: Math.cos(angle) * reach * (9 / 16),
            dy: Math.sin(angle) * reach,
            hue: hue + r(-20, 20),
          };
        });
        return [shell, ...sparks];
      });
    case "dreidel":
      // The whole pot: gelt bursts out of the dreidel as it lands.
      return times(18, () => ({
        kind: "coin",
        left: 50,
        top: 34,
        size: r(4, 7),
        delay: DREIDEL_LANDS + r(0, 0.08),
        duration: r(1.15, 1.3),
        dx: r(-45, 45),
        dy: r(-30, -10),
        spin: r(-720, 720),
      }));
    case "menorah":
      return times(16, () => ({
        kind: "sparkle",
        glyph: "✨",
        left: r(22, 76),
        top: r(6, 45),
        size: r(4, 7),
        delay: MENORAH.flare + r(0, 0.5),
        duration: 0.7,
      }));
    case "fire": {
      const flames = times(16, (i) => ({
        kind: "flame" as const,
        glyph: "🔥",
        left: (i * 100) / 15 - 5 + r(-2, 2),
        top: 100,
        size: r(18, 30),
        delay: r(0, 0.25),
        duration: 2.8,
      }));
      const embers = times(26, () => ({
        kind: "ember" as const,
        left: r(0, 100),
        top: r(88, 98),
        size: r(0.8, 1.4),
        delay: r(0.25, 2.0),
        duration: r(0.7, 1.0),
        dx: r(-4, 4),
        dy: -r(35, 75),
      }));
      return [...flames, ...embers];
    }
    case "levelup":
      return times(20, (i) => {
        const angle = (i / 20) * 2 * Math.PI;
        const reach = r(18, 40);
        return {
          kind: "pixel",
          left: 50,
          top: 30,
          size: r(1.5, 2.6),
          delay: LEVEL_UP_AT + r(0, 0.1),
          duration: r(0.8, 1.1),
          dx: Math.cos(angle) * reach * (9 / 16),
          dy: Math.sin(angle) * reach,
          hue: [50, 190, 320, 120][i % 4],
        };
      });
    case "banana":
      // Seeing stars after landing on its back.
      return times(6, () => ({
        kind: "star",
        glyph: pick(["✨", "💫", "⭐"], random),
        left: r(30, 68),
        top: r(66, 84),
        size: r(4, 6),
        delay: BANANA.land + r(0, 0.4),
        duration: 0.8,
      }));
    case "drain":
      // Bits of water circling into the drain with the saying.
      return times(14, () => ({
        kind: "swirl",
        glyph: pick(["💧", "🫧"], random),
        left: 50,
        top: 52,
        size: r(3, 5),
        delay: r(0.3, 1.2),
        duration: r(1.2, 1.6),
        dx: r(25, 45),
        spin: r(0, 360),
      }));
    case "melt":
      // Drawn inside the saying, so `left` is across the saying, not the screen.
      return MELT_DRIPS.map((delay, i) => ({
        kind: "drip",
        left: 12 + i * 19 + r(-5, 5),
        top: 78,
        size: r(2.8, 4),
        delay,
        duration: 3.0 - delay,
        dy: r(14, 32),
      }));
    case "glitch":
      return times(16, () => ({
        kind: "bar",
        left: 0,
        top: r(0, 98),
        size: r(0.6, 6),
        delay: r(0, 2.2),
        duration: r(0.12, 0.4),
        dx: r(-4, 4),
        hue: pick([180, 300, 60], random),
      }));
    case "error":
    case "gameover":
    case "balloon":
    case "plain":
      return [];
  }
}
