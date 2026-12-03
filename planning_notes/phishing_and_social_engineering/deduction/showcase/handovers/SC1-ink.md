# SC1 "The Last Course": ink handover

The ink is written over the data agent's stubs in `scenarios/showcase_deduction_board/ink/` (six stories, each
compiled to `.json` beside it). Every knot, grant, tag and gate in case sheet §11 and `SC1-data.md` is kept,
using the renamed fact ids `sc1_<role>_door` and the prefix `Dr Edwin Lark:`.

## Proof

- `bin/inklecate`: all six compile.
- Validator `--strict-social --no-graph`: **0 errors and 4 warnings**, all from the data: the `grant_facts`
  `facts` and `place` schema warnings (two), the 60 s `timedConversation`, and the lockpick's `puzzle_graph_unlocks`.
  There is **no DL finding** and no dialogue lint finding. The stub's "phone calls" warning on Dace's goodbye line
  is gone, because no Dace line says "ring", "call me" or "on the line" any more.
- dialoguelint: no findings. inkcheck: clean on all six. loopcheck: clean on `start` and `hub` in all six.
- Word caps: the longest line is 23 words face to face (Ashdown) and 21 on the phone (Dace).

## Changes beyond the stubs (for the bridge-script author)

1. **Dace's `come_now` now asks first.** It asks "Sure you're ready?" with two choices. The first is
   **"Not yet. Give me a little longer."**, the safe choice, which returns to the hub without acting. The second
   is **"Yes. Come now."**, which goes to stitch `come_now.go`. That stitch runs `~ sc1_inspector_here = true`,
   then a line tagged `#set_global:sc1_inspector_here:true`, then one more line. Job 1 step 10 and job 2 must
   choose "Yes. Come now." after "I'm ready. Get here as fast as you can." This is the close line with its
   "Not yet" sibling. There is no `#verdict_close` anywhere: the only close is the final call on the case file.
2. **Ashdown's `ask_gain` desk-key line now depends on the kind word.** If she has already given the key, the
   line refers to it. If not, it gives the sheet's hook. Neither line hands anything over. The key is still
   handed over only inside `{ sc1_ashdown_thanked: }` in `kind_word`.
3. **Dace's `hub` re-entry line depends on `sc1_inspector_here`.** It is one line in either branch, and neither
   branch has a tag.
4. **The guest stories have two lines in `start`** (the stub had one). The count is the same for all four guests.
   Their shapes are otherwise byte-identical: the same knots, the same line count per knot, the same three choices,
   and only the `#exit_conversation` tag.

## Blind read (two rounds; fresh Sonnet readers, not told who is guilty)

- **Round 1.** Best guess 30 %, and it named an innocent. The guilty guest scored highest on voice (6/10)
  because of his "stopwatch" line and a second line that pushed the blame onto the victim. The fix was to give
  Thorne and Lark the same new construction, "never wear a watch to dinner", each with its own reason. Thorne's
  second line became neutral, and Lark's "if one is wise" became "if one is lucky".
- **Round 2.** Best guess 28 %, and it named an innocent. Thorne and Lark tied at 5/10. The reader found "no
  clean tell" and no mechanical difference.
- Still true by the sheet's design, and allowed because it makes an innocent look suspicious: Pellow's concrete
  "fetching my camera" answer, Kestrel's port sauce, and Ashdown's grants landing on Pellow and Cook.

## Left

- TTS voices are not generated. The sheet makes that a later pass.
- There is no live playtest of the ink. That is the bridge jobs in sheet §13.
