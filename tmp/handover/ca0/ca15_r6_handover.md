# ca15 trailer script r6: handover 2 (27 Nov)

Stopped at the 150k context guard, after finishing the script and before review round R1. Branch `video/ca-trailers-15-01`, worktree `.claude/worktrees/b-ca-trailers-next`.

## Done (commit a8163d84c)

`docs/video/scripts/ca15_trailer_script_r6.md` is a finished standalone script: DRAFT banner gone, sections 4 to 7 and 9 edited, sections 10 to 12 rewritten, no old line ids or review references left. Checked against `docs/video/recipes/ca-trailer-rules.md` at 111bf338c.

Decisions taken in it:

- **S4 line at the open** (beat 2, v40, the fixed 11-word line). Late beside the CTA it is 14 words, rate read 7.98 s against gate 6.55; a 14-beat close would push v41, v34 and v46 to their reserves. At the open it needs 11 beats, so the hook is 6 beats (3.79 s) and the open 11. Beats 1 to 3 still total 28, so the music drop stays on the red card. Replaces cached v1 (W4), as S4 allows. Owner question 2.
- **v38 replaced by v46** "This time, a stick arrives in your post." (8 words, gate 5.28, worst 4.56, slack 0.72). The old line listed two inbox items; "a free upload site" was never set up (T3, T8), and the new line states the T4 mirror. Reserve v46r "A stick arrives in your post."
- **v30r added** as a reserve for v30 (M4).
- **House rule on answers rewritten for S7/W7**: the trick, why it works and the lesson may be shown and said. The draft's owner questions on the lesson exception, the two attacker chips as tells and v38 naming risky items are dropped as moot. Question 2 (you / your staff) dropped as answered.
- **caauth**: one line (owner question 9). t17 hides the Brief's first sentence; every take asserts `/authoris|exercise|audit|\btest\b|\bscope\b|red.team|pen.?test/i` does not show.
- **T1** (definition over a brief panel) is kept as owner question 3, with a card alternative, because the orchestrator said to keep the t17 hide.
- S6 reasons for the two choice cards and the T3 thread sentence added to section 1.

Counts were made by script: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/check.py` (not in the repo; it parses the beat table, VO table, reserves and every counted caption, and greps leftovers). Last run: 116 beats, 73.263 s, 85 narrator words, all eleven lines clear both reads, no caption line over 28. Its one remaining FAIL is a regex false positive on the "Forced line breaks" paragraph. Re-create it if needed; the logic is: gate = window - lead - 0.3; stops read = words x 0.495 + 0.3 per internal stop; rate read = words x 0.57.

VO table as it stands (id, beat, words, gate, worst, slack): v40 b2 11w 6.55 / 6.27 / 0.28; v30 b3 11w 6.55 / 6.27 / 0.28; v31 b4 4w 2.76 / 2.28 / 0.48; v32 b5 7w 4.55 / 3.99 / 0.56; v41 b6 10w 5.92 / 5.70 / 0.22; v34 b7 10w 5.82 / 5.70 / 0.12; v35 b8 7w 4.55 / 3.99 / 0.56; v42 b9a 5w 3.39 / 2.85 / 0.54; v43 b10 3w 2.13 / 1.71 / 0.42; v46 b11 8w 5.28 / 4.56 / 0.72; v44 b13 9w 6.55 / 5.76 / 0.79.

## Not done

1. **Review round R1**, two separate passes in two files, then apply fixes into r6:
   - `docs/video/scripts/ca15_trailer_script_r6_review_R1_sell.md`: is the attacker/defender framing clear to a general viewer, and is every claim true of `scenarios/ca15_*`? Plan was an independent reviewer (fable52L), given the script, the rules doc and the scenario and ink files, not my conclusions.
   - `docs/video/scripts/ca15_trailer_script_r6_review_R1_timing.md`: gates (0.57 s/word, or 0.495 s/word + 0.3 s per internal stop), captions, every rule. Plan was Sonnet.
   - Points I would want each reviewer to test, without leading them: S3 proportion (the attacker is named at the open, in 9a and at the close, while the seat is 6.9 s and optional in the episode); S2's check for "two narrator lines in the imperative or first person from the attacker's side" (v42 is second person, v44 imperative, and ca15's first half is the shortcuts); whether v46's "This time" reads clearly after the blue card; whether the hook at 3.79 s still works.
2. Final report to the orchestrator: hash, 10-line framing summary, changed VO lines with gates, takes that change, open owner questions. Section 12 of the script holds the changed lines and takes; section 10 the nine owner questions.

## Gotchas

- `tmp/` is gitignored; this note is added with `git add -f` on its explicit path.
- A standalone script: the review files may cite it, but fixes go into r6 with no "R1" tags or disposition tables.
- Line ids: v45 is Variant A's line; v46 is the inbox line. Any further rewritten line takes v47 up.
- v40's wording is fixed by S4; it cannot be shortened. Its only reserve is the cached v1, and that case goes back to the owner.
- Nothing was voiced, captured or rendered.
