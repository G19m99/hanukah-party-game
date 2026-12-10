import { useAuthActions } from "@convex-dev/auth/react";
import { sound } from "../sound/engine";
import { useSoundState } from "../sound/useGameSounds";

/** Sound switches, volume, and sign-out, at the right of the MC screen's header. */
export default function HeaderTools() {
  const { signOut } = useAuthActions();
  const s = useSoundState();
  return (
    <div className="header-tools">
      {(s.music || s.effects) && !s.ready && (
        <button className="pill wake" onClick={() => sound.unlock()}>
          Turn on sound
        </button>
      )}
      <button className="pill" aria-pressed={s.music} onClick={() => sound.update({ music: !s.music })}>
        Music
      </button>
      <button className="pill" aria-pressed={s.effects} onClick={() => sound.update({ effects: !s.effects })}>
        Sound effects
      </button>
      <input
        className="volume"
        type="range"
        min={0}
        max={100}
        value={Math.round(s.volume * 100)}
        onChange={(e) => sound.update({ volume: Number(e.target.value) / 100 })}
        aria-label="Volume"
      />
      <button className="secondary" onClick={() => void signOut()}>
        Sign out
      </button>
    </div>
  );
}
