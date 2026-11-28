# ca07 caps B handover (28 Nov 2026), context limit reached at about 155k

Task: write and capture t02c_attack_reply, t02d_attack_reply_narrow, t04c_finance_line_listonly_narrow (see the brief: r10 script Takes section, beats 3, 5, 6).

## Done
- Scripts written and syntax-checked, committed: tools/video/takes/ca07/t02c_attack_reply.mjs, t02d_attack_reply_narrow.mjs, t04c_finance_line_listonly_narrow.mjs.
- Driver (scratchpad, not in repo): .../scratchpad/cap07b/drive.sh `dry|real <take...>` (display 171, port 3456, dry uses FOOTAGE_ROOT=scratchpad/cap07b/dry; run it wrapped with flock on ca0_browser.lock as the brief says; wait with `tail --pid`). pm.mjs prints markers: `node pm.mjs <base path> [label regex] [maxlen]`.
- One dry run of t02c only (game 14390). It ran through build and Send fine; no banned text tripped; From name to address gap was 3.1 s (slot1 27.56, slot2 30.68); reply row arrived 6.41 s after Send.

## Findings (t02c dry run)
- The seeded inbox row is sender "The crew", subject "The Brightwell job" (NOT "Red team lead / Authorised exercise"): the row-hide regex now covers both.
- After Send the result panel (3 ticks, "Done" button `button.mail-checklist-done`) covers the inbox. Tom's reply row ("Tom Reilly / Re: Urgent payment") exists beneath it, so the first run clicked through to nothing and never opened the reply. Fix just applied: press Done (it dismisses the panel and closes the composer back to the inbox) after the reply row arrives, then click the row. UNTESTED. Done is not Continue; check it does not close the minigame. If the Done press shows a debrief or the client closes, fall back to the spec's beat-6 alternative (Send and the three tick rows, hides above).
- Composer frame at 38.6 s: no "Send as" row, From block fine, Ask row empty, Red flags box shows "Red flags 3" (the counter box is kept per t02; spec's "Never on screen" list says "a count or tally", so CA0 may want the Red flags box hidden too: check).
- The toolbar (Inbox, Sent, account label) was not visible in frames; the account label is hidden by visibility anyway.
- "Inbox 1" badge exists in the client text; check whether it shows in the reply frames.
- The reply pane's class is unknown: dom:reply mark (html) will say. Check whether it prints a To line with the learner's address and hide it (set CA07_EXTRA_HIDE or edit REPLY_HIDE).

## Open (nothing else done)
1. Dry run t02c again, then t02d, then t04c (new, never run; list-up detection by five visible .mail-row, cursor arrives +2.3 s, hover asserted, focus ring blurred and marked; check frames for the hover state and that the focus ring on the first row does not mark the wrong row; hides `.tri-progress .tri-steps .mail-placeholder .aw-team-tally`). t04c wants narrow only (name says so); say in the doc that 16:9 crops the 560 px frame.
2. Real captures (FOOTAGE_ROOT=~/video-takes-local, BE_SPRITE unset), check-take pass, drop under 1%, then in-points from marks: build = slot1 minus 0.6 s for 4.635 s; lands = reply-open plus 0.3 s for 5.056 s; topic = list-up frame plus 0.3 s for 5.899 s (by frame).
3. Read frames at each key moment against the spec (hover row, no "sorted", no step tabs, From filling, reply with sender, subject and the one line "Of course, I'll release it now and keep it quiet until you're back.").
4. Add three rows to docs/video/takes_ca07.md (copy the t05c row format) by editing only own rows; another agent also edits that file. Finish `.take.json` sidecars (_draft false).
5. env-down: drive.sh does it itself; confirm `ps` shows no Xvfb :171.

## Commit
Scripts + this note committed on the worktree branch by explicit path.
