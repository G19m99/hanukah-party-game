import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { CELEBRATIONS } from "../../convex/logic";
import Celebration from "./Celebration";
import type { Scene } from "./celebrations";

function render(kind: Scene, outcome: "match" | "miss" = "match", team = 0) {
  return renderToStaticMarkup(<Celebration kind={kind} outcome={outcome} saying="Mazel tov!" team={team} />);
}

const ALL = [
  ...CELEBRATIONS.match.map((kind) => [kind, "match"] as const),
  ...CELEBRATIONS.miss.map((kind) => [kind, "miss"] as const),
];

describe("celebrations on the projector", () => {
  test("every scene shows the saying as its headline, in the guessing team's colour", () => {
    for (const [kind, outcome] of ALL) {
      const html = render(kind, outcome, 1);
      expect(html, kind).toContain(`celebration ${outcome} cel-${kind} team-1`);
      expect(html, kind).toMatch(/class="headline"[^>]*>Mazel tov!</);
    }
  });

  test("the disco has men dancing only, and no scene has women dancing", () => {
    const disco = render("disco");
    expect(disco).toContain("🕺");
    expect(disco).toContain("🪩");
    for (const [kind, outcome] of ALL) expect(render(kind, outcome), kind).not.toMatch(/💃|👯/u);
  });

  test("the jackpot's three reels all stop on the menorah", () => {
    const html = render("jackpot");
    expect(html.match(/class="reel"/g)).toHaveLength(3);
    expect(html.match(/🕎<\/b><\/div><\/div>/gu)).toHaveLength(3);
  });

  test("the fake errors pile up, starting with the match that wasn't found", () => {
    const html = render("error", "miss");
    expect(html.match(/class="err-window"/g)!.length).toBeGreaterThanOrEqual(4);
    expect(html).toContain("Error 404: match not found");
  });

  test("the dreidel lands on gimel", () => {
    const html = render("dreidel");
    expect(html).toContain('class="dreidel-face"');
    expect(html).toMatch(/ג<\/b><\/div><\/div>/u);
  });

  test("the menorah lights the shamash and all eight candles", () => {
    expect(render("menorah")).toContain("8 of 8 candles lit");
  });

  test("a miss can bring crying faces, with no rain cloud anywhere", () => {
    const html = render("crying", "miss");
    expect(html).toContain("😭");
    for (const [kind, outcome] of ALL) expect(render(kind, outcome), kind).not.toContain("🌧️");
  });

  test("game over says so, and asks for a coin", () => {
    const html = render("gameover", "miss");
    expect(html).toContain("GAME OVER");
    expect(html).toContain("INSERT COIN TO CONTINUE");
  });

  test("the melting saying drips from the saying itself", () => {
    const html = render("melt", "miss");
    expect(html).toMatch(/class="headline"[^>]*>Mazel tov!(<i class="piece drip"[^>]*><\/i>)+<\/span>/);
  });

  test("the plain scene is just the saying", () => {
    const html = render("plain");
    expect(html).toContain("celebration match cel-plain team-0");
    expect(html).not.toContain('class="piece');
  });
});
