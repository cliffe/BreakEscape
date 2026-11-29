# Handover: ca18 trailer script r2 (29 Nov)

Stopped at the context guard after writing the script. **Script written and committed; no review round run.**

## Done
- `docs/video/scripts/ca18_trailer_script_r2.md`: full r2 draft, 72.61 s, 14 shots, all from existing takes (no new take needed; optional t05r with Lorna's bubble on). 4 new TTS lines (v12, v15, v16, v17), 7 reused clips plus batch `only`/`cta`. Close is layout C as in `tools/video/edits/ca17_trailer_r3.json`.
- Frames pulled and checked (scratchpad, may be cleared): t01 bar shows the whole hook line; t03 bar shows A6 on two lines; t02b 32.9 has the guess list's top note (banned word "exercise") scrolled away; t02b 57.2 shows "A staff wiki login, used nowhere else" struck through, "did not work"; t04 list shows both lockout rows; t05 room view with Lorna seated.

## Key design calls (check in R1)
- Thread on the spray; lesson v17 from scn flipDefenderLine/"The one habit", said once, at the end over t02b 52.6–59.4 (the reused accounts open, the wiki login "used nowhere else" does not), after Lorna's reset line (T7).
- T4: defend item is the lockout alert pair (genuine 08:54 opened, "Is this one real?" unanswered); scn `:610` says the fake lockout is the spray's next move.
- All guess-list shots use t02b at 16:9 zoom 3 (600 px panel fits 640 window, text ~33 px); 9:16 1.125 crops ~30 px a side (check on a still; fallback 0.5625 + insets).
- 9:16 hook/ama_flip at 1.125 on Ama with a burned caption (bar too wide for 540 px).
- Chips: "Free breach checkers", "'New sign-in' alerts", "A new password, not a tweak".

## Open (next agent)
1. Run R1 (sell and truth) and R2 (silent viewing and timing) per the user's brief, then R3+ until no B/M, max 5. Files `docs/video/scripts/ca18_trailer_script_r2_review_R<n>.md`; revise the script after each.
2. Likely review points to pre-empt: 28 s of guess-list footage (R2 drag); T7 Lorna's line is a statement, not a question; T1 topic line has no cost; T9 research+builder 8.2 s over the 6 s guide; "3 of 5 accounts opened" vs S7 tally; v17 "No words off the website" wording; whether "A new password, not a tweak" sits too close to the lesson; scn line ref for flipDefenderLine in the truth check (grep result in this commit's log).
3. Do not read the ca20 r8 or ca13 r8 scripts. Never open SecGen XML or exploit guides.

## Commit rules
`git add -- <paths>`, `git diff --cached --stat`, `git commit -m ... -- <paths>`; no -A, globs, amend, stash, reset, checkout; no attribution lines. Other agents share the tree.
