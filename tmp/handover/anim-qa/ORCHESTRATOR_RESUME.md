# Orchestrator resume: animation frame QA (2 Dec 2026)

User asked: audit all 130 walk characters' animations for wrong-facing frames (esp. N/NE/NW showing a face), lanyard/badge on the back, garment colour drift; fix with PixelLab before the quota resets on 3 Dec. They asked me to keep subagent contexts small (fresh sessions).

## Setup
- Worktree `.claude/worktrees/b-anim-qa`, branch `art/anim-qa-2026-12-02` (from main 4439ffcd2). `tmp/pixellab` is a symlink to the main tree's cache.
- Brief: `tmp/handover/anim-qa/BRIEF.md` (all rules). Keys: `batch-N.keys` (6 batches, interleaved). Reports: `batch-N-report.md`, with line 1 as the Resume line.
- Helpers: `align.py` (after AI fixes only, 60px chars), `m.py` montage, `work/`.
- Sonnet general-purpose agents, one per batch, relaunched fresh at each hand-back with "You are batch N, resuming. Read BRIEF + report, continue from Resume line". Hard stop at 25 tool calls.

## Update (later on 2 Dec)
- Batch 7 is new: batch 2's last six keys (owen_gallagher..yasmin_chaudhry), budget 40. Batch 2 now stops after noor_haddad.
- Balance was 546 at the last check. Batch 5 got +40 (cap 290); 3 keys left: sidhu, the_recruiter, vivian_ashby.
- Running when updated: b1 s9 (marisol_quintero..wendell_briggs), b2 s10 (gareth..noor), b3 s8 (male_spy_v2..), b4 s14 (pierce..zainab), b5 s10, b6 s12 (nightshade..voltage), b7 s1.
- To relaunch on hand-back: "You are batch N, resuming. Read BRIEF.md and batch-N-report.md, continue from the Resume line, current rules, heredoc append OK, keep the Resume line listing unchecked keys." If a hand-back says it is still waiting on background work, TaskStop it before starting the next session.
- After a batch says it's complete, verify with: `for k in $(cat batch-N.keys); do grep -q $k batch-N-report.md || echo $k; done` (batch 1 falsely claimed completion).
- Extra residuals: ruth_adeyemi cross-punch N and falls NE/NW, lorna cross-punch NW, female_scientist_v2 falling N f03-04, lord falling NW and cross-punch NW.

## State when first written
- Running: batch 1 (s8: 10 never-checked keys joanne_pell..wendell_briggs), batch 2 (s9, 15 keys left, about 62 gens), batch 3 (s7: len leftovers then lyle_dillard..), batch 4 (s12, from ngozi_adeyemi, 8 left), batch 5 (s9, 6 left, about 40 gens), batch 6 (s11: finish lord, then 10 keys).
- Balance: 647 left at the last check (reset 2026-12-03). Stop AI fixes if under about 150.
- Gens per batch about: b1 66, b2 188/250, b3 62, b4 62, b5 210/250, b6 102.

## Pending user decision (asked, no answer yet)
Atlas rebuilds are blocked: `import --offline --force` refuses on drift because cached exports predate the pose batch (pose_* "missing in rebuild") or the white-fill restore (cliffe_schreuders). The auto-mode classifier denied `--ignore-drift` and even a plain offline import. Options offered: 1 allow `--ignore-drift` when all drift is pose-missing, with a frame diff after; 2 `--adopt` (about 2,400 redundant files); 3 (recommended) fix the pipeline so an online import audits after download, with a test. No rebuilds until the user answers.

## Before commit (to do)
- Check every report for: unviewed sheets, keys missing from the reports, align.py runs after rerolls (should be none; fiona's was undone).
- Strips that had committed overrides and got replaced: len (reviewed in b3 s6), lisa_park falling NW (AI), frank_callahan falling N, kieran (check). Compare against the old atlas.
- Check the farah_qureshi falling N align shifts (up to 9px), camila lead-jab N red specks, and the `tools/pixellab_characters.json` diff (dates only so far).
- Residual list for an optional AI sweep: dani NW punches, delphine cross-punch NW, kieran taking-punch NE, lord cross-punch NW, others marked residual/unfixed.
- Commit on the branch (stage explicit paths), send the hash to AC0. Never commit on main.
- Batch 5 complete except the_recruiter: export cache has only breathing-idle, online import refuses (137 drift frames). Bundled into the rebuild decision. vivian falling NW AI fix viewed: clean.
- Batch 8 (split from batch 1): sofia_marchetti tom_shaw wendell_briggs, budget 30. Batch 1 now ends at sarah_kim (about 62 left of 150, minus batch 8's 30).
- 2 Dec later: balance 429. Batch 9 (split from batch 2): male_security_guard_v2 mei_lin_chow noor_haddad, budget 30. Batch 2 ends at lucia_moreno, cap 270 (hampshire has many face rows).
- Batch 7 cap raised to 70 (ravi_anand leftovers + sarah_mitchell). Batch 10 (terry_mott tomasz yasmin_chaudhry, budget 30) created; launch it at the next hand-back to stay at 7-8 sessions.
- Residuals added: priya_raghavan cross-punch NW f00/f01/f05, falling NW f02-f04, taking-punch NW f02-f03 faces (batch 6 deferred them to cover its last 4 keys).
- pierce falling NE AI fix viewed: teal -> sage, closer to rotation (sage top under black jacket); jacket still missing, acceptable. Cached qa sheet also shows falling E blue jeans and falling NW bright teal top: check after rebuild whether the accepted NW reroll fixed it; E jeans is a residual.
- Batch 1 complete (104/150). An AI fix on priya_s taking-punch NW was denied by the auto-mode classifier; not retried. Residuals: priya_s taking-punch NW, cross-punch NW/N/NE; nilesh taking-punch NW, lead-jab NW; bernie taking-punch N/NW.
- Batch 7 complete. Orchestrator viewed sarah_mitchell cross-punch NW: f01-f03 are now copies of f00 (chain on back gone, but the wind-up motion is frozen). Sweep candidate: AI fix f01-f03 from the ORIGINAL frames ("seen from behind, no necklace or pendant visible on the back"), same for lead-jab NW f00-f01. Batch 9 s2 running (noor_haddad, then mei_lin_chow rerolls).
- Batch 10 complete (11/30). Residuals: tomasz cross-punch NE face (3 takes), lead-jab NW, taking-punch W hair colour; yasmin cross-punch NE. the_architect taking-punch SW/NW floating panels, cross-punch NW glowing eyes on back row (batch 4).
- Sweep started from sweep-report.md (budget 100) at balance 267; running batches b2 b3 b4 b6 b9 hold about 144.
- 2 Dec late: balance 186. Sweep s1 did items 1-5 (60 gens, 10 per AI call). Sweep split into A (items 6-12) and B (13-19), 65 each; batch 2 (lucia) holds about 34.
- Sweep A did 6-11 (60). Balance 35 with batch 2 (lucia) still running: no more launches; leftovers (item 12 pierce E jeans, 14 the_architect panels, 20 yusuf taking-punch NE, dani lead-jab/taking-punch NW unchecked) wait for the next quota cycle. Next: when batch 2 hands back, run pre-commit checks, commit overrides + reports on the branch, then rebuild per the user's choice.
- All batches done (lucia: 5 coat strips fixed; residuals lucia falling NE coat, falling SW / cross-punch SW facing, lead-jab W coat). Balance about 0-35.
- Pre-commit: coverage OK for all batches. characters.json: online imports dropped copied_from on derek_lawson and kevin_park (pipeline bug, note it); restored. Remaining diff = import dates + white_threshold key order. Atlases changed by online import: bernadette_lyons, derek_lawson, ernesto_bautista.
- Comparison of the 17 replaced committed-override strips delegated (writes committed-override-review.md). After it: commit overrides + characters.json + 3 atlases + tmp/handover/anim-qa reports on the branch (explicit paths), send hash to AC0.
- 161c91e68 in BE0 train 484 (full tier). copied_from fix 8927c1c5e sent. Owner rebuild question (options 1-3, default 3) sent to BE0 for its owner form, with pictures in owner-q/. Wait for the answer, then rebuild.
- BE0 chose option 3 (owner can overrule on its form). Conditions: diff every rebuilt atlas vs old, report changes outside fixed strips; if the_recruiter's 137 frames are real hand edits, --adopt before rebuild and tell BE0. Pipeline change delegated (Sonnet). Next: rebuild agents in parallel key groups, then one hash (fix + rebuild) to BE0.
- Pipeline fix 8bbfc644f (online import audits after download; 34 tests OK). Live proof: agent_vector rebuilt online, atlas_diff.py shows only its 2 fixed strips. Serial rebuild of 101 keys running (rebuild_all.sh, resumable via rebuild/<key>.done; results in rebuild/summary.txt and rebuild/<key>.diff).
- T484 landed (main f2c9964c3); 8927c1c5e in T485. Merge main into the branch AFTER the rebuild finishes and is committed (atlas_diff compares to HEAD; a merge mid-run would also touch characters.json under the running imports).
- Rebuild done: 97 atlases f6bf5eafa, main merged bba101457, sent to BE0. the_recruiter clean (stale cache). Blocked: cliffe_schreuders, offduty_agent, kenji_arakawa, len: investigation delegated (drift-blocked-report.md); follow-up hash after.
- 867347353: converter measures feet from export frames (.png.orig) not overrides; offduty_agent, kenji_arakawa, len rebuilt clean. Sent to BE0. cliffe_schreuders held: evidence owner-q/cliffe_schreuders_before_after.png; options a/b/c sent (rec b: falling N only, revert cross-punch N to committed override). Rebuild cliffe only on the owner's answer. Next quota cycle residuals: sweep-report items 12, 14, 20; lucia falling NE/SW, cross-punch SW, lead-jab W; dani NW lead-jab/taking-punch; priya_s taking-punch NW (classifier refused).
- T486 landed: main 0a75e1b69 (100 atlases + tool fixes, full green). Only cliffe_schreuders open (owner form a/b/c, BE0 relays). Merge main before any new work on this branch.
- OWNER ANSWER (via BE0, record tmp/handover/ac0/OWNER_ANSWERS_2026-12-02.md): rebuild route default (done). cliffe_schreuders: falling N fix only; cross-punch N stays as in game now. Owner note: cross-punch north should show his back, not his T-shirt front -> investigate mapping/mislabel; fix only if cheap and no new PixelLab custom animation; if it needs regeneration, report to BE0, don't generate.
- Account switch pending: artifact pages from the old account stop working; this note + reports in tmp/handover/anim-qa are the record.
- 7e5a3221d: cliffe_schreuders falling N only, cross-punch N restored to the in-game overrides (from 83d83410f); online rebuild, atlas_diff = falling N only. Merged main (4e6601771) first.
- cross-punch N investigation: not a mapping/mislabel. The committed N overrides are identical to PixelLab's export north strip, and PixelLab generated that strip turned three-quarters to camera (face, glasses, jacket front). No direction in the export has back-view punch frames to remap (NE/NW are side profiles, S is front). Fix needs generation: after the reset, `fix cliffe_schreuders cross-punch north 0-5 --use ai` ("seen from behind: back of head and brown jacket, no face or glasses") about 10 gens, or rerolls at 1 gen/take; owner's yes required (owner sprite). Evidence: owner-q/cliffe_crosspunch_all_directions.png.
- T494 landed: main 7cd8c6a31 with the cliffe falling-N fix. Cross-punch N rerolls: BE0 asked the owner; DON'T generate until BE0 relays a yes (CA0 holds 4 gens in reserve until the reset). Merge main before any new work.
- Cross-punch N: 4 rerolls (t05-t08), t08 back view accepted; atlas_diff 1 strip; evidence owner-q/cliffe_crosspunch_8dir_before_after.png and cliffe_crosspunch_north_all_takes.png. Committed c3a128473.
- T505 landed and pushed: main = origin/main = 20c92caf2 with the cliffe cross-punch N back view. Animation QA complete apart from the post-reset residual list above.

## Sweep 2 (3 Dec): owner said anim_sweep = all, cap 250 gens (via BE0); send a hash per group as it goes green
- Merged main 54763fd82 first. Balance 9779 (new cycle), but the cap is 250.
- sweep2/BRIEF2.md + group-1..6.md (budgets 40,40,40,40,40,30; 20 reserve). Six Sonnet agents launched in parallel; relaunch on hand-back with the same prompt (they resume from group-N-report.md line 1).
- When a group is complete: `sweep2/rebuild2.sh N <keys>` (serial: never two rebuilds at once, manifest writes), check rebuild-gN/*.diff (only EXPECTED strips), view the fixed strips, commit explicit paths (overrides, atlases png+json, characters.json, sweep2 reports), send the hash to BE0.
- priya_s taking-punch NW stays open (classifier refusal).
- Budgets after first hand-backs: G1 40 (resumed), G2 24 done, G3 40 done (item 6 moved to G7), G4 4 + 2 (my tomasz_wisniewski rerolls, none accepted) done, G5 40 (resumed), G6 raised to 40 (resumed), G7 30 (new: tomasz_wisniewski lead-jab NW AI fix, dani taking-punch NW, lucia lead-jab NW coat, nilesh item 6). Total 220 + 30 reserve.
- Group 4 had copied f01 over f00/f02 of tomasz_wisniewski lead-jab NW (3-frame strip all identical = frozen motion): moved to tmp/delete/sweep2/, export re-downloaded (atlas 0 diffs), handed to G7.
- Hash 1: 33a0e5465 (priya_s, bernie_nwosu, tomasz) sent to BE0. strips.py <out> key:strip... makes atlas montages.
- Still to rebuild per group: G1 pierce yusuf_demir the_architect; G2+G7 lucia_moreno dani_okonkwo nilesh_solanki tomasz_wisniewski; G5 thomas_park mei_lin_chow sarah_mitchell ravi_anand ruth_halloran agent_vector; G6 delphine_arvanitis halina_kowalczyk lorna_easton amy_clarke female_security_guard_v2.
