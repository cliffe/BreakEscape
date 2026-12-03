# Lodge dialogue freeze review R1 (wave 4, npc-dialog-review)

Reviewer: Opus 5.5, read-only. Scenario `scenarios/eh_lodge` in `/data/be-deduction`, read at HEAD 2c5b0889b
(3 Dec 2026). Scope: all eleven `ink/*.ink` files and the player-facing text in `scenario.json.erb` (hints,
toasts, confirm prompts, debrief strings, credits, arrival rows), with most weight on what changed today
(60f68caf9, 22b60179a, 798301f18, 46da39fac, 2613b6ac1, f220fc5e8, 572a4b4f8, 90162c223, da9410c40, 817083f47,
5b0276112, 06b662759, 267c12394). Nothing in the scenario or the ink was changed; every fix below is a
suggestion for the owning writer (H4 handler, S4 suspects, D4 erb).

## Verdict

**0 blockers, 3 majors, 15 minors.**

**Freeze for TTS: yes, once M1 to M3 are in, plus the four handler minors m1 (handler copy), m2, m5 and m6.**
Those are the only listed fixes that touch lines that may be voiced: the handler's thread lines if the handler
is voiced as a thread (L9_TTS_PLAN section 7, still open). Every other fix is to `Narrator:` lines (left unvoiced
by L9_TTS_PLAN's recommendation), player choices, toasts, hints, credits or debrief strings. None of those
produces audio, so they can land after the freeze without a re-voice. No character line (Quayle, Menon, Oduya,
Wrona, Hargreaves, Kwame, Gwen, Siobhan, the desk line, the foes) needs a change. That cast can freeze now.

The new work is in good shape. The per-call beats are identical in shape across the five suspects. Each
`#verdict` gets exactly one named beat, and the cap branch reads the tide from before the call (`tide_capped`).
The confirms are the same every time and never keyed on evidence. The favour lines show on the first favour
only. The rite prompts have no deadline. The plain reading restates the three profiles accurately. The arrival
rows read the verdict key with `!== 'clear'`. Nothing in today's lines tells the player who is guilty
beyond the accepted sigil leak (d15=b).

The majors are about the moment of the first bad call:
- the same fact told four times in ten seconds;
- one toast that is false after a vouch;
- the debrief's closing line, which misstates the Sworn rule.

## Proof run

Logs: `/data/tmp/scratch/lodge-freeze/` (`runs.log`, `validator.txt`, fresh compiles). Node 22, `TMPDIR=/data/tmp`.

- **Compile** (`bin/inklecate` to scratch): 11 of 11 files, 0 warnings, 0 errors. Every fresh compile equals the
  committed `.json` and `.ink.json` (compared as parsed JSON).
- **Validator** (`--no-graph`): **0 errors, 72 warnings.** Dialogue-facing: #117 and #118 (handler and desk line
  have a ring but no voice), which is F-016, gated on G-VOICE. Nothing new.
- **dialoguelint:** "Totals by rule: none". Longest line: Menon, 29 words. Handler median 13, max 23.
- **tagdiff:** structure unchanged in all 11 files (the working tree matches HEAD).
- **inkcheck + loopcheck:** 72 states x 2 tools = 144 runs, all ✅. There were no runtime errors, `failing=0` and `runaway=0`
everywhere. (The `FAIL` prefix in `runs.log` is a grep artefact: "failing=0" matched.) The states:
  - each suspect from `start`: fresh, met+wary, met+rite, named+right_guilty, vouched+closed, after a wrong
    call+closed, and from `caught_bag`;
  - the handler from `start`, `brief_call` (plain and callback), offered, rite+3 wrong, sigil held, after a
    favour, closed, and all five verdicts in;
  - each handler entry knot (`plain_offer`, `plain_read`, `circle_warned` both ways, `print_row`, the five
    `tool_*`, `sigil`, `close_check`);
  - all seven foe knots;
  - Kwame at influence -40 and wary;
  - Gwen warned with keys;
  - Siobhan;
  - the desk line plain, firm-seen and closed.

## Majors

### M1. The first bad call says "someone's asking" four times in ten seconds

Every run's first wrong name lifts the tide from at least 23 to at least 50: drift stops at 35, and a wrong
call adds 27. So the **stirs** toast always fires on the first wrong call, at the same moment as the
escalation step and the beat. A face-to-face wrong name then produces, in order:

| # | System | Text |
|---|---|---|
| a | suspect Narrator beat (all five, e.g. `ded_l_quayle.ink:235`) | "…was never one of them. The circle has heard someone's asking, and the tide comes in hard. She won't help you again." |
| b | escalation tamper toast (erb `escalation[0]`, text) | "They know someone is asking. A door's history has been wiped, and things have been moved." |
| c | stirs toast (erb `doom.thresholds[0].toast`) | "Your handler: "The tide's turned early. They know someone's asking, and they've moved the rite up."" |
| d | handler ping +8 s (erb handler mapping `eh_circle_warned`) | "Word's got round that someone's asking questions. I'd tell you not to panic, but I never do." |
| e | handler `circle_warned` knot | "So they'll start tidying up after themselves. Mind how you go." |
| f | handler ping +6 s (the hint offer) | "If the profiles read like scripture, ask me. I'll read them plainly." |

A report to the handler swaps (a) for the handler's beat: "…was never theirs, and they'll have heard. Watch the
tide." That gives the same count. Keep (b), the system toast that carries the real cost (things moved). Cut the
fact from the others, so each line adds something new:

- (a) all five suspects, the `wrong_guilty` uncapped branch. Current: `Narrator: Prof. Harriet Quayle was never
  one of them. The circle has heard someone's asking, and the tide comes in hard. She won't help you again.`
  Proposed: `Narrator: Prof. Harriet Quayle was never one of them, and the tide comes in hard. She won't help you
  again.` (same for Ravi Menon, Delphine Oduya, Tomasz Wrona, Mei Lin Hargreaves). The confirm already said "If
  you're wrong, the circle hears of it".
- (a') the handler, all six `wrong_guilty` uncapped branches (`report_*` x5, `sigil_confront`, `sigil_take`).
  Current: `That's a wrong one. Harriet Quayle was never theirs, and they'll have heard. Watch the tide.` Proposed:
  `That's a wrong one. Harriet Quayle was never theirs. Watch the tide.`
- (a'') the same knots, capped branch. Current: `That's a wrong one. Harriet Quayle was never theirs. The tide's at
  the top now, and the circle has heard.` Proposed: `That's a wrong one. Harriet Quayle was never theirs. The tide
  was already at the top.`
- (c) see M2.
- (d) current: `Word's got round that someone's asking questions. I'd tell you not to panic, but I never do.`
  Proposed: `They've started tidying up. I'd tell you not to panic, but I never do.`
- (e) `circle_warned`. Current `wrong_said`: `That wrong name has done the rounds. Expect them to be tidier from
  here.` and else: `So they'll start tidying up after themselves. Mind how you go.` Proposed, one line for both
  branches: `Whatever they moved, your board still has. Mind how you go.` (`wrong_said` is then unread here; keep
  the var, it costs nothing.)
- (f) data, optional: the hint-offer mapping's `sendTimedMessage.delay` 6000 → 20000. The offer then lands after
  the burst, not inside it. The timer path is 20 minutes anyway, so the extra 14 s is invisible there.

### M2. The stirs toast is false when the first bad call is a vouch

The escalation step (and so `eh_circle_warned`) counts only `wrong_guilty` (`deduction_case.rb:380`). A vouch for
a cultist warns nobody, yet it also lifts the tide past 50. The toast then says "They know someone's asking",
which did not happen. Current (erb `doom.thresholds` stirs):
`Your handler: "The tide's turned early. They know someone's asking, and they've moved the rite up."`
Proposed: `Your handler: "The tide's turned early. They've moved the rite up."` This is true for both causes
and also removes (c) from M1.

### M3. The closing line misstates the Sworn rule

`deduction.debrief.closingLine`, current: `One sigil, one shared login, one tattoo too many. A handle, a tattoo or a
leaf on its own proved nothing; it took two signs together.` Sworn is one sign alone (the profile, the brief and
the handler's plain reading all say "That one sign is the whole test"). This is the line a first-time player
takes away as the lesson, and it contradicts its own opening words. It also has a semicolon. Proposed:
`One sigil, one shared login, one tattoo too many. The sigil damned on its own. A handle, a tattoo or a leaf alone proved nothing.`

## Minors

**m1. "There's no getting every call right now."** Six files: the five suspects' first-error Narrator line,
and the handler's five reports and two sigil calls. "right now" reads as "at the moment" before it reads as
"correctly, from now on". The task it refers to is titled "Get every call right". Current: `There's no getting
every call right now. The rest still count.` Proposed: `Getting every call right is off the table now. The rest
still count.` Use the same words in all six files. The handler copy is a voiced line if the handler is voiced.

**m2. The handler's "One moment." reply threatens a tide that cannot move.** `ded_l_handler.ink:491`. The reply
shows only when every member has a verdict. By then no source is left except drift, which stops at 35, below
every mark. Current: `Take it. Nothing you find now changes a call. The tide's still coming in, mind.` Proposed:
`Take it. Nothing you find now changes a call.`

**m3. The hub's notes reminder only ever prints after the player has named someone.** `ded_l_handler.ink:145-147`.
The brief sets `last_unnamed = 5`. The status block therefore first prints after a verdict, which is the one
moment the player has shown they know how to name. The brief says it once, and `strings.notesHow` keeps it in
writing. Current: `Marks on the board are only notes. Only what you say to someone, or report to me, counts.`
Proposed: delete the line (and its `{ last_unnamed > 0: }` wrapper).

**m4. "Every member has a verdict." three times in a row.** After the last verdict, the player sees the
`closeHint` ("Every member has a verdict. The case is decided…"). On opening the phone they get the hub status
"Every member has a verdict.". Choosing "I'm ready to go below." then prints the same sentence again
(`ded_l_handler.ink:483`). Proposed: in `close_check`, drop the `- 0:` line and keep only the else line
(`Some faces on the board still have no verdict. Leaving someone alone can be the right call.`). The choices
("One moment." / "Go below.") already show the state.

**m5. The no-call close line is cryptic for a first-time player.** `ded_l_handler.ink:478`. Current: `Name someone
first. Anyone you leave alone tonight stands where they stand.` A vouch also counts as a call, and "stands where
they stand" says nothing actionable. Proposed: `Make a call first. Name someone, or vouch for them. I'm not sending
you down on nothing.`

**m6. The favour warning is hard to parse and ties the cost to the wrong thing.** `ded_l_handler.ink:161`.
Current: `Every favour you do the circle's people buys them company below: more robes waiting when the tide turns.`
"do the circle's people" stalls the reader. The backfire figures come when the circle's own figures are down
(`t_lodge_stage_sent`), not when the tide turns. The stirs toast also uses "turned" to mean rising. Proposed: `Do
a favour for one of the circle, and there'll be one more robe waiting below.` The line still fires after any
favour, so it names nobody.

**m7. The vouch choice is a menu label spoken to the suspect's face.** All five suspects: `[Vouch for her. That's
my call on her.]` (Quayle 166, Oduya 157, Hargreaves 157) and `[Vouch for him. That's my call on him.]` (Menon 156,
Wrona 157). The player's bubble talks about her in the third person, to her. The Narrator confirm that follows
already says the call is final, so the choice can just be the words the player says. Proposed: `[I'll vouch for you.]`
in all five. Keep the confirm button `[Vouch for her.]` / `[Vouch for him.]`: after a Narrator prompt it reads as
an action, like `[Give it to her.]`.

**m8. The capped-tide confirms have tangled conditionals, and the vouch confirm is four sentences.** All five
suspects.
- Accuse, rite branch. Current: `Name Harriet as one of the circle, to her face? It's final. If you're wrong, the
  water can't rise any higher, but the circle will hear of it.` (the water's height does not depend on being
  wrong). Proposed: `Name Harriet as one of the circle, to her face? It's final. The water can't rise any higher,
  but if you're wrong, the circle will hear of it.`
- Vouch, rite branch. Current: `Vouching is your call on Harriet, and it's final. You can't name her later. If she's
  one of the circle, she walks into it. The water can't rise any higher, but the circle gets one more voice.`
  Proposed: `Vouching is your call on Harriet, and it's final. If she's one of the circle, she walks into it with
  one more voice. The water can't rise any higher.`
- Vouch, else branch. Current: `…and it's final. You can't name her later. If she's one of the circle, she walks into
  it, and the tide comes in hard.` Proposed: drop `You can't name her later.` ("final" already says it).

Substitute the name and pronoun per file.

**m9. The rite prompt and the close route say "standing in it".**
- Rite prompt (erb `doom.thresholds` rite, first `confirm_action.text`). Current: `The water's in the undercroft,
  and the rite has begun. The tide can't rise any further. Anyone of the circle you haven't named will be standing
  in it.` Proposed: `The water's in the undercroft, and the rite has begun. The tide can't rise any further. Any of
  the circle you haven't named will be down there.` (This matches the handler's close line, `ded_l_handler.ink:481`.)
- `deduction.closeRoute`: "it" has no antecedent. Current: `…Any of the circle you haven't named will be standing in
  it.` Proposed: `…Any of the circle you haven't named will be down there.`

**m10. The arrival rows use "them" for one named person, and the favours row is always plural.**
- erb `t_lodge_stage_circle`, ten rows. Current: `Prof. Harriet Quayle steps out of the circle in a robe. Nobody named
  them upstairs.` / `…You spoke for them upstairs.` Proposed: use her or him per row (Quayle, Oduya, Hargreaves
  her; Menon, Wrona him). Only Quayle's and Oduya's rows can show; the other six are dead rows kept for
  parity.
- erb `t_lodge_stage_sent`. Current: `More robes step out of the dark: the favours you did tonight sent them.` One
  backfire is one figure. Proposed: `More robes step out of the dark. A favour you did tonight sent them.`

**m11. "Every bad call" twice in one stack at Finish.** At the rite tier, `onClose` shows "Below" (`…The water is at
the top of the gauge, and every bad call that brought it there is down here with it.`) and then "The stair"
(`…Every bad call tonight put robes on these steps…`). Proposed "Below" (rite): `Something below is standing.
The water is at the top of the gauge.` Keep the stair hint as it is: it is true after a respawn, since the
checkpoint is the vestry (817083f47).

**m12. Who speaks the sigil confrontation?** `ded_l_handler.ink:431-435`. The confirm asks `Name her to her face?
It can't be taken back.` The result is `Then it's said, in your name. She knows we know.` The player is on the
phone, so it is unclear who said it. The credit then reads `You faced Harriet Quayle, and named her.` Proposed
confirm: `Have it put to her, in your name? It can't be taken back.` The result and the credit can stay.

**m13. The handler's written lines drop his contractions, and the credits repeat themselves.** The ink handler
always contracts ("I'll be here", "That's one of them"). The written lines that quote him:
- hint `t_lodge_dreamer_down`. Current: `It is down. The gate is yours.` Proposed: `It's down. The gate's yours.`
- credits (tide 1-2). Current: `Your handler: It came in early, and it has gone out again. I will write that down and
  nobody will believe it.` Proposed: `Your handler: It came in early, and it's gone out again. I'll write that down,
  and nobody will believe it.`
- credits (tide 3). Current: `Your handler: Full tide, and you walked out of it. I would rather not do that again.`
  Proposed: `…I'd rather not do that again.`
- The credits also say "Slack water." and then `Your handler: Slack water. …`, and "Full tide. It very nearly had
  you." and then `Your handler: Full tide, …`, in adjacent rows. Proposed: drop the plain "Slack water." and
  "Full tide. It very nearly had you." rows (the handler row carries the same fact in voice), or keep them and
  start the handler rows at the second sentence.

**m14. `go_below` uses a colon in speech and "open" twice.** `ded_l_handler.ink:504-506`. Current: `Tomasz's sea door will
open too: you could come at them from behind.` / `Your case file will open on my debrief. When you've read it, the
way down will open.` Proposed: `Tomasz's sea door will open too, so you can come at them from behind.` / `My debrief
has your case file. Read it, and the way down opens.`

**m15. Siobhan's forum aside has an em dash.** erb `t_*` Siobhan hint rows (two, about 5073 and 5084): `…came to me —
exactly right.` P13. Proposed: `…came to me, which was exactly right.` Written only, so this can land any time. Not
from today.

## Checks that pass

- **Voice, handler (a man in his fifties, wry and calm):** every new line holds the register: "It costs you nothing.
  Not even tide.", "Take your time. The tide is taking its.", "Go on, then. The tide can't rise any further. It'll
  wait for you.", "Plainly, then.", "Careful whom you oblige." There is no exclamation and no hurry, and no
  deadline after the rite. The only drift is the uncontracted written lines (m13).
- **Voice, suspects:** each named greeting, favour hand-over and verdict reply keeps its speaker:
  - Quayle: dry chair, "How tiresome of you to be right."
  - Menon: rueful tech, "Legend."
  - Oduya: dealer's idiom, "Some books only open once".
  - Wrona: marked English and the sea, "It is still coming in."
  - Hargreaves: student, "You absolute star."
  The `missed_guilty` reply's tell sits only in `#delivery`, after the verdict is already revealed.
- **Fairness:**
  - The confirms are word-for-word the same per suspect whatever the evidence.
  - The favour ask's gate is the same in all five (`!= "guilty"`).
  - The first-favour Narrator line reads only the other four favour flags.
  - The handler's favour warning fires on any favour.
  - The rite prompt reads only verdict keys.
  - The plain reading stars signs, not people ("A star is a sign, not a verdict.").
  - "One of the circle" names no member on the label, the chat speaker or the KO card (`ded_l_foes.ink` keeps "No
    line names a member").
  - The arrival rows name a member only after the close, when the outcome is already revealed.
- **States:**
  - The rite branch is right that the tide is at the cap: rite is at 100, the max, and the drift stops at 35. So "as
    high as it goes" and "can't rise any further" are true.
  - The suspects capture `tide_capped` before `#verdict`, so the call that reaches the cap is still told "the tide
    comes in hard".
  - Every handler entry knot reads `deduction_closed` first.
  - The desk line hides its claims after the close.
  - The respawn checkpoint (vestry, after `lodge_gone_below`) leaves no stale line: the stair hint already says
    "step back into the vestry", and the finale hints are `once`.
- **Structure:**
  - Every hub has a sticky exit with a reply.
  - The handler's `choices` keeps "Nothing for now." first.
  - Every confirm offers "Not yet" first, except "Go below", which comes last by design.
  - No starved knot, no runtime error (see the proof run).

## Hand-off

| id | sev | owner | voiced? | files |
|---|---|---|---|---|
| M1 | major | S4, H4, D4 | handler lines only | 5 suspect inks, `ded_l_handler.ink`, erb (handler mapping text, optional delay) |
| M2 | major | D4 | no | erb stirs toast |
| M3 | major | D4 | no | erb `debrief.closingLine` |
| m1 | minor | S4, H4 | handler copy | 5 suspect inks, `ded_l_handler.ink` |
| m2, m3, m4, m5, m6, m12, m14 | minor | H4 | yes, if the handler is voiced | `ded_l_handler.ink` |
| m7, m8 | minor | S4 | no | 5 suspect inks |
| m9, m10, m11, m13, m15 | minor | D4 | no | erb |

Before the freeze, land M1 to M3 and m1, m2, m5 and m6. Recompile the ink, then rerun the validator,
dialoguelint, and the inkcheck/loopcheck set above. The rest can follow without touching audio.

## Applied (3 Dec 2026)

All three majors and all 15 minors are in. Commits: e51d802da (majors), c1059f110 (tide-sim test text),
98df63868 (minors), 7a995fa0f (circle-hints and plain-hint test text).

- **M1:** as proposed. The tamper toast is unchanged. The ping now reads "They've started tidying up. I'd tell you
  not to panic, but I never do." `circle_warned` is one line: "Whatever they moved, your board still has. Mind how
  you go." The plain-offer delay is now 20000.
- **M2, M3:** as proposed.
- **Minors:** as proposed, with three changes:
  - m8: the capped vouch confirm reads "…she walks into it, and the circle has one more voice. The water can't
    rise any higher." The proposed "walks into it with one more voice" made her the one with the voice.
  - m13: the plain tide rows are kept. The handler rows now start past the repeated fact: "Whatever it was, the
    sea has it back." / "It's gone out again, at least. I'll write that down, and nobody will believe it." / "You
    walked out of it, all the same. I'd rather not do that again."
  - m3: the hub header comment now matches the code.
- **Tests:** three text expectations follow the new text: the stirs toast, the her/him arrival rows (now checked
  per suspect, so the check is stricter) and the sigil confirm. No check was removed.
- **Proof:** 11 of 11 files compile. The validator gives 0 errors and 72 warnings (unchanged). dialoguelint finds
  no rule hits. All 114 inkcheck/loopcheck runs from this review's state list pass for the six changed files.
  All four lodge JS tests pass.
