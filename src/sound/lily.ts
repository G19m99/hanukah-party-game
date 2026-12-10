/** A melody note: MIDI pitch (null for a rest) and length in beats (a quarter note is 1). */
export type Note = { midi: number | null; beats: number };

const LETTERS = "cdefgab";
const SEMITONES = [0, 2, 4, 5, 7, 9, 11];
const TOKEN = /^([a-g]|r)((?:is|es)*)([',]*)(\d+)?(\.*)$/;

const marks = (s: string, ch: string) => s.split("").filter((c) => c === ch).length;

/** Diatonic step count from C-1: C4 (middle C) is 4 * 7. */
function absoluteStep(pitch: string): number {
  const letter = LETTERS.indexOf(pitch[0]);
  return (3 + marks(pitch, "'") - marks(pitch, ",")) * 7 + letter;
}

/**
 * Read a melody written in LilyPond's `\relative` mode, the notation Wikipedia uses for scores,
 * so traditional tunes can be pasted in verbatim. Supports notes, rests, sharps (`is`), flats (`es`),
 * octave marks, durations and dots; ignores bar lines, slurs and beams.
 */
export function parseRelative(start: string, music: string): Note[] {
  let prevStep = absoluteStep(start);
  let beats = 1;
  const notes: Note[] = [];
  for (const token of music.replace(/[()[\]|~]/g, " ").split(/\s+/).filter(Boolean)) {
    const m = TOKEN.exec(token);
    if (!m) throw new Error(`Can't read "${token}"`);
    const [, name, accidentals, octaves, duration, dots] = m;
    if (duration) beats = (4 / Number(duration)) * (2 - 1 / 2 ** dots.length);
    if (name === "r") {
      notes.push({ midi: null, beats });
      continue;
    }
    const letter = LETTERS.indexOf(name);
    let diff = (((letter - (prevStep % 7)) % 7) + 7) % 7;
    if (diff > 3) diff -= 7;
    const step = prevStep + diff + 7 * (marks(octaves, "'") - marks(octaves, ","));
    prevStep = step;
    const shift = (accidentals.match(/is/g)?.length ?? 0) - (accidentals.match(/es/g)?.length ?? 0);
    notes.push({ midi: (Math.floor(step / 7) + 1) * 12 + SEMITONES[step % 7] + shift, beats });
  }
  return notes;
}
