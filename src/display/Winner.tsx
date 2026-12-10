import { useEffect } from "react";
import confetti from "canvas-confetti";
import Menorah from "./Menorah";

export default function Winner({ teamNames, scores }: { teamNames: string[]; scores: number[] }) {
  const tie = scores[0] === scores[1];
  const winner = scores[0] > scores[1] ? 0 : 1;

  useEffect(() => {
    const colors = ["#f7c548", "#ff7eb0", "#7d9bff", "#fff6e6"];
    const end = Date.now() + 6000;
    let raf = 0;
    const frame = () => {
      confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, colors });
      confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, colors });
      if (Date.now() < end) raf = requestAnimationFrame(frame);
    };
    frame();
    return () => cancelAnimationFrame(raf);
  }, [tie, winner]);

  return (
    <div className={`winner-overlay ${tie ? "" : `team-${winner}`}`}>
      <Menorah lit={8} className="winner-menorah" />
      <p className="winner-kicker">Chag sameach!</p>
      <h1 className="winner-name">{tie ? "It's a tie!" : `${teamNames[winner]} wins!`}</h1>
      <div className="winner-scores">
        {[0, 1].map((t) => (
          <div key={t} className={`team-${t}`}>
            <span className="ws-name">{teamNames[t]}</span>
            <span className="ws-score">{scores[t]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
