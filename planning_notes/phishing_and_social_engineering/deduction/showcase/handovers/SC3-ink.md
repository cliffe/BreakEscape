# SC3 "Hot Desk": ink handover

The ink is written over the data agent's stubs in `scenarios/showcase_deduction_favours/ink/`. There are five
stories, each compiled to `.json` beside it. Every knot, tag, gate and conditioned line in case sheet §11 and
`SC3-data.md` is kept. The code 4417 appears only inside `{ sc3_<role>_asked: }` blocks, and `code_again` can be
asked again for good. `#give_item:keycard` appears only inside `{ sc3_keycard_returned: }`. `#deduction_favour`
appears once per asker. There is no `#verdict`, `#grant_fact` or `#ending_check`.

## Proof

- `bin/inklecate`: all five compile.
- Validator `--strict-social --no-graph`: **0 errors and 7 warnings**. All seven are the data's warnings
  (listed in SC3-data.md). There is **no DL finding** and no dialogue lint finding.
- dialoguelint: no findings. Longest lines: 24 words face to face (Halloway), 19 on the phone (HaX).
- inkcheck: clean on all five. loopcheck: clean on `start` and `hub` in all five.

## Changes beyond the stubs (for the bridge-script author)

1. **Both favour hand-overs now ask first, and the asks are identical.** The hand-over choices
   ("Here's your spare keycard." and "Here's your box from locker 3.") go to a new knot, `hand_over`. It shows
   `Narrator: You take it out. Hand it over now?` and offers two choices. The first is **"Not yet."**, which
   returns to `hub.topics`. The second is **"Hand it over. I can't take this back."**, which goes to
   `favour_done` and has the same gate as the hand-over choice. Job 1 step 6, job 2 step 1 and the empty-tamper
   variant must choose that second option. This came from the first blind read: the favour is the case's hidden
   cost, and choice numbers shift as options appear, so a player could tap through it by accident.
2. **The release confirm offers "Not yet." first**, then "Let him go. I can't take this back." (X21, and the
   rule that the safe choice comes first). Job 3 picks the second option.
3. **Both askers name the forum console in their ask** ("The forum console lives in there."). The stub said it
   only in Pike's ask, and the first blind read flagged that as a tell.
4. **Lunt's second guarded line** is now "Rule of mine: I read the label, never the contents." The stub's
   "whoever signs for it" echoed the profile and read as pointed. It still has the same "Rule of mine:" shape as
   Pike's line.
5. HaX's briefing has one more line before the fixed favour warning. The fixed text is unchanged.

## Blind read (two rounds; fresh Sonnet readers, not told who is guilty)

- **Round 1.** The reader guessed Lunt at 40 %, an innocent. The pressure came from the van timer and from his
  "signs for it" line. On mechanics it flagged three things: only Pike's ask mentioned the forum console, the
  hand-overs had no confirm, and Osei's hub line read as a non sequitur. All three are fixed (items 1, 3 and 4
  above, and a new Osei line).
- **Round 2.** No guess: about 25 % each. The highest score was 4/10, shared by Osei (she asks the question back,
  as the sheet asks) and Lunt. Pike scored 3. The reader found the two askers had the same shape, and both
  hand-overs had a two-step confirm. Two follow-ups were applied: Halloway's line "try to look like staff"
  became a plain guest line, and the hand-over confirm now says "I can't take this back".
- Still flagged, kept on purpose: Pike's "precious cargo. Don't shake it." This is the sheet's round-5 fun
  note. It comes after the hand-over, when the favour has already been done.

## Left

- TTS is not generated.
- There is no live playtest. That is the job of the bridge jobs in sheet §13, which need the extra
  `hand_over` choice from item 1.
