// Pure game rules. No Convex imports, so they can be unit-tested directly.

export type Card<T> = { photoId: T; matched: boolean; matchedBy?: number };
export type Outcome = "match" | "miss";

/**
 * The party moment after each result: a win celebration for a match, a gag for a miss.
 * The projector draws each one (src/display/Celebration.tsx) and the MC laptop plays its jingle
 * (src/sound/engine.ts).
 */
export const CELEBRATIONS = {
  match: ["money", "jackpot", "disco", "airhorn", "rocket", "fireworks", "dreidel", "menorah", "fire", "levelup"],
  miss: ["error", "bonk", "crickets", "crying", "glitch", "gameover", "banana", "balloon", "drain", "melt"],
} as const satisfies Record<Outcome, readonly string[]>;

export type Celebration = (typeof CELEBRATIONS)[Outcome][number];

/** A random celebration for the outcome, never the one that played last. */
export function pickCelebration(outcome: Outcome, last: string | undefined, rand: () => number): Celebration {
  const choices = CELEBRATIONS[outcome].filter((c) => c !== last);
  return choices[Math.floor(rand() * choices.length)];
}

function shuffle<X>(items: X[], rand: () => number): X[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pick `pairs` random photos (capped at what's available), duplicate each, shuffle. */
export function buildDeck<T>(photoIds: T[], pairs: number, rand: () => number): Card<T>[] {
  const chosen = shuffle(photoIds, rand).slice(0, Math.max(0, Math.min(pairs, photoIds.length)));
  return shuffle([...chosen, ...chosen], rand).map((photoId) => ({ photoId, matched: false }));
}

/** Random team member who hasn't gone yet this cycle; resets the cycle once everyone has gone. */
export function pickPlayer<T>(
  teamPlayerIds: T[],
  used: T[],
  rand: () => number,
): { playerId: T; used: T[] } | null {
  if (teamPlayerIds.length === 0) return null;
  let stillUsed = used.filter((id) => teamPlayerIds.includes(id));
  let candidates = teamPlayerIds.filter((id) => !stillUsed.includes(id));
  if (candidates.length === 0) {
    stillUsed = [];
    candidates = teamPlayerIds;
  }
  const playerId = candidates[Math.floor(rand() * candidates.length)];
  return { playerId, used: [...stillUsed, playerId] };
}

export type FlipState<T> = {
  cards: Card<T>[];
  revealed: number[]; // 0-based indexes currently face up (not yet resolved)
  scores: number[];
  currentTeam: number;
  pointsPerMatch: number;
};

export type FlipResult<T> =
  | { ok: true; state: FlipState<T>; outcome: "first" | Outcome; finished: boolean }
  | { ok: false; error: string };

/** Flip card `cardNumber` (1-based, as shown to players). */
export function applyFlip<T>(s: FlipState<T>, cardNumber: number): FlipResult<T> {
  const i = cardNumber - 1;
  if (!Number.isInteger(cardNumber) || i < 0 || i >= s.cards.length) {
    return { ok: false, error: `No card ${cardNumber}` };
  }
  if (s.revealed.length >= 2) return { ok: false, error: "Two cards are up — press Next" };
  if (s.cards[i].matched) return { ok: false, error: `Card ${cardNumber} is already matched` };
  if (s.revealed.includes(i)) return { ok: false, error: `Card ${cardNumber} is already face up` };

  const revealed = [...s.revealed, i];
  if (revealed.length === 1) {
    return { ok: true, state: { ...s, revealed }, outcome: "first", finished: false };
  }

  const [a, b] = revealed;
  if (s.cards[a].photoId !== s.cards[b].photoId) {
    return { ok: true, state: { ...s, revealed }, outcome: "miss", finished: false };
  }

  const cards = s.cards.map((c, idx) => (idx === a || idx === b ? { ...c, matched: true, matchedBy: s.currentTeam } : c));
  const scores = s.scores.map((v, t) => (t === s.currentTeam ? v + s.pointsPerMatch : v));
  return {
    ok: true,
    state: { ...s, cards, scores, revealed },
    outcome: "match",
    finished: cards.every((c) => c.matched),
  };
}

/** Match → same team goes again; miss → other team. */
export function nextTeam(currentTeam: number, lastOutcome: Outcome | undefined): number {
  return lastOutcome === "match" ? currentTeam : 1 - currentTeam;
}

/** Take back the most recent flip of this turn (MC typo). Reverses a match's points too. */
export function undoLastFlip<T>(s: FlipState<T>): { ok: true; state: FlipState<T> } | { ok: false; error: string } {
  if (s.revealed.length === 0) return { ok: false, error: "Nothing to undo" };
  const revealed = s.revealed.slice(0, -1);
  const [a, b] = s.revealed;
  if (s.revealed.length === 2 && s.cards[a].matched && s.cards[b].matched) {
    const cards = s.cards.map((c, idx) =>
      idx === a || idx === b ? { photoId: c.photoId, matched: false } : c,
    );
    const scores = s.scores.map((v, t) => (t === s.currentTeam ? v - s.pointsPerMatch : v));
    return { ok: true, state: { ...s, cards, scores, revealed } };
  }
  return { ok: true, state: { ...s, revealed } };
}

type TurnSnapshot = {
  phase: string;
  turn: string;
  resultSeq?: number;
  spinSeq: number;
  revealed: readonly number[];
};

/** A scheduled auto-Next may act only if the exact result it was scheduled for is still on screen. */
export function canAutoAdvance(g: TurnSnapshot, resultSeq: number): boolean {
  return g.phase === "playing" && g.turn === "result" && (g.resultSeq ?? 0) === resultSeq;
}

/** A scheduled auto-Spin may act only if nobody has spun or flipped since the turn passed. */
export function canAutoSpin(g: TurnSnapshot, spinSeq: number): boolean {
  return g.phase === "playing" && g.turn === "spin" && g.spinSeq === spinSeq && g.revealed.length === 0;
}
