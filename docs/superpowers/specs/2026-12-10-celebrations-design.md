# Party celebrations after each result

Status: approved 2026-12-10, with the disco change below.

## Why

The shuffled sayings (see `2026-12-10-result-reactions-design.md`) made results less
repetitive, but a result should be a party moment: something big and silly takes over the
projector, with music to match. That means a win celebration for a match and an "error" gag
for a miss.

## Goals

- After every match, one of five celebrations; after every miss, one of five gags. Each has its
  own visual on the projector and its own original jingle on the MC laptop, in sync.
- The same celebration never plays twice in a row.
- The shuffled saying stays as the headline of every celebration.
- Fun from across the room: big, bright, emoji-heavy, readable at projector size (16:9).

## Non-goals and anti-goals

- No commercial songs or clips. The repo is public, and every sound is synthesized in the browser.
- No user-uploaded sounds (considered; the user chose built-in jingles).
- Misses must still leave time to memorize the two photos. A gag that hides them until the
  cards flip back would hurt the game.
- The MC screen's wording doesn't change.
- Nothing immodest: no women dancing or similar imagery anywhere (a family requirement).

## The lineup

Match (win):
- **Money rain:** 💸💰🤑💵 rain down and sway. A "CHA-CHING!" sticker stamps on. Jingle: cash
  register ka-ching, then a short funky bass-and-brass riff.
- **Jackpot:** a slot machine with three reels spins and stops one by one on 🕎🕎🕎. "JACKPOT!"
  lights blink and gelt coins burst out. Jingle: reel ticking, a ding per reel, then a payout
  arpeggio.
- **Disco:** the screen strobes party colours, a 🪩 swings down, and 🕺 men dance across (only
  men: no women dancing, keep it modest). Jingle:
  four-on-the-floor beat with hi-hats and an octave bassline.
- **Air horns:** 📯 in the corners recoil while confetti cannons fire. "LET'S GOOO!" Jingle: air
  horn blasts, da-da-daaa.
- **Rocket:** a 🚀 blasts across with a 💨 trail and stars. "TO THE MOON!" Jingle: rising whoosh
  and arpeggio with a sparkle on top.

Miss (fail):
- **Fake error:** cartoon error windows (⚠️ "ERROR 404: match not found" with an OK button)
  cascade across the screen. Jingle: a buzzer beep per window.
- **Bonk:** a giant 🔨 bonks the headline, which squashes while 💫 spin. Jingle: bonk, then boing.
- **Crickets:** the lights dim, 🦗 chirp, and a tumbleweed rolls past. "…awkward." Jingle: cricket
  chirps.
- **Rain cloud:** a 🌧️ cloud rains on the guessing team's score panel. Jingle: the existing sad
  trombone.
- **Glitch:** the screen shakes and the headline glitches into colour-split copies. "SYSTEM
  FAILURE." Jingle: a crash and a power-down sweep.

Added the same day, at the family's request (at least 10 of each):

- Match: **Fireworks** (OOOH! AAAH!), **Dreidel** landing on gimel (TAKE THE WHOLE POT!), **Menorah**
  lighting the shamash and all eight candles, **On fire** (ON FIRE!), **Level up** (8-bit, an XP bar
  and +1 by the team's score).
- Miss: **Game over** (8-bit, INSERT COIN TO CONTINUE), **Banana peel** (WHOOPS!), **Balloon** that
  lets go, **Down the drain**, **Melting** like candle wax.
- **Crying faces** (😭😢🥺 with tears, sad trombone) replaced the rain cloud.

## Decisions

- **The server picks** (chosen). When the second card is flipped, `flip` picks the celebration
  for the outcome at random, excluding the one shown last time. It saves the pick on the game
  as `celebration`. The projector shows it and the MC laptop's sound cues play its jingle. Both
  key off `resultSeq`, as the result sound does today.
  - Considered: both windows derive the pick from game state with a shared seeded shuffle. No
    backend change, but fragile and harder to follow.
  - Considered: the projector picks and reports it back. Racy, and the projector would need to
    write to the game.
- **Timing.** A celebration runs 3.5 s (today's badge: 2.2 s). The automatic next turn moves from
  3 s to 4.5 s after a match, and from 3.5 s to 5 s after a miss. That leaves about 1.5 s with
  the photos in clear view afterwards. Each turn gets about 1.5 s longer.
- **Headline.** The shuffled saying stays the headline and keeps its own shuffle on the
  projector. The badge animations from the previous change go: each celebration now moves its
  headline its own way.
- **Reduced motion:** a plain fade of the headline and no moving scenery. Jingles still play.
- **Sound** keeps playing from the MC laptop through the existing engine, with the existing
  music ducking under it.

## Left to the builder

The exact choreography, emoji counts, colours and jingle notes, within the 3.5 s budget. The
visuals are checked at 1280×720 in a temporary preview page and the jingle levels are measured,
as was done for the earlier sounds.

## Testing

- Backend: `flip` saves a celebration that fits the outcome and is never the same as the last
  one. The automatic next turn waits the new times.
- Sound cues: a new result cues that celebration's jingle.
- Projector: each celebration renders its scene and headline (static markup tests).
- Browser: every scene checked at 16:9, mid-animation and at the end. Every jingle's peak level
  stays below clipping.
