# Chanukah Photo Match

A team memory game with your family's photos. The MC runs it from a laptop; the room watches on the projector.

**Live at:** https://chanukah-match-de41f7.gershymenzer.workers.dev/admin

The game needs a sign-in. The first time you open it, it asks you to **create the MC account** (pick a username and a password of at least 10 characters). That is the only account: after it exists, nobody else can sign up, and the photos, names and controls are hidden from anyone not signed in. Whoever helps you MC uses the same login. The projector window shares the laptop's sign-in.

**Forgot the password?** Run this in this folder, then create the account again. Players and photos are kept:

```
npx convex run --prod maintenance:resetMcAccount
```

## Party night (any laptop, nothing to install)

1. Plug the projector into the laptop. Press **Win + P → Extend** (not Duplicate).
2. In Chrome, open https://chanukah-match-de41f7.gershymenzer.workers.dev/admin and sign in.
3. Click **Open projector window**, drag that window onto the projector, click inside it and press **F11**.
4. The laptop needs internet all night.
5. For sound, set the laptop's audio to play through the projector or speakers. The sound comes from the MC window. If you see **Turn on sound** at the top, click it (browsers only allow sound after a click on the page).

Setup (photos, names) can be done ahead of time from any computer; it's all saved online.

## Before guests arrive (setup screen)

- Click the title and team names to rename them.
- Type each person's name in their team's box and press Enter. Use the arrow to move someone to the other team.
- Drop photos onto the photo box (or click it). iPhone HEIC photos must be converted to JPG first. Photos you already uploaded are skipped automatically. The setup screen lists anything it skipped.
- **Pairs on the board**: how many photos to use. Each one appears twice. If you upload more photos, a random set is picked each board.
- Press **Start game**.

## Running a turn

| Step | MC does | Projector shows |
|---|---|---|
| 1 | **Spin** (or press `S`). Only needed for the very first turn | The wheel picks someone from the team whose turn it is |
| 2 | Type the first card number, **Enter** | That card flips, and its photo is shown big beside the board (the board shrinks but stays in view for the second pick) |
| 3 | Type the second card number, **Enter** | Both photos big, side by side, then a party moment over them for about 3 seconds (see **Celebrations** below) |
| 4 | Nothing: it moves on by itself | After about 4.5 seconds (5 on a miss, so everyone can memorize the cards once the gag clears), missed cards flip back, the turn passes (a match keeps it), and the wheel spins for whoever is up |

Press **Next** (`N`) to skip the wait. Pressing **Undo last card** during the wait cancels the automatic move.

If the MC laptop loses its connection, a red **Lost the connection** bar appears at the top of the MC screen. A card you pick then flips as soon as the connection is back; pick it once and wait.

You can also click cards on the MC's mini board. Skipping the wheel is fine: just enter card numbers.

**Fixes during play:**
- **Undo last card** if you typed the wrong number. It also takes back the points if it made a match.
- **−1 / +1** on either score.
- **Make it their turn** to switch teams.
- **Players and team names** (at the bottom) to add a late guest or rename a team without touching the board or scores.
- **New board** reshuffles and resets the scores. **Back to setup** clears the board so you can change the photos. Both need a second click to confirm.

If either window is refreshed or closed, just reopen it. Nothing is lost.

## Celebrations

Every result gets a party moment on the projector with its own jingle from the MC laptop, and a shouted saying (**Mazel tov!**, **Mamash gevaldig!**, **Oy vey!**, **Nu, next time!**…). The game picks one at random, never the same one twice in a row.

- **Match (10):** money rain (CHA-CHING!), a jackpot slot machine that lands on three menorahs, a disco with a mirror ball and men dancing, air horns with confetti cannons, a rocket to the moon, fireworks, a dreidel that lands on gimel, a menorah lighting all its candles, flames (ON FIRE!), and a video-game LEVEL UP.
- **Miss (10):** a pile of fake error windows ("Error 404: match not found"), a giant hammer BONK, crickets and a tumbleweed, crying faces with the sad trombone, a system-failure glitch, a video-game GAME OVER, a banana peel slip, a balloon that lets go, the saying going down the drain, and the saying melting like candle wax.

The sayings are in `src/display/reactions.ts`, and the scenes in `src/display/Celebration.tsx` and `celebration.css`. If the projector's computer has reduced motion turned on, the saying just fades in and out (the jingles still play).

## Sound

Music and sound effects play from the MC window; the controls are at the top right.

- **Music**: a soft music-box medley of two traditional Chanukah melodies, Ma'oz Tzur and Oy Chanukah, on a loop. It dips while a result sound plays.
- **Sound effects**: a tick for each name the wheel passes and a ding when it lands, a whoosh when a card flips, a jingle for each celebration, and a fanfare for the winner. All of it is synthesized in the browser; there are no audio files.
- The slider sets the volume. All three settings are remembered on that laptop.

## After the party

Delete every photo, player and score from the live game (run in this folder):

```
npx convex run --prod maintenance:resetEverything
```

## Development

- `npm run dev` runs a local copy at http://localhost:5173/admin against the Convex **dev** deployment (separate data from the live game)
- `npm run deploy` pushes the backend to Convex production, builds, and publishes to Cloudflare (needs `npx wrangler login` once)

- `npm test` runs the tests: game rules, the backend (sign-in, the automatic turn flow) on an in-memory Convex, and the sound logic
- `npm run build` type-checks and builds
- Design doc: `docs/superpowers/specs/2026-12-09-photo-match-game-design.md`
