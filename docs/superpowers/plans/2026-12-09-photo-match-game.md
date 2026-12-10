# Family Photo Match Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A two-window party memory game: MC controls from `/admin`, projector shows `/display`, synced through a local Convex backend.

**Architecture:** One Convex `games` document holds all game state; `players` and `photos` tables hold setup data; photos live in Convex file storage. Pure game rules live in `convex/logic.ts` (unit-tested with Vitest) and are called by thin Convex mutations. Two React views subscribe to one `game.state` query.

**Tech Stack:** Vite, React 19, TypeScript, Convex (local anonymous deployment), Vitest, canvas-confetti.

**Spec:** `docs/superpowers/specs/2026-12-09-photo-match-game-design.md`

## Global Constraints
- Runs entirely on the MC laptop; no Convex login, no internet required at play time.
- `/display` never shows admin controls.
- Refreshing either window must not lose or replay game state.
- Each photo appears exactly twice on the board; cards numbered 1..N for the MC/players.
- Match → points to team, same team spins again. Miss → MC presses Next → cards flip back, other team.
- Spinner never repeats a team member until everyone on that team has gone.
- Default points per match: 1.
- No git commits unless the user asks (harness rule) — commit steps omitted.

## Review Focus
1. **Unreadable photos (iPhone HEIC, huge files)** → upload resizes to max 1280px JPEG in-browser; files the browser can't decode are skipped with a visible "couldn't read" message, not a broken card. (Task 4)
2. **Bad card number from the MC** (0, > N, already matched, already face up, a third card) → rejected with a clear message, state unchanged. (Task 2 tests)
3. **A team with no players** → Spin returns an error message instead of crashing; game still playable. (Task 2 test for `pickPlayer` returning null; Task 3 surfaces it)
4. **Board size larger than photo count** → board uses `min(boardPairs, photos)`; never produces undefined cards. (Task 2 test)
5. **Display refreshed mid-game** → shows current board and current player without replaying the spin animation. (Task 6: animation keyed on `spinSeq` change after mount)

---

### Task 1: Scaffold Vite + React + Convex (local)

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `convex/schema.ts`, `.gitignore`

**Interfaces:**
- Produces: `convex/schema.ts`
  - `games`: `title: string, teamNames: string[2], pointsPerMatch: number, boardPairs: number, phase: "setup"|"playing"|"finished", cards: {photoId: Id<"photos">, matched: boolean}[], revealed: number[] (0-based), scores: number[2], currentTeam: number (0|1), turn: "spin"|"pick"|"result", lastOutcome?: "match"|"miss", currentPlayerId?: Id<"players">, spinSeq: number, usedPlayerIds: Id<"players">[][] (per team)`
  - `players`: `name: string, team: number`
  - `photos`: `storageId: Id<"_storage">`
- `src/App.tsx` routes by `window.location.pathname`: `/display` → `<Display/>`, anything else → `<Admin/>`.
- npm scripts: `dev` (vite + `convex dev` in parallel), `test` (`vitest run`), `build`.

- [ ] **Step 1:** Write config files by hand (directory is non-empty, so `create-vite` would prompt). Install `react react-dom convex canvas-confetti` and dev deps `vite @vitejs/plugin-react typescript @types/react @types/react-dom @types/canvas-confetti vitest npm-run-all2`.
- [ ] **Step 2:** Run `CONVEX_AGENT_MODE=anonymous npx convex dev --once`. Expected: local deployment created, `.env.local` has `VITE_CONVEX_URL=http://127.0.0.1:...`, `convex/_generated/` exists.
- [ ] **Step 3:** Run `npx tsc --noEmit -p .` Expected: no errors.

### Task 2: Game rules (pure, TDD)

**Files:**
- Create: `convex/logic.ts`
- Test: `convex/logic.test.ts`

**Interfaces:**
- Produces (all generic over id type `T extends string`):
  - `buildDeck<T>(photoIds: T[], pairs: number, rand: () => number): { photoId: T; matched: boolean }[]`
  - `pickPlayer<T>(teamPlayerIds: T[], used: T[], rand: () => number): { playerId: T; used: T[] } | null`
  - `type FlipState<T> = { cards: {photoId: T; matched: boolean}[]; revealed: number[]; scores: number[]; currentTeam: number; pointsPerMatch: number }`
  - `applyFlip<T>(s: FlipState<T>, cardNumber: number): { ok: true; state: FlipState<T>; outcome: "first"|"match"|"miss"; finished: boolean } | { ok: false; error: string }`
  - `nextTeam(currentTeam: number, lastOutcome: "match"|"miss"|undefined): number`

- [ ] **Step 1: Write failing tests**

```ts
test("buildDeck: each chosen photo appears exactly twice", ...)   // 5 photos, 3 pairs → length 6, 3 distinct ids each count 2
test("buildDeck: pairs capped at photo count", ...)               // 2 photos, 10 pairs → length 4
test("pickPlayer: no repeats until all used, then resets", ...)   // ids [a,b,c]: three picks are distinct; 4th pick returns used.length 1
test("pickPlayer: empty team returns null", ...)
test("applyFlip: first card reveals", ...)                        // revealed [i], outcome "first"
test("applyFlip: matching second card marks matched and scores", ...) // scores[currentTeam] += pointsPerMatch, both matched, outcome "match"
test("applyFlip: non-matching second card is a miss", ...)        // revealed length 2, scores unchanged
test("applyFlip: finished when last pair matched", ...)
test("applyFlip: rejects 0, N+1, matched card, face-up card, third card", ...) // ok false with errors:
  // "No card N" | "Card N is already matched" | "Card N is already face up" | "Two cards are up — press Next"
test("nextTeam: match keeps team, miss switches", ...)
```

- [ ] **Step 2:** `npx vitest run convex/logic.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement `convex/logic.ts`. `buildDeck`: shuffle copy of ids, take `min(pairs, ids.length)`, duplicate, Fisher-Yates with `rand`. `applyFlip`: 1-based `cardNumber` → index `cardNumber-1`; when `revealed` reaches 2, compare photoIds.
- [ ] **Step 4:** `npx vitest run` → all PASS.

### Task 3: Convex functions

**Files:**
- Create: `convex/game.ts`

**Interfaces:**
- Consumes: Task 2 functions; Task 1 schema.
- Produces (`api.game.*`):
  - query `state()` → `{ game: Doc<"games"> (defaults if none), players: Doc<"players">[], photos: {_id, url}[] }`
  - mutations: `updateSettings({title?, teamNames?, pointsPerMatch?, boardPairs?})`, `addPlayer({name, team})`, `removePlayer({id})`, `setPlayerTeam({id, team})`, `generateUploadUrl()`, `addPhoto({storageId})`, `removePhoto({id})` (also deletes storage), `startGame()`, `spin()` → `{ok, error?}`, `flip({cardNumber})` → `{ok, error?, outcome?}`, `next()`, `setCurrentTeam({team})`, `adjustScore({team, delta})`, `newBoard()` (reshuffle, scores 0, stay playing), `backToSetup()`
- Helper `getOrCreateGame(ctx)` used by every mutation (single game doc).
- `spin()`: `pickPlayer` on current team, sets `currentPlayerId`, increments `spinSeq`, `turn = "pick"`.
- `flip()`: `applyFlip`; outcome match/miss → `turn = "result"`, `lastOutcome` set; `finished` → `phase = "finished"`.
- `next()`: `revealed = []`, `currentTeam = nextTeam(...)`, `turn = "spin"`.

- [ ] **Step 1:** Implement `convex/game.ts`.
- [ ] **Step 2:** `CONVEX_AGENT_MODE=anonymous npx convex dev --once` → deploys with no errors; `npx tsc --noEmit -p convex` clean.
- [ ] **Step 3:** Smoke via CLI: `npx convex run game:addPlayer '{"name":"Test","team":0}'` then `npx convex run game:spin` with no photos → `startGame` must reject with "Upload at least 1 photo"; `spin` with team 1 empty after `setCurrentTeam 1` → `{ok:false, error:"No players on <team name>"}`.

### Task 4: Admin — Setup screen

**Files:**
- Create: `src/admin/Admin.tsx` (picks Setup vs Control by `game.phase`), `src/admin/Setup.tsx`, `src/admin/resizeImage.ts`

**Interfaces:**
- Consumes: `api.game.state`, setup mutations.
- Produces: `resizeImage(file: File, maxSide = 1280): Promise<Blob>` (canvas → JPEG 0.85; rejects if image can't decode).

- [ ] **Step 1:** Setup UI: title, two team-name inputs, player list per team (add with Enter, move between teams, remove), photo drop/multi-select with thumbnails + remove, board-size number (shows "N photos uploaded → board of 2×min(N,size) cards"), points per match, "Open projector window" (`window.open("/display")`), "Start game".
- [ ] **Step 2:** Upload loop: resize → `generateUploadUrl` → POST → `addPhoto`; show progress "Uploading 3/40" and list of skipped filenames.
- [ ] **Step 3:** Verify in browser: add players to both teams, upload photos (include one non-image file → skipped message), start game.

### Task 5: Admin — Control screen

**Files:**
- Create: `src/admin/Control.tsx`

- [ ] **Step 1:** Shows: current team + player, scores with ±1 buttons, Switch team, big **Spin** (enabled when `turn === "spin"` or `"pick"` before any card flipped), card-number input (autofocus, Enter → `flip`), clickable numbered mini-board (matched cards greyed, revealed highlighted), **Next** (enabled when `turn === "result"`), error/outcome line ("MATCH! +1 Custard" / "No match"), New board, Back to setup. Keyboard: `S` = spin, `N` = next when input is empty.
- [ ] **Step 2:** Verify in browser: spin, flip a miss → Next → team switches; flip a match → same team; invalid numbers show the error text.

### Task 6: Display — projector view

**Files:**
- Create: `src/display/Display.tsx`, `src/display/Board.tsx`, `src/display/Wheel.tsx`, `src/display/Winner.tsx`, `src/display/display.css`

**Interfaces:**
- Consumes: `api.game.state` only (no mutations).

- [ ] **Step 1:** Layout: party title; two team score panels (active team glows); board grid auto-sized to fill 16:9 screen; each card shows its number face-down, photo face-up (CSS 3D flip); matched cards stay up with team-color border. Setup phase → "Get ready" splash with title and team rosters.
- [ ] **Step 2:** `Wheel`: overlay that animates when `spinSeq` increases after mount (~4s ease-out, lands on `currentPlayerId`), then shows "🎯 {name}, pick two cards!" banner and auto-hides after the first flip. On mount with existing `spinSeq`, no animation — just the banner if `turn === "pick"`.
- [ ] **Step 3:** Outcome flash: "MATCH!" / "No match" overlay when `turn === "result"`.
- [ ] **Step 4:** `Winner`: `phase === "finished"` → winning team (or tie) with final scores + canvas-confetti.
- [ ] **Step 5:** Verify in browser with both windows open: every admin action shows on display within a second; refresh display mid-turn → no wheel replay.

### Task 7: Party-night run + README

**Files:**
- Create: `README.md`

- [ ] **Step 1:** README: `npm run dev`, open `http://localhost:5173/admin`, Win+P → Extend, drag `/display` window to projector, F11.
- [ ] **Step 2:** Full playthrough with a 3-pair board to the winner screen; `npx vitest run` passes; `npm run build` succeeds.
