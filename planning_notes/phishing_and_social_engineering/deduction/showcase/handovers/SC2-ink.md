# SC2 "Lamplight": ink handover

Commit `b6a1f8496` ("Showcase SC2: ink") writes the dialogue over the data agent's stubs in
`scenarios/showcase_deduction_verdicts/ink/`. It covers six stories, each compiled to `.json` beside it. `sc2_foes.ink` is
unchanged, because its stub lines were already final. Every knot, grant, tag and gate in case sheet §11 is kept.
The four member stories come from one template, so their shape is byte-identical: the same knots, the same line
count per knot, the same choices and gates, and the same tags.

## Proof

- `bin/inklecate`: all seven stories compile.
- Validator `--strict-social --no-graph`: **0 errors, 14 warnings**, all from the data. There are no DL findings.
  The three "`sc2_vouched_*` set but never read" suggestions are gone, because the curator now reads those globals.
- dialoguelint: no findings. The longest face-to-face line is 23 words (Dunmore), and the longest phone line is
  22 words (HaX).
- inkcheck: 7 of 7 clean. loopcheck: 12 of 12 clean (`start` and `hub` on the curator, HaX and the four members),
  plus the curator after the close with a vouch recorded.

## Changes beyond the stubs (for the bridge-script author)

1. **The vouches now go through a confirm.** This follows the README lesson that every verdict choice gets a
   confirm with "Not yet" first. The hub choice reads "I'd like to vouch for <full name>." and goes to
   `vouch_<role>`. Dunmore then states the stake. The choices are **"Not yet."**, which returns to `hub.topics`,
   and **"Vouch for her/him. This can't be taken back."**, which goes to stitch `vouch_<role>.go`. That stitch
   holds the `~`, the `#set_global` and the `#verdict:trust` tags. The gate is repeated on the confirm choice.
   Sheet §13 job steps 12-13 and job 3 must pick "I'd like to vouch for …", then "Vouch for her." or
   "Vouch for him.".
2. **The HaX ring choices now go through a confirm.** "Watch where it goes." still comes first and is unchanged.
   "Have it seized at the door." goes to `ring_seen.seize_check`, which offers "Not yet." (to `hub`) and then
   "Seize it. This can't be taken back." (the `seize` tags). "Confront him now." goes to
   `ring_seen.confront_check`, which offers "Not yet." and then "Confront him. This can't be taken back." (the
   `confront` tags). The confirm choices carry the collector verdict gate and `not deduction_closed`.
3. **The member accuse confirm** says "Say it. This can't be taken back." (the stub said "Say it."). It is gated
   again.
4. **Dunmore's after-close `hub`** adds one line for each vouched member ("<name> is in my book. They have gone
   down ahead of you."). The lines read `sc2_vouched_<role>`, which is how the curator's ink records the vouch, and
   none of them reads an outcome.
5. Close knots: `close_check` and `found_out` keep "Not yet, I want to check something" and "Not yet.", each
   first. The `#verdict_close` tags are unchanged.

## Blind read (two rounds, fresh Sonnet readers, not told the truth)

- **Round 1.** Best guess was Quist at 35 %. The reader flagged four issues, all fixed:
  - HaX's watch line "He still needs naming" leaned guilty. It became "He's still your call."
  - Dunmore's "I could not say where … at that hour" contradicted his stair times. He now says he could not say
    whether they looked in at the hall.
  - The lore line grouped the guests as "newer" and the staff as "long standing". The pairing now crosses the
    clear/guilty split.
  - Three filler lines were rewritten.
- **Round 2.** Best guess was Quist at 30 %, which the reader called "barely above chance" and "driven by
  mechanics, not voice". Those mechanics are fixed by the sheet: the ring knot exists only for the ring's
  wearer, and Dunmore's two topics split hall and stair. On voice, Quist scored 6, Morrow and Penhallow 5, and
  Calloway 4. The reader found every irreversible call confirmed with "Not yet" first. It called the tone "pulp
  cosmic horror with wit, holds up".
- **Left as the sheet specifies:** Quist's guarded line "Here and there…", which matches Morrow's construction
  (P-g), and Dunmore's "could not have, unless they slipped past me". Choosing "Watch" removes HaX's ring option
  for good (sheet gate `sc2_ring_choice == ""`), so the player must then name Quist by another route. A reader
  noted this. The sheet intends it, but the designer may want to revisit it.

## Left

- TTS (a later pass) and the live bridge jobs (sheet §13), which need the new choice texts above.
