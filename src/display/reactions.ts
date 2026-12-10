export type Outcome = "match" | "miss";

/** What the projector shouts after a pair is turned over. Keep them short: they show in huge letters. */
export const SAYINGS = {
  match: ["Mazel tov!", "Mamash gevaldig!", "Nes gadol!", "Gimel!", "Holy latkes!", "Such nachas!"],
  miss: ["Oy vey!", "Oy gevalt!", "S'iz nisht pashut!", "Oy, a broch!", "So close!", "Nu, next time!"],
} as const satisfies Record<Outcome, readonly string[]>;

/**
 * Deals the items in a shuffled order, then reshuffles once all have been dealt. A new round
 * never opens with the item that closed the last one, so nothing shows twice in a row.
 */
export function createDeck<T>(items: readonly T[], random: () => number): () => T {
  let round: T[] = [];
  let last: T | undefined;
  return () => {
    if (round.length === 0) {
      round = [...items];
      for (let i = round.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [round[i], round[j]] = [round[j], round[i]];
      }
      if (round.length > 1 && round[0] === last) [round[0], round[round.length - 1]] = [round[round.length - 1], round[0]];
    }
    last = round.shift()!;
    return last;
  };
}

/** A shuffled deck of sayings for each outcome. */
export function createSayings(random: () => number) {
  const decks = { match: createDeck(SAYINGS.match, random), miss: createDeck(SAYINGS.miss, random) };
  return { draw: (outcome: Outcome): string => decks[outcome]() };
}
