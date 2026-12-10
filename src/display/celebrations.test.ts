import { describe, expect, test } from "vitest";
import { CELEBRATIONS } from "../../convex/logic";
import { CELEBRATION_MS, OUTCOME_DELAY_MS } from "./motion";
import { SCENE_S, piecesFor, sceneFor } from "./celebrations";

const ALL = [...CELEBRATIONS.match, ...CELEBRATIONS.miss];

describe("which scene plays", () => {
  test("the celebration the game picked, when it fits the outcome", () => {
    expect(sceneFor("match", "disco")).toBe("disco");
    expect(sceneFor("miss", "glitch")).toBe("glitch");
  });

  test("just the saying when the game picked none, or one for the other outcome", () => {
    expect(sceneFor("match", undefined)).toBe("plain");
    expect(sceneFor("miss", "money")).toBe("plain");
    expect(sceneFor("match", "kazoo")).toBe("plain");
  });
});

describe("scene timing and pieces", () => {
  test("a scene runs from when the photo shows until the celebration is over", () => {
    expect(SCENE_S).toBeCloseTo((CELEBRATION_MS - OUTCOME_DELAY_MS) / 1000);
  });

  test("every moving piece is done before the scene ends", () => {
    for (const kind of ALL) {
      for (const p of piecesFor(kind, Math.random)) {
        expect(p.delay + p.duration, kind).toBeLessThanOrEqual(SCENE_S);
      }
    }
  });

  test("money rain falls across the whole width of the screen", () => {
    const pieces = piecesFor("money", Math.random);
    expect(pieces.length).toBeGreaterThanOrEqual(16);
    for (const p of pieces) {
      expect(p.left).toBeGreaterThanOrEqual(0);
      expect(p.left).toBeLessThanOrEqual(100);
      expect(["💸", "💰", "🤑", "💵"]).toContain(p.glyph);
    }
  });

  test("the plain scene has nothing moving but the saying", () => {
    expect(piecesFor("plain", Math.random)).toEqual([]);
  });
});
