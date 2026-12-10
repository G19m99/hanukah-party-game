import { WINNER_DELAY_MS } from "../display/motion";

/** The parts of the game state that decide which sound plays. */
export type SoundSnapshot = {
  phase: string;
  turn: string;
  spinSeq: number;
  resultSeq: number;
  revealed: number;
  lastOutcome?: "match" | "miss";
};

export type Sound = "spin" | "flip" | "match" | "miss" | "win";
export type Cue = { sound: Sound; delayMs: number };

/** The result sound waits for the second card to turn far enough that its photo shows. */
export const OUTCOME_DELAY_MS = 350;

/** Which sounds a change in the game state should make. The first state a page sees makes none. */
export function soundCues(prev: SoundSnapshot | null, next: SoundSnapshot): Cue[] {
  if (!prev) return [];
  const cues: Cue[] = [];
  if (next.spinSeq > prev.spinSeq) cues.push({ sound: "spin", delayMs: 0 });
  if (next.revealed > prev.revealed) cues.push({ sound: "flip", delayMs: 0 });
  if (next.resultSeq > prev.resultSeq && next.lastOutcome) {
    cues.push({ sound: next.lastOutcome, delayMs: OUTCOME_DELAY_MS });
  }
  if (next.phase === "finished" && prev.phase !== "finished") cues.push({ sound: "win", delayMs: WINNER_DELAY_MS });
  return cues;
}
