# ca08 wiring handover (27 Nov, ~150k)

## Done (committed by explicit path)
- scenarios/ca08_after_the_click/scenario.json.erb: play stage (takeover-clock, landedGlobal kit_ca08_hour_landed, params from fixture + plan wording, responseGlobal kit_ca08_response, hana.avatar irina_volkova_headshot), stages brief play flip defend debrief, stepAways (say_it after play, found_stick after defend), strings (flipPlay, worldBeat*, stages.play), Hana people entry with avatar, objectives first_hour_aim (watch_first_hour, say_it_to_anjali), old osint/write/mail/phishTargets/attack removed, "authorised exercise"/"red team" phrases gone.
- Anjali eventMappings: slot 0 kept as the dead phish_takeover_victim_attempts pattern (global still declared) so tools/check_mapping_index_drift.rb passes; new mappings appended last (response -> watch_first_hour, episode_world_beat -> rehearsal knot, reported -> say_it_to_anjali).
- ink/anjali_rao.ink + .json: brief hub (4), rehearsal knot (10), return bark (1). inklecate clean, dialoguelint clean.
- mission.json description and 12 min; fragments e8/defend.json, full_only.json, attack.json (retired); twin regenerated into scratchpad gen8, only ca08 twin copied in (scopeNote, brief, mondayCard).
- Validator 0 errors on both; parity test 20/20; drift check 0 failures.

## Not done
1. Engine fix: debrief-view.js ~line 83 report verdict text; labels.reportScoredLess (schema + triage.rb non-blank check + tests); unit test; bin/rubocop on triage.rb. Other agents have uncommitted hunks in debrief-view.js, scenario-schema.json, triage.rb: stage only own hunks (HEAD + change, git apply --cached).
2. Tests: social-*.test.mjs, *triage*.test.mjs, takeover-clock-*.test.mjs.
3. Live proof on :3456 display :147 (fresh game of ca08_after_the_click via tools/playtest/new-game.sh): play stage opens with Hana headshot; quiet hour (read,rule,copy,reply,reset,phone) then Continue writes both globals; Anjali line for the outcome; reload holds; over-report genuine item in inbox shows new debrief sentence. Screenshots to tmp/handover/ca0/ca08_wiring_proof/. Check long action labels fit the scene.
4. Rehearsal kiosk beat: confirm Look up opens the person-chat on `rehearsal` and resumeOnDone returns to kiosk.

## New or changed spoken lines (Anjali; none voiced)
Brief hub x4, rehearsal x10, return bark x1, all in ink/anjali_rao.ink. Darren's ca08_react (02c4116d8) also new.
