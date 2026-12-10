import { expect, test } from "vitest";
import { wheelFontSize, wheelLabel } from "./wheelLabels";

// Room for a label: from the rim inset (0.9R = 270) to just outside the hub (0.12R = 36), minus padding.
const ROOM = 220;
// Outfit ExtraBold averages ~0.6em per character.
const width = (label: string, fontSize: number) => label.length * fontSize * 0.6;

test("a 14-character name fits between hub and rim", () => {
  const names = ["Grandma Ruthie", "Avi"];
  const size = wheelFontSize(names, 180);
  expect(width(wheelLabel("Grandma Ruthie"), size)).toBeLessThanOrEqual(ROOM);
});

test("a very long name is shortened so it still fits", () => {
  const long = "Great-Aunt Bracha from Lakewood";
  const label = wheelLabel(long);
  expect(label.endsWith("…")).toBe(true);
  expect(width(label, wheelFontSize([long], 360))).toBeLessThanOrEqual(ROOM);
});

test("short names stay large but capped", () => {
  expect(wheelFontSize(["Dina", "Avi"], 180)).toBe(40);
});
