# ca19 A+B build: handover (stopped at the context limit, train A engine and content in, untested beyond node spot checks)

Worktree b-ca-ca19d, branch design/ca19-attacker. Scratch content script: SCR/ca19ab/content.py (beats, montage, strings; rerunnable pieces already applied).

## Done (committed in the WIP commit)
- Engine: `consequence-sandbox.js` reveal mode (Check, chip, why, Better via `{label}` token, tally, finished on last Check, test state phase/mark/better); `episode-model.js` (mark/why in mistakeBeats, revealOn, sandboxMarksOf, sandboxTallyOf, sandboxRecap.right = approved); `debrief-view.js` tally line (reads strings.sandboxTallyLine else strings.sandbox.tally: one source for m1); `episode-runner-minigame.js` passes sandboxTally; CSS chip block.
- Validator (`awareness.rb` mistake_checks reveal rules), schema (reveal, mark, why, sandbox keys, sandboxTallyLine), parity allow-list.
- Content: five beats + montage (M1 fixed: move_to_drive "copied every night, whatever happened to a laptop"; m5 fixed: "the next morning"), strings.sandbox, brief x3 (FULL scenario_brief, FULL strings.brief, defend.json strings.brief), flipHeading "Where they led", defendIntro, chips, teamBadge, concept panel P2 and cost sentence, stepAway copy (names the button; says "Someone may want a word", NOT Darren: the office-kit test forbids ambient first names in social). Edited in FULL, defend.json, full_only.json, and TWIN (chips, teamBadge, flipHeading, cost sentence only; TWIN brief is the defendOnly one, untouched).
- Validator strict-social on FULL: 0 errors. Node: sandbox, dark-skin css, parity, rule-of-thumb, step-away-copy, office-kit tests pass.

## Not done
Train A: new node tests (reveal sandbox cases in social-episode-sandbox.test.mjs; model marks/tally; debrief tally; new test/js/validator-social-sandbox-reveal.test.mjs; css chip case); validator on TWIN; Rails tests; bin/test-js full; docs/video/takes_ca19.md + t03 scripts (Check/Next); live proof 1-5 incl. restart_now+move_to_drive mixed run; commit regenerated ca19 graphs (FULL graph .md changed; restore others).
Train B entire: kit set piece (quayholt_insurance.json, ledger), timers (t_there 12000, t_tail, done/done_out), mappings appended in order bark twin FIRST then asked (m8: drop "copy of ca05" claim), retire index 2 per merrin_sallow shape, PC variants use {condition, value}; ink darren_price_ambient + anjali_rao (lines 8 `tonight` reword: "You got Darren's restart sorted today. That's one more laptop that won't have the hole by tomorrow."; line 10: "...and that delay is what cost claims work that afternoon."); scripts/ink_runtime_check/missions.json Darren entry (m7); step-away: Niamh walk timing + live proof 4 assertion (m4), note that reload mid-walk loses her bark; office-kit test pins at :1045, :1071, :1140, :1145; npc-dialog-review then TTS (ca19 only, tts:wasted, prune to tmp/delete); merge main; full suite list in brief.

## Gotchas
- I ran a path-less `git reset -q` once after a `git add` (unstaged only, nothing lost). Don't repeat.
- Full-suite proof hash not yet recorded; no live proofs run; no server started.
