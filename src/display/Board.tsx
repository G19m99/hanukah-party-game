import { useLayoutEffect, useRef, useState } from "react";
import type { GameState } from "../admin/Admin";

const ASPECT = 1.25; // card height / width (snapshot print)
const GAP_RATIO = 0.12; // gap as a fraction of card width

/** Choose the column count that gives the biggest cards inside w×h. */
export function fitGrid(n: number, w: number, h: number) {
  let best = { cols: 1, cardW: 0 };
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(n / cols);
    // width: cols*cw + (cols-1)*gap ; gap = cw*GAP_RATIO
    const byW = w / (cols + (cols - 1) * GAP_RATIO);
    const byH = h / (rows * ASPECT + (rows - 1) * GAP_RATIO);
    const cardW = Math.min(byW, byH);
    if (cardW > best.cardW) best = { cols, cardW };
  }
  return best;
}

function tilt(i: number) {
  return (((i * 37) % 7) - 3) * 0.6;
}

export default function Board({ state }: { state: GameState }) {
  const { game, photos } = state;
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Leave a little room so tilted and lifted cards never clip the edges.
  const { cols, cardW } = fitGrid(game.cards.length, size.w * 0.97, size.h * 0.95);
  const urlFor = new Map(photos.map((p) => [p._id, p.url]));

  return (
    <div className="board-area" ref={ref}>
      <div
        className="board"
        style={{
          gridTemplateColumns: `repeat(${cols}, ${cardW}px)`,
          gap: `${cardW * GAP_RATIO}px`,
          ["--card-w" as string]: `${cardW}px`,
        }}
      >
        {game.cards.map((c, i) => {
          const up = game.revealed.includes(i);
          const faceUp = up || c.matched;
          const url = urlFor.get(c.photoId);
          return (
            <div
              key={i}
              className={`card ${up ? "revealed" : ""} ${c.matched ? `matched team-${c.matchedBy}` : ""}`}
              style={{ width: cardW, height: cardW * ASPECT, ["--tilt" as string]: `${tilt(i)}deg` }}
            >
              <div className={`card-inner ${faceUp ? "up" : ""}`}>
                <div className="card-back">
                  <div className="gelt">
                    <span>{i + 1}</span>
                  </div>
                </div>
                <div className="card-face">
                  <div className="print">{url && faceUp && <img src={url} alt="" />}</div>
                  <span className="print-number">{i + 1}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
