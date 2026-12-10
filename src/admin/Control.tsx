import { useEffect, useRef, useState } from "react";
import { useConvexConnectionState, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { openProjector, type GameState } from "./Admin";
import HeaderTools from "./HeaderTools";
import { TeamColumn } from "./Setup";
import { createFlipSender } from "./flipSender";

/** Button that needs a second click within 3s — avoids blocking browser confirm() dialogs. */
function ConfirmButton({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      className={armed ? "danger" : "secondary"}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else setArmed(true);
      }}
    >
      {armed ? "Click again to confirm" : label}
    </button>
  );
}

export default function Control({ state }: { state: GameState }) {
  const { game, players } = state;
  const spin = useMutation(api.game.spin);
  const flip = useMutation(api.game.flip);
  const next = useMutation(api.game.next);
  const undoFlip = useMutation(api.game.undoFlip);
  const setCurrentTeam = useMutation(api.game.setCurrentTeam);
  const adjustScore = useMutation(api.game.adjustScore);
  const startGame = useMutation(api.game.startGame);
  const backToSetup = useMutation(api.game.backToSetup);

  const [cardInput, setCardInput] = useState("");
  const [message, setMessage] = useState<{ text: string; tone: "good" | "bad" | "info" } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Blocks a double-click from spinning twice (which would also skip a player).
  const spinning = useRef(false);
  const [spinBusy, setSpinBusy] = useState(false);
  const [flipSender] = useState(() => createFlipSender((cardNumber: number) => flip({ cardNumber })));
  const { isWebSocketConnected } = useConvexConnectionState();

  const player = players.find((p) => p._id === game.currentPlayerId);
  const teamName = (t: number) => game.teamNames[t];
  const playing = game.phase === "playing";
  const canSpin = playing && game.turn !== "result" && game.revealed.length === 0 && !spinBusy;
  const canUndo = game.phase !== "setup" && game.revealed.length > 0;
  const canNext = playing && game.turn === "result";
  const matchedPairs = game.cards.filter((c) => c.matched).length / 2;

  async function doSpin() {
    if (spinning.current) return;
    spinning.current = true;
    setSpinBusy(true);
    try {
      const r = await spin();
      setMessage(r.ok ? null : { text: r.error!, tone: "bad" });
    } finally {
      // Keep Spin locked briefly so a fast second click can't land after the first resolves.
      setTimeout(() => {
        spinning.current = false;
        setSpinBusy(false);
      }, 800);
    }
    inputRef.current?.focus();
  }

  async function doUndo() {
    const r = await undoFlip();
    setMessage(r.ok ? { text: "Last card turned back over.", tone: "info" } : { text: r.error!, tone: "bad" });
    inputRef.current?.focus();
  }

  async function doFlip(n: number) {
    const attempt = await flipSender.flip(n);
    if (!attempt.sent) {
      setMessage({ text: `Still sending card ${attempt.stillSending}. It flips as soon as the game gets it.`, tone: "info" });
      return;
    }
    const r = attempt.result;
    if (!r.ok) setMessage({ text: r.error!, tone: "bad" });
    else if (r.outcome === "match")
      setMessage({
        text: `Mazel tov! +${game.pointsPerMatch} ${teamName(game.currentTeam)}, and they go again. Spinning in a moment…`,
        tone: "good",
      });
    else if (r.outcome === "miss")
      setMessage({ text: `Oy vey, no match. ${teamName(1 - game.currentTeam)} is up in a moment…`, tone: "info" });
    else setMessage({ text: `Card ${n} is up. Pick the second card.`, tone: "info" });
    inputRef.current?.focus();
  }

  async function doNext() {
    await next();
    setMessage(null);
    inputRef.current?.focus();
  }

  // When the game moves on by itself, drop the old result message.
  useEffect(() => {
    if (game.turn === "spin") setMessage(null);
  }, [game.turn, game.currentTeam]);

  // The card box is disabled while a result is showing; put the cursor back when it re-enables.
  const inputEnabled = playing && game.turn !== "result";
  useEffect(() => {
    if (inputEnabled) inputRef.current?.focus();
  }, [inputEnabled]);

  // Keyboard shortcuts when the card box is empty: S = spin, N = next.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const inInput = target.tagName === "INPUT";
      if (inInput && (target as HTMLInputElement).value !== "") return;
      if (inInput && target !== inputRef.current) return;
      if (e.key.toLowerCase() === "s" && canSpin) {
        e.preventDefault();
        void doSpin();
      } else if ((e.key.toLowerCase() === "n" || (e.key === "Enter" && !inInput)) && canNext) {
        e.preventDefault();
        void doNext();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="admin control">
      <header className="control-head">
        <h1>{game.title}</h1>
        <span className="muted">
          {matchedPairs} of {game.cards.length / 2} pairs found
        </span>
        <button className="secondary" onClick={openProjector}>
          Open projector window
        </button>
        <HeaderTools />
      </header>

      {!isWebSocketConnected && (
        <p className="message bad connection-lost" role="status">
          Lost the connection to the game. Reconnecting… A card you pick now flips once it's back.
        </p>
      )}

      <div className="scores">
        {[0, 1].map((t) => (
          <div key={t} className={`score-card team-${t} ${game.currentTeam === t ? "active" : ""}`}>
            <div className="score-name">{teamName(t)}</div>
            <div className="score-value">{game.scores[t]}</div>
            <div className="score-actions">
              <button className="ghost" onClick={() => void adjustScore({ team: t as 0 | 1, delta: -1 })}>
                −1
              </button>
              <button className="ghost" onClick={() => void adjustScore({ team: t as 0 | 1, delta: 1 })}>
                +1
              </button>
              {game.currentTeam !== t && playing && (
                <button
                  className="ghost"
                  onClick={() => {
                    void setCurrentTeam({ team: t as 0 | 1 });
                    setMessage(null);
                  }}
                >
                  Make it their turn
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {game.phase === "finished" ? (
        <section className="turn-panel">
          <p className="turn-line">All pairs found. The winner is on the projector.</p>
          <div className="turn-actions">
            <button className="secondary" disabled={!canUndo} onClick={() => void doUndo()}>
              Undo last card
            </button>
          </div>
        </section>
      ) : (
        <section className="turn-panel">
          <p className="turn-line">
            <strong className={`team-text-${game.currentTeam}`}>{teamName(game.currentTeam)}</strong>
            <span>
              {player ? `${player.name} is choosing` : game.turn === "spin" ? "Spin to pick a player" : "Choosing"}
            </span>
          </p>
          <div className="turn-actions">
            <button className="primary big" disabled={!canSpin} onClick={() => void doSpin()}>
              Spin <kbd>S</kbd>
            </button>
            <form
              className="card-form"
              onSubmit={(e) => {
                e.preventDefault();
                const n = Number(cardInput);
                setCardInput("");
                if (cardInput.trim() === "" || Number.isNaN(n)) return;
                void doFlip(n);
              }}
            >
              <input
                ref={inputRef}
                autoFocus
                inputMode="numeric"
                placeholder="Card #"
                aria-label="Card number"
                value={cardInput}
                disabled={!playing || game.turn === "result"}
                onChange={(e) => setCardInput(e.target.value.replace(/[^0-9]/g, ""))}
              />
              <button className="secondary" disabled={!playing || game.turn === "result"}>
                Flip
              </button>
            </form>
            <button className="primary big" disabled={!canNext} onClick={() => void doNext()}>
              Next <kbd>N</kbd>
            </button>
          </div>
          <div className="undo-row">
            <button className="ghost" disabled={!canUndo} onClick={() => void doUndo()}>
              Undo last card
            </button>
          </div>
          {message && <p className={`message ${message.tone}`}>{message.text}</p>}
        </section>
      )}

      <section className="mini-board">
        {game.cards.map((c, i) => {
          const up = game.revealed.includes(i);
          const url = state.photos.find((p) => p._id === c.photoId)?.url;
          return (
            <button
              key={i}
              className={`mini-card ${c.matched ? `matched team-${c.matchedBy}` : ""} ${up ? "up" : ""}`}
              disabled={c.matched || !playing || game.turn === "result"}
              onClick={() => void doFlip(i + 1)}
              title={`Flip card ${i + 1}`}
            >
              {(up || c.matched) && url ? <img src={url} alt="" /> : null}
              <span>{i + 1}</span>
            </button>
          );
        })}
      </section>

      <details className="roster">
        <summary>Players and team names</summary>
        <p className="muted">Changes here don't affect the board or the scores.</p>
        <div className="teams">
          <TeamColumn state={state} team={0} />
          <TeamColumn state={state} team={1} />
        </div>
      </details>

      <footer className="control-foot">
        <ConfirmButton label="New board" onConfirm={() => void startGame()} />
        <ConfirmButton label="Back to setup" onConfirm={() => void backToSetup()} />
      </footer>
    </div>
  );
}
