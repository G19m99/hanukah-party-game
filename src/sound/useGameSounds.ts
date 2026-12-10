import { useEffect, useRef, useSyncExternalStore } from "react";
import type { GameState } from "../admin/Admin";
import { wheelLandingDegrees } from "../display/motion";
import { soundCues, type SoundSnapshot } from "./cues";
import { sound } from "./engine";

export function useSoundState() {
  return useSyncExternalStore(sound.subscribe, sound.getState);
}

/** While the MC screen is open: turn sound on at the first click or key press, and play the game's sounds. */
export function useGameSounds(state: GameState | null | undefined) {
  useEffect(() => {
    const unlock = () => sound.unlock();
    // If the MC already clicked on this page (signing in, say), sound can start right away.
    if (navigator.userActivation?.hasBeenActive) unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    sound.setActive(true);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      sound.setActive(false);
    };
  }, []);

  const prev = useRef<SoundSnapshot | null>(null);
  useEffect(() => {
    if (!state) return;
    const { game, players } = state;
    const next: SoundSnapshot = {
      phase: game.phase,
      turn: game.turn,
      spinSeq: game.spinSeq,
      resultSeq: game.resultSeq ?? 0,
      revealed: game.revealed.length,
      lastOutcome: game.lastOutcome,
      celebration: game.celebration,
    };
    const cues = soundCues(prev.current, next);
    prev.current = next;
    for (const cue of cues) {
      if (cue.sound !== "spin") {
        sound.play(cue);
        continue;
      }
      // Same wheel the projector draws: the current team, in roster order.
      const team = players.filter((p) => p.team === game.currentTeam);
      const target = team.findIndex((p) => p._id === game.currentPlayerId);
      if (target >= 0) sound.play(cue, { degrees: wheelLandingDegrees(target, team.length), slices: team.length });
    }
  }, [state]);
}
