# P10-K-C data: handover

Commit `761bf6705` (P10-K-C: fixture C data). Plan §9.3; the atoms in `test/js/fixtures/social_deduction/atoms.js` (C) already use the ids built here.

## What was built

`scenarios/test_social_deduction_c/`:
- `mission.json`: display name "Test: social deduction C, safe house", collection `testing`, `secgen_scenario` null, difficulty 1, no `scoring` key (the default).
- `scenario.json.erb`:
  - **Rooms.** `c_lounge` is the start room and the hub, holding Ahmed, Baptiste, HaX (a phone NPC), the case board `c_board`, the exit phone `c_exit_phone` and the comms sign `c_comms_sign`.
    - South: `c_comms`, behind RFID `c_comms_seal`. No card carries that id, so the "no item opens" warning is expected.
    - East: `c_bedroom`, behind RFID `c_safehouse_card`, which the start keycard opens. It holds the lockpick-only drawer `c_bedroom_drawer` with the notes item `c_baptiste_kit_list`, which carries the office code 5183.
    - North: `c_office`, behind PIN 5183. It holds Novak, `c_novak_drawer` (holding `c_novak_bag_list`), `c_ahmed_locker` (holding `c_ahmed_kit_list`), `c_office_safe` (PIN 1890, holding `c_travel_log`) and `c_safe_note` (1890).
    - West: `c_garage`, behind RFID `c_novak_badge`. It holds the `c_door_log` log filter.
    - Every room is 10x10.
  - **Novak.** `rfidCard {card_id c_novak_badge, name "Novak's badge"}` plus an `itemsHeld` keycard `c_novak_badge_card`.
  - **Ahmed and Baptiste.** Each has `unlockable: ["c_bedroom"]`, a `globalVarOnKO` of `c_out_ded_c_<s>` and the §7.2 influence block (wary -20, refuses -40, reports -60).
  - **HaX.** He has a `timedConversation` on `c_briefed` and one phone-chat mapping on `c_pull_out` (`delayMs` 600, condition `globalVars.c_pull_out && !globalVars.c_leaving`).
  - **Cells.** Twelve, with ids as in the atoms: `c_<s>_kit_1/_2`, `_travel`, `_alibi`. Places match the atoms word for word. The three "show me your kit" routes carry `_why`.
  - **Triggers.** `t_c_ahmed_locker`, `t_c_baptiste_bag`, `t_c_novak_bag` and `t_c_travel_log` fire on `item_picked_up:notes`. `t_c_door_log` fires on `c_door_log_done`. `t_c_badge` fires on `card_emulated`, where `{cardName: "Novak's badge", success: true}`, with route room `c_garage`. It holds the grant only. `t_c_wait_ahmed`, `t_c_wait_novak` and `t_c_wait_baptiste` give the act verdicts on `c_comms_locked`.
  - **Stakes, debrief and ending.** Stakes, escalation and `onClose` follow §9.3. There are five `debrief.notes`: the three release notes, Ahmed's wrong_guilty note, and Novak's missed_guilty note (worded here). The `closingLine` is §9.3's. The credits music event is keyed on `c_ending`, with the per-contact lines for all three contacts, the release lines included. `conclusionScreen` has headerText EXTRACTED, and the ticker reads EXTRACTED / SAFE HOUSE.
  - **Log filter.** `logType vpn` with eight rows. Ahmed's rows are 19:02 and 19:48, then 07:30. Baptiste's are 20:30 and 21:15. Novak's are 22:05 and 03:40. The single anomaly is `maint.svc` at 02:12, which is not a suspect. Left out next to sis02: `additionalTabs`, `requireAllTabs`, `progressActions` and `flagConfirmBodyClosed`. I also removed `instructionText` and `flagRejectedBody`, because `minigame-data-schemas.json` does not declare them.
- `ink/*.ink` and `.json` are **stubs**: every knot, gate and tag the data reads is present, and the lines are placeholders. They compile.

## Deviations (please confirm)
1. **`revoke_card c_safehouse_card` (at verdict) added to `onWrongGuilty`**, plus `revoked_card_ids: []` declared. The cloner can copy a card the player holds (`rfid-minigame.js` `cloneFrom 'inventory'`). Without the revoke, a clone made before a wrong call keeps opening the bedroom, and the cost disappears. This is not in §9.3, so the K-C ink agent and the reviewers should know. Validator warning 24, the "start item later revoked" one, is expected.
2. Verdict trigger actions carry `"value": "guilty"`, which DL14 requires. §9.3 lists only `kind`.
3. Novak has no `globalVarOnKO`. The HaX gate reads only `c_out_ded_c_ahmed` and `c_out_ded_c_baptiste`, and an unread `c_out_ded_c_novak` drew a suggestion.
4. Cast sprites: Ahmed `male_spy`, Baptiste `female_telecom`, Novak `female_scientist`. Each has a talk portrait. Baptiste's first name is Claire, as in §9.3.
5. The `exit_phone` confirm uses `confirmLabel: "Call extraction"` and `cancelLabel: "Not yet"`.

## Ink knots each NPC needs (P10-K-C ink)
- **ded_c_ahmed** (witness, charged per §7.2: the first ask is free, then -15 after each answer):
  - `show_kit` grants `#grant_fact:c_ahmed_kit_1` on a `Narrator:` line ("He sets a SAFENET phone on the table."). Charged (atom `ahmed_show`).
  - `gossip` grants `#grant_fact:c_baptiste_travel` ("Baptiste never left the house that week"). Charged.
  - `door` is gated on `c_keycard_revoked` and runs `#unlock_door:c_bedroom`. It is a charged progress ask, and he refuses while wary.
  - `kind_word` runs once (`ded_c_ahmed_kind_given`).
  - `wait_comms`: "[Ask Ahmed to wait in the comms room. He won't be back to help.]" while `!c_comms_locked`. It runs `#set_global:c_waiting_ded_c_ahmed:true` then `#remove_npc`.
  - `leave` and `hub`.
  - Each charged step ends in the `charge` knot (questions counter plus `se_influence`).
  - Tone parity: one guarded line and one warm line.
- **ded_c_baptiste:**
  - `show_kit` grants `c_baptiste_kit_1` on a `Narrator:` line. Not charged (the atom has no witness).
  - `door` (charged, refused while wary).
  - `kind_word`.
  - `wait_comms` (she), setting `c_waiting_ded_c_baptiste`.
  - `leave` and `hub`.
- **ded_c_novak:**
  - `show_kit` grants `c_novak_kit_2` on a `Narrator:` line. The next line, "This is all I carry", is untagged.
  - A sticky `+ [Ask to see her badge]` carrying `#clone_keycard:c_novak_badge`. It is ungated.
  - `wait_comms` (she): first `#give_item:keycard:c_novak_badge_card` ("Leave your badge with me."), then `#set_global:c_waiting_ded_c_novak:true` and `#remove_npc`.
  - `leave` and `hub`.
- **ded_c_handler** (phone, no prefix on his own lines):
  - `start`: the brief, repeating the profile word for word and never giving a number.
  - `hub`: the "X's in there." lines, one per `c_waiting_<id>`.
  - `lock_comms` ("Lock the comms room with whoever is waiting inside", plus "Not yet"; `#set_global:c_comms_locked:true`, then `+ +` "Go on").
  - `release_ahmed`, `release_novak` and `release_baptiste`, as in the §9.3 ink block (two `#set_global` tags, then "Go on").
  - `office_code` ("5183"), with the gate exactly as in the stub: the `c_keycard_revoked` term, plus four terms for each contact.
  - `pull_out`: "Get out" carries `#set_global:c_leaving:true #set_global:c_comms_locked:true #verdict_close`. "Not yet" answers "Then I'll be here when you're ready to go.".
  - Hub re-offer: "About getting out." while `c_pull_out and not c_leaving and not deduction_closed`.
  - `bye`.
- **Release credits lines** are already in the music event ("<Full name> has left the network.", all three). Reword only if parity is kept.
- The dialoguelint `blank-reentry` finding comes up three times (Ahmed, Baptiste and Novak hubs). It is a stub artefact.

## Proof
- **Validator** (`--strict-social --no-graph`): exit 1. Four errors remain, and none of them is a fault in the fixture:
  - **SOCIAL schema:** `onWrongGuilty/0/item` must be an object. The `socialDeductionActions` schema (`scripts/scenario-schema.json:1208`) types `item` as a give_item object, but `remove_item` takes an id string (`apply-actions.js:412`, and §9.3's own `remove_item { item: "c_keycard" }`). The P10-C1 schema owner needs to fix it.
  - **DL12 "anytime needs a closeHint":** `deduction.rb:2800` reads `verdicts.closeHint`, but §4.1, the schema (`scenario-schema.json:1504`) and the board (`deduction-model.js:239`) all put `closeHint` at deduction level. My `closeHint` is at deduction level. The lint has a bug.
  - **DL32, twice:** the release credits lines "Tariq Ahmed has left the network." and "Irena Novak has left the network." are flagged on the word "the" from the clue label "went to the quarry site". The lint is not skipping stopwords. The wording is §9.3's, and T0-C asserts it.
- **Warnings left:**
  - Six engine-wide "unknown field `at`/`cost`" warnings on the deduction lists, plus a matching key-check warning on escalation. §4.1 says those keys are legal there.
  - The `timedConversation` delay is 1500, which §7.8 specifies.
  - `c_comms` has no key (expected) and no graph unlock. `c_office` also has no graph unlock: the code note sits in container contents.
  - The `revoke_card` start-item notice.
- **DL8:** opening rooms `c_lounge` and `c_bedroom`. The opening facts are `c_ahmed_kit_1`, `c_baptiste_kit_1` and `c_baptiste_travel`, with Baptiste's bag left out as a closed container. That leaves 0 decided and 3 open, with no single-room warning. This matches §9.3, so the K-packet rule did not apply.
- **DL6:** every cell is reachable, with nothing that only a KO reaches. The after-wrong-call set has `c_keycard` removed and `c_keycard_revoked`, `c_pull_out` and the other globals set. No DL6 finding. This matches §9.3.
- **Still being built:** DL6 and DL9. DL9 currently prints only the "runs at the verdict under reveal end" warnings, which `_why` silences.
- **Door alignment:** four of four OK.
- **Ink:** all four files compile.

## For the shared files
None needed. The C atoms (ids, rooms, places, charged flags, witnesses) and the six C conformance sets agree with what was built and with DL8 and DL6 as run. If the orchestrator accepts deviation 1 (`revoke_card`), the atoms' `C.stakes.onWrongGuilty` comment list could gain `'revoke_card c_safehouse_card (at verdict)'`. That is optional, because the sim does not model it.

## Open questions
- Confirm `revoke_card` (deviation 1), or put up with the clone loophole.
- The T0-C bridge text mentions a "Garage reader" hint at the badge, but §9.3 says `t_c_badge` holds only the grant. I followed the latter: the cell text starts "Garage reader: …" and arrives with the "Noted" toast.
- Validator bugs for their owners: the schema `item` type (P10-C1), the DL12 `closeHint` location, and DL32 stopwords.
