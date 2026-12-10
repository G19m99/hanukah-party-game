import { describe, expect, test } from "vitest";
import { SAYINGS, createDeck, createSayings } from "./reactions";

/** A stand-in for Math.random that plays back the given numbers in a loop. */
function sequence(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

describe("a shuffled deck", () => {
  test("deals every item once before any repeats", () => {
    const draw = createDeck(["a", "b", "c", "d", "e"], Math.random);
    const round = Array.from({ length: 5 }, draw);
    expect([...round].sort()).toEqual(["a", "b", "c", "d", "e"]);
  });

  test("a new round never starts with the one that just ended the last round", () => {
    // 0.99 keeps the order a,b; 0 swaps it to b,a, which would repeat "b" back to back.
    const draw = createDeck(["a", "b"], sequence(0.99, 0));
    expect(Array.from({ length: 4 }, draw)).toEqual(["a", "b", "a", "b"]);
  });

  test("a deck of one just keeps dealing it", () => {
    const draw = createDeck(["only"], Math.random);
    expect([draw(), draw(), draw()]).toEqual(["only", "only", "only"]);
  });
});

describe("sayings", () => {
  test("keep the old favourites", () => {
    expect(SAYINGS.match).toContain("Mazel tov!");
    expect(SAYINGS.miss).toContain("Oy vey!");
    expect(SAYINGS.match).toHaveLength(6);
    expect(SAYINGS.miss).toHaveLength(6);
  });

  test("each one drawn belongs to the outcome", () => {
    const sayings = createSayings(Math.random);
    for (let i = 0; i < 20; i++) {
      expect(SAYINGS.match).toContain(sayings.draw("match"));
      expect(SAYINGS.miss).toContain(sayings.draw("miss"));
    }
  });

  test("go through every match saying before saying one again", () => {
    const sayings = createSayings(Math.random);
    const said = Array.from({ length: SAYINGS.match.length }, () => sayings.draw("match"));
    expect(new Set(said).size).toBe(SAYINGS.match.length);
  });
});
