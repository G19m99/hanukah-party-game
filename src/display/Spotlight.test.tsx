import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { GameState } from "../admin/Admin";
import Spotlight from "./Spotlight";

type Card = { photoId: string; matched: boolean; matchedBy?: number };

function stateWith(game: { revealed: number[]; cards: Card[]; turn?: string; phase?: string }, photoUrl: string | null = "/p.jpg") {
  return {
    game: { phase: "playing", turn: "pick", ...game },
    players: [],
    photos: [
      { _id: "a", hash: "a", url: photoUrl },
      { _id: "b", hash: "b", url: photoUrl && `${photoUrl}?b` },
    ],
  } as unknown as GameState;
}

const render = (state: GameState) => renderToStaticMarkup(<Spotlight state={state} />);
const cards: Card[] = [
  { photoId: "a", matched: false },
  { photoId: "b", matched: false },
  { photoId: "a", matched: false },
];

test("shows nothing while every card is face down", () => {
  expect(render(stateWith({ revealed: [], cards }))).toBe("");
});

test("shows the first card's photo big beside the board, not over it, so the room can pick the second", () => {
  const html = render(stateWith({ revealed: [2], cards }));
  expect(html).toContain('<aside class="peek">');
  expect(html).not.toContain("spotlight");
  expect(html).toContain('<img src="/p.jpg" alt=""/>');
  expect(html).toContain("<figcaption>3</figcaption>");
});

test("after undoing the second card, the first goes back beside the board", () => {
  const html = render(stateWith({ revealed: [0], cards, turn: "pick" }));
  expect(html).toContain('<aside class="peek">');
});

test("shows a found pair side by side in the finding team's colour", () => {
  const matched: Card[] = [
    { photoId: "a", matched: true, matchedBy: 1 },
    { photoId: "a", matched: true, matchedBy: 1 },
  ];
  const html = render(stateWith({ revealed: [0, 1], cards: matched, turn: "result" }));
  expect(html).toContain('class="spotlight two"');
  expect(html.match(/class="spot-photo matched team-1"/g)).toHaveLength(2);
});

test("leaves out a card whose photo has no link", () => {
  expect(render(stateWith({ revealed: [0], cards }, null))).toBe("");
});
