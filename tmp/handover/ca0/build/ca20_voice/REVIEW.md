# ca20 voice: dialogue review (npc-dialog-review, new/changed lines only)

Line under review: scenarios/ca20_remote_and_mobile_working/ink/zainab_hussain.ink:79
"Welcome to Tarrowby's remote-working training. I'm out of the office more than I'm in it, so this one's close to my heart."
Context: the else-branch of the hub when neither episode is complete, followed by "Working on the road is normal and fine...", the list of small things, and "I'll walk you through two days...".

- Compile: 3 files, 0 failed; zainab_hussain.json unchanged after recompile (matches the ink).
- Lint (dialoguelint): line-length OK (max 25 words, median 16); no inline-direction, no not-x-but-y, no AI-tell warnings on Zainab's file. Remaining lint items are unrelated to this line (blank-reentry 1, exit-no-reply 4, phone-self-prefix 10 across the scenario).
- Attribution: "Zainab Hussain:" matches displayName. No variable in the line (rule 2). No stage direction in the voiced text.
- Copy rules: no "Break Escape", "exercise", "red team", no real case. UK English. Firm name is the in-world Tarrowby.
- Fit: it names the training (replacing the old "exercise" wording), sets her character (always travelling) and leads into the next line naturally. The "close to my heart" idiom is mild and in character; no change.
- Dialogue-support check: no props, movement or handover claimed.
Verdict: no findings. Line unchanged; voiced as is.

Chatter lines: none new or changed. Audit item 11's dead pool was already removed on this base (commit 5b8e9c858); see build note.
