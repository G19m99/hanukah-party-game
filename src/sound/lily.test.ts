import { describe, expect, test } from "vitest";
import { parseRelative } from "./lily";

const midis = (notes: { midi: number | null }[]) => notes.map((n) => n.midi);
const beats = (notes: { beats: number }[]) => notes.map((n) => n.beats);

describe("parseRelative (LilyPond relative mode)", () => {
  test("Maoz Tzur's first phrase lands on the right pitches and rhythm", () => {
    const notes = parseRelative("c'", "c g c f e d c4. g'8 g4 a d, e8 f8 e4 d c2");
    // C4 G3 C4 F4 E4 D4 C4 | G4 G4 A4 D4 E4 F4 E4 D4 C4
    expect(midis(notes)).toEqual([60, 55, 60, 65, 64, 62, 60, 67, 67, 69, 62, 64, 65, 64, 62, 60]);
    expect(beats(notes)).toEqual([1, 1, 1, 1, 1, 1, 1.5, 0.5, 1, 1, 1, 0.5, 0.5, 1, 1, 2]);
  });

  test("each note goes to the nearest octave, then ' and , move it an octave", () => {
    expect(midis(parseRelative("d'", "d8 a' a d"))).toEqual([62, 69, 69, 74]);
    expect(midis(parseRelative("c'", "c b c a c,"))).toEqual([60, 59, 60, 57, 48]);
  });

  test("sharps (is) and flats (es) shift the note but not the octave choice", () => {
    expect(midis(parseRelative("c'", "fis bes g"))).toEqual([66, 70, 67]);
  });

  test("rests keep their length and don't move the reference note", () => {
    const notes = parseRelative("c'", "e4 r8 f r2.");
    expect(midis(notes)).toEqual([64, null, 65, null]);
    expect(beats(notes)).toEqual([1, 0.5, 0.5, 3]);
  });

  test("bar lines, slurs and beams are ignored", () => {
    expect(midis(parseRelative("c'", "f8 g a ([g]) f4 | g"))).toEqual([65, 67, 69, 67, 65, 67]);
  });
});
