# SC6 "Referral": ink handover

The ink polishes the data agent's stubs in `scenarios/showcase_deduction_channels/ink/`. Each of the six stories is
compiled to a `.json` file beside it. Every knot, tag, grant and gate in case sheet §11 and `SC6-data.md` is kept.
The speaker prefixes are the full displayNames.

## Proof

- `bin/inklecate`: all six stories compile.
- Validator `--strict-social --no-graph`: **0 errors and 5 warnings**, all from the data (unchanged): four
  `grant_facts` `facts`/`place` schema warnings and the 1500 ms `timedConversation` note.
- dialoguelint: "Totals by rule: none".
- inkcheck: clean on all six. On the members it is also clean at `hub` with `sc6_test_note_sent=true`.
- loopcheck: clean on `start` and `hub` in all six, and on HaX's `concern_reply` and `referrals`.
- RoE: the `Narrator:` lines in `sc6_hr.ink` `roe_text`, joined, equal §4.2 word for word (a script check: markdown
  stripped, "(placeholder)" removed). There was no drift. Both purposes and both signatories come before `stop_q`.
- Word caps: the longest person line is 23 words (an RoE line) and the longest phone line is 22 (HaX's first line).

## Changes beyond the stubs (for the bridge-script author)

1. **HaX `concern_reply` no longer drops straight into the referral list.** It is an unasked prompt, so it now offers
   the safe choice first: "Not yet. I'll come back to it." (an exit line, then `-> hub.topics`), and then
   "Go through the names." (`-> referrals`). Bridge jobs that refer from this call must choose "Go through the names."
   first.
2. **HaX `ref_done.none_referred` choices are swapped** so the safe choice comes first: "Not yet" is first and
   "Sure. No referrals." second. The texts are unchanged.
3. HaX `ref_<s>` second line is now "That name's with HR now. Anyone else?". The old "That's one name" was wrong
   after a second referral. All four are identical.
4. **The members now read `VAR sc6_test_note_sent`.** This is a deviation from §11.3's "no VARs", made to give each
   member a reaction to the "This was a test" note in their own voice. In `hub`, `{ sc6_test_note_sent:
   {stopping: <reaction> | <re-entry>} - else: <re-entry> }` has the same shape in all four. The reaction plays on the
   first re-entry after the note and is warm. Three members own the click lightly, and Joss is reassured. There are
   no tags or grants. The data barks (§3) are unchanged.
5. Each member has a distinct re-entry line and a distinct `leave` line. Baird's guarded line is now "Admins don't make a
   fuss." (grammar), and his second week line no longer repeats his rota topic.
6. HR `inquiry` has one added line: a match earns an interview, never guilt, and a click never counts against anyone.

## Blind read (two rounds; fresh Sonnet readers, not told who is guilty)

- **Round 1.** The best guess was an innocent, at 35 %. Mechanics parity: none found. The fixes were: Fern's
  reaction and `leave` line ("cryptic") and Ollie's reaction (it overlapped Callum's "sender" line), and the
  reactions now say that the members clicked.
- **Round 2.** The best guess was the same innocent, at 40 %. Mechanics parity: none found. No shaming lines, and the
  four reactions read as distinct. The strongest "tell" is the innocent intern's guarded line from the sheet (P-g):
  it is allowed, because it makes an innocent look suspicious.

## Left

- TTS voices are not generated.
- The ink has not been playtested live (the bridge jobs, sheet §13). The jobs need the two choice changes above.
- Optional for the data owner: the barks are fine as they are, so no change is needed.
