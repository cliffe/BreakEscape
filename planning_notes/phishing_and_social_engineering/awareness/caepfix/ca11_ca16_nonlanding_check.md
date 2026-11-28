# ca11 and ca16: does the play scene finish without landing?

Background. The shared runner branch for `play` completes the stage only when the scene reports `result.finished === true` on a normal close, as the guess branch does (`ca11_PLAN.md:160`, runner code `public/break_escape/js/minigames/episode-runner/episode-runner-minigame.js:1265-1275`, `_completeWhileAway` call at `:1272`). A close with X, or a result that is not finished, leaves the stage open. Landing alone is therefore not enough: any scene with a "missed" ending must report finished on that ending too.

## ca11 (sheet marker, taker mode)

1. Route without landing: the plan said a run "ends on landing or on the third failed call" (`ca11_PLAN.md:50`), but never said the scene reports a finished result on the failed ending. The line at `:160` only covers "a finished result". Gap. There was also no route for a player who has seen enough.
2. Marks `play` complete: not stated before the fix. The flip's missed wording depends on it (`:174-175`, `strings.flipPlay.missed`; owner item 9 at `:255` says "a run that fails stays failed (the flip says so and the episode goes on)", which only works if the failed ending finishes).
3. X mid-scene: stage stays open, scene restarts with all three calls, nothing stored (`:163`). Side effect: X is a free retry until the player lands or finishes a run. Accepted for one run per game.

Fix added (minor), in `ca11_PLAN.md` under the play-stage item, directly after the `:163` line: the third failed call and a new "Stop calling" button both return `{ finished: true }` with `landedGlobal` left false, so `_completeWhileAway('play', ...)` fires and the flip shows the missed wording. Proof item added above the "Each item ships with unit tests" line (near `:186`): unit tests for each ending and for X, and two live runs (fail out to the flip with a reload; X part-way and restart).

## ca16 (reply board, `play` after `flip`)

1. Route without landing: not needed. The scene has no failing outcome and no "missed" wording. It always ends at the last card, however the two messages are spent (silent row, refusal, question back, or the same person twice); the scene returns `{ finished: true }` "from the last card only" (`ca16_PLAN.md:114`). A player cannot fail, give up or run out of tries, and the budget of two messages is spent, not lost (`:27-42`).
2. Marks `play` complete: yes, on that finished result, through `this._completeWhileAway('play', { sent: { kind: 'play' } })` (`ca16_PLAN.md:96`, matching `:1272`). `play` follows `flip` here, no `landedGlobal` is read, and the flip carries no missed text (`:91`).
3. X mid-scene: stage stays open and the scene restarts from its first screen (`ca16_PLAN.md:97`). The proof list already covers a close part-way and reopen (`:121`). Nothing to add; no fix made to ca16.

Only ca11 changed.
