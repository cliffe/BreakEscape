# ca07 trailer r9: sell and truth review

Script: `docs/video/scripts/ca07_trailer_script_r9.md` (branch video/ca-trailers-15-01, at e0d7f3897). Checked against the r8 script, `docs/video/takes_ca07.md`, `recipes/course-trailer.md`, `recipes/ca-trailer-rules.md`, `GUIDELINES.md`, `scenarios/ca07_voice_ceo_defend/scenario.json.erb` (cloned card at `:134` to `:160`, genuine at `:104` to `:132`), `public/break_escape/js/minigames/inbox-triage/triage-kinds.js` (`:499` to `:686`), `inbox-triage-minigame.css` (`:425` to `:441`) and both clips in `tts_cache/ca07_voice_ceo/` (ffprobe and silencedetect at -40 dB, 0.15 s, rerun here).

Totals: 0 B, 2 M, 7 m.

## What was verified true

- **Heard words match the clip and the card.** The cloned sidecar text starts "Hi, it's Ravinder. I'm on a borrowed phone, mine's died, so don't bother trying my mobile." and transcript line 1 on the card is that sentence word for word. `voicemailText()` joins the three transcript lines, so the clip is the card read straight through.
- **Clip timings reproduce exactly.** Cloned 26.040 s; pauses 1.572 to 1.862 and 6.019 to 6.783. Genuine 16.848 s; pause 1.612 to 2.019. The cut at clip 6.30 falls in the pause before "The Leeds site", so neither the deposit nor the amount is heard.
- **Control labels and states match `paintVoicemail()`.** Idle "Play voicemail"; loading "Loading, press to cancel" with status "Loading the voicemail."; playing "Stop" with status "Playing.". `play()` resolves when `audio.play()` starts (tts-manager `:149` to `:153`), so "Playing." appears with the sound and not at its end. The border turns accent and the bars step on `.tri-vm-playing` (0.6 s, `step-end`, even whole pixels).
- **Card header.** The cloned record has no `from.name`, so the heading is "07700 900771 (not in your contacts)" and the meta line is "14:48 · 0:26". It is the same row the cursor rests on in beat 3, as the script says.
- **Opening another message stops the voicemail** (`leaveKindSurface` to `stopVoicemailAudio`), so beat 9's window carries none of the clone.
- **T4 and T3 still hold.** The attack half's flip line (att `:395`, "right after a voicemail in a voice just like his") makes the voicemail part of the scammer's own attack, so the defend half opens on the trick from the first half.
- **Rules.** No "Break Escape" on any card, chip or caption. No real case is named; 07700 900xxx is the Ofcom drama range. UK English throughout. No narrator over a cast line: beat 8 has no `vo[]`, and v26 starts 0.48 s after the cloned speech ends at 38.484 s. Retiring v25 removes the only line that would have broken M9. The script raises no spoiler concern, and none is needed (S7).

## Sell

Beat 8 is the best change since r5. The shipped cut's Major (T9: a trailer called "Cloned voices" never let you hear one) is closed. The press is a game verb: the viewer watches someone play, not a slide. And the line heard is the attacker's own move, the borrowed-phone excuse that blocks the ring-back. That is the course's USP in a single sentence: you hear how the copy is used, not only that it exists. The transcript on screen carries the words for a viewer with the sound off.

One weakness on the sell side, below as M1: with the sound off, nothing in beat 8 says the voice is a copy.

## Findings

**M1. Beat 8: a viewer with the sound off is never told this voice is a copy.** The chip `A VOICEMAIL` names the item. On screen the card reads "07700 900771 (not in your contacts)", then the transcript row labelled "Ravinder" (`.tri-line-who`, from the record's `who`), then "Hi, it's Ravinder...". The game's own text therefore asserts it is Ravinder. v25 used to carry "Sounds like Ravinder"; with it retired, the muted viewer gets the word "copy" only from v20, 22 s earlier. The course page plays muted first (recipe, Defaults), and this is the episode's one image (T9), so it fails the silent sell. Fix: change the chip to name the copy in the attacker's terms. Options: `HIS VOICE, COPIED` (17), `THE COPIED VOICE` (16) or `A COPY OF HIS VOICE` (19). `HIS VOICE, COPIED` sets up the pick chip `HIS VOICE. HIS NUMBER.` without repeating it. The beat 9 chip `THEN AN EMAIL` still follows on. Costs nothing.

**M2. Stale absolute times and spare-beat claims in the body (leftovers from r8).** Each is now false at 177 beats:
- Music paragraph (line 36): "ends at 163.902 s of the track, so the audible spare is 3.02 s", "split at 68.259 s", "`fade_out` from 69.972 s". At r9 these are 166.009 s and 0.91 s (as the change list says), the split at 70.365 s, and `fade_out` from 72.079 s.
- Close bullets (line 221): "From 7.163 s (68.259 s)" should be 70.365 s.
- Lesson card (line 201): "on at 2.3 s into the card (57.497 s)". The card starts at 57.304, so it is 59.604 s.
- Re-time section (lines 105, 122, 124): "voicemail 13" in the floors list (now 18); "leaving 172 beats, 72.472 s. Five beats remain ... not used"; "only 5 are spare". There are now none.
- Owner question 7 keeps "Default: yes" for a 7-beat flash that cannot fit at the ceiling. Owner question 8 says "13.1 s of the 72.5" and "five beats unused".

The edit builder reads absolute times from this script (the `vo` cues and the `.srt`), so wrong ones can reach the edit list. Fix: re-derive each from the beat table. Mark the r8 re-time paragraph as history, or update it. Q7's default becomes "no at 177 beats unless the owner takes beats from the open or plate". Q8 becomes "13.1 s of 74.6; no spare beats".

**m1. Reserve table and sources still carry v25.** Line 98 lists a v25 reserve ("It sounds like Ravinder, your boss."), but the line is retired and the paragraph above says so. Line 152 cites v25's sources as if it were live. Fix: delete the v25 reserve row. Move its source note under "retired in r9" or drop it. If M1's chip is taken, the "sounds like" idea lives in the chip, which is a further reason not to keep a reserve.

**m2. Beat 8 row omits the loading state.** Between press and "Stop" the button reads "Loading, press to cancel" and the status reads "Loading the voicemail." for L seconds. Both are on screen inside the shot (press at 0.4 to 0.9 s, speech at 1.284 s). The row says the press "turns it to Stop". Fix: write "Loading, press to cancel, then Stop with Playing." so the frame check does not flag the label as unexpected. The longer label is wider than "Play voicemail" (`min-width: 132px`). Have the dry run confirm the status line does not wrap under the button and shift the transcript.

**m3. Cloned speech clears the cut by 0.280 s, under the 0.3 s the script applies to the other cast line.** Line 139 holds Graham's reply 0.3 s clear, and every other shot clears by 0.456 s or more. Fix: set in = V minus 1.264 s. Speech then runs 1.264 to 7.284 s in the shot, clears the cut by 0.300 s, and the cut lands at clip 6.32, still 0.46 s before "The Leeds site". The press bound becomes L of 0.864 s or less for the press to show at 0.4 s. Move the 19-beat fallback threshold to match.

**m4. The 19-beat fallback (line 141) and option B both take beats from lands.** Under B with a slow load, lands would go 12 to 11 to 10. The script does not say which wins. Fix: state that the fallback and B are not combined (B is dropped if L is over 0.864 s), or name a different donor.

**m5. Waveform depends on motion being allowed.** The CSS turns the step animation off under `prefers-reduced-motion: reduce` (`inbox-triage-minigame.css:363` and `:441`). The T9 note relies on the steps for the muted read. Fix: add an assert to the `t05c`/`t05d` row in takes_ca07.md that `matchMedia('(prefers-reduced-motion: reduce)')` is false, and that a bar's height changes between two marks during `vm-playing:cloned`.

**m6. Transcript speaker label.** The visible transcript row is "Ravinder Hi, it's Ravinder...", with the bold `who` span. The script calls it "the transcript's first line" and the `.srt` cue drops the label, which is right for the `.srt`. Fix: none for the cue. Note in the framing row that the label is part of the must-read block, so `vm-block` should measure from the `VOICEMAIL` label to the foot of the wrapped line, label included. Hiding the label is not advised: game text stays as it is (M15).

**m7. Option B's prose says "same voice" (line 349).** Both clips are the Charon voice with different style prompts, and in the fiction one is a software copy. "Same voice" is true of the production but not of the story. The phrase is in the owner question only, not on screen. Fix: "same greeting, a voice just like his, two numbers".

## Option A or B

**Recommend option A** (the default).

1. **B's visible answer undercuts the pick.** With the sound off, B's two cards differ only in the header: "Ravinder (mobile), in your contacts" against "07700 900771 (not in your contacts)". Under the chip `ONE OF THESE IS HIM`, the viewer learns that the saved number tells you which is him. Twenty seconds later the pick marks "It's his own mobile on the screen, so it's him" as the trap, and the chip says `HIS VOICE. HIS NUMBER.` The episode agrees with the pick: the genuine card's own note says "The number matched, but that alone doesn't prove it" (def, `whyFine.default`). B would set up a lesson the trailer then reverses.
2. **B poses an ear test the owner chose to make unwinnable.** The owner kept the two voices hard to tell apart because a voice proves nothing. `ONE OF THESE IS HIM` invites the viewer to listen for the difference. The 2.1 s genuine slice gives them only "Hi, it's Ravinder.", which is too short to compare and nothing like a fair test. To many viewers the greeting heard twice in 3 s will sound like a repeated clip or an edit slip, not a reveal. A says the same thing more cleanly: the voice sounds right, and the card says "A voice proves nothing".
3. **The trims hurt.**
   - The pick, 18 to 16 beats, is the real loss. The click moves to 2.9 s, so the 57-character wrong answer gets about 20 characters a second against 15 now, and the cursor's rest drops to about 2 s. The reviews grew this shot because it was tight, and it is the trailer's only playable choice.
   - Lands, 12 to 11, keeps a 1.0 s tail but cuts the reading time of Tom's 67-character reply. "In his own words" is the first half's payoff.
   - The email, 9 to 7, leaves subject and From on screen for 2.95 s with a 0.90 s tail. That passes, but only just.
   All three are floors set by earlier rounds, and B spends them on a beat that weakens the lesson.

If the owner still wants a two-voices beat, a cheaper and truer form is the "Also inside" chip "When the call is real", which already points at the genuine voicemail without asking the viewer to judge by ear.
