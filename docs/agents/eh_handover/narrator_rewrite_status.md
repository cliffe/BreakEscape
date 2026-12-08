# eh_lodge narrator rewrite: status (8 Dec 2026)

Worktree /data/ded-voice-wt, branch vm/deduction-lodge-voice. Not pushed. No audio generated.

## Commits
- 02710f6a3a: the voice. Narrator and handler both use Charon. The styles describe only the delivery. The narrator's prefix is "The handler, recounting it later." The handler keeps "Intelligence handler on a secure line." and does NOT say "recounting after the fact", because it speaks on a live call.
- 8198ba32ed: the narration (ink, compiled json and two test files).

## Files
Done:
- ded_l_quayle.ink, ded_l_menon.ink, ded_l_oduya.ink, ded_l_wrona.ink, ded_l_hargreaves.ink: all 19 Narrator lines in each.
- ded_l_foes.ink: the fed scene's opening line.
- ded_l_secretary_line.ink: the no_answer line. It is call narration, so TTS leaves it unspoken.

Left, by choice (the next session can review this):
- ded_l_foes.ink: the 17 cause-list fragments ("X, named for nothing." / "vouched for." / "never named." / "...fetched.") are unchanged. They are tenseless participle phrases that already read as past. Changing them would also re-pin the exhaustive fed test.
- The other inks (handler, barman, netmender, secretary, steward) have no Narrator lines.
- scenario.json.erb has no narrator-voiced text. The narrator voice applies only to `Narrator:` lines in person-chat and video-call. Call and phone narration is unspoken.

## Shape
- 97 lines rewritten. The clue lines (#grant_fact) and the verdict lines (#verdict) only changed tense.
- Suspect parity is kept: the shared lines are identical across the five suspects apart from the name, the pronouns and the item. Varying them per suspect could hint at guilt.
- Word caps: the longest person-chat narrator line is 29 words ("Naming Mei Lin as one of the circle..."). The phone line is 12 words.

## Asides (15 lines: 3 shared template lines x 5 suspects)
1. On the right_clear outcome, after "X was not one of the circle. Somewhere below, the water drew back a little.": "The fog, for its part, stayed put."
   - Spoiler check: it is about the weather (flat calm, fog), it comes after the result is shown, and it reads the same for all five. It reveals no answer, code or location.
2. On the right_guilty outcome, after "X was one of the circle. One fewer voice at the rite.": "She/He would not help you again, which, to be fair, was mutual."
   - Spoiler check: it plays only after the server has confirmed the verdict, and it reads the same for every suspect. It comments on an outcome already stated and says nothing about anyone else.
3. On the first wrong call after a vouch (off the table): "I have lost a perfect night or two myself."
   - Spoiler check: it is about the handler's own past mistakes. It names no one, and it reads the same for all five.

No aside sits on a clue line, a confirm prompt, a favour line or the fed list.

## Pins changed
- test/js/lodge-delta-r1.test.mjs: the exact favor warning, which is now "A word, before you fetched it: below, a favor for one of the circle weighed as much as a wrong name."
- test/js/lodge-cult-penalty.test.mjs:
  - the same warning;
  - the parity filter's phrases, now (weighed as much as|harder than for a wrong name|leapt over a foot|a foot and a half). It still finds 4 lines per suspect.
  - the fed opening, now "By then Dagon had fed on every mistake of the night:".

## Checks (on the committed state)
- compile-ink.sh eh_lodge: 12 compiled, 0 failed. A recompile after the ENOSPC blip gave byte-identical json, and every json parses.
- dialoguelint scenarios/eh_lodge: "Totals by rule: none".
- loopcheck: start in the five suspects and in secretary_line, plus foes@fed: all clean.
- Lodge JS tests: all pass except one test in lodge-tide-sim, "X12 by hand". It fails because the sparse tree has no public/break_escape/assets/rooms/room_lodge_quay.json. The failure comes from the environment and not from this change.
- check_mapping_index_drift.rb origin/main after git fetch: 0 failures.
