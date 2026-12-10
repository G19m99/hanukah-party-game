import { useRef } from "react";
import type { GameState } from "../admin/Admin";

/**
 * Shows the face-up photos big enough for the whole room.
 * With one card up, its photo sits beside the board (the board shrinks to make room) so
 * everyone can still read the numbers to pick the second card. Once both are up, the pair
 * covers the board until the next turn starts.
 */
export default function Spotlight({ state }: { state: GameState }) {
  const { game, photos } = state;
  const shown = useRef<number[]>([]);
  if (game.revealed.length > 0) shown.current = game.revealed;
  else if (game.turn !== "result") shown.current = [];

  const items = shown.current
    .map((i) => {
      const card = game.cards[i];
      return { i, card, url: card && photos.find((p) => p._id === card.photoId)?.url };
    })
    .filter((item): item is typeof item & { url: string } => !!item.url);
  if (items.length === 0 || game.phase === "setup") return null;

  const figures = items.map(({ i, card, url }) => (
    <figure key={i} className={`spot-photo ${card.matched ? `matched team-${card.matchedBy}` : ""}`}>
      <img src={url} alt="" />
      <figcaption>{i + 1}</figcaption>
    </figure>
  ));
  if (items.length === 1 && game.turn !== "result") return <aside className="peek">{figures}</aside>;
  return <div className={`spotlight ${items.length > 1 ? "two" : ""}`}>{figures}</div>;
}
