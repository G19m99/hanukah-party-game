import { describe, expect, test } from "vitest";
import { TUNES } from "./melodies";

const pitched = (name: string) => TUNES.find((t) => t.name === name)!.notes.flatMap((n) => (n.midi === null ? [] : [n.midi]));
const totalBeats = (name: string) => TUNES.find((t) => t.name === name)!.notes.reduce((sum, n) => sum + n.beats, 0);

describe("the background tunes", () => {
  test("Ma'oz Tzur spans G below middle C up to the C above, and fills whole 4/4 bars", () => {
    const notes = pitched("Ma'oz Tzur");
    expect(Math.min(...notes)).toBe(55);
    expect(Math.max(...notes)).toBe(72);
    expect(notes.at(-1)).toBe(60);
    expect(totalBeats("Ma'oz Tzur") % 4).toBe(0);
  });

  test("Oy Chanukah stays between D and the D an octave up, and ends on D", () => {
    const notes = pitched("Oy Chanukah");
    expect(Math.min(...notes)).toBe(62);
    expect(Math.max(...notes)).toBe(74);
    expect(notes.at(-1)).toBe(62);
  });
});
