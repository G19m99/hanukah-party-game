import { OUTCOME_DELAY_MS, WINNER_DELAY_MS } from "../display/motion";
import { CELEBRATIONS, type Celebration } from "../../convex/logic";

/** The parts of the game state that decide which sound plays. */
export type SoundSnapshot = {
  phase: string;
  turn: string;
  spinSeq: number;
  resultSeq: number;
  revealed: number;
  lastOutcome?: "match" | "miss";
  /** The party moment the projector shows for the latest result. */
  celebration?: string;
};

export type Sound = "spin" | "flip" | "match" | "miss" | "win" | Celebration;
export type Cue = { sound: Sound; delayMs: number };

export { OUTCOME_DELAY_MS };

/** Which sounds a change in the game state should make. The first state a page sees makes none. */
export function soundCues(prev: SoundSnapshot | null, next: SoundSnapshot): Cue[] {
  if (!prev) return [];
  const cues: Cue[] = [];
  if (next.spinSeq > prev.spinSeq) cues.push({ sound: "spin", delayMs: 0 });
  if (next.revealed > prev.revealed) cues.push({ sound: "flip", delayMs: 0 });
  if (next.resultSeq > prev.resultSeq && next.lastOutcome) {
    const fits = (CELEBRATIONS[next.lastOutcome] as readonly string[]).includes(next.celebration ?? "");
    cues.push({ sound: fits ? (next.celebration as Celebration) : next.lastOutcome, delayMs: OUTCOME_DELAY_MS });
  }
  if (next.phase === "finished" && prev.phase !== "finished") cues.push({ sound: "win", delayMs: WINNER_DELAY_MS });
  return cues;
}
