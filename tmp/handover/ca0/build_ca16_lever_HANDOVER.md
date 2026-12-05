# build_ca16_lever handover (written at ~150k context)

## Done and committed (branch video/ca-trailers-15-01)
- 817217ea1 ca11 R2 fixes A1 (Tomasz line, both ink copies + compiled json) and A2 (e11 defend.json + BRAND_ADDITIONS notes; generator output for ca11_defend unchanged, cmp'd).
- 5391ee119 ca16 R2 fixes A3 (anjali_rao.ink kit_quiet gate, json recompiled, test extended, 3 pass) and A4 (full erb "Keeping your login" split desk/silent).
- ef1d214ac Engine B1: stepAwayBeats `isCheck || variantOf==='brief'`, validator accepts defendOnly, doc comments, tests updated/added (step-away 57 pass, beats 37, validator-awareness 78, holds-beats 16, reread 8). rubocop clean.
- WIP commit (this one): kit set piece ca16_defend_signin (quayholt_insurance.json, Darren react mapping first), episodes.json row (setPiece ca16_defend_signin, stepAway true), e16/defend.json (strings.stepAway + desk/silent/lend panels replacing "If a login is lent"), gen_e8_e17_shells.py (ink_source_lever for e16 twin: gate, lend line, one NEW waiting line "That is the kiosk done. Have a look round the room, then come back to me.").

## Not done
1. Regenerate: G=<scratch>; python3 $AW/gen_e8_e17_shells.py $G ; copy ONLY $G/ca16_insider_risk_defend/{scenario.json.erb,ink/anjali_rao.ink} into scenarios/ca16_insider_risk_defend/ (ca12 and ca15 generator output differs from repo for other agents' reasons; do not copy). Generator output also carries a pre-existing fragment drift ("The message came on Tuesday evening" label); fine, mention it. Compile ink: bin/inklecate -o scenarios/ca16_insider_risk_defend/ink/anjali_rao.json <ink>.
2. Check the twin's Niamh uses scenarios/_office_kit/ink/niamh_doherty_ambient.ink (knot ca16_signin; game_loaded mapping seen). Confirm that ink works with the twin (no hand copy needed) and that Niamh's bark/lines are already voiced (they are the full's).
3. python3 $AW/apply_training_room.py --rebuild-ledger ca16_insider_risk_defend; git status for every touched file (ledger/ca16_insider_risk_defend.json). Mapping order: Niamh 17, Anjali, Darren react index 0 (generated: Darren list is [react, out, done]); run ruby tools/check_mapping_index_drift.rb main (Anjali: check two new mappings land after her five; generated shows 7).
4. Kit tests in $AW: python3 -m unittest test_kit_ledger test_office_kit test_office_kit_caught_verdicts (baseline 191 OK).
5. New twin truth-table test: copy test/js/ca16-anjali-signoff-ink.test.mjs to a twin version (scenarios/ca16_insider_risk_defend/ink/anjali_rao.json), routes of kit_key_caught x choice x caught x quiet x out/done; lender never hears "You kept your sign-in to yourself".
6. Validator + dialoguelint + inklecate on both ca16 scenarios; test/js/social-awareness-fragment-erb-parity E16 case (fails until regenerated; E3 and E11 parity fails and "wave 4" office-kit failures 50/57 pre-exist, not mine; check 50/57 after regen).
7. Live proof on fresh twin games (tools/playtest/new-game.sh; server :3456; copy ca16-lend-proof.mjs / ca11-twin-welcome-shot.mjs; load < 24 check): Look up, Niamh asks, each of lend/desk/silent through to debrief panel and Anjali sign-off; reload while ask held; X on the step-away panel (also on the FULL scenario before Look up/Carry on: does X close the kiosk? still to report for A3); Carry on. Screenshots under tools/playtest/ca0_proofs/out/.
8. Report: spoken lines. NEW/changed: Tomasz sign-off line (scenarios/ca11_misdirected_data), twin Anjali lend line + waiting line (ca16_insider_risk_defend), twin conceptPanels are on-screen text only. Niamh's ask in twin reuses the full's voiced bark/ink.
## Gotchas
- Don't run apply_training_room.py --help (it ran a SKIP pass; harmless). Never commit scripts/__pycache__ or dungeon_graph.*.
- Another agent diagnoses asked_one / kit_ca16_host_said loss on reload: report only. The twin ink relies on kit_ca16_host_said.
