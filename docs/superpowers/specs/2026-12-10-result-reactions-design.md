# Result reactions: varied sayings and animations

Approved 2026-12-10 (short design for a small change).

## Why

After the party, the fixed "Mazel tov!" / "Oy vey!" badge felt repetitive. Each result should
feel a little different so the room keeps laughing.

## What

On the projector, every match or miss shows a saying and an animation drawn from shuffled decks.
Nothing repeats until its deck runs out, and a new round never starts with the one just shown.
Sayings and animations are drawn independently, so they mix.

- Match sayings: Mazel tov! · Mamash gevaldig! · Nes gadol! · Gimel! · Holy latkes! · Such nachas!
- Miss sayings: Oy vey! · Oy gevalt! · S'iz nisht pashut! · Oy, a broch! · So close! · Nu, next time!
- (Later the same day the family swapped in Mamash gevaldig!, S'iz nisht pashut! and Oy, a broch!
  for Yasher koach!, Shin! and Feh!.)
- Match animations: pop (today's), dreidel spin (spins in, wobbles, settles), gelt shower (gold
  coins rain behind the saying)
- Miss animations: pop (today's), head shake ("no, no"), droop (drops in, then sags)
- Every animation fits the existing 2.2-second flash, which ends before the turn moves on (3 s after a match, 3.5 s after a miss).
- With reduced motion requested, all of them become a plain fade and no coins fall.

## Approach

Chosen: the projector window draws from its own decks. It is the only screen that shows the
result. Considered and set aside: deriving the pick from game state, or storing it on the
server. Both would only matter if another screen had to show the same saying, and none does.

## Not changing

The MC screen's wording and the match and miss sounds.
