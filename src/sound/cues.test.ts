import { describe, expect, test } from "vitest";
import { OUTCOME_DELAY_MS, soundCues, type SoundSnapshot } from "./cues";
import { CELEBRATION_MS, WINNER_DELAY_MS } from "../display/motion";

const base: SoundSnapshot = { phase: "playing", turn: "spin", spinSeq: 3, resultSeq: 2, revealed: 0 };

describe("soundCues", () => {
  test("nothing plays for the state the page first loads with", () => {
    expect(soundCues(null, base)).toEqual([]);
  });

  test("a spin plays the wheel sound right away", () => {
    expect(soundCues(base, { ...base, spinSeq: 4, turn: "pick" })).toEqual([{ sound: "spin", delayMs: 0 }]);
  });

  test("the first card plays a flip", () => {
    const picking = { ...base, turn: "pick" };
    expect(soundCues(picking, { ...picking, revealed: 1 })).toEqual([{ sound: "flip", delayMs: 0 }]);
  });

  test("the second card flips, then the result sound plays once the photo shows", () => {
    const one = { ...base, turn: "pick", revealed: 1 };
    expect(soundCues(one, { ...one, revealed: 2, turn: "result", resultSeq: 3, lastOutcome: "miss" })).toEqual([
      { sound: "flip", delayMs: 0 },
      { sound: "miss", delayMs: OUTCOME_DELAY_MS },
    ]);
    expect(soundCues(one, { ...one, revealed: 2, turn: "result", resultSeq: 3, lastOutcome: "match" })).toEqual([
      { sound: "flip", delayMs: 0 },
      { sound: "match", delayMs: OUTCOME_DELAY_MS },
    ]);
  });

  test("a result plays the jingle of the celebration the projector is showing", () => {
    const one = { ...base, turn: "pick", revealed: 1 };
    expect(
      soundCues(one, { ...one, revealed: 2, turn: "result", resultSeq: 3, lastOutcome: "miss", celebration: "bonk" }),
    ).toEqual([
      { sound: "flip", delayMs: 0 },
      { sound: "bonk", delayMs: OUTCOME_DELAY_MS },
    ]);
    expect(
      soundCues(one, { ...one, revealed: 2, turn: "result", resultSeq: 3, lastOutcome: "match", celebration: "money" }),
    ).toEqual([
      { sound: "flip", delayMs: 0 },
      { sound: "money", delayMs: OUTCOME_DELAY_MS },
    ]);
  });

  test("a celebration that doesn't fit the outcome falls back to the plain result sound", () => {
    const one = { ...base, turn: "pick", revealed: 1 };
    const odd = { ...one, revealed: 2, turn: "result", resultSeq: 3, lastOutcome: "miss" as const, celebration: "money" };
    expect(soundCues(one, odd)[1]).toEqual({ sound: "miss", delayMs: OUTCOME_DELAY_MS });
    expect(soundCues(one, { ...odd, celebration: "kazoo" })[1]).toEqual({ sound: "miss", delayMs: OUTCOME_DELAY_MS });
  });

  test("the last pair plays the match, then the fanfare when the winner screen appears", () => {
    const one = { ...base, turn: "pick", revealed: 1 };
    const done = { ...one, revealed: 2, turn: "result", resultSeq: 3, lastOutcome: "match" as const, phase: "finished" };
    expect(soundCues(one, done)).toEqual([
      { sound: "flip", delayMs: 0 },
      { sound: "match", delayMs: OUTCOME_DELAY_MS },
      { sound: "win", delayMs: WINNER_DELAY_MS },
    ]);
  });

  test("the winner's fanfare waits until the last pair's celebration is over", () => {
    expect(WINNER_DELAY_MS).toBeGreaterThanOrEqual(CELEBRATION_MS);
  });

  test("cards flipping back, an undo, or an unrelated update stay quiet", () => {
    const shown = { ...base, revealed: 2, turn: "result", lastOutcome: "miss" as const };
    expect(soundCues(shown, { ...shown, revealed: 0, turn: "spin", lastOutcome: undefined })).toEqual([]);
    const one = { ...base, turn: "pick", revealed: 1 };
    expect(soundCues(one, { ...one, revealed: 0 })).toEqual([]);
    expect(soundCues(base, { ...base })).toEqual([]);
  });

  test("going back to setup and starting a new board makes no sound by itself", () => {
    expect(soundCues({ ...base, phase: "finished" }, { ...base, phase: "setup" })).toEqual([]);
    expect(soundCues({ ...base, phase: "setup" }, { ...base, phase: "playing" })).toEqual([]);
  });
});
