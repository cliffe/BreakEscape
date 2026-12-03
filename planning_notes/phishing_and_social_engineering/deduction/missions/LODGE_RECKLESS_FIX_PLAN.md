# Lodge reckless fix plan (rev 1, 2026-12-03)

Source: `reviews/LODGE_PERSONA_RECKLESS_1.md` (with `LODGE_PERSONA_CAREFUL_1.md`, `LODGE_FIX_PLAN.md`, `reviews/BOARD_HINT_R1.md`).
Already landed, not re-solved here: the respawn checkpoint at the undercroft stair, the KO card that auto-continues, the handler's
plain-reading offer after a wrong call, the ring-hit toast (`hitMessage`), the favour foreshadow line. The debrief's Quayle "settling
clue" bug is fixed elsewhere. Line numbers are at HEAD 6b4762f9b. `erb` = `scenarios/eh_lodge/scenario.json.erb`; JS paths are under
`public/break_escape/js/`. Every engine key below is **opt-in per scenario**: absent means today's behaviour, unless marked engine-wide.

## Diagnosis in one paragraph

A hasty player gave five verdicts in ten minutes without knowing any of them were final. The vouch comes out of a friendly chat as
"I'll put in a word for you", and its confirm (`ded_l_oduya.ink:146`) says the risk but not that it is final. Each call's meaning then
arrives late and tangled. Outcome toasts are `info`, so they wait while the chat is open (`notifications.js:18-25`;
`deduction-runtime.js:371-378`). One Wrona call crossed two marks and showed seven toasts: the outcome, the rise, the tamper, two marks,
the lose_ally text and a handler hint. A held "water draws back" then showed next to a gauge that had just gone up. Below, the robes
have no names. The ring (3 tiles, `erb:2743-2800`) covers the Dreamer's corner. Regen stops at 60 % (`erb:56`). After the cap
(`erb:4683`) the tide does nothing, and further wrong calls cost no tide.

## 1. A vouch reads as a verdict

**1a. Ink, all five suspects, same shape (parity).** In `<s>_trust_ask` (e.g. `ded_l_oduya.ink:141-143`), replace the choice
`[I'll put in a word for you.]` with `[Vouch for her. That's my call on her.]` (him/his for Menon and Wrona). Keep the "Not yet" line.
Replace the confirm line in `<s>_trust_confirm` (`:146`, `menon:145`, `quayle:155`) with:
> Narrator: Vouching is your call on Delphine, and it's final. You can't name her later. If she's one of the circle, she walks
> into it, and the tide comes in hard.

The accuse confirm (`:167`) becomes: "Name Delphine as one of the circle, to her face? It's final. If you're wrong, the circle hears
of it, and the tide comes in hard."

**1b. The "you haven't checked yet" caution.** One line, before the choices of both confirms, shown only while nothing the player
holds settles that suspect either way:
> { not deduction_decidable_ded_l_oduya: Narrator: Nothing you hold settles her yet, one way or the other. }

It never says which way. When the evidence does settle her, the confirm shows no caution. Today `deduction_decidable_<s>` is written
only when `nudge: true` (`deduction-runtime.js:1284-1295`), and the lodge has the nudge off (`erb:4233`). **Engine (E1):**
`social.deduction.decidableGlobals: true` writes `deduction_decidable_<s>` from `onIntel` (and once at install, for the cells already
held) without the nudge toast or the nudged key. Each suspect ink declares `VAR deduction_decidable_ded_l_<x> = false`.

**1c. The favour-to-vouch flow.** In each `<s>_favour_give` (e.g. `ded_l_oduya.ink:127-135`), after the gift line:
> Narrator: A favour is only a favour. Your call on her is still open.

**1d. The case lost, at once.** Today the solved task is skipped only at Finish (`deduction-runtime.js:949-951`). A client skip of it
is refused (`game.rb:6064`, server-completed-only). **Engine (E1):** `stakes.solvedTaskLost: "verdict"`. When a verdict's outcome
is `wrong_guilty` or `missed_guilty`, the server skips `solvedTask` in the verdict path (`deduction_case.rb:378-387`, with
`skip_task!(id, trusted: true)`) and returns `skippedTasks` in the answer. `applyVerdictAnswer` (`deduction-runtime.js:388`) runs the
same skip loop as Finish. **Engine (E2), objectives UI:** a task may carry `"skippedLabel"` (default "skipped",
`objectives-panel.js:463`), and an aim may carry `"markGaps": true`. A completed aim with a skipped task then shows `–`, not `✓`, plus
an `aim-gap` class (`:406-408`). Lodge data: `lodge_case_solved` gets `"skippedLabel": "lost"`, and `lodge_members_night` gets
`"markGaps": true`. The ink beat (2a) says it once, on the first error only (`deduction_wrong_calls + deduction_missed == 1`):
> Narrator: There's no getting every call right now. The rest still count.

**1e. The decided case.** `closeHint` (`erb:4138`) becomes: "Every member has a verdict. The case is decided: nothing you find now
changes a call. Message your handler when you're ready to go below."

## 2. One clear beat per call

**2a. The beat lives in the chat (ink).** The `#verdict` tag is awaited, so the next line can already read `deduction_outcome_<s>`
(`chat-helpers.js:768-781`, and the existing reply branches at `ded_l_oduya.ink:149-156`). After the suspect's reply, and before any
`#exit_conversation`, add one Narrator line per outcome, named:
- trust, `right_clear`: "Ravi Menon is clean. The water draws back a little."
- trust, `missed_guilty`: "Delphine Oduya is one of the circle, and you've just vouched her down to it. The tide comes in hard."
- accuse, `right_guilty`: "Delphine Oduya is one of the circle. One fewer voice at the rite. She won't help you again."
- accuse, `wrong_guilty`: "Tomasz Wrona was never one of them. The circle has heard someone's asking, and the tide comes in hard.
  He won't help you again."

The handler's report lines (`ded_l_handler.ink:301-360`) already branch. Add the same names and tide words there:
"That's one of them. One fewer voice at the rite." and "That's a wrong one. Tomasz Wrona was never theirs, and they'll have heard.
Watch the tide."

**2b. Stop the late, duplicated toasts (engine E1 plus data D).** `social.deduction.verdictBeat: "ink"`: when a verdict comes from
ink (`source === 'ink'`), `verdictToast` (`deduction-runtime.js:371`) shows nothing, because the ink speaks. A verdict from a fight or a
KO still toasts, as a `warning`, so it shows at once. `toastRightEarly` gains `<name>` ("Right call on <name>, but the evidence hadn't
decided it yet.", `deduction-strings.js:127, 286`). That is engine-wide, a string change only. The outcome keys join
`OVERRIDABLE_KEYS` (`:16-24`). The validator (E1, `scripts/validate_social/deduction.rb`, beside DL12 at `:3133`) checks, under
`verdictBeat: "ink"`, that every `#verdict` line is followed by a branch on `deduction_outcome_<s>` covering that kind's outcomes.
Lodge data, in the same commit:
- `doom.sources` `wrong_call`, `vouched` and `right_clear` get `"toast": false` (`erb:4663-4666`; the key already exists, `doom.rb:60-63`,
  and `right_call` uses it). The gauge still moves at once. That removes the late "draws back" next to a rising tide.
- Drop the shared `onMissedGuilty` hint "Whoever you just spoke for…" (`erb:3946-3952`). The beat names the person.
- Drop `"text"` from the ten `lose_ally` rows (`erb:3960-4055`). The beat says "won't help you again". Keep `global` and `leave`.

**2c. The threshold burst (engine E2 plus data).** `doom.foldMarks: true`: when one update crosses several marks, only the highest
mark toasts (`doom-bar.js:272-286`). Each mark's events and actions still run. Lodge: move the two handler hints into the marks'
`toast` text (the server reads it, `doom.rb:240`), and delete the hint actions (`erb:4672-4680`):
- stirs: `"toast": "Your handler: \"The tide's turned early. They know someone's asking.\""`
- robes: `"toast": "Your handler: \"Another foot. There are robes on the vestry stairs now.\""`

Raise the `circle_warned` phone message's `delay` from 1500 to 8000 (`erb:322`), so it rings after the chat has closed. Wrona's call
then gives the chat beat, one tamper warning and one mark toast, and later a phone ring. Today it gives seven toasts.

## 3. The finale names who you missed

**3a. Named robes (engine E2, opt-in by use).** `reveal_hostiles` takes an optional `"displayName"` (`apply-actions.js:826-837`). It is
kept as the synced global `npc_display_name_<id>`, and every place that names an NPC reads it: the hit cause (`player-health.js:66`), so
the KO card says "Knocked out by Delphine Oduya, robed", and the name label. Lodge data (D): in `t_lodge_stage_circle`
(`erb:6201-6210`), replace the five "voice in the chant" hints and the two count-based reveals with ERB-generated rows over the
suspects in board order. Figure k takes the k-th missed suspect. All five suspects get rows (parity: the client sees the same five
names whatever the truth). Arrival lines, two per suspect:
- vouched (`deduction_verdict_<s> === 'clear'`): "Delphine Oduya steps out of the circle in a robe. You spoke for her upstairs."
- left alone (`=== ''`): "Delphine Oduya steps out of the circle in a robe. Nobody named her upstairs."

The doormen are the tide's. The stair hint (`erb:4116`) becomes "Two robed doormen hold the foot of the stair. Every wrong name tonight
put robes on these steps." The stands tier's hint (`erb:4110`) becomes "Something below is standing. The water's at the top of the
gauge, and every call that brought it there is down here with it."

**3b. Ring sized to the arena (data).** Add `fb_ring_radius = 2` beside `erb:52-53`, and use it in all four tiers' `areaAttack`
(`erb:2743, 2762, 2781, 2800`). A 2-tile ring is 0.43 s of walking to leave (`npc-area-attack.js:90-93`, still inside the 2000 ms
wind-up). The Dreamer's 3-tile wake (`fb_dreamer_aggro`) then lets a player see the ring from outside it. If the live render shows
the ring still meeting both corner walls, move the Dreamer's post (`erb:2789`, x 7.0 to 6.4).

**3c. Recovery (data).** Set `fb_regen` (`erb:56`) to `{ delayMs: 5000, tickMs: 1000, hpPerTick: 2, capFraction: 0.8 }`, still
opt-in through `playerRegen` (`player-regen.js:20`). That takes about 30 s from 20 to 80 HP. The hostiles are leashed to the room, so
the stair is a safe retreat. Add to the stair hint: "The stair is out of their reach. Catch your breath there."

**3d. The doormen's opening hit (engine E2).** `behavior.hostile.openingGraceMs`: for this long after a hostile is revealed, or after
its patrol starts, it may move but not attack (the gate sits beside the aggro check, `npc-behavior.js:1206`; parsed at `:744`). The
lodge gives 1500 to both doormen and both figures (`erb:2665-2705`). Today `t_lodge_stair_wake` (`erb:6148`) walks them into the
arrival spot, and the player lost 16 HP before moving.

## 4. The tide after the cap

The cap closes the case, honestly, after a short grace. Past the cap a wrong name costs no tide, so staying upstairs must not be free.
- **Two rite rows (data).** Split the rite mark's `confirm_action` (`erb:4683-4692`) on "everyone judged". The condition is the five
  `globalVars.deduction_verdict_<s>` joined by `&&`, so no engine change is needed.
  - Someone unjudged: "The water's in the undercroft, and the rite has begun. Go below now? Anyone of the circle you haven't named will
    be standing in it. Stay, and you have two minutes to name anyone left. Then the tide decides for you." Buttons:
    `confirmLabel` "Go below", `cancelLabel` "Name someone first".
  - Everyone judged: "The water's in the undercroft, and every member has a verdict. Nothing up here can change now. Go below."
    Buttons: "Go below", and "One moment" (honest: the two-minute close follows).
- **The close (data).** A timer `lodge_rite_close_t`: `startOnGlobal: "doom_threshold_rite"`, `delayMs: 120000`, condition
  `!globalVars.deduction_closed` (the timer parser's form, BOARD_HINT_R1 M2), `setGlobal: { lodge_rite_overdue: true }`. A trigger on
  `global_variable_changed:lodge_rite_overdue` runs a hint ("Your handler: \"That's your two minutes. I'm closing the case. Go below.\"")
  then `{ "type": "verdict_close" }` (`apply-actions.js:749`). Declare `lodge_rite_overdue: false`.
- **The handler (ink, H).** In `hub`, after the status line, when `doom_threshold_rite and not deduction_closed`: "The rite's begun.
  Name anyone you must, quickly. I'm calling it in two minutes." In `close_check` (`ded_l_handler.ink:403`), when everyone is judged,
  change "Not yet." to "One moment." with "Don't make it long. The tide won't."

## Build packets

Each packet owns its files alone. Commits follow AGENT_RULES (explicit paths only). Compiled ink `.json` goes in the same commit as
its `.ink`.

| Packet | Model | Owns | Work | Depends on |
|---|---|---|---|---|
| **E1** deduction engine | Sonnet | `systems/deduction-runtime.js`, `systems/deduction-strings.js`, `app/models/break_escape/deduction_case.rb`, `scripts/validate_social/deduction.rb`, their tests | 1b `decidableGlobals`; 1d `solvedTaskLost` (server and client); 2b `verdictBeat`, `toastRightEarly` name, overridable keys, validator check | none |
| **E2** UI and combat engine | Sonnet | `systems/doom-bar.js`, `ui/objectives-panel.js`, `systems/apply-actions.js` (reveal_hostiles only), `systems/player-health.js`, `systems/npc-behavior.js`, their tests | 1d `skippedLabel`, `markGaps`; 2c `foldMarks`; 3a `displayName`; 3d `openingGraceMs` | none |
| **E3** schema and README | Sonnet | `scripts/scenario-schema.json`, `README_scenario_design.md` (shared: index-only patch, own block) | entries for the eight keys, from E1's and E2's reports | E1, E2 |
| **I1** suspect inks | Sonnet (lines above, as written) | the five `ded_l_<suspect>.ink` and their `.json` | 1a, 1b, 1c, 2a, the 1d line; dialoguelint counts equal across the five | none (the `decidable` VAR reads false until E1, which only over-warns) |
| **I2** handler ink | Sonnet | `ded_l_handler.ink` and its `.json` | 2a report lines; 4 hub line and close_check | none |
| **D1** data, no new keys | Sonnet | `erb` | 1e; 2b `toast:false`, the dropped hint and lose_ally texts; 2c mark toasts, the dropped hints, the 8000 delay; 3a hint texts; 3b; 3c; 4 rows, timer, trigger | none |
| **D2** data, new keys | Sonnet | `erb` | `decidableGlobals`, `solvedTaskLost`, `verdictBeat: "ink"`, `foldMarks`, `skippedLabel`, `markGaps`, `openingGraceMs`, the 3a figure rows | E1, E2, E3, I1, I2 (the validator's beat check needs the ink) and D1 |
| **L** live proof | Haiku | none | the live checks below | all |

Wave A runs in parallel: E1, E2, I1, I2, D1. They share no file. Wave B: E3, then D2, then L. Afterwards, top up TTS for the new
Narrator and handler lines (tts-audio skill).

## Tests

- **E1:** a Rails test on fixture A with `solvedTaskLost: "verdict"`: a missed vouch skips the solved task at once and returns it in
  `skippedTasks`; without the key, it is skipped only at Finish. A JS test (`social-deduction-runtime-events.test.mjs`): with
  `verdictBeat: "ink"` an ink verdict raises no toast and a KO verdict raises one `warning`; `decidableGlobals` writes the global with
  no toast; nudge-on scenarios are unchanged. Validator fixtures: a `#verdict` with no outcome branch is an error under the key and
  silent without it.
- **E2:** `doom-bar.test.mjs`: one rise across two marks gives one mark toast with `foldMarks` and two without. In
  `objectives-panel-*.test.mjs`, the `skippedLabel` text and the `markGaps` icon. A reveal `displayName` survives a reload (global) and
  names the KO cause. `openingGraceMs` blocks an attack inside the window and allows it after; absent means no delay.
- **Data and ink:** the validator stays at 0 errors; `lodge-tide-sim.test.mjs` (amounts unchanged; the new rite rows parse);
  `inkcheck`/`loopcheck` per suspect with verdict `""`, `trust`, `accuse`; `lodge-plain-hint.test.mjs` still passes.

## Live checks (Haiku, one game at a time)

1. **Reckless replay**: vouch Menon, vouch Oduya, accuse Wrona, vouch Hargreaves, vouch Quayle, with no evidence. At each call the chat
   shows one Narrator line naming the person and the tide. Every confirm shows the caution. No outcome or rise toast appears after a
   chat closes. "Get every call right" shows "lost" right after Oduya's vouch. At Wrona, at most two toasts are on screen. No "draws
   back" toast appears while the gauge is rising. "Members' Night" shows `–`, not `✓`. At 5.0 ft the "every member has a verdict"
   prompt appears. "One moment", then waiting: the case closes about two minutes later, with the handler's line.
2. **Finale on that run**: the figures read "Prof. Harriet Quayle, robed" and "Delphine Oduya, robed", each with the vouched arrival line.
   A doorman lands no hit in the first 1.5 s. Retreating to the stair brings HP back to 80. The ring screenshot leaves floor to step
   onto. A KO card names a robed member.
3. **Careful regression**: name both cultists after the evidence. No caution shows on a decided suspect. The task completes and the aim
   shows `✓`. The dim tier is still a short fight.
4. **Mixed**: one wrong report through the handler. The handler names the person. The task shows "lost". At 5.0 ft with people
   unjudged, "Name someone first" leaves two minutes, and naming someone in that time still counts.

## Owner questions

- The two-minute close takes the choice away. If that feels too hard, the softer fallback is: keep "Not yet", and let the timer only
  fire a handler nudge.
- The caution line (1b) tells the player when the evidence has settled a suspect, though not which way. The careful run called the
  decidable flag fair, but confirm it is not too strong a hint.
