# Family Photo Match — Party Game Design

**Date:** 2026-12-09 · **Status:** approved · **Use:** one-time, tonight's family party

## Intent
A home-built replacement for Pairfect (playpairfect.com): a team memory-match game using the family's own photos, run by an MC from a laptop and shown to the room on a projector. Built rather than bought; needs to work tonight, reliably, with no account or internet dependency.

## Goals
- MC sets up: party title, two team names, players (name + team), photo upload, board size, points per match.
- Projector shows the board, scores, whose turn it is, a spinner, card flips, and a winner screen.
- MC drives everything from a separate control screen; projector view updates live.

## Non-goals
- Phone mirroring, multi-room, guest upload links, sound packs, accounts/auth, cloud hosting.

## Anti-goals
- Anything that can break mid-party: the projector must never show admin controls; a refresh must not lose game state.

## Constraints
- Projector is a second (extended) display on the MC's laptop → both windows on one machine.
- Convex runs as a local anonymous deployment (no login, works offline).

## Approaches considered
1. **React + Convex local (chosen)** — reactive sync between `/admin` and `/display`, built-in file storage, state survives refresh. User's pick.
2. Single-page app with BroadcastChannel/localStorage — no backend, but photos in IndexedDB and cross-window sync are fiddlier; no win for tonight.
3. Single screen like Pairfect — MC types numbers on the projected screen; rejected because the user wants a separate MC screen.

## Design (as approved)
- **Routes:** `/admin` (MC laptop), `/display` (projector, fullscreen).
- **Setup:** title, team names, players + team, multi-photo upload (Convex storage), board size (# pairs), points per match (default 1).
- **Cards:** each photo appears twice; board shuffled; cards numbered 1..N.
- **Turn:** MC presses Spin → projector wheel lands on a random player from the current team; no repeats until all team members have gone. MC enters two card numbers → cards flip on projector.
  - Match → cards stay up, team scores, same team spins again.
  - No match → MC presses Next → cards flip back, other team's turn.
- **Overrides:** switch current team, adjust scores, reset/new board.
- **End:** all pairs found → winner screen with confetti.
- **Tech:** Vite + React + TypeScript + Convex.

## Left to the builder
Visual style, animations, exact layout, how board size picks photos (random subset when more photos than pairs).
