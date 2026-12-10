import { useState, type CSSProperties, type ReactNode } from "react";
import { ERROR_STEP_S, ERROR_WINDOWS, SCENE_S, piecesFor, type Piece, type Scene } from "./celebrations";
import type { Outcome } from "./reactions";
import "./celebration.css";

/** A short shout that goes with some scenes, above the saying. */
const TAGS: Partial<Record<Scene, string>> = {
  money: "CHA-CHING!",
  jackpot: "JACKPOT!",
  airhorn: "LET'S GOOO!",
  rocket: "TO THE MOON!",
  bonk: "BONK!",
  crickets: "…awkward.",
  glitch: "SYSTEM FAILURE",
};

/** What each slot machine reel shows as it spins; every reel stops on the menorah. */
const REEL = ["🍩", "🥔", "⭐", "🎁", "🕯️", "🍩", "🥔", "⭐", "🎁", "🕯️", "🍩", "🥔", "⭐", "🎁", "🕯️", "🍩", "🥔", "⭐"];
const reelStrip = (reel: number) => [...REEL.slice(reel * 2, reel * 2 + 12 + reel * 2), "🕎"];

function PieceView({ p }: { p: Piece }) {
  const style = {
    left: `${p.left}%`,
    top: `${p.top}%`,
    fontSize: `${p.size}vh`,
    animationDelay: `${p.delay}s`,
    animationDuration: `${p.duration}s`,
    "--dx": `${p.dx ?? 0}vw`,
    "--dy": `${p.dy ?? 0}vh`,
    "--spin": `${p.spin ?? 0}deg`,
    "--hue": p.hue ?? 0,
  } as CSSProperties;
  return (
    <i className={`piece ${p.kind}`} style={style}>
      {p.glyph}
    </i>
  );
}

function Scenery({ scene, pieces }: { scene: Scene; pieces: ReactNode }) {
  switch (scene) {
    case "jackpot":
      return (
        <>
          <div className="slot">
            {[0, 1, 2].map((reel) => (
              <div className="reel" key={reel}>
                <div className="strip">
                  {reelStrip(reel).map((symbol, i) => (
                    <b key={i}>{symbol}</b>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {pieces}
        </>
      );
    case "disco":
      return (
        <>
          <div className="disco-wash" />
          <div className="beams">
            {[0, 1, 2, 3].map((i) => (
              <i key={i} />
            ))}
          </div>
          <div className="mirror-ball">
            <span>🪩</span>
          </div>
          {/* Men dancing only: the family asked that the party stay modest. */}
          <div className="dancers">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className="dancer">
                🕺
              </span>
            ))}
          </div>
          {pieces}
        </>
      );
    case "airhorn":
      return (
        <>
          <span className="horn left">📯</span>
          <span className="horn right">📯</span>
          {pieces}
        </>
      );
    case "rocket":
      return (
        <>
          {pieces}
          <span className="moon">🌕</span>
          <span className="rocket">🚀</span>
        </>
      );
    case "error":
      return (
        <div className="err-stack">
          {ERROR_WINDOWS.map((w, i) => (
            <div
              className="err-window"
              key={i}
              style={{ left: `${w.left}%`, top: `${w.top}%`, animationDelay: `${i * ERROR_STEP_S}s` }}
            >
              <div className="err-title">
                <span>Error</span>
                <b>✕</b>
              </div>
              <p>
                <span className="err-icon">⚠️</span>
                {w.text}
              </p>
              <span className="err-ok">OK</span>
            </div>
          ))}
        </div>
      );
    case "bonk":
      return (
        <>
          <span className="hammer">🔨</span>
          {pieces}
        </>
      );
    case "crickets":
      return (
        <>
          <div className="dim" />
          <span className="cricket c1">🦗</span>
          <span className="cricket c2">🦗</span>
          {pieces}
          <svg className="tumbleweed" viewBox="-50 -50 100 100" aria-hidden="true">
            {/* A ball of twigs: loops of different sizes at different angles */}
            {[0, 17, 41, 63, 88, 104, 131, 152, 170].map((a, i) => (
              <ellipse key={a} rx={44 - (i % 3) * 6} ry={[14, 26, 36][i % 3]} transform={`rotate(${a})`} />
            ))}
          </svg>
        </>
      );
    case "raincloud":
      return (
        <div className="cloud-wrap">
          {pieces}
          <span className="cloud">🌧️</span>
        </div>
      );
    case "glitch":
      return (
        <>
          <div className="scanlines" />
          {pieces}
          <div className="crt-line" />
        </>
      );
    default:
      return <>{pieces}</>;
  }
}

/**
 * The party moment after a result, on top of the board: the scene the game picked, with the
 * saying as its headline. Display.tsx shows it from when the photo appears and takes it down
 * when it's over; the MC laptop plays the matching jingle at the same moment.
 */
export default function Celebration({
  kind,
  outcome,
  saying,
  team,
}: {
  kind: Scene;
  outcome: Outcome;
  saying: string;
  team: number;
}) {
  const [pieces] = useState(() => piecesFor(kind, Math.random));
  const tag = TAGS[kind];
  return (
    <div
      className={`celebration ${outcome} cel-${kind} team-${team}`}
      style={{ "--scene": `${SCENE_S}s` } as CSSProperties}
    >
      <Scenery
        scene={kind}
        pieces={pieces.map((p, i) => (
          <PieceView key={i} p={p} />
        ))}
      />
      {tag && <span className="tag">{tag}</span>}
      <span className="headline" data-text={saying}>
        {saying}
      </span>
    </div>
  );
}
