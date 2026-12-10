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

  test("the plain scene is just the saying", () => {
    const html = render("plain");
    expect(html).toContain("celebration match cel-plain team-0");
    expect(html).not.toContain('class="piece');
  });
});
