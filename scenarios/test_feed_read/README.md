# test_feed_read

A Friendface post that carries a casebook clue earns it when the player reads it, not when the server sends it. A clue that is withdrawn before the post is read is never earned.

One room. Jake Brooks and Lena Fox each post once. Talk to both, wait about half a minute, then open the workstation.

## What to check

1. **Before reading.** The posts have been sent but not read: neither task is ticked and the case file holds no clue.
2. **Normal read.** Keep Jake's post on screen for about 2 seconds, or tap it. "Read Jake's post" ticks and `fr_jake_clue_earned` is true.
3. **Withdrawn first (new game).** Use the Takedown request before opening the workstation. Lena's post still shows, but it gives no clue (tapping it says it no longer counts as evidence): "Read Lena's post" stays open and `fr_lena_clue_earned` stays false.
4. **Reload.** Reload after reading. What was earned is still held, and what was not is still missing.

## Leave these alone during the read checks

The photo, the race flyer and the race sign-up sheet give the same clues by other routes (the validator requires a second route for a clue that can be withdrawn). After the takedown, the flyer gives nothing and the sign-up sheet still gives Lena's clue.
