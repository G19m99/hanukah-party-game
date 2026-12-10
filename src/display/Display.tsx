import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { GameState } from "../admin/Admin";
import Board from "./Board";
import Spotlight from "./Spotlight";
import Wheel from "./Wheel";
import Winner from "./Winner";
import Celebration from "./Celebration";
import { sceneFor, type Scene } from "./celebrations";
import { createSayings, type Outcome } from "./reactions";
import Menorah from "./Menorah";
import { candlesLit } from "./candles";
import { CELEBRATION_MS, OUTCOME_DELAY_MS, WINNER_DELAY_MS } from "./motion";
import "./display.css";

type WheelRun = { seq: number; names: string[]; targetIndex: number; team: number };
type Party = { seq: number; kind: Scene; outcome: Outcome; saying: string; team: number };

function Splash({ state }: { state: GameState }) {
  const { game, players } = state;
  return (
    <div className="splash">
      <Menorah lit={8} className="splash-menorah" />
      <h1 className="splash-title">{game.title}</h1>
      <div className="splash-teams">
        {[0, 1].map((t) => (
          <section key={t} className={`splash-team team-${t}`}>
            <h2>{game.teamNames[t]}</h2>
            <ul>
              {players
                .filter((p) => p.team === t)
                .map((p) => (
                  <li key={p._id}>{p.name}</li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function Game({ state }: { state: GameState }) {
  const { game, players } = state;
  const player = players.find((p) => p._id === game.currentPlayerId);

  // --- Wheel: animate only when spinSeq goes up after this window loaded ---
  const seenSeq = useRef(game.spinSeq);
  const [wheel, setWheel] = useState<WheelRun | null>(null);
  const [wheelLanded, setWheelLanded] = useState(false);

  useEffect(() => {
    if (game.spinSeq <= seenSeq.current) return;
    seenSeq.current = game.spinSeq;
    const team = players.filter((p) => p.team === game.currentTeam);
    const targetIndex = team.findIndex((p) => p._id === game.currentPlayerId);
    if (targetIndex < 0) return;
    setWheelLanded(false);
    setWheel({ seq: game.spinSeq, names: team.map((p) => p.name), targetIndex, team: game.currentTeam });
  }, [game.spinSeq, game.currentPlayerId, game.currentTeam, players]);

  // Hide the wheel a couple of seconds after it lands, or as soon as a card is flipped.
  useEffect(() => {
    if (!wheel) return;
    if (game.revealed.length > 0 || game.turn !== "pick") {
      setWheel(null);
      return;
    }
    if (wheelLanded) {
      const t = setTimeout(() => setWheel(null), 2600);
      return () => clearTimeout(t);
    }
  }, [wheel, wheelLanded, game.revealed.length, game.turn]);

  // --- Celebration: for each new result, the scene the game picked, with a fresh saying. It starts
  // when the photo shows, with the MC laptop's jingle, and is gone before the game moves on. ---
  const seenResult = useRef(game.resultSeq ?? 0);
  const [sayings] = useState(() => createSayings(Math.random));
  const [party, setParty] = useState<Party | null>(null);
  useEffect(() => {
    const seq = game.resultSeq ?? 0;
    if (seq <= seenResult.current) {
      // Next or Undo during the celebration: take it down with the cards.
      if (game.turn !== "result") setParty(null);
      return;
    }
    seenResult.current = seq;
    if (game.turn !== "result" || !game.lastOutcome) return;
    const next: Party = {
      seq,
      kind: sceneFor(game.lastOutcome, game.celebration),
      outcome: game.lastOutcome,
      saying: sayings.draw(game.lastOutcome),
      team: game.currentTeam,
    };
    const show = setTimeout(() => setParty(next), OUTCOME_DELAY_MS);
    const hide = setTimeout(() => setParty((p) => (p?.seq === seq ? null : p)), CELEBRATION_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [game.resultSeq, game.turn, game.lastOutcome, game.celebration, game.currentTeam, sayings]);

  // --- Winner: short pause after the final pair so everyone sees it ---
  const [showWinner, setShowWinner] = useState(game.phase === "finished");
  useEffect(() => {
    if (game.phase !== "finished") {
      setShowWinner(false);
      return;
    }
    const t = setTimeout(() => setShowWinner(true), WINNER_DELAY_MS);
    return () => clearTimeout(t);
  }, [game.phase]);

  const matched = game.cards.filter((c) => c.matched).length / 2;
  const total = game.cards.length / 2;
  const banner =
    game.phase === "playing" && !wheel && player && game.turn !== "result"
      ? `${player.name}, pick ${game.revealed.length === 0 ? "two cards" : "one more"}`
      : null;

  return (
    <div className={`display ${party?.kind === "glitch" ? "glitching" : ""}`}>
      <header className="scoreboard">
        {[0, 1].map((t) => (
          <div
            key={t}
            className={`team-panel team-${t} ${game.currentTeam === t && game.phase === "playing" ? "active" : ""}`}
          >
            <span className="tp-name">{game.teamNames[t]}</span>
            <span className="tp-score">{game.scores[t]}</span>
          </div>
        ))}
        <div className="title-block">
          <h1>{game.title}</h1>
          <Menorah lit={candlesLit(matched, total)} className="header-menorah" />
          <span className="progress">
            {matched} of {total} pairs found
          </span>
        </div>
      </header>

      <div className={`turn-banner team-${game.currentTeam} ${banner ? "show" : ""}`}>{banner ?? "\u00a0"}</div>

      <div className="stage">
        <Spotlight state={state} />
        <Board state={state} />
      </div>

      {party && (
        <Celebration
          key={party.seq}
          kind={party.kind}
          outcome={party.outcome}
          saying={party.saying}
          team={party.team}
        />
      )}

      {wheel && (
        <Wheel
          key={wheel.seq}
          names={wheel.names}
          targetIndex={wheel.targetIndex}
          team={wheel.team}
          onLanded={() => setWheelLanded(true)}
        />
      )}

      {showWinner && <Winner teamNames={game.teamNames} scores={game.scores} />}
    </div>
  );
}

/** The projector before the MC signs in: no names or photos, just a hint. */
export function DisplaySignedOut() {
  useEffect(() => {
    document.title = "Photo Match (projector)";
  }, []);
  return (
    <div className="splash">
      <Menorah lit={1} className="splash-menorah" />
      <h1 className="splash-title">Chanukah Photo Match</h1>
      <p className="splash-note">Sign in on the MC laptop to start the show.</p>
    </div>
  );
}

export default function Display() {
  const state = useQuery(api.game.state);
  useEffect(() => {
    document.title = "Photo Match (projector)";
  }, []);
  if (!state) return <div className="display" />;
  return state.game.phase === "setup" ? <Splash state={state} /> : <Game state={state} />;
}
