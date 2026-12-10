import { parseRelative, type Note } from "./lily";

export type Tune = { name: string; bpm: number; notes: Note[] };

// Both melodies are traditional and in the public domain. The notation is copied from the scores
// in the Wikipedia articles "Ma'oz Tzur" (its most popular melody) and "Oh Chanukah" (repeat written out).

const MAOZ_TZUR =
  "c g c f e d c4. g'8 g4 a d, e8 f8 e4 d c2 c4 g c f e d c4. g'8 g4 a d, e8 f8 e4 d " +
  "c4. g'8 g4. g8 a4 b c2 g c4 b a g g8 f e f d2 e4. f8 g4. a8 d,4. e8 f2 e4 c a' g8 f e4 f g2 " +
  "e4. f8 g4. a8 d,4. e8 f2 e4 c a' g8 f e4 d c2";

const OY_CHANUKAH_REFRAIN = "a8 a a a bes4 a8 g a4 a8 a bes4 a8 g f4 f8 f g4";
const OY_CHANUKAH = [
  "d8 a' a a a d a a a a4 g8 f g4 e8 e a8 a a a d d a a a4 g8 f g4 e",
  "f8 g a g f4 f8 f g4 f8 e f2 f8 g a g f4 f g4 f8 e d2",
  "a'4 a2 d,4 a'4 a2 d,4 a'8 a a a g4 bes a1",
  OY_CHANUKAH_REFRAIN,
  "f8 g a1",
  OY_CHANUKAH_REFRAIN,
  "f8 e d4 r2",
].join(" ");

export const TUNES: Tune[] = [
  { name: "Ma'oz Tzur", bpm: 92, notes: parseRelative("c'", MAOZ_TZUR) },
  { name: "Oy Chanukah", bpm: 116, notes: parseRelative("d'", OY_CHANUKAH) },
];
