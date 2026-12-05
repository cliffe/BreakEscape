# Review: fix/ca-fictional-copy (b10b2b50c..HEAD)

Reviewer: Sonnet 5.5. Scope: 5 branch commits (186 files, 515 lines in, 515 out). Every changed line was read as a word-level diff (unique before/after contexts, 400-odd), not sampled.

## Verdict

No Major findings. Two minor defects, both trivial and fixed in a separate commit (1fcc7760c). One owner decision left over (voiced ink, below).

## Findings

Minor (fixed in 1fcc7760c):
1. scenarios/ca09_passwords_defend/mission.json:3 and gen_e8_e17_shells.py (ca09 defend `desc`): "Your own account at Tarrowby Logistics, is under attack" had a stray comma left by removing ", a fictional haulier,". Now "Tarrowby Logistics is under attack". Generator and mission.json agree again.
2. gen_e8_e17_shells.py:932 and awareness/e16/defend.json (brief): "training exercise at Quayholt Insurance, during a leaver's last week" kept a comma the built ca16_insider_risk_defend scenario does not have ("Insurance during"). Generator output did not match the scenario. Comma removed in both sources; the generator now reproduces ca16_insider_risk_defend scenario.json.erb and mission.json byte for byte.

No finding on the rest. Checks done:

- Grammar: all removals leave "X, <next>" or "X. <Next>" correctly. Sentences removed whole ("Quayholt Insurance is a fictional company. ...", "Carrholme Services is a fictional firm. ...") leave a capitalised start. ca03 and e3 "Quayholt Insurance is a fictional company, and Gordon McLeish, one of its claims managers, is away" became "Gordon McLeish, one of Quayholt Insurance's claims managers, is away" and "One of Quayholt Insurance's claims managers is away" (ca03 scenario_brief): both read fine. e6 "a fictional haulier in West Yorkshire" -> "Tarrowby Logistics in West Yorkshire": fine. No doubled spaces, no "a" before a vowel, no ", ," found (regex sweep over all added lines).
- ca13/ca16 wording: "an authorised exercise" -> "a training exercise" (article changed correctly everywhere), "Authorised exercise" -> "Training exercise", "red team"/"red-team" -> "play the attacker"/"the attacker half". ca13 email subject/body (scenario ca13, Gwen's kiosk mail) reads fine. ca12 still says "play the red team" (out of scope by the decision).
- Changed keys: only scenario_brief, scopeNote, brief, description, desc, company(_line), subject, body (the one ca13 mail), _client (lab_social_engineering), _about/_note-type author notes in planning fragments. Nothing else.
- Voiced fields: no ink, no bark/chatter/timedMessages line, no tts_cache file touched. The only changed "body"/"subject" is a written email.
- Fixtures: office-kit pins: 57 entries changed, all for edited ca_annual/ca_pre/ca_post files; every pin matches the current file hash. validator_and_graph.json: 12 values, all ca03, ca12, ca20, ca20_defend (all edited). The three ops_unchanged goldens (ca20, ca20_defend, mfa_bootstrap_ca03) hold only the text change. No entry changed for an unedited file. Ran node test/js/ops-unchanged-validator.test.mjs (17 pass) and test/js/social-awareness-office-kit.test.mjs (90 pass).
- Note (not a defect): lab_social_engineering was edited but its entry in validator_and_graph.json was not re-recorded; the test passes, because the scenario's validator lines and graph JSON are unchanged (the scopeNote is not in either). Its recorded sourceHash (folder hash) is already stale on base too.
- Generators: ran all 8 touched generators into a scratch out dir (the scripts require an out_dir). 94 of 98 generated scenario.json.erb/mission.json files are byte-identical to scenarios/. The 4 differences: ca12_visitor_tailgater_defend (JSON layout of one `kind` only), ca15_shadow_it_defend (scenario hand-edited after generation: different wording of brief/description/defendIntro, three files; existed before this branch, nothing to do with the removal), ca16 defend (finding 2, fixed). Fragments (e*/defend.json, attack.json, checks_v2): all 88 changed brief/scopeNote/desc/subject/body strings appear verbatim in the built scenarios except: e16 (finding 2, fixed), e7 scopeNote ("voice of a fictional chief executive" vs scenario "name of"; existed before), checks_v2 scopeNote (fragment adds a descriptive tail the scenario never had; existed before).

## Leftovers (grep "fictional", "authorised exercise", "red team")

Player-facing, should the owner want them gone:
- scenarios/ca_annual_2027_defend/scenario.json.erb:4 and :355, mission.json:3: "from three fictional companies". Not an appositive; says the same thing. Suggest "from three companies" (owner decision; pin and goldens would need re-recording).
- scenarios/ca07_voice_ceo/scenario.json.erb:361 (scopeNote): "a fictional chief executive ... No real person's voice is used". Meaningful (voice safety), keep.
- Voiced ink, untouched on purpose (TTS clips exist):
  - scenarios/ca13_ai_assistant/ink/gwen_pritchard.ink:73 "First, red team: write a supplier brief ..." (tts_cache/ca13_ai_assistant/7234bec516c10cf8bafb916df86c3c79.json). Inside decision 2's scope, so it needs a re-voice yes: "First, the attacker:" would match. Same text in awareness/e13/ink/gwen_pritchard.ink:47.
  - scenarios/ca14_social_media/ink/julian_sallow.ink:54 "Everyone here is fictional, and nothing you do leaves this room." (tts_cache/ca14_social_media/ddb22a141caa7239d238d409fbfe3a5e.json). Not an appositive; owner decides.
  - ca01 adaeze_okafor.ink and ca02 fatima_begum.ink: "as the red team" (voiced; not ca13/ca16, so correct to leave).
- ca12_visitor_tailgater mission.json: "you first play the red team" (outside ca13/ca16; correct).

Author notes only (not player-facing): ca13 gwen_pritchard.ink:5 comment "red-team half"; planning_notes e13/attack.json _note, e13/full_only.json, e7/*.json and e19, e11, e3 `_about` notes ("everyone in it are fictional"), playtest and review markdown, BRAND_ADDITIONS.md; lab_social_engineering playtests/*.jsonl and *_REVIEW*.md/PLAN.md; test/js/fixtures/social_*/ and test/fixtures/files/ops_unchanged/core_demo_ops_*.json (separate test data with "a fictional" in them, not CA scenarios).

Stale generated files: scenarios/*/dungeon_graph.html (and some .md) of the CA scenarios still carry the old "a fictional ..." text (for example ca03, ca12, ca20, all ca_pre/post). They are tracked, regenerated by the validator, and not compared by tests. Regenerate when convenient; not player-facing.

test_ca_flip_by_global: "Authorised exercise at fictional Brightwell Foods" -> "Authorised exercise at Brightwell Foods" (7 places): fine.
