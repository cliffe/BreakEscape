# Fixture C (safe house) review, round 1 (P10-R1)

Reviewer: fresh read-only reviewer. Scope: `scenarios/test_social_deduction_c/`, handovers
`P10-K-C-data.md` and `P10-K-C-ink.md`, commits 761bf6705, 46e4d6319, f3428fc8f, 34b5b9d46.
Taken as given: `revoke_card` at the verdict; the `c_bedroom_opened` global; the badge cell text
starting "Garage reader:".

## Findings

### F1 (major) Baptiste can never turn wary; the C-wary bridge cannot be driven

`ink/ded_c_baptiste.ink:148-153`: Baptiste's only charged topic is `door`, and `charge`
(`ded_c_baptiste.ink:170-174`) makes the first charged question free. So her influence never moves
below 0 by pressing, `ded_c_baptiste_wary` is unreachable in play, her "refused while wary" branch
(`ded_c_baptiste.ink:161-165`) and the wary term for her in HaX's office-code gate
(`ded_c_handler.ink:124`) are dead, and §9.3's `bridge-deduction-c-wary` step C2 ("press Baptiste with
charged questions until `ded_c_baptiste_wary` is true") has no path. Ahmed has the same shape in a
milder form: show_kit free, gossip -15, so before a wrong call he cannot turn wary either
(`ded_c_ahmed.ink:41-47`); he only reaches -30 on the door ask itself, after the door is open. The
sim's 500 combinations treat "wary from the start" as a given (`atoms.js:220,252-253`), which the
ink cannot produce.
**Fix:** give each witness one sticky, charged, grant-free question a careful player would ask
anyway, e.g. `+ [Where were you the night of the leak?] -> press` -> one plain line -> `-> charge`
(Ahmed and Baptiste). Three presses take a fresh witness to -30 (wary). Give Novak the same
question, uncharged, for tone parity (§7.1). Atoms need no change (no fact, `progress`-like).

### F2 (major) Ahmed's gossip contradicts the door log

`ink/ded_c_ahmed.ink:61` "Baptiste never left the house that week." and the cell text
`scenario.json.erb:684` "never left the house the week of the quarry trips", but the door log grants
her verified alibi as "out and back by 21:15 on the night of the leak" (`scenario.json.erb:525-526,692`).
The question itself asks about "the week of the leak" (`ded_c_ahmed.ink:42`). A careful player who
reads both concludes one of them lied, which is the wrong lesson in a case built on "truth-only
grants". "The week of the quarry trips" is also undefined: the travel log spans the 3rd, 14th and
19th (`scenario.json.erb:476`).
**Fix:** narrow the gossip to the quarry: ink line "Baptiste's never been out to the quarry. She
doesn't drive, and I'd have had to take her." and cell text "Ahmed says Baptiste has never been to
the quarry site." Reword the choice to "[Has Baptiste been out to the quarry?]". The grant stays a
third party's word on a fact that is true.

### F3 (major) Flagging Novak's 03:40 swipe tells the player it is innocent

The door log's only accepted flag is the maintenance row (`scenario.json.erb:532-539`). A player
hunting the sleeper will flag `i.novak` at 03:40 first, and with no `flagRejectedBody` the minigame
shows its default: "The session for i.novak from GARAGE does not match the pattern you are looking
for. ... Check the IP lookup and account history" (`log-filter-minigame.js:1186-1187`). That reads as
"Novak's swipe is fine", then completion grants her `no_alibi`. The handover dropped
`flagRejectedBody` and `instructionText` because `scripts/minigame-data-schemas.json:74-98` does not
list them, but the minigame reads both (`log-filter-minigame.js:205-206`) and `sis01_healthcare`
uses them.
**Fix:** restore both in `c_door_log.minigameData`: `instructionText` "Every contact's swipe goes on
your board when you finish. Flag the one badge that should not be at this door at all."; and
`flagRejectedBody` "That badge belongs to a contact, and the board will hold the swipe. Look for a
badge with no business here tonight." For the schema owner: add `instructionText` and
`flagRejectedBody` to `log_filter_terminal.optional`.

### F4 (major) Novak's missed-guilty note claims a scene the player may never have had

`scenario.json.erb:770`: "Novak showed you her phone and said that was all she carried." shows on
every `missed_guilty` run, including a player who never opened the office or never asked her to show
her kit (`ded_c_novak.ink:24,31-33`). A debrief line that did not happen undercuts the debrief's
job (the closing line is held to "true on every run", §9.3).
**Fix:** two notes. The current text with condition `globalVars.deduction_outcome_ded_c_novak ===
'missed_guilty' && globalVars.se_intel_c_novak_kit_2`; and, for `... && !globalVars.se_intel_c_novak_kit_2`,
"Novak's bag in the office held the burner. Her phone was the only thing she would have shown you."

### F5 (minor) A charged bedroom ask is offered for a door that is already open

`ded_c_ahmed.ink:43`, `ded_c_baptiste.ink:149`: the ask is gated on `c_keycard_revoked and not
c_bedroom_opened`, but `c_bedroom_opened` is set only by the ask (`ded_c_ahmed.ink:76`,
`ded_c_baptiste.ink:166`). A careful player who opened the bedroom with the keycard, then made a
wrong call, is offered the ask and (Ahmed) pays 15 for "There, it's open."
**Fix:** a top-level trigger `{ "id": "t_c_bedroom_open", "on": "door_unlocked", "where": {
"connectedRoom": "c_bedroom" }, "actions": [ { "type": "set_global", "key": "c_bedroom_opened",
"value": true } ] }` (payload `unlock-system.js:1879-1885`; the NPC path emits the same name,
`apply-actions.js:366`). The sim is unaffected (the ask only matters while the door is shut).

### F6 (minor) The lock warning does not say it is once only

`ded_c_handler.ink:135`: locking sets `c_comms_locked`, which removes every contact's send-to-wait
choice for the rest of the case (`ded_c_ahmed.ink:46`, `ded_c_baptiste.ink:152`,
`ded_c_novak.ink:28`). A player who locks an early pick then finds that the only verdict left for
anyone else is a knockout, and was not told.
**Fix:** "Once I lock it, whoever's inside stays there until extraction, and nobody else goes in.
That's your call on them, and it sticks. Sure?" (25 words; trim "and it sticks" if the cap bites).

### F7 (minor) "SAFENET" in the three kit lines

`ded_c_ahmed.ink:53`, `ded_c_baptiste.ink:156`, `ded_c_novak.ink:32` say "SAFENET phone"; the cell
text, label and clue (`scenario.json.erb:601-602,712`) and the start phone (`:33`) say SAFETYNET.
§9.3's route table has the same slip, so it was copied faithfully.
**Fix:** "SAFETYNET" in the three Narrator lines; note the plan typo for the plan owner.

### F8 (minor) Closing card praises evidence on a run that let the sleeper go

`scenario.json.erb:154` "Whoever you trusted, you trusted on the evidence." shows whenever
`c_hax_trust_down` is false, including `missed_guilty` (a released or unnamed Novak) and a run closed
at once with nothing on the board.
**Fix:** condition `!globalVars.c_hax_trust_down && !globalVars.c_sleeper_escaped`; add a line for
`globalVars.c_sleeper_escaped && !globalVars.c_hax_trust_down`, e.g. "You kept faith with everyone,
and one of them did not deserve it."

### F9 (minor) Nothing points the player at the garage's door log

The alibi slot has one route that decides Ahmed (the garage, `scenario.json.erb:502-567`), but no
sign, brief line or object says the garage keeps a swipe log or whose badge opens it. The brief asks
"where they were that night" (`:8`), and the only signpost is Novak's badge choice
(`ded_c_novak.ink:25`). A careful player can stall with Ahmed open and no idea where to look.
**Fix:** a lounge sign beside the garage door, like the comms sign (`:311-320`): "Garage: Irena
Novak's badge only. The reader logs every swipe." It names access, not guilt (the reader is hers
because she keeps the car); the cell already shows the clue only on use.

### F10 (minor) `t_c_badge` could key on the reader today

`scenario.json.erb:193`: the plan's premise that `card_emulated` carries no reader id is stale;
both emulation sites now send `targetId` (the door's `connectedRoom`, `rfid-minigame.js:317-320,
340,482`). `cardName` + `success` is still correct (the clone fails at every other reader,
`rfid-minigame.js:440,505+`), so this is not a defect.
**Fix (optional, or leave for P10b-E4):** add `"targetId": "c_garage"` to `where`; tell the E4
owner the payload half is already in.

## What checks out

- Cells, clue counts, profile rule, `parts`, solution, slots, verdicts, `closeHint`/`closeRoute`,
  `nudge: false`, stakes (with the accepted `revoke_card`), escalation, `solvedTask`, `onClose`,
  credits (all three contacts alike for both per-contact lines), conclusion header and ticker, the
  three release notes and Ahmed's wrong-call note match §9.3.
- Routes: every cell has a non-KO route; grants are truth-only (Narrator lines for the kit cells, a
  third party for Baptiste's travel, records for the rest). Nothing in object text or ink states
  guilt; `debrief` ships only `heading` (`deduction_case.rb:29,178`).
- Trigger `where` keys match the emit payloads: `item_picked_up:<type>` carries `itemId`
  (`inventory.js:1103-1107`, `npc-game-bridge.js:67-70`); `global_variable_changed:*` carries `value`
  (`npc-game-bridge.js:63`); `card_emulated` carries `cardName` and `success`
  (`rfid-minigame.js:479-487`, and the access-list path `:338-341,371`). The close queue orders
  verdicts before `close` (`deduction-runtime.js:12,209-221`).
- Tags exist in `chat-helpers.js` (`unlock_door` :99, `give_item` :130 with `type:selector`,
  `remove_npc` :311, `clone_keycard` :397 reading `npc.rfidCard`, `set_global` :590, `grant_fact`
  :735, `verdict_close` :777). Every global the ink reads or sets is declared (`scenario.json.erb:60-115`).
- Warned closes: lock, each release and the pull-out have "Not yet"; the exit phone has
  `cancelLabel: "Not yet"`. Grants are one line ahead of any guard (§7.1 timing).
- Proof re-run here: validator `--strict-social --no-graph --skip-ink` exit 0 (5 expected warnings;
  the X2 schema error is gone in the working tree); dialoguelint "Totals by rule: none"; fresh
  inklecate output equals the committed JSON for all four stories; door alignment 4/4 OK.
- Tone parity: each contact has one guarded and one warm line and nothing about plans, payers or
  threats; Novak's only lie is the §9.3-mandated "This is all I carry." No finding.

## Counts

| Severity | Count | Findings |
|---|---|---|
| Blocker | 0 | |
| Major | 4 | F1, F2, F3, F4 |
| Minor | 6 | F5, F6, F7, F8, F9, F10 |

## Round 1 outcomes (P10-K-C: review R1 fixes)

All ten fixed; none withdrawn or deferred. Line numbers are as committed.

- F1 fixed: new sticky charged `press` knot ("Where were you the night of the leak?"), `ink/ded_c_ahmed.ink` (hub choice and `=== press`), `ink/ded_c_baptiste.ink` (same); each grants nothing, goes to `charge`, and gives the wary line while wary. Novak gets the same question uncharged (`ded_c_novak.ink` `=== press`). A blind sonnet read first found Baptiste's answer the vaguest and most evasive; her line was reworded to match Ahmed's specificity and counter-question, and the answer is consistent with the door log (out and back by 21:15).
- F2 fixed: gossip narrowed to the quarry in `ded_c_ahmed.ink` (choice and grant line) and the cell text `scenario.json.erb` (`c_baptiste_travel`).
- F3 fixed: `instructionText` and `flagRejectedBody` on `c_door_log.minigameData`; both added to `log_filter_terminal.optional` in `scripts/minigame-data-schemas.json`; `validator-schema-known-keys.test.mjs` passes.
- F4 fixed: `missed_guilty` note split on `se_intel_c_novak_kit_2` (two notes, end of `debrief.notes`).
- F5 fixed: trigger `t_c_bedroom_open` on `door_unlocked`, `connectedRoom: c_bedroom`, sets `c_bedroom_opened`. The validator gives DL16 warning (listen for `door_unlocked_by_npc` too); left as is because the NPC path already sets the global through the ink tag.
- F6 fixed: lock warning (`ded_c_handler.ink`, `=== lock_comms`) now says "nobody else goes in. That's once only."
- F7 fixed: SAFETYNET in the three kit lines. Plan owner: the same "SAFENET" typo is in the plan's §9.3 route table.
- F8 fixed: closing card line gated on `!c_sleeper_escaped`; new line for `c_sleeper_escaped && !c_hax_trust_down`.
- F9 fixed: new object `c_garage_sign` in the lounge (x 2, y 6), text "Garage: Irena Novak's badge only. The reader logs every swipe."
- F10 fixed: `t_c_badge` now keyed on `{ cardId: "c_novak_badge", targetId: "c_garage", success: true }` (payload checked in `rfid-minigame.js:339,427-428,455-456`; the clone keeps the card id).

Proof: validator `--strict-social --no-graph` 0 errors, 6 warnings; ink compiled; dialoguelint none; inkcheck and loopcheck clean.
