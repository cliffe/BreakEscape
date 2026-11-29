# Handover: ca19 trailer script r2, review rounds (29 Nov)

Stopped at the context guard after writing the script. **Done:** `docs/video/scripts/ca19_trailer_script_r2.md` (71.32 s, 8 new VO lines, 1 new take t08). **Not done:** every review round (R1 sell and truth, R2 silent viewing and timing, more until no B or M, at most 5), each written to `docs/video/scripts/ca19_trailer_script_r2_review_R<n>.md`, with the script revised after each.

Brief (unchanged): worktree `/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next`, branch video/ca-trailers-15-01. Planning text only. Commit explicit paths (`git add -- <paths>`, `git diff --cached --stat`, `git commit -m ... -- <paths>`), no attribution lines, touch only ca19 script files. Checklist: `docs/video/recipes/ca-trailer-rules.md`. Never open SecGen XML or exploit guides. Banned on screen and in VO: "Break Escape", "red team", "authorised exercise", "and that's the point". Guard at about 130k tokens.

## CA0 rulings applied
- No attacker seat: told from the attacker's side as ca20 r8 (v15 names the attacker, v16 and v17 are attacker imperatives), tabs YOUR CHOICES / YOUR INBOX, layout C close (`only_pos: "top"`, coded in `tools/video/remotion/src/closeLayout.js` and `CaClose.tsx`).
- Hook is restart footage under the narrator (t03 `freezeAt` 5.60, beat 1 unpicked, v3), not Anjali.
- T5 re-cut from t03: pick_restart (4.90–9.30), led_restart (20.90–25.40), pick_save (15.00–19.40), led_save (26.00–30.20).
- T4: checked. 15:30 "Updates installed: restart within a day" (scn `:364`–`:390`) is **genuine** (`isPhish: false`); 15:10 "Action needed: allow the required update" (`:328`–`:362`) is the fake. The restart repeats, so the new take t08_restart_notice (+ t08b) is flagged, entry state the defend seed from `docs/video/takes_ca19.md`.
- t05b at 9:16 0.5625 with bars.

## Things a reviewer should press on (my own doubts)
- Topic shot is a 6.2 s freeze on beat 3 ("Threat blocked: a file tried to run") at 16:9 z3; the frame time 12.80 was seen on a contact sheet only, and the window must exclude the option boxes (estimated y 180–540). T1 "footage of the thing": arguable.
- Choices panels render 16 px in 9:16 and 1:1 (M18), owner question 2.
- Niamh's cast line is a burned caption (bubble hidden in take), M12 minor; she sits after led_save, not at the end, so T7 is met by ending on the lesson.
- v19 "Two update emails. One is fake." names a fake whose reason is not said (T3 or T11 risk), owner question 6.
- Tails at the gate on v14, v18, v20, v21 are 0.30 s (M3 floor); estimates leave about 1 s more.
- Episode name 31 characters on open and close cards (M5), owner question 4.
- Chip line refs for the "Also inside" row are approximate (`about :194`, `:300`–`:326`); re-grep before R1 signs them off.
- The red card title "Your afternoon, their way in" is exactly 28.

Frames viewed (scratch, may be cleared): `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca19r2/sheet1.png` and `sheet2.png`. Note: t05b's list shows "The desk inbox" heading and "0 of 6 sorted" (masked in the script).
