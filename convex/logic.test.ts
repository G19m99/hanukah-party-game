import { describe, expect, test } from "vitest";
import {
  CELEBRATIONS,
  applyFlip,
  buildDeck,
  canAutoAdvance,
  canAutoSpin,
  nextTeam,
  pickCelebration,
  pickPlayer,
  undoLastFlip,
  type FlipState,
} from "./logic";

// Deterministic pseudo-random generator so shuffles are repeatable.
function seeded(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function counts(ids: string[]) {
  const m = new Map<string, number>();
  for (const id of ids) m.set(id, (m.get(id) ?? 0) + 1);
  return m;
}

describe("buildDeck", () => {
  test("each chosen photo appears exactly twice", () => {
    const deck = buildDeck(["a", "b", "c", "d", "e"], 3, seeded());
    expect(deck).toHaveLength(6);
    const c = counts(deck.map((d) => d.photoId));
    expect(c.size).toBe(3);
    for (const n of c.values()) expect(n).toBe(2);
    expect(deck.every((d) => d.matched === false)).toBe(true);
  });

  test("pairs capped at photo count", () => {
    const deck = buildDeck(["a", "b"], 10, seeded());
    expect(deck).toHaveLength(4);
    expect(deck.every((d) => d.photoId !== undefined)).toBe(true);
  });
});

describe("pickPlayer", () => {
  test("no repeats until all used, then resets", () => {
    const rand = seeded();
    const ids = ["a", "b", "c"];
    let used: string[] = [];
    const picked: string[] = [];
    for (let i = 0; i < 3; i++) {
      const r = pickPlayer(ids, used, rand)!;
      picked.push(r.playerId);
      used = r.used;
    }
    expect(new Set(picked).size).toBe(3);
    const fourth = pickPlayer(ids, used, rand)!;
    expect(fourth.used).toHaveLength(1);
    expect(ids).toContain(fourth.playerId);
  });

  test("ignores used ids of players no longer on the team", () => {
    const r = pickPlayer(["a"], ["gone"], seeded())!;
    expect(r.playerId).toBe("a");
  });

  test("empty team returns null", () => {
    expect(pickPlayer([], [], seeded())).toBeNull();
  });
});

function state(overrides: Partial<FlipState<string>> = {}): FlipState<string> {
  return {
    // cards 1&3 are photo x, 2&4 are photo y
    cards: [
      { photoId: "x", matched: false },
      { photoId: "y", matched: false },
      { photoId: "x", matched: false },
      { photoId: "y", matched: false },
    ],
    revealed: [],
    scores: [0, 0],
    currentTeam: 1,
    pointsPerMatch: 5,
    ...overrides,
  };
}

describe("applyFlip", () => {
  test("first card reveals", () => {
    const r = applyFlip(state(), 2);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.outcome).toBe("first");
    expect(r.state.revealed).toEqual([1]);
  });

  test("matching second card marks matched and scores", () => {
    const r = applyFlip(state({ revealed: [0] }), 3);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.outcome).toBe("match");
    expect(r.state.cards[0].matched).toBe(true);
    expect(r.state.cards[2].matched).toBe(true);
    expect(r.state.cards[0].matchedBy).toBe(1);
    expect(r.state.cards[2].matchedBy).toBe(1);
    expect(r.state.cards[1].matchedBy).toBeUndefined();
    expect(r.state.scores).toEqual([0, 5]);
    expect(r.state.revealed).toEqual([0, 2]);
    expect(r.finished).toBe(false);
  });

  test("non-matching second card is a miss", () => {
    const r = applyFlip(state({ revealed: [0] }), 2);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.outcome).toBe("miss");
    expect(r.state.revealed).toEqual([0, 1]);
    expect(r.state.scores).toEqual([0, 0]);
    expect(r.state.cards.every((c) => !c.matched)).toBe(true);
  });

  test("finished when last pair matched", () => {
    const s = state({
      cards: [
        { photoId: "x", matched: true },
        { photoId: "y", matched: false },
        { photoId: "x", matched: true },
        { photoId: "y", matched: false },
      ],
      revealed: [1],
    });
    const r = applyFlip(s, 4);
    expect(r.ok && r.finished).toBe(true);
  });

  test("rejects bad card numbers", () => {
    expect(applyFlip(state(), 0)).toEqual({ ok: false, error: "No card 0" });
    expect(applyFlip(state(), 5)).toEqual({ ok: false, error: "No card 5" });
    expect(applyFlip(state(), 1.5)).toEqual({ ok: false, error: "No card 1.5" });
    const matched = state({
      cards: [
        { photoId: "x", matched: true },
        { photoId: "y", matched: false },
        { photoId: "x", matched: true },
        { photoId: "y", matched: false },
      ],
    });
    expect(applyFlip(matched, 1)).toEqual({ ok: false, error: "Card 1 is already matched" });
    expect(applyFlip(state({ revealed: [0] }), 1)).toEqual({
      ok: false,
      error: "Card 1 is already face up",
    });
    expect(applyFlip(state({ revealed: [0, 1] }), 3)).toEqual({
      ok: false,
      error: "Two cards are up — press Next",
    });
  });

  test("does not mutate the input state", () => {
    const s = state({ revealed: [0] });
    applyFlip(s, 3);
    expect(s.revealed).toEqual([0]);
    expect(s.cards[0].matched).toBe(false);
    expect(s.scores).toEqual([0, 0]);
  });
});

describe("nextTeam", () => {
  test("match keeps team, miss switches", () => {
    expect(nextTeam(0, "match")).toBe(0);
    expect(nextTeam(1, "match")).toBe(1);
    expect(nextTeam(0, "miss")).toBe(1);
    expect(nextTeam(1, "miss")).toBe(0);
  });
});

describe("undoLastFlip", () => {
  test("nothing face up is an error", () => {
    expect(undoLastFlip(state())).toEqual({ ok: false, error: "Nothing to undo" });
  });

  test("single face-up card flips back down", () => {
    const r = undoLastFlip(state({ revealed: [2] }));
    expect(r.ok && r.state.revealed).toEqual([]);
  });

  test("after a miss, only the second card flips back", () => {
    const r = undoLastFlip(state({ revealed: [0, 1] }));
    expect(r.ok && r.state.revealed).toEqual([0]);
  });

  test("after a match, unmatches both cards and takes the points back", () => {
    const flipped = applyFlip(state({ revealed: [0] }), 3);
    if (!flipped.ok) throw new Error("setup failed");
    const r = undoLastFlip(flipped.state);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.revealed).toEqual([0]);
    expect(r.state.cards[0]).toEqual({ photoId: "x", matched: false });
    expect(r.state.cards[2]).toEqual({ photoId: "x", matched: false });
    expect(r.state.scores).toEqual([0, 0]);
  });
});

describe("auto-advance guards", () => {
  const base = { phase: "playing", turn: "result", resultSeq: 3, spinSeq: 5, revealed: [0, 1] } as const;

  test("advances when the result it was scheduled for is still showing", () => {
    expect(canAutoAdvance(base, 3)).toBe(true);
  });

  test("does nothing if the MC already pressed Next or undid", () => {
    expect(canAutoAdvance({ ...base, turn: "spin" }, 3)).toBe(false);
    expect(canAutoAdvance({ ...base, turn: "pick" }, 3)).toBe(false);
  });

  test("does nothing for an older result", () => {
    expect(canAutoAdvance({ ...base, resultSeq: 4 }, 3)).toBe(false);
  });

  test("does nothing once the game is over", () => {
    expect(canAutoAdvance({ ...base, phase: "finished" }, 3)).toBe(false);
  });

  test("auto-spins only if nobody spun or flipped since the turn passed", () => {
    const ready = { ...base, turn: "spin", revealed: [] } as const;
    expect(canAutoSpin(ready, 5)).toBe(true);
    expect(canAutoSpin({ ...ready, spinSeq: 6 }, 5)).toBe(false);
    expect(canAutoSpin({ ...ready, revealed: [2] }, 5)).toBe(false);
    expect(canAutoSpin({ ...ready, turn: "pick" }, 5)).toBe(false);
    expect(canAutoSpin({ ...ready, phase: "setup" }, 5)).toBe(false);
  });
});

describe("pickCelebration", () => {
  test("has at least 10 celebrations for a match and 10 gags for a miss", () => {
    expect(CELEBRATIONS.match.length).toBeGreaterThanOrEqual(10);
    expect(CELEBRATIONS.miss.length).toBeGreaterThanOrEqual(10);
    expect(new Set([...CELEBRATIONS.match, ...CELEBRATIONS.miss]).size).toBe(
      CELEBRATIONS.match.length + CELEBRATIONS.miss.length,
    );
  });

  test("crying faces replaced the rain cloud", () => {
    expect(CELEBRATIONS.miss).toContain("crying");
    expect(CELEBRATIONS.miss).not.toContain("raincloud");
  });

  test("picks a win celebration for a match and a gag for a miss", () => {
    const random = seeded();
    for (let i = 0; i < 30; i++) {
      expect(CELEBRATIONS.match).toContain(pickCelebration("match", undefined, random));
      expect(CELEBRATIONS.miss).toContain(pickCelebration("miss", undefined, random));
    }
  });

  test("never plays the same one twice in a row", () => {
    for (const last of CELEBRATIONS.match) {
      for (const r of [0, 0.2, 0.4, 0.6, 0.8, 0.999]) {
        expect(pickCelebration("match", last, () => r)).not.toBe(last);
      }
    }
  });

  test("gets to every celebration", () => {
    const random = seeded(7);
    const seen = new Set(Array.from({ length: 200 }, () => pickCelebration("miss", "bonk", random)));
    expect([...seen].sort()).toEqual(CELEBRATIONS.miss.filter((c) => c !== "bonk").sort());
  });
});
