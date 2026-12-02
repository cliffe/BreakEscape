# P10-K-B data: fixture B, "Night shift" (data checkpoint)

Commit `3573141b4` (`scenarios/test_social_deduction_b/`). Built from §4.9 and §9.1, starting from the clean
validator fixture `test/js/fixtures/social_deduction/good/scenario.json` (which already is B's data) and the
real-game details below. The old sidecar draft (`sidecar/drafts/B/`) predates §9.1's current shape (log filter,
DHCP printout, no `place`), so only its CHECK_REPORT notes were used, not its JSON.

## What was built

- `mission.json`: display name "Test: social deduction B, night shift", description ending "Not a mission.",
  `difficulty_level` 1, `scoring` "completion", `secgen_scenario` null, `collection` "testing".
- `scenario.json.erb`: §4.9's `social` block word for word, with each trigger route's `place`; the four triggers
  of §9.1; declared globals as §4.9 lists them (the same set as `good/`); one aim "Night shift"
  (`missionConclusion`, `concludeRequires: {}`, success `conclusionScreen` "Case closed"), tasks `b_case_solved`
  and `b_case_closed`; `disableAttacks: true`; start phone with `npcIds: ["ded_b_security_manager"]`.
- Rooms (all 10x10, stacked north; `check_door_alignment.py`: both pairs OK):
  `b_office` (room_office, start) → `b_kitchen` (room_break) → `b_server` (room_servers, PIN 4417).
  - `b_office`: board `b_board` (`case-file`, `minigameData.mode: "deduction"`, at 2,7); `hr_cabinet` (safe,
    PIN 7310) holding `hr_summary` (notes, `revealsFacts` the four grievance cells); Okoro, Haddad; Nair (phone).
  - `b_kitchen`: Tomás, Lindqvist (holds `b_overtime_complaint`), Morgan.
  - `b_server`: `badge_log_terminal` (workstation; `triggerOnInteract` hint + `set_global b_badge_log_done`),
    `b_device_list` (`forensic_data_platform`, `reviewedVar` `b_device_list_reviewed`, `confirmedVar`
    `b_device_list_marked`, no `triggerOnInteract`).
- Cast sprites (placeholders already in assets, ages 34 to 63): Okoro `adaeze_okafor`, Haddad `noor_haddad`,
  Lindqvist `wendell_briggs`, Morgan `gwen_pritchard`, Tomás `ernesto_bautista`; Nair's avatar
  `priya_raghavan_headshot.png`. Each person has `spriteTalk` and `spriteVisemes`. No `voice` on anyone yet.
- Nair: phone NPC, phone-chat only (no `voiced`, no `ring`), `timedConversation` as §7.8 says
  (`delay` 1500, `waitForEvent` "game_loaded", `skipIfGlobal`/`setGlobalOnStart` `b_briefed`).
- Top-level `narrator` (voice record, `skipTextValidation`) because Tomás's tells are `Narrator:` lines.
  `show_scenario_brief: "once"` (the brief carries the profile and `briefText`; the validator asks for it with
  a `game_loaded` opening).
- Ink: the `good/` stubs copied unchanged and compiled into `ink/*.json` so the validator resolves every
  `storyPath`, knot and tag. They are stubs, not the stories.

## Ink each story needs (for P10-K-B ink)

All stories in `scenarios/test_social_deduction_b/ink/`, compiled to `.json` beside them. Hub convention
(no bare `-> END` exits; reply plus `#exit_conversation`).

| Story | Must have | Must grant / set |
|---|---|---|
| `ded_b_tomas` | `start` → hub; topics unhappy, gadgets, alarm (progress, `+ {not b_heard_alarm}`, no wary branch), pay; kind word guarded by `ded_b_tomas_kind_given`; "Leave it there"; the wary branch and the tell (§9.1, §7.2 words); `EXTERNAL se_influence` with fallback; VARs for `ded_b_tomas_influence/_questions/_wary/_reported/_kind_given`, `b_heard_alarm`, the three `se_intel_*` it hides topics on. No `ded_b_tomas_latched` VAR | `#grant_fact:b_okoro_grievance`, `#grant_fact:b_okoro_device`, `#grant_fact:b_lindqvist_grievance` (answer before cost); `#set_global:b_heard_alarm:true`; `se_influence(-15,…)` on every charged question but the first, `+20` once for the kind word |
| `ded_b_lindqvist` | pay topic; `{b_heard_alarm}`-gated "Tomás heard the server room alarm last night. What happened?"; the alarm answer (§9.1 "Lindqvist") | `#give_item:notes` (he holds one notes item, `b_overtime_complaint`); the code 4417 in plain text on the gated branch. No `#grant_fact` (the gift's trigger grants) |
| `ded_b_security_manager` (Nair, phone) | `start` with `{deduction_closed}` branch at top; ungated "HR's cabinet code is 7310"; profile and "message me when you're ready to report"; report hub: one choice per suspect `#verdict:report:<id>`, each then a one-choice "Go on" beat; "That's everyone" → warned step with "Not yet" sibling and `#verdict_close` on "Yes, send it"; after close only "The report has gone up. Thanks for tonight." | `#verdict:report:ded_b_okoro|lindqvist|haddad|morgan`, `#verdict_close`. Phone lines take no `Priya Nair:` prefix (dialoguelint `phone-self-prefix`, 4 WARNs in the stub) |
| `ded_b_okoro`, `ded_b_haddad`, `ded_b_morgan` | one topic each (§9.1 "Other content"), no tags | nothing |

Stub dialoguelint WARNs the ink half clears: 4 × `phone-self-prefix` (Nair), 1 × `exit-no-reply`
(`ded_b_lindqvist.ink:10`, "Thanks." with no reply).

## Proof

- `RBENV_VERSION=2.7.8 ruby scripts/validate_scenario.rb scenarios/test_social_deduction_b/scenario.json.erb --strict-social`:
  exit 1. **No SOCIAL or DL finding of any kind** (DL1 to DL33, including DL6, DL8 and DL9, all quiet), so DL8
  and DL6 match §9's hand check and no clue moved. Remaining:
  1. ❌ `cracking: fact b_lindqvist_grievance is awarded by an item or flag reward and also by a grant_fact
     action at /triggers/2/actions/0 …` (`scripts/validate_cracking.rb:259-266`, R2-4). **A false positive in
     a case:** the server earns a cell through any declared open route (`deduction_claim_ok?`,
     `app/models/break_escape/deduction_case.rb:919-938`; `t_b_complaint_copy` is a declared `trigger` route
     whose room `b_kitchen` is inferred from Lindqvist's `#give_item`), so the second path is not dead. The lint
     only catches `grant_fact`, so `t_b_hr_summary`'s `grant_facts` of the same four cells is not flagged. Not
     from DL6 or DL9. Fix belongs to the validator owner (see below); data left as §9.1 says.
  2. ⚠ `timedConversation delay is 1500 - opening cutscenes typically use delay: 0`: kept, §7.8 names 1500.
  3. Dialogue lint (advisory): the 5 stub WARNs above.
  4. Generic suggestions only (VM, music, lock variety, hostiles, patrols, timedMessages).
- Door alignment: `python3 scripts/check_door_alignment.py …`: `b_kitchen south->b_office OK`, `b_kitchen
  north->b_server OK`; validator "Room layout geometry OK", "Door alignment OK", schema passed.

## For the shared files

**`conformance.json` and `atoms.js`:** no change. B's cells, clues, routes, rooms and atoms are exactly as
`atoms.js` B and the 17 "B …" conformance cases have them (DL8 and DL6 matched the hand check).

**Mirror into `test/js/fixtures/social_deduction/good/scenario.json`** (data only; then `final_call/` and
`layout/` where they carry the same records), and re-run `validator-social-deduction`:
1. Board: move `"mode": "deduction"` from the object's top level into `"minigameData": { "mode": "deduction" }`.
   The game reads only `minigameData.mode` (`public/break_escape/js/systems/minigame-starters.js:1236-1240`);
   the validator reads both (`scripts/validate_social/deduction.rb:203`), so the fixture stays clean.
   Board `position` `{ "x": 2, "y": 7 }`.
2. Nair `timedConversation`: `{ "delay": 1500, "targetKnot": "start", "waitForEvent": "game_loaded",
   "skipIfGlobal": "b_briefed", "setGlobalOnStart": "b_briefed" }` (§7.8); add `"avatar":
   "assets/characters/priya_raghavan_headshot.png"` after `npcType`.
3. `b_kitchen` `"type": "room_break"`; `door_sign` "Night office", "Kitchen", "Server room".
4. Top level: `"show_scenario_brief": "once"`, `"startPosition": {"x":5,"y":7}`, `"player": {"id":"player",
   "displayName":"Agent","spriteSheet":"female_hacker_hood_v2"}`, `"narrator": {"id":"narrator",
   "skipTextValidation":true,"voice":{"name":"Algenib","style":"Calm British narrator, quietly observant, a
   night-shift office.","language":"en-GB"}}`.
5. Objective: `"description": "Find out who on the night shift fits the profile, then send Priya Nair the shift
   report."`, `"concludeRequires": {}`.
6. Optional (cosmetic): sprite ids, `spriteTalk`/`spriteVisemes` and NPC positions as in the scenario.

**For the validator owner (`scripts/validate_cracking.rb` R2-4):** skip a fact that is a deduction cell when
`social.deduction` is present, e.g. in the loop at `:259`:
`next if json_data.dig('social','deduction').is_a?(Hash) && json_data.dig('social','intelFacts', fid, 'deduction').is_a?(Hash)`,
with a test case on fixture B. Until then fixture B's `--strict-social` exits 1 on this one error.

## Open questions

- Should B carry `voice` records for the five person NPCs now (TTS later), or leave voices to a later pass?
- The tell in Tomás's story relies on `ded_b_tomas_wary` landing in the same tick as `se_influence` (§9.1):
  the browser check is still owed (the ink half or T0-B).
- Objects other than the board have no `position`; the engine places them from the room's item pool. A live
  look (T0-B) should confirm the cabinet and the two server terminals land somewhere reachable.
