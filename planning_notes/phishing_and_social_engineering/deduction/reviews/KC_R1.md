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

# Round 2 (P10-R2)

Reviewer: fresh read-only reviewer. Scope: commits 9e46ca5bf and 5e5b08e46 ("P10-K-C: review R1
fixes") against round 1, the fixture as it stands, and plan §7.1, §7.2 and §9.3. Line numbers are at
the branch head.

## Round 1 findings

| R1 | Status | Check |
|---|---|---|
| F1 | Fixed | `press` is sticky and grant-free in both witnesses (`ded_c_ahmed.ink:43,66-72`, `ded_c_baptiste.ink:159,170-178`) and goes to `charge`. Walked: three presses on a fresh contact give 0, -15, -30, past `wary` (-20); the fourth press gets the wary answer at no cost (Ahmed via `=== wary`, Baptiste inline). Baptiste's wary door refusal and HaX's `ded_c_baptiste_wary` term (`ded_c_handler.ink:61`) are now live, so §9.3's C2 bridge step has a path. The parity side effect is N1. |
| F2 | Fixed | Choice, grant line and cell text are on the quarry (`ded_c_ahmed.ink:42,62`, `scenario.json.erb:698`); nothing else contradicts the door log. |
| F3 | Fixed | Both keys in `c_door_log.minigameData` (`scenario.json.erb:571-572`) and in `log_filter_terminal.optional`; the minigame reads them (`log-filter-minigame.js:205-206,1186,1489-1491`). Wording: N3. |
| F4 | Fixed | Two `missed_guilty` notes split on `se_intel_c_novak_kit_2`; each is true on its own run. |
| F5 | Fixed | `t_c_bedroom_open` (`scenario.json.erb:195-196`) matches the emit (`unlock-system.js:1879-1885`; `doorProperties.connectedRoom` is the far room, `doors.js:518-520`), so a keycard opening sets `c_bedroom_opened` and hides both asks. The DL16 warning is noise here: the NPC path sets the same global with its own `#set_global` on the unlock line (`ded_c_ahmed.ink:85`, `ded_c_baptiste.ink:186`). Accepted; no finding. |
| F6 | Fixed | `ded_c_handler.ink:72`. |
| F7 | Fixed | Three Narrator lines say SAFETYNET. The plan's §9.3 route table still says SAFENET (plan owner). |
| F8 | Fixed | `scenario.json.erb:154-155`. Walked: `c_sleeper_escaped` with no wrong call means no guilty verdict was made at all (the only sleeper was missed), so "kept faith with everyone" is true on every run that shows it. |
| F9 | Fixed in part | `c_garage_sign` exists, but its text contradicts the log (N2) and it hangs four tiles from the door (N4). |
| F10 | Fixed | `where: { cardId: "c_novak_badge", targetId: "c_garage", success: true }` matches the success emit at a plain `requires` reader (`rfid-minigame.js:491-501`: `cardId` is `savedCard.card_id`, `:411`; `targetId` is the door's `connectedRoom`, `:317-320`). The clone keeps `card_id` from Novak's `rfidCard` (`chat-helpers.js:426-431`, `scenario.json.erb:409`). Failure emits (`:426-434`, `:454-463`) carry `success: false`, so they never match. A tap of her physical card emits no `card_emulated`; the door log still grants her cell, as before the re-key. |

## New findings

### N1 (major) The guilty contact is the only one with no influence: the mechanic tells

`social.deduction.suspects` is all three contacts (`scenario.json.erb:718`); `solution` makes Novak
the sleeper (`:745`). `social.characters` gives the §7.2 witness block to Ahmed and Baptiste only
(`:592-611`), so the two witnesses are exactly the two clear suspects. What the player sees follows
from that: the in-chat influence bar and number are mounted for every `social.characters` entry and
default on (`person-chat-minigame.js:231`, `social-influence.js:146-157`), a world pip appears over a
moved witness (`npc-influence-pips.js:24-50`), the kind word moves the bar for two contacts and does
nothing for the third (`ded_c_novak.ink:272-275`). R1's `press` sharpens it: the same question,
word for word, costs influence and ends in a refusal for Ahmed and Baptiste and is free and always
answered for Novak (`ded_c_novak.ink:263-265`). A player who asks all three the same thing learns
"one of these is not like the others", and that one is the sleeper. §7.1 says "the board decides
guilt; the voice never does"; a per-suspect mechanic is a louder voice than tone. The asymmetry is
in the plan (§9.3 "both contacts carry the witness influence block"), so R1's tone read could not
catch it; R1's own fix (F1, "uncharged for Novak, for tone parity") made it plainer.
**Fix:** give Novak the same witness block: a `social.characters.ded_c_novak` entry like Baptiste's
(`:602-611`), the globals `ded_c_novak_influence`, `_questions`, `_wary`, `_kind_given`, `_reported`
declared and in `syncedVars`, `EXTERNAL se_influence` and a `charge` knot in her ink; `press` goes
to `charge` with a wary branch at no cost ("I've answered that. Ask someone else."), and her kind
word gives +20 once. Keep `show_kit` uncharged (as Baptiste's) and the badge choice free and offered
wary or not (§9.3). Nothing reads `ded_c_novak_wary`, so HaX's gate and the atoms do not change.
Optional for full parity: make Ahmed's `show_kit` uncharged too (his hub keeps three charged topics:
gossip, press, door). Plan owner: §9.3 "both contacts carry" becomes "all three contacts carry".
Re-run the validator after (a witness with no grant of its own may warn).

### N2 (major) The garage sign contradicts the door log

`scenario.json.erb:320` "Garage: Irena Novak's badge only." But the log has `t.ahmed`, `c.baptiste`
and `maint.svc` opening that door (`:535-542`), and both verified alibis rest on those swipes
(`:639`, `:706`). The same class as R1's F2: a careful player who reads both decides one is false,
and the false one may be the record that clears two contacts. It also points at Novak alone beside
the door whose log holds her 03:40 swipe.
**Fix:** "Garage: house badges only. The reader logs every swipe. Ask Irena Novak if you need in."
It names the log, keeps Novak as the way in (her badge choice, `ded_c_novak.ink:246`), and matches
the rows.

### N3 (minor) The door log's cue says "at all"; the reject header still says "NOT THIS ONE"

`scenario.json.erb:571` "Flag the one badge that should not be at this door at all." The maintenance
badge belongs at the door on weekdays (its `accountHistory.role`, `:564`); what is wrong is the hour,
as `flagConfirmBody` (`:575`) and `flagRejectedBody` ("no business here tonight", `:572`) say.
**Fix:** "Every contact's swipe goes on your board when you finish. Flag the one badge with no business
at this door that night." Separately, the overlay title is fixed in the engine ("NOT THIS ONE",
`log-filter-minigame.js:1180`); it shows for every contact row alike, so it tells nothing about guilt,
and the new body frames it. Accept, or an optional `flagRejectedTitle` for the minigame owner later.

### N4 (minor) The sign hangs four tiles from the garage door

The lounge's west door sits at tile row 2 (door alignment `c_garage east->c_lounge (16, 80)`), but the
sign is at `{ x: 2, y: 6 }` (`scenario.json.erb:319`) while its observations say "beside the garage
door". The comms sign (`:329`) sits one row from its door.
**Fix:** `{ "x": 1, "y": 3 }` or the nearest free tile to the door; check in a render.

## Tone parity (re-read after the rewording)

Read with the truth hidden. `press` answers: Ahmed "At the stove, mostly. ... Why, what have you
heard?", Baptiste "Out for the shopping, then home for my crossword. Why, who's asking?", Novak
"Working late, same as every night. Is this an interview?". Each is a short plain answer ending in a
mildly defensive counter-question; none hints at a plan, payer or threat, and each fits that
contact's log rows (Ahmed out and back by 19:48, Baptiste by 21:15; Novak's is untagged story). Each
contact still has one guarded and one warm line. No tone finding; the tell is the mechanic (N1). Small
note, not a finding: Ahmed's wary line hints at the kind word, Baptiste's does not
(`ded_c_baptiste.ink:174`); both are clear, so it tells nothing.

## Proof (re-run here)

- Validator `--strict-social --no-graph`: exit 0, "0 errors (0 known), 6 warnings" (DL16 on
  `t_c_bedroom_open`, the expected `c_comms_seal`, revoke, two graph and one timing warning).
- Fresh inklecate output equals the committed JSON for all four stories.
- dialoguelint: "Totals by rule: none".
- inkcheck: Ahmed and Baptiste at `start`/`hub` clean (24 and 20 paths, 0 failing), also with
  `<s>_wary=true` and `c_keycard_revoked=true`; Novak and HaX clean (HaX also with the gate's globals).
- loopcheck: all four, no runtime errors over 200 steps x 6 strategies.
- Door alignment 4/4 OK.

## Counts (round 2)

| Severity | Count | Findings |
|---|---|---|
| Blocker | 0 | |
| Major | 2 | N1, N2 |
| Minor | 2 | N3, N4 |
| R1 fixed | 9 | F1-F8, F10 |
| R1 fixed in part | 1 | F9 (see N2, N4) |

## Round 2 outcomes (P10-K-C: review R2 fixes)

- N1 fixed: Novak now carries the same witness block as the other two: `social.characters.ded_c_novak` and six globals in `scenario.json.erb`; in `ink/ded_c_novak.ink` the `EXTERNAL se_influence`, a `charge` knot, a charged `press` with the same wary refusal, a wary hub line, and a kind word worth +20 once. `show_kit` is uncharged for Ahmed too (as Baptiste's), and his wary line no longer hints at the kind word, so all three refuse in the same words. The badge choice stays free and offered wary or not. DL8 and DL6 unchanged (validator 0 errors, 6 warnings, same set). Plan deviation for the plan owner: §9.3 "both contacts carry the witness influence block" now reads "all three contacts carry". Remaining differences are topic content, not mechanics: Ahmed's gossip and home, Baptiste's crossword, Novak's badge and plant, the bedroom ask for Ahmed and Baptiste only (a blind sonnet listed these and judged none a guilt tell except the Ahmed wary hint, now removed). Novak reaches wary only by repeating `press`; accepted, as it needs no new topic.
- N2 fixed: the sign reads "Garage: house badges only. The reader logs every swipe. Ask Irena Novak if you need in."
- N3 fixed: `instructionText` now says "Flag the one badge with no business at this door that night." The engine's "NOT THIS ONE" title is accepted.
- N4 fixed: sign moved to x 1, y 3 beside the lounge's west door (row 2 by the door alignment); not render-checked.
- F9 closed with N2 and N4.
- Proof: validator `--strict-social --no-graph` 0 errors, 6 warnings; dialoguelint none; inkcheck and loopcheck clean for all four stories (Novak also wary).

# Round 3 (delta, P10-R3)

Reviewer: fresh read-only reviewer. Scope: commit 5aaf7a4a9 ("P10-K-C: review R2 fixes") against
round 2, and the three suspects' ink side by side. Line numbers are at the branch head.

## Round 2 findings

| R2 | Status | Check |
|---|---|---|
| N1 | Fixed | `social.characters.ded_c_novak` (`scenario.json.erb:618-627`) is the same block as Ahmed's and Baptiste's (`:600-617`: thresholds -20/-40/-60, `clearOnRearm` on wary, the same four `syncedVars`); the six globals are declared (`:114-119`). Ink: `EXTERNAL se_influence` (`ded_c_novak.ink:10`), wary hub line (`:28-32`), charged `press` with the shared wary refusal (`:54-61`), `charge` (`:63-71`), kind word +20 once (`:78-82`). Walked with a bound `se_influence`: press x3 gives 0, -15, -30 and the wary aside on the third; the fourth press gets "I think I've said all I'm going to. Ask someone else." at no cost; kit and badge stay free and offered while wary. Baptiste walked the same way gives the same numbers in the same order. Ahmed's `show_kit` is now free (`ded_c_ahmed.ink:50-53`) and his wary line no longer hints at the kind word (`:73`). |
| N2 | Fixed | Sign (`scenario.json.erb:326`) now fits every log row (`:541-548`). A sibling text still says the opposite: N5. |
| N3 | Fixed | `instructionText` (`:577`) says "that night". Its partner still says "tonight": N6. |
| N4 | Fixed | The lounge map (`room_break.json`) has the west door tile at (0, 2); (1, 3) is floor, no map item on it, one tile diagonal from the door's inner tile. Not render-checked here either. |
| F9 | Closed | With N2 and N4. |

## Mechanics parity (all three suspects)

| | Ahmed | Baptiste | Novak |
|---|---|---|---|
| Influence block | yes | yes | yes |
| Charged | gossip (once), press, door* | press, door* | press |
| Free | kit, home, kind word | kit, crossword, kind word | kit, badge, plant, kind word |
| Grants | kit, Baptiste travel | kit | kit; badge clone (alibi via reader) |
| Wary refusal | press, gossip; door* | press; door* | press |
| Kind word | +20 once | +20 once | +20 once |
| Wary floor | -30 | -30 | -30 (none reaches `refuses`) |

\* only after a wrong call (`c_keycard_revoked`).

- **Bedroom ask (Ahmed and Baptiste only): natural, not a tell.** The bedroom is the player's spare
  room (`ded_c_baptiste.ink:25`; start keycard "It opens the bedroom", `scenario.json.erb:56`), not
  Novak's. Ahmed and Baptiste sit in the lounge whose east door it is and carry
  `unlockable: ["c_bedroom"]` (`:224,239,253`); Novak sits in the office, whose PIN is in the bedroom
  (`:386`). The ask is a progress ask to reach the office, so a player who can talk to Novak is
  already past it. Novak has her own access topic in its place (the badge, free and sticky), which the
  other two lack. Observation for the plan owner only: in §9.3's layout the two lounge contacts are
  the two clear ones; a later fixture could rotate who sits behind the lock.
- **Novak wary only by repeating `press`: not a tell.** Baptiste is the same before a wrong call (her
  door ask is gated on `c_keycard_revoked`, `ded_c_baptiste.ink:38`); only Ahmed has a second,
  one-shot charged topic (gossip). Walked: Baptiste and Novak give identical sequences.

## New findings

### N5 (minor) Novak's badge says the reader takes no other card

`scenario.json.erb:425`, the badge item's observations: "The garage reader takes no other card." The
door log has Ahmed's, Baptiste's and the maintenance badge opening that door (`:541-548`), the sign now
says "house badges only" (`:326`), and both verified alibis rest on those swipes. Same class as N2,
smaller reach: the player sees it only once the badge is in hand (her wait line's `#give_item`,
`ded_c_novak.ink:86`, or a KO drop), so mostly after a call on her.
**Fix:** "Irena Novak's badge. It opens the garage door." Optionally the ERB comments (`:215`, `:513`,
not shipped) to "the only garage badge the player can get is Novak's".

### N6 (minor) "tonight" in the reject body, "that night" in the cue

`scenario.json.erb:578` "Look for a badge with no business here tonight." The log is the past night
of the leak, and the cue now says "that night" (`:577`).
**Fix:** "... no business here that night."

Note, not a finding: `ded_c_novak.ink:2` runs past the header's wrap width; rewrap when next touched.

## Proof (re-run here)

- Validator `--strict-social --no-graph`: exit 0, "0 errors (0 known), 6 warnings", the R2 set
  (timing delay, two `puzzle_graph_unlocks` notes for `c_comms`/`c_office`, `c_comms_seal`, revoke,
  DL16 on `t_c_bedroom_open`). No DL6 or DL8 output: unchanged.
- Fresh inklecate output equals the committed JSON for Ahmed and Novak (the two stories touched).
- inkcheck Novak: `start`/`hub` 24 paths 0 failing; with `c_comms_locked`+`kind_given` 9 paths 0
  failing; with `ded_c_novak_wary=true` 0 failing (memoised fixed point, the same as Baptiste wary).
- loopcheck Novak: `start` plain, wary and comms-locked, no runtime errors over 200 steps x 6 strategies.
- Door alignment 4/4 OK.

## Counts (round 3)

| Severity | Count | Findings |
|---|---|---|
| Blocker | 0 | |
| Major | 0 | |
| Minor | 2 | N5, N6 |
| R2 fixed | 4 | N1, N2, N3, N4 (F9 closed) |
| Parity differences judged a tell | 0 | bedroom ask, wary-by-press |

**Round 3 outcomes:** N5 and N6 fixed by the orchestrator (scenario.json.erb:425, :578). Loop closed after round 3 (0B/0M).

**Newcomer run 2 (ded-TCn2, 7 of 12 clues found):** (1) The debrief stated unearned facts. Authored: `debrief.closingLine` no longer asserts the door log or the quarry; per-suspect notes now read "You never found ... would have" from the held `se_intel_*` globals (12 notes, the schema cap). Engine: a pigeonhole by-count line for a clue the player never held now says so (`deduction-model.js` byCountLine, `pigeonholeUnfound` in `deduction-strings.js`), with a JS test in `social-deduction-board-model.test.mjs`; only case boards render debriefs, non-case scenarios are untouched. (2) Signpost: a second HaX tip `tips_more` (offered once any kit cell is held) names the safe ledger, the desk search, Ahmed as the source on who has been to the quarry (ask before sending him away) and the garage log. (3) Garage log: the engine flow works (click a row, then FLAG SWIPE on any row, `log-filter-minigame.js:870-878`; filters are optional); the prompt text was the gap, so `instructionText` now says click a swipe, press FLAG SWIPE, and that flagging finishes the log. Not fixed, noted: Ahmed's "Baptiste never went" clue is lost if he is sent away first.

## Newcomer run 2 fixes: delta review

Delta of 361d45ae9 (Sonnet, read-only). Run: validator `--strict-social --no-graph` 0 errors (5 pre-existing warnings, none from this commit); dialoguelint on the scenario: no rule hits; inkcheck on `ded_c_handler.json`: clean, and the compiled json contains `tips_more`; `node --test test/js/social-deduction-board-model.test.mjs`: 40 pass. Notes count: 6 new + 3 released + 1 wrong_guilty + 2 missed_guilty = 12, exactly the schema cap (`scenario-schema.json:1655`), no headroom for a later note.

**1. Truth-only.** Each `!se_intel_*` note is true on every route: the globals are written by the same `grant_fact(s)` that fills the cell (`scenario.json.erb:195-200`; ink-side for Baptiste's travel, `ded_c_ahmed.ink:60`), and each fact text matches (19:48, 21:15, two Novak trips). The closing line no longer names the door log or the quarry. Gaps below.

**2. Engine.** `byCountLine` is reached only from `buildDebriefModel` (post-disclosure); the nudge path (`nudgeHowLine`, PM-1 test at `social-deduction-board-model.test.mjs:326`) is untouched, so T10 and the nudge rules hold. The suffix adds nothing about an owner: the existing line already names the suspect. Pigeonholes are derived, not authored: no scenario text on A, B, D or the showcases carries a `pigeonhole` entry, so I checked the evaluator instead (`deduction_eval.rb:262-266`). The pigeonhole branch only fires when the suspect's own cell is NOT revealed, so the `held` branch is nearly always false and the old plain line is now close to unreachable. Tests: one changed assertion plus one new held-case assertion (`:649-657`); no test on a second fixture and none for a clue-less entry.

**3. Tip.** No answers, and re-askable (a `+` choice, no once-only). It names routes only. Gaps below.

**4. Known gap.** Not a softlock. The loss happens at "Send Ahmed to wait", not at release: `wait_comms` does `#remove_npc` (`ded_c_ahmed.ink:~126`). The confirm already warns "He leaves the case and won't be back to help you" (`ded_c_ahmed.ink:~120`), and the tip adds "ask him before you send anyone away". The release confirm (`ded_c_handler.ink:107-109`) comes after he is already gone, so it cannot be the warning. Baptiste stays decidable without the gossip clue: `quarry_trip` has count 2 and both trips come from the travel log, so her travel is eliminated by count, and her alibi comes from the door log. No second route needed. Pressing Ahmed with repeat "Where were you" also makes him wary and silently closes the gossip; the tip does not say so.

### Findings

| id | severity | file:line | smallest fix |
|---|---|---|---|
| D1 | minor | `scenario.json.erb:803` | Ahmed alibi note says "his quarry trip could not count against him" even when the player never found the trip, which is the unearned-fact fault again. Condition `globalVars.se_intel_c_ahmed_alibi && globalVars.se_intel_c_ahmed_travel`, or drop the clause. |
| D2 | minor | `scenario.json.erb:801` | `closingLine` still asserts "The burner in Novak's bag" on every route, including when the player never opened the bag. Accept it as the reveal, or reword to "What made Novak a sleeper was a cult burner she carried." |
| D3 | minor | `scenario.json.erb:807` | "You never found out whether she had been to the quarry" is false when the player deduced it by count after finding both trips in the travel log. Reword: "Ahmed did not tell you she had never been there. He would have." |
| D4 | minor | `deduction-strings.js:186` | "it would have settled it" reads wrongly under a pigeonhole, because the pigeonhole did settle it. `showcase_deduction_board` teaches that step, and its debrief would now rebuke a correct deduction. Change the suffix to "You never found this one; the other places were full." |
| D5 | minor | `ded_c_handler.ink:68` | `tips_more` gates on only the three physically found kit cells (Novak's bag, Baptiste's bag, Ahmed's locker). A player who got all kits through "Show me your kit" never sees it. Declare the other three kit globals and add them to the `or`. |
| D6 | info | `ded_c_ahmed.ink:~120` | Optional: add to the send-to-wait confirm "He may know things you haven't asked yet." No change needed to fairness. |
| D7 | info | `scenario.json.erb:579` | `instructionText` is accurate (click row, FLAG SWIPE, `log-filter-minigame.js:870-878`). A confirm dialog follows the press; "press FLAG SWIPE, then confirm" would match. |

| Severity | Count |
|---|---|
| blocker | 0 |
| major | 0 |
| minor | 5 (D1-D5) |
| info | 2 (D6, D7) |

Verdict: clean, 0B/0M. Fix D1, D4 and D5 if touching it again. Nothing here needs a design decision or an Opus round.

### Delta outcomes

Fixed in f44e9a494 (D1-D5). D1: the Ahmed alibi note no longer mentions the quarry trip. D2: `closingLine` now says "What made Novak a sleeper was a cult burner she carried." D3: the Baptiste travel note reads "Ahmed did not tell you she had never been to the quarry. He would have." D4: `pigeonholeUnfound` now reads "You worked this out by count; the <label> would have shown it directly." (`byCountLine` passes a lower-case `label`); the model test pins it on fixture A and a second case on fixture B (`personal_device`). D5: `tips_more` also shows on `se_intel_c_novak_kit_2`, `baptiste_kit_1` and `ahmed_kit_1` (declared as VARs). Proof: validator `--strict-social --no-graph` 0 errors; dialoguelint, inkcheck and loopcheck clean; board and board-model JS tests pass; bridges deduction-c 56/56, -wrong 25/25, -wary 20/20, -release 21/21, sc1-board 59/59, no re-runs. D6 and D7 left as info.
