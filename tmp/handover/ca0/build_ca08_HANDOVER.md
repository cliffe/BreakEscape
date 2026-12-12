# ca08 build handover (written at ~150k tokens, 27 Nov)

## Done
- `public/break_escape/js/minigames/takeover-clock/takeover-clock-model.js`: the pure rules of the hour (createHour, offered, pick, summarise, ranLength) and of the replay (replay(state, 'tell'|'password'|'let') -> {entries, events, tally, desk}), noWorse, sameTally, enumerate.
- Verified by `tmp/handover/ca0/ca08_enum_check.mjs` (run with node): 545 pick sequences, 230 ran the length, 52 with the anchor at 15:52, 70 with no pip, 240 password replays where the stranger gets back in, 191 runs where all three show the same actions, noWorse(tell, others) holds on every run (0 violations), 0 tied tallies. These match the plan's figures. The plan's "442 runs of completed actions" = runs with no cut-off pick: not yet checked, count it (expect 442).

## Not done (in this order)
1. Scene `takeover-clock-minigame.js` (extends SocialOverlayScene, `static framed = true`, X/Esc = finished:false and writes nothing; phases hour -> end screen (count, Go again / Take Hana's seat) -> seat (opening "What Hana did" replay, 3 buttons, Continue after any press). Continue writes `kit_ca08_hour_landed` (true/false, both written, via params.landedGlobal) and `kit_ca08_response` (first press after the opening replay) with writeGlobal(...,{openChat:false}), then window.stateSync?.sync?.(), then close with finished:true. All text from play.params with textContent. CSS file public/break_escape/css/takeover-clock-minigame.css plus a link line in app/views/break_escape/games/show.html.erb (beside password-guesser line 101). Register in minigames/index.js (one line, 'takeover-clock'), add files to every JS test harness copy list that imports index.js.
2. Unit tests test/js/takeover-clock-model.test.mjs (545/442/230/212, rules 1-7, anchor, replay guarantees, zero ties) and a scene test (X at each of four part-way points writes nothing; Continue writes both globals).
3. Scenario `scenarios/ca08_after_the_click/scenario.json.erb`: plan section 8 (stages brief play flip defend debrief, play block with params, strings.stages.play, flipHeading, flipPlay.landed/.missed, stepLabels, stepAways list, people Hana, objectives, globals kit_ca08_hour_landed/kit_ca08_response/kit_ca08_reported, remove osint/write/attack/mailClient/phish globals and every "authorised exercise"/"red team" phrase, durationTargetMin 12). Ink `ink/anjali_rao.ink`: brief hub + rehearsal knot (plan 5b). mission.json description. Fragments awareness/e8/attack.json, defend.json, full_only.json. New eventMappings LAST; run tools/check_mapping_index_drift.rb main.
4. Finding fixes:
   - Over-reporting: give the genuine items (e8_colleague_slip, e8_maintenance) `truth.verdictPoints {report:30}` (Verify stays full), edit the brief and whyFine lines that say "never marked down" in BOTH the full set and awareness/e8/defend.json (parity test social-awareness-fragment-erb-parity). Maybe add a third genuine item.
   - Twin same items/order: add a second set `e8_used_account_b` to defend.json (Hana's inbox after the click: client reply, new-sign-in-method notice, reset confirmation, colleague asking about a mail "from you", plus 2 different genuine decoys, different order), point the twin generator config (gen_e8_e17_shells.py line ~577 defend_set) at it, regenerate into a scratch folder, copy in. Twin brief/wording changes per plan section 2.
   - Compose dead end: moot, the osint/write/mail stages are removed from the full episode and the twin has no attacker half. Report as moot.
5. Validator + ink compile (bin/inklecate), mXX routes/dialoguelint, rubocop; live proof on :3456 (display :147) with reload per plan section 8 (three sittings); full JS tests.

## Gotchas
- Shared files (index.js, harness lists, schema, awareness.rb, show.html.erb): check `git diff <file>` for others' hunks before staging.
- No TTS or art. Hana has no headshot: use a CSS initials badge until the owner gives art.
- New spoken lines (Anjali only): see plan section 9 (about 15), none written yet.

## Commits
Model + this note + check script: see report hash.
