import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import Setup from "./Setup";
import Control from "./Control";
import { useGameSounds } from "../sound/useGameSounds";
import "./admin.css";

export type GameState = NonNullable<ReturnType<typeof useQuery<typeof api.game.state>>>;

export function openProjector() {
  window.open("/display", "photo-match-display", "popup,width=1280,height=720");
}

export default function Admin() {
  const state = useQuery(api.game.state);
  useGameSounds(state);
  if (!state) return <div className="admin-loading">Connecting…</div>;
  return state.game.phase === "setup" ? <Setup state={state} /> : <Control state={state} />;
}
