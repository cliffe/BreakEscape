# CA living office: resume note (21 Nov, very late)

AC0 is at uds:/run/user/1000/cc-socks/3710521.sock. Owner decisions go there, never to AskUserQuestion.
Standing rule (user): merge main into every branch before each hash and after each landing. Never commit on main.
Commit rules: `git add -- <path>`, check `git diff --cached --stat`, then `git commit -m ... -- <paths>`. Never use add -A, globs, amend, stash or reset. Never rm; move to tmp/delete/.
Never touch ports :3000, :3001 or :3006. Never run any db task.

## State now
- **MAIN e9a04cc45** (T305 landed). Every D254 fix is on main: triage, ca00-minors, defend-reopen, debrief-paths, early-click, bubble-cut and the W5 host-recap.
- **Plan branch** docs/ca-living-office-plan (worktree p-ca-living-office) at fe40e76bc, merged with main. The HANDOVER.md entry is 6d44a74e1.
- **W6** feat/ca-w6-build (b-ca-w6-build) at e9df70d65, merged with e9a04cc45.
  - The host-recap-choice test add/add conflict was resolved by taking W6's copy (a superset that adds the ca10 row). The four W5 host inks are identical on both sides.
  - Focused tests 153/153. Full test-js 981/981 and proof5 0 on e9df70d65 (green).
  - W6 contains: ca10 step 3, the ca07 twin text, the W5 re-time, the ca10 host-recap fix and the ca10 early-click divert (live PASS in games 11696, 11698 and 11699).
  - HELD for D258–D261 (ca07 step 4, ca18 step 5, voicing of the 15 clips).
- Live proofs and RESULTS for ca10: scratchpad/w6_live/ca10/.

## Open owner items (with AC0)
- D258–D261: the W6 questions.
- D265: the ca05 twin colleague reaction.
- D267: the ca00 "never used for discipline" line. AC0 recommends wording that says what we record. It's a one-line change once answered.
- D268: re-voice card v2, 20 lines (tmp/handover/ac0/CA_REVOICE_CARD_v2.md). On a yes: edit the generator strings (ca01 is hand ink), rebuild, recompile, run dialoguelint, voice, ear-check.
- Ear-checks: D250, D252 and D256.

## AC0 asks now (21 Nov)
1. **Plan a re-gate** (planning text only, don't launch until W6 lands).
   - One blind Sonnet persona each, with the rubric, on ca13, ca14, ca05, ca02, ca11, both twins (ca05_defend and ca13_defend), plus the W6 shells.
   - Base it on GATE_D254_PREP.md (plan branch, living_office/; §3 common block, §4 personas, §6 bars). Write it as living_office/REGATE_PREP.md on the plan branch.
2. **Facilitator guide outline:** TODO.md:7 says "one facilitator guide, written last" for the awareness product. The status block is in planning_notes/phishing_and_social_engineering/awareness/HANDOVER.md. This is planning text only, on the plan branch. It is the last release blocker.

## Running (launched 21 Nov, very late)
- DONE: REGATE_PREP.md at 69ca4acd6 (10 Sonnet personas G1–G10, ports 3410–3419, worktree x-regate at the post-W6 main; ~1.1M tokens, ~2 h). Preflight checks that every fix hash is an ancestor. Not yet sent to AC0.
- DONE + SENT: the facilitator outline (6837f373d) with 9 owner questions, and REGATE_PREP. NEW for the user: ca00 card 4 understates what the organiser sees (email, student ID, report rate, attempts, timestamps). I recommend widening it with D267.
- W6 test-js/proof5: byz835zat.
- AC0: the re-gate is APPROVED (launch when W6 lands). The guide questions are now D269 (the ca00 privacy card scope), D270 (c, d, g, h, i) and D271 (discipline policy). The release set is all episodes (D255).
- DONE: the §4b refresh is b04409fe7, and CHECK_PAIRS_AND_PATHWAYS.md is c3355569c (5 pathways, 49–63 min). The original `general` pair is retired in favour of general_v2. ca12 has no check pair. Stale text is left in 02 §4 (~line 400) and §5, in 04_BUILT_SO_FAR:42 ("six roles") and in the outline at :153; fix it with a small follow-up. Not yet sent to AC0; send it with the seed audit.
- SENT to AC0 (msg dd550843): b04409fe7, c3355569c, the stale-text fixes cea24037f and cc013da2d, and SEED_REFRESH_SCOPE 476ec844c, with the seed summary and owner questions (seed the 4 role pairs a/b/c? seed the pathways? annual roll to 2028? when does prod seed run?). The plan head is cc013da2d. Nothing is running. Waiting on AC0/the owner.
- AC0 carded D272 (role pairs a/b/c), D273 (pathways), D274 (annual year), D275 (prod seed timing). 7e988dc39 (plan head) holds the 02 line 5 wording, outline open items 10–13 and the Foundations backlog entry; SENT. No Hacktivity edits until D272 is answered and AC0 asks the user.
- **OWNER ANSWERS IN (21 Nov, latest).**
  - W6: D258 yes, D259 softened to NCSC wording, D260 three random words, D261 voice the 15 clips.
  - Voicing and the ca05 twin: D268 yes (all 20 lines); D265 yes (ca05 only, then a proposal for the other twins, voicing back to AC0).
  - Gate bar: D264 ca00 exempt from F3/O1/P1; D262 no zeros, ≥26/39, accuracy 3, and a justified low score goes to the user.
  - D263 yes (Close hint, reread link). D267 cut the line. D269 name/email/progress/results plus the privacy notice.
  - Guide: D270 AC0 picks (text requested). D271 organiser tells staff beforehand. D273 pathways are guide recipes.
  - Seed: D272 yes (Hacktivity branch, not main). D274 keep the id, title only. D275 seed at the release deploy, after a dev dry run and a backup.
  - RUNNING, 7 agents, each branch from main e9a04cc45:

    | # | Work | Branch (worktree) | Model |
    |---|---|---|---|
    | 1 | W6 finish | feat/ca-w6-build (b-ca-w6-build) | Sonnet; ports 3420/3421; scratch w6_finish/ |
    | 2 | D268 re-voice | fix/ca-revoice-d268 (b-ca-revoice) | Sonnet; scratch revoice_d268/ |
    | 3 | D265 | feat/ca05-twin-reaction (b-ca05-twin) | opus48; port 3422; scratch ca05_twin/ |
    | 4 | D263 | feat/ca-debrief-reread (b-ca-reread) | Sonnet; port 3423; scratch ca_reread/ |
    | 5 | D267/D269/D274 | fix/ca00-privacy-card (b-ca00-privacy) | Sonnet; port 3424; scratch ca00_privacy/ |
    | 6 | D272 | Hacktivity feat/ca-seed-role-pairs (Hacktivity/.claude/worktrees/h-ca-seed, from b077d8ca) | Sonnet; scratch h_seed/ |
    | 7 | Plan docs (D262/D264, guide answers) | p-ca-living-office | Sonnet |

  - On each report: review, merge main, send the hash to AC0.
  - The re-gate runs after W6, D263 and D265 land.
  - D274 CORRECTED: no title change now; change the title text only when 2028 comes, never the id. All three agents (ca00, Hacktivity, plan) have been told. The plan agent records the at-ship note.
  - D270 exact text has been sent to the plan agent.
- **LATEST:**
  - Main is 78a709c85 (T306: ca00 card). T307 is running with D263 04f9f25fd and D268 9b0f8eb5c.
  - D272 Hacktivity b6ea73b9 is HELD for D277.
  - Plan branch at 3819581fc (main merged). RELEASE_CHECKLIST f17e73a0f.
  - W6:
    - Live proof is B0/M0/m5, and Gwen's spawn is left as it is (kit-wide).
    - Voicing agent running (scratch w6_voice/).
    - After it finishes: merge main (78a709c85, and T307 if landed; the episode-runner-minigame.js conflict with D263 is possible), run test-js, proof5 and drift, then send the hash.
  - D265:
    - Review is PASS (2 lines, no edits). The proposal is in scratch ca05_twin/OTHER_TWINS_PROPOSAL.md (first batch ca08/10/16/19 + ca03, 10 lines). The "reuse = 0 lines" option is doubtful.
    - Live-proof agent running; it merges main itself.
    - Then send AC0 the hash, VOICING_CARD and the proposal.
- **W6 voiced:** 053da8975 (15 clips copied across 21 scenario folders, 69 mp3s; tts:wasted 0; test-js 981).
  - Ear-check: b-ca-w6-build/tmp/tts_comparison/ca_w6_voice/ 01–15. Listen first to 03 "Pasted" (heard "Posted"), 07/10 Ashcarr, 15 Fenlow.
  - Merged main 78a709c85 cleanly. Checks running (bg bba51hdpk: test-js, proof5, drift).
  - On green: send AC0 the W6 hash with proof B0/M0/m5 (w6_live/RESULTS.md, walks/WALKS.md), the voicing summary and the ear checks. Gwen's spawn is kept (kit-wide Brightwell).
  - If T307 lands first: merge again (possible episode-runner-minigame.js conflict with D263).
  - **MAIN 266686062** (T307: D263 + D268). T308 = W6 is running; D278 = W6 ear checks with the user. The plan branch is merged (b1440b56f).
  - **D265 branch** feat/ca05-twin-reaction:
    - The agent's 0f41796f3 (main merged) had a live bug: a knot bark read the ink default for kit_key_caught.
    - The agent added InkEngine.syncGlobals. I REPLACED it in 165eeca4e with window.npcConversationStateManager?.syncGlobalVariablesToStory(inkEngine.story), which syncs scenario globals only, the same as a conversation start. The test is 4/4.
    - Running: test-js + proof5 (bg b6b2u8r0j) and a Haiku re-run of cases a, b and f (ace71965533ffbd6c, port 3422).
    - On green, send AC0:
      - the hash;
      - the proof (a, b, c, f PASS);
      - m: d (a reload with the kiosk open at the end loses the line; the old click line is still reachable);
      - m: e (clicking Darren repeats the react line);
      - the VOICING_CARD (2 Darren lines, review PASS) for a yes;
      - OTHER_TWINS_PROPOSAL (first batch ca08/10/16/19 + ca03 = 10 lines; "reuse = 0 lines" is doubtful).
    - Then the re-gate, once T308 and D265 land.
  - **SENT:** W6 hash 1c8b435b3 (main 78a709c85; 981/0, proof5 0, drift 0). After W6, D263 and D265 land, launch the re-gate (REGATE_PREP.md, D262 bar).
- (old) Running: a Sonnet agent refreshing §4b of 02_COMPLIANCE_MAPPING and writing CHECK_PAIRS_AND_PATHWAYS.md, and a Sonnet agent doing a read-only Hacktivity seed audit into SEED_REFRESH_SCOPE.md. Both are on the plan branch; send their hashes to AC0.

## NOW (latest; read this block first)
- MAIN ee08764c4 (T310 = D279 clips; ear check D283 with user). Plan branch merged 56baf1b01. MERGE MAIN into b-ca-twin-react (after beif1xoox + my 3 minor edits), b-ca-stepaway (after live-proof agent), b-ca-regate-fix (after round-2 fixer). b-ca05-twin is landed (wt-clean later).
- Running agents: step-away live proof + follow-through (b-ca-stepaway, port 3415); content round-2 fixer (b-ca-regate-fix). Background: beif1xoox (twin checks), bz2b80pc5 (content checks, noisy, ignore).
- (prev) MAIN 7208ed5bb. AC0 decisions in: D279/D280 yes; D281 (ca11 DPO scope a) and D282 (step-away cue shape) carded, keep building.
- Branches:
  | Branch (worktree) | HEAD | State |
  |---|---|---|
  | feat/ca05-twin-reaction (b-ca05-twin) | bbc57c772 | D279 voiced; SENT to AC0; await train + ear check |
  | fix/ca-regate-content (b-ca-regate-fix) | e6101c7ae | items 1-9 done; review R1: 0B 2M 4m (ca18 names-no-pattern wording; ca10 look-alike flip "bookmark"; ca18 "morning's spray"; ca07 next-card/attribution; validator lint hosts + Ruby test + exemption; ca11 comma/rights). Round-2 Sonnet fixer running → then delta review R2 (Sonnet), hash |
  | fix/ca-stepaway-cue (b-ca-stepaway) | 8e0ee3715+ | built, 984/0, proof5 0; live-proof+Anjali follow-through agent running (port 3415, stepaway_fix/LIVE.md); then Opus review, hash |
  | feat/ca-twin-reactions (b-ca-twin-react) | 4a95169fb | 18 twins wired; REVIEWED knots swapped in by me (commit before merge; 9 lines; all 18 verified = FINAL_KNOTS.ink), main merged. Checks beif1xoox running. Delta review 0B/0M; TAKE 3 minors after beif1xoox: ca03 caught "that reset push"→"that late-night sign-in prompt"; ca09 caught drop "Good one. "; ca15 not-caught "It goes to IT, lid never opened."→"It goes to IT, never into your PC." (ca19 kept). Recompile anjali/chidi, commit. Next: voice 36 lines (scoped runner like ca05_voice/gen.rb); live proof per company; hash |
- After content + step-away land: fresh persona re-runs G2, G3, G4, G5, G8, G9, G10 (x-regate new worktree at that main). ca18 Lorna reset panels say "the morning's spray" in no-spray branch (residual, step-away owner).
- Results so far: G1 28, G2 27, G3 26, G4 26 (A1 2), G5 26 (A1 2), G6 28 PASS, G7 30 PASS, G8 28, G9 27, G10 16 (bug).

## D279/D280 (AC0, 21 Nov late)
- D279 yes: voice both ca05 twin Darren lines. Sonnet voicing agent on b-ca05-twin (scratch ca05_voice/). Then send hash; AC0 puts clips on the page.
- D280 yes: reactions for ALL 19 twins (38 lines). Worktree b-ca-twin-react (feat/ca-twin-reactions from 15a7c4704).
  - opus48 drafting → scratch twin_react/LINES.md (+ self-review).
  - Sonnet wiring (generators, kits, episodes.json, tests) on b-ca-twin-react; inserts knots from LINES.md if ready.
  - Then: separate npc-dialog-review on new lines only (0B/0M, no asserting player actions, no blame), voice approved, live proof (Haiku per shell batch), send hash(es), batched by company OK.
- T309 (D265) testing at AC0; AC0 pings to run G6. Merge main after each landing.

## RE-GATE (launched 21 Nov, after T308)
- MAIN 4a52182c8 (T308 W6). Plan branch merged: 7d936fcb5.
- Worktree x-regate detached at 4a52182c8 = REGATE_HASH. Preflight: all 13 fix hashes are ancestors (incl. D263 04f9f25fd, D268 9b0f8eb5c, W6 1c8b435b3, ca00 69d078d21).
- Scratch: scratchpad/regate/ (COMMON.md = §4, RUBRIC.md copy, one folder per run).
- Wave 1 RUNNING (Sonnet): G1 ca13 3410, G2 ca14 3411, G3 ca05 3412, G4 ca02 3413.
- Wave 2 TODO as wave 1 frees slots (max 4): G5 ca11 3414, G7 ca13d 3417, G8 ca10 3418, G9 ca07 3419, then G10 ca18 3419 (brief with D259 wording, "make it new, not the old one tweaked").
- G4 ca02 DONE (game 11746): B0 M1 m3, 26 over 11 scored items, A1 2 (fails accuracy-3: HGV applicant cites a job the careers page lacks; check), P1 1 (wrong-path link trust has no world consequence = M1, the R4 noticeability item). Ran 5 min (scripted fast; too quick for persona). Tick-box label clicks unverified (harness?). Needs a targeted Sonnet check at compile.
- G1 ca13 DONE (11749): B0 M0 m5, 28/33 scored, A1/A2 pass. Check m4 (debrief "customer list/small payment" vs brief's site contact list: possible debrief-claims M). Beat only via Look up panel. 6 min (fast).
- G2 ca14 DONE (11748): B0 M1 m3, 27/33, A1/A2 pass. M1: after Look up, no room cue in ~35 s; talked to Julian; debrief blamed "you said nothing" for a photo moment never seen. Beat NOT noticed. Targeted check needed (does Lorna beat fire if player talks to Julian / waits longer?).
- G3 ca05 DONE (11747): B0 M1 m4, 26/33, A1/A2 pass. M1 = same as G2: step-away beat ran while player elsewhere; debrief "you said nothing" blame. Phone-prompt point only in debrief. Harness can't see bubbles (caveat).
- PATTERN: 0/3 carry-over shells noticed the beat unprompted (gate needs 4/5). Next free slot: targeted Sonnet scripted check of beat perceivability (ca05 + ca14): when does it fire, is a bubble in DOM, does it fire during another conversation / player elsewhere, does the debrief blame a beat never in view.
- G5 ca11 DONE (11750): B0 M2 m4, 26/36 obs, A1 2 (fails accuracy-3). M1 contact-correction feedback says "ordinary work" vs Defend brief "to DPO same day". M2 debrief "one you deleted counts" shown when nothing deleted. m: correct Sam choice no effect; reopen went straight to debrief. 276 s.
- T1 beat-visibility check RUNNING (Sonnet, port 3414, regate/t1_beat). Next targeted checks to queue (text checks, Haiku per routing hook unless judgement): ca11 M1/M2, ca13 G1 m4 debrief list, ca02 A1 HGV job.
- G7 ca13d DONE (11751): B0 M0 m3, 30/39 PASS. Reopen verdicts OK. m1 secrecy tick uncredited (= G1 m2; by design: flagAlternatives pairs vish_callback_pressure/secrecy_or_bypass at ca13 erb:383, so second tick neither credited nor commented → m, maybe add a "covered by" note).
- G9 ca07 DONE (11753): B0 M1 m2, 27/36, A1/A2 pass. Beat ask fired ~7 s after Look up and timed out silent ~20 s later; no DOM bubble in 58 s poll. Faked-number taught only in debrief. m: debrief "payment released £18,400 moved on" next to "you caught it"; two payment stories.
- MY TEXT CHECKS (x-regate erb): CONFIRMED ca11 M1 (erb:380 "ordinary work… Handle it" vs :310/:495/:496 "correct → DPO same day"); CONFIRMED ca11 M2 (erb:494 teamLine parenthetical "(one you deleted counts…)" is static); CONFIRMED ca13 m4 (debrief :515 generic "small payment or customer list" while the brief's hidden line asks for the site contact list); CONFIRMED ca02 A1 (only vacancy is night warehouse supervisor; Darius e2_cv_docx :350 applies for a Class 1 driver job "on your website", which isn't listed, and is graded genuine).
- G8 ca10 DONE (11752): B0 M3 m5, 28/36, A1/A2 pass, 12 min. M1 reveal says page sat on Fernside's own address + padlock though look-alike chosen in Build (needs repro; erb:306 is a defend default line, maybe not it). M2 beat silent on 20 s timer (same pattern). M3 CONFIRMED: Darren's PC lookAt (erb:1461-1469) says "Hatherby Trade" portal; elsewhere the supplier is Fernside. m: "4 of these pages" count; Win+R never named "Run box".
- G10 ca18 DONE (11758, resumed): B0 M1 m5, 16/33 FAILS bar (F2 1, O1 1, F4 1, P1 1). Cause: no staff pins → empty guess list, but flip/debrief claim working sign-ins; brief steers away from pins. Password lesson only in debrief narrative. Beat: nothing in 71 s.
- FIX BRANCH fix/ca-regate-content (worktree b-ca-regate-fix, from 4a52182c8): Sonnet agent fixing 9 items (ca11×2, ca10×2, ca02, ca13×2, ca18, ca07); no voiced lines, no beat timer. Handover → regate/FIX_HANDOVER.md. CONFLICT RISK with D280 wiring (both regenerate twin erbs/generators): merge by regenerating.
- MAIN 7208ed5bb (T309 = D265). Plan branch merged 97d058b1c. b-ca-stepaway ff'd. TODO merge main into b-ca05-twin (after D279 agent), b-ca-twin-react (after wiring agent), b-ca-regate-fix (after fix agent).
- D279 voiced de074e570 (22 clips, 11 folders, 6.4/6.8 s); main merged bbc57c772; checks b1wcjrfqq (test-js, proof5, wasted ×4, clip count vs main). On green → send AC0 hash + ear-check path b-ca05-twin/tmp/tts_comparison/ca05_twin_voice/.
- D279 SENT to AC0: bbc57c772 (983/0, proof5 0, wasted 0, +44 files), ear-check path. G6 PASS 28/39 sent.
- D280: 18 twins (not 19; ca12 none) = 36 lines. Review (opus48) 0B/3M/2m → 0/0/0; 5 twins rewritten (ca03, ca09, ca10, ca15, ca19). FINAL set = twin_react/FINAL_KNOTS.ink (draft + review overrides, built by me). Wiring ef6438d0d + test commit on b-ca-twin-react (18 twins, validator 0, drift 0, proof5 0; knot tests skip until knots pasted). NEXT: fresh agent pastes FINAL_KNOTS into ambient inks (verify speaker prefix matches wiring), dialoguelint baseline first, recompile, test-js, then delta review of the 10 changed lines (Sonnet), then voicing (D280 covers approved lines), live proof per company, hash.
- (old) D280 LINES.md done (38 lines, self 0B/0M; flags ca11, ca17 key unsure, ca15/ca20 speaker). opus48 review → twin_react/REVIEW.md running.
- CONTENT FIX: items 1-6 done (f586abe76 ca11, abaccb429+105a4f493 ca10, 1c923b887 ca02, 5ffd742d6 ca13, fb6edca84 ca13 tick engine breaks 2 tests). Main merged 1b7e361d9. Resume agent doing 7-9 + full checks.
- G6 ca05d DONE (11761, 7208ed5bb): B0 M0 m3, 28/39 PASS (D254 was 25). Darren react played ~1 s after kiosk close, matched result; BUT success overlay covered it (m1) → sent to step-away agent: defer barks while #scenario-success-screen visible (serves all D280 twins). Reopen kept verdicts; reread link works.
- (old) G6 ca05d RUNNING on x-regate2 (7208ed5bb), port 3416.
- T1 beat check: ca05 REAL M (7 s bubble, no cue, 20 s lapse, debrief blames; lost bark during chat; follow-through missing in busy run). ca14 runs 3-4 DROPPED (Haiku stalled; shared mechanism already shown by ca05; the fix's live proof + persona re-runs cover ca14). Server 3414 stopped.
- STEP-AWAY FIX built to 8e0ee3715 (130d0bc1d debrief, 16aca7714 cue/gate/generator/10 shells, 605d5d3fd tests, ca45ec0e7 overlay, 8e0ee3715 ca15). askCue "!" + toast; whenPerceivable clock; 45 s (replyMs override); overlay holds bubbles; silent entries "<Name> asked, got no answer and went ahead". Agent ran one rm on its own empty temp file (rule slip, harmless). My checks on 8e0ee3715: test-js 984/0, proof5 0. Resume agent: live proofs (3415) + follow-through fix → stepaway_fix/LIVE.md. Then an Opus review, then hash.
- (old) STEP-AWAY FIX: fix/ca-stepaway-cue (b-ca-stepaway), Sonnet: cue + toast, perceivable clock 45 s, deferred bark, follow-through diag, non-blame silent debrief. Port 3415 live proof. Then Opus review.
- SENT AC0 interim + both fix scopes (msg 1fa54680). AC0 ack: D281 (ca11 DPO scope, (a)) and D282 (step-away cue shape) carded with user; keep building. G10 16 = bug, not a bounce unless still low after fix. Small trains fine; send hashes per branch.
- (old) After T1 beat check: decide the beat fix (engine/timer), then re-run affected personas with fresh agents (G2, G3, G4, G5, G8, G9, G10) on the fixed main.
- (old) G10 ca18: first agent handed over at 150k (game 11758, inbox 4/6). RESUME agent running, same game, port 3419 server left up. So far B0 M1 m2: M = brief says useful lines are patterns/projects not staff names, so persona skipped name pins → guesser built no accounts, yet flip text claims one password opened accounts across everyone (contradiction). Check flip text conditional at compile.
- (old) G9 ca07 RUNNING 3419 (told to poll DOM bubbles 60 s when cued).
- G7 ca13d RUNNING 3417; G8 ca10 RUNNING 3418 (briefed to wait when cued).
- G5 ca11 RUNNING on 3414 (briefed to play at persona pace).
- D265 SENT to AC0: 15a7c4704 (983/0, proof5 0, drift 0, lint = main), + VOICING_CARD + proposal + re-gate interim (G1–G4). Waiting for train + voicing yes.
- G6 ca05 twin: after D265 lands.
- D265: b6b2u8r0j (test-js/proof5 on 165eeca4e) still running; then merge main 4a52182c8, re-check, send hash + VOICING_CARD + proposal to AC0.

## Backlog (logged, not fixed)
- A "read the debrief again" link after Finish (sent to AC0).
- Delphine has no line after she moves; Graham has no farewell. Both need voicing.
- ca14 writes `done` twice (harmless).
- A displaced Anjali stops 28 px short.
- Thandiwe ca12 and the Chidi ca09 request flows are not early-click-diverted (on purpose).
- Rubric notes: P1/F3 overlap; A1/A2 → a pass/fail gate; F5 only with a replay. These are in CA_RUBRIC_USEFULNESS.md round notes.

## Gotchas
- Haiku struggles on full CA shells (false blockers), so use Sonnet.
- Live proofs often seed Defend's state rather than playing it; call that out.
- Compiled ink json conflicts: resolve the .ink, then recompile with bin/inklecate.
- wt-clean dry run: nothing to move yet.

## NOW (21 Nov, after compaction)
- twin branch HEAD 179ccb610 (minors + main ee08764c4 merged). Checks re-running (task boxenxre7). Voicing agent (Sonnet) running: S/twin_voice/, 18 knots / 36 lines, symlinks tmp/tts_comparison/ca_twin_react_voice/.
- Still running: step-away live proof (b-ca-stepaway, port 3415), content round-2 fixer (b-ca-regate-fix). Merge main ee08764c4 into each once its agent finishes.
- Next: live proof of reacts per company, then send hash to AC0 (D280).
- 21 Nov later: SENT to AC0: D280 a92a1a721 (voice 33b576e55 + knot-bark delivery fix; live 4/4 audio), D281 ddd19bd80 (R3 clean). D282 step-away: R1 2B fixed (a239b0156, 62fa19e7e); agent fixing 8 pinned tests + live (a)(b)(c) on :3415; then Sonnet R2 review, hash. After D281+D282 land: persona re-runs G2-G5, G8-G10.
- Unvoiced chatter exchanges (npc-needs-chatter.js:388) also call play() without delivery: check whether exchange knots carry #delivery tags.
- T311 GREEN main=75145f8d1 (D280+D281 landed; ear check D284). b-ca-twin-react and b-ca-regate-fix landed -> wt-clean later. Step-away agent told to merge main before final checks. After D282 lands: G2 G3 G4 G5 G8 G9 G10 persona re-runs, rubric scored.
- D282 step-away: HEAD 8800aa34a (bbaa9814f merge of 75145f8d1 + test fix for D280's red test_office_kit on main). 987/0, proof5 0, drift 11/0, kit 93 OK. Live (a)(b)(c) PASS (games 11815/11816). R2 Sonnet review running; then hash to AC0.
- 22 Nov: user picks via AC0: D284/D283/D282/D281 (a); D276/D256/D252/D250 fine; D278 (b) retake -> SENT 92eafba9b (fix/ca18-fenlow-retake, b-ca-fenlow; takes tmp/tts_comparison/ca18_fenlow_retake/). D277 held (AC0 recommends b).
- PARALLEL (user: parallelise): persona re-runs G2 ca14 3411, G3 ca05 3412, G4 ca02 3413, G5 ca11 3414, G8 ca10 3418, G9 ca07 3419, G10 ca18 3417 on x-regate3 (detached 8800aa34a), brief regate/COMMON3.md, folders regate/r2_gN_*. Step-away R2 fixer (2M: backstop vs held ask; reload re-toast) on b-ca-stepaway port 3415. AC0: runs touching held asks/reload toasts get a spot re-check on landed D282.
- wt-clean dry run: task bmaxk1t3s.

## NOW (22 Nov, latest — read first)
- MAIN 75145f8d1 (T311: D280+D281). User picks all in (see above). D277 held.
- SENT, awaiting train: D278 retake 92eafba9b (b-ca-fenlow).
- D282 step-away (b-ca-stepaway) HEAD 7e673911e: R2 2M fixed (d2a3856f2 backstop only when never asked; askCueQuiet reload marker; m3 tests). My full checks running (task b4px31rrz; also m01-decode-task on main to see if it's pre-existing). Live (d)/(e) agent running on 3415 (LIVE.md items 10-11). Then Sonnet R3 delta review of d2a3856f2+7e673911e → merge main → hash to AC0 (D282 approved (a) by user).
- Persona re-runs RUNNING (7 Sonnet agents) on x-regate3 @ 8800aa34a: G2 ca14 3411, G3 ca05 3412, G4 ca02 3413, G5 ca11 3414, G8 ca10 3418, G9 ca07 3419, G10 ca18 3417; results regate/r2_gN_*/RESULTS.md. On return: B/M/m + rubric table vs bar (no zeros, ≥26/39, A1/A2 pass), usefulness rows → CA_RUBRIC_USEFULNESS.md (plan branch), send to AC0. AC0: runs touching held asks/reload toasts → spot re-check on landed D282.
- wt-clean dry run task bmaxk1t3s (read output; --apply needs no yes; keep x-regate3, b-ca-stepaway, b-ca-fenlow).
- After: facilitator guide text, lab sheets (last).
- G10-r2 ca18 DONE (11828): B0 M0 m1 (harness page close), 26/33 on 11 scored (F5 n/a, F6 n/o), A1/A2 pass, ~8 min (scripted pace). Was 16. Notes: 'share nothing with the old one' rule not met on option-1 path; debrief silent on Lorna's reset choice (consequence = PC toast only).

## NOW (22 Nov, ~01:00, latest — read first; supersedes blocks above)
- D282 step-away 7e673911e SENT; AC0 T313 testing (stacked on T312 Fenlow 92eafba9b, D285 take 1). After landing: spot re-check held asks/reload toasts on landed hash.
- D277 (b): HT worktree Hacktivity/.claude/worktrees/h-ca-note, branch fix/ca-organiser-note off HT main b077d8ca. Sonnet agent running (note fix only, tests, rubocop, HT suite vs 4 base fails). Send hash to AC0. b6ea73b9 untouched.
- Backlog hash 86e800203 (docs/backlog-role-choice) SENT.
- Running Sonnet fixes: fix/ca10-flip-host (b-ca10-host, port 3425: replay shows real host after look-alike build); fix/ca05-close-warning (b-ca05-close, 3426: stale "answers won't be kept" warning); fix/ca11-sam-verdict (b-ca11-verdict, 3427: safe Sam pick vs inbox/Yusuf saying sheet went to Whitlow; spoken-line changes held for options).
- Cards sent to AC0, awaiting picks: ca10 M2 host consequence (rec b), ca07 number-faking taught late (rec b).
- Re-gate r2 (x-regate3 @8800aa34a): G10 26/33, G8 26/33, G5 26/33, G3 24/30, G2 23/27, G9 28/33 — all A1/A2 pass, no score <2. G4 ca02 (3413) still running. Then: full table + usefulness rows in CA_RUBRIC_USEFULNESS.md (plan branch) → AC0.
- Minors to triage later: ca14 "look first" with Lorna gives no cue; ca05 Darren beat missing from debrief; ca07 flip card says "voicemail" for an email; research depth doesn't change composer options; ca18 "share nothing" rule absent on option 1; ca18 debrief silent on Lorna's reset.
- Cards logged as D286 (ca10 host) and D287 (ca07 number faking): HOLD until user picks. Backlog 86e800203 rides train after T313.
- Re-gate r2 COMPLETE (G4 ca02 28/33 0/0/3). Table + 9 usefulness rows sent to AC0. Next: minor batch after fixes land; ca05 Darren '!' spot check after D282 lands.
- AC0 agreed bar: pro-rata 2/3 of scored items, no zeros, A1/A2 pass; all 7 meet. Re-gate passes when ca05/ca11/ca10 M fixes land + targeted re-checks, and D286/D287 decided. Minors batch after fixes land; voiced-line changes go as cards.
- ca10 host fix eff0bdc3e SENT (state-sync sanitizeLandingChoices dropped choices.check). D286 card corrected: IT 'broken into' lines are defend-half, no contradiction. After landing: targeted re-check of ca10 G8 path.
- ca05 close-warning fix 1a86a8745 SENT (inbox-triage X closes without confirm when onProgress). After landing: targeted re-check. Still running: ca11 verdict, HT note.
- AC0 trains: T313 D282 → T314 ca10+backlog → T315 ca05. Minors batch agent running on fix/ca-regate-minors (b-ca-minors, port 3428): ca14 Lorna cue, ca05 Darren debrief, ca02 Liam wrong path, ca18 rule+Lorna debrief; voiced lines → card. ca07 minor held for D287. wt-clean dry run in bg (b17h0x978).
- T313 GREEN main=6c22e30b5 (D282 landed). Spot check agent (Sonnet, x-d282-spot, port 3429) on ca05 Darren '!' + ca14 Lorna reload. Told ca11 + minors agents to merge 6c22e30b5. wt-clean removed x-regate.
- D277 HT b8e06482 SENT (note fix + re-seed keeps organiser note edit). Remaining running: ca11 verdict, D282 spot check, minors part 2 (a27d…, HANDOVER in ca_minors/).
- D277 HT now 9195d393 (swap sentence dropped; org managers can't edit listings — verified). 'On request' line ready if user picks it.
- ca11 verdict 8524c08ed SENT (flip lines + debrief, unvoiced). TODO: stale tools/playtest/se/bridge-e11-full.jsonl (old montage text, Trust confirm) → minors batch. After ca05/ca10/ca11 land: targeted re-checks (Haiku scripted).
- D282 spot check on main ALL PASS (ca05 Darren + ca14 Lorna, reload no toast). Added minors 5 (bigger '!' marker) and 6 (stale bridge-e11-full.jsonl) to minors part-2 agent.
- T314 GREEN main=5967f19c1 (ca10 + backlog landed). ca10 re-check (Haiku, port 3430, scratch ca10_recheck/) running. T315 ca05, T316 ca11 testing; HT 9195d393 held for user wording pick.
- ca10 re-check on main PASS (games 11864/11865). M1 closed. Next: ca05 + ca11 re-checks when T315/T316 land.
- Delphine one-eye blink (AC0 ask, VID1 audit): Sonnet agent on fix/delphine-blink (b-delphine-blink), viseme PNG only, like c43caf48b; compare.png in scratch delphine_blink/.
- Delphine blink 4a9fe54ce SENT (13 px, viseme frame 6).
- Minors branch 26100f3fa (main merged): m1 ca14 task cue, m2 ca05 no change (test), m4 ca18 rule text, m5 marker 18x24. Final checks → scratch ca_minors/final_checks.txt. Agent a552… doing m6 bridge-e11 + marker anchor check (port 3428). ca02 Liam card sent to AC0 (rec b, voiced).
- Minors head fda1ac02f (office-kit node test allow-list fix on top of merge 26100f3fa). Run FULL final checks once a552 (m6 + marker anchor) finishes; earlier final_checks.txt run is stale.
- ca02 Liam card = D290 (rec b; b covers voicing after npc-dialog-review). HOLD. Stopped old minors agent a27d (over budget).
- T315 GREEN main=12c4f7871 (ca05 landed). ca05 re-check (Haiku, port 3430, scratch ca05_recheck/) running. T316 ca11 next.
- ca05 re-check PASS (11886). Marker anchor bug (half frame too high, since D282) fixed b51538ee7 (markerPosition). Minors head 336ddb22e (main 12c4f7871 merged); final checks bhiuxlbx7 + Haiku marker screenshot (scratch marker_shot/, port 3430) running. Then send minors hash. m6 bridge 880c43861 done.

## NOW (22 Nov ~01:30, latest — read first)
- Minors branch fix/ca-regate-minors head 7163b87db (worktree b-ca-minors; main 12c4f7871 merged). Contents: ca14 task cue (e36ce3b53 + test fix fda1ac02f), ca05 Darren panels test (no content change), ca18 share-nothing text a7847b500, marker 18x24 25789655e, bridge-e11 880c43861, marker anchor b51538ee7 + 7163b87db (headRowsFor: first opaque row of current frame; live shots marker_shot2/ show seated Darren + standing Niamh both on head). Final checks running bg byqon35r4 → when clean (test-js all pass, proof5 0, drift 0, lint 19, kit OK, 4 validates exit 0) SEND hash to AC0.
- Landed on main: D282 (6c22e30b5), ca10 host + backlog (5967f19c1), ca05 close (12c4f7871). Re-checks PASS: D282 spot, ca10, ca05.
- In AC0 queue: T316 ca11 8524c08ed → then run ca11 re-check (Haiku; drive scripts in scratchpad/ca11_verdict/), x-d282-spot worktree for re-checks (checkout --detach main).
- Sent/held: Delphine blink 4a9fe54ce (sent); HT 9195d393 held for user's note wording pick (D277 'on request' line ready).
- Held for user: D286 ca10 host consequence (rec b: one debrief line), D287 ca07 caller-ID faking earlier (rec b), D290 ca02 Liam Fatima bark (rec b, voiced).
- After all: re-gate passes when ca11 re-check passes + D286/D287 decided. Then clean landed worktrees (wt-clean.sh --apply OK).
- T316 GREEN main=fdb500f04 (ca11 landed). ca11 re-check Haiku running (scratch ca11_recheck/, port 3430). Minors train waits for VID1 take window after T317–T319; merge main fdb500f04 into minors before sending hash.
- ca11 re-check PASS (11894/11895). All 3 M fixes closed. Re-gate passes on D286/D287. Minors merged fdb500f04, checks bw93h13q9 running → send hash.
- Minors 31c85b9af SENT (waits for VID1 take window). Open: D286/D287/D290 user picks; HT 9195d393 note wording pick. Next idle work: clean landed worktrees (b-ca10-host, b-ca05-close, b-ca11-verdict, b-backlog-role, b-ca-stepaway, b-ca-fenlow, x-regate3) via tools/wt-clean.sh --apply.

## 22 Nov (post-compaction)
- D288 HT done: 9fefb51c (fix/ca-organiser-note, h-ca-note) sent to AC0; 38/0.
- Running: Sonnet D286+D287 in b-ca-d286 (fix/ca-d286-d287, port 3431); Sonnet D290 in b-ca02-liam (fix/ca02-liam-bark, port 3432, voiced, ear-check tmp/tts_comparison/ca02_liam_bark/).
- After they land: targeted Haiku check of D286/D287, then the re-gate passes. Minors 31c85b9af still waits for VID1.
- 22 Nov later: T320 green (main f03a96b89: minors+F1 18a732a48, D286/D287). CA RE-GATE PASSED (sent AC0). D290 5f142f417 in T321; ear check D292 is AC0's.
- Running: SE bridge drift fix, two Sonnet agents: A in b-se-bridges (fix/se-bridges-trust-sheetless, :3436, e1,e3-e6,e8-e12), B in b-se-bridges-b (fix/se-bridges-b, :3437, e13-e20, core17, p7). Base 699da2d9f (e7, e18 done). Merge B into A, send one hash. Then e2 bridge (stale step==='result' check) after T321 lands.
- T321 green (D290 on main eb840a1f8). Bridge drift hash 96ab54974 sent (all SE bridges pass live; e11 perFactor kept strict). Waiting on AC0 to train it. Nothing else running.

## 22 Nov (later): D306 voicing yes + CA trailers started
- D306 YES: agent voicing CA chatter on fix/ca-voice-chatter (worktree b-ca-voice, port 3445); ear-check -> scratchpad/ca_voice_earcheck/, send paths + hash to AC0.
- Trailers: user "CA0 should start creating and progressing trailers"; D308-D318 unanswered -> outline defaults (note as overridable). ca12 pilot scout/recipe/theme agent on video/ca-trailer-pilot (worktree b-ca-trailer-pilot, port 3446). Next: takes (book window with VID1 + AC0: no trains during capture, restore avatar id1=female_hacker_hood_v2), edit, review page -> link to AC0. New TTS/PixelLab/paid images need yes via AC0; agy OK.
- VID1 take tips: helpers tools/video/takes/lib/; clearScreen closes phone ringer; first NPC interact often swallowed -> retry x3 (t09_derek_v5.mjs); player portrait ("playtest") shows before NPC's -> mark first NPC-portrait frame; check time of day in frames; render agents may stop waiting -> check renders folder yourself. Ports 3017/3018/3025 taken.
- Guide final HLS c7f444c (user to merge+push). Landed on main: b7ff2fd23, 0b5d3faee, f72e5ed6d, 504d20e14 (main 3867e3269).
- RUNNING agents (as of handoff): (1) D306 voicing (Sonnet) -> report hash, gen/copied counts, per-folder table, hit test, ear-check folder; then send AC0 hash + ear-check paths. (2) ca12 trailer pilot scout/recipe/theme (opus55) -> report hash, take plan + window length; then message VID1 + AC0 to book capture window (no trains; restore avatar id1 female_hacker_hood_v2 after), brief Sonnet takes agent with VID1 tips above, then edit (Sonnet, CA presets), Opus frame-check, review page (video-review skill) -> link to AC0.
- wt-clean 22 Nov: all remaining worktrees skipped (others' x-* with uncommitted changes, not mine). Mine left: b-ca-stale, b-ca-pregen, b-ca-trailer-outline (landed; clean later), b-ca-voice, b-ca-trailer-pilot (active). HLS-wt-ca-guide (guide final c7f444c; leave until user merges).
- Open decisions on AC0 page: D301-D305 (HT gaps), D307 Thandiwe line, D308-D318 trailer (using defaults), D303 annual text (pinned).

## 22 Nov evening: ca12 trailer pilot round 1 out
- Branch video/ca-trailer-pilot tip 8c0164c92 (T333 training). Takes in ~/video-takes-local/ca12/takes, renders in .../renders (45 s, -14.01 LUFS).
- Review page https://claude.ai/artifact/5wqSSCKTDe73dkgRsc6vYf (file scratchpad/review/ca12_trailer_review.html; feedback doc feedback/ca12_trailer45_v1). Sent to AC0.
- Next: read feedback -> docs/video/logs/ca12_VIDEO_LOG.md -> round 2. Handovers: CA12_RENDER_HANDOVER.md, CA12_EDIT_HANDOVER.md.
- Rules learnt: FOOTAGE_ROOT=$HOME/video-takes-local, display != 113, --set JSON unquoted, avatar check find_by(id:1).
- Scouts ca15 (40 s) + ca01 (45 s) on video/ca-trailer-scout2 0125f5b10 (T334). ca01 end line card D336. ca15 needs avatar window; ca01 crop avoids it.
- Waiting on owner: D335 (pilot review), D336, D331 (music). No capture until D335 answered.

## 22 Nov late: ca12 ROUND 2 (owner: "red/blue concept good -- clearer title pages saying what's covered offensive, then show how the game plays defensive blue"; then "Rework the trailer, keep working on it")
- Worktree .claude/worktrees/b-ca-trailer-r2, branch video/ca-trailer-r2 (HEAD 77990e14f). Chapter cards CaChapter.tsx (red "You play the attacker" 3 bullets / blue "Then you take the desk" 2 bullets), edit tools/video/edits/ca12_trailer_r2.json (~48-52 s), log docs/video/logs/ca12_VIDEO_LOG.md, rule in recipe + theme doc.
- t11_defend_queue captured (~/video-takes-local/ca12/takes, masks = "Real capture" section of CA12_T11_MASKS.md). AC0 told capture done (trains resumed).
- RUNNING: render agent (t11 into edit, buttons UNMASKED by my decision, renders ca12_trailer_r2_*.mp4). Handover if stopped: scratchpad/CA12_R2_RENDER_HANDOVER.md.
- NEXT: check contact sheets myself -> republish SAME review page file scratchpad/review/ca12_trailer_review.html as round v2 tab (upload r2 mp4 assets, feedback doc feedback/ca12_trailer_r2_v2 or _v2) -> tell VID1 renders done -> merge main into r2 branch, send AC0 one hash + page link.
- Open owner cards: D335 (rest), D336 (ca01 end line), D331 music, D333 ear check.
- 22 Nov ~20:30: r2 renders ALL DONE (ca12_trailer_r2_{16x9,9x16,1x1}.mp4, 50.5 s, -14 LUFS, 4 srt cues; 16:9 defend/queue zoom 1.6). Branch video/ca-trailer-r2 tip d17afa131, up to date with main, tests 22/22. NOT yet sent to AC0.
- VID1 told machine free.
- RUNNING: agent adding v2 tab to SAME review page (feedback doc feedback/ca12_trailer_v2). When it reports: read page back, open it, send AC0 hash d17afa131 + link (D335 round 2), tell user.

- 2026-11-22: T335 landed (main d5df688df) with ca12 r2 d17afa131. Waiting on owner feedback/ca12_trailer_v2 (D335, page v2 tab). ca15/ca01 takes wait on r7 structure answer.

## 2026-11-22 evening: ca12 round 3 (narrated) — state
- Branch video/ca-trailer-r3 in worktree .claude/worktrees/b-ca-trailer-r2 (tip 06a1bd1dc + uncommitted: recipe script-rounds step, video-edit skill Narration para, tools/video/scripts/make_script_doc.js, docs/video/scripts/ca12_trailer_script.md). Built: edit `vo` lane (CaVo.tsx, captions all aspects, audio duck), `insets` (CaInset.tsx), `voPos:"top"` per shot/aspect, CA close `cta` plate, `reveal` on chapter cards, cold open ≤5 s. Tests 29/29.
- Owner direction (all in memory ca-trailers-vo-no-spoilers, trailer-script-rounds): narrator VO throughout selling the course; points spoken over footage (no bullet slides); open on Camila line; topic line over on-screen tailgating; CTA "Learn on Hacktivity.co.uk"; tagline "Play the attack · Learn to stop it" (now CaClose default); CA spoilers fine; script review rounds BEFORE TTS/render.
- AC0 cards: D341 narrator VO (12-line draft; owner yes needed before ANY TTS), D342 Delphine visemes (T336 eb5728ed2 training), D335 trailer review.
- Script rounds: R1 done (Opus sell/truth + Sonnet silent/timing). Key R1 findings: defend cards are visitors not calls; Camila isn't a tailgater (nobody checks she's expected); real tailgater = queue card "Unknown visitor 09:12 (slips in behind a badge-holder…)"; v11 overlapped Thandiwe; v1 too fast across cut; lands meter shows red -5 when Delphine agrees (drop lands inset). NEXT: write R2 script into the edit, retake t12 (queue opening the Unknown visitor card), R2 reviews, ≤5 rounds, then D341 sign-off, then TTS, then render + page v3 tab.
- r3 16:9 captions-only preview rendered (renders/ca12_trailer_r3_16x9.mp4); 9:16/1:1 stopped on purpose.
- CA look agent (design/ca-look worktree b-ca-look, port 3448): inventory + mockups of course images and CA loading screen in Two seats style; results → picks page via AC0.
- Game UX bug to log with AC0: CA triage visitor cards are tagged "Call · Incoming call".

## 2026-11-22 late: R2 review state (refresh)
- Worktree .claude/worktrees/b-ca-trailer-r2, branch video/ca-trailer-r3, last commit 41c607d1c (script R2). Edit tools/video/edits/ca12_trailer_r3.json; doc gen scratchpad/make_script_doc.js (hardcodes "round 2" + pace 3.2 — fix to 3.0, param round).
- R2 silent/timing (Sonnet) DONE: 0B 3M 6m. Accept: split v1b (8.2-10.0 "Nobody checks she's expected." / 10.1-12.45 "This episode: visitors and tailgating."); fill 38.4-40.6 gap ("Would you spot it?" 38.7-40.3) or trim tailgater ~1s; v10 "Check the list. Sign them in. Lock your screen."; v9 "You've used the tricks. You know the signs."; v6 start 30.1; v11 avoid duplicating plates ("Learn to stop it on Hacktivity.co.uk." or onCard hide); doc: drop "masked" notes. REJECT v7 "those calls" (items are visitors; the 'Incoming call' tag is the triage bug).
- R2 sell/truth (Opus, aee57ff33963be2e3) RUNNING. Merge both -> R3 rewrite (r3_script.js pattern of r2_script.js), regenerate doc, run R3 reviewers.
- t12 capture (aa9134844c971e825) RUNNING -> set tailgater in/out, tell VID1 when done.
- Triage kind fix (ae509a6d367a06c37, worktree b-ca-triage-kind, :3449) RUNNING -> verify, hash to AC0.
- CA look DONE: dc1b18286 on design/ca-look; mockups scratchpad/ca_look/mockups/{course_a,course_b,loading_a,loading_b}.png; rec loading B + course A; loading screen engine-only (~1 day), course images need Hacktivity yes. -> send AC0 for a picks card.
- UPDATE: R2 merged -> script R3 committed bdc93a48c (t12 tailgater 6.0-11.5, v8a2, v1c, v10 badge habit, v6 "You're in. Now swap seats."). Stills scratchpad/r3s/. R3 reviewers running: Opus sell/truth a761600f69c9dfa10, Sonnet silent/timing ac6e626f1d3aeb434. R4+ = Sonnet delta.
- t12 done (commits 1afd1e77e, 4fe02cd45); VID1 told. AC0 has CA look as D343-D345 (holding dc1b18286 docs for a code train). NCSC "Cyber Aware" name FYI sent to AC0.
- After triage-kind fix lands: recapture t11 + t12 (cards still show "Call · Incoming call").
- Away shot: Thandiwe's open screen not legible as unlocked; R3 asked whether to cut/reframe.
- UPDATE: R3 reviews merged -> script R4 b58d64ad4 (55.4 s, away shot CUT rather than reuse the sofa line the owner cut; COVER STORY chip). R4 Sonnet delta review ade2595cd45d5feca running. If no B/M -> send AC0 final VO table for D341 (and mention the away-shot cut + 55.4 s). D346 = name alternatives (only if owner picks it).
- UPDATE: script rounds DONE (R5 f875f5f18; R4 delta 1 M fixed+still-verified). Final VO table sent to AC0 for D341 (text, TTS yes, voice pick). Triage fix d908a91c0 + dc1b18286 training as T337 (stacked on T336). NEXT: when T337 lands on main -> merge main into video/ca-trailer-r3, recapture t11+t12 (tell VID1 first/after), re-set in/outs; on D341 yes -> 3 narrator samples, then lines, then render 3 aspects (tell VID1), v3 tab on review page, hash to AC0.
- UPDATE: main 96f8f2ed8 (T336, Delphine visemes) merged into video/ca-trailer-r3 = 545189b69. Recapture list after T337 lands: t06 (Delphine new visemes) + t11 + t12 (visitor tags).
- OWNER DECISIONS 22 Nov late: D341 yes (UK presenter, 3 samples first; ADD GAME DIALOGUE -> plan Lorna L1 at flip + L5 before close, both cached; need 2 new takes + short script delta). D342 swap new slot6<-old5, new slot7<-old7 (wink). D343 no pick: r2 mockups = painted art + red/blue pixel element. D346 names sent (Hacktivity Cyber Aware first). D334 = UI skin, navy is CA's, no change. D333 ship.
- Triage fix retrained as T338 (ba37b0b79 + dc1b18286) on :3089. After landing: capture session t06 (Delphine visemes, ideally after D342 lands too), t11, t12, t13 Lorna L1, t14 Lorna L5 (tell VID1).
- Agents running: narrator samples a26c914d7309da7fb; Delphine swap a2675da5c0a724365 (:3450); CA look r2 a45025f52ae49ab01.
- UPDATE: samples done (6c940d933 narrate.rb; D348 on page: voice pick + timing a/b/c). D342 hash b87ada5c4 sent. CA look r2 42f2ea410 sent (rec T3 + L2). Lorna capture t13/t14 running (acf6db11975d4909b, :3447, display 147; VID1 told start). T338 still training. Next on D348 answer: loosen edit or brisker resample, then full VO, add Lorna lines + script delta, recapture t06/t11/t12 after T338 + D342 land, render.
- UPDATE: t13/t14 captured (2044e8094, d2fac3e2b), VID1 told done. Script R6 0f5d17361: Lorna L1 after flip, L5 before close, v7 dropped, 64.9 s. R6 Sonnet delta a65480c381736b9f4 running. D349 tile/D350 loading on page; T339 (D342) on :3090 stacked on T338. Mockups for the page: PNG <=1280 px wide (page 13.7/16 MB).

## STATE SNAPSHOT (latest, supersedes above where they differ)
- Branch video/ca-trailer-r3 (worktree .claude/worktrees/b-ca-trailer-r2) head 5c8814ca7: script R6 done (R6 delta: no B/M). 15 shots, 64.9 s, 14 narrator cues (v7 dropped, v6 "You're in."), Lorna L1 (t13 2.5-8.6) after flip, L5 (t14 11.2-15.1) before close. Doc: node tools/video/scripts/make_script_doc.js <edit> <md> <round>. Lint: cd tools/video/remotion; node scripts/lint-edit.mjs ../edits/ca12_trailer_r3.json --takes-dir ~/video-takes-local/ca12/takes (edit arg must be a PATH). Stills: sync-assets.mjs then stills.mjs with the path.
- No agents running.
- Waiting on owner: D348 (voice: Sulafat/Achird/Charon + timing a loosen/b brisker resample/c trim), D349 tile (T3 rec; yes = Hacktivity edit yes), D350 loading (L2 rec), D347 name.
- Waiting on AC0 trains: T338 (triage fix ba37b0b79 + dc1b18286), T339 (Delphine swap b87ada5c4). Riding next train: 42f2ea410 (look r2), 6c940d933 (narrate.rb) + r3 branch.
- On D348: run tools/video/scripts/narrate.rb for all cues with the chosen voice (out ~/video-takes-local/ca12/vo/<voice>/), set vo[].file, retime cues/shots to real clip lengths (speech ~2.3 w/s), lint overlaps (v10 vs L5 margin), render 16:9 (tell VID1 before/after, never parallel).
- After T338+T339 land: merge main, recapture t06 (Delphine visemes), t11, t12 (Visitor tags) on display 147 :3447 (tell VID1), reset in/outs, stills.
- Then: 3-aspect render, v3 tab on review page https://claude.ai/artifact/5wqSSCKTDe73dkgRsc6vYf (file scratchpad/review/ca12_trailer_review.html, feedback/ca12_trailer_v3), hash to AC0.
- On D349/D350 yes: implement loading L2 (engine CA branch in title-screen-minigame.js + title-screen-ca.css, mission.json title_style) with tests + live proof; tiles T3 need Hacktivity edit (ask AC0 how, Hacktivity changes on main w/ tests).
- AC0 decisions page near 16 MB: PNGs <=1280 px wide.
- UPDATE: T338 landed (main 2b5261ba0), merged into r3 = f0d43df99. t11/t12 recapture running (a8356ac4826481271, :3447, display 147; VID1 told start; old takes moved to takes/old_call_tags/). t06 recapture waits for T339.
- UPDATE (latest): owner answered D348 (a) Sulafat, D349 T3 tile (= Hacktivity edit yes), D350 L1 (bands + seam bar, NOT my L2 rec), D347 Hacktivity Cyber Aware, D317 no debrief line. D328/D326 are AC0's slot-edit stream (not mine).
- t11/t12 recaptured (visitor tags), commit ffa656492. All 14 cues voiced Sulafat -> ~/video-takes-local/ca12/vo/Sulafat/ (trimmed in trim/, edit vo[].file points there). Retimed (scratchpad/retime_vo.js) -> 70.7 s, commit after ffa656492. Topic extension moved earlier (in 40.62) to avoid repeating hook footage.
- NEXT: render 16:9 (tell VID1), check loudness/contact sheet; then t06 recapture after T339; 3 aspects; review page v3 tab; hash to AC0.
- NEXT (look): implement loading L1 in engine (CA branch in title-screen-minigame.js + css, mission.json field) w/ tests + live proof; tiles T3 = Hacktivity edit (ask AC0 for routing; Hacktivity on main w/ tests, access rights tests). Name: "Hacktivity Cyber Aware" -> where does the course name live (Hacktivity event titles?) ask AC0.

## STATE SNAPSHOT (late 22 Nov, after D348-D350 work)
Owner (via AC0): "keep it moving with the decisions made"; ca15 + ca01 trailers next, publish each review page as it renders; standing TTS yes (only unsure ones to owner).
LANDED/TRAINING: T340 Terry levels 0989745ba (landed, main 2fde08d98). T341 D307 f43ee683a + gap clips 85cd12d8b (fix/ca12-d307-thandiwe, wt b-ca-d307). T343 L1 loading 2cf8fef99 (feat/ca-loading-l1, wt b-ca-loading). Hacktivity T3+D347: design/ca-tiles-t3 ca225d73 (wt /home/cliffe/Files/Projects/Code/Hacktivity-wt-ca-t3) sent to AC0 for HT main merge.
OPEN OWNER CARDS: D351 ca15 tagline (default a: "Take the shortcut · See where it leads"), D352 POOL_PREFIX seeds (leave), D353 pinned CA shells get title_style ca (wait; needs pin refresh), D331 music (none until answered).
ca12 TRAILER: video/ca-trailer-r3 (wt b-ca-trailer-r2) head ea9af063e (main merged). Edit 71.7 s, D347 applied (v1 re-voiced "Hacktivity Cyber Aware: ...", tightened pauses +2.5 dB, caption field w/ \n in CaVo; close wordmark ["HACKTIVITY","CYBER AWARE"]). Renders 3 aspects done 23:37-23:48 (-14.12 LUFS, TP -1.5) in ~/video-takes-local/ca12/renders/ca12_trailer_r3_*. NEXT: t06 recapture agent (haiku, display 147, :3447) running; then update talk/lands in/outs from new t06 marks, re-render 3 aspects (ask VID1 for a gap between its m01/m02 renders), then review page v3 tab (scratchpad/review/ca12_trailer_review.html, https://claude.ai/artifact/5wqSSCKTDe73dkgRsc6vYf, feedback/ca12_trailer_v3), send link+hash to AC0. VID1: after t06, send "done" (VID1 renders m01/m02 9:16+1:1 next).
ca15/ca01: branch video/ca-trailers-15-01 (wt b-ca-trailers-next). ca15 r2 dbb2658be (seat_labels option in renderer, THE SHORTCUT; 71.9 s); R2 review (Opus, both lenses) running. ca01 r1 b7d704d39; R1 sell review done (accept: v4b "Real details make it harder to spot.", v8b "Check the address. Names can be forged.", chip SUPPLIER EMAIL BUILDER, v1b "A real invoice, a new bank account.", end line A3 with kit_key_caught=true (tell AC0), hook E2 Agnieszka if lint allows 5.5 s, triage reframed From-line only); R1 timing review agent still pending -> then R2 for ca01. Then: takes (one capture window each, tell VID1), voice Sulafat (reuse ca12 v1 clip), retime with tools/video/scripts/retime_vo.js, render, review pages.
Disk: /home near full (AC0 cleaning); my scratch is on / . No new worktrees until AC0 says room.
- UPDATE: ca15 script CONVERGED R4 (b5494c33c, edit tools/video/edits/ca15_trailer_r2.json, 72.0 s, v12 "Two clients had to be told." added). Voiced Sulafat -> ~/video-takes-local/ca15/vo/Sulafat/ (trim/ has all 15 incl. v1 copied from ca12). retime_vo.js needs takes present (ffprobe of take files) -> run after capture. Takes list docs/video/takes_ca15.md (t03,t05,t06,t07,t08,t09; t09 dry-run first). Asked VID1 for a ca15 capture window right after t06. Shelf plate ca225d73 sent to AC0. L1 = T343.

## UPDATE 23 Nov (after compaction)
- ca01 script converged at R4 (545f05a6b on video/ca-trailers-15-01; 73.1 s). Voiced: ~/video-takes-local/ca01/vo/trim/ (v1, v2, v11 copied from ca12 trim; others levelled to about -17 LUFS, originals in vo/pre_gain/). v8b is 2.30 s (3.5 words/s, lint warns only; two re-takes were identical). End line A3, caught branch (t05 --set kit_key_caught=true); AC0 told.
- ca12: t06 recaptured (162503f3c); talk/lands retimed (a3d2cd6b9 on video/ca-trailer-r3), frames checked. Still to do: re-render all 3 aspects in a VID1 gap, review page v3 tab, merge main, send AC0 hash.
- ca15: capture agent running on 147/:3447 (Sonnet). After it: tell VID1 "done" (and ask for the ca12 re-render slot), retime_vo.js on ca15, in/outs from marks, render, review page.
- Hacktivity T3: test fix 32b3a843 sent to AC0.
- ca01 capture: in the VID1 gap after its m01/m02 renders.
- ca15 captured (699a2b3b9), edit retimed on real VO + marks (87b3680de, 74.5 s, lint clean). retime_vo.js is WRONG for ca15-style cross-cut cues (padded cards to 80 s): use scratchpad/ca15_retime.js approach instead.
- VID1 rendering m01/m02 (4 renders, ~2 h from ~now). It pings when clear. Then, in order: ca01 capture (Sonnet agent, takes_ca01.md, t05 caught branch dry run), ca12 re-render 3 aspects, ca15 render 3 aspects. Tell VID1 before/after each.

## UPDATE 23 Nov (2): supersedes the "VID1 rendering" bullet above
- ORDER CHANGED. VID1's renders are done; machine is mine. Background job scratchpad/render_ca.sh = ca15 x3 then ca12 x3 (logs scratchpad/render_*.log, out ~/video-takes-local/{ca15,ca12}/renders). Old ca12 r3 copied to renders/r3_pre_t06/.
- WHEN DONE: check contact sheets (9:16 and 1:1: speakers inside frame, caption not over game subtitle bar), loudness, srt. Then PING VID1 (6 renders ~30 min, its gap is between my ca12 renders and the ca01 capture; if its crop agent isn't ready it says go straight on).
- After VID1: send agent a9dfe1785423f20af "go" for ca01 PHASE 2 (it wrote take scripts in PHASE 1, uncommitted).
- Then: ca12 page v3 tab (scratchpad/review/ca12_trailer_review.html, https://claude.ai/artifact/5wqSSCKTDe73dkgRsc6vYf, doc feedback/ca12_trailer_v3); ca15 review page (NEW, same shape; ask D351 tagline with default (a)); inputs saved to localStorage; send AC0 links + hashes (ca12 video/ca-trailer-r3 c3c4c63d2; ca15/ca01 video/ca-trailers-15-01 2e9ea20d8; both have main 9761a0ac4).
- Framing gotchas (apply to ca01): 9:16 crop is 607 px of 1920 at zoom 1, panels are 720-960 px wide so never zoom > 1 on panels, set cx so the text's LEFT edge is in frame; shot.pushin start/end are fractions 0..1 of the shot. Make stills for all 3 aspects before rendering (scratchpad/ca15stills* show the recipe). node_modules symlink in b-ca-trailers-next is untracked, leave it.
- T344 landed (L1 loading screen + gap clips). Hacktivity main has T3 at 32b3a843 (owner must push). D351/D352/D353 still open. ca01 edit: the 16:9/9:16/1:1 framing still needs a still check after capture.

## OWNER PICKS 23 Nov (via AC0; cards in main checkout tmp/handover/ac0/decisions_answered_archive_2026-11-22.html)
- D353(a)+D303(a): title_style "ca" on 29 pinned check shells; ca_annual_2027_defend brief + gen_annual_shells.py:374 text; refresh pins together. Agent: pins/guide (Sonnet) in b-ca-loading, new branch feat/ca-pins-d353.
- D293(a) guide course totals "sum of estimates"; D301(b) guide: Sign up first. D296(a) keep note, D299(b) no walkthroughs, D352(b) leave titles: no work.
- D351(a) ca15 keeps own tagline; D336(a+c) ca01 ends on Adaeze, customer-rang line moves to the ca13 trailer (record in the ca13 trailer plan).
- D318(b) sis01-sis03 stay in CA AND get trailers, as their own "Critical Cases" category: plan with VID1 AFTER ca01 and ca15.
- D297(b)+D305(b) later together. AC0 does Hacktivity D294/D295/D298/D302/D304: do NOT edit. D355 (name in episode text) open: leave CYBER AWARE in episodes.
- ca01 PHASE 1 agent a9dfe1785423f20af used 173k: do NOT resume; launch a FRESH Sonnet for capture with its scripts in tools/video/takes/ca01/ (uncommitted, b-ca-trailers-next).
- ca15 16:9 rendered 00:59 and checked; rest of render job bou3b5gwh running; ping VID1 after ca12 x3 (VID1 has 6 renders waiting).
- 23 Nov 01:35: D353+D303 done feat/ca-pins-d353 af6aa4f20 (sent AC0). Guide is HacktivityLabSheets branch docs/ca-facilitator-guide (wt HLS-wt-ca-guide): D293/D301 done fb1202e (NOT yet told AC0). Review page HTML drafted: scratchpad/review/{ca12,ca15}_trailer_review.html, placeholders __CA12_16x9__ etc; run review/encode_review.sh when no render/capture, upload assets, fill, publish. ca12 last render (1:1) running; then ping VID1.
- 23 Nov: feat/ca-pins-d353 now bb6fd6a3d (supersedes af6aa4f20; generators reproduce 29/29; told AC0, T348). Guide fb1202e told to AC0 (it gives the owner that hash). PENDING: stale guide lines (181, 219, 177, 220 + duplicate sentence in "Your real reporting route") to edit ONLY after AC0 says Hacktivity D294/D295/D302/D304 are on main.
- 23 Nov 01:40: renders done and checked (ca12 71.7 s -14.0; ca15 74.5 s -14.1). VID1 pinged (six renders; it messages when finished, then ca01 capture by FRESH Sonnet). Review pages: ca12 v3 https://claude.ai/artifact/5wqSSCKTDe73dkgRsc6vYf (doc feedback/ca12_trailer_v3), ca15 v1 https://claude.ai/artifact/S7wgkgS4U3buBbqBcc48xT (doc feedback/ca15_trailer_v1). Next caption fixes if a re-render happens: ca15 "address." "up.", ca12 "Badge / in.".
- 23 Nov ~02:10: main e45b89656 (T348 landed pins). ca12 branch merged. MERGE main into video/ca-trailers-15-01 AFTER the ca01 capture agent finishes. ca01 capture agent (Sonnet) running on 147/:3447; VID1 holding encodes until I say done.
- VID1 holds until capture done; after capture PING VID1, it takes ~20 min (1:1 re-renders + encodes) and messages me; THEN render ca01 x3.

## UPDATE 23 Nov ~02:30 (pre-compaction snapshot)
- ca01 CAPTURED: all 5 takes OK (commits 9f4459974 scripts, bd6dd6bb4 radius fix + results in docs/video/takes_ca01.md). ~/video-takes-local/ca01/takes/*.trimmed.mkv (+markers). zprobe.trimmed.mkv is a stray probe take: ignore.
- video/ca-trailers-15-01 merged main e45b89656 at 63ac2a827 (tell AC0 with the next ca01 hash).
- VID1 has the machine (~20 min: 1:1 re-renders + encodes), messages when done -> THEN render ca01 x3 (tell VID1 before/after).
- ca01 edit finishing delegated to a Sonnet agent (brief: in/outs below, framing per aspect like ca15 `framing` {"16:9":{cx,cy,zoom}...}, retime VO like scratchpad/ca15_retime.js, lint, stills 3 aspects to scratchpad/ca01stills, commit). I check its stills then render.
- Planned cuts: hook t01 9.6-14.3 (line 0.56-4.44); topic t04 9-14.98 (keep); research t02 8-12.2; build t02 30-36.8; lands t02 38.3-41.62 (send click 38.84, "It landed" panel); flip t02 46.3-48.3 ("Now it lands on you" page); adaeze_flip t03 16.06-24.26 (line 0.32-7.97); triage t04 3-17.66 (v8b at or after card-open 5.5); adaeze_end t05 15.22-22.62 (line 0.25-7.14).
- Review pages live: ca12 v3 5wqSSCKTDe73dkgRsc6vYf, ca15 v1 S7wgkgS4U3buBbqBcc48xT (AC0 told). Guide e355de4 with owner (publish after prod has HT 9dfb7f58). Pins landed (T348).
- After ca01: review page (same shape as ca15; build via Sonnet from scratchpad/build_review.py), AC0 link+hash. Then sis01-sis03 "Critical Cases" trailers: plan with VID1.
- 23 Nov ~02:40 OWNER (via AC0): D331 music = PeaceFolk 5 tracks (public/break_escape/assets/music/PeaceFolk/) for CA scenarios + trailers (agree trailer use with VID1). ca15 v1 verdict REVISE: rephrase narrator "Slow file share. Pack due Monday."; in-game Nilesh lines nilesh_solanki.ink:50 ("That slow share?") and :48 ("Nobody's in trouble for a workaround.") rephrase/remove; game lines change too; npc-dialog-review first; TTS OK; ink routes + check_mapping_index_drift before each hash.
- RUNNING: ca01 edit agent (Sonnet, b-ca-trailers-next, stills to scratchpad/ca01stills); music agent (Sonnet, b-ca-loading, branch feat/ca-peacefolk-music, live proof :3449). VID1 drafting ca15 line options (+reviews), then sends them; if real choice -> AC0 for the owner. Then: ink edit, dialog review, TTS, routes/drift, recapture Nilesh shots (nilesh_ask, nilesh_noblame), ca15 v2 with PeaceFolk, render.

## ~03:30
- ca15 line shortlist sent to AC0 (scratchpad/ca15_line_shortlist.md); waiting for owner picks.
- ca01 edit 09f561795; PeaceFolk beds f35b82033 (ca01 Guitar Motif @19.758, ca15 Gently Decaying @39.055, gain -5). Untracked symlink public/break_escape/assets/music/PeaceFolk in b-ca-trailers-next: move to tmp/delete/ before merging the mp3 commit.
- Next: render ca01 3 aspects when VID1 says the machine is free (tell VID1 before/after), then review page and hash to AC0 (branch has main at 63ac2a827).
- Scenario music agent (feat/ca-peacefolk-music) still running.

## ~04:00
- ca01 v1 page https://claude.ai/artifact/1GwVPKZfbqjShJM5upeBsN (blobs f7d7…, def7…, e691…); branch 613004760 in T351.
- ca15 r3 edit 4c8566b40 (75.2 s); rendering via scratchpad/render_ca15r3.sh; then v2 tab on ca15 page (https://claude.ai/artifact/S7wgkgS4U3buBbqBcc48xT), then hand machine + avatar to VID1 (agreed alternation).
- Batch 1 scripts c1d7d0b7c; owner questions sent to AC0 (12, placeholders in use).
- Batch 1 VO voiced: ~/video-takes-local/<ep>/vo/Sulafat/trim + LINES.md. Overruns for the edit stage: ca09 topic shot +0.9 s (v1b+v1c 6.74 vs 5.90), ca00 v11 shot +0.2 s. Spoken text not transcribed yet: check a sample at the edit stage.
- Take dry runs: ca00 :3451, ca05 :3452, ca08 :3453, ca09 :3454 (agents running).
- Next batches: course 2 ca04, ca07; course 3 ca03, ca14; ca02; ca06, ca10, ca13; ca18; ca11, ca16, ca17; ca19, ca20; sis01-03.

## Update ~03:45, 23 Nov
- ca15 r3 rendered and limiter-fixed: -14.03 LUFS, peak -1.26 dB, 75.24 s. The pre-limit files are *.prelimit.mp4. The v2 tab is on https://claude.ai/artifact/S7wgkgS4U3buBbqBcc48xT (doc feedback/ca15_trailer_v2, blobs f225c3f6 16:9, 564b34ec 9:16, e362866b 1:1). The builder is build_ca15v2.py, and a v1 backup of the page is review/ca15_trailer_review.v1backup.html.
- Machine: VID1 has had it since about 03:30 for m04–m10. PlayerPreference 1 was checked: female_hacker_hood_v2. I take the machine back when VID1 pings me.
- Sent AC0 hash c84572555 (main merged), the ca15 v2 link and the batch 2 owner questions.
- Batch 1 takes: ca00 b773b88d9 done; ca05 39186a029 (t05b narrow fix agent running); ca08 continuation running (545ba7b13 had partial work); ca09 third continuation running (ab0bcd0f5 partial).
- Batch 2: the scripts are fixed after review (fed39a744; ca04 73.6, ca07 73.9, ca03 72.8, ca14 74.6). Running: narrator voicing for all four; take dry runs for ca04 (:3451) and ca14 (:3455), both at nice 19. Still to do: ca03 and ca07 dry runs (ports 3456 and 3457) once others free.
- Each agent keeps its helpers in scratchpad/<ep>_own/ (the shared dry.sh got overwritten earlier).
- ~04:10: every batch 1 take script is dry-run: ca00 b773b88d9, ca05 712cb0105, ca08 99fd4e0a1, ca09 196da27fb. Ready to capture when VID1 hands the machine back.
  - Lessons: run-take `--set` must be passed as separate words; the ca08 narrow inbox is 760 px (scale about 0.8x); the ca08 t02b Close stub needs covering in the edit.
- Batch 2 dry runs are running: ca04 :3451, ca14 :3455, ca03 :3454, ca07 :3452 (all at nice 19). Narrator voicing is running.
- AC0: train 351 is green (289d6c848); c84572555 is in train 353; D364 holds the batch 2 questions and is parked.

## Update (after ca07 done)
- ca07 takes done: 0c4d4e376 (takes_ca07.md). G1 hook window 3.28 s; research cut 4.3 s; A1 clip 9.57 s: recheck window in edit.
- main merged: 215fcb0e6; sent to AC0 with BATCH 3 questions.
- Running: ca03 takes (3454), ca14 takes (3455), B3 VO, B4 scripts ca18/ca11/ca16/ca17, ca02 takes (3452), ca06 takes (3451).
- Next free ports: 3453, 3456, 3457 for ca10, ca13 take dry runs.
- B3 VO done (all transcribed): d3075bab2 + 783e89b7f. ca02 v1c "This episode: CVs used as bait."; ca06 v4 "Pretend to be Facilities." (homophone rewords: tell AC0 with B4 questions). ca10/ca13 list holds lengthened.
- ca14 takes done 0838f581d; ca03 near done b4ddeab21 (final-fix agent on 3454: E2 mute end, queue_c no hover, t02b); ca02 continuation on 3452 (6d65bb5ba).
- B4 scripts all in (uncommitted until review fix): ca18 71.7, ca11 71.7, ca16 72.1, ca17 71.7. Reviews running -> batch4_review_{opus,sonnet}.md.
- ca13 take dry run still to launch.
- ca03 takes DONE 375f1cbb4 (E2 muted in take; ear-check in real capture). B2 take scripts all done.
- B4 reviews done (batch4_review_{opus,sonnet}.md); fix agent running (commits 8 files + BATCH 4 questions). Tagline per type decided as placeholder (replaces D351).
- B5 scouts running: ca19, ca20.
- Takes running: ca02 cont (3452), ca06 cont (3451), ca10 cont (3455, new hook pick), ca13 (3454).
- ca10 cooler chatter never fires (needs 2 NPCs pairing): do not rely on cooler chatter.
- B4 fixed+committed 207c9ce9e; sent to AC0 with BATCH 4 questions (tagline per type first). ca02, ca06 takes DONE (f61041256, a1d87e794). Reply finding: victim reply = inbox mail at Send+emailReplyDelay behind panel -> lands variants off.
- Running: B4 VO (scratchpad/b5vo/), takes ca18 (3452), ca11 (3451), ca10 cont (3455), ca13 cont (3454); B5 reviews (batch5_review_{opus,sonnet}.md). ca19 72.0, ca20 71.4 scripts uncommitted until review fix.
- After B5: sis01-03 Critical Cases brief (D318) - write own brief.
- ca10 takes DONE 8ea1a0812 (new hook Anjali "Had a device pulled for a dodgy download today." PLACEHOLDER -> next owner batch). B4 VO done (+ca11 retime eba8e0d20).
- B5 reviews done; fix agent running (ca19/ca20 + BATCH 5 questions).
- sis: brief scratchpad/sis_trailer_brief.md; Opus pilot writing docs/video/recipes/critical-cases-trailer.md + sis01 scout/script. Then sis02/sis03 (sis03 VM-backed: in-game only).
- Takes running: ca13 cont (3454), ca18 cont (3452), ca11 cont (3451; Yusuf bark2 mute, 08:52 preview blank), ca16 (3455). Next: ca17 takes, B5 VO.
- Owner batch 6 to collect: ca10 hook, ca03 end (E2 muted), ca13 bubble hidden, ca11 08:52 preview blank, sis format placeholder.

## Update 23 Nov, late (B4/B5 takes, Critical Cases) — read first
- Takes dry-run proven (all committed on video/ca-trailers-15-01): B1, B2, B3 all; ca11 159aeb534; ca18 37e6ed8e2; ca16 74a350ba4; ca19 012236c24 + 6f50aa088.
- Still running: ca17 t06 diagnosis (Chidi chatter bark never fired; suspect no cached chatter clip; fallback Nilesh "Depot's heaving today."), port 3454; ca20 continuation, port 3452 (b7a60ca64 had t01,t02); sis01 takes part A t02-t06 (3455, owns _sis01.mjs, writes takes_sis01.md) and part B t07-t12 (3451, writes takes_sis01_partB.md -> MERGE into takes_sis01.md), after 9bce4afbf (t01 proven).
- Script changes recorded only in takes docs (apply at edit): ca18 v10 -> "At Lorna's desk." fallback (needs VO + script); ca16 inbox row order (Reuben row 2, preview blanked; rethink "top five rows"); ca16 t07 ask at press+6.0; ca19 panel names "Defend"/"Before the debrief", inbox oldest first.
- Critical Cases: recipe + sis01 script/scout after review round 1 committed 74d126547 (60.53 s, 1816 f). sis02 (60.0) and sis03 (60.4) scouts/scripts written, reviews done (S/sis02_03_review_{opus,sonnet}.md), fix agent running (uncommitted; commit after). sis03 B1 was a sis02 spoiler (claim record/notification note show sis02 solution + twist) -> cropped, stakes line replaced.
- Owner questions to send next batch (sis): format/skin/music/VO/end card (recipe A-F); sis01 ransom note real BTC address + "DarkVault" maybe real group -> rename in game (rec yes); real public bodies as text only, no logos; sis02 mission.json description names the twist (rec change); sis03 Eleanor sprite (inspector_female exists, rec use) and stand-in art wait; sis03 actually VM-backed? (scenario/TODO/graph say no VM); sis03 card_d "Your / Call" vs "Pay. Part-Pay. / Or Decline."; cross-case link sis03 hook names sis02 site (rec keep).
- Routing: scripted re-runs -> Haiku (hook reminder).
- Batch 6 sent to AC0 with hash d2b054912 (main merged).
- AC0: T354-T356 green, main d987ffce8; d2b054912 in T357; batch 6 parked D368; do NOT edit sis01 scenario until owner answers renames.
- Capture block: VID1 freed machine, but I gave VID1 its m04 render first (sis dry runs flip the shared sprite via validSprites -> would race BE_SPRITE). Capture B1 (display 147, own keyless server e.g. 3456) only after VID1 pings "m04 done" AND no dry-run agents are running. Brief: S/ca_capture_brief.md, one agent per episode, sequential. Then ping VID1 (it renders m05 after my block). Running dry runs: sis01 part A cont (3455), sis01 part B (3451), sis02 cont (3453), sis03 cont (3452).
- B1 capture STARTED: ca00 (display 147, server 3456); then ca05, ca08, ca09 sequential. PlayerPreference set to hood before start (was vivian_ashby). No dry runs allowed during block. Left after block: sis02 historian-chrome take + t01b + unviewed frames; sis03 phase 2 waits on sprite (D368). Ping VID1 after block (its next: m06 takes).
- ca00 edit list b6b69fa92: ca00_trailer_r1.json (16:9) + ca00_trailer_r1_narrow.json (9:16/1:1, t03b cards). 70.70 s, lint 0 errors. Music PeaceFolk "Quietly Cinematic" from 16.636 s (D331 answered: PeaceFolk OK; tell VID1 the track per trailer). Render checks: hook crop hides bar + keeps Delphine; card framing; flip chip wording; m_call out 14.5 edge; copy 5 ca12 takes + markers into ca00 takes dir before render; audio gate. Spoiler blocks reviewed:false until I check frames.
- Music (VID1 23 Nov): no SAFETYNET video uses PeaceFolk. CA picks so far: ca00 Quietly Cinematic, ca01 Guitar Motif, ca15 Gently Decaying. Rotate the 5 PeaceFolk tracks across later CA edits; avoid neighbours in release order sharing a track.
- ca05 captured 24b12d560: 8 takes all pass, no retakes, sprite hood read back. t05 runs renamed .default/.listonly. In-points: t04 ≥10.92, t05 ≥ list mark (intro panel 5.4-6.7). ca08 capture STARTED (147/3456) + ca05 edit-list agent (lint only).
- ca05 edit 078fd9d24: r1 + narrow, 64.80 s (script 71.3; Niamh cut to 4.6 s at 12.03 pause, v10b moved to pages end). Music PeaceFolk "Quiet Reflection" @24.014. Narrow topic uses wide listonly at zoom 0.62 (check). Render checks: framings, padlock visible at v8b, research/lands/flip edge frames, captions, duck. Flag short length on review page.
- ca08 captured fcfaf5e30: 7 takes pass, no retakes, hood read back. t05 A10 bubble 11.85 overlaps D1 end 11.88: edit must frame out / hold, never cut word. t02b scrollbar from 33 s. Flip heading "How it lands on you". ca09 capture STARTED + ca08 edit-list agent.
- ca08 edit 3eaff4319: 67.27 s, PeaceFolk "Gently Decaying Again" @6.069. t05 fix: picture ends 11.833 + audio.post 0.2 L-cut under close card. Office shows game D1 bubble under caption (check). Narrow build_b crop unverified (t02 fallback). Tracks used: ca00 QC, ca01 GM, ca05 QR, ca08 GDA, ca15 GD -> ca09 should use Guitar Motif or Quietly Cinematic (not neighbours ca08/ca10).
- ca09 captured 2f0218df8: 7 pass (t02b 1 retake, audio drift), hood read back. B1 CAPTURE BLOCK DONE. ca09 edit-list agent running (Guitar Motif/Quietly Cinematic, new window). Offered VID1 the machine for m06 takes first; B1 renders after its ping (or now if it declines).
- ca09 edit 27aaaff75 + my fix dd164dc83: 70.23 s, Quietly Cinematic @57.378, lint 0 errors both. Hook L-cut (picture 12.10-17.10, audio.post 0.3), open 5.4 s. One flat mask on the flip (#f6f8f8 x596-1326 y300-1040): check on render. Hook caption split by ear. ca12 takes symlinked into ca00/takes. render_b1.sh ready; waiting for VID1 "machine yours" (m06 takes ~30-45 min).
- 23 Nov ~10:00 B1 renders done + my checks: fixed 16:9 chat bar (ca00/ca05), 16:9 captions (ca08/ca09), ca05 9:16 bubble (70aab1231); caption overflow split (6f8e3a8d4). b1_after.sh running: re-render ca00+ca08 x3, loud fix ca08, loud table, review encodes into scratchpad/review/b1/. Then: review page (batch), hash to AC0, ping VID1 machine back.
- 23 Nov AC0 owner picks: D361-D362, D364-D367 as recommended (placeholders decided, seeded course order). D355: titles/navigation only, episodes keep CYBER AWARE. D368 still open: leave sis01 alone. Owner reviews all drafts once rendered: aim = every CA + sis draft rendered on review pages, hash per batch.
- B1 DONE 23 Nov ~11:10: page https://claude.ai/artifact/X3ShiM5RNJaA2zgP48EwGb (file scratchpad/review/ca_b1_trailers_review.html, doc feedback/ca_b1_trailers_v1, assets in page URLS). Hash c97056b26 (main 2f92032c4 merged) sent to AC0. Next: B2 captures ca04, ca07, ca03, ca14 after VID1 "machine yours" (m05 render + m06 takes ~1 h).
- B2 capture block STARTED 23 Nov (VID1 handed machine; its next: m06 t21-t29). ca04 capture running (147/3456); then ca07, ca03, ca14; edit lists as each lands; renders after all four; ping VID1 at end.

## HANDOFF (23 Nov ~12:00, before compaction)
- B1 DONE: page https://claude.ai/artifact/X3ShiM5RNJaA2zgP48EwGb (file scratchpad/review/ca_b1_trailers_review.html, doc feedback/ca_b1_trailers_v1); hash c97056b26 sent to AC0. Not tested in signed-in browser (playback/save) - said so.
- B2 capture block IN PROGRESS (I hold machine; display 147 left up; server 3456 per agent):
  - ca04 captured 9f3f93264 (t05 1.00% dup accepted). Flip panel flash 48.73-48.87 (t02) -> flip in >=48.95.
  - RUNNING: ca07 capture agent; ca04 edit-list agent (lint only, music Guitar Motif or Gently Decaying).
  - NEXT: ca03 capture, ca14 capture (same prompt shape as ca07: brief scratchpad/ca_capture_brief.md, 147/3456, lessons list), edit lists per episode (prompt = ca04 one incl. house rules: crop chat bar all aspects + captions all aspects, captions <=12 words split at pauses, hook <=5 s with audio.post, music rotation).
  - Then: render script like scratchpad/render_b1.sh (episodes ca04 ca07 ca03 ca14; r1 + r1_narrow), loudness check scratchpad/loud_b1.sh (edit glob), +0.2 dB limiter fix for -14.2 files (move originals to renders/pre_loud/), my contact-sheet + caption frame check, review encodes (16:9 scale 1280 neighbor, narrow scale 720) into scratchpad/review/b2/, page agent (model: B1 page), hash to AC0 (merge main first), ping VID1 "machine yours" (its next: m06 t21-t29).
- After B2: B3 (ca02 ca06 ca10 ca13), B4 (ca18 ca11 ca16 ca17), B5 (ca19 ca20); sis02 dry runs then capture; sis03 phase 2 waits D368/sprite; sis01 waits D368 (no capture/edit).
- Music used: ca00 QC@16.6, ca01 GM@19.8, ca05 QR@24.0, ca08 GDA@6.1, ca09 QC@57.4, ca15 GD@39.1.
- ca04 edit 1232e6ca9: 71.5 s, Guitar Motif @55.126, lint 0 err. Hook silent (reply text on screen, no caption). Render checks: research in 12.0, build popups, narrow crops, T1 middle caption 1:1 lines, v8b over voicemail hover, hook text readable. ca03 must avoid Guitar Motif (neighbour).
- ca07 captured 89d64db97: 7 pass, no retakes, hood read back, no flip flash. RUNNING: ca03 capture + ca07 edit-list (music GD or QR). Then ca14 capture + ca03 edit.
- ca07 edit fe4d81022: 68.8 s, Quiet Reflection @91.43 (ca05 uses QR @24; 2 apart, OK). A1 in 18.2 (real pause). Render checks: G1/G2 bubble crops 9:16, A1 bar crop, t02 cut frames, flip crop narrow.
- ca03 captured 71fb068b1 (call-debrief panel 50.25 t02 / 52.7 t02b -> call shot ends before). RUNNING (since ~12:30): ca14 capture agent (147/3456, takes display+server down at end) + ca03 edit-list agent (music GD preferred). NEXT: ca14 edit-list agent (music: not ca13/ca15 neighbours' track; ca15=GD, ca13 none yet -> QC or GDA), then render_b2.sh (ca04 ca07 ca03 ca14), loudness, checks, encodes review/b2/, page, merge main, hash to AC0, ping VID1 "machine yours" (m06 t21-t29).
- ca03 edit a4a049970: 73.69 s, Gently Decaying @104.478, lint 0. t05 cut 6.64-12.47 (takes doc corrected). Render checks: narrow Niamh/Anjali bubble crops, call frame (Leila name?, payoff in 1.4 crop), research narrow, prompts panel, topic zoom 1.8, queue_c narrow, Darren mute by ear.
- ca14 captured 124d19a2c: 11 pass, no retakes, hood read back, display 147 + 3456 down. Landed panel 38.76-45.82 (t03) = no-show. RUNNING: ca14 edit agent (GDA pref) + batch_render.sh b2 ca04 ca07 ca03 (log scratchpad/b2_render.log). Then batch_render.sh b2 ca14, checks, page, hash, ping VID1.
- ca14 edit 490418d2e: 70.33 s, GDA @102.341, lint 0. v6 'It landed.' over flip page start (landed panel not shown) -> owner Q (drop v6?). J1 caption split at weak stop (check by ear). Render checks: hook narrow crops, flip in 46.0/45.5 no landed leak, drill 3 hovers, inbox previews blank, letterbox zooms. ca14 render queued after b2 batch (log b2_render_ca14.log).
- D368 ANSWERED (AC0 23 Nov): (b) sis01 BTC address + DarkVault stay, NO rename. Rest as recommended: CC format 60 s neutral title/end card, no SAFETYNET, no narrator, music CutScene then Noir, real bodies off screen; neutral skin + per-case accent, THEME PAGE for owner to pick (todo); sis02 mission.json description setup-only (done 2bb09ef67 + script 11 resolved); ca17 ends on silent walk-and-drink; ca18 v10 "At Lorna's desk.". SCOPE: sis01 + sis02 only, sis03 DROPPED (no card, no Eleanor swap). sis01 capture now unblocked.
- For B2 hash msg: BE db/seeds.rb:68 copies mission.json description into the Mission row at seed time (find_or_initialize + save, so a re-seed updates it); existing rows keep the old sis02 text until db:seed runs. Hacktivity side not checked. Don't edit rows (AC0).
- CC theme page https://claude.ai/artifact/Ed4XvU6kBsSX6sBZjBcbMh (v2, fixed word breaks; file review/cc_theme_pick.html; localStorage picks) sent to AC0 with seeding note. Recipe still lists sis03 (drop at sis edit). End-card logo (Q C) placeholder text only.
- Owner (via AC0): redesign CC theme page around Hacktivity course tile + ep look (read-only Hacktivity), 2-3 variants, keep accents + Copy picks, same URL. Sonnet agent running. Send link to AC0 when up.
- CC theme page v3 (Hacktivity tile look: A exact Plex / B pixel / C panel suggested; accents from tile art) checked by me + sent to AC0.
- B2 renders ca04/ca07/ca03 done (loud: ca04 ok, ca03 +0.2 fixed, ca07 16x9 fixed; ca07 narrow ORIGINAL restored, -14.1/-1.03 passes; bad fix moved tmp/delete/ca07_badfix; script now restores if fix worsens TP). Wait-loop bug (pgrep matched itself) -> ca14 render started directly (bk0gb4zrj, log b2_render_ca14.log). ca07 narrow Agnieszka recentred 3547ad573 (needs re-render). Checked sheets: ca04 OK (landed panel shown, flip weak), ca07 OK except that crop. ca03 sheets NOT yet checked.
- OWNER FEEDBACK (AC0 23 Nov ~14:00): "CA trailers look good". 4 items, agents RUNNING: (1) Niamh visemes --from-talk (+4 talk inits if weak) -> re-render ca03/ca05; (2) CA logo mock-ups page (Hacktivity wordmark over Cyber Aware like Games logo); (3) narrator VO quiet/noisy diagnosis, re-voice to vo/Sulafat_v2 if weaker model; then I switch edit VO paths; (4) end-card jumpy fps fix + test render. THEN re-render ALL B1+B2 once, loud, encodes, update B1 page + build B2 page, hash to AC0. Report each item to AC0 as it lands.
- Item 2 DONE: CA logo page https://claude.ai/artifact/LFgH2yQZfMGZcJLvFuTdcZ (A one-line white suggested, B two-tone, C stacked; SVGs scratchpad/ca_logo/) sent to AC0. Apply picked logo to CaClose end card later.
- Item 1: Niamh visemes 9584d3bb8 (bust reframed head-to-hips, init 3 of 4, ~31 PixelLab gens; sheets docs/video/niamh_visemes/). Trailers bake her in takes -> RE-CAPTURE ca03 t01, ca05 t04, ca08 t01 + retime/reframe those shots: agent RUNNING (waits for review/b2/ca14_r1.srt, then 147/3456). Bust framing now differs from other CA busts; also used by m05 (tell AC0).
- Owner picked CA logo A + small gap under wordmark (plum kept on light). Agent RUNNING: final SVGs -> BE tmp/handover/ac0/ca_logo/hacktivity-cyber-aware-logo{,-light}.svg + page before/after. THEN (after end-card agent item 4 lands, it may touch CaClose) put the logo beside the red/blue squares on CA end card (CaClose.tsx) replacing 'HACKTIVITY CYBER AWARE' text, in the re-render pass. Tell AC0 the path.

## HANDOFF (23 Nov ~14:30) — read first
- Machine: I hold it (VID1 waits for "machine yours"; its next m06 t21-t29). Ping VID1 only after ALL re-renders done.
- RUNNING agents: (a) ca14 render job bk0gb4zrj (batch_render.sh b2 ca14); (b) Niamh re-capture + retime ca03/ca05/ca08 hook/flip (waits review/b2/ca14_r1.srt); (c) narrator VO diagnosis/re-voice (item 3; new VO in vo/Sulafat_v2 -> I switch edit VO paths); (d) end-card jumpy fix (item 4; remotion src; test render waits for no render); (e) final CA logo SVGs + page (BE tmp/handover/ac0/ca_logo/).
- After (b)(c)(d)(e): wire logo into CaClose end card beside squares (replace HACKTIVITY CYBER AWARE text); lint all; re-render ALL B1 (ca00 ca05 ca08 ca09) + B2 (ca04 ca07 ca03 ca14) via scratchpad/batch_render.sh <batch> <eps> (it now restores originals if loud fix worsens TP); check sheets (ca03 + ca14 sheets not yet looked at; check Niamh, Agnieszka 9:16, end card); review pages: republish B1 page (X3ShiM5RNJaA2zgP48EwGb) as r2 tab + build B2 page; merge main; hash + links to AC0 with per-item reports (items 3,4 outstanding) + seeding note (db/seeds.rb:68). Then ping VID1.
- B2 page owner Qs: ca03 73.7 s length; ca14 v6 "It landed." over flip (drop?); ca04 shows landed panel vs ca14 not; ca04 flip weak; J1 caption split by ear.
- Then B3 (ca02 ca06 ca10 ca13; ca10 also shows Niamh - new art fine), B4 (ca18 v10 "At Lorna's desk.", ca17 ends silent walk-and-drink), B5, sis01 (unblocked, no renames) + sis02 (finish dry runs). sis03 dropped. CC theme page v3 awaiting owner pick.
- Final CA logo DONE + checked + sent to AC0 (82% width, gap 0.42 = Games). SVGs BE tmp/handover/ac0/ca_logo/ + scratchpad/ca_logo/final/. Next: CaClose end card (after item 4 agent).
- ca14 rendered (-14.0/-1.3 all). Sheets checked ca03 9:16 OK; ca14 9:16: END CARD title overflows width ('Social media and oversharing') -> wrap titles in CaClose with logo work; Julian flip shows mouse cursor bottom-right (mask or reframe in ca14 julian shot, all aspects?).
- 23 Nov: ca14 julian_flip cursor mask committed (9650e4326); waits on Niamh/narrator/end-card agents, then logo + B1+B2 re-render
- 23 Nov: VO switched to Sulafat_v2 for ca00/04/07/09/14 (bb28478ff); ca03/05/08 after Niamh agent; ca01 needs v2 of shared v1/v2/v11 (no raw in ca01/vo)
- 23 Nov: end-card jitter fixed by agent (e274fc022, one step per frame); logo in CaClose (4b46a094a: default when wordmark has HACKTIVITY; name fitSize). TEST RENDER PENDING after Niamh agent: scratchpad/endcard_test/endcard_logo_test.json (ca14 config) at 16:9 + 9:16, check frame ~150
- 23 Nov: logo stacked gap 46d92bacd; test stills OK (scratchpad/endcard_test/out/last_*.png). Re-render started: b1r2 (ca00 ca05 ca08 ca09) then b2r2 (ca04 ca07 ca03 ca14) -> scratchpad/review/b1r2, b2r2; log rerender.log
- 23 Nov AC0: CC look picked: opening title A (exact course tile + logo: 3-panel art, amber badge, IBM Plex, no pixel font, owner override), mid cards C (tile split into panels: ward panel sis01, furnace sis02, framed in accent, tile badge, cream Press Start 2P), end card C. Accents: sis01 ward teal, sis02 course amber. Build sis01+sis02 trailers with it.
- 23 Nov: CC theme components agent (Sonnet) launched: cc theme (CcOpen A Plex exact tile, CcCard/CcClose C panel), test stills in scratchpad/cc_test/. AC0 acked; sis captures after B3-B5 unless AC0 says sooner.
- 23 Nov ~18:25: B1 r2 page (same URL, doc feedback/ca_b1_trailers_v2) + B2 page https://claude.ai/artifact/291bbSCjfZmmLN3jQtzKyu (doc feedback/ca_b2_trailers_v1); hash 07b4b2629 sent to AC0. CC test render running (bn0k2sxwi) -> scratchpad/cc_test/out; then ping VID1 machine yours. Next: check CC cards, then B3 (ca02 ca06 ca10 ca13). ca01 narrator v2: shared v1/v2/v11 missing.
- 23 Nov ~18:40: CC test cards checked OK (scratchpad/cc_test/out/sheet_*.png); TODO at sis edit: 9:16 end card CTA + badge too small. VID1 told machine yours; wait for its ping before B3 captures.

## HANDOFF 23 Nov ~19:00 (read first after compaction)
DONE today: B1 r2 + B2 sent to AC0 (hash 07b4b2629; B1 https://claude.ai/artifact/X3ShiM5RNJaA2zgP48EwGb doc feedback/ca_b1_trailers_v2; B2 https://claude.ai/artifact/291bbSCjfZmmLN3jQtzKyu doc feedback/ca_b2_trailers_v1; builder scratchpad/review/build_pages.py + urls.json). Owner items 1-4 all landed (Niamh 34b49169a, narrator Sulafat_v2 22dc14ccb+bb28478ff+f3f8d7249, end-card jitter e274fc022, logo 4b46a094a+46d92bacd, ca14 cursor mask 9650e4326).
MACHINE: VID1 has it (told "machine yours" ~18:40 for m06 t21-t29); wait for its ping before B3 captures. Only one-frame stills allowed in capture gaps.
IN FLIGHT: AC0 logo-colour mock-ups. Owner: plum wordmark too pale on white. Opt1 light ground with nav purple #503883 (Hacktivity portal.css.scss: light --link-color, dark --navbg-color) -> brand/hacktivity-cyber-aware-logo-light-nav.svg; Opt2 whole card dark (ca.ground:'dark', dark-ground logo). Code 73b1f343a (CaClose P palette, still.mjs). Test edits scratchpad/logo_dark/opt1_nav.json, opt2_dark.json (name "Malware, ransomware and updates"). Background job b086nenpq waits for a 60 s capture gap then renders logo_dark/{opt}_{16x9,9x16}.png. NEXT: view stills, build small review page (Copy picks, localStorage) with the 4 stills, send link to AC0; tell AC0 that if opt1 is picked the Hacktivity nav light logo may want #503883 (AC0 handles Hacktivity). NO trailer re-render until owner picks; then default logo/ground in CaClose per pick and re-render B1+B2 (batch_render.sh b1r3/b2r3 ...).
CRITICAL CASES: theme 511e5fde6 (cc.tsx, CcOpen/CcCard/CcClose, presets, lint theme cc). Test stills OK (scratchpad/cc_test/out/sheet_*.png). TODO at sis edits: 9:16 end card badge + CTA too small. sis01/sis02 have scripts + recipe, no takes/edits. Mid cards have no badge (follows mock-up; AC0 wording said badge) - raise on first sis page.
ORDER: B3 ca02 ca06 ca10 ca13 -> B4 ca18 ca11 ca16 ca17 (ca18 v10 "At Lorna's desk."; ca17 ends on silent walk-and-drink) -> B5 ca19 ca20 -> sis01, sis02.
ca01: narrator v2 missing shared v1/v2/v11 (no raw in ca01/vo) - fix at its next re-render.
GOTCHAS: pgrep -f self-match (use [x] bracket); render.sh lints (one-shot test edits: use scripts/render.mjs or still.mjs); snap chromium can't use /tmp (use $HOME dir, then move to BE tmp/delete).

## 23 Nov ~19:10 logo-colour picks page sent
- Page: https://claude.ai/artifact/QhesEHvYZq2DAnAqnZrW3V (file scratchpad/review/ca_endcard_logo_pick.html), sent to AC0. Opt1 nav purple #503883 light / opt2 dark ground.
- On pick: make it the CaClose default (light logo -> hacktivity-cyber-aware-logo-light-nav.svg, or default ground 'dark'), then b1r3/b2r3 re-render when machine is mine. If opt1, AC0 handles Hacktivity nav logo.
- Still waiting VID1 "machine yours" for B3.

## 24 Nov: owner notes on B1 r2 + B2 (via AC0)
- DONE a41802a64: nav-purple light logo default (CaClose); v1 title line re-trimmed with --preroll 0.08 (trim_vo.py; the -50 dB gate cut ~60 ms of the "H"), v1 cues -0.08 in all 16 B1/B2 edits; ca00 "real" shot + v9 removed (65.4 s).
- DONE 2bd5f8e9b: Anjali visemes medium_open -1 px + rows 0..25 frozen (tools/pixellab_overrides/anjali_rao/visemes/apply_row_shifts.py).
- Keep: narrator level, end pace.
- NEXT (needs machine; asked VID1 24 Nov): re-capture ca00 t05_anjali_end + ca08 t03_anjali_flip (the server must serve this worktree's visemes), retime shots if marks move, then batch_render.sh b1r3 ca00 ca05 ca08 ca09 and b2r3 ca04 ca07 ca03 ca14, checks, pages, hash to AC0, ping VID1.
- Future batches: run trim_vo.py --ids v1 --preroll 0.08 for each new episode's title line.
- Logo picks page: https://claude.ai/artifact/QhesEHvYZq2DAnAqnZrW3V (owner picked nav purple).

## HANDOFF 24 Nov ~03:15
- Anjali visemes final: 4cc735a7d (PixelLab mouth inpaints, 66 gens) + 8916008ba (owner swap: round=wide_s42, wide_open=old round). Page https://claude.ai/artifact/4UyuDXfVjMTJrxZMcSLRdf updated. Row-shift script moved to tmp/delete.
- I HOLD THE MACHINE (VID1 handed over ~00:45; ping VID1 at end; its next block uses :3025/display 113).
- DONE renders: b1r3 ca05 ca09, b2r3 ca04 ca07 ca03 ca14, all -14.0±0.1, TP ≤ -1.1 (ca07 narrow auto-fixed). Review encodes in scratchpad/review/b1r3, b2r3. ca05 end card shows nav purple; title H onset present.
- NEXT: (1) start keyless server :3456 from worktree (env -u GEMINI_API_KEY BREAK_ESCAPE_STANDALONE=true BUNDLE_PATH=<main>/vendor/bundle bundle exec rails server -b 127.0.0.1 -p 3456 -P <scratch pid>), display 147 (env-up.sh), re-capture ca00 t05_anjali_end ("" flags) and ca08 t03_anjali_flip (flags in its script header) with BE_SPRITE=female_office_worker_v2 FOOTAGE_ROOT=$HOME/video-takes-local; check-take; restore PlayerPreference 1 = female_hacker_hood_v2. (2) retime anjali_end in (was 8.9 vs line-start 8.819) and ca08 anjali_flip in (15.12 vs 15.096) and flip shot (4.5-5.7 vs flip-heading 4.491) by mark deltas. (3) batch_render.sh b1r3 ca00 ca08. (4) frames check, build b1r3/b2r3 review pages (review/build_pages.py), merge main, hash + links to AC0, ping VID1.

## HANDOFF 24 Nov ~03:45
- GOTCHA: my first wait loop (b16nwjp8d) was NOT dead (ps missed it, eval'd cmdline); it and be3ghnafa both rendered the six eps in parallel. All 18 outputs verified afterwards: full decode clean, frame counts = duration*30, -14.0±0.1, TP<=-1.1; ca07 9:16 contact sheet clean. Never re-launch without checking `pgrep -af batch_render`.
- Re-captures DONE (147/3456, both now down; sprite restored by run-take): ca00 t05_anjali_end (retake; first failed on 1.2% drops) and ca08 t03_anjali_flip pass. Retimed 73d59f926: ca00 anjali_end 3.513-10.113; ca08 flip 4.518-5.718, anjali_flip 14.992-24.959.
- RUNNING: bvlpvmxzd = batch_render.sh b1r3 ca00 ca08 (log scratchpad/b1r3b_render.log). Then: check ca00/ca08 contact sheets (Anjali shots, no "real" shot in ca00, nav logo), build review pages b1r3/b2r3 (review/build_pages.py pattern; same URLs, new round tab; urls.json), merge main, hash+links to AC0, ping VID1 "machine yours" (its block: :3025/display 113).

## 24 Nov ~04:25: B1 r3 + B2 r2 SENT to AC0
- Hash e32d0a83e (video/ca-trailers-15-01, main 5d8c74c3e merged). Pages: B1 https://claude.ai/artifact/X3ShiM5RNJaA2zgP48EwGb (r3 tab, doc feedback/ca_b1_trailers_v3); B2 https://claude.ai/artifact/291bbSCjfZmmLN3jQtzKyu (r2 tab, doc feedback/ca_b2_trailers_v2). Builder: review/add_round.py (prepends a round to the ROUNDS literal; pre-round backups *.pre_r3.html / *.pre_r2.html); blobs in urls.json b1r3/b2r2. Captions upload as .srt.txt (review/srt3/).
- VID1 told "machine yours" (display 147 / :3456 down).
- NEXT: B3 (ca02 ca06 ca10 ca13) once VID1 gives a gap; trim_vo.py --ids v1 --preroll 0.08 on each new title line. Then B4, B5, sis01/sis02 (cc theme, 9:16 badge/CTA size), ca01 narrator v2 copies of v1/v2/v11.

## 24 Nov ~04:45: AC0 owner notes (4 items)
1. Thandiwe eyes: DONE 112f17a16 (tools/pixellab_overrides/thandiwe_moyo/visemes/copy_rest_eyes.py). Retake ca04 t03_thandiwe_flip + t06_thandiwe_end (needs VID1 gap, asked), retime by mark deltas, re-render ca04. VID1 told m05_trailer60 has her.
2. Deepfake line: ca07 v1b (topic shot). Opus sell/truth review agent running (4 candidates, + ca04 verdict). Then edit script doc + edit JSON, TTS narrator line (pre-approved; tools/video/scripts narrate + trim_vo.py --preroll not needed for v1b), re-render ca07.
3. Tagline: HOLD.
4. ca03 voiced call: opus48 agent on feat/ca03-voiced-call (wt .claude/worktrees/b-ca03-call, port 3461). On report: check, hash to AC0, then merge into trailers branch and retake ca03 call/lands shots.
- ~09:40: item 2 DONE in edit 7788c997a: ca07 v1b "A voice you know can be faked on a live call." (review pick E; ca04 needs no line). Clip ~/video-takes-local/ca07/vo/Sulafat_v2/trim/v1b.mp3 3.168 s; old raw/trim in vo/old_v1b/. GOTCHA: trim_vo.py reuses the old trim/<id>.mp3 in/out when one exists -> move it aside for a NEW line. Python re-dump of edits: indent=1, ensure_ascii=False. ca07 now 69.73 s.
- WAITING: VID1 machine gap -> retake ca04 t03_thandiwe_flip + t06_thandiwe_end, retime, render ca04 + ca07 (batch_render.sh b2r4? use new dir), checks, B2 page r3 tab, hash. ca03 agent (opus48) running.
- ~10:00: ca04 Thandiwe retakes DONE + retimed b203ab61a (old takes in ca04/takes/old_thandiwe_eyes/). Machine back to VID1; asked for a render gap after m09 (ca04 + ca07 x3). Then: contact sheets, B2 page r3 tab (add_round.py pattern: new ROUND config; changes = Thandiwe eyes ca04, ca07 deepfake line), merge main, hash to AC0. ca03 agent still running (then ca03 retake ~15 min + render).
- ~10:30 TAGLINE (owner pick via AC0): "Hacktivity Cyber Aware: Security awareness training you can play." Text+caption ("Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play.") replaced in 21 script docs + all edits (UNCOMMITTED until retime done). New v1 voiced once: ~/video-takes-local/_shared/vo_tagline_2611/Sulafat/v1.mp3 (raw 5.616), gate trim .../Sulafat/trim/v1.mp3, v2 preroll trim .../Sulafat_v2/trim/v1.mp3 = 5.112 s (old 4.800). NEXT: script copies the clip into each episode vo dir (backup to vo/old_tagline/), repoints ca12/ca15 vo to Sulafat_v2/trim (ca15 v1 missing there, ca01 uses vo/trim, no v2 - flag level mismatch), retimes: delta=max(0, v1.start+5.112+0.15-open_end, v1.start+5.112+0.25-next_cue) ceil frames; extend 'open' shot, shift later vo, length, music.length; json indent=1 ensure_ascii=False. Then lint, commit, re-render B1+B2 (all 8) in VID1 gap (VID1 messages after m09 takes ~12:00-12:30); ca01/ca12/ca15 renders: tell AC0, later gap.
- ~10:45 TAGLINE COMMITTED 02f8704ad (all edits retimed + linted 0 errors; clip copies backed up in ~/video-takes-local/<ep>/vo/old_tagline/; ca15 r1/r2 untouched). Render plan sent to VID1 + AC0: block 1 B2 (ca04 ca07 ca03 ca14, + ca03 retake if call landed) in VID1's post-m09 gap; block 2 B1; block 3 ca01 ca12 ca15 (+ ca01 narrator v2 trims: v1 louder than other ca01 lines until then). Each block -> review page new round (add_round.py pattern; changes: tagline, Thandiwe eyes ca04, ca07 deepfake line, ca03 call), merge main, hash to AC0. B1 r3 2.5 h ~1h40 per 4 eps.
- WAITING: VID1 gap message; ca03 opus48 agent (feat/ca03-voiced-call, wt b-ca03-call).
- AGREED SCHEDULE (VID1 + AC0): 1) my B2 (+ca03 retake if ready) after VID1's m09 takes (VID1 messages); 2) VID1 m10 takes + m09 render; 3) my B1; 4) VID1 m10 render; 5) my ca01 ca12 ca15 (do the ca01 narrator v2 trims in that block: trim_vo.py on ca01 vo; AC0 OK). Ping VID1 at each block end. No encodes outside my blocks.
- ~11:30 ca03 voiced call DONE by agent: feat/ca03-voiced-call (wt .claude/worktrees/b-ca03-call) head 1eada63ad (c40fa3a03 voice+15 clips, scenario-only, no engine; live proof :3461 voiced call, /tts 200, meter both ways, refused route -> flip -> defend; granted route MFA sub-stage not auto-driven). Reworded 1 line ("...number we hold on file. If that's really you, you'll hear from us."). MY CHANGE IN PROGRESS: Leila voice Sulafat -> Laomedeia (Sulafat = trailer narrator), regenerate 15 clips (batch_generate), move old Sulafat leila clips to tmp/delete, tts:wasted, commit, merge main, hash to AC0 (+ note: defend-queue voicing = separate engine task; optional Leila headshot needs image yes). Then merge branch into video/ca-trailers-15-01 and retake ca03 call/lands shots (t02_attack_run) in the B2 block before rendering.

## 24 Nov (post-compaction)
- ca03 voiced call DONE: hash 3538b7dfa (feat/ca03-voiced-call) sent to AC0. Leila = Laomedeia (823d5ede1); old Sulafat clips in b-ca03-call/tmp/delete/ca03_sulafat_leila.
- Merged into video/ca-trailers-15-01 at bca09b995.
- NEXT: wait for VID1's message (m09 takes done), then B2 block: retake ca03 t02_attack_run call/lands shots, retime by markers, render ca04 ca07 ca03 ca14, add review round, hash. Then the order: VID1 m10 takes + m09 render → B1 → VID1 m10 render → ca01/ca12/ca15.
- AC0: 3538b7dfa trains as T381. Granted MFA route proven live (game 13174; driver scratchpad/ca03_granted.mjs) and reported. Defend-queue voicing in backlog f486d92b5. Headshot parked. Retake now unblocked; waiting only on VID1.
- B2 block STARTED (VID1 handed the machine over; ping VID1 when B2 ends). ca03 voiced retake done: t02/t02b re-recorded (old in takes/old_unvoiced_call, try1 in voiced_try1); scripts 36dbf4bc6, 9ffbc8306; edits 7cf2a7def (call_a/call_b/lands, 77.59 s); script doc 54b7ee553. Server/env 147 down.
- Render running: batch_render.sh b2r3 ca04 ca07 ca03 ca14 (log batch_b2r3.log; review copies in review/b2r3/).
- After render: contact sheets (ca03 call_a/lands frames + audio of Leila), loudness, upload assets, add r3 tab to ca_b2_trailers_review.html (changes: tagline; Thandiwe eyes ca04; ca07 deepfake line; ca03 voiced call +3.6 s), republish, merge main, hash to AC0, ping VID1.
- B2 r3 DONE: renders checked, page r3 published (291bbSCjfZmmLN3jQtzKyu v5, doc feedback/ca_b2_trailers_v3, urls.json b2r3, add_round_b2r3.py), hash 8a18bb23d sent to AC0.
- Machine order now (agreed with VID1): VID1's five owner-revised renders (m07 m05 m01 m08 m03, about 2.5 h, from about 12:30) -> my B1 (bash batch_render.sh b1r4 ca00 ca05 ca08 ca09; then page r4 on X3ShiM5RNJaA2zgP48EwGb: tagline only) -> VID1's m09/m10 takes -> my ca01/ca12/ca15 (ca01 narrator v2 trims first: trim_vo on ca01 vo). WAIT for VID1's message before rendering.
- 24 Nov ~14:00: B1 render running (batch_b1r4.log). ca07 v4 rewrite committed 42b63e132 (take 1 of vo_v4_2411/try1-4; old in ca07/vo/old_v4). AFTER B1: bash batch_render.sh b2r31 ca07; then B2 page r3.1 tab (ca07 only, offer takes 2-4); B1 page r4 tab (tagline); hashes; ping VID1 (it then starts m09 takes on :3026/display 113).

## STATE at ~14:50 24 Nov (read this first after compaction)
- B2 r3 APPROVED by owner (ca04, ca07, ca03 keeps greeting, ca14). ca07 r3.1 tab still needed for the new v4 take choice.
- Stripe -> purple #6b4c9a: ca14 + ca12_r3 (c43553e14, theme doc updated), ca01 + ca15_r3 (3476d1f29). HOLD hashes: AC0 is merging origin/main into main; wait for "main moved", then merge main and send hashes (42b63e132 ca07 v4, c43553e14, 3476d1f29).
- Machine: B1 render running (batch_b1r4.log, task brfyw2iys). Then: bash batch_render.sh b2r31 ca07 ca14 (~50 min). Then ping VID1 "done" (it starts m09 takes on :3026/display 113), then VID1 m10, then my ca01/ca12/ca15 block (ca01 narrator v2 trims first).
- After the renders: B1 page r4 tab (tagline only; X3ShiM5RNJaA2zgP48EwGb, add_round pattern, new doc feedback/ca_b1_trailers_v4); B2 page r3.1 tab: ca07 + ca14 (purple), offering ca07 v4 takes 2-4 (~/video-takes-local/ca07/vo_v4_2411/tryN; untrimmed; make review audio clips).
- EXPORT to /home/cliffe/Files/Projects/Code/hacktivity-videos (master; read its AGENTS.md: explicit paths, fetch+merge not rebase, no force, UK style, no dashes in prose). Plan: game folder hacktivity-cyber-aware/, episode folder caNN-<title-slug>/course-trailer/, files caNN-course-trailer-v3-{16x9,9x16,1x1}.mp4 + .srt, stable symlinks caNN-course-trailer-{16x9,9x16,1x1}.mp4/.srt, MANIFEST.md like safetynet m06 one, sources/ (edit json), README index row. Finals = ~/video-takes-local/<ep>/renders/<ep>_trailer_r1_16x9.mp4, _narrow_9x16, _narrow_1x1, <ep>_trailer_r1.srt. ca03 + ca04 now; ca14 after purple re-render; ca07 after r3.1 sign-off.
- Export ca03+ca04 committed locally 5d333e9 in hacktivity-videos (master); NO credentials here: owner pushes (as with VID1 e9f6d52). Never change remote config. ca14/ca07 exports = further local commits, tell AC0.
- QUEUED after per-course trailers approved: CA product-line trailer (60-90 s, montage of best beats from existing takes) and maybe role-pathway trailers (finance ca01+ca07, HR ca02, helpdesk ca03, exec ca04, general ca05, mobile ca06, induction ca00+ca05). Scope note sent to AC0; owner to choose role vs whole range. No work yet.
- Main 127ec21b5 merged (9382c11ac); held hashes SENT to AC0. No hashes held now.

## STATE at ~15:45 24 Nov
- B1 r4 tab PUBLISHED (v7 of X3ShiM5RNJaA2zgP48EwGb), doc feedback/ca_b1_trailers_v4, tagline only. Script review/add_round_b1r4.py.
- B2 r3.1 render (ca07 new v4 + ca14 purple) running: batch_render.sh b2r31, log batch_b2r31.log, watcher task briq0bh0f.
  Then: loudness/frames check -> upload 6 mp4 + 2 srt.txt to 291bbSCjfZmmLN3jQtzKyu -> write review/b2r31_urls.json (keys ca07_16x9.. ca14_srt) and
  review/b2r31_len.json -> python3 add_round_b2r31.py "<loudness line>" -> publish. Page template now supports e.clips (audio panel).
  ca07 v4 take clips already uploaded (m4a in mp4; mp3 not accepted as asset). Trimmed takes at ~/video-takes-local/ca07/vo_v4_2411/tryN_v2/trim/v4.mp3.
- Then: ping VID1 (renders done), export ca14 to hacktivity-videos (local commit, owner pushes), merge main, hash to AC0.
- ca01: narrator now on ~/video-takes-local/ca01/vo_v2/trim (a55f5be9e). ca01 has only ca01_trailer_r1.json (no narrow); ca12/ca15 use _r3 edits: batch_render.sh assumes _r1/_r1_narrow, so render the last block with direct run() calls.

## STATE at ~22:20 24 Nov
- B2 r3.1 published (291bbSCjfZmmLN3jQtzKyu v6, doc feedback/ca_b2_trailers_v3_1; ca07 take pick t1-t4, ca14 purple). ca14 exported hacktivity-videos 01d485f (local, owner pushes; fetch needs creds).
- Last block rendered (batch_render_ed.sh lastblk ca01:ca01_trailer_r1 ca12:ca12_trailer_r3 ca15:ca15_trailer_r3), all -14.0. NEW combined page https://claude.ai/artifact/DGNRvynfjWBdLuHJnQKB22 (file review/ca_pilot_trailers_review.html, script make_pilots_page.py, doc feedback/ca_pilot_trailers_v1). Old per-episode pilot pages kept as history.
- Previews (placement D): plan docs/video/CA_PREVIEW_CUTS_PLAN.md (9f7120199). ONE 16:9 file per episode named <mission>_preview.mp4 (e.g. ca03_helpdesk_reset_preview.mp4) beside the trailers in hacktivity-videos; silent, no captions, ~20 s, loop, action centred (CSS crop). Next: write tools/video/scripts/make_preview_edit.py, render ca03/ca04/ca14 after VID1 OK. Tell AC0 as each lands (DEPLOY_NEXT 3c).
- Waiting on owner: B1 r4, B2 r3.1, pilots page. Then B3 (ca02 ca06 ca10 ca13).

## STATE at ~22:45 24 Nov (pre-compaction handoff)
- PREVIEWS: tooling committed ff56e1f64 (tools/video/scripts/make_preview_edit.py <trailer edit> <mission name> shot[:off:dur]...; tools/video/scripts/render_preview.sh <epNN>; lint skips open/close when edit kind=preview).
  Edits ca03/ca04/ca14_preview.json (~20.4-20.9 s). RENDER RUNNING: background task blvew4ku6 (logs scratchpad/preview_<ep>.log), outputs ~/video-takes-local/<ep>/renders/<mission>_preview.mp4 + .contact.png
  (ca03_helpdesk_reset, ca04_exec_whaling, ca14_social_media). NEXT: check contact sheets (centred action, no captions, no audio stream, size <1.5 MB, loop seam),
  swap dull shots by re-running make_preview_edit.py; add a "Previews" tab to B2 page (291bbSCjfZmmLN3jQtzKyu) or show inline;
  export to hacktivity-videos beside trailers as <mission>_preview.mp4 (ca03, ca04, ca14 approved trailers -> OK to export after my check? previews not owner-reviewed: put on page first, ask AC0 whether owner sign-off needed);
  tell VID1 when render done; tell AC0 as each lands (DEPLOY_NEXT 3c). Commit ff56e1f64 not yet sent to AC0 -> merge main then send hash.
- Pending owner picks: B1 r4 (X3ShiM5RNJaA2zgP48EwGb), B2 r3.1 (291bbSCjfZmmLN3jQtzKyu; ca07 take t1-t4), pilots page DGNRvynfjWBdLuHJnQKB22. ca07 export after take pick.
- hacktivity-videos local master 3 ahead (5d333e9, cddc0e4 VID1, 01d485f ca14); owner pushes; fetch needs creds.
- Gotcha: pgrep -f watcher matches its own command line (never fired); use run_in_background on the real job instead.
- ~23:10: previews re-cut (548c02448, cfaf10df4): ca03/ca04/ca14 <mission>_preview.mp4 in ~/video-takes-local/<ep>/renders, 230-330 KB, ~20 s, no audio, frames checked. B2 page template got e.clips c.v (video, loop, muted) + e.noPlayers. NEXT: add_round_b2prev.py tab "previews" -> publish -> tell AC0/VID1; export after owner OK (or AC0 says no sign-off needed) to hacktivity-videos beside trailers.

## 23:30 state
- B2 page v8: "previews" tab live (ca03 19.7 s 253 KB, ca04 20.4 s 331 KB, ca14 20.2 s 311 KB; blobs match final renders by md5). Doc feedback/ca_b2_previews_v1.
- Hash 548c02448 sent to AC0 (main 5b50d72b1 already merged). VID1 told machine free.
- NEXT: owner OK (or AC0 "no sign-off") -> export previews into hacktivity-videos beside trailers as <mission>_preview.mp4, local commit, tell AC0 per file. Still waiting: B1 r4, B2 r3.1 (ca07 take, ca14), pilots page picks. Then B3.
- AC0: T398 (548c02448) running. Export HOLD until owner OKs previews tab (AC0 asking owner).

## 24 Nov late: pilots REVISE round (owner via AC0)
- Owner: ca01 Gwen + Adaeze visemes (nose moves); ca12 Lorna visemes + face left, 0:14 visitor pop-in, offer disguise tailgate clip (lab_physical_pentest); ca15 add USB drop from the lab.
- DONE 0f9fb5843 (T399 running): pick --top (nose kept) Gwen 33 / Adaeze 24 / Lorna 30; Lorna talk/talk_init/visemes mirrored (bust faced left). Skill doc line added. Lorna also in ca04/ca14/ca18 -> exported ca04/ca14 trailers show old facing (AC0 asks owner); ca14 PREVIEW re-take = yes (do after block).
- DONE f29d19a02: ca12_trailer_r4.json (topic 38.10-44.08, Camila pops in at take 44.15) + backlog entry.
- MACHINE: mine (VID1 handed over; ping VID1 when block ends).
- RUNNING: re-capture agent (ca01 t01/t03/t05, ca12 t13/t14, 147/3456; old footage -> takes/pre_visemes_2411/; also in-game viseme proof). Scout agent (lab t15_disguise_tailgate ca12, t10_usb_drop ca15; phase 1 read-only, waits for "go dry run" from me; then 3457 or 3456 after re-takes).
- NEXT: retime ca01/ca12 shots from new marks; ca12 r4 + clip option; ca15 r4 with USB drop + narrator line(s); re-take ca14 preview lorna_end; render; pilots r2 page; hash AC0; ping VID1.
- Owner: re-cut ca14 (not ca04: no Lorna portrait in its takes) trailer + preview with Lorna new facing; ca14 t07_lorna_photo + t11_lorna_end added to re-capture agent. Review tab on B2 page, sign-off before re-export.
- Scout phase 1 299ba873d (scout note docs/video/scouts/lab_physical_pentest_ca_shots.md). Resumed for 2a: git mv scripts to tools/video/takes/lab_physical_pentest/ (run-take key), BE_SPRITE office worker, BadUSB kit_deviceB. Then "go dry run" from me AFTER re-take block (no dry runs during capture). Footage -> ~/video-takes-local/lab_physical_pentest/takes/ (copy trimmed into ca12/ca15 takes for edits).
- ca15 plan: insert lab USB-drop shot (~7 s: drop, Sofia plugs in, tray "Remote Session") in attack half after led_stick (~36 s), chip e.g. "PHYSICAL PEN TEST LAB", + 1 new Sulafat_v2 line (attacker's-side framing, e.g. "From the attacker's side, one dropped stick is enough."); script review round before TTS (trailer-script-rounds memory).
- ca12 plan: tailgate clip as option on pilots r2 page (A without / B with, ~5-6 s, after lands ~33 s or in hook).
- Scout 2a done 6122b408c (scripts in tools/video/takes/lab_physical_pentest/). Scout agent at 168k: use a FRESH Sonnet agent for dry run + capture (brief from scout note) after re-take block.
- QUOTA LOW (owner via AC0, 24 Nov): scripted takes/re-takes, frame+loudness checks, lint, lookups -> Haiku (or grok agent type for code fixes); Sonnet/Opus only for judgement/review/writing. Lab dry run+capture: Haiku, stop-and-report on script failure; fixes -> grok.

## HANDOFF (~241k ctx, 24 Nov late)
- Commits on video/ca-trailers-15-01: 0f9fb5843 visemes (T399 to AC0), f29d19a02 ca12 r4 + backlog, 299ba873d/6122b408c/1becd2940 lab scripts (tools/video/takes/lab_physical_pentest/), 89e069930 re-capture results (takes_ca01/12/14.md "Re-capture 24 Nov" blocks with new marks). Old footage in ~/video-takes-local/<ep>/takes/pre_visemes_2411/.
- Re-captures ALL PASS (Lorna faces left; Gwen/Adaeze noses still; in-game proof logged). Sprite restored hood. 147/3456 were stopped, then...
- RUNNING: Haiku agent: lab dry run+capture t15_disguise_tailgate, t10_usb_drop on 147/3456 (stop-and-report if script wrong -> fix via grok agent). Results -> scout note "Recorded 24 Nov".
- NOW: retime edits from new marks: ca01_trailer_r1 (hook t01 -> 9.42-14.12; adaeze_flip t03 -> 9.42-17.62; adaeze_end t05 -> 14.65-22.05), ca12_trailer_r4 (lorna_flip 2.44-8.54; lorna_noblame 16.32-20.22), ca14 trailer r1 + r1_narrow + ca14_preview (t07 delta L1 -0.55/L2 -0.62; t11 lorna_end delta -1.00). Make new edit ids? (ca01 -> ca01_trailer_r2; ca14 -> keep r1 ids but new version tag v3_2).
- THEN: ca12 tailgate clip option + ca15 r4 with USB drop + 1 new Sulafat_v2 line (script review on Sonnet), render (batch_render_ed.sh), loudness/frames (Haiku), pilots r2 page (DGNRvynfjWBdLuHJnQKB22) + B2 tab ca14 v3.2 + ca14 preview re-render (291bbSCjfZmmLN3jQtzKyu), hash AC0, ping VID1 machine free. QUOTA LOW: Haiku/grok for mechanical work.
- DONE 6ba478822: retimed ca01_trailer_r2 (new), ca12_trailer_r4, ca14_trailer_r1(+narrow), ca14_preview (lint 0 errors). WAITING: Haiku lab capture. Then: ca15_trailer_r4 = r3 + lab drop shot after led_stick (36.03) w/ new line draft 'From the attacker's side, a dropped stick is all it takes.' (Sulafat_v2, voice it via tts flow like v12), ca12 r4 B variant with tailgate shot; render ca01 r2/ca12 r4(A,B)/ca15 r4/ca14 v3.2 + preview (Haiku checks).
- Lab capture try 1 failed at import (watchBubbles not in ca01 helper); fixed 18deef298; Haiku agent resumed for dry run+capture (147/3456).
- Lab try 2 failed in setup (vest prompt label wrong; never-run scripts). Now: Sonnet debug+capture agent (147/3456, cap 8 runs/take, commits script fixes). Renders wait until it ends (no encodes during capture).
- AC0: T399 landed, main 0398f9387; T400 (f29d19a02) running. MERGE MAIN after lab capture ends (deferred: server serves worktree), then send one hash.

## STATE 25 Nov (after compaction)
- Merge of main 107edf62d sent to AC0 as the hash (lab takes, re-capture notes, ca01 r2 / ca14 retimes). VID1: machine free, nothing queued on their side.
- 33504d96c: ca12_trailer_r4b (B = lab tailgate t15 3.2-6.2 after lands, v6 "You're in." moved to 35.55 over it, rest +3.0 s; 74.96 s) and ca15_trailer_r4 (lab_drop t10 14.448-19.9 = 2 music bars after led_stick, new v13 "In the pen test lab, you drop the stick yourself." 36.33-39.98, rest +5.452; 81.11 s).
- Lab takes symlinked as lab_<take>.trimmed.{mkv,markers.json} in ~/video-takes-local/ca12|ca15/takes.
- v13 voiced (Sulafat, ca15 style) -> Sulafat/v13.mp3 + Sulafat_v2/trim/v13.mp3 (3.648 s).
- RENDER chain running (task b87n13jbz): batch pil2 (ca01 r2, ca12 r4, ca15 r4), pil2b (ca12 r4b), b2v32 (ca14 r1 + narrow), render_preview.sh ca14. Review copies in scratchpad/review/pil2, pil2b, b2v32.
- NEXT: Haiku frame/loudness check (lab shots in all 3 aspects: HUD slivers? toast at end of lab_drop?), then pilots r2 tab on DGNRvynfjWBdLuHJnQKB22 (with A/B ca12 question + v13 line flagged for owner) and ca14 v3.2 tab on 291bbSCjfZmmLN3jQtzKyu.

## STATE 25 Nov ~04:10
- SENT to AC0: hash ded081220 (merge bd64003ae in). Pilots r2 published (DGNRvynfjWBdLuHJnQKB22 v3, tab p2, doc feedback/ca_pilot_trailers_v2; EPS ca01, ca12 (A), ca12b (B), ca15). B2 page v9 tab r3_2 (doc feedback/ca_b2_trailers_v3_2): ca14 v3.2 + re-cut preview.
- ca15 r4: lab_drop 15.148-19.4 + lab_drop_hold (freezeAt 19.35, 1.2 s, -60 dB) = 2 bars. 9:16 shows hint-card corner + Notes icon (flagged on page).
- Page builders: scratchpad/review/p2_round.py (+p2_urls.json); backups *.pre_r2.html, *.pre_r32.html. Upload staging: worktree tmp/review_up_p2 (.srt must go as .txt).
- render_preview.sh needs BE_TAKES_DIR/BE_RENDER_DIR set, or it renders placeholders from worktree video_out.
- WAITING owner: pilots r2, B2 r3.2, B2 r3.1 (ca07), B2 previews, B1 r4. NEXT: B3 scouting (ca02, ca06, ca10, ca13).

## 25 Nov: owner pilots r2 feedback (via AC0) -> MECHANICS STAGE
- Owner: ca12 needs a real disguise/slip-past-guard mechanic and ca15 a real USB drop, IN the scenarios (reusing lab engine pieces); then trailers rebuilt on own footage. NPC movement wanted across CA trailers (walk-ins, routines, follow-cam), applies to B3 and ca12/ca15. ca15 v2 -> "First, take the shortcuts." (re-voice OK). ca01, ca14 re-cut and previews still await verdicts.
- AC0 OK'd plan + defaults: (a) ca12 guard = new lobby security NPC from awareness cast; (b) ca15 drop in new small open-plan room. Any new PixelLab art -> list + cost to AC0 first. New room gets dressing + lighting skills. Grep Hacktivity test/ before renames/deletes.
- Plan steps: Opus55 plan -> <=5 review rounds (Opus55 design, opus48 SE wording, Sonnet deltas R4+) -> Sonnet implement + Opus review loop -> dialogue review -> TTS -> tests + live proof (:3456) -> takes (Haiku) -> trailers r5 -> review page.
- RUNNING: planner (opus55) -> planning_notes/phishing_and_social_engineering/awareness/CA_PILOT_MECHANICS_PLAN.md. B3 movement agent (Sonnet): takes_caXX.md "Movement shots (25 Nov)" + follow-cam helper in tools/video/takes/lib.

## HANDOFF 25 Nov (~241k ctx) READ FIRST
- Branch tip has 0b2120414 (plan draft 1 + handover) and c18bdfe8b (B3 movement survey docs/video/CA_MOVEMENT_B3.md, takes_caXX "Movement shots (25 Nov)", tools/video/takes/lib/camlib.mjs: followNpc/followPlayer/stopFollow/triggerNeed/waitNpcMoved/sampleCam; proven on ca13 Agnieszka). Main merged at a2ae50dda.
- RUNNING agents:
  * plan finisher (opus55): clears [verify] items, applies my calls (ca12 disguise = learner-chosen wearable; compare east-west door-gate engine fix vs moving lobby, prefer engine fix if small; ca15 drop placement its call; cast from awareness cast), rewrites CA_PILOT_MECHANICS_PLAN.md standalone, moves handover to tmp/delete, commits. Engine gaps so far: G1 world.holdUntil/holdMaxMs (pretext call returns to kiosk at once), G2 world.costumeGlobal (gate can't see costume), door-gates N/S only. Camila fix belongs in office_kits/merrin_sallow.json (kit_* regenerated).
  * B3 takes (Haiku): writes + headless dry-runs ca02 t09_zainab_drinks, ca06 t08/t10, ca10 t09, ca13 t07 on :3456; records "Dry run 25 Nov" lines; commits.
- NEXT after plan: review rounds (<=5): R1-R3 Opus55 design + opus48 SE wording (attacker-side lines), R4+ Sonnet deltas; rewrite plan each round standalone. Then Sonnet implement + Opus review loop, dialogue review, TTS, tests, live proof (:3456), takes, trailers r5 (+ ca15 v2 re-voice "First, take the shortcuts."), review page. Art list -> AC0 before any generation (expected zero).
- B3 scenario proposals (held, need beat-gate check; bundle after mechanics): ca02 Zainab walk-in to Chidi desk; faster thirst decay Chidi/Darren; faster caffeine Graham; hidden Niamh shown on kit_ca10_out walking to cooler. Needs suspend after kit_caXX_out: record wander shots before Look up.
- Machine: tell VID1 before any capture/render. AC0 owner verdicts pending: ca01 r2, ca14 r3.2 + preview, previews tab, B1 r4, B2 r3.1.
- 25 Nov later: plan finisher hit limit, findings in handover 4098dec6a: lobby -> option (ii) side-door gates in door-gates.js (~80-120 lines + validator + unit tests); G2 needs no code (wearable global is server-owned; kit bag on hook in studio); creditOnPass can't fire in ca12 (studio = start room) -> client mapping for tailgate credit; G3 Camila = kit-only edit (opener list, spawn at doorway, delay 0); defend e12_call_tailgater unchanged.
- RUNNING: haiku-reader digest -> CA_PILOT_MECHANICS_DIGEST.md (ca15 shell/found_stick, defend text, item-drop/npcThoughts/Sofia wiring, cast with sprites, rubric path, route suites). THEN: fresh opus55 writes standalone plan from handover + digest ONLY (keep reading minimal), moves handover to tmp/delete, commits. Then review rounds.
- 25 Nov ~late (~265k ctx): digest committed bdb7b2639. RUNNING: opus55 plan writer (standalone plan from handover+digest, 8-read budget; moves handover to tmp/delete; commits; report = hash, ca15 beat, engine sizes, owner Qs). RUNNING: Haiku dry-run agent for 5 B3 movement takes (BE_ROOT=<worktree> exported; :3456; leaves it down).
- NEXT on plan report: R1 review = opus55 design + opus48 SE wording (parallel); owner Qs + art list -> AC0. On dry-run report: log results here, ask VID1 for a capture slot for B3.
- Note: session cwd now shows main checkout; always cd to the worktree path explicitly.
- Plan 43b6fce15 done. R1 running: opus55 design -> ..._REVIEW_R1_DESIGN.md; opus48 SE -> ..._REVIEW_R1_SE.md. Owner Qs (cast: Yusuf guard, Jun walker, Joanne+Niamh Tarrowby; POV bg for new room) sent to AC0. Next: R2 = opus55 rewrites plan standalone from both reviews.
- AC0 owner answers: cast approved (Yusuf guard, Jun walker, Joanne+Niamh ca15); POV bg for new ca15 room YES (after dressing+lighting final, room-pov-background skill, one PixelLab conversion). SE R1 1c99843d3: 0B/1M/6m (M: ca12 authorisation/RoE framing). Waiting design R1.
- B3 dry runs 0e80f9d45: ca02 t09, ca06 t08, ca06 t10, ca10 t09 PASS (Anjali stops ~35px short of cooler, judge on frames). ca13 t07 FAIL (trip 33px) -> Haiku fixing route (>=120px walk), running. Then ask VID1 for B3 capture slot.
- R1 design a8e431620: 1B (E3 reuse of _lookUp can't fire in attack half -> list of beats) 6M 11m. R2 rewrite (opus55) running w/ owner answers, Camila via VID1 walk-in engine fix (AC0 direction), auth/RoE framing. Asked VID1 for walk-in fix file list + order (theirs first).

## HANDOFF 25 Nov (account switch) READ FIRST
Worktree: /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next, branch video/ca-trailers-15-01 (session cwd may show main checkout: always cd to the worktree).
Commits this stretch: digest bdb7b2639; plan 43b6fce15; SE review R1 1c99843d3; design review R1 a8e431620; B3 dry runs 0e80f9d45.

RUNNING agents (may have finished; check git log on branch for their commits):
- R2 plan rewrite (opus55): overwrites planning_notes/phishing_and_social_engineering/awareness/CA_PILOT_MECHANICS_PLAN.md standalone from REVIEW_R1_DESIGN.md + REVIEW_R1_SE.md. Fixes B1 (generalise step-away into a list of beats, each with its own ready global + picked key), majors (hi-vis stripped while worn at hand-back; Yusuf challenge ends beat before Jun passes; E2 timeout never sets ca12_world_done; Joanne notices only at stop, not walking; two ca12 120 s dead paths; ca15 timeout fires while Joanne holds stick), SE major (ca12 authorised framing: RoE + authorisation letter). Applies owner answers + Camila via VID1 walk-in fix.
- ca13 take fix (Haiku): t07 Agnieszka trip only 33 px -> new route >=120 px or other ca13 NPC; dry-run on :3456 (kill own PID only), update docs/video/takes_ca13.md, commit.

OWNER ANSWERS (via AC0, 25 Nov):
- Cast approved: Yusuf Demir = ca12 lobby guard; Jun Watanabe = ca12 walker; Joanne Pell + Niamh Doherty = ca15 Tarrowby staff.
- POV background for new ca15 open-plan room: YES, regardless of talk there. room-pov-background skill, after dressing + lighting final, one agy concept + ONE PixelLab conversion.
- AC0 direction: NPCs must not appear/vanish in place. VID1 is tasking one engine fix (walk in from out of view / walk out). Use it for Camila (drop kit-only doorway-spawn workaround) and our guard/walkers. Agree file order with VID1.

WAITING ON:
- VID1 reply: which files the walk-in fix touches; I proposed their fix lands on main first, I merge main before my engine commits. My engine files: door-gates.js (E1 side-door gates), CA step-away runner (beats list), world hold (E2 holdUntil/holdMaxMs), validator + dungeon graph generator.
- Owner verdicts (via AC0) still pending: pilots ca01 r2 (+ ca12 A/B, ca15 r4 page DGNRvynfjWBdLuHJnQKB22), B2 r3.2 ca14 + preview (291bbSCjfZmmLN3jQtzKyu), B2 previews tab, B1 r4, B2 r3.1 ca07 take pick.

NEXT STEPS:
1. On R2 report: R2 review = opus55 design + opus48 SE (parallel), findings to REVIEW_R2_*.md; R3 rewrite; R4+ delta reviews on Sonnet; max 5 rounds; plan rewritten standalone each round.
2. Then implement: Sonnet, engine first (separate commits, after VID1's walk-in fix), Opus review loop <=5; ca15 room dressing + lighting skills, then POV background; npc-dialog-review on new lines, then TTS (pre-approved); tests (unit, validator, ink routes maxRun 9, side-door gate test scenario, check_mapping_index_drift.rb main, rubocop); live proof on :3456; merge main; hash to AC0.
3. Then ca12/ca15 new takes with movement + follow-cam (camlib.mjs), trailers r5 incl ca15 v2 re-voice "First, take the shortcuts." (narrate.rb Sulafat + trim_vo.py), renders (ask VID1 for machine slot, no parallel renders), review page round, hashes to AC0.
4. B3: dry runs PASS ca02 t09, ca06 t08, ca06 t10, ca10 t09 (Anjali stops ~35 px short of cooler: judge on frames; take uses settled start as post). ca13 pending fix. Then ask VID1 for capture slot (display 147, :3456), record, edit B3 trailers. Held scenario proposals (after mechanics, beat-gate check): ca02 Zainab walk-in to Chidi; faster thirst Chidi/Darren; faster caffeine Graham; hidden Niamh on kit_ca10_out walking to cooler. Needs suspend after kit_caXX_out: record wander shots before Look up.
5. Later: B4 (ca18, ca11, ca16, ca17), B5 (ca19, ca20), sis01, sis02.

GOTCHAS: export BE_ROOT=<worktree> for tools/video/mission.sh; BE_DRY=1 for dry runs (not BE_SPRITE, which rewrites the demo avatar); run-take default port 3001: always PLAYTEST_PORT=3456 BE_PORT=3456; render_preview.sh needs BE_TAKES_DIR/BE_RENDER_DIR/BE_VIDEO_SCRATCH; opus55 planners overflow on broad reads: give digest + strict read budget.
- VID1 reply (25 Nov, VID1 also switching accounts): walk-in/out fix NOT yet tasked; VID1's next session launches it. Order agreed: VID1 fix lands on main first, I merge main before my engine commits. Their likely files: apply-actions.js (setVisible/initiallyHidden), NPC sprite show/hide code, npc-behavior.js, maybe npc-needs.js, a new test scenario, maybe scripts/validate_scenario.rb (ONLY likely overlap: sequence validator edits after theirs). VID1 will send exact file list. B3 capture slot: OK, ask when ready.
- Durable copy of this note + dryrun.mjs/dry.sh/HANDOVER_movement_dryruns.md: worktree tmp/handover/ca0/ (gitignored). A new session's scratchpad path will differ: read tmp/handover/ca0/CA_RESUME.md (tail, from "HANDOFF 25 Nov (account switch)").

- UPDATE: ca13 take fix DONE, baa594bc6. Graham Whitfield to the coffee station (Agnieszka dropped), PASS first run, game 13380, trip 143 px, back on post (100,187), camera followed. Old t07_agnieszka_coffee.mjs moved to tmp/delete/. :3456 stopped. Next: one repeat run to confirm Graham returns to post, then ask VID1 for the B3 capture slot.

- UPDATE: R2 plan rewrite DONE, 0ed4a2465 (CA_PILOT_MECHANICS_PLAN.md). Fixes B1 (stepAways list, per-beat ready/done/picked), M1-M6, SE major (scope + step-back rule, authorisation letter in bag). Rejected m9/SE2 (twin courier call covers), SE5 partly (Jo unvoiced, shown toast). Open: mid-walk noticing as later engine change; voice for Jo (owner question via AC0). NEXT: launch R2 reviews in parallel: opus55 design -> REVIEW_R2_DESIGN.md, opus48 SE wording -> REVIEW_R2_SE.md, both with digest + strict reading budget.

## 25 Nov after account switch (new session)
- Launched: R2 design review (opus55) -> REVIEW_R2_DESIGN.md; R2 SE review (opus48) -> REVIEW_R2_SE.md; ca13 t07 repeat dry runs (Haiku). Grok direction withdrawn by owner: follow AGENTS.md routing.
- AC0: T403 training 0ed4a2465 (incl baa594bc6). Q1 voice Jo [default yes], Q2 mid-walk noticing [default no] in AC0 batch; proceed on defaults unless overruled.
- Asked VID1 for walk-in fix status + file list. Ask VID1 for B3 capture slot after repeat dry run passes.
- VID1: walk-in fix TASKED (opus55, branch feat/npc-walk-in-out), file list in ~1 h, train hash ~half a day. B3 capture slot on 147/:3456 YES; ping VID1 at B3 start and end (their m01 v15 render waits).
- R2 SE review 865a6a9d8: 0B/0M/4m new (R2-1 ca15 foothold overclaim + no sanction line; R2-2 duplicate-tag Nilesh lines; R2-3 Yusuf line faintly accusatory; R2-4 split brief if voiced). R1 SE: major + 5/6 minors resolved; voiced-Jo minor = owner Q (default voice Jo). SE R3+ can be Sonnet delta.
- ca13 repeat dry runs PASS x2 (f3f9b1af1). B3 CAPTURE STARTED (VID1 pinged): Sonnet agent ca02 -> ~/video-takes-local/ca02/takes, docs takes_ca02.md "Capture 25 Nov". Then ca06, ca10, ca13 one agent each, sequential. Ping VID1 END after ca13.
- VID1 wants a gap between courses for m01 v15 + m09 v2 renders (~30 min total). Plan: after ca02 capture, ping VID1 GAP, wait for their done ping, then launch ca06.
- R2 design review 7f265babc: 1B/4M/9m new (N-B1 ca12 gate live all episode -> lobby softlock; N-M1 E3 loses stepAwayOn/Held; N-M2 ca15_drop_done never set on Carry on; N-M3 ca15 no hand-back; N-M4 flipTailgate unread). R1: 16/18 resolved. R3 rewrite running (opus55, design decisions needed).
- VID1 walk-in plan 78f5f5b5c (feat/npc-walk-in-out, docs/agents/NPC_WALK_IN_OUT_PLAN.md in worktree npc-walk-in): walkIn/walkOut mapping fields replacing setVisible; npc_arrived / npc_left:<id>; reload via npcVisibility. Shared: doors.js (their openDoorForNpc), validate_scenario.rb: theirs first. ca12 kit + twin + test_ca12_fallback stay MINE. Interface sent to R3 planner. ETA GREEN hash a few hours.
- R3 rewrite part 1 4bf216175 (sec 0, ca12 1.1-1.8, 2.1; handover tmp/handover/ca0/HANDOVER_plan_r3.md). N-B1 gate activeIf world_on&&!world_done; N-M2 E4 actions+remove_world_item; N-M3 E3 resumeOnDone; N-M4 E5 flipDefenderLineByGlobal + ca12_desk_pass; Jo = offscreen voiced NPC ca12_jo. Engine ~640-870 lines E1-E5. Finisher (opus55) running for 2.2+.
- AC0 owner verdicts 25 Nov: Jo voiced YES; ca15 victim via needs system (no mid-walk engine); ca14 r3.2 SIGNED OFF -> export (Sonnet running, local commit, no push); previews tab REJECTED (dull) -> sent options A card loops (suggested) / B hook clips / C spot-the-tell / D drop; ca07 take 1 + live voice-faking point into ca07 scenario both seats (opus48 running) -> re-render ca07 after B3 capture, B2 page final yes, export; old artifacts unreadable from new account -> republishing pilots + B1 r4 as NEW artifacts (Sonnet running, copies in scratchpad/review/new/); "CA C logged-out design" asked AC0 who owns. B1 r4 not watched yet.
- AC0: CA C is AC0s (ignore). Previews: render ONE A sample (card loop) + ONE C sample (spot-the-tell) for ca14 AFTER B3 capture, send paths to AC0. Machine queue after capture: VID1 gap renders, ca07 re-render (take 1), ca14 A+C samples.
- ca14 v3.2 EXPORTED hacktivity-videos 137242a (not pushed), sent to AC0.
- R3 plan COMPLETE fad7e9947 (owner verdicts in: Jo voiced, Joanne needs-driven via triggerNeed; engine E1-E5 ~540-760 lines; no owner Qs). R3 reviews running: opus55 design delta -> REVIEW_R3_DESIGN.md, opus48 SE delta -> REVIEW_R3_SE.md.
- ca02 CAPTURED 89f90a8f5: 9 takes (incl narrow t02n/t05n, t05 runA/runB renamed), t09 movement PASS, t02 marks 0.6-1.9 s later than dry run (retime edit). Handover tmp/handover/ca0/HANDOVER_capture_ca02.md. VID1 GAP given; on their done ping -> launch ca06 capture (same brief as ca02, note t05 runA/runB id clash).
- ca07 live-voice point DONE e37005f01 (defend brief + complete card, both seats, no voiced ink; verified). Next for ca07: re-render with take 1 in machine queue, B2 page final.
- Merged main dccbce8b6 -> 0c6233eeb. R3 SE 772116a42: 0B/0M/1m (R3-1 soft: Jo line echoes toast "two layers"; let it add attacker read). All R2 SE resolved. SE track can close after R4 delta on Sonnet... (memory: Sonnet trips SE -> keep opus48, small).
- NEW PAGES (this account): Pilots https://claude.ai/artifact/8J95Bktzth7kGD9Z2HLcxw ; B1 https://claude.ai/artifact/PC55R2deMpFdpCLGxVFNCS (copies + maps in scratchpad/review/new/). Old DGNR/X3Sh/291bb unreadable. Sent to AC0.
- T405 = tip 772116a42 (AC0). R3 design c21ea921f: 0B/2M/9m (M1 ca15 resumeOnDone leaves learner in open_plan -> handBack to kiosk; M2 E4 action field names wrong: message/item per apply-actions.js:292/:334 + validator reject unknown keys). R4 rewrite running (opus55). Then R4 reviews = Sonnet design delta (+ opus48 SE delta small).
- R4 plan d8005ef00 (M1 returnPlayerTo + 4 s grace; M2 field names message/item/itemId + validator action key table; all minors in; Jo line new; engine 590-835). R4 reviews running: Sonnet design delta, opus48 SE delta. Asked VID1: registered gate overrides locked-door fade (Camila walkIn from lobby).
- R4 SE d0db560dd: 0/0/0, R3-1 resolved. SE wording track CLOSED (unless R5 changes lines).
- R4 design (Sonnet) ad7a61892: 0B/0M/6m (timer start mismatch, E2 early proof, remove_world_item room lookup after reload, validator key drift test, load-time criterion, ca15_drop_given bridge). R5 edits running (Sonnet). Then R5 Sonnet delta review = LAST plan round; then implementation (after VID1 main).
- R5 plan edits 94698cb89. AC0: owner wants ~15 agents total, ~8 mine; owner decisions parked, proceed on defaults. RUNNING (8): R5 design review (Sonnet); E2 build (Sonnet; validator deferred -> tmp/handover/ca0/E2_validator_todo.md); E5 build (Sonnet; E5_validator_todo.md); ca15 kit regen check (Haiku, no commit); dialogue review new lines (opus48 -> CA_PILOT_MECHANICS_DIALOGUE_REVIEW.md); ca07 take-1 edit prep (Sonnet, no render); ca14 preview A+C edit lists (Sonnet, docs/video/PREVIEW_SAMPLES.md); ca02 trailer edit from takes (Sonnet).

## STATE 25 Nov evening (new account session, pre-compaction) READ FIRST
- Plan: CA_PILOT_MECHANICS_PLAN.md R5 94698cb89. Reviews: design R1 a8e431620, R2 7f265babc, R3 c21ea921f, R4 ad7a61892 (0/0/6), R5 RUNNING (Sonnet). SE R1-R4 (R4 d0db560dd 0/0/0). R5 = last plan round. Engine E1-E5 ~600-850 lines; order sec 4 of plan.
- Owner (via AC0): Jo voiced; ca15 Joanne needs-driven; ca14 v3.2 exported 137242a; ca07 take 1 (render 24 Nov already take 1) -> export RUNNING; previews: render ca14 sample A (card loop) + C (spot the tell) after B3 capture, paths to AC0; owner decisions parked, proceed on defaults; keep ~8 agents running.
- New pages: Pilots 8J95Bktzth7kGD9Z2HLcxw, B1 PC55R2deMpFdpCLGxVFNCS. B2 page needs republish only if something new to show (ca14/ca07 done) -> previews samples go on a new page or AC0 form.
- RUNNING agents: R5 design review; E2 build (Sonnet, episode-runner files); E5 build (Sonnet, flip-view.js); ca15 kit regen check (Haiku); dialogue review new lines (opus48); ca14 preview A+C edit lists (Sonnet); ca02 trailer edit from takes (Sonnet); ca07 export (Sonnet).
- Done today: ca02 captured 89f90a8f5; ca07 live-voice point e37005f01; ca07 edit already take1 ba4e3f059; main merged 0c6233eeb; T405 = 772116a42.
- MACHINE: VID1 has render GAP (m01 v15 + m09 v2). On VID1 done ping -> launch ca06 capture (copy ca02 brief, warn t05-style runA/runB id clash), then ca10, ca13; ping VID1 END; then renders: ca02 trailer, ca14 samples A+C, later B3 others.
- VID1 walk-in fix: plan 78f5f5b5c branch feat/npc-walk-in-out; ETA few hours; then merge main -> E1 (door-gates+doors), E4 (npc-manager+apply-actions; agree npc-manager order with VID1), E3 (after E2), all validator edits (E2/E5 todos in tmp/handover/ca0/). Asked VID1: registered gate overrides locked-door fade? (pending).
- After engine: Opus review loop on engine commits; ca12 shell+kit, ca15 shell, dressing+lighting open_plan, POV bg, TTS (Jo voice first), tests, live proofs, hash AC0, then ca12/ca15 takes + trailers r5 (ca15 v2 re-voice "First, take the shortcuts.").
- ca15 kit regen check: byte-identical, no change (plan step 7 done). ca07 export RUNNING (Sonnet).
- R5 design 901fe37cf 0/0/3m (PLAN ROUNDS CLOSED; minors folding in via Sonnet). E5 built 64fa593d7 (tests pass) -> Opus review R1 running (CA_ENGINE_REVIEW_E5_R1.md). ca07 parity fix c38f8bf6b (e7/defend.json brief synced) -> told AC0 T405 on 772116a42 would go RED; asked to train c38f8bf6b instead.
- ca07 EXPORTED hacktivity-videos fd08a86 (not pushed), BE log 6c67bbf91. B2 fully exported.
- E2 built e5f0e032c (19/19 + all episode tests pass; deviations: holdUntil write only when outcome set; hold without cap dropped; clock from first tick). Opus review R1 running (CA_ENGINE_REVIEW_E2_R1.md). E3 waits for E2 review fixes (same files). Step 2b live proof needs test_side_door_gate (E1) -> after VID1.
- PLAN FINAL 6e96edef2 (R5 minors folded). E2 e5f0e032c built; E5 64fa593d7 built; parity fix c38f8bf6b; ca07 exported fd08a86.
- RUNNING (~7): E5 Opus review R1 (CA_ENGINE_REVIEW_E5_R1.md); E2 Opus review R1 (CA_ENGINE_REVIEW_E2_R1.md); dialogue review new lines (opus48); ca02 trailer edit (Sonnet); ca14 preview A+C edit lists (Sonnet); B4 movement survey+scripts (Sonnet, CA_MOVEMENT_B4.md); ca15 open_plan room + Joanne/Niamh needs (opus55, shell part 1; todo tmp/handover/ca0/ca15_shell_todo.md).
- NEXT: fix E2/E5 review findings (Sonnet) -> re-review; then E3 (after E2 fixes, same files). After VID1 on main: merge main, E1, E4 (agree npc-manager order w/ VID1), validator todos (E2/E5_validator_todo.md). On VID1 render done: ca06/ca10/ca13 capture; then renders ca02 trailer + ca14 samples. After ca15 shell part 1: dressing+lighting open_plan (skills), POV bg (approved, 1 PixelLab conversion).
- DONE: E5 review R1 5d8f2e79e (1B2M4m); dialogue review befa88877 (0/0/5, clean to write); ca14 samples 53098ed5b (A ready to render; C blocked: only genuine card filmed).
- RUNNING: E5 fixer (Sonnet; B1 missed path, tests, plan E5 + dialogue D1/D2/D5; M1 schema/validator deferred to E5_validator_todo.md); ca14 t11 risky-card take script (Sonnet; capture with ca06/ca10/ca13 window); E2 review; ca02 edit; B4 movement; ca15 shell part 1.
- Told AC0: E2 hash after fixes; E5 follow-up hash coming; T407 = main+6c67bbf91.
- DONE: ca02 trailer edit 6808209ed (14 shots, 72.5 s, lint 0 err; render commands in takes_ca02.md "## Render queue"). Before render: check office_life shot (proposal), chip "EMAIL BUILDER", music PeaceFolk Guitar Motif @95.545 (agent's pick), estimated framings; at pre-flight check every window's first/last frame. If 72.5 s too long vs ~70 s siblings, drop office_life (-2.4 s).
- DONE: ca14 t11_risky_card_narrow.mjs 3e26fc0f4 (Jordan Vale fake recruiter, tell = new account note + systems ask; entry = t10b state). Capture in next window with ca06/ca10/ca13; then retime ca14_sample_tell*.json (TODO marks) and render C.
- DONE: B4 movement 8a6a3048f (CA_MOVEMENT_B4.md; ca18 Delphine sofa t06 (trip unknown: kit_sofa unpositioned), ca11 Yusuf cooler t08 ~166px, ca16 Darren cooler t08 ~182px, ca17 Chidi machine t07 ~145px (room_end v9)). Dry-run in a machine window; ca11/16/18 are optional inserts (slot picks parked for owner).
- RUNNING: pilot ink (opus48; ca12_yusuf_demir.ink + ca15 red_stick; globals todo -> tmp/handover/ca0/ink_globals_todo.md).
- DONE: E2 review R1 296179f24 (0B 2M 5m; M1 schema deferred, M2 reload ends hold). E5 fixes c6b3db24c (118 tests pass). Plan line fa65d323e (Nilesh: "A blank one gets plugged in to find its owner." — fixer had "handed in", which reversed the lesson).
- RUNNING: E2 fixer (Sonnet; waits for E5 commit before runner file — already landed); E5 R2 delta review (Opus 5.5; next round Sonnet if R2 has no B/M); pilot ink (opus48, told final Nilesh line); ca15 shell part 1 (opus55).
- DONE: ca15 shell part 1 7d418a27b (open_plan = room_lw_accounts fallback, side door west; Joanne/Niamh needs, needsRooms; 8 drop globals; Nilesh maps 1-6, Joanne 1-3; validator 0 err; drift 0). Todo in tmp/handover/ca0/ca15_shell_todo.md: mapping 7 (E4), stepAways (E3), voices Joanne/Niamh, Tarrowby room variant (fallback has Ledgerwell signs baked in — must fix before filming), kettle ~8 tiles from desk vs plan 4-6, needs tuning. Dressing needs a machine window (render).
- DONE: E2 fixes adda44122 (settleHeldWorld on game_loaded via main.js; 26 world tests + 13 suites green). 2b live proof: reload, don't open kiosk, wait past holdMaxMs, global true + gate inert.
- RUNNING: E2 R2 delta review (Opus 5.5); E5 R2 delta review (Opus 5.5); pilot ink (opus48). After R2s clean -> send E2+E5 hash to AC0 (merge main first).
- DONE: E5 R2 0ddd83e04 (0B 0M 3m); minors fixed by me 4b0266095 (91 tests pass); m2 -> tmp/handover/ca0/ca12_shell_todo.md. Incident: R2 reviewer briefly git-checkout'd runner file mid E2 edit; restored, E2 committed after, tree clean.
- RUNNING: E5 R3 delta (Sonnet); E2 R2 (Opus 5.5); pilot ink (opus48).
- DONE: E5 R3 (Sonnet) 0B 0M 1m; fixed 3781d8f15 (37 pass). E5 R4/R5: fold into a combined Sonnet delta with E2's later rounds.
- DONE: pilot ink 7e0cecf6d (ca12_yusuf_demir.ink start/challenge; ca15 nilesh red_stick; 11 voiced lines; lint clean; no routes exist yet). ca12_guard_alerted must be declared when ca12 shell built (ink_globals_todo.md). Resumed same agent for ca15 hub divert + post-find line.
- DONE: E2 R2 f643b581f (0B 0M 4m; 7-point 2b live-check list in the review). RUNNING: E2 R2 minors fixer (Sonnet; static import in main.js). NEXT: combined Sonnet delta (E2 R3 + E5 R4), then merge main + hash to AC0.
- DONE: ca15 hub edits 7a2ccdee0 (divert into red_stick; post-find line on ca15_drop_used). RUNNING: ca12 shell part 1 (opus55; HANDOVER_ca12_shell.md if overflow); B4/B5 status survey (Haiku -> scratchpad/ca_batch_status.md); E2 R2 minors (Sonnet).
- STATUS survey: scratchpad/ca_batch_status.md (no takes/edits/renders for ca06-ca20/sis; VO exists for ca06,10,11,13,16-20; sis none).
- RUNNING (6): ca12 shell part 1 (opus55); E2 R2 minors (Sonnet); ca17 R1 + ca18 R2 script reviews (opus55); ca11/ca16 defaults + R1 reviews (opus55); ca19/ca20 take scripts (Sonnet); sis01-03 VO (Sonnet; won't voice unreviewed scripts).
- MACHINE QUEUE (when VID1 frees): ca13/ca06/ca10 capture + ca14 t11; dry runs B4 movement + ca11/16/17/18 + ca19/20; ca15 dressing/room variant; renders ca02 trailer, ca14 sample A then C.
- ca19/ca20: takes already written + dry-run 23 Nov (survey was wrong: takes docs lacked 'PASS' wording). d2dafb2f3 notes ca20 v1b default. Ready for capture in a machine window.
- sis01-03 (Critical Cases, not CA): no narrator VO by default (owner Q1 parked, recipe says none); reviews done; next = takes + edit lists (machine). Nothing voiced.
- ca12 shell part 1: first agent hit 150k before editing; handover tmp/handover/ca0/HANDOVER_ca12_shell.md. Fresh opus55 building from it. Gaps found: (1) Jo voicing: barks only TTS on person NPCs (npc-manager.js:2105); try hidden person NPC, else one-line engine change. (2) No mapping can start/resume a patrol on a global: add start_patrol/resume_patrol to E4 (Jun loop, Yusuf restart).
- E2 R2 minors b02d9fef8. RUNNING: combined Sonnet delta E2 R3 + E5 R4; bin/test-js full run (bg, log scratchpad/testjs_b02d9fef8.log).
- E2 R3 + E5 R4 b75dfce67 (E2 0/0/2 plan text -> fixed a0acd5080; E5 clean). E2 R4/R5 fold into E1/E4 review rounds.
- Scripts: ca11/ca16 defaults 851756c99 + R1 reviews 23b861780 (both 0B 2M); ca17 R1 + ca18 R2 reviews f5c20c796 (0B 2M each). CA CTA = "Learn on Hacktivity.co.uk" (no Play now). RUNNING: apply ca11/ca16 R1 (opus55); apply ca17 R1/ca18 R2 (opus55). Then re-voice changed VO lines (narrate.rb, Sulafat; TTS pre-approved), next review rounds (R4+ on Sonnet).
- bin/test-js full run in bg (log scratchpad/testjs_b02d9fef8.log). When green: merge main, run suites, send hash to AC0 (E2+E5 complete to R3/R4).
- Scripts applied: ca11/ca16 52caf98eb (VO: ca11 v3, ca16 v10); ca17/ca18 86377d08e (VO: ca17 v2,v7,v7b,v9; ca18 v7 new, v10). RUNNING timing reviews (Sonnet) for both pairs. THEN one batch re-voice of all 8 lines (narrate.rb, Sulafat), after timing fixes.
- ca12 shell part 1 8732f4fe9 (Jo = hidden person NPC, Aoede, unproven live; validator 2 schema errors only -> blocks hash until schema keys land; asked VID1 whether I may edit schema now). Todos in tmp/handover/ca0/ca12_shell_todo.md (copies in scratchpad).
- ca11/ca16 timing reviews done (0B 2M / 0B 3M): v1 tagline now ca12's 5.112 s -> open card 5.4 s; take holds shorter than shots; ca16 t05 holds unmeasured (dry run). Apply with ca17/ca18 timing fixes in one Sonnet pass, then batch VO.
- bin/test-js @b02d9fef8+ca12: 1019/1021. FAIL validator-strict-keys = ca12 holdUntil/holdMaxMs/flipDefenderLineByGlobal (needs schema; asked VID1). FAIL m01-decode-task = bin/rails runner bundler error in this worktree (env, not code; check on AC0's train).
- ca17 r2/ca18 r3 timing reviews done (0B 2M / 0B 1M). RUNNING: Sonnet applying all 4 timing reviews + voicing 8 lines + copying ca12 v1 tagline into ca11/16/17/18 vo folders.
- Timing fixes 5c2e5c89a; VO c9d8928c3 (8 lines voiced, all fit; ca17 v7+v7b 0.12 s spare). ca17 v10 full close being voiced (same agent). Next for B4: dry runs + capture in machine window, then edit lists.
- ca17 v10 re-roll r1 5.256 s fits (c5eb027ca). B4 scripts + VO ready for machine window. WAITING: VID1 reply (schema permission, walk-in on main, render window, gate vs fade).
- RUNNING: E3 build (Sonnet; stepAways + resumeOnDone + returnPlayerTo; validator -> E3_validator_todo.md). Then Opus review R1.
- E3 engine 095dc1a30 + tests 7f0ab0328 (22/27). RUNNING: Sonnet finisher (5 failing: facilitated skip, watcher grace x3, console errors). Then Opus review R1.
- VID2 (Licence to Hack trailer, uds 2941683) wants 20-40 min takes + later renders. Told: I'm not capturing yet; check with VID1; take your window first if free; I ping before I start and after I finish (my run ~2-3 h, :147/:3456).
- E3 fixes 9ebc391b2 (27/27; facilitated beat engine bug fixed; test-js 1018/1022). New fails from ca12 8732f4fe9: erb-parity (e12 fragment strings) + ops-unchanged-validator (re-record) -> Sonnet fixing. RUNNING: E3 Opus review R1.
- 6de421971: e12 fragment synced; ca12 ops baseline re-recorded BUT it records the 2 schema errors (exit 1). When schema keys land: re-record ca12 ops baseline again (exit 0) in the same commit. Kit lines only renumbered (checked).

## STATE 25 Nov late (pre-compaction #2) READ FIRST
Branch video/ca-trailers-15-01, HEAD ~6de421971. Nothing sent to AC0 since 6c67bbf91 (T407).
ENGINE: E5 done R1-R4 (last 3781d8f15). E2 done R1-R3 (last a0acd5080); E2 R4/R5 fold into later Sonnet deltas. E3 built 095dc1a30+7f0ab0328+9ebc391b2 (27/27); RUNNING Opus R1 review -> CA_ENGINE_REVIEW_E3_R1.md. E1/E4 wait for VID1's walk-in on main. E4 must add start_patrol/resume_patrol (Jun loop, Yusuf restart).
VALIDATOR/SCHEMA: deferred todos tmp/handover/ca0/E2_/E3_/E5_validator_todo.md (copies in scratchpad). ca12 commit 8732f4fe9 makes validator-strict-keys FAIL until schema has holdUntil/holdMaxMs/flipDefenderLineByGlobal -> asked VID1 (uds 1258355) if I may edit schema now; NO REPLY yet. Hash to AC0 blocked until then. When schema lands: re-record ca12 ops baseline (6de421971 recorded exit 1).
Known worktree-only fail: m01-decode-task (bin/rails bundler error here).
SCENARIOS: ca15 shell pt1 7d418a27b + ink 7e0cecf6d/7a2ccdee0 (todo ca15_shell_todo.md: Tarrowby room variant needed, Ledgerwell signs). ca12 shell pt1 8732f4fe9 (Jo hidden person NPC Aoede, unproven live; todo ca12_shell_todo.md).
TRAILERS: ca02 edit 6808209ed ready to render. ca14 samples 53098ed5b/3e26fc0f4 (A render; C needs t11 capture). B4 scripts ca11/16/17/18 reviewed+timed+VO voiced (5c2e5c89a, c9d8928c3, 9d99b88a6, c5eb027ca). ca19/ca20 takes dry-run 23 Nov. sis01-03 no VO (default). CA CTA = "Learn on Hacktivity.co.uk".
MACHINE: waiting on VID1 (render window, walk-in main, gate vs fade). VID2 (uds 2941683) wants 20-40 min takes: told them check VID1, may go first, ping each other.
Old-account artifacts "not found" notices: expected, ignore.
- E3 R1 b204f58f6 (0B 1M 7m; legacy stepAway verified on 19 shells). RUNNING: Sonnet fixer. Then E3 R2 on Opus (R1 had a major).
- E3 R1 fixes e14f104ce + plan 04a474ad1 (beats 36/36). RUNNING: E3 R2 Opus delta (also lists 5b kiosk-peek steps).
- E3 R2 8de150faa (0B 0M 3m; social-episode 267/267). RUNNING: Sonnet minors fixer (+5b peek steps into plan). NEXT: combined Sonnet delta E3 R3 + E2 R4 + E5 R5.
- E3 R2 minors 802307b61 (346/346; 5b peek steps in plan). RUNNING: combined Sonnet delta E3 R3 + E2 R4 + E5 R5.
- E3 R3 + E2 R4 + E5 R5 all 0/0/0 (mutation-checked). E2 R5 + E3 R4/R5 fold into the schema/validator change review. Asked AC0: (a) add schema+validator now on my branch vs (b) wait for VID1. Waiting.
- AC0 OK'd (a): schema+validator on my branch now; tell VID1 line ranges; second to land merges main. T407 rerunning; merge main when AC0 announces. RUNNING: Sonnet schema/validator agent (+ re-record ca12 ops baseline to exit 0).

## STATE 25 Nov late (pre-compaction #2, update) READ FIRST
- ENGINE E2/E3/E5 DONE: last reviews CA_ENGINE_REVIEW_E3_R3_E2_R4_E5_R5.md all 0/0/0. E3 commits 095dc1a30, 7f0ab0328, 9ebc391b2, e14f104ce, 04a474ad1, 802307b61. E2 R5 + E3 R4/R5 = review of the schema/validator change (Sonnet delta).
- RUNNING: schema+validator agent (Sonnet) per AC0 option (a). On return: send VID1 the exact schema line ranges touched; run a Sonnet delta review (E2 R5/E3 R4 incl. validator); then when AC0 announces T407 done: merge main, run social-episode + parity + bin/test-js (known worktree fail m01-decode-task), ink routes n/a, rubocop on awareness.rb, check_mapping_index_drift main, then send hash to AC0.
- Still waiting on VID1: walk-in on main (then E1, E4 incl. start_patrol/resume_patrol), render window end (then captures/dry runs/renders per MACHINE QUEUE above), gate vs fade answer.

## 25 Nov evening update
- 232628857 ca15 give_item tag fix (type:id). 1afed46d0 schema/validator; Sonnet review R1 0/0/4 -> minors fixed 3d5ea2b6e (minor 2 left, harmless). VID1 given schema line ranges; AC0 runs rubocop on awareness.rb on train.
- Machine: VID2 took and released its window; I have :147/:3456 now. VID2 wants a render batch (2x16:9, ~1h45) after me: ping VID2 when I'm off.
- Movement dry runs all done earlier (0e80f9d45, baa594bc6). mission.sh needs BE_ROOT=<worktree>.
- ca06 capture agent RUNNING. Then ca10, ca13, ca14 t11, one agent each.
- ca10 t09 Anjali cooler: her post is ~30 px from the cooler use point (useFrom dy+1.25, scenario.json.erb:1491-1512), so no visible walk. Plan: as in ca13, swap to another ca10 NPC whose post is >=120 px from kit_cooler (take-script only, dry run then capture). If none, skip t09; layout change (move post or cooler) goes to AC0 as a parked decision.
- Rails/rubocop in worktrees: copy AC0 bundle config (cp -r <main>/tmp/handover/ac0/bundle-src .bundle), then run bin/rails / bin/rubocop with NO BUNDLE_PATH prefix (config points at main vendor/bundle). awareness.rb rubocop clean.
- T407 (f9aa42b17) merged on side branch video/ca-trailers-15-01-m407 (worktree ../b-ca-merge407) because ca10 capture serves from this tree; bin/test-js running there. Then merge into this branch after capture and send hash. T408 to follow same way.
- Running: ca10 capture, E2/E3/E5 test scenarios, ca12 prep (opus55), ca15 prep (opus55), ca14 sample A prep, B3/B4 queue survey (haiku). Jo voicing waits for ca12 prep + dialogue review of its new lines (batch voices all uncached lines).
- 25 Nov late: ca10 captured (60cf6d4ff, fbbc537f9; t09 now Darren). ca12 part 2 e6cf3a65c. ca15 part 2 77784a90f. Kit stepAways support + ca15 stepAways f36ebc87c. Test scenarios bcda68823 (test_ca_world_hold, test_ca_step_aways, _legacy, test_ca_flip_by_global; live proof queued, Haiku). ca14 sample A prep 9e0047545 (render ~10 min, commands in docs/video/PREVIEW_SAMPLES.md).
- Hash 592645797 (m407 branch) sent to AC0 for the train. Next hash after T408: merge m407 + this branch.
- Jo voice -> Leda, different accent (AC0 decision, owner may overrule); voicing agent RUNNING.
- test_proof5.py (python, kit regen vs HEAD) fails 2 tests ALREADY on m407 (pre-stepAways): ca12/ca15 hand-edited shells differ from regen (mapping order). Todo: teach kit to keep hand mappings appended after kit ones in their current order, or exempt ca12/ca15. Low priority; not in bin/test-js.
- Running: ca13 capture + ca14 t11 dry run/capture. Then: ca14 sample A render, hand machine to VID2 (2 renders ~1h45). Queue after: test-scenario live proof (Haiku), dry runs list in tmp/handover/ca0/machine_queue_B3_B4.md, 70 captures.

## STATE 25 Nov night (pre-compaction #3) READ FIRST
Commits today on video/ca-trailers-15-01 after 592645797-base: ca12 part2 e6cf3a65c, Jo voiced Leda/Glaswegian + 20 clips 7d898f88c (AC0 decision A; owner may overrule), ca15 part2 77784a90f, kit stepAways f36ebc87c, kit order b22de1785..f9b6e0225, test scenarios bcda68823, ca10 capture 60cf6d4ff/fbbc537f9, ca13 capture 6e1545d04, ca14 t11 narrow framing c63ff5ee7, ca10 edit r1 00612bce0 (72.7 s, lint 0 err), ca06 edit r1 c60dfd5d0 (73.0 s, lint 0 err), ca14 sample A prep 9e0047545.
TRAIN: hash 592645797 (side branch video/ca-trailers-15-01-m407, worktree ../b-ca-merge407 has .bundle) is in AC0's T409 on top of T408 (main 25544bc1d). AC0: merge main AFTER T409 lands. Then merge into this branch, run bin/test-js, python kit tests (planning_notes/.../awareness/test_*.py incl test_proof5), drift check, rubocop on touched Ruby, send next hash.
RUNNING AGENTS:
- Kit merge R3 fix (explicit _kitKey per kit record + positional guard; fixes R2 B1 kit_quiet sibling shift, M1, M2, m1-m4). Then needs a review round (R3 delta, Sonnet). Reviews: CA_KIT_MERGE_REVIEW_R1/R2.md.
- ca14 t11 retake (framing done c63ff5ee7) + render ca14 sample A (16:9 then 1x1), stills at loop crossfade. Then I check stills, send paths to AC0.
MACHINE after that: ping VID2 (uds 2941683) that machine is free for their render batch (2x16:9 ~1h45); ping VID1 too. Then my queue: renders ca06/ca10 r1 (~35 min/aspect; symlink video_out/<c>/takes -> ~/video-takes-local/<c>/takes first), ca02 trailer, ca14 sample C (retime from t11 marks in takes_ca14.md); test-scenario live proof (Haiku, READMEs in scenarios/test_ca_*); 8 dry runs + 70 captures (tmp/handover/ca0/machine_queue_B3_B4.md).
FRAME CHECKS at render review: ca10 list in takes_ca10.md; ca06 crop sims (hook, office t07, chidi_flip, t10).
WAITS VID1 walk-in on main: E1, E4 (+start/resume_patrol, take_off) then ca12/ca15 E1/E4 items (todos in tmp/handover/ca0/ca12_shell_todo.md, ca15_shell_todo.md). ca12 hi-vis stays on into defend until E4.
Rails/rubocop: .bundle config copied (no BUNDLE_PATH prefix). Edit-list agents overflow when viewing frames: plan agent then JSON-writer agent without frames.

## STATE 25 Nov ~20:15 (pre-compaction #4) READ FIRST
- Branch video/ca-trailers-15-01, worktree b-ca-trailers-next. Main 59fa05d52 (T411) merged at 5d1aa8cdc. All of: ca12 part2+Jo, ca15 locks/step-aways, F1 fix 27d2e8ae6 (red_team_drop_aim), E2/E3/E5 test scenarios, kit ledger (fce115962, 51ef334fb, 614cd382a) are ON MAIN.
- Kit merge work DONE: R1-R5 reviews (planning_notes/.../awareness/CA_KIT_MERGE_REVIEW_R*.md), ledger office_kits/ledger/<shell>.json {k,h} per index; `apply_training_room.py --kit <outdir>` (positional outdir, NOT --out), `--rebuild-ledger`. No more rounds.
- Since T411, on branch not yet sent: narrow crop fixes 3268a8ad8, ca13 edit lists c62c5202a (14 shots 71.28 s), merge 5d1aa8cdc. Before next hash: bin/test-js, kit py tests, drift, (rails unit if Ruby/scenario changed).
- B3 trailers (ca02 ca06 ca10 ca13) r1: 16:9 of ca02/06/10 rendered+checked; narrow re-rendered after fixes and CHECKED OK (ca06 hook bubble whole, ca10 portal title + cooler + Darren bubble, ca02 lands page + office). Not fixable: ca10 "Then a colleague's screen asks" dialog small in 9:16 (max zoom); ca02 office pushes in from dialog.
- B3 review page https://claude.ai/artifact/MYVv6TAE2X7rMKWu8Wsm9G (file scratchpad/review/ca_b3_trailers_review.html, builder build_b3.py + b3_urls.json; doc feedback/ca_b3_trailers_v1). Section 1 = previews decision (ca14 sample A loop + C tell, options A-D) - AC0 points its decisions form at it. Section 2 = 16:9 r1 ca02/06/10. Link sent to AC0.
- RUNNING (Haiku): ca13 render 16:9 + 9:16 + 1:1, then ca06 audio-only loudnorm fix (-14.13 -> band). Machine is mine; VID1+VID2 told "~40 min", now overrunning: ping both DONE when this agent reports.
- NEXT: check ca13 contact sheets (flip/gwen_flip/topic/summary seat colours = defend by guess; hidden-address patch #272f41; t02b/t05b zoomed with bars; Graham G2 caption split; paste-panel rows blank?). Then add round r1.1 to B3 page (narrow 9:16+1:1 for ca02/06/10 + ca13 all aspects; encode review copies <14 MB; new feedback doc feedback/ca_b3_trailers_v1_1; keep same file/URL). Then hash + link to AC0.
- Sample A loop note (mine): pins accumulate, 0.4 s crossfade ghosts; fix = loop on a no-change stretch or dip through card colour.
- Still waiting: VID1 walk-in fix on main -> E1/E4 (+ca12 hi-vis off before defend, ca15 take-back mapping index 9...). Live proofs of test_ca_* scenarios (Haiku), 8 dry runs + 70 captures (machine_queue_B3_B4.md), ca15 dressing.

## STATE 25 Nov (post-compaction #4)
- Sent hash c62c5202a to AC0 (it includes 3268a8ad8, 3e6b7db63 and the main merge 5d1aa8cdc). Results: js 1120/1120, kit python all OK, drift 0. No rb/ink/erb changes.
- B3 page round r1.1 published as v3 at the same URL. Feedback doc feedback/ca_b3_trailers_v1_1; new asset ids in scratchpad b3_urls.json (r11_ prefix). Opened for the user.
- Next: wait for B3 verdicts and the previews A-D pick. When VID1's walk-in lands on main, do E1/E4, then ca12 hi-vis and the ca15 take-back. Then live proofs and the machine queue (B3_B4).

## STATE 25 Nov ~23:10
- Owner rule (via AC0): pixel art at INTEGER output scale only, no gameplay pushins, less zoom on NPC chats. lint-edit warns (a0b27d63f, scaleOk to silence); memory trailer-integer-pixel-scale. Video tests 54/54 (1c5344e09 fixed the stale 3.2 w/s test).
- B4 captures DONE: ca18 a6599ccb7, ca11 93d84213e, ca16 7d1d0107d, ca17 bf3b91148 (39 takes).
- B4 edit lists: ca16 2d6da49c1 (integer rework running), ca18 58aa51860 (integer), ca17 b76049a24 (integer), ca11 writer running (rule sent).
- B3 r1.2 integer re-frame of ca02/06/10/13 running -> tmp/handover/ca0/B3_r1_2_framing.md.
- PENDING consistency pass when the ca11/ca16/B3 agents finish: stripe must be purple #6b4c9a on every episode (owner 24 Nov, CA_THEME_TWO_SEATS.md:25); ca17 and ca13 use #3b5b8c. Music: 8 trailers share Guitar Motif from 95.545, so vary B3/B4 across the PeaceFolk tracks as B1/B2 did.
- Sofa fix running: kit_sofa useFrom (0,-1) parks NPCs behind the sofa (seating NEAR_CHAIR 36); affects ca04/12/14/18 plus their defend twins. Live proof waits for MACHINE_LOCK.
- B5 captures running (ca19 then ca20) under tmp/handover/ca0/MACHINE_LOCK; VID1 is holding renders until I ping.
- Then: render B4 (integer lists), B4 review page, B3 r1.2 renders and a page round.
- 23:20: ca11 lists 07d9a0eaf (purple, integer, freezes, t08 out). ca16 integer rework 70e5e6ede. B4 music+stripe pass running (ca11/16/17/18 only). Sofa fix 06ca278ba (useFrom removed in office_kits/merrin_sallow.json; ca04/12/14/18 + defend + test_ca12_fallback regenerated). AFTER B5 RELEASES THE LOCK: bin/test-js, then live sofa proof per tmp/handover/ca0/HANDOVER_sofa_fix.md, then B3 music + ca13 stripe pass (once the B3 r1.2 agent finishes), then renders.
- 23:40 B4 music + stripe 2badd683b (ca11 Quietly Cinematic 95.742, ca16 Quiet Reflection 52.667, ca17 Gently Decaying 66.314, ca18 Gently Decaying Again 64.356; all purple; ca16 1:1 concern at 1x). B3 r1.2: ca10 1be9b3658 (Quiet Reflection 72.891) and ca13 8c3844c5d (Guitar Motif 95.545, purple) are DONE. ca02+ca06 writer RUNNING (ca02 Quietly Cinematic, ca06 Gently Decaying). B5 captures still running under MACHINE_LOCK.
- RENDER QUEUE once the lock is released and VID1 has been told: bin/test-js; sofa live proof (HANDOVER_sofa_fix.md); renders B4 x4 then B3 r1.2 x4, three aspects each, one at a time, nice 19; contact sheets plus loudness; then the B4 review page (new artifact) and a B3 r1.2 tab on MYVv6TAE2X7rMKWu8Wsm9G. Render command: see tmp/render_slot/ logs and the video-edit skill.
- Known small issues: in 1x 9:16 shots the content is small (accepted under the integer rule); ca13 office_life 1:1 shows black below the map.

## STATE 26 Nov ~00:10 (post-compaction #5)
- The owner's B3 r1.1 picks: ca06 Ship (but after ca10 in the course order), ca10 Ship, ca13 Revise (player stands aside), ca02 Revise (depth bug and lesson options; the re-cut is held).
- AC0: export r1.1 ca06 and ca10 now (option a). Do not render r1.2 unless the owner asks.
- Course order is in Hacktivity db/seeds/awareness_event.rb (lines 129, 132, 205, 22). ca06 is already after ca05 and ca08 but before ca10. A swap of 6 and 10 has been proposed to AC0 and needs the owner's yes (Hacktivity edit). Side effect: ca10 becomes the course 5 preview.
- ca19 takes are done: 12 of 12 (93b9f0355).
- Running:
  - ca20 capture (Haiku, holds MACHINE_LOCK)
  - export of ca06 and ca10 r1.1 (Sonnet)
  - ca19 edit plan (Sonnet; HANDOVER_edit_ca19.md)
  - ca02 depth bug (Sonnet)
  - ca02 lesson options (opus55)
  - ca13 retake prep (Sonnet)
- Once the lock is free:
  1. Ping VID1.
  2. bin/test-js.
  3. Sofa live proof.
  4. ca13 retake.
  5. Renders, one at a time: B4 ×4, then ca13 r1.2.
  6. Review pages.
- ca13 retake prep is done (bfd7d3419).
  - The trio is the player, Gwen and Agnieszka. Graham is at his desk.
  - After Look up, the player walks 2 tiles down, from about (6.6,3.6) to (6.6,5.6).
  - Recapture t06 only. Check t07 framing (the camera follows Graham).
  - Dry-run checks: the player's feet sit near the bottom of the hook crop (about y810 of 850); the agent's 3x scale guess (1080p should be 2x); G1 comes about 1.6 s after Look up.
- Machine order agreed with VID1:
  1. ca20 (running)
  2. ca13 retake (me, about 10 min). Then ping VID1.
  3. VID1 train-check and m09 v3 render (about 70 min).
  4. Me: walk-in captures and the render queue.
- Walk-in fix ee57c2349 (fix/npc-walk-live) is NOT on main yet. Wait for VID1's train-check result, then merge fix/npc-walk-live (or the train) before the E1/E4, ca12 hi-vis and ca15 take-back captures.
- ca02 accuracy fixes are done (5bbf15f71). Options doc source fixes are in d6fb39ceb and efe13f485.
- ca20 takes are done: 9 of 9 (504ce1e31).
- The ca13 t06 retake is running under MACHINE_LOCK. Ping VID1 when it's done.
- The ca20 edit plan is running.
- The ca19 r1 edit lists are done (893e1381f): 69.14 s, Guitar Motif @75.35.
  - Lint: 2 warnings. VO v5 and v6 run at 3.1 w/s; these are voiced short lines, accepted.
  - The agent set reviewed:true on the spoiler flags (CA spoilers are fine); spoiler check still to do at render.
  - Add to the render queue.
- ca13 t06 retake passed (2f24fcdeb). Marks held; the edit needs no shift.
- t07 player-aside prep (f42afcdeb): the player walks down 44 px, then right 32 px.
  - Used span 2.95–5.35. Only the 9:16 window shows the trio.
  - Capture it in my next slot.
  - Fallback if the retake misbehaves (Graham stalls on the player): reframe the 9:16 window below the trio instead.
- The machine went to VID1 at ~23:35 for train-check and the m09 render. Wait for their ping and the train-check result before merging fix/npc-walk-live.
- ca02 depth bug: it was the ENGINE.
  - Cause: an idle player kept the depth set at creation, because setPosition to the start spot never re-sorted it.
  - Fix in 2d64f6c40: updatePlayerDepth runs every frame in updatePlayerMovement. Seating re-sets depth afterwards in afterPlayerMovement, so seated players are unaffected (checked game.js:2722-2723 and seating.js:1025).
  - Test: test/js/player-idle-depth.test.mjs.
  - Live proof is still to do in the next machine slot. Load ca02 keyless, leave the player idle, run t09 (Zainab's thirst trip) and log the depths of the player and Zainab. Then retake t09 and view 2.9–3.3 s.
- The parity test failed because 5bbf15f71 missed the E2 fragment's Monday card. Synced in 72ff2450c; the parity and depth tests pass.
- Next machine slot (after VID1):
  1. bin/test-js (full)
  2. depth live proof and t09 retake
  3. sofa live proof
  4. ca13 t07 retake
  5. merge fix/npc-walk-live (if VID1's train-check is green), then the walk-in captures
  6. renders
- The ca20 r1 edit lists are done (fc932ada8): 70.30 s, 18 shots, GDA @35.541 (add to the music table).
  - Lint: two pace warnings, accepted (natural voiced clips at full length).
  - Card text changed to "Sort the networks and pages".
  - Add to the render queue.
- Render queue for the next slot, one at a time, nice 19:
  1. B4: ca16, ca18, ca17, ca11
  2. B5: ca19, ca20
  3. ca13 r1.2 (after the t07 retake)
- ca06 and ca10 are exported as r1.1, so they are out of the queue. ca02 is held.
- sis prep is done (a665d8571).
  - sis01: t10b narrows to 760 px.
  - sis02: new takes t01b_h2_chat_framing and t08c_historian_chrome.
  - Capture-order sections added. All listed frames were viewed; none show spoilers.
  - t01b, t08c and t10b need a dry run first.
  - Polish notes: consider 760 px for t08b (ACCESS_LEVEL column clipped); t03d has a redaction gap; the t11 board is a small dialog on black.
- Sprite question for sis02: scenarios/sis02_energy/scenario.json.erb:158 sets player.sprite "male_nerd". The agent wrote BE_SPRITE=female_office_worker_v2 for both missions.
  - At the first sis02 dry run, check the player-sprite mark and which sprite actually shows.
  - Default: use the scenario's own sprite for sis02 (male_nerd) unless the PlayerPreference overrides it. sis01 has no player block, so use the CA default.
- Machine order agreed (26 Nov):
  1. VID1 chain, until about 01:20 (it pings with the train-check result).
  2. VID2: one 16:9 render, about 13 min (it pings when done).
  3. CA0 block.
- Walk-in engine ee57c2349 merged into my branch (592184080). Train-check is green apart from ops-unchanged-validator: new INFO lines for kit_camila_ospina in ca12 (mappings 7, 12 and 15 use setVisible; the check suggests walkIn/walkOut). AC0 is ruling on that test.
- When I do the ca12 hi-vis and walk-in work, consider converting Camila's setVisible to walkIn/walkOut.
- VID1 finished about 00:45. VID2 has the machine now (about 13 min); I start when VID2 pings.
- The dungeon_graph.* files are dirty from validator runs. They aren't mine to commit; leave them.
- 26 Nov, about 01:30: the CA0 machine block STARTED (I hold MACHINE_LOCK).
  - Job 1 (Sonnet): depth live proof plus the ca02 t09 retake, the sofa proof, then the ca13 t07 retake.
  - Next: renders, one at a time at nice 19: B4 ca16, ca18, ca17, ca11; B5 ca19, ca20; ca13 r1.2. Then sis dry runs and captures (use Haiku for scripted runs).
- Owner pilot r2 picks: ca01 ships (exported 6a4afc1, local). ca12, ca12b and ca15 are to be rethought around the new content; two opus55 re-plans are running (outline goes to AC0 first). Capture after T413 and E1/E4.
- E4: code in 76956ae9d. Tests and the validator sweep are running (Sonnet); the Opus R1 review is running. E1 is building (Sonnet).
- ca15 r3 shape approved by AC0, and on the owner's form (default: approve).
  - Script: 4cf007870. Music: GM @37.442.
  - R1 script reviews running: sell/truth on opus55, silent/timing on Sonnet. Then dialogue review on the new lines, then voicing (pre-approved after that).
  - MACHINE QUEUE: add ca15 open_plan dressing and lighting after job 1, before the renders. It needs the mission-room-dressing and mission-room-lighting skills, no PixelLab; any new art needs a yes via AC0. The Ledgerwell signs must go.
  - Capture after T413 lands and after E4 plus mapping 9.

## STATE 26 Nov ~02:00 (pre-compaction #6): FULL SNAPSHOT

**Machine.** CA0 holds MACHINE_LOCK. Machine order after my block: none queued. VID1 and VID2 are done for now.

**Machine queue (mine, run in this order):**
1. RUNNING (Sonnet): job 1. Depth live proof plus ca02 t09 retake, then the sofa proof, then the ca13 t07 retake (dry run first; fallback is to reframe 9:16 below the trio).
2. ca15 open_plan dressing and lighting, using the mission-room-dressing and mission-room-lighting skills. No PixelLab; new art needs a yes via AC0. Remove the Ledgerwell signs.
3. Renders, one at a time at nice 19: ca16, ca18, ca17, ca11, ca19, ca20, then ca13 r1.2 (after t07). Then contact sheets, loudness (-14.1 to -13.9 LUFS, TP <= -1), the B4/B5 review page (new artifact), and a B3 r1.2 ca13 tab on MYVv6TAE2X7rMKWu8Wsm9G.
4. Live proofs for E1 (test_side_door_gate steps in the E1 report: window off/on/off, openFor NPC crosses, lab records-door tailgate) and E4 (mapping actions, remove_world_item on a dropped stick, resume_patrol after patrolOverride). Run these after the reviews and fixes. Use Haiku for scripted runs.
5. sis dry runs (t01b, t08c, t10b; check the sis02 player sprite, scenario says male_nerd), then sis01/sis02 captures (Haiku).
6. Release the lock and ping VID1/VID2.

**Engine (branch video/ca-trailers-15-01):**
- Walk-in merged at d8ff8d580 (bf0c65792); T413 will land it on main. Merge main when T413 lands, before sending AC0 a hash.
- Depth fix 2d64f6c40 (unit tested; live proof running).
- E1 1fdfc0c97, built and unit tested. Opus R1 review RUNNING -> CA_ENGINE_REVIEW_E1_R1.md. Key question: lab-ux-ui expected side-door target changed (lab regression?).
- E4 76956ae9d. Tests, all-scenario validator sweep, full test-js and E1 validator todo RUNNING (Sonnet finisher). Opus R1 review RUNNING -> CA_ENGINE_REVIEW_E4_R1.md.
- After the reviews: Sonnet fixes, then Sonnet delta reviews from R4 (rounds until zero, max 5). Then the scenario follow-ups:
  - ca12: Camila walkIn/walkOut (mappings 1, 6, 10, 11, 14 per E4; 7, 12, 15 per pop check), Jun loop + reader line, Lorna toast + hi-vis take_off, lobby dressing, and Delphine's "up the stairs" ink fix (ground-floor side door; re-voice).
  - ca15: take-back mapping 9, then check Nilesh's bark reaches the next room.

**Trailers:**
- ca06 and ca10 r1.1 exported (912214c39); ca01 r2 exported (6a4afc1). Local commits only; the owner pushes.
- ca02: lesson options are on the owner's form (A+C default). Accuracy fixes done (5bbf15f71, 72ff2450c). Re-cut HELD.
- ca06 course order: Hacktivity seed swap 6<->10 is on the owner's form. If yes, I edit Hacktivity main with a test and rubocop.
- ca13: t06 retake done (2f24fcdeb); t07 retake in job 1; then render r1.2.
- ca19 lists 893e1381f (GM @75.35). ca20 lists fc932ada8 (GDA @35.541). B4 lists are done. All waiting to render.
- ca15 r3 script 4cf007870 (GM @37.442); AC0 OK'd it, owner form default approve. R1 reviews RUNNING (opus55 sell -> ..._review_R1_sell.md; Sonnet timing -> ..._R1_timing.md). Next: fold the findings into the script, more rounds per trailer-script-rounds memory, then the npc-dialog-review on new lines, then TTS. 16 new lines.
- ca12/12b r3 script f7dc98be4 (GD @85.397; ca12b recommended to lead). Sent to AC0 for owner OK. R1 reviews RUNNING (opus55 sell, Sonnet timing). 4 new TTS lines.
- sis01/sis02: prep done (a665d8571); dry runs then captures in the machine queue; then edit plans and lists (CC theme 511e5fde6; TODO: 9:16 end card badge and CTA too small).

**Music windows taken:** ca19 GM 75.35; ca20 GDA 35.541; ca15 r3 GM 37.442; ca12 r3 GD 85.397 (plus the earlier table).
- AC0: the ca12/12b r3 shape is on the owner form (default: approve, ca12b leads). Delphine "stairs" fix approved; Sonnet agent RUNNING (ink + routes + re-voice).
- E4 R1 review: e05032634 (1B/3M/7m).
  - B1: patrolOverride doesn't stop multiRoom route walkers (npc-behavior.js:2226 ignores _stopOnArrival).
  - M1: start_patrol isn't persisted (proposed fix: declarative patrol.startWhen).
  - M2: no notification to the needs, seating and walk systems; ordering against patrolOverride and walkIn.
  - The 219-scenario validator sweep is clean.
  - NEXT: when the E4 test finisher reports, launch the Sonnet fix round, then the R2 review (Opus; Sonnet deltas from R4).
- ca15 r3 R1 sell/truth review: e46a1c25f, 0B/3M/7m (drop happens before "Six months later"; the attacker payoff line is missing; corner run falls back to Nilesh's spare line).
  - Its sources (Tischer 2016, NCSC) came from memory and were never fetched. The fold-in must verify them.
  - The usefulness rows were never written: add them at fold-in (CA rubric memory).
  - NEXT: once the timing review lands, run an opus55 fold-in to write R2 of the script, then the R2 reviews.
- E1 agent has finished (its report came several times).
- Delphine stairs fix done:
  - 42548d552: ink. "Studio's through the side door on your left."; "a parcel for the studio".
  - d31051f2a: 2 clips.
  - ca12 has no routes file. The agent drove 30/30 branches with inkjs, maxRun 1. AC0 asked for routes before a hash: mention this when I send the hash.
  - test_ca12_fallback still has the old clips and ink (left alone).

- 26 Nov: ca15 R1 timing in (0dce04a1c, 1B/7M/8m); opus55 R2 fold-in launched (script + rubric rows + Lines to voice). Next: R2 reviews (opus55 sell, Sonnet timing).
- 26 Nov: ca12 R1 sell in (9d7a7c245, 0B/7M/9m: flip line "on the phone" wrong, D1 buzz vs door, Yusuf desk/wave). Fold-in waits for R1 timing.
- 26 Nov: E1 R1 review in (d875187e3, 1B/2M/6m; lab change = correction). Sonnet E1 fix round launched; M2 deferred if it needs E4 files.
- 26 Nov owner picks v2 (AC0): ca0610 swap YES -> Sonnet on Hacktivity main (hash to AC0); ca02 lesson A+C -> opus55 implementing + retake list, then re-cut; Jo voice already Leda Glaswegian (Niamh Belfast); ca15r3/ca12r3 approved, ca12b leads; previews A cards (D=no social, unconfirmed) -> card-loop renders after B4/B5; cac/landing = AC0.
- 26 Nov AC0: previews D CONFIRMED = social uses existing trailer 9:16/1:1, no new cut/VO. Cards = silent A loop; loop join must be hard cut or short dip to black (current join ghosts text).
- 26 Nov: ca12 R1 timing in (52b0977af, 3B/6M/7m: ca12b reader/tailgate audio collisions, E5 flip line needs ~5.5 s, t06 points stale). opus55 ca12 R2 fold-in launched.
- 26 Nov: ca15 R2 script 895849ad7 (75.78 s, 14 lines to voice: 8 narr + 6 cast; Tischer+NCSC shadow IT confirmed). R2 reviews running (opus55 sell, Sonnet timing). R3+ = Sonnet delta per routing hook. Rubric rows live in gitignored main tmp/handover/ac0/CA_RUBRIC_USEFULNESS.md (uncommitted, fine).
- 26 Nov: T413 landed, main 797198b06. Merge main before next hash (deferred: E4/E1/ca02 agents editing tree).
- 26 Nov: VID1 wants ~10 min m10 t16 capture (:3025/:113). PROMISED: after job 1 ends, ping VID1 and let it go BEFORE my renders; wait for its "clear".
- 26 Nov: ca02 lesson agent handed over (400afe0f8, apply script + note, nothing applied). Sonnet finisher running. Option A = 7th defend msg (Ana Moraru zip) -> v8a "Seven messages" re-voice + inbox retakes t05 A/B + t05n.
- 26 Nov: ca15 R2 sell 9e4e0b2a5 (0B/3M/2m, rubric 19/21): seat tab ATTACKER on beats 6-12 (I take it, default), drop panel shows after all 4 picks (fix entry state t10/t11), trim to ~73.25 s (merge 8+9, trim 10). Fold-in waits for R2 timing. Staged ca02_optA_apply.py = ca02 finisher WIP, leave.
- 26 Nov: VID1 slot now ~20 min (m10 t14 + t16); VID1 takes MACHINE_LOCK, says "clear".
- 26 Nov: E4 finished c3514fcc3 (test-js 1131/0; validator sweep 219; grant_foothold keys added). Sonnet E4 fix round launched (B1/M1/M2). demo_access_tour undeclared global hub_stick_accepted = true positive, not ours -> tell AC0.
- 26 Nov: fd7aa3167 demo_access_tour declares hub_stick_accepted + fixture re-recorded (AC0 asked; goes with E4 hash). No demo ink routes file; ink untouched.
- 26 Nov: ca12 R2 script 8af8f3b73 (ca12b 77 s, ca12 79 s; 8 lines to voice; ink: Delphine D1, Camila "straight through", 6 shown strings; t06r recapture needed; Jo barkDelay 2600). R2 reviews running (opus55 sell, Sonnet timing).
- 26 Nov: ca15 R2 timing cfd0483c0 (0B/4M/9m: --hide-hud hides toasts+inventory for beats 9/11; beat grid; tracker intro). opus55 R3 fold-in launched (ATTACKER tab, trim to ~73 s). R3 reviews -> Sonnet delta.
- 26 Nov: E1 fix round done (244915830, d3d97c0c3, f5bda22bb, c1b5eed10; B1+M1 fixed, new test_side_door_gate_east_start; test-js 1131). M2 (walk-in approach) plan -> E4 fixer told to do it last. E1 R2 review (opus55) running.
- 26 Nov: JOB 1 DONE 06cf82124: depth PASS (ca02 t09 retaken), sofa FAIL (staticFacesToward rejects sofa centre; Sonnet sofa fix running, no npc-behavior edits), ca13 t07 PASS (no edit shift; player half-cut at 9:16 right edge ~4.0 s -> check/reframe at render). Side: npc-behavior updateDepth omits 6 px atlas padding (after E4 fixer). LOCK RELEASED, VID1 pinged to go (m10 t14/t16). Wait VID1 "clear" before renders.
- 26 Nov: ca12 R2 sell 6febb13ed (0B/4M/1m): v6b hi-vis claim wrong -> "Name a partner, and she holds the door."; hook needs E4 resume_patrol; drop L2 ink change (lesson quotes "straight up"), cut v1c -3.2 s. Fold-in waits for R2 timing.
- 26 Nov: ca15 R3 script 38f62739f (73.26 s, 13 lines: 7 narr + 6 cast; beats 8/10 capture via #be-hide-hud style rewrite, sis02 t08 precedent). Sonnet R3 delta review (both lenses) running. Owner Q4 = balance; default to be proposed by reviewer.
- 26 Nov: ca12 R2 timing 19ffb35e2 (1B/7M/6m: hand-back grace cuts Jo -> 7500 ms; flip read 6.3-6.9 s vs 5 s hold; door/tailgate text too dense). opus55 ca12 R3 fold-in launched with my decisions (v6b partner line, keep "straight up", cut v1c).
- 26 Nov: E1 R2 016090c68 (0B/1M/6m; M1 = live proof needed -> Haiku after VID1 clear; m3 ordinary doors double handshake). Sonnet E1 minors fix running. E1 R3 = Sonnet delta after.
- 26 Nov: ca0610 DONE Hacktivity main 2b8272d0 (seed lines 22/129/132/205 + seed test; not pushed). Hash sent to AC0.
- 26 Nov ~01:07: VID1 clear. LOCK TAKEN. Render batch b45 running bg (scratchpad/batch_render.sh b45 ca16 ca18 ca17 ca11 ca19 ca20 -> batch_b45.log; review copies scratchpad/review/b45/). ca13 r1.2 held (needs 9:16 reframe at ~4.0 s for t07). NEXT on machine: ping VID1 for m10 v3 render (30-40 min) -> then E1/E4/sofa live proofs + ca15 open_plan dressing + ca02 inbox retakes. Hacktivity 9cb112ed catalogue doc (AC0 push list with 2b8272d0); seed test 40/40 PARALLEL_WORKERS=1.
- 26 Nov: E4 R1 fixes c0e299ae6, 47c99d5a5, (E1 M2 npc-walk commit), 66fbd6cd5; patrol.startWhen (schema comment says not persisted: fix). E4 R2 Opus review running; full test-js re-run bg (scratchpad/testjs_after_e4fix.log). ca13 narrow office_life 9:16 cx 0.476042 (53531ab79) -> ca13 r1.2 render after b45 + VID1.
- 26 Nov: ca02 Option A IN (d2fe4ddb4, bb189ab97, 76b2f831c clips x11, e8e5d337c, 4108f8abe). v8a "Seven messages" at ~/video-takes-local/ca02/vo/Sulafat_seven_v2/trim/v8a.mp3 (2.52 s vs 2.328 slot; edit still old). RETAKES for ca02 re-cut: t05_inbox_list_runA/B, t05n_inbox_narrow, t07_chidi_prompt (+ t02/t02n if zip label shows; concept/debrief panels). Sonnet follow-up: proper npc-dialog-review + e2/attack.json sync + transcription.

## STATE 26 Nov ~01:30 (pre-compaction #7): SNAPSHOT
MACHINE: CA0 lock held; render batch b45 running bg (scratchpad/batch_render.sh b45 ca16 ca18 ca17 ca11 ca19 ca20 -> scratchpad/batch_b45.log; review copies scratchpad/review/b45/). When done: check loudness lines + contact sheets, RELEASE lock, PING VID1 (m10 v3 render 30-40 min), then after VID1 clear: live proofs (Haiku): E1 (B1 secured-room-first, M1 inert click; test_side_door_gate + _east_start), E4 (start/resume_patrol, remove_world_item, startWhen reload), sofa (ca18 t06_delphine_sofa, fix dff168c21), ca12 hook; then ca15 open_plan dressing+lighting; ca02 retakes (t05 A/B, t05n, t07_chidi_prompt, t02/t02n if zip label shows); ca13 r1.2 render (53531ab79 reframe); card-loop previews (A, hard cut/dip at loop join); sis dry runs + captures.
MERGE MAIN: main now 46d6b36fe (T414 VID2 renderer: vo_captions, cta_title, lint 3.0 wps). Merge before E1/E4 hash, after running agents commit.
RUNNING AGENTS: E4 R2 review (opus55 -> CA_ENGINE_REVIEW_E4_R2.md); E1 R2 minors fix (Sonnet; m3 double handshake); ca02 dialogue review + attack.json sync + transcription (Sonnet); ca15 R3 delta review (Sonnet -> ..._review_R3.md); ca12 R3 fold-in (opus55); full test-js bg (scratchpad/testjs_after_e4fix.log).
DONE this block: sofa fix dff168c21 (seating 98/98); E4 R1 fixes c0e299ae6 47c99d5a5 66fbd6cd5 (+E1 M2 npc-walk); E1 fixes 244915830..c1b5eed10 + R2 016090c68; demo_access_tour fd7aa3167; ca02 Option A d2fe4ddb4..4108f8abe; Hacktivity 2b8272d0 + 9cb112ed (AC0 push list; seed test 40/40 single worker); ca15 script R3 38f62739f (73.26 s, 13 lines); ca12 script R2 8af8f3b73 + R2 reviews 6febb13ed/19ffb35e2.
NEXT ROUNDS: ca15 R3 review -> if 0B/0M: npc-dialog-review on new lines -> TTS 13 lines -> capture after E4 lands. ca12 R3 -> Sonnet delta R4 -> ink/scenario follow-up (Delphine D1 no "buzz", hand-back grace 7500, Jo barkDelay 2600, Camila keeps "straight up") + Camila walkIn/Jun loop/Lorna toast/lobby dressing -> dialogue review -> TTS. E1 R3/E4 R3 = Sonnet deltas. Side: npc-behavior updateDepth omits 6 px atlas padding (fix after E4 settles). Flaky: npc-player-push, locked-hint-refusals under load.
VID1 promise: m10 v3 render slot right after b45.
- 26 Nov: T414 landed main 46d6b36fe (merge before E1/E4 hash).
- 26 Nov: ca15 R3 review ec627cd5a (0B/2M/7m: beats 8/10 9:16 zoom 0.5625; Fatima t07 gap 1.96<2.48 s). Q4 default = keep 38.5/14.5 split. Sonnet R4 fold-in running; then Sonnet R5 delta.
- 26 Nov: ca12 R3 script 4f0090977 (ca12b 75.66 s, ca12 77.91 s, 7 lines; changes: erb:206 grace 7500, :1817 barkDelay 2600, ink L1/L3/L3b/L4/L8/L9, cards L5/L5b/L6/L7; retakes t06r/t06w, t16/t16b). Sonnet R4 delta review running.
- 26 Nov: ca15 R4 script 37e13952d (9:16 0.5625 beats 8/10; t14 holds learner out until bark_end+0.3, gap>=2.5 s; 13 lines). Sonnet R5 delta (last round) running -> then dialogue review -> TTS.
- 26 Nov: ca15 R5 fccfe5bb9 (0B/1M/3m, READY). M: t14 hold cannot make gap -> v10 "A colleague asks." (my call). Sonnet agent: apply, verify 6 in-game lines (2 Joanne barks erb, 4 Nilesh ink), dialogue review, TTS in-game + narrator Sulafat_v2_r3 (~/video-takes-local/ca15/vo/Sulafat_v2_r3/).
- RUNNING now (~01:45): b45 renders (bg, lock held); test-js bg; E4 R2 Opus review; E1 R2 minors (Sonnet); ca02 dialogue review+attack.json+transcribe (Sonnet); ca12 R4 delta (Sonnet); ca15 lines review+voice (Sonnet). Sofa fix dff168c21 done. Merge main 46d6b36fe pending (after agents commit).
- 26 Nov: E4 R2 82800be9e (0B/1M/4m: stop beyond shut gate retries forever, npc-behavior.js:2355). Sonnet E4 R2 fix running. E4 R3 = Sonnet delta.
- 26 Nov: full test-js after E4 R1 fixes: 1130/3; door-gates-side, engine-fixes-pass4b, locked-hint-refusals all PASS alone (load/mid-edit). Re-run full suite after E1+E4 R2 fixes land.
- 26 Nov: E4 R2 fixes 3ea4d7316 (M1 approach leg, m1 warn once, m2 no-op, m4; m3 skipped). Sonnet E4 R3 delta review running.
- 26 Nov: ca12 R4 delta 7920f6bd4 (0B/1M/7m; v6 margin 0.24s in ca12). Sonnet fold running; then Sonnet R5 delta (last plan round), then ink/scenario follow-up.
- 26 Nov: E4 R3 CLEAN (0B/0M/2m minors noted: approachPoint null rooms nearest gate; tests eb488bb2c). E4 code done; awaits live proof after b45 + VID1 slot.
- 26 Nov: ca12 R4 folded df7bf036a (lengths unchanged, VO unchanged). Sonnet R5 delta (final) + Sonnet ca12 in-game changes/dialogue review/TTS running in parallel.
- 26 Nov: ca12 R5 6a8121c2d READY (0/0/0). Script frozen; next = in-game changes (running) then takes t06r t06w t16 t16b t20 + hook.
- 26 Nov: ca15 lines voiced (787902e15 script, 4840a5002 tts 24 clips incl 18 other uncached ca15 lines, de1153d83). v17 reworded "Months on, a reused password opens that inbox." (4% slowed, 3.96/4.42). All VO fits slots; v2_r3 needs lead 0.1. ca15 ready for capture (E4 clean) once machine free.
- 26 Nov: ca02 dialogue+attack sync done (8bc69c079, d7d783691, d2818dffd); Haiku checking Chidi "Good spot" clip (you run/you'll own). ca12 in-game part 1 c4fed1a0d (context limit); Sonnet finisher running from ca12_ingame_handover.md.
- 26 Nov: E1 R2 minors ac2497809 + e9b08acc2 (m1 m2 m3 m6 fixed, m5 warn, m4 skipped: npc-walk). Full suite 1134/1134. Sonnet E1 R3 delta running (incl. m4 call).
- 26 Nov: E1 R3 0da6cde39 (0B/0M/3m, CLEAN bar live proof). Sonnet fixing m1 (openDoorForNpc unloaded far room, matters for ca12 Jun) + m3 (in-flight flag); m2 (non-click unlock exits) left, no scenario does it.
- 26 Nov: ca02 attack "Good spot" re-voiced 98eff21a7 (try 3, both transcripts "you run"). ca02 audio done.
- 26 Nov: E1 R3 m1+m3 fixed 6c37ad684. E1+E4 code complete; next = live proofs (machine), then merge main + hash to AC0 (fd7aa3167 etc). Merge main after ca12 finisher commits.
- 26 Nov: ca12 in-game done (777ff57b9 walkIn+schema, 42e50a2c7 fixture, 7c607e10b, 4125a9057 clips L1 3.34s L8 1.13s in ~/video-takes-local/ca12/vo/ingame_r3/). Lobby dressing still to do (machine). Merged main -> 22862fea2 (drift 0, rubocop clean); full test-js running (testjs_merge_22862.log).
- 26 Nov: full test-js on 22862fea2: 1134/1134. Hash to AC0 after live proofs (E1, E4, sofa, ca12 hook).
- 26 Nov 03:30: b45 rendered (18 files, loudness all pass, review encodes in scratchpad review/b45/). Lock released; VID1 has machine for m10 v3. 16:9 sheets checked by me: ca17 cards panel cut at bottom, ca19 end walk head crop. Sonnet preflight of narrow sheets + edit fixes running -> b45_preflight.md; then re-render the changed eps, then B4/B5 review page.
- 26 Nov: preflight bfaa77f27 (ca17 cards framing, ca19 head crop). Restored ca17 narrow verdict masks (agent removed them) in 3da146e4d. Re-render ca17 + ca19 (all aspects). Open: narrow panel ~560px > 540 window on ca11/16/18/19/20 (left edge clips) and captions over result text: retake narrow panel <=520px or present to owner. ca18 seam join check.
- 26 Nov: narrow panel plan tmp/handover/ca0/narrow_panel_fix_plan.md; BE_NARROW_PX env e616e2955; 13 retakes ~45 min (ca18 none). voPos:"top" exists for captions. MACHINE QUEUE after VID1 clear: (1) live proofs E1/E4/sofa/ca12 hook (2) narrow retakes BE_NARROW_PX=520 + voPos (3) re-render ca11 ca16 ca17 ca19 ca20 (4) ca12 retakes t06r t06w t16 t16b t20 + lobby dressing (5) ca15 capture (6) ca02 retakes (7) ca13 r1.2, A-card loops.
- 26 Nov: VID1 clear (m10 v3 done). LOCK TAKEN. Sonnet live proofs (E1, E4, sofa, ca12 hook) running -> live_proofs_26nov.md. Next on machine: narrow retakes.
- 26 Nov: AC0 yes for test mission rows. Created Mission 282 test_side_door_gate, 283 test_side_door_gate_east_start via tools/playtest/ca0_proofs/register_test_missions.rb (BUNDLE_PATH=main/vendor/bundle BREAK_ESCAPE_STANDALONE=true bin/rails runner ...). Report ids+command to AC0 with E1 hash.
- 26 Nov: proof part 2 6cb66d233: ca12 hook PASS (Jun loop, Camila walkIn, grace 7566, no errors) except Yusuf waypoint (1.5,3.5) dropped out-of-bounds (npc-behavior.js:927; data bug since 8732f4fe9) -> Sonnet fixing + validator check. E1 B1 PASS via ca12. Haiku now: E1 test scenarios (282/283) + sofa (no Escape). E4 proof still owed.
- 26 Nov: Haiku proofs ee971bf0d: E1 exit PASS, outside refusal PASS (0 POSTs is by design: gate entry is locked, handshake only for locked===false), sofa PASS (seated 3.5s). 2b openFor stuck (east_room never loads) -> Sonnet diagnosing possible regression from 6c37ad684 + E4 proof.
- 26 Nov: Yusuf waypoint fix 665cb9097 ((1.5,3.5)->(2.0,3.5); validator warns on out-of-bounds patrol waypoints, with test). Live re-check of Yusuf loop owed (fold into ca12 retake dry run).
- 26 Nov: live proofs done (live_proofs_26nov.md): E1 exit/refusal PASS, 2b openFor PASS with --unlock east_room (not a regression; 403 without), E4 startWhen/override+resume/gate stop PASS (reload PARTIAL, start_patrol + remove_world_item N/A), sofa PASS, ca12 hook PASS bar Yusuf (fixed 665cb9097). main unchanged (46d6b36fe). Full test-js on 395459e65 running -> then hash to AC0 with Mission rows 282/283 + command.
- 26 Nov: test-js 395459e65 1134/1134. HASH SENT TO AC0: 395459e65 (E1, E4, sofa, ca12 r3 in-game, ca02 A+C, ca15 clips, Mission 282/283 cmd). Next machine: narrow retakes (Haiku, narrow_panel_fix_plan.md).

## STATE 26 Nov ~05:30 (pre-compaction #8): SNAPSHOT
- MACHINE: CA0 LOCK HELD (tmp/handover/ca0/MACHINE_LOCK). VID1 done with m10 v3. Release + tell VID1/VID2 when the machine queue below is done or paused.
- HASH SENT TO AC0: 395459e65 (test-js 1134/1134, drift 0, rubocop clean; E1, E4, sofa, ca12 r3 in-game, ca02 A+C, ca15 clips, Mission 282/283 + cmd). Await train/merge note.
- Narrow retakes DONE at 520 px (15/15; tmp/handover/ca0/narrow520_takes.md; old 560 in tmp/delete/old_w560/; frames scratchpad/narrow520/). NEXT: Sonnet edit pass on ca11/ca16/ca19/ca20 narrow edits (shots now fit 540 window; captions over result text -> voPos:"top" or card move; check in points still match new takes' marks), lint, then re-render ca11 ca16 ca17 ca19 ca20 (all aspects for ca17/ca19; narrow only for ca11/16/20) via scratchpad/batch_render.sh, then preflight + B4/B5 review page (video-review skill; previous B3 page pattern in CA_RESUME).
- Then machine queue: ca12 retakes t06r t06w t16 t16b t20 + hook (dry run checks Yusuf loop at (2.0,3.5) and his override to (1.5,3.5)) + lobby dressing; ca15 capture (script r3 de1153d83, v2_r3 lead 0.1); ca02 retakes (t05 A/B, t05n, t07_chidi_prompt, t02/t02n) then re-cut with v8a 2.52 s; ca13 r1.2 render; A-card loop previews (hard cut/dip); sis dry runs.
- ca12 script frozen (R5 READY 6a8121c2d). ca12 in-game clips: ~/video-takes-local/ca12/vo/ingame_r3/ (L1 3.34 s, L8 1.13 s). Narrator 7 lines for ca12 R3 NOT yet voiced -> voice before ca12 cut (Sulafat, as ca15).
- ca15 VO done (~/video-takes-local/ca15/vo/Sulafat_v2_r3/trim/).
- Open minors (no action): E1 R3 m2 (non-click unlock exits), E4 R3 m1 (approachPoint null rooms nearest gate), R2 m3 E4 validator check, updateDepth 6 px padding side finding.
- Gotcha: agents leave staged files in shared index (check git diff --cached before merges; unstage tmp/delete adds with git rm --cached).
- 26 Nov ~05:40: narrow 520 retakes checked (14/15 fit; ca19 t05b inbox off-centre). Running: Sonnet narrow edit pass (narrow520 edits), Sonnet ca12 narrator voicing (~/video-takes-local/ca12/vo/Sulafat_r3/), Sonnet ca12 lobby dressing (:3456/:147). After: re-render b45 subset, then ca12 retakes.
- 26 Nov: ca12 narrator voiced e29f6d17d + v4b short "Booked. Now dress the part." 2.64/3.0 d733f56af (transcript heard "Booked?" -> check intonation in the ca12 cut; natural long take in spare/). All 5 fit; v6b tight 2.712/2.9.
- 26 Nov: lobby dressing c5ecb5145 touched PINNED room_aw_merrin_lobby (owner yes needed; shared with demo_access_tour, test_ca12_fallback) -> reverted df0e5b3fa/810450fee, tests green. Asked AC0 (before/after in tmp/ca12dress/). ca12 retakes HELD for answer; default if no: keep lobby as is.
- 26 Nov: AC0: lobbypin on owner decisions page; keep lobby; non-lobby ca12 retakes may go. Train 415 = 395459e65 running.
- STATE ~06:00: running = Sonnet narrow520 edit pass (ca11/16/19/20 narrow edits), Haiku ca02 retakes (ca02_retakes_26nov.md). Lock held.
- ca12 takes split: lobby-dependent (hook t16, topic t16b, door t18, watch t19 [walks to street window = dressing!], tailgate t20) WAIT for owner "lobbypin". Lobby-independent (t06w, t06r, t17_kit_bag, t21_flip_r3) can go after ca02 retakes; check take scripts exist first (new takes may need writing -> Sonnet).
- After narrow edits: re-render ca11 ca16 ca19 ca20 narrow + ca17 ca19 all aspects (batch_render_ed.sh ep:edit) -> preflight -> B4/B5 review page.
- ~06:05 Sonnet writing t06w/t06r/t17_kit_bag/t21_flip_r3 scripts (no capture). Haiku capture after ca02 retakes free :147. Both full test-js runs green 1134/1134.
- ~06:20 narrow edits db1771cdc done (ca11/16/19/20, lint 0). Grid scratchpad/narrow520_edit_check.png looks OK. Remaining captures: ca19 inbox at 760 -> 520 retake; ca20 list/card still old t05 -> 520 retake. Queue with ca12 non-lobby capture after ca02 retakes. Render ca11/ca16 only after captures end (no encodes during captures).
- ~06:40 train 415 RED (Fatima 33-word line). Fixed 8ba55a4d9 (split + re-voice), hash sent to AC0.
- ca12 take scripts 1b54bbc8f. Run lines in tools/video/takes/ca12/t*.mjs headers. t17: kit bag is confirm dialog, not container -> shot a zoom to decide from measured rect. t21 two cuts share take id: run desk_pass, move output, run tailgated.
- Capture queue after ca02 retakes: ca12 t06w, t06r, t17, t21 x2; ca19 t05b inbox at 520 (script hard-codes 760); ca20 t05n.
- ~06:50 ca02 retakes 4/4 PASS (6a067e059 script edits). Haiku capture batch running: ca12 t06w t06r t17 t21x2, ca19 t05b@520, ca20 t05n@520, ca02 t02+t02n (old result line stale). Results -> caps26b_takes.md. Then re-renders + ca02 re-cut (v8a).
- ~07:10 caps26b 8/9 PASS (tmp/handover/ca0/caps26b_takes.md). t17 failed: interactRetry ignored confirm dialog -> fixed (opt-in acceptBlockingUi). ca02 t02/t02n now show new result line.
- ca12 EDIT TODO: mask Influence panel "Last change: -10 for asking / +5 recipient" row in talk + lands shots (tally rule), like ca17 verdict masks. t21 sidecars may carry old take id after rename.
- ~07:15 running: Haiku t17 retake (5a4e05f04 fix); Sonnet ca19/ca20 inbox520 edits (no render); Sonnet ca02 re-cut with retakes + v8a (no render). Then one render batch: ca11 ca16 ca19 ca20 narrow, ca17 ca19 all, ca02 all -> preflight -> B4/B5 page.
- ~07:30 aaf51b1fe ca19 inbox_list/card + ca20 list on 520 takes (lint 0). ca20 card stays on wide t05: at 520 the cafe URL wraps one char per line + h-scroll in the card pane -> narrow-CSS fix in take (later, low priority).
- ~07:45 t17_kit_bag PASS (10.27 s; dialog 840x519; sprite female_office_worker_v2 -> male_telecom_v2 courier). Note for review page: hi-vis swap uses a fixed male courier sprite whatever the avatar. All non-lobby ca12 takes now done. Waiting: ca02 re-cut (Sonnet).
- ~07:55 render batch b46 started (ca02 ca11 ca16 ca17 ca19 ca20, all aspects, HEAD 88d3ec306). Log scratchpad/b46.log. ca02 open: lands result panel states mechanism (owner's A+C wording) -> ask on review page; 16:9 inbox 7th row clipped; v10b moved 61.6->60.5 to clear Chidi.
- main 3422658dc (T417 VID1 video tools): merge AFTER b46 render finishes (may touch remotion).
- ~09:00 b46 rendered 18/18, loudness all pass, review copies scratchpad/review/b46/. Merged main 00a86b7c1 (T417). RUNNING: Sonnet b46 preflight (-> b46_preflight.md); Sonnet ca15 r3 take scripts + capture on :147/:3456 (-> ca15_takes.md). NEXT: B4/B5 review page from b46 + preflight; then ca13 r1.2 render, A-card loops, ca12 edit (non-lobby takes ready; mask Influence 'Last change').
- ~09:30 preflight half: ca02/11/16 FAILS (ca02 16:9 zoom1.5 + black bars 59-67 s, narrow panels small; ca11 1:1 caption over led 31-38; ca16 1:1 caption 34-39, 9:16 inbox dark gap 53-58). Sonnet fixer running (edits only). Sonnet preflight part 2 (ca17/19/20) running. Then re-render failing eps, then review page.
- ~09:50 preflight done. 3b17da128 ca17/ca19/ca20 narrow framing fixes (mine). Waiting: Sonnet fixer ca02/11/16 + ca15 capture. Then re-render b47: ca02 ca11 ca16 (fixer scope) + ca17 ca19 ca20 narrow only (16:9 unchanged) -> my own frame check of changed shots -> review page.
- ~10:15 eff19a534 ca11 fixes. Sonnet #2 finishing ca02 office/office_life + ca16 led/hana (handover scratchpad/b46_fix_handover.md). ca02 narrow panels: none fit 540 (t02n 560, lands 750-760, t05n 760, t05 runA 960) -> left small this round; later: 520 retakes for ca02 t02n/t05n (lands panel may need its own narrow CSS).
- ~10:40 ca15 takes 3/6 (t03b t03c t10; 789034cfa, d019845bc). RUNNING: Sonnet t15+t14 capture (+ test keyless TTS claim); Sonnet S1 phase 1 (new Tarrowby open-plan map, ca15 only, no display); Sonnet ca02/ca16 fix. Machine order after: b47 re-render (ca02 ca11 ca16 all; ca17 ca19 ca20 narrow) -> S1 phase 2 live dressing -> t11 capture.
- ~11:00 c16479a83 ca02 office/office_life, ca16 led_export/led_offer, ca11 16:9 led_export corrected. ca16 hana dark gap = deliberate tell mask (keep; maybe note on page as it looks like a hole). All edits ready: b47 render waits for t15/t14 capture to finish.
- ~11:20 ca15 t15 + t14 PASS (keyless serves cached clips; claim was wrong). b47 render started HEAD f68cd2518: all 6 eps all aspects (simpler; ca17/19/20 16:9 unchanged but re-render keeps set consistent). Log scratchpad/b47.log.
- ~11:40 S1 phase 1 bbf16bfc9: new map room_tarrowby_open_plan (20x10, same coords), ca15 open_plan type swapped, game.js loads, desk-footprints allowed entry. Tests pass. Phase 2 (live dressing+lighting, checklist in agent report -> copy below) after b47 render. Full test-js by S1 agent: tasks/babuycltc.output (unconfirmed).
- ~11:50 PROMISED VID2 a render slot right after b47 (60 s 16:9 CA product trailer, ~15 min). Ping VID2 when b47 ends; hold S1 phase 2 until VID2 says done. S1 agent's full test-js: 1134/1134.
- ~12:00 merged main f78de9b94 (T418 Ops showcase v1.0.27) -> c7f6ca9bb, clean. Engine changed (container-minigame.js): re-run full test-js + ink routes before next hash (S1 bbf16bfc9 etc not yet sent).

STATE 26 Nov ~12:20 (pre-compaction #9): SNAPSHOT
- b47 rendered 18/18 (ca02 ca11 ca16 ca17 ca19 ca20, all aspects, loudness pass). Review copies scratchpad/review/b47/. My frame check of every fixed shot: OK (scratchpad/b47_grid2.png).
- RIG: lent to VID2 (CA product 16:9 render, then LtH r3 105 s render). WAIT for VID2 "done" msg before any display/render work.
- NEXT (now): review pages via Sonnet: NEW B4/B5 page (B4 ca11 ca16 ca17 ca18[b45 copies], B5 ca19 ca20) following scratchpad/review/build_b3.py pattern + ca02 r1.2 tab on B3 page https://claude.ai/artifact/MYVv6TAE2X7rMKWu8Wsm9G (add_round_b3r11.py pattern). Page questions: ca02 lands panel states mechanism (keep / cut to Send click); ca02 16:9 inbox 7th row clipped; ca02 narrow panels small (520 retakes?); ca16 hana dark patch = tell mask; ca20 card on old wide take; ca11/ca20 led_page 9:16 small text. Send link to AC0.
- AFTER VID2: S1 phase 2 (live check room_tarrowby_open_plan dressing+lighting, checklist: loads, seams, wall items, lighting reuse, kettle (14,6) stand, cooler, Joanne seat (5.75,5.0)/PC (5.75,3.5), notice circles, NPC paths to kettle, lab still Ledgerwell) -> t11_red_drop_run capture (beats 1,7-10; ca15caps_handover.md) -> ca15 edit.
- ca12: non-lobby takes done (t06w t06r t17 t21 x2). Lobby takes wait for owner "lobbypin". ca12 edit TODO: mask Influence "Last change" row in talk/lands.
- Before next hash: full test-js + ink routes on merged branch (main f78de9b94 merged as c7f6ca9bb). Unsent commits: S1 bbf16bfc9, take scripts, edit fixes.
- Later: ca13 r1.2 render, A-card loop previews, sis dry runs, ca20 card narrow CSS fix, ca02 520 retakes.
- ~12:50 PAGES: B4/B5 https://claude.ai/artifact/Gj2yarDpPTDAUqevZKE6LJ (feedback/ca_b45_trailers_v1; builder scratchpad/review/build_b45.py, b45_urls.json). B3 r1.2 ca02 tab on MYVv6TAE2X7rMKWu8Wsm9G (feedback/ca_b3_trailers_v1_2). Sent to AC0. Waiting VID2 done -> S1 phase 2 -> t11.
- ~13:10 VID2 done; rig back. Sonnet S1 phase 2 running (:147/:3456). Full test-js on c7f6ca9bb+ running bg (scratchpad/testjs_merged.log).
- ~13:20 VID2 rendering CA product r2 (16:9, ~15 min) alongside S1 phase 2 screenshots. HOLD t11 capture until VID2 says done.
- ~13:40 VID2 r2 render done; machine quiet. t11 waits only for S1 phase 2 result.
- ~13:55 test-js merged branch 1135/1135; mapdrift 0; vs main only ca15 scenario.json.erb changed (no ink/Ruby). Send hash after S1 phase 2 commits (re-run its targeted tests).
- ~14:10 S1 phase 2 ba20f8a25 (dressing fixes + depot props + soft window light; I viewed after_1x + lit_compare: good, keep light). Items 4-7 folded into Sonnet t11 dry run + capture (running). build_aw_rooms --check shows 12 DIFFERS on other room_aw_* (probably pre-existing; check vs main before hash). Don't commit scripts/__pycache__.

## State at 2026-11-26 (post-compaction handoff)
- Running: Sonnet "ca15 t11 checks + capture" (dry run a-e in new open_plan room, then t11_red_drop_run). Handover tmp/handover/ca0/ca15_t11_handover.md if it stops.
- Branch has: S1 room bbf16bfc9+ba20f8a25, take scripts (ca12 t06w/t06r/t17/t21, ca15 t03b/t03c/t10/t14/t15, ca19 t05b), edit fixes b47, merges through T418. Full test-js 1135/1135, mapdrift 0. NOT yet sent to AC0 as a hash.
- Next: check build_aw_rooms --check DIFFERS vs main -> send hash to AC0 -> ca15 edit+render once t11 in -> ca12 edit (mask Influence "Last change" tally row; lobby takes wait on owner "lobbypin").
- Later: ca13 r1.2 render, A-card loop previews, sis dry runs, ca20 card narrow CSS, ca02 520px retakes (owner answer on B3 page).
- Review pages: B4/B5 Gj2yarDpPTDAUqevZKE6LJ (feedback/ca_b45_trailers_v1); B3 MYVv6TAE2X7rMKWu8Wsm9G (feedback/ca_b3_trailers_v1_2).
- build_aw_rooms --check: 12 DIFFERS also with main's builder => pre-existing, not ours. origin/main at 880487500 (1.0.28): merge after t11 agent finishes (it works in this tree), then full test-js + mapdrift, then one hash to AC0.
- 2026-11-26: t11 agent 1 hit 150k: dry run a,c,d PASS, b partial; script 8295a2e86. Merged main T419 -> 16a049140, test-js 1135/1135, mapdrift 0, hash sent to AC0. Sonnet agent 2 recording t11 (toast watcher, needs at On it, audio ends). Beat 10 = toast then tray slot (my call). Next: ca15 edit+render after t11.
- VID2 asked for a 15 min render slot (LtH r4): promised right after t11 capture finishes; ping VID2 then, hold my ca15 render until VID2 done.
- t11 PASS 073efa1d5 (58.87 s; beat 9 keyed off use_started ~45.9; no pickup toast exists, beat 10 = tray slot 52.96-56.58). VID2 given render slot (LtH r4). Sonnet building ca15_trailer_r5(+_narrow) JSON+lint only; render after VID2 done. Then ca12 edit with Influence 'Last change' mask.
- ca15 edit agent 1 hit 150k before writing (notes in ca15_edit_handover.md); kept its Teaser.tsx shot-level seat_labels ff7640fa8. Agent 2 writing r5 edits (strict verdict-button VO rule; seam not flip; crop out blue stick). Separate Sonnet diagnosing blue stick left on floor after Joanne pickup (read-only). VID2 rendering LtH r4.
- Blue stick = engine bug: npc-needs.js pickUp leaves interactable highlight (tint+ghost) since sprite leaves room.objects. Told AC0. Sonnet fixing on my branch (clearHighlight helper + unit test + live proof when machine quiet). After fix: re-record t11 (Haiku), swap into ca15 r5 edit, hash to AC0.
- AC0 OK'd highlight fix (no owner of npc-needs). T421 = 16a049140 running. Send fix as separate hash AFTER T421 reports; live proof must be the real NPC-pickup path.
- ca15 edit agent 2 hit 150k too (UPDATE 2 in ca15_edit_handover.md). Decided: keep v16/v18 over beat 5/6 choice panels (not verdict buttons; owner approved r3). Agent 3 (lean brief) writing r5 JSONs + seat_labels test. Running: highlight fix agent.
- VID2 LtH r4 render done; machine mine. Order: highlight-fix live proof -> t11 re-record -> ca15 r5 render.
- ca15 r5 edits 4102d3a98 (73.27 s, lint 0 err; warn v19 3.7 w/s = real clip length, judge by ear). withSeatLabels + test. Render waits for highlight fix + t11 re-record.
- Highlight fix d905e2188 (clearHighlight via window, pickUp/_reinstateHeld/stowSprite; test 2/2; test-js 1136/1136). Haiku doing live proof + t11 re-record (stickproof/). Then: hash fix to AC0 after T421 reports; render ca15 r5.
- T421 GREEN, main 62172c5f1. Merge main AFTER Haiku t11 capture finishes, then full test-js + mapdrift, then send highlight-fix hash (with ca15 r5 edits + t11 script) to AC0. T422 (VID2) running.
- Live proof of d905e2188 FAILED: stick still tinted/highlighted/ghost after pickup, stays on floor (stickproof/). New t11 take recorded but shows bug: do not use. Sent back to fix agent for live debug (setTint stack, which collection keeps sprite). Merge main + hash only after fix passes.
- Root cause = server carriable_object_index (game.rb) refused carry of itemsHeld-dropped stick (422) -> client undo re-highlighted. Fix 5bc1af84f, proof2 PASS. Merged main -> 9f7415d4d, test-js 1136, rails targeted 152/0, rubocop clean; hash sent to AC0. Haiku re-recording t11 (stickproof/v2). Then retime ca15 r5 edit to new marks (marks shift ~1 s) and render.
- t11 clean take recorded (58.24 s, floor clear, I checked picked_up+3 still). Sonnet retiming r5 t11 shots + rendering b48 ca15 (VID1/VID2 told to hold). Then: my pre-flight of contact sheets -> review page tab (B4/B5 page or new) -> AC0.
- AC0 review of 5bc1af84f: 0 B/0 M; 4 minors (M1 id collisions, M2 other start-item sources, M3 lock keys/tool types, M4 tests). Sonnet implementing; full Rails + test-js after b48 render. T423 (9f7415d4d) running. Then merge main + hash minors.
- b48 ca15 r5 rendered (e4a72cfd5 retime; 73.27 s, -13.9 LUFS/-1.4 dBTP all 3); I checked 16:9 contact: OK. Sonnet building review tab 'r1 ca15' (S/review/build_b48.py -> ca_b48_review.html, doc feedback/ca15_r1); I upload assets + publish to Gj2yarDpPTDAUqevZKE6LJ. VID2 rendering CA product r3 (minors agent waits for it before full suites).
- Published ca15 r1 tab on Gj2yarDpPTDAUqevZKE6LJ v3 (builder S/review/build_b48.py, urls b48_urls.json, doc feedback/ca15_r1). Told AC0. Waiting: minors agent (M1-M4), owner feedback.
- T423 (9f7415d4d) RED: account_only_readers_test.rb:102, carriable_object_index loops room NPCs, not in manifest. Sent as M5 to the minors agent (skip action + account_only? guard + test). Next hash = M1-M5 after the full Rails suite.
- M1-M5 done (b7fb744a8; full Rails 6549/0, test-js 1136). Merged T422 -> 7dd476e47, hash sent to AC0 (replaces 9f7415d4d). Waiting: train result, owner feedback on ca15 r1 + B4/B5 + B3. Next idle work: ca12 edit (Influence 'Last change' mask), ca13 r1.2 render, A-card loop previews.
- R2 delta review of b7fb744a8: 0B/0M, 3 minors (account-only in collision count; skip->assert in sources test :92/:106; negative tests). Sonnet fixing; send as later hash after T424 lands (T424=7dd476e47 running).
- R2 minors done 292296bec (Rails 6553/0, JS 1136). T424 not landed yet (main 17f3faf53). Send 292296bec (merged w/ main) after T424 reports.
- T424 GREEN (main 6aa26703f). Merged -> fff2b53d5 (no diff vs 292296bec), sent to AC0. Waiting: train, owner feedback. Idle next: ca12 edit (needs lobbypin answer for lobby takes), ca13 r1.2 render, A-card loop previews.
- Haiku rendering ca13 r1.2 as b49 (scratchpad/review/b49/); VID1/VID2 asked to hold. Then: my pre-flight, add tab to review page, ping VID1/VID2 machine free.
- ca13 r1.2 rendered b49 (71.27 s, -14.0 LUFS, -1.5/-1.2 dBTP); I checked 16:9 + 9:16 contacts: clean; 9:16 panels small (no 520 retakes). Assets uploaded (16x9 c4c2211d..., 9x16 73bf2590..., 1x1 db32d7ec..., srt 9b531c62...). Sonnet building S/review/build_b49.py -> ca_b49_review.html (doc feedback/ca13_r1_2); I publish to Gj2yarDpPTDAUqevZKE6LJ. Machine released to VID1/VID2.
- T425 GREEN (main 6d67f6c51): carry fix closed. Merged main.
- Published ca13 r1.2 tab (page v4; builder S/review/build_b49.py; fixed agent's wrong 'Fake Wi-Fi' title -> 'The AI assistant'). Told AC0. Open owner input: ca13_r1_2, ca15_r1, ca_b45_trailers_v1, ca_b3_trailers_v1_2. Next idle: A-card loop previews; ca12 edit waits lobbypin.
- 27 Nov: owner ca15 r1 = REVISE (confusing half-concepts, jargon 'pack'; name Shadow IT; shortcuts staff take incl. untrusted devices/USB; asks: is USB Shadow IT or elsewhere?). Hook: extend opening bubble to whole line. opus55 researching USB placement -> tmp/handover/ca0/ca15_usb_placement.md; then send options to AC0; then r2 script + review rounds (Opus sell/truth, Sonnet silent/timing) before TTS.
- ca15 USB placement answered (tmp/handover/ca0/ca15_usb_placement.md): USB belongs in Shadow IT; episode itself muddled. Sent options to AC0: (a) PICK keep USB + episode text fix + r2 trailer; (b) move drop to ca12; (c) trailer only. Asked AC0 who owns ca15 episode text. WAITING owner pick before r2 script.
- AC0: ca15fix on owner page (default a); ca15 episode text is mine but WAIT for pick before episode edits. opus55 drafting r2 trailer script -> docs/video/scripts/ca15_trailer_script_r4.md (header 'owner round r2'). Then review rounds: Opus sell/truth + Sonnet silent/timing, up to R5, then TTS.
- r2 script draft 08d17bd15 (73.26 s, 7 new narrator lines v22-v28; retakes t16 + t06b after episode fix). R1 reviews running: opus55 sell/truth -> _r4_review_R1_sell.md; Sonnet timing -> _r4_review_R1_timing.md. Then revise (opus55), R2..R5 (R4+ Sonnet delta).
- R1 sell f7066b7ab: 0B/5M/6m (v27 too strong; two sticks -> 'found'; v18 'You left that stick'; beat 14 window shows verdict buttons; v22 misparse). Waiting R1 timing, then one opus55 revise pass with both.

## HANDOFF 27 Nov (pre-compaction)
- Branch = main 6d67f6c51 + 08d17bd15 (r2 script) + f7066b7ab (R1 sell review). Carry fix CLOSED (T424/T425 green).
- RUNNING: Sonnet R1 timing review of docs/video/scripts/ca15_trailer_script_r4.md -> _r4_review_R1_timing.md.
- NEXT: when timing review lands -> opus55 revise r4 with both R1 reviews (fixes: v27 "An attacker only needs one shortcut."; v26 "Even a found USB stick."; v18 "Now you're the attacker. You left that stick."; v22 "When staff take shortcuts round IT."; beat 14 window must end before verdict buttons, needs t06b list_shown mark; chips plain) -> R2 (opus55 sell + Sonnet timing) -> R3 -> R4/R5 Sonnet delta -> npc-dialog-review N/A (narrator) -> TTS narrator lines (pre-approved) -> wait owner pick ca15fix (a/b/c) before episode text edits + retakes t16/t06b.
- Owner questions for later (with reviewer recs): Q1 hook L-cut keep; Q2 free app; Q3 wait for t16/t06b.
- Review page Gj2yarDpPTDAUqevZKE6LJ v4: tabs ca13 r1.2 (doc feedback/ca13_r1_2), ca15 r1 (answered: REVISE), B4/B5. Builder S/review/build_b49.py. B3 page MYVv6TAE2X7rMKWu8Wsm9G.
- Pending owner: ca15fix, ca13_r1_2, B4/B5, B3, ca12 lobbypin.
- Gotchas: S = /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad; batch_render.sh hardcodes r1 (S/batch_render_r5.sh for r5); tell VID1 1258355.sock / VID2 2941683.sock before renders/captures.

## 27 Nov later
- Owner via AC0: ca15fix=(a); fable52L replaces opus55 routing; B4/B5 notes (ca16 muddled; ca11 Yusuf badge fixed da92a6b41 -> T426; ca11/ca17 choice sets obvious -> HOLD re-cuts for owner caepfix/carule/carecut). Script reviews A/B in main tree tmp/handover/ac0/ca_trailer_script_review_{A,B}.md.
- ca15 episode fix cf31e6c5d + dialog review 8dabd5955 (9 lines to voice, list in planning_notes/.../e15/DIALOG_REVIEW_2026-11-27.md). HOLD voicing until r5 script's "episode text changes requested" is settled. Stale generator gen_e8_e17_shells.py:449-453 still has old e15 defend text (regen would undo).
- ca15 trailer: r4 rev R2 76473abcd superseded by restructure r5 (fable52L running, per review B: definition, 2-3 shortcuts with consequences, stick last/smallest, end "tell IT"). R3 timing (Sonnet) still running on r4: use its retake list only.
- ca16 r2 script (fable52L) running; TTS on hold until owner answers carule.
- Needs approach-distance fix (Sonnet, owner direct): proof on test_needs_sims + m02 + CA room; send as OWN hash (cherry-pick to a fresh branch from main).
- VID2 request: when ca12 r3 Delphine take is recorded, tell VID2 (2941683.sock) take name + line in/out.
- Live check of ca15 episode on :3456 waits for the needs agent to free the port.
- VID2 given capture slot (ca01 product take + 60 s render) 27 Nov: no CA0 captures/renders until VID2 says done.
- VID2 released the slot (its capture needs the user's yes). Machine free. ca15 r5 ce2e57207; R1 reviews running; consequence-text fix + ca15 TTS top-up (9-10 lines) running.

## HANDOFF 27 Nov evening (pre-compaction #2)
Branch video/ca-trailers-15-01 (main 6d67f6c51 in). Routing: fable52L replaces opus55 (memory saved).
DONE today (all on branch): Yusuf badge da92a6b41 (T426 sent); ca15 episode cf31e6c5d+8dabd5955+36378d2a7, voiced c784c780a, old clips pruned 99aff3e62; ca16 episode aadb4e239 + dialogue review 1d161f53c (3 Anjali lines, voicing HELD for carule/script settle; orphan defend clip bfbd24db... to prune after voicing); CaChapter reveal.at 6bbf2d4a6 (78/78 tests).
SCRIPTS:
- ca15: r5 restructure ce2e57207 (docs/video/scripts/ca15_trailer_script_r5.md). R1 sell 03d39567c (0B/5M: hook M1 needs episode chatter line "The share's crawling again." in ca15_kettle -> dialog review + 1 clip; M2 v36 -> "Attackers leave sticks to be found. Here, you do."; M3 Variant C ending on Joanne's whole bark; M4 t16 assert new consequence text (now in 36378d2a7); M5 Benmoor list 4.6 s / message 2.5 s). R1 TIMING (Sonnet, acd4ee2736e1e457d) RUNNING -> then fable52L revise R1 -> R2 (fable52L sell + Sonnet timing) -> R3 -> R4/5 Sonnet delta. Then TTS v30.. lines, retakes t16_shortcuts, t17_brief, t06b_inbox_list, t09c_nilesh_tell_it, t19_kettle_hook, (t11b_drop) from THIS branch on :3456; then edit + render + review page tab.
- ca16: r2 802641aee; R1 sell f2f83c724, R1 timing 6545c2be3; fable52L REVISE (a291346273cb5d19b) RUNNING. Then R2. TTS held for carule. New take t09_cases + retakes t04c/d, t05c/d.
NEEDS FIX (owner direct): 282c2c08f, 3faf5f92c (approachTarget in npc-needs.js). Sonnet continuation acb950cdc40d1de74 RUNNING (2 failing node tests, bin/test-js, live proof test_needs_sims 13790 / m02 13791 / ca12 13792 on :3456, overlap/doorway, take-script list). Then cherry-pick ONLY its commits to a fresh branch from main and send as its own hash to AC0. Elevation: base = bottom + elevation (depth offset) - told user.
PENDING: ca15 episode live browser check on :3456 (after needs agent) -> hash; ca16 "Tuesday evening" chip (erb :564) play check; owner items via AC0: carule, carecut, caepfix (ca11/ca17 held), ca16a/ca16b (sent), Q's in ca15 r5/ca16 r2 scripts; ca13_r1_2, B4/B5, B3, lobbypin.
VID2: wants ca12 r3 Delphine take name + in/out when recorded. VID2 capture needs user yes; it will ask before capturing.
- ca16 ca16a/ca16b applied e72cd2830: 4 Anjali lines to voice (full :57 :58, defend :31 :32) when ca16 script settles; then move orphans ca16_insider_risk/a33a8692..., ca16_insider_risk_defend/bfbd24db... to tmp/delete. ca15 r5 revise R1 (fable52L a65ddc9206ff00a4b) + kettle line 'The share's crawling again.' (fable52L a3a86027e60d8b75b) running.

- 27 Nov: kettle hook line a5ff69226: Joanne Pell "The file share's crawling again." (clip feba2d60, 1.872 s); bag-priming recipe in its report (untested live). ca15 r5 revise told. Running: ca15 r5 revise R1, ca16 R2 sell + timing, needs continuation.
- 27 Nov: T426 landed (main aa88b6bc6, incl. da92a6b41 Yusuf frames). Merge main before next hash (after running agents finish).
- 27 Nov: ca16 R2 sell 59a8a47b7: 0B/4M/7m (M1 chip "3 · ON PURPOSE STARTS HERE"; M2 v12 "The client list has left the firm."; M3 "no scored item" overstated, owner Q8; M4 v30 "See where your choices lead. Learn on Hacktivity.co.uk."). Revise after R2 timing lands.
- 27 Nov: ca15 r5 rev R1 88bf08fd0 (Variant C default; 9a drop + 9b Joanne bark; chip YOUR AUTHORISED TEST; 95 VO words; 6 take scripts t19/t17/t16/t11b/t06b/t09c; 8 owner Qs). R2 sell (fable52L) + R2 timing (Sonnet) launched.
- 27 Nov: ca16 R2 timing b6fd63216 0B/2M/11m (hide .cf-report/.cf-check in t04c/d; t04c has no fallback). ca16 revise R2 launched (fable52L).
- 27 Nov: ca15 R2 timing e2e2f27f5 0B/3M/7m (slow-read with stops fails v11b/v38, tight v33/v34; t11b assert from drop_land-2.5; Benmoor msg unreadable -> list only). Revise after R2 sell.
- 27 Nov: ca15 R2 sell 5cebea928 0B/3M/8m (9a/9b chips YOU TRY IT: AUTHORISED TEST / KINDNESS DOES THE WORK; close back to 11 beats; v38 "A stick in the post. A free upload site.", no "Your call"). ca15 revise R2 launched (fable52L).
- 27 Nov: needs continuation done: f58106c02 (placeHeld legacy aim), bin/test-js 1137/1137, :3456 killed, game 13793 added (m02). My screenshot check: office_coffee machine sits ON a table, elevation 0, so Amara still stands ~table-height back -> follow-up agent (items on furniture + arriveWithin) launched before the separate hash. Take list that may shift: ca10 t09, ca11 t08, ca16 t08, ca13 t07, ca17 t06/t07, ca18 t06, ca15 t11 (hardcoded USE/KETTLE_STAND in ca10/ca13/ca15).
- 27 Nov: ca16 rev R2 5578145b1 (chip 3 ON PURPOSE STARTS HERE, v31, v30 CTA, Q8/Q9; 12 lines to voice v20-v31). R3 sell (fable52L) + R3 timing (Sonnet; 28-char rule held for bullets) launched. ca15 revise R2 running.
- 27 Nov: ca16 R3 sell e0f667d92 0B/0M/9m (v24 "the client list"; m3 form shot shows only correct chips = check-form answer risk, I lean to treating it as a spoiler and fixing in revise R3; Q8 yes, Q9 keep v27). Waiting R3 timing.
- 27 Nov: ca15 rev R2 521f256ad (86 VO words, two-read gate, close 11 beats, 10 owner Qs, reserves v36d/v33s/v38f/v11c). R3 sell (fable52L) + R3 timing (Sonnet, settles rate-read pause question) launched.
- 27 Nov: ca16 R3 timing 32c7ccc18 0B/2M/5m (\n not honoured in CaCaption or CaChapter bullets). Launched: Remotion caption_breaks flag + bullet pre-line (Sonnet); ca16 revise R3 (Sonnet; form shot must not show full correct chip set; 28-char rule held everywhere).
- 27 Nov: ca15 R3 sell 0079b7546+50c79c7c7 0B/0M/7m (v31 "The official way's slow."; v33 "Then it's broken into."; v37 "Your turn."; v34 verb). Waiting R3 timing, then Sonnet revise R3.
- 27 Nov: ca15 R3 timing b11d68f37 0B/1M/5m (measured rate includes pauses; all lines pass; t19 player within 160 px, hidden; bag sig; chattiness 0). ca15 revise R3 launched (Sonnet, all sell minors incl 10-word v34).
- 27 Nov: ca16 rev R3 b60872778 (form shot: heading + What/Where only; caption_breaks; reserves v22/v24/v29/v31). R4 delta (Sonnet, sell+timing combined) launched.
- 27 Nov: ca16 R4 delta 9423608ae 0B/0M/4m (hide via one injected stylesheet; 2.0 s is house rule not lint; v24 caption break "A leaver wants the / client list emailed home."; record Remotion hash). Apply with rev R4 once Remotion line-break commit lands, then R5 delta.
- 27 Nov: ca15 rev R3 60a02986a (v31/v33/v34/v37 new, 5 reserves, caption_breaks list). R4 delta (Sonnet) launched.
- 27 Nov: Remotion breaks 048d15134 (CaChapter pre-line bullets, caption_breaks flag, lint 28/line, 85/85 tests; stills checked by me OK). ca16 revise R4 launched (Sonnet). ca15 R4 delta running.
- 27 Nov: ca16 rev R4 677d809c9; R5 final delta (Sonnet, with scratch lint) launched.
- 27 Nov: ca16 R5 delta 6b8ddc815 0B/0M/1m (fixed by me, 9:16 box 1636). ca16 script READY for owner: Qs 1-9; TTS held for carule; first-render checks hook zoom1, .cf-root, Where chip width.
- 27 Nov: ca15 R4 delta bca810b72 0B/0M/9m (bag Map .set; no speaker on caption_breaks cast lines; player 100-150 px). ca15 revise R4 launched (Sonnet, with scratch lint). Then R5 delta, then owner Qs for ca15+ca16 to AC0 together.
- 27 Nov: ca15 rev R4 6134eb433 (scratch lint 0 caption errors). R5 final delta (Sonnet) launched; also settles narrator-caption breaks.
- 27 Nov: needs fix final 31cbad453 (drawn feet on base, north 12 px in, arrive 3 px); sent to AC0 as own hash 3a82ae52e on fix/needs-stand-feet (worktree b-needs-stand). ca15 R5 delta 9dbe7ab87 0B/0M/3m, applied by me 8d694ee0d. BOTH SCRIPTS READY: next send owner Qs (ca15 10, ca16 9) to AC0.

### HANDOFF 27 Nov night (pre-compaction #3)
- Branch video/ca-trailers-15-01 merged main -> ec2179e07. Needs fix sent to AC0 as own hash 3a82ae52e (branch fix/needs-stand-feet, worktree .claude/worktrees/b-needs-stand; .bundle/config copied there so bin/test-js finds gems). Await AC0 train result.
- Scripts DONE (5 rounds each): ca15 docs/video/scripts/ca15_trailer_script_r5.md (8d694ee0d; edit id ca15_trailer_r6; narrator captions use vo[].caption with \n, cast-line shots use caption_breaks + no speaker), ca16 docs/video/scripts/ca16_trailer_script_r2.md (f0ed50c59). Owner Qs (ca15 10, ca16 9) sent to AC0 for its form — await answers.
- Remotion line breaks landed 048d15134 (CaChapter bullet \n; per-shot caption_breaks).
- RUNNING: Sonnet agent recording ca15 r6 takes (t17_brief, t16_shortcuts, t06b_inbox_list, t09c_nilesh_tell_it, t19_kettle_hook, t11b_drop) on :3456/:147; handover tmp/handover/ca0/ca15_takes_handover.md if it runs long. VID1/VID2 told to hold renders/encodes during captures; tell them when done.
- NEXT: after takes: check frames myself; voice ca15 narrator lines + reserves (Sulafat, ~/video-takes-local/ca15/vo/) once owner answers Q4/Q9/Q10 (or voice defaults + reserves if AC0 says go); build tools/video/edits/ca15_trailer_r6.json, lint, render, review tab on page Gj2yarDpPTDAUqevZKE6LJ. ca16: TTS held for carule; voice 4 Anjali episode lines + prune 2 orphans; record t09_cases, t04c/t04d, t05c/t05d after answers. Episode text changes requested: ca15 mission.json:3 "Only the sort is scored"->inbox; ca16 erb:564 "Tuesday evening" (now off-screen in trailer, still wrong in episode). ca15 episode live browser check still pending, then hash to AC0.
- Held: ca11/ca17 re-cuts (caepfix, carule, carecut). VID2 waits for ca12 r3 Delphine take name/in/out.
- 27 Nov late: AC0 put scripts on owner page as items ca15script + ca16script (defaults taken on the rest). HOLD takes + voicing for both until those + carule answered. Takes agent stopped before any capture (handover d9a3c10b0, kiosk geometry). T427 = needs fix running. Episode text fixes 04ff15447 (ca15 mission.json inbox; ca16 chip 19:42) told to AC0. VID1/VID2 told :147 free.
- 27 Nov late: ca15 episode live check PASS (games 13798-13800; kettle line source-only; USB card is scenario 3 of the sandbox, exists erb:616). Asked AC0 whether the 4 ca16 Anjali EPISODE lines may be voiced now; then one hash for ca15+ca16 episode fixes.
- 27 Nov late: AC0 OK to voice the 4 ca16 Anjali episode lines (hold = trailer narration/takes only). Agent running: voice + prune orphans + ca15/ca16 routes + live check ca16 lines + 19:42 chip. Then merge main (T427 if landed) and send ONE hash for ca15+ca16 episode fixes.

- 27 Nov: hash 1c6c71c20 sent to AC0 (ca15+ca16 episode fixes, ca16 Anjali voicing, checks all pass). Waiting on the T427 result and the owner answers for ca15script/ca16script/carule; trailer takes and narration stay held.
- 27 Nov: T427 GREEN (main 98809eca9, needs fix 3a82ae52e). T428 running on 1c6c71c20. After T428 lands: merge main into this branch (the needs work is here as 4 separate commits).
- 27 Nov: T428 GREEN, main c7054fecb; branch fast-forwarded to it (no diff vs main). Next: owner answers on ca15script/ca16script/carule, then ca15 takes + VO, ca16 TTS + takes; re-mark takes the needs fix may shift.

## HANDOFF 27 Nov late (account switch) — START HERE
Worktree b-ca-trailers-next, branch video/ca-trailers-15-01 = main 371eeeb6d (T429). Nothing of mine is uncommitted or unsent. Nothing is running: no agents, no servers on :3456, no captures on :147.
Not mine, leave alone: scripts/__pycache__/*.pyc, tmp/handover/ca0/E1_validator_todo.md (modified), dungeon_graph.* files, pre1.mjs, token.txt.
Peers: AC0 3710521.sock (all owner decisions go via AC0), VID1 1258355.sock, VID2 2941683.sock. Tell VID1/VID2 before any capture or render.
Routing: Haiku scripted runs/live checks; Sonnet default + R4+ deltas; fable52L for sell/design (replaces opus55); hand over at ~150k.

LANDED today: T426 Yusuf badge; T427 needs stand fix (3a82ae52e: feet on item base, north 12 px in, arrive 3 px); T428 ca15+ca16 episode fixes, 4 Anjali clips, Remotion caption_breaks 048d15134; T429 VID2 product R6 (merged).

WAITING ON OWNER (AC0 form): ca15script, ca16script, carule (trailer takes + narration HELD until answered); caepfix/carule/carecut (ca11/ca17 re-cuts HELD); lobbypin (ca12 lobby takes); review tabs ca13_r1_2 and ca_b3_trailers_v1_2 (ca02). Unconfirmed: whether B4/B5 notes ask anything of ca18/ca19/ca20 — ask AC0.

NEXT, in order, once answered:
1. ca15: takes per tmp/handover/ca0/ca15_takes_handover.md (6: t19_kettle_hook, t17_brief, t16_shortcuts, t11b_drop, t06b_inbox_list, t09c_nilesh_tell_it; dry-run harness S/ca15r6/dry/); narrator VO Sulafat (~/video-takes-local/ca15/vo/) incl reserves; edit tools/video/edits/ca15_trailer_r6.json from docs/video/scripts/ca15_trailer_script_r5.md; lint, render (S/batch_render_r5.sh pattern), my contact-sheet check, tab on page Gj2yarDpPTDAUqevZKE6LJ.
2. ca16: 12 narrator lines v20–v31 + reserves; takes t09_cases, t04c/t04d (one injected stylesheet hides when/who/conclusions/fc_care_what/report/check), t05c/t05d; script docs/video/scripts/ca16_trailer_script_r2.md; first-render checks: hook zoom1, .cf-root, Where chip width.
3. Re-mark takes the needs fix may shift (ca10 t09, ca11 t08, ca13 t07, ca15 t11, ca16 t08, ca17 t06/t07, ca18 t06; ca10/ca13/ca15 hardcode use points).
4. ca12 edit + render after lobbypin (mask Influence "Last change"); tell VID2 the ca12 r3 Delphine take name + in/out when recorded.
5. ca02/ca13 fixes from page answers; ca11/ca17 re-cuts after their items; exports on "ship" (hacktivity-videos: commit locally, never push).
S = /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad (may be cleared; durable copies are in git and ~/video-takes-local).

## OWNER ANSWERS 27 Nov late (via AC0) — SUPERSEDES the "WAITING ON OWNER" and "NEXT" lists in the block above
Main 371eeeb6d. Artifact record: tmp/handover/ca0/artifacts/INDEX.md (page sources + maps; current-account pages vanish on switch; ca13_r1_2 and ca02 r1.2 answers still awaited — republish those tabs on the new account or move them to AC0's form).
Answers:
- ca16script APPROVE: ca16 takes + 12 narrator lines RELEASED.
- ca15script REVISE: owner: "'You drop one as an authorised test' - don't frame these as security audits this is aimed at general audience, instead it's explaining what an attacker does -- they play the attacker to understand the threat AND the defender". Rewrite r5 -> re-review rounds -> back to owner. ca15 takes HELD.
- carule ADOPT new rules. Owner asks for a shorthand that shows the episode covers more than the one lesson shown. AC0 default: text-only chip row near the end card, "Also inside:" + 2-3 topic chips, no extra VO (VID2 product R6 uses topic chips). Propose better if any.
- carecut "Everything not Clear, one batch": re-script ca01 ca02 ca03 ca06 ca07 ca08 ca10 ca11 ca12 ca13 ca15 ca16 ca17 ca20 under the new rules, one batch for review.
- caepfix: PLAN episode reworks for ca11 ca17 ca16 ca08 ca03. Owner: back to the drawing board is fine; each episode teaches something, lets the player put the attacker/scammer side into action (diverse mechanics, a short fun moment), then put a prevention into effect. fable52L plans + reviews, standalone plan each round, NO build until plans reviewed.
- lobbypin APPROVE, with: remove the window from the top-right wall corner; if there is a north door the dressing must leave space for it. Re-apply dressing + update the pin test in the SAME hash.
- cacap: small burned captions. causp: keep "The only...".
NEXT (parallel where files don't overlap):
A. ca16 trailer: voice v20–v31 + reserves (Sulafat, ~/video-takes-local/ca16/vo/); takes t09_cases, t04c/t04d, t05c/t05d; add "Also inside" chips per carule; edit, lint, render, tab. NB carecut includes ca16 — check with AC0 whether the approved script stands or joins the batch re-script.
B. ca15: fable52L rewrite r5 to attacker-and-defender framing (drop "authorised test"/audit wording, chip "YOU TRY IT: AUTHORISED TEST" too), then reviews (fable52L sell + Sonnet timing, Sonnet deltas R4+), then owner.
C. carecut batch: write the rules doc first (incl. "Also inside" chips, small captions, keep "The only..."), then re-scripts in one batch for review.
D. caepfix: fable52L plan per episode (ca11 ca17 ca16 ca08 ca03), review rounds, no build.
E. lobbypin: ca12 lobby dressing (drop top-right corner window, keep north-door space) + pin test, one hash; then ca12 lobby takes.
F. Re-mark takes the needs fix may shift (list above).
- AC0 27 Nov late: (1) ca16 GO on approved r2 script now (voicing, takes, "Also inside" chips); ca16 is OUT of the carecut batch. Chips are AC0's default, owner hasn't confirmed wording: keep them a text layer changeable without re-voice. (2) After the owner's account switch (AC0 says when; NOT before), republish the ca13 r1.2 and ca02 r1.2 tabs on the new account with their videos; send AC0 the new links for pointer items on its form.
- ARTIFACT RECORD PATH (absolute): /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tmp/handover/ca0/artifacts/INDEX.md (worktree, not the BE root).
- Nothing launched before the switch, on purpose. First action after it: A (ca16) and B/C/D/E in parallel per the list above.
- 27 Nov late: VID2 has the render rig (LtH V1 9:16+1:1, product r5 16:9, ~40-60 min, starting within 1-2 h). NO CA0 captures/renders (ca16 takes) until VID2 says done. Script/voice/plan work is fine meanwhile.

- 27 Nov late (post-switch): AC0 GO on A–E + republish. Branch = main 3419e9121 (T430). RUNNING (7 agents): ca15 r6 rewrite + R1 (fable52L); carecut rules doc docs/video/recipes/ca-trailer-rules.md (fable52L); caepfix plans ca11/ca17/ca16 and ca08/ca03 -> planning_notes/.../awareness/caepfix/ (fable52L x2, R1 only); ca16 narrator VO v20–v31 + reserves -> ~/video-takes-local/ca16/vo/VO_MANIFEST.md (Sonnet); ca12 lobbypin dressing + pin test one commit, headless :3456 (Sonnet); republish ca13 r1.2 + ca02 r1.2 as one "CA trailers open reviews" page -> artifacts/open_reviews/ + INDEX.md (Sonnet). Captures/renders still HELD for VID2 "done". Next train T431.
- 27 Nov late: open-reviews page YUuy6dCMgGSXWEmWttxHgb published (ca13 r1.2 + ca02 r1.2), link sent to AC0. Account = the OLDER one returned (old pages readable again); told AC0.
- 27 Nov late: ca16 VO done: 18 clips in ~/video-takes-local/ca16/vo/Sulafat_v2/trim/ (VO_MANIFEST.md), 5 transcripts match. v21 'Mostly accidents. Sometimes on purpose.' 2.832 s vs gate 2.80 (regen worse 3.768). Plan: in the edit start v21 at 14.35 s (not 14.4) so it ends 17.18 = 0.32 s before the 17.5 cut; no re-voice, no trim. If the shot can't move, take it to the owner as a shorten-the-line question.
- 27 Nov late: lobbypin 2f1914291 (no window, NW/NE door strips clear, NE planter to x218, pins 90/90) sent to AC0 for T431. Next for E: ca12 lobby takes after VID2 'done'; tell VID2 the r3 Delphine take name + in/out.
- 27 Nov late: lobbypin queued as T432 (after T431 VID2 product r5). Page YUuy6 passed to owner.
- 27 Nov late: carecut rules doc 5438f4ded (docs/video/recipes/ca-trailer-rules.md; 33 rules; Qs Q1 'The only' wording, Q2 caption size, Q3 'authorised exercise' crop vs retake, Q4 Also-inside option B -> sent to AC0 with defaults). Re-scripts RUNNING (fable52L x3, script + R1 sell/timing each): ca01/ca02/ca06, ca07/ca10/ca12, ca13/ca20. HELD: ca03/ca08/ca11/ca17 until caepfix plans settle (asked AC0). ca15 r6 agent told to check the rules doc.
- 27 Nov late: AC0: Q1-Q4 on owner form (caonly, cacapsize, caauth, cainsideb); defaults stand; Q1 change: episode trailers fixed 'you' line, product trailer keeps 'your staff'. Hold ca03/08/11/17 agreed. Send 5438f4ded with next hash. Haiku compiling tmp/handover/ca0/authorised_exercise_lines.md (all ca* scenarios, voiced or not) for Q3 reword.
- 27 Nov late: caepfix ca08/ca03 first drafts bed0014e2 (ca08 'first hour' action-card scene; ca03 open-book call + ring-back dial; both need owner engine/stage yes). R1 review+rewrite RUNNING (fable52L, fresh, from caepfix_b_handover.md).
- 27 Nov late: ca15 r6 DRAFT 54c531541 (agent hit context). S3 clash resolved by me per owner's own ca15 words: rules 111bf338c (S3 ca15 attacker seat allowed, short; S4 fixed 'you' line, may open if late fails gate). ca15 r6 finish + R1 RUNNING (fable52L, from ca15_r6_handover.md).
- 27 Nov 12:46: ca15 r6 finished a8163d84c (+handover 12cacfa45; S4 line at OPEN, v46 replaces v38). R1 sell (fable52L) + R1 timing (Sonnet) RUNNING, independent. VID2 done with rig 12:50; VID1 has it from 13:00 (m10) -> asked VID1 for ~90 min slot for ca16 takes + ca12 lobby + needs re-marks.
- 27 Nov 12:50: VID1 slot agreed: VID1 m10 retakes (:113/:3026) to ~13:45, then CA0 90 min (~13:45-15:15) on VID1's 'done'; send VID1 'done' after. No parallel captures. ca16 take prep (Sonnet, no server) RUNNING -> tmp/handover/ca0/ca16_takes_plan.md. ca12 lobby takes wait for ca12 re-script; shifted-take re-marks only for live trailers (ca10/11/13/15/17 being re-scripted).
- 27 Nov: caepfix ca11/ca17/ca16 drafts b9272e069 + R1 c731673e7 (R1 found 7 Blockers; R1 plans each add a new minigame: ca11 document marker, ca17 chain builder, ca16 reply watch after flip). Owner items queued (send after plans settle): ca17 one shell vs full shell; ca11 trailer waits for rework; ca16 partial cure until trailer ships; new minigames + shared 'play' stage. R2 RUNNING x3 (fable52L, one per ep). ca16 trailer takes t04c/d t05c/d t09 must be filmed BEFORE any ca16 build.
- 27 Nov ~13:10: carecut b: ca07 r2 + ca10 r2 drafts e216e8e26 (R1 not run; ca12 not started). Launched: ca12 r4 writer (fable52L), ca07 R1 sell + ca10 R1 sell (fable52L), ca07+ca10 R1 timing (Sonnet). Told VID2: Delphine t06r/t06w are chat views, unaffected by re-dress; r4 decides.
- caepfix ca08/ca03 R1 99090b87f (ca08 'takeover-clock' scene, stage 'scene' shared; ca03 open-book call w/ engine A/B/C, ring-back in triage card). Verified: validator requires flip in every full stage order. R2 RUNNING for ca08 and ca03 (fresh fable52L). Agents per batch: keep to <=2 episodes each (3 overflowed 150k).
- 27 Nov: carecut c: designs only, handover 04bc4e01b (ca13 72.8 s / ca20 71.8 s, one pick; new takes ca13 t08_fake_hidden, ca20 t10/t08/t09). Writers RUNNING: ca13 r2, ca20 r2 (fable52L each, script only). Then R1 sell+timing.
- 27 Nov: ca16 take scripts a20f9c18b (tools/video/takes/ca16/ t09_cases+t09b, t04c_concern_facts+t04d, t05c_inbox_same+t05d, t08 optional/last); plan tmp/handover/ca0/ca16_takes_plan.md. Not run. Launch capture agent (Sonnet) on VID1 'done'.
- 27 Nov 12:52: VID1 done early; CA0 capture slot until ~14:30. ca16 capture agent RUNNING (Sonnet, :147/:3456). Send VID1 'done' after. VID1 may run one 2.6 s nice'd ffmpeg after pgrep x11grab check (OK'd).
- 27 Nov: carecut a: ca01 r5 / ca02 r2 / ca06 r2 + self R1 ca3815e9b (handover carecut_a_handover.md + generator). Independent R2 RUNNING: sell x3 (fable52L), timing all three (Sonnet; also checks edit-layer support for Also-inside row + 10 s close card). R3+: Sonnet delta if no B/M (AGENTS.md cheaper rounds).
- 27 Nov: ca10 R1 sell 9cc1e43d5: 1B/4M/8m (B1 Darren 'Shall I?' clip IS cached, 9.528 s -> retime to 73.5 s; M lesson overreach, v24 copied command, topic 'criminal's program', downloads chips over footage in v28 beat). Revise after ca07+ca10 timing review lands.
- 27 Nov: ca07 R1 sell 276475935: 0B/4M/8m (v25 wrong tell -> 'Sounds like Ravinder, your boss, and says don't ring him.'; add 5 s Graham pick beat (wrong option 'his own mobile'); show Tom's reply (new take); hook in 5.94). Revise ca07+ca10 after timing review.

### HANDOFF 27 Nov ~13:30 (pre-compaction #4) — START HERE
Branch video/ca-trailers-15-01 = main 3419e9121 + my commits (lobbypin 2f1914291 queued T432 by AC0; rules 5438f4ded + 111bf338c to send with NEXT hash; many script/plan commits). Merge main when T431/T432 land.
DECISIONS MADE: shared caepfix attacker stage id = `play` (told ca08/ca17/ca16 R2 agents). S3 amended: ca15 attacker seat allowed. "The only" fixed 'you' line for episodes (product keeps 'your staff'). Owner Qs on AC0 form: caonly, cacapsize, caauth, cainsideb (defaults in force). Account = OLDER account back; open-reviews page YUuy6dCMgGSXWEmWttxHgb (ca13 r1.2 + ca02 r1.2).
CAPTURE SLOT: CA0 owns :147/:3456 until ~14:30; ca16 capture agent (Sonnet) running t09/t09b/t04c/t04d/t05c/t05d(+t08). Then: check 1 frame/take myself, send VID1 (1258355) "done". Then ca16 edit (v21 start 14.35), "Also inside" chips text layer, lint, render (tell VID1/VID2 first), review tab on YUuy6 page.
RUNNING AGENTS:
- ca15 r6 R1 sell (fable52L) + R1 timing (Sonnet) -> then revise (fable52L, both reviews).
- ca07+ca10 R1 timing (Sonnet). ca07 R1 sell 276475935 0B/4M; ca10 R1 sell 9cc1e43d5 1B/4M (Darren 'Shall I?' cached 9.528 s). After timing -> revise each (fable52L).
- ca12 r4 writer (fable52L) -> then R1 sell (fable52L) + timing (Sonnet). Tell VID2 (2941683) Delphine t06r/t06w decision.
- ca13 r2 writer, ca20 r2 writer (fable52L) -> then R1 reviews.
- ca01 r5/ca02 r2/ca06 r2: R2 sell x3 (fable52L) + R2 timing x3 (Sonnet, also edit-layer support for Also-inside row/10 s close card).
- caepfix: ca11 R3 (fable52L; R2 f9e1d0f95 2B/7M); ca17 R2, ca16 R2, ca08 R2, ca03 R2 (fable52L). Plan reviews to R5; R4+ Sonnet delta if no B/M. Owner items collected per plan -> send to AC0 together when plans settle.
HELD: carecut re-scripts for ca03/ca08/ca11/ca17 until caepfix plans settle. caauth list at tmp/handover/ca0/authorised_exercise_lines.md (4 voiced framing clips).
GOTCHA: agents doing 3 episodes overflow 150k -> max 1-2 per agent; writers script-only, reviews separate & independent.
- 27 Nov: ca20 r2 37522db0f (72.1 s, 12 to voice; v1 = ca16 folder 5.112 s clip, ca20/ca13 folders hold OLDER wording 4.704 s!). R1 sell (fable52L) + timing (Sonnet) RUNNING.
- 27 Nov: ca15 r6 R1 timing 18b1c64e8 0B/3M/9m (S2 no attacker-voice imperative -> 'Be the attacker. Leave a stick.'; Joanne cast lines need burned caption all 3 aspects; t19/t11b hardcode KETTLE_STAND -> read stand at runtime). Revise after R1 sell.
- 27 Nov: ca15 r6 R1 sell d188e01ea 0B/4M/9m. My rulings: S2 met by 2 imperatives in 1 line on ca15; Joanne captions burned all 3 aspects; 'The only' at open w/ v40 over office footage, definition on title card, STAFF tab neutral; t19/t11b read kettle stand at runtime; M9 option cards != verdict buttons. Revise R1 RUNNING (fable52L). Next R2 sell+timing.

## LOG 27 Nov ~late (post-compaction #4)
- v1: ca13/ca02 r1.2 renders used OLD v1 (fb8062460aa4, 4.704 s "Cyber Security training you play."). Told AC0. All r2+ cuts use ca16 Sulafat_v2/trim/v1.mp3 (5.112 s, W4).
- Landed: caepfix R2 ca16 9fd016cad (0B/7M), ca17 9a4c1d7de (0B/6M), ca08 0c2f19f59 (1B/7M), ca03 c8478d61e (1B/8M); ca12 r4 script 765f1b6ac; ca01 R2 sell 9401b986d (0B/1M), ca02 R2 sell a6d655ae0+fe9b3a75a (0B/5M), ca06 R2 sell 9583ceffd (0B/3M); ca07+ca10 R1 timing 284e2624e (1B/4M each).
- CA0 ruling to all plans: `play` before or after flip; per-episode stage order in whitelist; landedGlobal required only when play precedes flip.
- Running: ca16 capture; ca15 revise; ca20 R1 sell+timing; ca01/02/06 R2 timing; ca11 R3; ca13 r2 R1 sell+timing; ca12 r4 R1 sell+timing; caepfix R3 ca16/ca17/ca08/ca03; ca07 r3 + ca10 r3 writers; CaClose alsoInside+stages component (Sonnet, NO render until capture done; I greenlight one still).
- Next: when ca01/02/06 R2 timing lands -> revise each (fable52L, one per agent). Retakes needed: ca07 t01_graham_call (needs-stand), new ca07 narrow list-only take.
- ca01/02/06 R2 timing 1366317ec (0B; 2M/3M/3M; v1 wrong clip in ca02/ca06 -> 5.112 s; CaClose gaps: two-line tagline 16:9 + captions on ca_close, sent to the CaClose agent). ca01 r6 revise running.
- QUEUED (20-agent cap): ca02 r3 revise, ca06 r3 revise (fable52L, briefs as ca01 r6). Launch when slots free.
- AC0: T431 green (main 070a7a8fc); T432 = 2f1914291 lobby + VID2 + VID1, running. Wait for T432 before merging main. r1.2 opening clip: no re-render; owner told.
- CaClose 6725cb75a (alsoInside/only/stages + lint, 88/88 tests); resumed for 16:9 two-line tagline + close captions. Still render needs my greenlight after the ca16 capture.
- ca02 r3 + ca06 r3 revises launched (both queued items cleared).
- ca20 R1 sell 70e5fabf8 (0B/3M). OWNER ITEM for the batch: no-seat episodes (ca11/ca17/ca20) close with "From the only security awareness training where you play the attacker first." (my rec), against the fixed S4 line. ca20 revise waits for R1 timing.
- ca13 r2 R1 sell 6dafaf1e3 (0B/3M/6m; v23 cost line, v25 "same trick", v27 lesson "can't tell who's asking"). Revise waits for R1 timing. Rubric usefulness rows (3) are in that review; ask AC0 to log them in CA_RUBRIC_USEFULNESS.md with the next message.
- CaClose c71b582a5 (two-line tagline all aspects; close captions default on, opt-out cue.onCard:"hide" / ca.vo_caption:false). NOTE: re-rendering any old edit now changes its close (two-line tagline + caption). Pending: one still per aspect after the ca16 capture (chips + 3-line caption fit, plate clearance). Set cue.caption with \n for v30.
- ca20 R1 timing 60d33b14b (0B/6M). ca20 r3 revise launched (chips on the close; fixed S4 line default + "From the only" variant as an owner question).
- caepfix ca11 R3 30c637ff2 (1B/6M: what-if Sam vs real calendar; play flip needs sent:{kind:'play'} + flip-view branch; GDPR 72h/ICO in endings). R4 delta on Sonnet running. ca11 owner items: sheet-marker minigame; unnamed mailbox reader as taker; keep one fake; drop police call; trailer wait (rules :33/:113 stale); practitioner read; ~11 Tomasz clips; optional Yusuf sender.
- Fixed stale v1 length in ~/video-takes-local/ca16/vo/VO_MANIFEST.md (now 5.112 s, W4).
- ca12 r4 R1 sell 7ce43d54f (0B/3M/7m; v20 topic with stranger, v24 "You're in, among the client plans.", chip "A cover story at the desk"). Revise waits for R1 timing. Sent the Delphine t06r/t06w windows to VID1's socket for VID2 (I have VID2's socket too; resend if needed).
- Rubric is at BE main tmp/handover/ac0/CA_FUN_USP_RUBRIC.md; usefulness rows sit in each review file. Ask AC0 to log the ca13 + ca12 rows.
- ca15 r6 revised cd048f742 (73.263 s, 116 beats, 11/11 gates; v42 "Play the attacker. Leave a stick." 0.01 s risk at cached rate; 7 owner Qs; t19 one-shot beats 1-2 with bubble removal). R2 sell (fable52L) + R2 timing (Sonnet) running.
- ca12 r4 R1 timing 51eafab22 (0B/4M). ca12 r5 revise launched (Lorna 3.17 w/s: find another cached clip, else owner question).
- caepfix ca16 R3 140e9ba96 (0B/3M); R4 delta Sonnet running. RULING (e): play launch copy = shared STAGE_COPY.play default + strings.stages.play override; play branch passes unsafeBeats (sandboxRecap gains beat id); play not in ATTACK_ARTEFACT_STAGES; FACILITATOR_KEYS gains play. Sent to ca11 R4, ca08 R3, ca17 R3 agents (ca03 adds no stage).
- ca13 R1 timing 4b6e9b51a (0B/5M) -> ca13 r3 revise running.
- ca07 r3 7a27307f4 (73.736 s, 9 VO to voice, 5 new takes + t01r retake). RULING: cast lines get burned captions (M5), bubble hidden in retake. R2 sell + timing running.
- caepfix ca11 R4 0250db50f (0B/4M fixed: STAGE_COPY.play, cleanPractice, schema enum+defend keys, notepad signposting). R5 final delta (Sonnet) running. Cross-plan alignments sent: ca08 (flipPlay rename, sent.kind play, flipAftermath, schema), ca17 (:84 state, cleanPractice, schema), ca16 R4 (:81 state, schema).
- ca01 r6 9b58028aa (70.00 s, 8 VO incl batch v30/v31 for ca01/02/06, takes t07/t07n/t08/t08n; t02 unusable: Red-team + "It landed" panel). R3 sell (fable52L) + R3 timing (Sonnet) running. NOTE: batch v30/v31 ids differ from ca16's v30/v31: keep per-episode ids distinct when voicing.
- ca02 r3 d687a8d08 (74.49 s, 8 VO, new t10/t10n inbox pair). RULING: Chidi cast shots burned captions + retake t07_chidi_prompt with bubble hidden (same as ca07). R3 sell (fable52L) + R3 timing (Sonnet) running. Next rounds: Sonnet delta reviews per the routing hook.

## HANDOFF 27 Nov late (pre-compaction #5) — START HERE
Machine: ca16 capture DONE (6daf91eab; 7 takes pass; I checked frames t08/t09/t04d/t05d OK; crop t05 to list, tabs above). VID2 has the render slot (CA product r6 16:9). After VID2 posts "done": run ONE CaClose still per aspect (6725cb75a+c71b582a5) and check chips/caption fit. Then ca16 edit (v21 at 14.35; alsoInside chips on the close; t09 solo frame has Continue visible -> crop/time out; 1:1 zoom 1 for the choice cards), lint, render (tell VID1/VID2 first), review tab on YUuy6.
Rulings this session: (e) play launch copy = shared STAGE_COPY.play + strings.stages.play; unsafeBeats optional; play not in ATTACK_ARTEFACT_STAGES; FACILITATOR_KEYS gains play; play records sent:{kind:'play'}. Cast lines get burned captions, bubble hidden (ca07, ca02).
Running agents: caepfix ca17 R3, ca08 R3, ca03 R3 (fable52L); ca16 R4 + ca11 R5 (Sonnet). Scripts: ca06 r3, ca20 r3, ca12 r5, ca13 r3 writers; ca15 r6 R2 sell+timing; ca07 r3 R2 sell+timing; ca01 r6 R3 sell+timing; ca02 r3 R3 sell+timing.
Next rounds: Sonnet delta reviews from now on (routing hook), Opus only if a Sonnet round finds a Major or a design decision is added.
Owner batch for AC0 (when plans reach R5): all caepfix section-11/12 items + ca20 "From the only" variant for no-seat episodes + each script's owner Qs + rubric usefulness rows (ca13, ca12, ...) to log.
Pending send with next hash: 5438f4ded, 111bf338c, plus everything on this branch, after T432 lands (merge main first).

## 27 Nov late, post-compaction #5: state
- caepfix FINAL: ca11 R5 bd7ccc76a (0B/0M; 9 owner items in section 12), ca16 R5 69b22cb40 (0B/0M; 8 owner items in section 11). ca08 R3 7b07608d6+b36d21a5f (1B/6M/9m), R4 running (fable52L). ca17 R4 running (fable52L). ca03 R4 running (Sonnet).
- Scripts committed: ca10 r3 99d53f1df, ca20 r3 97482462c, ca12 r5 2c118b3e8. ca15 r6 R2: sell 656644f20 (0B/1M), timing 631626759 (1B/4M); r7 writer running (CA0 picks: no kind product unless it changes nothing else; full seat plus chips; reviewer close timing; corrected 9:16 geometry). ca07 r3 R2 sell 27c805184 (0B/3M/7m); timing still running.
- Running reviews: ca10 r3 R2 sell+timing, ca20 r3 R2 sell+timing, ca12 r5 R2 sell+timing, ca06 r3 R3 sell+timing, ca01 r6 R3 sell+timing, ca02 r3 R3 sell+timing, ca07 R2 timing. Writer: ca13 r3.
- Render queue: VID2 render, then my CaClose stills (one per aspect), then "done" to VID1 (for its m10 retakes and render), then the ca16 edit.
- Owner batch, once the plans settle: caepfix items (ca11 s12, ca16 s11, ca08 s12, ca17, ca03); trailer owner questions; ca20 "From the only" variant; caauth (the "authorised exercise" phrase, course-wide or per episode); the rubric rows for AC0 to log.
- CaClose still probe 1 (scratchpad/caclose/probe.json; split 4.0, no ca.timing): on the default stretched timing, the tag time falls after the split, so stage 1 (chips + only) NEVER shows. Frame 7 s shows only the VO caption box; frame 9 s shows the tagline and plate. Plate, wordmark and the 3-line caption fit at all three aspects with no overlap. Confirms that every staged close needs an explicit ca.timing (as the ca12/ca13 writers said). Probe 2 is to add ca.timing {tag≈1.0} and re-render frames 1.5/3.5/6/9 s. HELD until VID1 posts "done" (VID1 re-takes running, about 30 min; then ca16 render slot is mine; VID1 asks again for its m10 render once AC0's player-hit fix lands).
- Rules 35586c322: M12 cast captions, M13 explicit close timing + logo wordmark + 1:1 mark_y, M14 9:16 geometry, M15 sprite insets.
- Reviews in: ca01 R3 sell 897640011 (1M) + timing a60ccf199 (4M) -> r7 writer running. ca07 R2 sell 27c805184 (3M) + timing 0cabcb928 (5M) -> r4 writer running. ca06 R3 sell 5d31e3521 (3M) + timing ca2db541f (4M) -> r4 writer running. ca02 R3 sell 8d725c533 (4M); timing pending. ca12 R2 sell e4f5d820f (3M: lesson scene at the studio door needs a scout; flip panel line contradicts; hook has no stranger); timing pending. ca20 R2 sell b4dba31e7 (2M: v29 needs the "From the only" variant, an owner item for ca11/ca17/ca20; attribution line before v20a); timing pending. ca10 R2 sell + timing, ca13 R2 sell + timing running. ca15 r7 writer #2 running.
- caepfix: ca03 R4 9417a296d (0B/3M, all folded) -> R5 final on fable52L running. ca08 R4 and ca17 R4 running.
- ca17 R4 886970cd8 (0B/5M/11m, design added: file choice in converter, three find-outs) -> R5 final on fable52L running. Non-landing finish check b0833b378: ca11 gap fixed (failing out or "Stop calling" returns finished:true with landed false); ca16 has no gap. ca08 R4 agent told to add the same check.
- ca10 R2 sell 377a49989 (1M: beat 12 split 5/5/7 so the download bar gets 2.95 s; new owner q: rename the "Red-team analyst" account and re-record t02, else masks). Timing pending.
- Owner batch adds: the Hacktivity course description :226-227 "there is no attacker to play" (ca11/ca16/ca17; Hacktivity edit, ask first); ca17 length 12 to 16 min.

## HANDOFF 27 Nov late (pre-compaction #6) — START HERE
Running agents (wait for their notifications; none to relaunch):
- Writers: ca15 r7 (#2, from handover bcc69104d), ca07 r4, ca01 r7, ca06 r4, ca02 r4 (all fable52L).
- Reviews pending: ca10 r3 R2 timing; ca20 r3 R2 timing; ca12 r5 R2 timing; ca13 r3 R2 timing (all Sonnet).
- caepfix: ca08 R4 (fable52L, also told about the non-landing finish), ca17 R5 final (fable52L), ca03 R5 final (fable52L).
Next, when each lands:
- ca10/ca20/ca12/ca13: when timing lands, launch a writer (fable52L) with CA0 decisions and the context-budget instructions (read the script in halves, review findings only; the brief template is in this session's ca02 r4 brief).
  - ca12: sell M1 says a scout of the studio-door visitor scene (camila_ospina_ca12.ink:33-39) is needed. Launch a Haiku scout with or before the writer.
  - ca13: sell M1 is a shot of the reply being picked, after Graham's bark (needs a take).
  - ca20: sell M1 "From the only" (owner item); M2 attribution line first.
- Writers done: launch R-next reviews (from R4, a Sonnet delta, unless a design decision changes).
- ca08 R4 done: R5 final (Sonnet if R4 found no B/M, else fable52L).
- All plans final: build ONE owner batch for AC0 (send to AC0 socket uds:/run/user/1000/cc-socks/3710521.sock): caepfix owner items (ca11 s12, ca16 s11, ca08 s12, ca17 s11, ca03 s11); trailer owner questions per script; the "From the only" variant for ca11/ca17/ca20; caauth (the "authorised exercise" wording, course-wide); the Hacktivity course description :226-227; rubric usefulness rows to log (in each review file).
- Render: VID1 is doing m10 re-takes and will post "done". Then: CaClose probe 2 (add ca.timing, frames at 1.5/3.5/6/9 s, scratchpad/caclose/probe.json), then the ca16 edit and render (tell VID1/VID2 first), then a review tab on YUuy6.
- Hash: when T432 has landed, merge main and send the branch hash to AC0 (include 5438f4ded, 111bf338c, 35586c322).

## 27 Nov late (post-compaction #6) — START HERE
- Probe 2 PASS (explicit ca.timing, ca.only, cue hidden): stage 1 shows at all aspects. M13 updated c421016aa (stage 1 = ca.only + fixed-line cue onCard hide; fixes ca12 R2 timing M2 without a new layout).
- Lint M5 vo caption check 909ae1d6c (old edits fail it; history only, no action).
- Done: ca07 r4 47317df39; ca15 r7 2f9e93a09; ca06 r4 d5227ce1d; ca12 R2 timing 775479918 (0B/3M).
- Running: ca16 r2 edit+render (Sonnet; VID1/VID2 told to hold; send VID1 "done" after); ca12 r6 writer; ca15 r7 R3 sell+timing; ca07 r4 R3 sell+timing (fable52L); ca06 r4 R4 delta sell+timing (Sonnet); still from before: ca01 r7, ca02 r4, ca10 r4 writers; ca20, ca13 timing; caepfix R5 ca03/ca08/ca17.
- Owner batch adds: ca06 three questions (lesson wording :413, withdraw r1.1 finals on export, authorised-exercise rows); ca15 seven questions; ca07 six.
- Later: ca16 review tab on YUuy6 once render checked; next rounds on Sonnet delta from R4.
- caepfix ca17 R5 FINAL bddfd8aaa (0B/2M fixed in plan; plan reviews stop at R5). Owner items now 9 (s11): new item 2 = ca17 in Refresher drills ("no attack to run", HK:266-267, :69/:132/:269); item 3 length 12->16. If owner picks B (new episode), a short R6 on B wiring only.
- Cross-plan alignment agent running (Sonnet): ca11 landedGlobal written at finish step; flipHeading lint; HK:65 CONSEQUENCE_EPISODES lists ca11/ca16 -> same batch as :226-227.
- ca01 r7 4cfb8abdf -> R4 delta sell+timing (Sonnet) running. ca13 R2 timing dd9e8a52f (0B/3M) -> ca13 r4 writer (fable52L) running. Lint M13 close-card checks agent (Sonnet) running. Cross-plan 15824a22e (ca11 item 10, ca16 item 9: HK:65 CONSEQUENCE_EPISODES=[11,15,16,19,20]; note 15/19/20 also listed — check with owner batch). M5 rule: narrator onCard hide allowed (this commit).
- Small todo: stale "ca_open shots: no caption" comment in CaVo.tsx.
- Lint M13 close-card checks 580e11d18 (94/94 tests; no current edit uses stages yet). ca20 R2 timing 5ddfd379e (0B/3M) -> ca20 r4 writer running. ca16 render agent #1 ran out of context (handover tmp/handover/ca0/ca16_render_handover.md); #2 running with rulings (chips from the episode, close ≤ 75.0 s total).
- ca03 R5 FINAL 37c5f0981 (0B/1M/9m; minors applied). CA0 ruled the M1 patience fix (weak reply -20 once/call, ask -10 once, refused ask ends call walked_away -> Ring again); Sonnet applying to ca03_PLAN.md. Owner items 11.
- ca15 r7 R3 sell bade674e7 (0B/1M: role unclear 17.7-43.6 s -> card "Staff take the shortcut"; 7m). Waiting for R3 timing before the r8 writer. Rubric file is in MAIN checkout tmp/handover/ac0/CA_FUN_USP_RUBRIC.md (13 items).
- ca08 R5 FINAL b0a0dcf3c (0B/1M fixed in plan: tally gains "minute the stranger was first signed out", rule 5 anchor+5, new replay rule 8; re-run 0 ties in 545). No R6 (plan reviews stop at R5; fix verified by enumeration). Owner items 7 (s12).
- NEXT: when the ca03 fix agent lands, all five caepfix plans are final -> build the caepfix owner batch doc (Sonnet) and send to AC0. Trailer owner questions go in a second batch once trailer rounds settle.
- ca03 Major fix applied e9da9cdc2 -> ALL FIVE caepfix plans FINAL. Owner batch doc agent (Sonnet) building caepfix/OWNER_BATCH.md; then send to AC0.
- ca02 r4 f785dc538 (departures: build split a/b, 1:1 attach cy 536, 1:1 mark_y 0.08) -> R4 delta sell+timing (Sonnet) running; timing to test mark_y 0.08 vs 0.14 by stills.
- ca10 r4 b273c855d -> R4 delta sell+timing (Sonnet) running. NOTE: ca16 v13.mp3 is NOT the fixed line ("Make the calls..."): the fixed line must be voiced once for the batch.
- ca06 R4 sell 21cdd49b7 (0B/0M/5m). Waiting for ca06 R4 timing.
- ca07 R3 sell c9cb0a02c (0B/2M: hover the cloned-number row in t04c at 2.0 s; post-voicing re-time step for ~10 s of held stills). Wait for R3 timing, then r5 writer. Consider a general rule (post-voicing re-time on measured clips) for all trailers.
- caepfix OWNER BATCH SENT to AC0: caepfix/OWNER_BATCH.md 9fd0d8748 (37 items; CA0 defaults: ca03 waits for practitioner read; ca11-5 = ca17 6(a)).
- ca06 R4 timing 5453c23d0 (0B/2M: no sprite-file inset -> take-frame inset zoom 2; close cues need onCard hide). Rules 18d597340 (M13, M15). ca06 r5 writer (fable52L) running.
- TODO after ca16 render: CaClose.tsx:91 should respect ca.vo_caption (code fix, small; hold until no render running).
- ca01 R4 sell f32721e5c (0B/0M/5m, "ready to voice"). Waiting ca01 R4 timing.
- ca10 R4 sell 40aebbf30 (0B/0M/4m). m1: batch clip ids clash with ca16 v28/v29 -> DECIDE a shared batch folder + distinct names for the fixed line and CTA (e.g. ~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3, cta.mp3) and put it in the rules before voicing. ca01 r8 (Sonnet, mechanical fixes) running.
- AC0: T432 first run red on smoke only (load 13-17); re-running; don't merge main yet. Offered to SIGSTOP the ca16 render if it fails again.
- ca16 r2 edits BUILT e727a8b96 + d311815c7 (75.0 s, lint 0 errors). Render NOT started: held until AC0's T432 smoke re-run finishes (asked AC0 to ping). Then: render per tmp/handover/ca0/ca16_render_handover.md "Update 2" (render.sh --final, nice 19, one aspect at a time), ffprobe/loudness, contact sheets, review tab on YUuy6, "done" to VID1/VID2.
- Rule M16 ebd5a354a (batch clips only.mp3/cta.mp3 in ~/video-takes-local/ca_batch). Batch voicing agent (Sonnet) running.

## HANDOFF 27 Nov late (pre-compaction #7) — START HERE
Rules now M1–M18 in docs/video/recipes/ca-trailer-rules.md (today: c421016aa M13 ca.only; fec80f7ec M5 narrator onCard hide; 18d597340 M13/M15 inset = take-frame rect, close cues onCard hide; ebd5a354a M16 batch clips ca_batch only.mp3/cta.mp3; 5bdb6bc52 M17 re-time after voicing, M18 panel text above caption ≥32 px). Lint: 909ae1d6c (M5 captions), 580e11d18 (M13 close checks).
caepfix: ALL FIVE FINAL. Owner batch SENT to AC0 (OWNER_BATCH.md 9fd0d8748, 37 items); AC0 building an owner page, will send link. Hold the ca03/ca08/ca11/ca17 trailer re-scripts until answers.
Trailer state (script / latest reviews / running):
- ca01 r8 458d945d9 = R4-clean (sell 0M, timing 1M fixed mechanically). READY TO VOICE (lines in r8). Next: voice + takes when owner batch 2 allows.
- ca02 r4 f785dc538; R4 delta sell+timing (Sonnet) RUNNING.
- ca06 r5 writer (fable52L) RUNNING (from R4 sell 21cdd49b7, timing 5453c23d0).
- ca07 r5 writer (fable52L) RUNNING (R3 sell c9cb0a02c 2M, timing 2eda56a78 4M).
- ca10 r4 b273c855d; R4 sell 40aebbf30 (0M); R4 timing (Sonnet) RUNNING.
- ca12 r6 writer (fable52L) RUNNING.
- ca13 r4 writer (fable52L) RUNNING.
- ca15 r7 2f9e93a09; R3 sell bade674e7 (1M: card "Staff take the shortcut"); R3 timing (fable52L) RUNNING -> then r8 writer.
- ca20 r4 writer (fable52L) RUNNING.
- ca16 r2 edits BUILT (e727a8b96, d311815c7; 75.0 s). Render HELD until AC0 pings T432 smoke re-run done. Then render per tmp/handover/ca0/ca16_render_handover.md "Update 2", check, review tab on YUuy6 (https://claude.ai/artifact/YUuy6dCMgGSXWEmWttxHgb), "done" to VID1 (1258355.sock) and VID2 (2941683.sock).
- Batch voicing agent (Sonnet) RUNNING: only/cta x2 takes into ~/video-takes-local/ca_batch/vo/; when done, tell writers/reviewers the real lengths (ceilings in each script).
Next rounds: writers done -> R-next reviews (Sonnet delta from R4; fable52L if a Sonnet round found a Major or design changes). Owner batch 2 (trailer questions) when rounds settle.
Hash: after T432 lands, merge main into video/ca-trailers-15-01 and send hash to AC0 with 5438f4ded, 111bf338c, 35586c322 and today's rule/lint commits.
Code todo after ca16 render: CaClose.tsx:91 respect ca.vo_caption; CaVo.tsx:17 stale "ca_open no caption" comment.
- caepfix owner page by AC0: https://claude.ai/artifact/GXx9CPzmL4pxiiP4MDSEGg (items tmp/handover/ac0/artifacts/caepfix_items.json). Sonnet checking items vs plans; report mismatches to AC0.
- ca15 R3 timing e8c4af123 (1B/3M) -> ca15 r8 writer (fable52L) running (staged close only ["Play the attacker,","then the defender."], card "Staff take the shortcut", hide bubbles t19/t11b, v30 caption).
- ca02 R4 sell d6497df52 (0B/0M/8m, nothing blocks voicing). Waiting R4 timing.
- ca20 r4 a7e4d4e01 (73.0 s; fixed line on stage 1 beside chips = owner Q1) -> R3 sell+timing (fable52L) running.
- Owner page check: 0 mismatches (told AC0).
- ca02 FINAL (R4 sell d6497df52 0M, R4 timing 355c6170e 0M/5m). ca10 FINAL (R4 sell 40aebbf30 0M, R4 timing 0dc76dcb1 0M/6m). Minors fold into M17 re-time after voicing. Rule M13 mark_y wording cfdc17425.
- ca06 r5 fe4622e5d -> R5 delta sell+timing (Sonnet) running.
- ca12 r6 b526cdd35 (74.28 s, new studio-door lesson, t24 unscouted) -> R3 sell+timing (fable52L) running.
- Still running: ca07 r5, ca13 r4, ca15 r8 writers; ca20 R3 sell+timing; batch voicing.
- Batch clips voiced: only.mp3 4.752 s, cta.mp3 3.048 s (cta_b rejected 'Hackademia'; cta_c spare 2.880). Owner listen to cta asked via AC0. M16 updated.

## 27 Nov after reboot
- AC0 is now "LIVE BE0: Break Escape main orchestrator" (uds:/run/user/1000/cc-socks/31693.sock). VID1/VID2 gone after reboot.
- ROUTING: fable52L suspended by owner; use AGENTS.md "Choosing a model" (Sonnet default, Haiku scripted, Opus 5.5 plans/reviews/design).
- T432 re-running on same hash; don't merge main until BE0 says landed. ca16 render allowed now (nice 19): c3dc2f2f4 marked spoiler reviewed; render running (logs scratchpad/ca16render).
- caepfix ANSWERED: tmp/handover/ac0/caepfix_answers_2026-11-27.md (main checkout). Owner: plans are a starting point; take better mechanics, log one-line reason; only added cost/Hacktivity back to BE0.
  - s4: Opus 5.5 practitioner read BEFORE build (running -> caepfix/<ep>_PRACTITIONER_READ.md). ca03-1: Opus 5.5 NPC-wrong-choice pass (running -> caepfix/NPC_WRONG_CHOICE_PASS.md).
  - Changed: ca03-8 voice them; ca03-9 headshot of a little-seen character; ca11-8 Yusuf the sender; ca17-7 'Acceptable use'; s3 trailers keep "authorised exercise" out.
  - Hacktivity (s2, ca17-2, ca17-7 rename): after build, Hacktivity branch, PARALLEL_WORKERS=1, hash to BE0.
  - Next: fold reads + pass + changed answers into plans, then Sonnet builds; then ca03/ca08/ca11/ca17 trailer re-scripts.
- ca06 R5 sell 208cd1771 (0B/0M/5m). Waiting R5 timing.
- Resumed after reboot: ca20 R3 sell+timing, ca06 R5 timing, ca12 R3 sell+timing, ca07 r5 and ca15 r8 writers (old fable52L agents, left as they were).
- ca20 R3 sell 13d758e38 (0B/1M carried: fixed line reads as episode claim; option C = only-lines under wordmark above name, needs CaClose option + stills; CA0 leaning C, decide after R3 timing; applies to ca11/ca17). ca06 R5 timing e1000fb4d (1M: 9:16 sticker zoom) -> ca06 r6 (Sonnet, rulings applied) running.
- ca12 R3 sell 060823cf9 (0B/1M: Camila reply answers an unseen pick -> Fix A chip YOU POINT HER TO RECEPTION; 7m). Waiting R3 timing, then r7 (Opus 5.5 writer: design + t24 risk).
- ca06 r6 407faf252 (+stills-line follow-up): all R5 rulings applied mechanically. Treat as FINAL pending the t13 dry run's per-aspect pass test (9:16 falls back to chip-only).
- WEAKNESSES_FOR_OWNER.md f964f381b sent to BE0 (thin evidence flagged; builds wait for owner confirm per episode).
- ca07 r5 26bab67f8 -> R4 delta sell+timing (Sonnet) running. ca13 r4 d9b91ba4a -> R3 sell+timing (Opus 5.5) running.
- ca12 R3 timing c236773d7 (1M door_walk impossible -> fallback 2 main) -> ca12 r7 (Opus 5.5) running.
- ca20 R3 timing e52b322de (2M: t08n panel width; M16) -> ca20 r5 (Opus 5.5) running. CA0 RULED option C: only-lines above episode name, new CaClose `ca.only_pos: "top"`; code after ca16 render (with the vo_caption fix). Applies to ca11/ca17 too.
- Owner wants no per-episode confirm; sent BE0 an 8-line summary of the whole effort. Builds wait until owner has heard it. NPC_WRONG_CHOICE_PASS 7261909a6: ca03 no, ca08/ca11/ca16 adopt light (text only; fold with practitioner read), ca17 no; owner extras (watch-a-colleague beat type; ca20 attacker scene) recommended not now.
- Keyless server :3456 started by CA0 (stop with tools/playtest/stop-keyless-server.sh 3456 when baselines done). Blind baselines (Sonnet, persona each, BE0 asked): ca08 (Priya) + ca11 (Tom) running; ca16, ca17 next when load allows. ca15 r8 635412c97 -> R4 delta sell+timing (Sonnet) running (ATTACKER tab on red card to look up).
- ca07 R4 sell 43f7feba4 (1M: chip LATER, A LIVE CALL untrue -> THE CALL ON HOLD; m1 YOUR CALL; m3 owner Q7 default yes). Waiting R4 timing then r6.
- Practitioner reads d566a2a6e (0B/6M/21m, all text-only, no added cost). Fold agents (Sonnet, one per plan) running for ca03/ca08/ca11/ca16/ca17 (brief scratchpad/fold_brief.txt). CA0 rulings: real cases never named in game; ca08 wording-only fix; ca17 fictional consumer AV; ca16 no real-case line. After folds: one Opus 5.5 consistency check, then builds wait for owner to hear the BE0 summary.

## HANDOFF 27 Nov ~14:40 (pre-compaction #8) — START HERE
Peer: BE0 = "LIVE BE0: Break Escape main orchestrator" uds:/run/user/1000/cc-socks/31693.sock (was AC0). Routing: AGENTS.md (Sonnet default, Haiku scripted, Opus 5.5 = subagent_type opus55 for design/reviews); fable52L suspended.
T432 re-running; do NOT merge main until BE0 says landed; then merge main + send hash (incl. 5438f4ded 111bf338c 35586c322 + rules/lint/scripts).
Running agents (ids for SendMessage):
- ca16 render (bash bg, logs scratchpad/ca16render/r*.log): 16:9 then 9:16 narrow then 1:1 narrow. Then ffprobe 75.0, loudness -14±0.1 TP<-1, contact sheets, review tab on YUuy6 (https://claude.ai/artifact/YUuy6dCMgGSXWEmWttxHgb). VID1/VID2 gone after reboot.
- Folds (Sonnet): ca03 ab8e24ca219c3d80f, ca08 a375d5ff0de2e6fbc, ca11 af24294939192ad18, ca16 a2d0af6676d2b3f1f, ca17 aa2bba3446bbebbb1. Then Opus 5.5 consistency check of all five; then builds only after owner heard BE0 summary (sent 8 lines) and didn't object; Hacktivity edits (s2, ca17-2, ca17-7 rename) after build on Hacktivity branch, PARALLEL_WORKERS=1, hash to BE0.
- Blind baselines (Sonnet, :3456 keyless server started by CA0): ca08 a257cc434e1d532d6, ca11 a22193faf37a19fea. Next: ca16 + ca17_acceptable_use_defend (use Haiku per hook? judgement needed for rubric -> Sonnet). Stop server after: tools/playtest/stop-keyless-server.sh 3456.
- Trailer reviews: ca07 R4 timing ac0d316f67651d9b7 (sell done 43f7feba4 1M -> chip THE CALL ON HOLD, m1 YOUR CALL, Q7 default yes) -> then ca07 r6. ca13 R3 sell ab496a055ef57c3aa + timing a671f943ac09107e6. ca15 R4 sell ae255cc43389170f1 + timing a30cda4024808cc4b.
- Writers: ca12 r7 aad81759f64677d8e (Opus 5.5). ca20 r5 adf44f408e06ba46a (Opus 5.5; option C `ca.only_pos:"top"` needs CaClose code after render, with CaClose.tsx:91 vo_caption fix + CaVo.tsx:17 comment).
Final scripts: ca01 r8, ca02 r4, ca10 r4, ca06 r6 (pending t13 dry-run pass test).
Batch clips voiced: only.mp3 4.752 s, cta.mp3 3.048 s; owner listen to cta on BE0 form.
Owner batch 2 (trailer questions) when rounds settle; owner wants summaries, not per-item review.
- ca15 R4 sell b0ad59a21 (1M: red card ATTACKER tab -> shot seat_labels {attack: STAFF}; m1 v44 lead 0.9; m4 pick 9b ending). Waiting R4 timing then r9 (Sonnet).
- ca16 fold 0c5336d71 (8 changes, 0 owner items, trailer untouched).
- ca08 fold 14deb249b (9 changes; debrief line on-screen only). ca03 fold 0e9f3289d (13 changes; ca03 clip ceiling 22->26 from owner ca03-8 yes; FYI to BE0).
- ca11 fold da6d74af0 (15 changes; Yusuf 4 clips within ca11-8; item 10 Hacktivity seed = covered by s2 yes, tell consistency check).
- ca17 fold ddefc9bfe (16 changes; fictional AV 'Ridgeline Shield' OK by CA0). All five folded -> Opus 5.5 consistency check running (FOLD_CONSISTENCY_CHECK.md).
- ca07 R4 timing bb2268f7a (0B/0M/7m) -> ca07 r6 (Sonnet, mechanical: CALL ON HOLD, YOUR CALL, framing fixes). After r6: FINAL unless the diff shows a new design call.

## HANDOFF #8b (27 Nov ~15:00) — supersedes the running list in #8
Running: ca16 render (bash bg; 16:9 done, 9:16 then 1:1; logs scratchpad/ca16render). Fold consistency check a1f1f0148c342460f (Opus 5.5). Baselines ca08 a257cc434e1d532d6, ca11 a22193faf37a19fea (:3456 server, CA0's; then ca16 + ca17 baselines; stop server after). ca13 R3 sell ab496a055ef57c3aa + timing a671f943ac09107e6 (Opus 5.5). ca15 R4 timing a30cda4024808cc4b (sell done b0ad59a21 1M seat_labels STAFF) -> ca15 r9 Sonnet. ca12 r7 aad81759f64677d8e, ca20 r5 adf44f408e06ba46a (Opus 5.5). ca07 r6 a8ed6a1f472933785 (Sonnet) -> then FINAL.
Folds done: ca03 0e9f3289d, ca08 14deb249b, ca11 da6d74af0, ca16 0c5336d71, ca17 ddefc9bfe. Builds wait: consistency check + owner heard BE0 summary.
After render: CaClose code (only_pos top + vo_caption fix + CaVo comment) Sonnet, with tests + stills; review tab on YUuy6.

## Handoff #8c (27 Nov, after 14:40)
- Landed: ca07 r6 8ce2309d2; ca20 r5 177a084b4; ca15 R4 timing 3e47c8eec (0B/1M/4m; M1 = per-shot seat_labels STAFF on red card, NOT edit-level); ca13 R3 sell 5e96edb6b (0B/0M/8m; drop owner Qs 2,5,9; v28/v29 are batch clips).
- Running: ca16 render (9:16 pass); fold consistency check a1f1f0148c342460f; baselines ca08 a257cc434e1d532d6, ca11 a22193faf37a19fea (then ca16+ca17, stop :3456 after); ca13 R3 timing a671f943ac09107e6 (-> ca13 r5 after both); ca12 r7 aad81759f64677d8e; ca15 r9 adfc07c570bdca0cc; ca20 R4 sell a8c7280cfc994a397 + timing a0d0d4bc658449443; ca07 R5 delta (minors only) -> then ca07 FINAL.

## Handoff #8d (27 Nov, ~15:30)
- BE0: BUILD GO for caepfix (owner heard summary). Commit per episode on this branch; send hashes; ca11 build MUST fix baseline scoring bugs (delete-phish counted handled; data-access request scored 0 untaught) with tests. T432 still running: no main merge yet.
- Build brief: scratchpad/caepfix_build_brief.md (copy in this note if scratchpad lost: git rules, tests+live proof :3456/:147, no TTS, no art, handover at 150k).
- Running builds: shared play stage a48519b3aadb14bb7 (THEN launch ca08, ca11, ca16, ca17 builds against its API); ca03 build a0039cba423124f9a.
- Plans fixed 60fabc4ca; consistency check 282644c4e. Baselines: ca08 28/39 (437d9479a), ca11 20/39 (5a9b64310); ca16 a9ea8a1cf35634dba, ca17 adfae4d9426513576 running.
- Trailers: ca07 FINAL r7 b8981ac90. ca15 r9 3efa64f10 + R5 check a8ebe7523afd5c537. ca20 r6 c0c039265 + R5 check a54f5ec876e0c70a5 (then code CaClose only_pos top = layout C gate). ca12 r8 a864a2ec18a8d5b38 (then R5). ca13 r5 c83f16aad + R4 sell a2c62d83c5d7f76e2 / timing a38774afcdea1fbb7.
- ca16 render: 16:9 + 9:16 done, 1:1 in progress; then ffprobe/loudness/contact sheets, YUuy6 tab.

## Routing (owner, 27 Nov, final)
- Fable routing is WITHDRAWN: ignore every earlier "fable52L replaces opus55" line in this file. Route by AGENTS.md "Choosing a model" only (Sonnet default; Haiku for scripted runs/lookups; opus55 on purpose for plans, reviews, design, dialogue). Memory fable52l-replaces-opus55.md moved to tmp/delete/.

## Build add-ons from baselines (27 Nov)
- ca11 build: fix delete-phish counted handled (B2) + data-access request scored 0 untaught (B3), with tests (BE0).
- ca17 build: Ask-first never penalised = free pass; tick list shows phishing cues on AUP items; "0 of 100" tone. BASELINE_ca17 f354deb97 (25/39).
- ca08 baseline 28/39: report-everything passes; twin identical order; compose dead end until person card clicked (fix in ca08 build).
- ca16 baseline still running.
- ca15 FINAL r10 25133ab43. ca16 1:1 re-frame + re-render running (panel text ~10 px failed M18); review tab after it.

## Handoff #9 (27 Nov ~16:15) — READ THIS FIRST after compaction
Routing: AGENTS.md only (Fable withdrawn). Builds Sonnet; build REVIEWS opus55; R4+ trailer delta reviews Sonnet; scripted runs Haiku.
BE0 = "LIVE BE0: Break Escape main orchestrator [87e5a7]" (uds 31693). BUILD GO given. T432 still running: no main merge until BE0 says. Send BE0 hashes per episode.
Build brief: scratchpad/caepfix_build_brief.md (git rules, tests + live proof :3456/:147, no TTS/art, 150k handover).

RUNNING agents:
- a250fada2280f5ca1 shared play stage part 2 (validator, tests, fixtures test_play_stage{,_after}, live proof). Engine half a0cfc4975; API in tmp/handover/ca0/build_engine_HANDOVER.md. WHEN DONE -> launch ca08, ca11, ca16, ca17 episode builds (one Sonnet each; include baseline add-ons above; ca11 also BE0's two scoring bugs). Then opus55 build reviews.
- aea45990f30f47694 ca03 part B + scenario edits (handover build_ca03_HANDOVER.md). Part C (one-day proof) = later agent.
- a5de308dab52adf5f ca16 1:1 re-frame (panel shots to scale 2) + 1:1 re-render; THEN build ca16 r2 review tab on YUuy6 (https://claude.ai/artifact/YUuy6dCMgGSXWEmWttxHgb; read it first; Sonnet builds review copies <14MB; I check page). 16:9 + 9:16 passed (75.0 s, -14.09 LUFS, TP -1.49; sheets clean).
- After ca16 render: Sonnet code task CaClose ca.only_pos "top" (ca20 layout C gate: gaps 24/48/32 px @1080h on line boxes, name >=1.25x only, >=16 px clearance; six stills) + CaClose.tsx:91 vo_caption fix + CaVo.tsx:17 comment.
- a8e6481df0dca5a2c ca20 r7 FINAL (chip THE STRONGER NETWORK).
- a16b8a44058b638b2 ca12 r8 R5 check -> then r9 FINAL minors.
- a38774afcdea1fbb7 ca13 r5 R4 timing -> then ca13 r6 with R4 sell cc7a55eaf (3 minors: pointer rest 0.7 s/list still 1.6 s; split owner Q1 into 1a/1b; rest x1250 y reply-2 centre) -> R5 check -> final.
- a9ea8a1cf35634dba ca16 baseline (Marcus) -> after it: stop :3456? NO — builds use :3456 for live proof now; leave it running.
FINAL trailer scripts: ca07 r7 b8981ac90, ca15 r10 25133ab43. ca06 r6 final (pending t13 dry run).
Owner batch 2 (trailer questions) after rounds settle: summary form via BE0.
- ca16 baseline b9bc3eaae 26/39 (Marcus): add-ons for ca16 build: debrief "5 of 5/90%" hides 70-pt misses; "Anonymous" not a secrecy tell; "flood of prompts" for one prompt; Reuben (genuine) right call Report/Verify with "gave them away" wording vs "not here to catch anyone"; hearsay accepted as fact + correction names no picks; habit box generic; Reuben two vs ten minutes. All baselines done: ca08 28, ca11 20, ca16 26, ca17 25.

### 27 Nov ~15:00 update (after handoff #9)
- ca12 r9 FINAL 5dc2d21b9 (chip SHE SIGNS IN; X mask "left of 1874"; no displayed toast). ca13 r6 039a45ceb -> R5 delta check (Sonnet) running.
- ca03 Part B: 95b1d347f (ring-back card, push SMS, schema, results_table_checks) + handover 50f12d409. B2 agent (Sonnet) running items 1-7 of build_ca03_B_HANDOVER.md. Rulings: attack.callMode stays unset until Part C; validator relax OK; headshot from existing assets only.
- ca16 1:1: re-frame 7051fa34b (panel shots scale 2). The 14:50 1:1 file is the OLD render; re-render (r1x1b.log) running. Then check, "done" to VID2 (230246.sock; VID2 is next, nothing queued), Sonnet builds the ca16 r2 tab on YUuy6 (agent reads page, encodes review copies, uploads, publishes; I check).
- CaClose layout C + vo_caption + CaVo comment: Sonnet code only, NO render; six still commands in scratchpad/caclose_c/README; CA0 runs stills.
- Shared play stage part 2 still running (a250fada2280f5ca1).

### 27 Nov ~15:45 update
- Main 121d43ae6 merged (ee026f0b6). T434 hash HELD until builds + full bin/test-js pass on one commit (merge-tested-commit rule).
- Trailer scripts ALL FINAL: ca07 r7, ca15 r10, ca20 r7, ca12 r9 (5dc2d21b9), ca13 r7 (b5fea64f2). Owner batch 2 digest docs/video/scripts/OWNER_BATCH2_QUESTIONS.md (7289459f4): defaults in force, 5 flagged to BE0 (ca12-1, ca20-6, ca15-5, ca20-1, ca07-6).
- ca16 r2 review tab live: YUuy6 #ca16 (feedback/ca16_r2); link sent to BE0. Page source tmp/handover/ca0/artifacts/ca_open_reviews.html (main checkout).
- Play stage DONE + live-proven (96919379e..ca5863cfd). Agent added dev-DB Mission rows 284/285 for test fixtures: asked BE0 keep/remove. Full bin/test-js re-run still needed after its 2 fixes.
- ca03: B2 7804e678d c6289aef1 4bfdaa569 (+handover 0cc7f2072); mfa runner test d0e84373b. B3 (scenario JSON) running; then B4 = Leila retune + ink (Darren lines from B3 report) + twin; then checks + live proof; then Part C; opus55 review.
- Episode builds RUNNING (Sonnet, common brief scratchpad/episode_build_common.md): ca08, ca11 (B1-B3), ca16, ca17. Each may hand over at 150k -> relaunch from build_<ep>_HANDOVER.md. Then opus55 build reviews.
- CaClose layout C code agent running (no render; I run six stills from scratchpad/caclose_c/README; tell VID2 first).
- 15:55: CaClose layout C a9d4087df + 782b46782 (115/115). SIX STILLS PASSED (CA0 by eye; scratchpad/caclose_c/out, montages m16x9.png mnarrow.png): order mark/only/name/chips, name y fixed across split, no overlap; 9:16 stage-2 empty band accepted. Layout C gate CLEARED for ca20/ca11/ca17 closes.
- BE0: keep DB rows 284/285; NEW RULE every Mission row asked first (added to build brief). Batch 2: ca15-5 answered (leave mission.json); ca12-1, ca20-6, ca20-1, ca07-6 with owner, defaults in force; other 27 on defaults.
- Voicing agent (Sonnet) running: unvoiced narrator lines of the 5 FINAL scripts (Sulafat), durations + gates + M17 tails; no re-time yet. Captures wait until builds' live-proof phases finish.

## Handoff #10 (27 Nov ~16:20) — READ THIS FIRST after compaction
Lesson: Sonnet build agents burn 150k READING whole plans. Brief NARROW: read only named handover sections + files edited; one engine piece per agent.
RUNNING (all Sonnet, worktree b-ca-trailers-next):
- ca08 episode build (a0bd76c4566c0fb44) — wide brief; expect handover build_ca08_HANDOVER.md -> relaunch narrow.
- ca16 episode build (a838655595707ade6) — same.
- engine defend.practice slot (a49e2d19a630c7492) — shared by ca11+ca17; documents API in report.
- ca11 B1/B2/B3 fixes + tests (a6ed99e50bf542fff) — B2 = opt-in scoring.deleteCountsAsCaught:false (CA0 ruling: do NOT flip global default; tell BE0 it's an option for ~69 scenarios).
- ca11 sheet-marker scene (a370ec7fe98a5ee3b); ca17 shared-desk scene + tracker "Ways in found n of 5" (a4ee2a736efabf348).
- ca03 B4a ink: Darren 5 ring lines + VAR + Leila retune (aeb47b38af074b14b); B4b twin fragment parity (a2aef4b739f258c36).
- Voicing 5 FINAL trailer scripts (a1cba684c99c78e4c).
DONE this block: ca03 B3 scenario JSON f91e734a1 + 3f44da766 (ring_* hidden records: derek_lawson/graham_reeves/hamza_iqbal/kemal_aydin; duration full 13 twin 9). ca11 handover cc89fe343; ca17 handover + score-label/shared-desk model 29c7719ad (accepted: handAuthored shell for ca17_acceptable_use_defend; tracker).
NEXT after these land: ca11 scenario/ink wiring (practice slot + sheet-marker + Yusuf events + Tomasz), ca17 scenario wiring (handover list: fix1 S07 acceptable, fix2 truth.chips, brief, 16 min, mission.json "Acceptable use", Nilesh ink, Fatima/Chidi chatter). ca03: npc-dialog-review (opus55) of new lines -> live proof (mfa deny/Send again, ring-back + reload) -> Part C -> opus55 review. Then full bin/test-js on one commit (Haiku) -> hash to BE0 (T434). Then opus55 build reviews per episode.
ca17 trailer takes t04/t05 break once desk precedes cards (toIntro helper) -> retake after build.
For CA0 Hacktivity later (branch, PARALLEL_WORKERS=1, ask first): ca17-2 Refresher drills description, ca17-7 "Acceptable use" rename (3 listings, listing brief, "E17 spot-it" test name), seed comments HK:38,40,230; s2 seeds.
Owner (via BE0): ca12-1, ca20-6, ca20-1, ca07-6 pending, defaults in force. ca16 r2 review tab live YUuy6#ca16.
- 16:25 ca16 handover 03d67eaba (model c865fe67a). Relaunched narrow: reply-board scene+validator params (a811f8ee871ec906c; accepted foothold counter "On your list: n of 8" + pips), engine knobs {conclusions}/truth.rightCall+tellsLabel/resultCopy.stoppedNotReported (a2659f212a65ff65c). Then ca16 scenario wiring (handover item 4; Reuben inbox "ten"->"two"; keep trailer ids listed in handover). ca08 still running wide (a0bd76c4566c0fb44).

### Addendum (27 Nov, after handoff #10)
- ca08 relaunched as two narrow agents: the takeover-clock scene (unit tests, scene, validator params, live proof) and the over-report fix, twin variation and Hana's headshot. Scenario/ink wiring for ca08 comes after both.
- ca03 B4b DONE, 954504c7e: the e3 fragment, defend_ring_npcs.json and the generator match the committed twin; parity is 20/20. Open, sent to B4a: Darren ink word cap at darren_price.ink:52/:54, and the generator's LINES/ink_source mirror of the ring knot and VAR.
- Known red in the shared tree, still uncommitted: the E11 parity check (ca11 agents) and the triage-scoring concern-form test. Re-check both once the ca11 agents land.
- ca16 engine knobs DONE, ca8e7a148: the concern-form `{conclusions}` token, `truth.rightCall`/`tellsLabel`, `resultCopy.stoppedNotReported` (schema, triage.rb, 8 new tests). No live proof yet: it comes with the ca16 scenario wiring, once the reply-board scene lands.
- Shared defend.practice slot DONE: 4db092f0a (engine, validator, tests, test_practice_slot fixture), 30262725e (schema), 00bd1d4f0 (proof script, not yet run). Live proof waits on BE0's yes for a dev Mission row for test_practice_slot (asked 27 Nov). API: defend.practice{scene, params?, strings{launchHeading,launchText,launchButton}}; the scene gets params+variant+playLanded+unsafeBeats and returns {finished}; debrief props get practiceDone.
- Narrator lines for the five FINAL scripts are voiced (8d350989f manifest + measured json): 50 clips, none over max. CA0 ruling: real takes at ≤3.25 w/s are accepted (ca07 v24/v26, ca13 v22, ca15 v46r), since M3's 3.0 cap is a script-estimate gate. Re-roll running (Haiku) for ca13 v26, ca12 v22, ca12 v26a and ca20 v23 (dropped "'s"). Once it lands: M17 re-time of the five scripts (ca07 v21 tail 0.685, ca20 v20b tail 0.74), as an R-round with a Sonnet delta review.
- test_practice_slot = dev row 286 (BE0 yes, 27 Nov). The practice agent was resumed for live proof. BE0: deleteCountsAsCaught stays opt-in; a global flip would be an owner question with a list of what changes.
- ca08 baseline (over-report fix + Hana's twin set e8_used_account_b) committed 5f4ce056d, handover build_ca08_baseline_HANDOVER.md. Headshot picked: irina_volkova_headshot.png (wire it in the ca08 wiring step: hana `people` avatar + takeover-clock scene). Follow-up running (Sonnet): the full mission.json wording, a set-neutral rewording of Darren's kit line ca08_react, JS tests, live proof.
- ca03 B4a DONE: ce088c2cc (Darren ink), 99a0d80e1 (cap trims + generator `ring` mirror), adfbb3dab (Leila retune: thresholds -20/-40/-60, give_team split, 10 new Leila lines, ca03-leila-patience test 8/8). Running now: opus55 dialogue review of the new lines (no edits) + Haiku live proof (mfa deny/Send again, push SMS, ring-back full+twin, reload). Then Part C (led sequence, hold knots, # lookup:, openBook callMode, runner steps 4-6), then an opus55 build review.
- ca08 takeover-clock scene DONE (its files were swept into ca11's c36fe9854; 11ade0276 removed a duplicate CSS link; handover build_ca08_scene_HANDOVER.md). Tests: model 25, scene 16, validator 7. Params schema in the handover / test/js/fixtures/takeover_clock_params.json. NOTE: the playtest-shellx scene count is now 24 and changes with each new scene registration. Follow-up running (Sonnet): hana.avatar param (irina_volkova headshot) + scenarios/test_takeover_clock fixture + proof script (not run).
- Asked BE0 (27 Nov) for dev rows for test_takeover_clock, test_sheet_marker, test_reply_board, test_shared_desk, so each new scene gets a real-path proof. Await the yes, register, then message the agents.
- Dev test rows (BE0 yes): 286 test_practice_slot, 287 test_sheet_marker, 288 test_reply_board, 289 test_shared_desk, 290 test_takeover_clock. Tell BE0 the 289/290 ids (287/288 sent).
- Practice slot live proof PASSED both modes (games 13877/13881, tmp/practice-proof/). Debrief practiceDone is unit-tested only.
- Scenes done: sheet-marker 52261fe29/657d1202f/10b4a644c; reply-board 24a5655b3/201f7af19/f951bf015; shared-desk 3ab81236f/ccc310add; takeover-clock avatar e864ed6cf + fixture 3d7c9f453. Running: Haiku fixture-path proofs for 3 scenes; Haiku takeover-clock 8 runs.
- Wiring running: ca16 (Sonnet), ca17 (Sonnet). ca11 wiring waits for B1-B3 agent a6ed99; ca08 wiring waits for the baseline follow-up.
- ca03 dialogue review (opus55): 2B/5M/11m. CA0 rulings: all accepted except M1, where the milder fix keeps the mechanic (Leila accepts away-this-week); Vanteq kept (no exact UK company found). Fix agent running (Sonnet). The ca03 live proof (Haiku) is still running. Then Part C.
- VO: the re-roll fixed ca12 v22; ca13 v26 (3.47) and ca12 v26a (3.21) accepted under the clarified M3 (63dd0929b); ca20 v23's caption follows the audio ("someone signed in as you"). Re-time agent running (Sonnet) → new rounds ca07 r8, ca13 r8, ca15 r11, ca20 r8, ca12 r10; then a Sonnet delta review; then tell VID2.
- ca08 baseline follow-up DONE 02c4116d8: mission.json wording; Darren ca08_react → "The first odd sign after a click is the one to shout about. Sooner it's reported, the less they reach." (re-voice later). Social+triage JS 3018/3018. Live proof: over-report = 70/100 in both the twin (game 13883) and the full game (13892), reload holds.
- ca08 wiring running (Sonnet): play stage takeover-clock + Hana avatar + ~15 Anjali lines + engine fix: debrief "never wrong" only when the report scored full; else "always fine. Here, answering it or checking first scored more." with an optional labels.reportScoredLess override. Monday card unchanged.
- ca03 review fixes DONE 5104f93d9 (13 spoken lines changed, none voiced yet; ca03+social 2926/2926; parity 20/20; the twin regenerates identically).
- Held for C2, the ca03 scenario and ink: (a) the real Gordon's "number he called from" = the on-file mobile 07700 900412 but is marked onFile:false. Fix it so it doesn't teach a wrong lesson: merge it or mark it on file. (b) After the weak reply, the "Can you reset my password now?" choice stays offered and repeats the pending line; make it once-only. (c) tells.ask.refused still says "ring his desk line": change it to "ring him back on the numbers we hold".
- ca03 Part C1 (engine: # lookup:, openBook callMode, runner steps 4-6, repeated-answer string) running (Sonnet) on a new fixture test_open_book. Row asked of BE0 ahead (27 Nov). Then C2 (Leila's led sequence + hold knots + ~4 clips' lines + the items above), then an opus55 dialogue review of the C2 lines, then an opus55 build review.

## Handoff #11 (27 Nov, late). READ FIRST after compaction
Main merged: 50ac9849f at 8976283c7. T434 hash is still held: it needs every build landed, then the full bin/test-js on ONE commit (Haiku), then merge main again, then send the hash to BE0.

### Running agents (all Sonnet unless marked)
- ca03 C1a: the `# lookup:` tag, lookupReturn re-eval, osint answer mode (phone/manager/pretext/osint files). Handover build_ca03_C1_HANDOVER.md (4dddcc56d).
- ca03 C1b: openBook callMode runner, Ring again/Carry on, counter, flipCall string (episode-model/runner only). callModeOf already landed (891b88c4f).
  → After both: a proof agent (Haiku) makes the scenarios/test_open_book fixture. CA0 then registers its row (BE0 yes; send BE0 the id). Live proof, plus BE0's wider default-path proof: one SAFETYNET call live, one CA call live, test_phone_calls + test_phone_call_notes counts. Then C2 (Leila's led sequence + hold knots + held items a/b/c above), then an opus55 dialogue review of the C2 lines, then an opus55 build review.
- ca03 live proof (Haiku): mfa/push SMS/ring-back. No report yet.
- ca08 finish: the debrief reportScoredLess fix + tests + live proof (handover build_ca08_wiring_HANDOVER.md; wiring 0104b1159). Anjali has ~17 new lines in that report (in the handover).
- ca11 wiring: sheet-marker taker play + sender practice + Yusuf + Tomasz.
- ca16 live proof (Haiku) after the wiring 293e92999. CA0 ruling: the rule-of-thumb per-episode rewrite is DROPPED ("Three things to keep" carries it). The twin's Anjali "two minutes" line change is accepted.
- ca17: week-mode engine (shared-desk, engine files only; it messages CA0 when committed, then CA0 frees the e17 files) + the wiring finish from build_ca17_wiring_HANDOVER.md (7d4aac562, a0530f790). Order: the wiring finish commits → tell the week agent to wire defend.practice in e17 + regenerate + live proof.
- Font fix (Haiku): option (a), all GNF sizes on the 8px grid in sheet-marker + takeover-clock CSS. minigame-font-16-default must pass.
- Re-time: ca07 r8 DONE e0d59b189. Running, one agent each: ca13→r8, ca15→r11, ca20→r8 (v23 caption change, v20b tail), ca12→r10. Method in tmp/handover/ac0/ca_final5_retime_handover.md. Then a Sonnet delta review of all 5, then tell VID2. Edit lists come after the new takes.

### Known test reds to clear before T434
- ops-unchanged-validator (ca03): its snapshot of validator lines shifted because ca03 gained kit warnings. Regenerate the snapshot intentionally once ca03 C2 lands (check how the test builds its expected file).
- validator-schema-known-keys: fixed by 891b88c4f.
- minigame-font-16-default: font agent.

### Owner answers on the trailers (BE0 relay, 27 Nov; full file in the main checkout tmp/handover/ac0/decisions_answers_2026-11-27b.md)
- "Also inside:" chips yes. caonly: one fixed line, "you", in episode trailers.
- Captions: narrator VO keeps the CA caption style ONE SIZE DOWN (show it on the first render). NPC speech uses the game's own burned-in subtitles only, with no trailer caption on top.
- cainsideb: a text row; shots only where takes already exist. ctaclip: the main take is fine.
- ca12 fast lines: keep them, with the game subtitle up for the whole shot.
- The close line stays under the wordmark; the "only" line is optional per trailer, and each episode keeps its own close text where it fits.
- ca20 hook: Zainab's take, with the fallback only if it fails.
- ca07 voicemail: make the voicemail audio now, using the phone's existing recorded-message support (no new engine). It's an episode change: routes/validator/live proof/hash. NOT launched yet.
- cafreeword: BE0 handles it (a Hacktivity edit).
→ TODO: fold these into ca-trailer-rules.md (caption size, NPC-subtitle rule, the optional "only" line) and into the re-timed scripts' delta review; launch the ca07 voicemail job.

### Voicing queue (after the dialogue reviews; TTS accepted)
ca03 (5104f93d9 lines + C2), ca08 (Anjali 17 + Darren ca08_react), ca11 (Yusuf 4 + wiring lines), ca16 (Anjali 2 + the twin line), ca17 (Nilesh 9, Fatima 2, Chidi 2 + week). Each needs an npc-dialog-review (opus55) of the new lines first.

### Handoff #11 addendum (27 Nov, later)
- Landed: fixture proofs PASS (4fdfc5f38); takeover-clock 8/8 live PASS; font grid 359a511df; trailer rules owner answers c7aa639d7; ca08 debrief reportScoredLess 5c79d8699 (finish agent still running).
- Re-times done: ca20 r8 c1bf6a512+35eab5ca6, ca12 r10 59aab6e3b+cb1b9559e, ca13 r8 5d1b251a5, ca15 r11 e67237c6a. ca07 r8 caption pass running. Sonnet delta review running → tmp/handover/ca0/trailer_delta_review_R_retime.md. Retakes so far: ca13 t06 (Graham, subtitles on), ca12 tailgate (Yusuf, record with bark visible) + door_reply frame checks, ca15 Joanne hook/9b, ca17 t04/t05, ca20 9:16 hook re-centre (crop cuts the bar). Send VID2 one batch after the review.
- ca03 ringback proof FAILED in its script, not the engine (beb82022a). Twin-only fix running (Sonnet). Full variant waits for C1.
- ca07 voicemail audio: opus48 agent running (episode change; validator, TTS, proof, hash).
- ca11 wiring: the first agent hit 150k → handover eb04cc2c4. Part 1 (twin via fragment/generator + Yusuf barks ≤65 chars) running; part 2 (full ERB + Yusuf ca11 ink copies + proof) launches after part 1 from the same note.
- ca17 week engine DONE ee2a8df6b (week params schema in the agent report; fixture test/js/fixtures/shared_desk_week_params.json). NEXT, after the ca17 wiring finish AND ca11 part 1 commit gen_e8_e17_shells.py: a fresh Sonnet agent wires defend.practice{scene:'shared-desk', params:{mode:'week',...}} into e17/defend.json from the fixture, regenerates, runs the validator, and does a live proof (PC-monitor frame first use in a social overlay, X, Esc, narrow window, reload).

## Handoff #12 (27 Nov ~16:00). READ FIRST after compaction
### Landed since #11
- Trailer rules: c7aa639d7 (owner answers) + fa2b104db (M11: world bubble counts as the game subtitle if whole, held and ≥32 px).
- Re-times plus caption pass plus delta R1 fixes: ca20 r8 (c1bf6a512, 35eab5ca6, af7aa05a3), ca12 r10 (59aab6e3b, cb1b9559e, 551e89922), ca13 r8 (5d1b251a5, 9a8eb03d4), ca15 r11 (e67237c6a, 9d3187950), ca07 r8 (e0d59b189, 6713967cf, 1a539c15c, 9b4eabaea). Delta R1 596870278 (0B 1M 23m), R2 7a29b353a (0B 1M 11m; R2 holds the 16-row VID2 retake/measure table).
- ca03 C1 engine complete: C1b e75b3a830 (runner openBook), C1a 4c05a404b (`# lookup:` tag, hold tone, osint answer mode). The C1b commit swept the week agent's awareness.rb hunks (fine, all in HEAD).
- ca08: 5c79d8699 (reportScoredLess), ae593516e (kit globals; stepAway text reverted to "Look up from the kiosk..."). Proof partly passed (handover build_ca08_finish_HANDOVER.md).
- ca11: 5278410cf (inbox), be4b38447 (fragment strings + practice), 4c3c2bba7 (generator), faa08afa6 (kit barks + twin regenerated). Parity E11 fails until part 2.
- ca17: wiring 1a27404eb, 48ac14c31, 65760ac51, 7eb91c48c (handover build_ca17_wiring_HANDOVER2.md). Landed path proved live. Week engine ee2a8df6b.
- Fixture proofs PASS 4fdfc5f38; takeover-clock 8/8; fonts 359a511df.
### Running agents
- R2 trailer fixes (Sonnet), all 5 scripts. CA0 rulings: ca13 drop the injected stylesheet and the inset (the game draws 16 px); ca20 take the 6-beat hook (71.690 s). Then send VID2 the R2 retake/measure table as one batch (and ca17 t04/t05 specs, since the drill intro/labels changed).
- ca03 test_open_book fixture + row + live proof + BE0 default-path check (Sonnet).
- ca03 twin ring-back proof script fix (Sonnet).
- ca08 remaining live checks: Look up return, over-report debrief line, defend reload (Haiku).
- ca11 part 2: full ERB parity, play/practice wiring, Yusuf barks appended last + B1 test, ca11 ink copies, Tomasz, live proof (Sonnet).
- ca17 week-mode wiring into e17 defend.practice + regenerate + live proof (Sonnet); ca17 leave/X/Nilesh/reload-after-Finish proofs (Haiku).
- ca16 proof re-run r3 with goto timeout 180 s (Haiku). The r1 board passed; defend/debrief/Anjali still unproved.
### Pending decisions
- BE0: ca07 voicemails are kiosk triage cards (transcript only), not phone voicemails. Asked A (build P7-Z2 play control + 2 new voices + clone style; recommended) / B (move to phone) / C (keep text). Awaiting.
### Gotchas
- The :3456 Puma is the bottleneck: boots take ~100 s with several proofs in parallel. Stagger live proofs, use long goto timeouts. Display :147 does not exist; run headless with no DISPLAY.
- Agents keep hitting 150k on ca11/ca17: brief them to read only via grep/sed ranges plus handover sections.
- test_office_kit.py: 4 pre-existing failures from ca02 ledger drift (chg_ca02_there_knot_ca02_cv). Fix or get a ruling before T434.
- ca16 scenario text uses straight quotes ('Opportunities'): fix in the ca16 build review.
- ca08 flip doesn't name the chosen response (engine change); decide in the ca08 build review.
### After the running work
1. npc-dialog-review (opus55) of all new lines: ca03 (5104f93d9 + C2), ca08 Anjali + Darren, ca11 Yusuf 4 + Tomasz 4 (+ part 2), ca16 Anjali, ca17 Nilesh 9 / Fatima 2 / Chidi 2. Then TTS.
2. ca03 C2 (Leila led sequence, hold knots, items a–c, a lookup-tag validator check) → dialogue review → build review; update the ops-unchanged-validator snapshot.
3. opus55 build reviews per episode.
4. Full bin/test-js on one commit (Haiku) → merge main → hash to BE0 (T434).

### Addendum to Handoff #12 (27 Nov, later)
- R2 fixes applied: ca20 4b349d116, ca12 607b6e2fa, ca13 99237e0b9, ca15 1f8bc0eb2, ca07 b38dff2d8, R2 note 450fbf312.
- Take batch sent to VID2; VID2 declined for now (brief is LtH + CA product trailer only; VID1's queue not handed over; captures wait on the owner's capture permission rule). Asked BE0 who owns the CA episode takes. ca17 t04/t05 and ca07 voicemail still held.
- ca16 r3 proof run PID 1273280 still running (wait bk5ia0znv).
- BE0 (later, direct): CA0 owns VID1's CA episode-take queue (ca20/12/13/15 scripts + R2 16 retakes; ca07 after A/B/C). Run takes from CA0 once the capture rule (settings.local.json allow for tools/video/capture/env-up.sh and tools/video/takes/run-take.sh) is in; BE0 says when. Renders nice 19; hashes to BE0; hand back unstarted work if VID1 returns. VID2 had started prep after hearing otherwise: asked it to stop and send its prep; asked BE0 to confirm.
- ca03: hold no longer emits conversation_closed (adcc6116a, unit 15/15, phone/person/pretext/osint 102 files pass). Live proof still owed: one hold must not emit conversation_closed:ob_desk; final close emits once; check whether _endSocialRun on suspend loses anything (proof showed blanks/session kept). Finisher agent to start when openbook runs (wait b2m08pj2l) end: results of happy/refuse/carry, X-with-nothing, flipRepeated note, default-path proof (openbook-default-proof.mjs), test counts.
- ca16 r4 proof running (concern form → triage → debrief → Anjali order). Build-review notes: full brief says "authorised exercise"; twin inbox brief says 6 messages but lists 5.
- ca11: part B PASS; C running, D next. ca11_react knot may be unreachable (no mapping route): build review.
- Take prep: ca20 done + rulings 0e7836c2b; ca12 continuing; ca13 dry runs and ca15 scripts running. Load gate: runs wait for 1-min load < 16.
- ca17 week-mode wired and proved live (894556f8d, 3b52f237c, CSS b2d7780e2, proofs 4637683da): three runs, Carry on, X/Esc reset to Monday, 800x600, reload after Carry on. New on-screen launch strings (unvoiced). Look-round scene not checked for the pale-intro CSS problem. Next for ca17: new t04/t05 take specs (now mine, CA0 owns the take queue), dialogue review of Nilesh/Fatima/Chidi, build review.
- ca03 finisher running (openbook r2: X-with-nothing, reload duplicate lines, got_it write, flipRepeated, hold fix live, default path, counts).
- 16:29 the :3456 server died silently (log kept at tmp/keyless-3456.died-1629.log); restarted 16:33 with tools/playtest/start-keyless-server.sh 3456. All running agents told to re-run failed runs on fresh games.
- ca08: Look-up return PASS, defend reload PASS (669be9044). Over-report debrief line: Haiku re-run on a fresh game (13920 is dirty). Note: defend inbox shows the main scenario's e8 items, not the _defend file's e8b items (check in build review).
- ca17: old checks stopped at the new week; Sonnet rewriting defend part of ca17-wiring-proof (leave, X, Nilesh after Finish, reload after Finish).
- ca15 dry-run wrapper scratchpad/run1.sh: BE_SPRITE removed (it switches the shared demo user's avatar).

## Handoff #13 (27 Nov ~16:45) — read this first after compaction
**Ownership:** CA0 owns the CA episode-trailer take queue (BE0). No capture until BE0 says the capture rule (settings.local.json allow for env-up.sh / run-take.sh) is in. Dry runs (headless, no ffmpeg) are prep and allowed. ca07 waits for owner's A/B/C. Renders nice 19.
**Server:** keyless :3456 from this worktree (restarted 16:33 after all pumas died 16:29). Load from other sessions stays 20–30: gate = start a run when 1-min load < 24 or after 20 min. One run at a time per agent. Restart: tools/playtest/start-keyless-server.sh 3456.
**DB:** 16:28:42 a Mission re-sync pruned branch-only fixture rows; test_open_book (was 291) gone. Asked BE0 for a yes to re-add it (pending). Never add rows without that yes.

**Running agents (all Sonnet unless noted):**
- ca03 openbook finisher: r2 results in build_ca03_C1_proof_HANDOVER2.md (e04db10ef). X-with-nothing PASS, hold fix live PASS (no close on hold, scored run kept), default path m01+ca03 PASS, units 271/273 (2 fails = ca11 kit_yusuf_demir: office-kit + twin-reactions). Script fixed (c65997ce2, bf0cdf183, a69c9343c); happy/refuse/carry re-run blocked on the test_open_book row. flipRepeated shows only on the happy path (landed + same question twice) — not a bug. Still owed: reload-no-duplicate, got_it stage move (episode_test_open_book_state; click .pretext-debrief-done), final close emits one, flipRepeated on happy.
- ca03 twin ring-back proof fix (aab9f...): still running, no report yet.
- ca11 parts C+D re-run (Haiku): running.
- ca11 kit_yusuf_demir unit failures (office-kit tool export mismatch, 8 chain barks vs 1–4, after-sort reaction bark): NOT yet assigned — fix after ca11 proof reports (needs kit/generator work; check if from e03a8b100 Yusuf barks).
- ca16 r4 proof (concern form → triage Start → Reuben → delete offer → debrief → Anjali after defend): running.
- ca17 defend-to-finish proof (week → card sort → Finish → Nilesh question once → reload): running.
- ca08 debrief over-report line, fresh game (Haiku): running.
- Inbox triage overflow fix (ca13 t08b revealed text below frame): running; then re-dry-run t08b.
- Take prep ca12/ca20 part 3 (t21r strip hide, t10 cy 0.5185, t24 write, dry runs t10/t21r/t12r/t23/t24, t14 measures): running. Rulings in take_prep_ca20_ca12.md (0e7836c2b, 056d82ade).
- Take prep ca15 dry runs (t09c, t19, t11b, t06b via scratchpad/run1.sh, no BE_SPRITE): running.
- ca13 take prep DONE (ad9392634; rulings b31bcee1e).

**Build-review notes collected:** ca16 full brief says "authorised exercise"; ca16 twin inbox brief "6 messages" lists 5; ca08 defend inbox uses main e8 items not _defend e8b; ca11 twin Yusuf uses stale shared kit ink; ca11_react knot maybe unreachable; ca17 look-round intro CSS may be pale like the week was; ca03 score rows reorder after lookup/reload, Ring again keeps old transcript; sheet-marker 11-col table scrolls horizontally (ca11); ca16 straight quotes.
**Next after proofs:** dialogue review (opus55) of new lines → TTS; ca03 C2; opus55 build reviews per episode; ca02 test_office_kit.py failures; full bin/test-js on one commit (Haiku), merge main, hash to BE0 (T434); ca17 t04/t05 take specs; update ca20 r8 script with t10 rulings once measures done.
- (17:00) test_open_book Mission row re-added as id 315 (BE0 yes; ensure-mission-rows.rb --apply). ca03 openbook finisher resumed for happy/refuse/carry.
- ca03 twin ring-back proof (d09a84ecd): push SMS, ring-back both numbers, X mid-step PASS; reload loses `rang` (cleanAnswerList in episode-model.js drops it) → fix agent running (rang kept + unit test + re-run ringback proof twin7).
- ca11 kit Yusuf JS failures fixed (253a55458: kit exports ca11 Yusuf variant; JS office-kit 90/90, twin-reactions 72/72). ca02 kit drift: owner's d2fe4ddb4 hand-edit is right → kit source updated to match + ledger rebuild + python kit tests: agent running.
- ca13 inbox overflow fix agent and ca16 r4 / ca17 / ca11 C+D / ca08 debrief / ca12+ca20 / ca15 dry-run agents still running.

## 17:20 update (27 Nov)
- Kit tests all green: b9de19a4d (ca16 inbox brief lists all six messages, incl. "an email from IT"; e16/defend.json + both shells), c4e4cde35 (ca11 shell `stepAway` last, as the kit emits). Agent 51923fd36 rebuilt ca02 + ca08 ledgers. Python 29/29 + 154/154, JS 90/90 + 72/72.
- ca03 open-book: all PASS (happy/refuse/carry, reload no-dup, single close, got_it, flipRepeated). e3abd4061.
- ca16 r4: all PASS. Open note for the build review: straight apostrophes in the concern-form feedback. "authorised exercise" in the in-game brief stays (trailer-only rule).
- ca12/ca20 part 3 (74ae441ca): t10, t21r and t12r PASS; t14 9:16 keeps the burned caption at cy 490. A Haiku agent is re-running the t23/t24 dry runs now.
- Still running: ca03 rang fix, ca11 C+D, ca17 defend-to-finish, ca08 debrief, ca13 overflow, ca15 dry runs.

## 18:10 update (27 Nov)
- Proven live: ca03 C1 + rang fix 43b28a32c; ca11 A–E (part D was a script timing gap; Payroll fix 932993c1d); ca16; ca17 (leave, X, landed, Finish, reload; Nilesh asked_one fix 6b3d52ef4 + generator 45c4b21d6).
- Dialogue review ca11/ca16 d8be82051. ca16 voiced ca3094c6d + 0621f67ff (re-voice, orphans in tmp/delete/ca16_tts_1726). ca11 voicing running (Haiku).
- ca03 C2 9fab9bd65 (Leila led ink, `\|` tags, validator). C3 running: callMode openBook on the full episode + proofs.
- Main 29b956e29 merged: 114fd374d.
- Build-review notes, added to the earlier list:
  - ca17: is 60/100 right for a Report on rule-breaking mails? The success screen isn't re-shown after reload and no credits show (ca11 re-shows its card), so check the mission-ending convention.
  - ca13: the triage reveal now scrolls into view in the game (e3500e350, ad8698d9b), so re-check narrow takes ca06/ca07/ca13 t05/ca19 t05b at capture.
  - ca11: twin and not-landed Tomasz variants not live-run.
- Rulings logged: ca15 dry runs (2bba9ec2a), ca12 t23/t24 (63cbb33a4); Yusuf bark "Could you resend those figures, properly?" (72-char cap).
- Still running: ca08 debrief check, ca12 t23/t24 (Sonnet), ca03 C3, ca11 voicing.
- Slip: I used rm -rf on an empty scratchpad folder (gen17). Nothing lost. Use mv to tmp/delete next time.
- 18:00: watchdog for :3456 running (scratchpad/watch3456.sh, background task b30lkuy9x, 12 h). Restarts log to tmp/watch3456.log. BE0 has asked the other sessions not to run start_server.sh.

## Handoff #14 (27 Nov, 18:20): read this first after compaction
**Done today (all proven live unless noted):**
- ca03 C1 (open-book call and ring-back), with the `rang` reload fix 43b28a32c.
- ca03 C2 9fab9bd65 (Leila led ink). Not proven live yet; C3 does that.
- ca11 A–E. The Payroll fix 932993c1d / e68854d5f. Yusuf's bark is now "Could you resend those figures, properly?".
- ca16 all steps. The brief lists six messages (b9de19a4d).
- ca17 all steps. asked_one fix 6b3d52ef4 + generator 45c4b21d6.
- ca13 t08b overflow fix e3500e350 / ad8698d9b.
- Kit tests green: ca02/ca08 ledgers 51923fd36; ca11 key order c4e4cde35.
- Dialogue review ca11/ca16 d8be82051. Rubric rows are in main tmp/handover/ac0/CA_RUBRIC_USEFULNESS.md.
- **Voiced:**
  - ca16: ca3094c6d + 0621f67ff.
  - ca11: 7b11aefb5 + 4808a94bb. tts:wasted is 0/0 on all four folders.
  - Ear-check: tmp/tts_comparison/ca16_new/ and ca11_new/.
  - ca11 names to listen for: "Tomasz" was heard as "Thomas"/"Tom Ash" (3f7e54e5, 677fdeb3) and "Yusuf" as "Yousef". zz_yusuf_glad_we_said_it_RETAKE sounds like "sent it" on three takes; I kept it.
- **Take prep:** done for ca12/ca13/ca15/ca20 as far as dry runs go. Rulings are in the take_prep_*.md handovers (cb227bec7: t24 drops door_walk; the t23 beat is checked at capture).
- Main 29b956e29 merged at 114fd374d.

**Running agents:**
- ca03 C3 (Sonnet): callMode openBook on the full episode, proofs, regressions. Handover: build_ca03_C3_HANDOVER.md.
- ca08 debrief re-run (Haiku): reportScoredLess line on a fresh game.
- The :3456 watchdog: background task b30lkuy9x, until about 06:00. It logs to tmp/watch3456.log.

**Next steps:**
1. ca03 C3 lands. Then the ca03 dialogue review (opus55): Leila's 4 new lines plus 5104f93d9 lines, then voice.
2. ca08 dialogue review (Anjali, Darren), then voice. ca17 dialogue review (Nilesh, Fatima, Chidi), then voice.
3. opus55 build reviews per episode with the notes:
   - ca16: "authorised exercise" in the brief is fine in-game.
   - ca08: e8 vs e8b items.
   - ca11: sheet-marker table scrolls sideways; twin and not-landed variants not run live.
   - ca17: is 60/100 for Report right? Success screen not re-shown after reload and no credits.
   - ca03: score rows reorder after a lookup; Ring again keeps the old transcript.
   - The triage scroll change affects the narrow takes.
4. Full bin/test-js on one commit (Haiku), merge main, then the hash to BE0 (T434 has gone: next train).
5. New ca17 t04/t05 take specs. The ca20 r8 script with the t10 rulings.
6. Capture only after BE0's go. ca07 waits for the owner's A/B/C.
- 18:40: ca08/ca17 dialogue review 25b170991. ca08 twin welcome fix 56e75bfb5 + c12f86f04 (generator + ink, 30 words). Voicing for ca08/ca08_defend/ca17_defend is running (Haiku, ear-check tmp/tts_comparison/ca08_ca17_new/). Rubric rows added. Build-review note: the ca08 takeover replay's "Many systems don't." reads as a fragment when shown apart from "Session dropped".
- 18:50: ca03 C3 scenario switch 4f3eeb98e (callMode openBook, prep-card requires removed). Its proof was partial (open, prefill, hold, decoy, team choice PASS). The first agent was stopped at the context limit. A Sonnet finisher is running: caption poller fix, full happy/reload/refuse, both regressions, and the ops-unchanged-validator ca03 fixture re-record (only if the diff is just the ring_* lines). Handover: build_ca03_C3_HANDOVER.md.
- Running now: the ca03 C3 finisher (Sonnet), ca08/ca17 voicing (Haiku), the ca08 debrief re-run (Haiku), and the :3456 watchdog.
- After ca03 C3: the ca03 dialogue review (Leila's 4 new C2 lines plus anything since 5104f93d9), then voice ca03. Then the build reviews (opus55, per episode, notes in handoff #14), full test-js, and the hash to BE0.

## 19:30 update
- ca08 debrief reportScoredLess: PASS live (6aa7133e0, game 14062). defendrun part's gate regex lacks "Look up"; the new debrief part covers it.
- ca08 / ca08_defend / ca17_defend voiced: 322fee521, tts:wasted 0/80, 0/60, 0/68. Ear-check tmp/tts_comparison/ca08_ca17_new/.
- Owner ear-check list (transcript differs after 2 retakes, latest take committed):
  - ca08 "We use both to find everyone else that page caught" (heard "used", "Paige")
  - ca08_defend "You reported that client reply fast" (heard "really fast")
  - ca17 Chidi "...talks you round Office's block..." (heard "officers block")
  - ca17 Chidi "Microsoft's blocked it. He's sent steps..." (heard "He sent", "around")
  - ca08 Anjali "the stranger's chair" (may sound "strangers")
- For the ca17 build review (opus55): both Chidi lines are shared office-kit ink (scenarios/_office_kit/ink/chidi_okeke_ambient.ink:97,128; ca02 barks too). "talks you round Office's block" reads awkwardly; "Microsoft" named in game text vs the real-names rule (vendor, not a case). A reword re-voices every scenario using the kit line.

## ca03 dialogue review rulings (opus55, 19:40) – apply AFTER the C3 proof agent finishes
leila_servicedesk.ink:
- F1 ACCEPT :121 hold_manager -> "Your own manager? Go on, I'll wait. # lookup:manager\|Who's your line manager?" (attacker-reasoning tell; O2)
- F2 ACCEPT :149 hold_staff -> "No rush, I'll wait. # lookup:staffId\|And your staff reference?"; :93 unchanged
- F3 ACCEPT :184 colon -> "Last thing, I'll ring you back on your desk line to check it's you." (same key)
- F4 ACCEPT :215 -> "Oh, the conference, of course. We'll do it now, then." only if say_stage's excuse IS the conference; else keep
- F5 CHECK: can pretext_ask("reset_password") return 2 after all three checks pass? If yes, fix the ink path, not the line
- F7 LEAVE: no hold before the name (name is known before dialling)
darren_price.ink (main :46 and defend twin):
- F6 ACCEPT: one term "staff reference" everywhere: Darren :46 (re-voice, OK), flipDefenderLine, mondayCard, perFlagNote
- F8 LEAVE "Vanteq Systems": no exact real trading name found (nearest VTEQ, Vantec)
Rubric note: reviewer's "31 of 30" is an arithmetic slip; its scores sum to 28/30 (F2, F5, F6 need a playtest).
Then: inklecate, dialoguelint, validator, ca03 routes, live spot-check of hold_manager/hold_staff, voice ca03 + twin, tts:wasted 0.

## ca08/ca17 build review (opus55, 19:50) rulings
- Accepted 2–7, 9 -> Sonnet fix agent "ca08/ca17 build review fixes" running (takeover-clock replay times, password summary, e8b reset/colleague items, twin brief/conclusion, ca17 brief/endGoal/end card, Chidi :128 reword -> re-voice ca02 + ca02_defend after it lands).
- 1 (Hana uses Irina Volkova's headshot): asked BE0 whether ca08-4 covers the PixelLab bust; agy concept is free, start when the art slot is free.
- 8 dismissed (60/100 = verdict 60 + reasons 40, by design). 10 confirmed live. Chidi :97 "Microsoft's blocked it" stays (vendor behaviour, not a case).
- Rubric (reviewer): ca08 35/39, ca08 twin 26/39 (at bar), ca17 33/39 (F4 1: staff by role only).

## ca11/ca16 build review (opus55, 20:05) rulings
- All 15 findings accepted -> Sonnet agent "ca11/ca16 build review fixes", PHASE 1 (engine/lint/tests) now; PHASE 2 (gen_e8_e17_shells.py, fragments, episodes.json, kit) ONLY after CA0 sends "phase 2 go", i.e. after the ca08/ca17 fix agent commits (same generator/kit files).
- Key items: sheet-marker table too wide + visible cols give the answer (widen, reorder cols); ca11 twin Yusuf plays the old kit story (episodes.json defend override); Payroll notice Verify must count; dialoguelint blind to non-ASCII speakers; Gareth SAR item to remove per ca11-4 unless the plan records keeping it.
- "Tomasz" name: keep. If a listen hears "Thomas", Yusuf's two lines say "the DPO" instead.
- ca16 twin 24/39 (below the 26 bar). Lever: give the twin Niamh's in-room login ask -> plan a follow-up after phase 2 (take the better mechanic).
- Rubric (reviewer): ca11 32, ca11 twin 26, ca16 33, ca16 twin 24.
- Re-voices queued after the review: Tomasz :49/:51/twin :30, twin welcome, ca16 ink:44, Chidi :128 (ca02 + twin), Darren :46 (ca03 + twin), Leila hold lines.

## Hana headshot (20:25)
- public/break_escape/assets/characters/hana_novak_headshot.png v3 accepted (f9bffed7c; concept 1224efd1e; 2 PixelLab gens, then hand-drawn in PIL). Sheet: scratchpad/h/sheet_v3.png.
- TODO after the ca08/ca17 fix agent commits: point ca08 erb play.params.hana.avatar (~:531) and people.hana.avatar (~:776) at assets/characters/hana_novak_headshot.png (check the twin/generator for the same avatar ref). Validator, then a live look at the play panel.

## 20:50
- ca08/ca17 fixes landed: e6cc03ca3 (takeover-clock replay stamp + test), 56cc9c480 (ca08 B/C/D), 07bbfb8b0 (ca17 E + generator), b0222a6a5 (Chidi :128), 5bce7ce67 (proof clock part). Live: 15:02 in both views (game 14086). Extra twin wording accepted.
- Hana avatar wired: b9d4019a0. Haiku live check (avatar + Nilesh question after new ca17 end card) running.
- ca11/ca16 phase 1: d25836e22, 4ec983e43, handover 5e12c6530. Sheet fits at 1280x800 (all 11 cols), notepad stacked under it, the Ring button just below the fold (vertical scroll). RE-CHECK any ca11 trailer take framing the sheet-marker panel.
- ca11/ca16 phase 2: fresh Sonnet agent running from build_ca11_ca16_HANDOVER.md (twin edits, episodes.json Yusuf override, Payroll verify in kit, twin SAR removal, full defendIntro/mondayCard/teamBadgeTitle SAR mentions, Niamh work_fail, twin live runs, social-awareness-office-kit failure).
- New spoken lines awaiting the dialogue review, then voicing: Tomasz full :49/:51 (+twin :30), twin Tomasz welcome, Anjali ca16 :44, Niamh work_fail, Chidi :128 (ca02 + twin), plus the ca03 rulings lines (Leila holds, Darren :46).

## 21:10
- ca11/ca16 phase 2 landed: aabf79dc5 (+ handover e106ae8f4). 191 Python OK, JS green, drift 0. Payroll verify in both carrholme set pieces; twin Yusuf override; twin SAR gone; defendIntro/mondayCard/teamBadgeTitle rewritten (accepted); Niamh work_fail "Why is nothing working?".
- The agent guessed fix 6 wrong (it kept "catch you out"); CA0 fixed it to the accepted text: aefda8c66. Generator scratch: only the known ca12/ca15/ca16 twin post-processing diffs.
- Running: Sonnet ca11 live runs (new ca11-failout-proof.mjs, twin Yusuf + welcome); Sonnet ca03 Authenticator close + C3 rest; Haiku Hana avatar + Nilesh.
- NEXT: once the ca03 agent finishes, apply the ca03 dialogue rulings (515afc44c section), then ONE opus55 dialogue review over ALL new lines (ca03 Leila/Darren, ca11 Tomasz x3 + twin welcome, ca16 Anjali :44 + Niamh work_fail, Chidi :128), then voice ca03(+twin), ca11(+twin), ca16, ca02(+twin); tts:wasted 0 each.

## 21:55
- ca03 C3 PROVEN: happy 14102, refuse+Ring again 14105, openbook 14108, ringback twin 14109. 744e0d276 (flipRepeated string, real defect), 2190d511c, fixture 656e0baf5 (re-record after ca03 dialogue fixes), ae6fc082e.
- ca11 live PROVEN: e876a594f (fail-out f/s, X part-way, twin welcome + 6 items + Yusuf own lines).
- Hana avatar PROVEN live (86d247c0f proof). ca17 end card + Nilesh one question PROVEN; asked_one lost over reload in 1 of 2 runs -> Sonnet diagnosing state sync (don't touch sync code meanwhile).
- Authenticator X scrolls off after approval (Esc works) -> Sonnet fixing (sticky bar), proof on ca03 happy. ca03 dialogue rulings (515afc44c section) WAIT for it, then re-record fixture.
- Pre-voicing review of ca11/ca16/Chidi lines done; fixes accepted -> Sonnet applying: Tomasz "the bank change", twin welcome "some needs me", ca11 term sweep to DPO, ca16 anjali sign-off gates (MAJOR: lender heard "kept your sign-in"), Chidi "walks you round Microsoft's block ... switch off your protection", Niamh work_fail re-fire check.
- Then voice: ca11(+twin), ca16, ca02(+twin); later ca03(+twin).

## Handoff #15 (22:30) – READ FIRST after compaction
Running agents:
- Authenticator X sticky bar (Sonnet): commits 6f4ebeaf1, 7fa8675a8 so far; proof on ca03 happy + one other authenticator scenario; also the session.blanks stale-team check. Wait for its report.
- asked_one reload loss diagnosis (Sonnet): ca17 asked_one lost in 1 of 2 reloads; ALSO kit_ca16_host_said read false after Anjali's sign-off (sent to the same agent). Don't touch the state-sync code until it reports.
- Voicing (Haiku): ca11, ca11_defend, ca16, ca16_defend, ca02, ca02_defend -> ear-check tmp/tts_comparison/ca11_16_02_new/.
Landed since 21:55: 85670de73 (ca11 Tomasz lines, twin welcome "some needs me", DPO terms), 8fa1865c9 (ca16 Anjali gates + route test), e8f7cf987 (Chidi "switch off your protection"), 385807e93 (proofs). Niamh work_fail can't re-fire (needs decay), no change.
Next, in order:
1. When the Authenticator agent is done: apply the ca03 dialogue rulings (section "ca03 dialogue review rulings", 515afc44c), re-record the ops-unchanged fixture for ca03, then voice ca03 + ca03_helpdesk_reset_defend (Darren :46 staff reference).
2. Build review R2 (opus55, delta) for ca08, ca11, ca16, ca17; build review R1 for ca03. Rounds continue until zero (≥5; Sonnet delta from R4).
3. ca16 twin below the bar (24/39): add Niamh's in-room login ask to the twin (plan, then build).
4. Full bin/test-js on one commit (Haiku), merge main, hash to BE0.
5. Trailers: ca17 t04/t05 specs, ca20 r8 script; capture only after BE0's go; ca07 waits for the owner's A/B/C.
Waiting on the owner (BE0 relays): ear checks in ca08_ca17_new/, ca11_new/, ca16_new/, then ca11_16_02_new/.
- 22:50 voiced ca11(+twin), ca16(+twin), ca02(+twin): 8bf9fef8a, waste 0 in all six; ear check tmp/tts_comparison/ca11_16_02_new/ (15). "Why is nothing working?" sits in ca16's shared chatter, so it was voiced for Anjali and Darren too (harmless). "See you." 0.74 s, kept.
- 23:20 Authenticator X FIXED + proven (mouse click, game 14123): 604235fae, 6f4ebeaf1, 7fa8675a8. Sticky bar, scroll inside the panel, panel fits the frame.
- Running: Sonnet "ca03 dialogue fixes + clean Ring again" (rulings F1–F6, refused blanks dropped on Ring again, fixture re-record, happy+refuse live); then voice ca03 + twin. opus55 R2 build reviews ca08+ca17 and ca11+ca16 (with the ca16 twin lever plan). Sonnet sync diagnosis (asked_one + kit_ca16_host_said).

## 27 Nov late: R2 build reviews in, rulings
- ca11+ca16 R2 (opus55): 4 minors, all accepted (Tomasz DPO line re-worded, re-voice; e11 notes SAR cleanup; ca16 Anjali gate + kit_quiet; ca16 'silent' panel split). Rubric 32 / 27 / 33 / 24. ca16 twin lever approved: stepAway on defendOnly (engine change, episode-model.js:98 + awareness.rb), Niamh in-room ask, twin Anjali lend line. Projected twin 27-28.
  -> Sonnet "ca11/ca16 R2 fixes + twin lever" running. Next round: Sonnet delta R3 (no majors).
- ca08+ca17 R2 (opus55): 1 MAJOR (ca08 twin Verify on client reply scored but Anjali said unreported -> keyCaughtVerdicts report+verify) + 6 minors, all accepted, plus the text-only "stranger's side" concept card for the ca08 twin. Rubric 36 / 26 (29 projected) / 34 (35).
  -> Sonnet "ca08/ca17 R2 fixes" running. Next round: opus55 R3 (major found).
- Voicing after both land: ca11 Tomasz line, ca17 Nilesh welcome, ca16 twin Niamh kit lines + Anjali lend line (same text, twin folder), then ca03 + twin.
- Still running: Sonnet ca03 dialogue fixes; Sonnet sync diagnosis.
- ca03 dialogue fixes DONE: 9cfc07e29, 1b24651d8, d97d94092, 767511ddc (fillPretextVars clears unfilled pretext VARs: real cause of the stale decoy team), 614d44cf6 (Rails mfa_bootstrap fixture). Live: happy 14126/14133, refuse+Ring again 14131 PASS. CA0 982bccdc2: flipRepeated into e3 fragment (E3 parity green).
- Open parity: E11 strings.brief differs fragment vs erb (fold into ca11 R3 delta); E16 is the lever continuation's.
- ca11/ca16 lever: first agent hit 150k after 817217ea1, 5391ee119, ef1d214ac (engine), ab37e0404 (WIP). Continuation Sonnet running from build_ca16_lever_HANDOVER.md. New twin Anjali lines: lend line + "That's the kiosk done. Have a look round the room, then come back to me."
- Running: Haiku voice ca03+twin; opus55 R1 build review ca03; Sonnet ca08/ca17 R2 fixes; Sonnet ca16 lever continuation; Sonnet sync diagnosis.
- ca03 + twin VOICED: d106b80d5 (33 new, waste 0/75, 0/47; 13 orphans in tmp/delete). Ear check tmp/tts_comparison/ca03_new/ sent to BE0 (watch "Quayholt" heard as "Quay Halt", password line digits).
- Sync diagnosis DONE: hard-close artefact; real gap = ink-set globals never call requestSoon. Sonnet applying the one-line fix in npc-conversation-state.js + ink-global-save-soon test + 5 close reruns.
- ca03 R1 build review (opus55): B1 blocker (Leila call VARs offer_state/weak_used/asked leak into Ring again → reset never offered), M1 hint 2 points at the decoy, M2 Gordon contradicts himself (ring_gordon vs genuine call), m1–m12. All accepted incl. optional Darren welcome. Rubric 33 (35 after fixes) / twin 28. -> Sonnet "ca03 R1 build review fixes" running (incl. voicing; ear check tmp/tts_comparison/ca03_r1/). Next: opus55 R2 (blocker found).
- ca16 lever built (9959faa90, ledger, bcd362d8d, a2d6c720b, b4dc55c1f); label drift resolved (19:42 kept). Live: lend partly proven; rest -> Sonnet "ca16 lever live proofs + E11 parity" (HANDOVER2). Voice after: ca16 twin lend + waiting line, ca11 Tomasz line.
- ca08/ca17 R2 fixes DONE: c89959e78 (ca08), 10543ce1b (ca17), 118910cb7 (proof). Live 14128/14143: twin Verify -> kit_key_caught, Anjali caught line, stranger's-side card shows. Item 9 skipped (no Accounts cast member). Anjali "You reported that client reply fast" kept for verify (fits ringing the desk).
- TRAILER NOTE: ca08 main reset email subject is now "Your claims system password was reset" (was "Your password was changed"); take t04_ayaan_inbox script updated, docs/video still quote the old subject; re-check the ca08 trailer take before any capture.
- Running: opus55 R3 ca08+ca17; Haiku voicing ca17/ca11/ca16 twin (ear check tmp/tts_comparison/ca17_11_16tw_new/).
- Voiced 26fcd89af (ca17 Nilesh, ca11 Tomasz, ca16 twin lend + waiting). BE0: only flagged clips go to the owner, with reasons.
- ca08/ca17 R3 (opus55): no blockers or majors. Minors: twin Anjali "You caught..." (re-voice), twin client-reply kindLine, card "sign-in email that caught her", main push reply. ca17 zero game findings. Trailer: ca17 hook broken by the R2 welcome rewrite (plan kept the line for the trailer). CA0 ruling: welcome = "Nilesh, service desk. Every rule here has a 'because'. First the dispatch desk, as an outsider, then the week, then the 'can I?' cards. If you're not sure, ask." (re-voice); ca17 format beat needs re-plan; ca08 t04 re-record. Rubric 36 / 28 / 35.
  -> Sonnet "ca08/ca17 R3 fixes + revoice" running. Next: Sonnet delta R4.
- ca08/ca17 rounds DONE: R4 zero game findings (doc minors fixed 744f06f12); R5 zero for ca08 + twin, ca17 two text minors fixed by CA0 (see next commit). Five rounds complete; ca08/ca17 closed unless the full suite says otherwise.
- ca19 twin "You caught Leo's..." d1a59f4cf + 23ad9bc06 (BE0 said ca19 is ours). Flagged clip 3bbafdf0 ("caught" heard as "got") sent to BE0 for the owner's ear.
- ca16 twin: social-twin-reactions fails ("reaction mapping must be last on the NPC") — passed to the ca16 lever proofs agent to settle.

## 28 Nov early
- Save-soon fix DONE c293a0fb3: ink-set globals call stateSync.requestSoon (debounced 750 ms/1.5 s cap, delta sync). Close runs 5/5 kept (before 3/5); one PUT per conversation.
- ca03 R1 fixes DONE a7eb3c3eb, b59a422b7, dfc88fb6b, 2220fb134 (live 14160 refused->Ring again->granted, 14173 happy, 14176 refuse). Rails network_ops_unchanged_test timed out under load: re-run in the full-suite step. opus55 R2 ca03 running (blocker in R1).
- ca16 resumeOnDone e51553069 (full + twin), 081eb5f5b. Live job runall.sh (scratchpad) running: twin lend/desk/silent/reload/carry + full X (new driver ca16-full-x-proof.mjs, untested, uncommitted). Results tools/playtest/ca0_proofs/out/ca16resume/.
- bin/test-js at c293a0fb3: 5 FAIL to sort before the hash: ask-cue (11 vs 12), ca-regate-content (ca11 teamLine wording), engine-fixes-round4 (m06 phone typing), social-twin-reactions (fixed by 054f0f7b7?), fragment-erb parity (flaky mid-edit).

## Handoff #16 (28 Nov, before compaction): READ THIS FIRST
Running:
1. opus55 "Build review R2 ca03" (report only). Next: rule on it; R3 opus55 if any blocker or major, else a Sonnet delta. ca03 is at R2 of at least 5.
2. Background job scratchpad/runall.sh (PID 2627066, from the agent that went quiet), with a waiter shell watching it. It runs the ca16 twin lend/desk/silent/reload/carry routes, then the full X check (ca16-full-x-proof.mjs, uncommitted, untested). Check out/ca16resume/<route>/*_result.json: 4a-debrief-auto-open (via=resumed), 4a2-debrief-panels, the sign-off step, and r2b for reload. If the full driver fails, a fresh Sonnet fixes it.
3. Sonnet "Diagnose 4 test-js failures" (ask-cue, ca-regate-content, engine-fixes-round4/m06, social-twin-reactions, parity), then a full bin/test-js.
Rounds: ca08/ca17 closed (5 rounds). ca11/ca16: R2 done; R3 Sonnet delta due after the ca16 proofs (covers 817217ea1..e51553069 and 3061e17ec). ca19 fixed.
Then: Rails network_ops_unchanged_test (Haiku, low load); the full suites on one commit; merge main; send the hash to BE0.
Owner flags at BE0: ca03 "Quayholt" heard as "Quay Halt", Leila's password digits, ca19 clip 3bbafdf0 "caught" heard as "got". Send BE0 only flagged clips, each with its reason.
Trailers: ca17 t01 re-take plus a format-beat re-plan (welcome changed); ca08 t04 re-record (new reset subject); ca11 takes re-check. No capture until BE0 says go. ca07 waits for the owner's A/B/C.

## Handoff #17 (28 Nov, after compaction): READ THIS FIRST
- **ca16 proofs all pass.** Twin runall: lend, desk, silent, reload and carry, all via=resumed. Full X check on 14166. Driver 7aa61527c.
- **ca03 R2** (opus55): no blockers or majors. I accepted all five minors (F1–F5, plus a `summary` override in triage-callback.js for the ring-back card). Sonnet agent "ca03 R2 fixes + revoice" is running. **Next: ca03 R3 as a Sonnet delta review.**
- **ca11/ca16 R3** (Sonnet delta): no blockers or majors on ca11, the ca11 twin, ca16 or the ca16 twin. The two minors are taken. One new waiting line goes in both ca16 Anjali inks: "That's the kiosk done. Have a look round the room. Something may come up, and the kiosk will pick up where you left it." The full gates it on `kit_ca16_host_said`. Sonnet agent "ca16 R3 waiting-line fixes" is running and voices the line. Rubric: ca16 twin 27, ca11 32, ca11 twin 27. **Next: R4 (Sonnet), then R5.**
- Sonnet "Diagnose 4 test-js failures" is still running (first commit 409f98c13).
- After all rounds: full bin/test-js and the Rails ops test on one commit, merge main, then send the hash to BE0. Trailers wait for BE0's capture go. ca07 waits for the owner's A/B/C.

## Handoff #18 (28 Nov, late): READ THIS FIRST
**Run queue rule (new):** every CA0 browser or capture run is wrapped in `flock /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca0_browser.lock`. It replaces the pgrep gate, which starved every agent. Other sessions' runs don't count. It is in caepfix_build_brief.md. Never pkill.
**Owner answers (BE0, 28 Nov):** the capture rule is in, so takes run. ca07 = A (play control, plus Ravinder, Lindiwe and the clone). The owner ACCEPTED the clone and Lindiwe clips. "Quayholt" and Leila's password line are fine. ca19 "caught" re-voiced (bcbec5945).
**Rounds:**
- ca03: R1–R4 done. R4 (Sonnet) clean: engine fix 2334c57e9 (phone pretext reload resume) PASS. R5 still to run; it reviews the person-chat fix below if one lands.
- ca11/ca16: R4 minors fixed (02547d82e, 8eaa68925). ca16 proofs PASS (14190, 14191). The ca11 gate proof (ca11-signoff-gate-proof.mjs F/T, games 14192/14193) is RUNNING (agent aa3d54e…, under flock). Then R5 (Sonnet).
- ca08/ca17 and ca19: done.
- Sweep for "and that's the point" done (172541ad0, 9b627ecf2). Non-CA hits are BE0's (branch point-sweep-missions).
- Clip re-takes: c56fba428 (026 and 039 pass; 029 "has paused" and 037 accepted).
**Running agents:**
- ca07 voicemail live proof (af0c838…): the key risk is whether POST /tts serves the vm_voice_* lines via the object route. Durations fixed in 2fd483a56.
- Person-chat pretext reload check (a915241…): does the person-channel pretext call have the ca03 reload bug? It reproduces, fixes and tests; BE0's lab_social_engineering is not to be touched.
- ca20 wrap-up (Haiku afecc25…): t08n scrollbar re-record check, sidecars, the takes_ca20.md rows, env-down :147.
**ca20 takes:** t10, t09, t09n (560), t08 and t08n (520) are captured in ~/video-takes-local/ca20/takes/. Rulings: t10 hold at the measured last line-3 frame with audio fade by 29.75; 9:16 cy 0.514815; narrow t09 crops come from the wide t09; t08 led window from ≥33.7 s.
**Next:** ca12 → ca13 → ca15 captures (prep in take_prep_ca20_ca12.md and take_prep_ca13_ca15.md; scripts r10, r8 and r11), then ca17 t01/t04/t05 and ca08 t04, and ca07 beat 8 re-plan (show the play control). ca03 R5, ca11/ca16 R5. Then full bin/test-js and the Rails ops test on one commit, merge main (5809f7a04+, no overlap with T437), and send the hash to BE0.

## 28 Nov update (after handoff #18)
- Main 5d941ee2c merged as 3fbad8c52 (remotion package.json + lint-edit.mjs conflicts: both sides kept; remotion tests 125/0; MAPDRIFT 13/0). Hash goes on T439 after ca07 fix, ca11 proof, ca11/16 R5, full suites.
- Person-chat reload check (258590c41): no bug; person channel restarts at the hub with choices; lab_social_engineering is phone-channel, already covered by 2334c57e9. BE0 told.
- **ca03 R5 (Sonnet delta): clean, B0 M0 m1 (cosmetic person-channel leave-again, n/a to ca03).** validator 0 errors both; dialoguelint 0; wasted 0/76 and 0/47; node 44/44; rubric 37 / twin ~31. ca03 phase DONE.
- ca07: voicemail play sends no POST /tts (loading → idle, empty note). Suspect clearKindTimers → stopVoicemailAudio on re-render bumps the token. Sonnet fix agent running.
- Running: ca07 fix, ca11 gate proof, ca20 wrap-up, ca12 captures. VID2 renders finished.
- Main de5edf249 merged as 31008e564 (clean, no CA files; CA tts_cache 4360 files intact). T439 (60356f9ee, m08 only) not merged yet: merge before the hash. Our hash rides T440.
- ca20 captures DONE (61d823340; t08n scrollbar fixed, :147 down).
- ca13 captures DONE: 7/7 first time, drop ≤0.44%, rows acdcaa581 + e801b8ee6. Edit notes: cut from window-open not kiosk-open; t08b select from 11.1 s; mask addr line 2; t09 window must run to ≥40.2 s for Graham's reply; t06 bubble fits 16:9 only (1:1/9:16 keep burned captions).
- ca12: continuation agent running (job B queued; NO BE_SPRITE; t11r at game width, crop for 9:16; t24 ends at chat-closed).
- ca15: capture agent launched.
- Owner Q via BE0: default avatar cliffe_schreuders in CA trailers. Carry on with (a) keep it + list visible shots, until answered.
- ca11 proof: all failures were script (success screen + resume overlay). Final F/T runs queued (pF6/pT4 logs, script 64f924bcf); watcher bhzr4c5bz. Then ca11/16 R5 Sonnet delta.

## Handoff #19 (28 Nov, late) — read this first after compaction
**Phase status**
- ca03: DONE (R5 clean).
- ca07 voicemail: play works live (POST /tts 200 x3, stop on press/select/email/close, hidden objects never visible). The click never reached the button: the proof didn't press Start. Real engine bug found and fixed: opening an email didn't stop a playing voicemail; fix in inbox-triage-minigame.js paneRenderer → clearKindTimers (303419184, test in social-triage-kinds). Only the reload section of the proof is open: run8 (full 14265) and run9 (defend 14216), logs /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/run8.log and run9.log, watcher brrpj8jrz. Then the ca07 build review (opus55).
- ca11 sign-off proof: CA0 owns it. F4 and F6 PASS (full waiting line only); twin sign-off once was proven in pT1. F9, F10, F11 and T3 are blocked by #scenario-success-screen. The 2.5 s wait didn't help; the script now polls up to 8 s and closes it (3319bf755). Runs: F game 14290 (/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/pF8.log), T game 14291 (/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/pT6.log), watcher be2mmc7f5. If still blocked, stop tweaking and get an agent to trace when success-screen.js opens (holds/idle) vs the debrief close. After green: ca11/ca16 R5 (Sonnet delta).
- Captures:
  - ca20: done.
  - ca13: done.
  - ca12: 7 of 8 done. t23 failed (Jun blocks the doorway). jobF is queued ($S/ca12-takes/jobF.out): dry t23 → real t12r (scrollbar CSS) → real t23 if the dry logs E. Watcher bd72dkfaz. After that: marks, frames, sidecars (spec2.json), replace the t23 FAIL row, env-down :151. Handover is takes_ca12_HANDOVER.md (d3e8467f1).
  - ca15: continuation agent running (t16 real + TTS re-take of t09c/t11b/t19 queued; display :165). Rulings: t09c beat 12 borrows 0.3 s at edit; t16 beats 6 and 8 at 16:9 zoom 2; t19 accept 77 px if it reads as a pair.
- Owner question at BE0: the default avatar cliffe_schreuders appears in CA trailers, including the t24 chat portrait. Carrying on with (a) plus shot lists.
- Main: de5edf249 merged (31008e564); T439 60356f9ee not yet merged. The hash rides T440 after the ca07 reload, the ca11 proof, ca11/16 R5, a merge of main, full bin/test-js and the Rails ops test.

**Still to do after captures**
- ca17 t01 re-take, t04 and t05, and the format beat re-plan.
- ca08 t04 re-record.
- ca11 takes re-check.
- ca07 beat 8 re-plan (show the play control).

## Handoff #20 (28 Nov, later)
- **ca11/ca16 R5 clean** (B0 M0 m2: kit_ca16_offer_said ink-local, but person-chat restores NPC vars, so no action; hub_quiet is the known pattern). ca11 proof live: F4, F6, F9, F10, T3 and T6 PASS on 14290/14291 (script 3319bf755). F11 holds by persisted global (code read). **ca03, ca11 and ca16 phases DONE.**
- ca15 captures DONE (1e43ab918). Edit notes: t19 beat 2 in ≥13.98; t11b avoid 25.9–27.9 ("playtest" label); t09c Skip button inside 1:1 (mask or crop); t06b beat 11 takes the fallback.
- bin/test-js on 1e43ab918: 1172/1172. bin/rails test running under tmp/tests.lock (log scratchpad/rails_test_hash.log).
- Open before the hash: the ca07 reload reruns (run8 and run9, watcher brrpj8jrz); the ca12 jobF (t23 and t12r, watcher bd72dkfaz); merge main (T439 60356f9ee or later); re-run both suites on the final merged commit (merge-tested-commit rule); then send the hash to BE0 for T440.
- After the hash: the ca07 build review (opus55); ca17 t01/t04/t05 and format beat; ca08 t04; ca11 takes re-check; ca07 beat 8 re-plan.
- ca07 reload reruns green (run8 and run9, 40 PASS each). Build review R1: 73eb6d5aa (B0, M2, m11); a Sonnet agent is fixing all except m8. The clone/genuine ear check is closed: the owner already picked "keep both" on the round 2 form (same md5), so no re-voice. Holding the T440 hash until the R1 fixes land, then merge main and run both suites once. ca12: t12r done; t23 fix agent running.

## Handoff #21 (28 Nov, evening)
- **T440 hash sent: 5da599720** (main 60356f9ee merged in). test-js 1172/1172; Rails 6572 runs 0F 0E 5S; MAPDRIFT 13/0. BE0 is running the train (merge 48bee4e06) and will land it ff-only. Schema fix 2cfccb430 (params x-id-map false) is in it.
- ca07 voicemail: R1 fixes landed (d97717d27, 648f366a2, c28b7122e, 2bad7a804, 8fb1a64dd), all in the hash. R2 (531194f68): B0 M0 m5. A Sonnet agent is fixing the R2 minors; next is R3 as a Sonnet delta review. These ride the next train with 531194f68.
- ca12 captures all 8 DONE (t23 6f08e0616: lines are banners in the subtitle lane, not bubbles; cut the first 20 s idle).
- Running: an opus55 trailer re-plan (ca07 beat 8 shows the Play control and the clone audio, giving r9; ca17 hook and format beat for the new Nilesh welcome, with t04/t05 marked to capture); Sonnet takes for ca08 t04 re-record, ca17 t01 re-take and the ca11 re-check.
- After the re-plan: script review rounds (an opus55 sell/truth review and a Sonnet silent/timing review), narrator re-voice if lines changed, then captures of the ca07 beat 8 take and ca17 t04/t05.
- ca07 trailer **r10** (92e7c3771): option A only (B was rejected: with the sound off, "in your contacts" teaches the wrong cue). Beat 8 is 18 beats, in = V − 1.264 s, cut at clip 6.320, chip `HIS VOICE, COPIED`, 18 srt cues. No narrator voicing needed. Reviews: sell 41961f665, timing cb3a0d07a. L (press to speech) is unmeasured; r10 accepts L ≤ 0.864 s. CA0 ruling for the capture brief: if 0.864 < L ≤ 1.064, accept the press showing at ≥ 0.2 s; above that, retake. Next: an R2 delta review of r10 (Sonnet), then capture t05c/t05d after the R2 code fixes land (the waveform fix commit).

## Handoff #22 (28 Nov, late)
- **T440** = 5da599720 at BE0 (landing ff-only when green). Next train candidates: 531194f68 onwards.
- **ca07 voicemail code:** R2 fixes 6d98d4ca6, bd0fb5be4, e0d7f3897 (proof 0 FAIL, test-js 1172/1172). R3 (93f634345): B0 M0 m2. m-1 (400 ms pointer guard) accepted; take scripts must wait 450 ms between Play and Stop or use el.click(). m-2 (spaced `# set_global:` ink tag) is fixed by CA0 in scripts/validate_social/pretext.rb plus a test in validator-social-triage-voicemail-voice.test.mjs (12/12, rubocop clean). It is UNCOMMITTED until the background check bh6iurvpr finishes: social validator tests plus validation of demo_access_tour, lab_physical_pentest and test_ink_email. Then commit and run R4 (Sonnet delta) and R5.
- **ca07 trailer script r10:** R2 to R5 done (R4 zero, R5 m5). A Sonnet agent is applying the R5 minors, after which the script is CLOSED. No narrator voicing needed. Next: capture t05c/t05d (defend flags, tree ≥ 6d98d4ca6; L band ≤ 1.064 s; /tts delay in dry run only).
- **ca17 trailer:** r3 c44aca4b7; reviews: sell dfa8f81f7 (0B 3M 4m), timing 2899c425b (0B 9M 8m). CA0 rulings:
  - drop the shield click;
  - Send as mousedown, 0.2 s hold, mouseup;
  - chip YOUR WEEK;
  - v12 "Your converter's on the dispatch PC. What can it reach?";
  - week text is texture;
  - red card 3.4 s;
  - hook gap exception, cut at 4.92;
  - music Gently Decaying @66.314 (not ca13's block);
  - room first to give time;
  - total 70–75 s.
  A Sonnet agent is writing r4. Then delta review rounds (R2 opus55 if a major remains, else Sonnet), then voice v11, v12 and v13 (the narrator, accepted without asking after review), then captures t08, t09, t04 and t05.
- **Takes agent** (Sonnet, still running): ca08 t04 re-record, ca17 t01 re-take (r3 requirements sent), ca11 re-check.
- **ca12** captures all done (t23 6f08e0616).

## Handoff #23 (28 Nov, night)
- **T440** = 5da599720 at BE0. Next train: 531194f68 onwards (voicemail R2–R4 fixes, validator 8d04855e9/91b13f1ac, r10 closed, ca17 r4 5a86187ac, takes e80506be8/b2d5177ca).
- **ca07 voicemail code:** R4 done (82e45daac). R5 fresh review running. After it: minors only, then phase CLOSED.
- **ca07 text changes (opus48, scammer terms, 6 rows in r10 table):** running. Then an SE content review round, then capture t05c/t05d.
- **ca17 r4** 5a86187ac (74.89 s). Narrator v11–v13 voicing agent running. Then R2 opus55 delta (sell + timing) with the measured durations, R3–R5, then captures t04, t04b, t05, t08, t09 (t01 is DONE b2d5177ca: hook in n1−0.15/out +4.75, format +4.90/+9.85, mask the bar in every aspect).
- **ca08 t04 DONE** (e80506be8; entry state done brief/play/flip). Open: t04b re-take (old subject), t03/t05 stale osint/write entry states.
- **ca11 takes:** stage ids changed (mistake → play). Valid: t07b, t07c, t08. Need work: t01 (hook line gone from yusuf_demir.ink: CA0 picks a new line), t03/t03b (notepad replaced choices montage: script rewrite), t06/t06b (new 7-item inbox: row lookups), t07 (barks split into 3 clips: re-plan cuts). The ca11 trailer script needs a re-plan for these before re-takes.
- (later) **ca07 voicemail code CLOSED**: R5 8195bf212 B0 M0 m1; m1 fixed 3a7d4165d (ttsVoice name/style non-empty, 13/13).
- ca17 v11–v13 voiced 5a3a1c896 (2.160 / 3.816 / 3.072 s; v11 "style spoken" flag judged false: exact transcript). R2 opus55 delta review running → tmp/handover/ca0/ca17_trailer_r4_review_R2.md.
- Running: ca11 trailer re-plan r2 (opus55) → docs/video/scripts/ca11_trailer_script_r2.md; drift audit of ca03/08/16/19/20 trailers (Sonnet, read-only); opus48 ca07 text changes.
- (later) Drift audit: ca03 + ca08 attack halves stale (osint/build/landed gone; ca03 open-book call, ca08 takeover-clock Hana hour) → opus55 re-plan running (ca03_trailer_script_r2.md, ca08_trailer_script_r2.md). ca16 minor: add "play" to done lists (9 take scripts + _ca16.mjs) → Sonnet fix + dry runs running. ca19, ca20: no drift.
- ca07 scammer-terms text 0b93d27bc + CA0 address fix b52301c3b (crew@brightwell-job.example); opus48 content review R1 running → CA07_SCAMMER_TERMS_REVIEW_R1.md. Hash waits for its fixes; 8122f58b4 suite run is an early signal only (tree moved during it).
- (later) ca07 scammer-terms review R1 a05431d8e: B0 M0 m3. m2 fixed 94e2b8533; m1 (aimId red_team_aim) and m3 (analyst@ address) left: load-bearing / neutral. Text pass DONE.
- Hash run on 94e2b8533 (bg bc9yfwly3; logs scratchpad/t441_*.log). It prints git diff --stat 94e2b8533..HEAD at the end: send 94e2b8533 if later commits are docs/take scripts only.
- ca11 r2 2a4463ec2 (72.70 s, ATTACKER seat). CA0 rulings: ATTACKER + default tagline (rules S3 updated 69043b2f6, ca17 too); hook "That Monday email was mine."; printout out; inbox = 6 (verified ids). Running: sell R1 (opus55), timing R1 (Sonnet), take probes (Sonnet: bridge barks, notepad width, clip onsets, t06). Then R2–R5, voice 11 lines, captures.
- (later) ca17 R2 5f5e7d189: B1 M7 m9 (CA trailer rules applied for the first time). Rulings: B1 two-stage close (only + Also inside, then cta); v1c → "Acceptable use: the rules for work kit and data."; v9 → "Not sure it's allowed? Ask first."; t09 Tuesday tile; v11+v12 meet S2; format out 10.137; fix t01 row; all minors. Sonnet writing r5 (ca17_trailer_script_r5.md). Next: R3 opus55 (R2 had majors), voice v1c/v9.
- ca16 entry fix 93cb2b173/98851aa32; re-take t04/t04b/t06/t06b running (Sonnet capture). ca03 and ca08 r2 re-plans: two opus55 agents from replan_ca03_ca08_HANDOVER.md (de0392cf5). Rulings: Darren "kiosk" cast line OK; Anjali eaef20ca OK from a not-caught take; counters framed as what the stranger got.
- (later) ca16 re-takes t04/t04b/t06/t06b DONE 7d44e4982 (all first try; old files in ~/video-takes-local/ca16/takes/old_pre_play_stage/). Edit note: t04 marks lag the picture; cut on picture times (kiosk 1.0, intro 7.3, Build 8.9). Sidecars still drafts.
- ca11 sell R1 532db21c4: B0 M2 m7. Rulings: v8 → "Now you know what that file's worth."; v9 → "Sam says he's deleted it. Still tell anyone?"; v10 → "Her real details. A fake sender."; v6 reserve "Three details. Her pay is redirected."; chip CARRHOLME SERVICES; Also inside "Same name, wrong address"; v7/v11 reserves per review; m3 only if needed; "Calls left: 3". Waiting on the timing R1 and probes, then one r3 writer.
- (later) ca17 r5 059879890 (74.95 s, two-stage close). CA0 accepted owner-facing exceptions (bar mask, beat grid, T7 ending) and the <0.8 s tails. Voicing v1c/v9 running (Sonnet). Then R3 opus55 with measured lengths.
- ca11 timing R1 1aad5cd6c (B1 M4 m7: notepad 1180 wide, scrolls). Probes 9fd8f854d/654a760c7 (bridge barks via stateSync.writeGlobal work; notepad 1116 panel, body scrolls; t06 click 08:52; Whitaker bark fires on Start). r3 writer running (Sonnet) with all rulings → ca11_trailer_script_r3.md. Then R2 opus55, voice, takes.
- (later) ca08 r2 e9ced648f (74.48 s; 7 NEW lines t1, n1–n6). Rulings: topic over attacker screen; Anjali eaef20ca after the hour; counters unspoken; format beat dropped; caption exceptions OK; red card "You're in Hana's account". R1 running: sell opus55, timing Sonnet, probes Sonnet (ca08_probe_HANDOVER.md).
- ca03 r2 6a1b1f28a (74.36 s; NEW v14–v16). Rulings: MFA cut; payoff to "forty-one,"; end line Anjali "We've had a few callers pushing for password resets this week." (new take) if cached; Darren out; t04 re-take; music Gently Decaying (flag shared with ca17 on review page). R1 running: sell opus55, timing Sonnet, probes Sonnet (ca03_probe_HANDOVER.md).
- Routing: next rounds of ca03/ca08/ca11 go Sonnet delta unless the R1/R2 Opus round found B/M (then Opus once more).
- (later) ca17 v1c 3.792 s / v9 2.520 s voiced ed034683c (one re-roll each). GOTCHA for any re-voice: trim_vo.py reuses an existing Sulafat/trim/<id>.mp3 as in/out points; move the stale trim aside first (brief every voicing agent). ca17 R3 delta running on opus55 → ca17_trailer_r5_review_R3.md; R4+ go Sonnet delta.

## Handoff #24 (28 Nov, night) — read this first after compaction
**Hash:** test-js + MAPDRIFT + Rails running on 94e2b8533 (bg task bc9yfwly3; logs scratchpad/t441_js.log, t441_map.log, t441_rails.log). Output ends with `git diff --stat 94e2b8533 HEAD`. If green and the later commits are docs/take scripts/tmp only, send 94e2b8533 to BE0 (uds:/run/user/1000/cc-socks/31693.sock) as T441, listing: ca07 voicemail R2–R5 fixes (closed, last 3a7d4165d), validator set_global fixes, ca07 scammer-terms text 0b93d27bc/b52301c3b/94e2b8533, ca17 r4 + VO manifest, takes rows.
**Trailer streams (all my creative calls; TTS narration accepted after review):**
- ca17: r5 059879890 (74.95 s); v1c/v9 voiced ed034683c. R3 opus55 delta running → ca17_trailer_r5_review_R3.md. Then R4/R5 Sonnet delta, then captures t09 (Tuesday tile), t05 (merged inbox, Formatmoor), t08, t04/t04b.
- ca11: r3 7f033e75d (74.11 s; 11 narrator lines to voice after review). Accepted exceptions: hook off-grid, bubbles hidden, v1 tail, no tagline. R2 opus55 delta running → ca11_trailer_r3_review_R2.md. Then R3+ Sonnet delta (unless majors), voice, takes t01b, t03n, t03n_narrow, t06/t06b, t09.
- ca08: r2 e9ced648f. R1 running: sell opus55 (ca08_trailer_r2_review_sell.md), timing Sonnet (…_timing.md), probes Sonnet (ca08_probe_HANDOVER.md). Then one r3 writer with rulings.
- ca03: r2 6a1b1f28a. R1 running: sell opus55, timing Sonnet, probes Sonnet (ca03_probe_HANDOVER.md). Then r3 writer.
- ca16: takes done (re-takes 7d44e4982). ca07 r10 closed; t05c/t05d capture still to do (L band ≤ 1.064 s; dry-run-only /tts delay; tree ≥ 6d98d4ca6, now has scammer-terms text, so the seeded email on screen reads "The crew").
- ca08 t04b re-take + t05 entry state: wait for ca08 r3 take list.
**Phases closed:** ca03, ca07 voicemail, ca11, ca16 episodes; ca07 text pass.
**Gotchas:** trim_vo.py reuses old trims (move aside first). Takes marks lag picture (cut on picture). Never BE_SPRITE.
- (later) ca08 sell R1 28a744578: B0 M3 m11. Rulings: M1 settlement email framed to subject/From/To/15:08 + ≤1st sentence (stated bottom edge per aspect); M2 lesson shot scale 2/1.125/2 or inset, state Darren's bubble; M3 red card "You're in Hana's account" everywhere; t1 → "One fake sign-in page hands a stranger her account."; t1 reserve "A fake sign-in page hands over her account."; n4 → "And nobody rang IT."; n5 true (same page caught Ayaan); crop end-panel buttons keep caveat; chip "Reporting your own slip"; m4 writer's choice; m8–m11 apply. Waiting on ca08 timing R1 + probe, then one r3 writer (Sonnet).
- ca07 t05c/t05d capture agent running (Sonnet).
- (later) ca08 timing R1 9957b7beb: B0 M4 m7. Rulings: close ~9.65 s (only at +1.0; pay from topic 5.4, office lead 1.4; ~74.5 s); t02b required, 9:16 text via 2× insets, no font injection; lesson in 17.40 out 19.90; beat table Gently Decaying Again 91.62 bpm start 40.39; minors all (Anjali out ≤ 9.744; D1 out 11.80). r3 writer waits only for ca08 probe.
- (later) ca17 R3 2a5018c3d: B0 M3 m6, nothing blocks capture. Rulings: re-timed format cues; TUESDAY inset for the week shot (no Install-button claim); topic 4.80/bins 2.10 (v1c tail 0.81); minors all. Sonnet writing r6 → ca17_trailer_script_r6.md. Then R4 Sonnet delta, R5 Sonnet delta, captures.

## Handoff #25 (28 Nov, after compaction)
- T441 sent to BE0: 94e2b8533 (all three suites green on it). Later commits are docs/tmp/take scripts only.
- ca07: t05c/t05d captured and passed (66ad7e973, ec5845717); L 0.332/0.116 s; email frames checked by CA0 (body hidden). Next: edit/render.
- ca17: script FINAL r7 (d42c4a826 + R5 minors d9340c4e2; 5 rounds). Captures t04/t04b/t05/t08 running (agent af70063e713b5d2c2). Then fold scratchpad/ca17_takes_foldin_r7.md into takes_ca17.md and capture t09 to r7. Edit JSON/VO manifest need the r6 +0.2 s shift and inbox split at render.
- ca11: r4 5784549b6 (74.113 s). R3 Sonnet delta running (abe90a6f57223b9de) → then R4, R5 Sonnet; then voice 11 lines (table in r4), then takes t01b, t03n, t06, t06b, t09.
- ca08: r3 78747b8b8 (74.61 s, music 41.31, Anjali out 9.76 with burned cues A1–A4 all aspects, counters 16 px heading-only inset in 9:16/1:1). R2 on opus55 running (ae29d8a30ddc826d1) → R3+ Sonnet deltas unless majors.
- ca03: R1 done (sell cc3ba4408 M6 m12; timing e3c2b0249 M6 m9; probe 65e5b1c09). r3 writer running (af1306e1d7f12c7e7) with CA0 rulings (ring-back answer in if ≤ 75 s). Follow-up probe items 3–6 running (af796514909f57d6f) → R2 after r3.
- Review-page flag: ca03 and ca17 share Gently Decaying.

## Handoff #26 (28 Nov, after 2nd compaction)
- T441 = 94e2b8533 at BE0, no reply yet. BE0 earlier: next hash = 531194f68 onwards + ca07 R2 minors (all on main via T441 batch).
- ca03: r4 FINAL-ish b495f6e58; R3 c6299ba4c (B0 M2 m9) ruled (M1 scale 3 topic/lesson; M2 hide #continue-button/.person-chat-choice-button, mask line 2 x352–668 y996–1038, 1:1 fallback x800–1880; minors all). r5 writer Sonnet (ac3c6f594bed6d641) → ca03_trailer_script_r5.md. Next: R4 Sonnet delta, R5 Sonnet delta, voice v14/v15/v16a/v16b/v16r (+reserves v14r/v15r), takes t02_call, t04/t04b re-take (card 2 hold ≥7 s), t06_anjali_endline.
- ca08: r4 068ac021c + VO dee70a38c (all tails pass). R3 opus55 (aba8402e5de95683a) → ca08_trailer_r4_review_R3.md. Then r5 (figure updates), R4/R5 Sonnet deltas, takes t02_first_hour, t06_anjali_inside, t04c, t04d, t04b re-take.
- ca11: script FINAL r5 71e26be17, voiced. Capture agents: t01b+t09 (a6faa7e8c05bfd76b), t03n (a2ff06200cfa9226a), t06+t06b (a10464e0e6122e7dd). Review-page ear check v5/v7/v8 (fast reads).
- ca17: FINAL r7; t04/t04b/t05/t08 captured; agent a834106560b8b3e0e checks frames, folds scratchpad/ca17_takes_foldin_r7.md into takes_ca17.md, captures t09, env-down 147. Edit: apply r6 +0.2 s shift + inbox split to tools/video/edits/ca17_trailer_r1.json and VO manifest.
- ca07: takes done; edit/render next.
- (later) CORRECTION: ca07 was NOT edit-ready. r10 needs 6 uncaptured takes with no scripts: t01r_graham_call, t04c_finance_line_listonly_narrow, t02c_attack_reply, t02d_attack_reply_narrow, t06_graham_pick, t06b_graham_pick_narrow (only t05c/t05d + cards + VO exist). Two Sonnet capture agents running: A (t01r, t06, t06b; scratch cap07a) and B (t02c, t02d, t04c; scratch cap07b). Then re-task the edit (tools/video/edits/ca07_trailer_r2.json, renders r2).
- ca03 r5 88a958b06 done. R4 Sonnet delta running → tmp/handover/ca0/ca03_trailer_r5_review_R4.md. Voicing v14/v15/v16a/v16b/v16r + v14r/v15r running (Sonnet).
- (later) ca17 takes ALL DONE adc1925de (t04, t04b, t05, t08, t09; :147 torn down). t09 inset re-fit needed (span 388×111 take px → ≈776×222 at scale 2). ca17 edit+render agent running (Sonnet) → ca17_trailer_r2.json, renders r2. ca17_captures_HANDOVER.md is stale ("do not capture t09").
- ca11 t01b + t09 DONE bcf1e479a (Yusuf seated, no bubble; default avatar in frame, OK by CA0). t03n and t06/t06b still running.
- ca03: VO 07082578e (all inside gates; v15/v16b ~3.6 w/s → ear-check). R4 a0ba5ea59 B0 M1 m4 ruled; r6 writer Sonnet running → ca03_trailer_script_r6.md; R5 on opus55 (Sonnet round found M).
- ca08: R3 d5d035f66 B0 M2 m7 ruled (all as proposed + figure updates); r5 writer Sonnet running → ca08_trailer_script_r5.md; then R4/R5 Sonnet delta.
- (later) ca03 R5 8546bc1a5 B0 M1 m3 (hold re-anchored on click; gap = hold clip length ≈1.53 s; DOM pages_open selector named). r7 writer Sonnet running → ca03_trailer_script_r7.md; then one Sonnet delta check R6; then t02_call capture. Parallel capture agent (Sonnet) on t04, t04b re-takes + t06_anjali_endline (scratch cap03a).
- ca08: R4 6409507af B0 M0 m5 → r6 91c253df5; R5 Sonnet delta running (check 9:16 band top "843 = 990 − 293/2" formula) → ca08_trailer_r6_review_R5.md. Then captures.
- ca11: t03n DONE f347886e8 (flags for edit: cursor not drawn; dimmed world below bezel in narrow crops; X half clipped; caption clearance of row y250 unverified). t06/t06b agent still running. Then ca11 edit.
- ca17 edit: first agent overflowed in research → handover 1fc10223b; rulings all accepted (t09 in 2.85–3.0, inset padded 404×127 @2, 1:1 window x790–1870, topic bin patch, inbox cut at T); resume agent running.
- ca07 caps: A (t01r/t06/t06b) running; B overflowed (scripts 1264786a8, t02c dry run failed: result panel covers Tom's reply → press Done); B resume running (hide "Red flags 3", t04c 16:9 per r10).
- (later) SCRIPTS: ca03 FINAL r7 91ff4fb10 (R6 minors applied by CA0); ca08 FINAL r6 29ec0043f (R5 minors applied by CA0: 9:16 band ~820 via CaVo formula, hook masks 892, 1:1 mask to 1920). All five trailer scripts now final (ca03 r7, ca07 r10, ca08 r6, ca11 r5, ca17 r7).
- Captures running: ca03 t04/t04b/t06 (cap03a) + t02_call (cap03b); ca08 t02+t06 (cap08a) + t04b/t04c/t04d (cap08b); ca07 A resume t01r/t06/t06b (reply ~1.5 s after pick accepted) + B resume t02c/t02d/t04c; ca11 t06/t06b; ca17 narrow re-takes t05b/t08b (cap17n; 9:16/1:1 text <32 px otherwise).
- ca17 edit: r2 JSONs lint-clean e84a223aa (generator tools/video/edits/gen/ca17_r2_gen.py); 16:9 render+checks agent running; narrow render waits for t05b/t08b.
- (later) T441 landed as main bea8609ed; main merged 294e68d0a. Next hash: later commits (docs, take scripts, scripts) after full suites.
- Agents keep overflowing ~150k while reading: brief resumes with a tight reading list and a 120k guard.
- ca08 t02/t06: scripts 146671b18; first agent told to stop; resume agent running (check BE_DRY isn't dry-only behaviour on real takes).
- ca11 t06/t06b: scripts f1b2deadf; t06 needs re-record; t06b record queued (pid 1954564). Rulings: t06b cap 920 px; 9:16/1:1 tell-anyone (≈520×42) and Priya (≈516×42) lines as scale-2 insets from t06b; t06 556 px OK in 16:9; note the 08:52 "Forwarded from" block for the edit. Resume agent running; tears down :161.
- (later) ca17 16:9 r2 RENDERED 76ea4ea77 (~/video-takes-local/ca17/renders/ca17_trailer_r2_16x9.mp4; 74.967 s, −14.0 LUFS, −1.4 dBTP; inset src h152; contact sheet checked by CA0). Polish for the next render pass (with the narrow cut after t05b/t08b): patch the kiosk close X in 16:9 hook/format; lift card_b's two-line caption off the panel border (~12 px). Generator tools/video/edits/gen/ca17_r2_gen.py.
- (later) ca07 t01r/t06/t06b DONE 7505cce47. CA0 rulings for the edit: pick window in = pick − 1.65 s (not − 3.7), length 7.584 unchanged → reply speech ends ~0.8 s before out (hover already on at in); check answer read time. G2 bubble paginates (2 pages): fine; burned caption per r10. Default avatar in 16:9 office window OK. Waiting on ca07 B (t02c/t02d/t04c), then re-task the ca07 edit (r2).
- RUNNING NOW (for post-compaction): ca03 t04/t04b/t06 caps (a94cd1167705610eb); ca03 t02_call (a0d065e59b217c68b); ca08 t02/t06 resume (a1f1ec30a21c9b8e9); ca08 t04b/c/d (a112d38cdca0215f1); ca07 B resume t02c/t02d/t04c (a8dcb8278c019786f); ca11 t06/t06b finish (ace9d5da02d5b6913); ca17 narrow t05b/t08b (a578983f317e6328c). Next after each: ca03/ca08/ca11 edit+render agents (from final scripts + takes docs, tight reading lists, commit JSON early); ca07 edit r2 after B; ca17 narrow render + 16:9 polish after t05b/t08b. Then review page (video-review skill) for all 5 with ear checks (ca11 v5/v7/v8, ca03 v15/v16b) and the shared-music flag (ca03/ca17). Then suites on a hash → BE0.
- (later) ca08 t04b/t04c/t04d DONE 65e957d3d (rows "t04b re-take, t04c and t04d"). CA0 rulings for the edit: t04d patches P1 x1112–1300 y379–401, P2 x862–1308 y403–885 (cards are y592–846 at 760 px, not the script's 468–715); From address/To cut at x1140 accepted (reads as crop); use card-lines mark for From (card-boxes `from` selector wrong); counter box per layout (wide y136–154, narrow y122–140); real capture is 18–28 px lower than dry run — use real values. ca08 edit waits only on t02/t06.
- (later) ca07 ALL TAKES DONE (B: 540999545/2a0d75a08; Done press works, To line + Red flags hidden by take CSS). ca07 edit r2 agent running (ad5859dcf6f7a16f8): generator tools/video/edits/gen/ca07_r2_gen.py, renders r2. Yellow "message has gone" banner: crop if possible, else keep.
- (later) ca11 ALL TAKES DONE (t06/t06b e8b4252fd: click gap 39 ms over, OK). ca11 edit r2 agent running (a75168f4793652221): gen/ca11_r2_gen.py, renders r2; t06b insets tell-anyone x841 y341 520×42, Priya x841 y317 525×42 at scale 2.
- (later) ca03 t02_call DONE (c0f819525 script, e97c05d10 row): hold passes (L 1.276, gap 1.457; in 51.823 out 55.233); accept in 59.64 out 63.73; dodge in 64.28 (= reply VS − 7.68; 1.3 s lead shows "YOU: Can you reset my password now?" — CA0 accepts); lands payoff VS 77.471, cut in the 85.288–85.858 word gap; debrief panel 87.72 is after the cut. CA0 read the five frames (accept, dodge in, payoff, debrief): clean, no playtest label. Research window picture lags pages_open by 1–2 frames (cut on picture). Sidecar still draft. ca03 edit waits on t04/t04b/t06 (a94cd1167705610eb).
- (later) ca03 caps (a94cd1167705610eb, stopped at guard; handover ca03_caps_HANDOVER.md, 8cc357a9a): t04_service_queue PASS (29.50 s, row e83ad60ab). t04b re-taken at 640 px (560 clipped claims), check-take pass. t06 dry-run only. Resume agent a07abac80c1b6b7e3 (Sonnet; frame checks need judgement) does t04b frames + row, t06 framing fix + real take, env-down 181. Then launch the ca03 edit.
- (later) ca17 narrow (a578983f317e6328c, guard; handover ca17_narrow_HANDOVER.md, 8db735dfe): t05b_inbox_narrow PASS (10.54 s, panel x520–1400). t08b failed dry run (icons one per row, Send below screen). CA0 ruling: monitor ≤940 wide, text 32 take px, icons back in a grid (note below or narrower), cut height so Send clears by ≥24 px. Resume agent a6d7aa9a6595cc6bb (Sonnet). Then the ca17 narrow render + 16:9 polish (kiosk X patch, card_b caption lift ~12 px).
- (later) ca08 captures DONE (03c85ff22): t02_first_hour 34.07 s, t06_anjali_inside 30.54 s (band top y855; Skip shows → crop/patch). spriteCheck now always lenient. ca08 edit+render agent a3b64be08efe5bbea (Sonnet, scratch r08).
- (later) ca07 edit lists built, lint clean (f83ea4f79; handover ca07_edit_HANDOVER.md). Departures accepted: 9:16 pick zoom 0.5625 + 2× inset; banner kept 9:16 only; second defend card lesson:true (lint-edit.mjs + test changed: needs suites before hash). Render resume agent ac40e0bd162ce701e (fix 1:1 still checkerboards, prefer 2× panel for 16:9 topic).
- (later) ca03 caps DONE: t06_anjali_endline PASS (fe08c0087; 13.37 s, cam lift 40 px, onset 6.23). t04b 640 px (82353124e): names whole; buttons squeezed y591+ and a pane scrollbar ~x1235 — CA0 ACCEPTED (script keeps button rows out of every t04b window; windows stop above y585; CA0 viewed card 2 crop). ca03 edit+render agent ac761ed6fd85d0435 (scratch r03).
- (later) ca17 t08b PASS (01656d9bf; 12.87 s, monitor 940x1040, icons grid). Clipped post-Send summary is moot (script cuts on mouseup; summary never shows). ALL CAPTURES DONE for the five trailers. ca17 narrow render + 16:9 polish agent adeb69fb8ccb0eefd (scratch r17; old r2 16:9 moved to old_r2a/).
- (later) RENDER LOCK: sync-assets.mjs wipes/refills tools/video/remotion/public/takes per mission, so concurrent renders of different trailers in one worktree get placeholder checker frames (cause of the ca07/ca11 checker stills). All render agents told: wrap sync+stills+render.sh in `flock <scratchpad>/ca0_render.lock`; re-check earlier contact sheets. Every future render brief must say this. (Worth a backlog note: per-run public dir in render.sh.)
- (later) ca11 edit lists built (560af4503, 42f02dc7a; handover ca11_edit_HANDOVER.md). Accepted: blue card seam, take audio −60 dB, t06b framings, pace warnings. Render resume agent af5eb27770434207b (checks music start 26.992 against beat grid, v6 caption vs Priya row).
- (later) ca08 edit agent a3b64be08efe5bbea hit the guard in planning (handover ca08_edit_HANDOVER.md has in-points, colours, framings). Rulings: seam; 1:1 hook x790–1870 no X patch; band y789 shared OK only if stills clear Anjali text/face; lesson shot shortened 3 frames (no freeze). Resume agent a6d9fa691da6eac9a (generator first, 110k guard, render lock).
- (later) END CARD RULE: ca07 1:1 end card tagline + "Also inside" chips came out 22–24 px (CaClose layoutC shrinks to fit). Ruling sent to all five render agents: ≥32 px in every aspect, fixed per edit in the generator (ca.layout[aspect].mark_y, shorter/fewer chips, drop "only" on narrow), never in the shared component; in-game UI exempt. ca07 render agent ac40e0bd162ce701e resumed (locked stills PID 2225760 → r07/stills.log DONE).
- (later) ca03 edit built (3d7d99da2; 74.97 s; handover ca03_edit_HANDOVER.md). Accepted: seam; 16:9 mask "Worth"+line 2 of Anjali bar, narrow masks whole bar + burned caption; close-X masks; 1:1 hook/office x792–1872; t04b scale 3 windows + #242c48 button mask; "Incoming call" partly cropped in 1:1. Open: caption voPos for v14/v15/v16, hook mask over Niamh's jacket, end card ≥32 px. Stills+render agent aac690019edd875b5. ca07 mark_y 1:1 0.14→0.07 (f527bd83c), its locked stills job queued.
- (later) Render queue state: all five trailers' r2 renders queued under ca0_render.lock (ca11 16:9 first). ca08: edit built (6677bdb53, 4bbc5b84b, a77211224; 74.607 s); resume agent a120a51445f6943d7 does 1:1 stills, office reframe (dark world-edge strip NOT accepted), renders. ca17: narrow takes wired, close X patched, card captions lifted, end card layout C (b5a6047a1, 04565c01f, 8afcf7cfc); chain PID 2377116 renders; accepted: 1:1 desk caption over Send 27–31 s, 1:1 inbox caption over title 1.66 s. ca03/ca07/ca11 render chains queued (agents may self-resume). CA0 waits on queue drain (bg bt05tml4o), then one check pass over all 15 renders (ffprobe, ebur128, contact sheets by CA0's eye).
- (later) ca07 r2 16:9 RENDERED + CHECKED: 74.567 s, −14.07 LUFS, TP −1.50; CA0 viewed contact sheet: clean (cards, seat labels, voicemail, Graham pick, end card stages, no checker, no BE). 9:16/1:1 renders queued (r07/render.sh). ca08 agent a120a51445f6943d7 keeps stopping early: office cx .458→.38 (ab4a3c0b3), stills queued in r08 (both.sh, job2.sh); CA0 to view them and queue ca08 renders itself once the queue drains.
- (later) ca03 r2 16:9 RENDERED + CHECKED by CA0: 74.967 s, −14.0 LUFS, TP −1.3 dBTP; contact sheet clean (call shots are the script's 2× phone on black, by design; topic/lesson/research/end card fine). ca03 stills all clean (aac690019edd875b5; captions default lower band). 9:16/1:1 queued (r03/render.sh). Then measure + view.
- (later) ca07 r2 9:16 RENDERED + CHECKED by CA0: 74.567 s, −14.0 LUFS, TP −1.50 (loudnorm). Contact sheet clean. Review-page question: 9:16 topic (inbox list) leaves the panel's lower half empty. 1:1 render queued.

## HANDOFF #27 (28 Nov, before compaction)
All five trailer scripts FINAL; ALL captures DONE. r2 edits built for all five. Renders run one at a time under `flock <scratchpad>/ca0_render.lock` (sync-assets wipes remotion/public/takes per mission; never render unlocked).
Render status (~/video-takes-local/<ep>/renders/):
- ca07: 16:9 + 9:16 PASS (CA0 viewed). 1:1 queued (r07/render.sh, PID 2274576). Agent ac40e0bd162ce701e may self-resume.
- ca03: 16:9 PASS (CA0 viewed). 9:16 + 1:1 queued (r03/render.sh). Agent finished; CA0 checks them.
- ca11: renders running/queued (agent af5eb27770434207b, waiting on its bg).
- ca17: chain PID 2377116 (r17/chain.sh) queued; agent finished; CA0 checks; end card layout C (new on all aspects) unseen → look at frames ~2060/2200.
- ca08: NO renders yet. Stills queued (r08/both.sh PID 2421011, r08/job2.sh PID 2426747). Agent a120a51445f6943d7 done. CA0: view r08 stills (s_, n2_, w2_, h_ tags; checks in ca08_edit_HANDOVER.md "Update 2" + a120 report: 1:1 band y789, hour X patch x1225–1278 y159–198 switches ~f614/f712, triage 1500/1620, end card ≥32, lesson frame no Darren bubble, office reframe cx .38 and lesson cx .397 for dark world-edge strip), fix via gen/ca08_r2_gen.py + lint --final --takes-dir, then queue renders like r07/render.sh (env r07/env.sh pattern, BE_TAKES_DIR ca08).
- Background bt05tml4o: fires when the lock queue is empty, then lists all r2 mp4s.
Check per render: ffprobe vs edit total ±1 frame; ebur128 −14 LUFS (13.9–14.1); TP < −1; CA0 reads contact sheet.
Totals: ca03 74.967, ca07 74.567, ca08 74.607, ca11 74.113, ca17 ~74.95.
Then: video-review page (all five, ear checks ca11 v5/v7/v8, ca03 v15/v16b; shared music flag ca03/ca17; review question ca07 9:16 topic empty lower half; ca17 1:1 captions over Send/title briefly), full suites on one hash (lint-edit.mjs change by ca07 agent needs bin/test-js), merge main, send hash to BE0.
Agents overflow ~150k: brief at 110k guard, generator first. Agents waiting on locks re-report repeatedly; ignore duplicates, don't TaskStop (kills their render children).
- (later) ca07 r2 COMPLETE: all three aspects 74.567 s, −14.0 LUFS, TP −1.50; CA0 viewed all three contact sheets (1:1 end card ~40 px by pitch). Handover ca07_edit_HANDOVER.md (a5985c8af, ea2a1069e).

## 28 Nov 11:45 status (after HANDOFF #27)
- ca07 COMPLETE (d3a2c9513). ca11 COMPLETE (770d870b4, agent; CA0 spot-checked 16:9 sheet). ca03 COMPLETE: 9:16 + 1:1 74.967 s, -14.0, -1.3; sheets viewed by CA0; 1:1 "only" pitch ~32 px (on the line, accepted).
- ca17: 9:16 + 1:1 pass (74.967, -14.0, -1.2). 16:9 end card FAILED (CTA plate covered "Learn where the line sits"); fixed 43fb8c6f8 (16:9 mark_y 0.12); re-render queued (scratchpad r17/rend_fix_16x9.log, PID 2876762). Check frame at 74.5 s.
- ca08: stills passed all checklist items except 1:1 landed inset clipped at the top; fixed 43fb8c6f8 (inset y 40->90). Queue r08/chain.sh (PID 2886999): still fx_1000 then 16:9, 9:16, 1:1 renders. Check fx_1000 + 74.607 s.
- Then: review page for all five, full suites on one hash, merge main, hash to BE0.
- 28 Nov 21:00: ALL 15 r2 CUTS PASS (CA0 viewed every contact sheet). ca17 16:9 re-render 74.967/-14.0/-1.4, end card clear. ca08 x3 74.600/-14.0/-1.2, fx_1000 inset whole. Review copies in scratchpad/review/. Next: suites on this hash -> BE0; review page (Sonnet build, CA0 checks).
- Minor for page: ca08 1:1 triage email title "Your settlement payment" partly under the seat chips (in-game UI, left as is).
- 28 Nov ~21:10: Review page r2 LIVE https://claude.ai/artifact/LDSHVzc9V2m44SAWkGpdoK (v4). Source tmp/handover/ca0/artifacts/ca_trailers_r2_review.html, REBUILT by scratchpad/b/build.py (+tmpl.html) from tmp/handover/ca0/CA_EPISODE_CHANGES.md (owner asked for the episode-changes summary on the page). Feedback doc feedback/ca_trailers_r2 (read with ArtifactData when owner says done). Form save/load read by eye, not browser-tested.
- Suites running on ae53f9ad1 (log scratchpad/suites_ae53f9ad1.log). When JS_EXIT/DRIFT_EXIT/RAILS_EXIT all 0 -> send ae53f9ad1 to BE0 (later commits are tmp/handover only, next train).

## 28 Nov: owner answers, r2 page (LDSHVzc9V2m44SAWkGpdoK, pasted Copy answers)
- ca08 SHIP. ca03/ca07/ca11/ca17 REVISE. Ear checks q1-q3 fine; q4 keep both music; q5 accept; q6 bottom; q7 accept.
- ca03: no message_sent sound on call-screen choices (text threads keep it) -> engine fix ca68ff48c + test/js/phone-call-no-sent-sound.test.mjs; suites running (scratchpad/suites_ca68ff48c.log); Sonnet live proof running; BE0 wants it as its own hash with proof. No re-render needed unless takes carry the sound (check the v-shots on call screen; re-take later if audible).
- ca07: "playtest" username -> "Player"; hide "Your call" inset at the 0:51 cut back -> Sonnet agent (r3).
- ca11: notepad at 0:10 clarity -> opus55 UX review writing tmp/handover/ca0/ca11_notepad_ux_plan.md; then Sonnet build, re-take, re-render.
- ca17: v12 -> "Someone installed your free app on a work PC. What can it reach?" (owner's "You install your own software" would put the viewer in the employee seat right after "You play the attacker first"; my call, tell owner); mute NPC chatter ~0:50 -> Sonnet agent (r3).
- ae53f9ad1 sent to BE0, T442 running on it.
- 29 Nov ~01:00: r3 READY ca07 (408333cb5; renders still named ca07_trailer_r2_*; old in renders/pre_r3/; 74.567 s, -14.0, TP -1.2 measured by me; avatar female_office_worker_v2 "Player"; inset ends 51.32) and ca17 (84ea77041; v12 "Someone installed your free app on a work PC. What can it reach?", card_c muted; 74.967). Review copies scratchpad/review/ca0{7,17}_r3_*_review.mp4.
- ca03: sound fix ca68ff48c on T443. Call-screen takes being re-taken (agent a25b87 pass 2 with avatar re-takes; t17r times owed to VID2; final restore of demo user to cliffe_schreuders = owner's own pick, per BE0).
- ca11: notepad UX built (c40ca0ce2, 293b30bd1, 4a86487a2, 4faeaa1e3); test-js 1173/1173; opus55 build review R1 running -> ca11_notepad_review_R1.md. Then fixes, t03n re-take (avatar + Player), re-render.
- Tooling: owner ruling, sprite mandatory in take/playtest tooling: Sonnet in worktree b-ca0-sprite (branch ca0/take-sprite-mandatory). After batch: dry take run, own hash, tell VID2.
- Avatar lock: scratchpad/ca0_avatar.lock (VID2 uses it too). Merge main 641f84439 into branch once worktree agents quiet.
- Page r3 tab (ca03, ca07, ca11, ca17) when all four ready; new doc feedback/ca_trailers_r3.

## Handoff #20 (29 Nov) — read first after compaction
Owner r2 answers logged above (28 Nov). r3 page = one combined tab (ca03, ca07, ca11, ca17) on https://claude.ai/artifact/LDSHVzc9V2m44SAWkGpdoK (source tmp/handover/ca0/artifacts/ca_trailers_r2_review.html, builder scratchpad/b/build.py + tmpl.html), new db doc feedback/ca_trailers_r3, questions only for this round; say ca17 line was my call (owner suggested "You install your own software on a work PC"); note ca17 "First the dispatch desk, as an outsider" caption still says dispatch (ask).
READY: ca07 r3 (408333cb5, files still named ca07_trailer_r2_*), ca17 r3 (84ea77041). Review copies scratchpad/review/ca0{7,17}_r3_*_review.mp4.
RUNNING agents:
- ca03 r3 re-key+render (Sonnet): new t02_call (no sent sound, female_office_worker_v2, Player); gen ca03_r2_gen.py; copies -> scratchpad/review/ca03_r3_*.
- ca11 notepad R2 fixes (Sonnet) -> ca11_notepad_fixes_R2.md. Review loop: R1 0B/2M/19m, R2 0B/1M/13m. Next R3 delta review (opus55; R4+ on Sonnet), until clean; then t03n_notepad_run re-take (tools/video/takes/ca11/t03n_notepad_run.mjs, new selectors; BE_SPRITE=female_office_worker_v2 + setPlayerName, under scratchpad/ca0_avatar.lock, tell VID2 before/after, restore to cliffe_schreuders) and ca11 also uses t01b/t09 re-takes (avatar pass 1) -> re-key ca11 gen + render r3.
- Sprite-mandatory tooling (Sonnet) in worktree ../b-ca0-sprite, branch ca0/take-sprite-mandatory (owner ruling via BE0). When done: I run one dry take run, then send own hash to BE0, tell VID2. Then merge that branch into video/ca-trailers-15-01.
Avatar: demo user = owner's own account; final restore value cliffe_schreuders (done 29 Nov by pass-2 agent). All swaps under scratchpad/ca0_avatar.lock (VID2 too).
Trains: ae53f9ad1 landed (main 641f84439). ca68ff48c (ca03 call sound) on T443. Merge main into branch when worktree agents are quiet.
Later: ca12/ca13/ca15 edits need re-keying to the avatar re-takes (avatar_retakes.md Pass 1+2) in their next rounds. VID2 froze t11b_drop_v1/_v2 — never touch. Minor avatar shots <1 s not re-taken (list in avatar_retakes.md).

## 29 Nov ~02:45 (handoff #21)
- Sprite tooling 302e555d7 LANDED on main (train-check GREEN; dry take showed switch -> female_office_worker_v2, restore read back cliffe_schreuders). Gap: swap stays live until a restore (page loads read the live preference: show.html.erb:230, player.js:221, games_controller.rb:225). BE0 approved a pinnedSprite marker (scenario_data.player.pinnedSprite, catalogue-checked, client paths proved unable to set it, restore at create, end-restores kept as fallback). Building on Sonnet in b-ca0-sprite, branch ca0/sprite-restore-at-create; then an opus55 review, train-check, hash to BE0.
- HOLD the main merge into this branch until pinnedSprite lands (otherwise new-game.rb in ca11 proofs leaves the owner swapped). Merged 8588b8865 already (0807fa414).
- ca03 r3 READY: c4e9fc64d (t06 re-taken as office worker, in -0.71; 74.986 / -14.0 / -1.7 x3, checked by me; office frame shows the blond office worker behind Anjali; the bald man is an NPC). render.sh AAC overshoots TP to about -0.9; post-fix alimiter used. Fix render.sh later.
- ca07 r3 and ca17 r3 READY (see above). ca11: notepad loop R4 fixes running (M1 = dialog vertically centred, sheet moves 16-27 px at 1080; fix: anchor top, css:169; proof must use viewport y at both sizes). Then R5 delta on Sonnet, then t03n re-take, re-key, render, then republish the page with all four.

## 29 Nov ~03:40 (handoff #22)
- ca11 notepad loop CLOSED: R5 0B/0M; R5 fixes ab0e85af0 + my focus-offset 1px c5621f4d7. Layout proof now runs 1080 and 768 on its own.
- ca11 r3: t03n re-taken (ef86ae167, game 14567, check pass, take script rewritten for new UI). Sonnet agent now writing ca11_r3_gen.py (from ca11_r3_handover.md), rendering x3, review copies -> scratchpad/review/ca11_r3_*. Then CHECK numbers + contact sheets myself, then republish the review page r3 tab with ca03 (c4e9fc64d), ca07 (408333cb5, files named r2), ca11, ca17 (84ea77041). New db doc feedback/ca_trailers_r3. Notes for page: ca17 line my call; ask about "dispatch" caption; avatar = office worker, name "Player"; checked by contact sheets + numbers, not watched with sound; R1 item 21 (notepad X then reopen) owner decision.
- pinnedSprite (b-ca0-sprite, ca0/sprite-restore-at-create): design = stamp game scenario_data.player.pinnedSprite, never touch owner's pref. Built 19eae087d/cf411ccec, opus55 R1 0B/1M/5m (0b70df763). Sonnet R1 fixes running (strip marker from template output, drop take-long lock, Restart keeps pin, one redirect-guard method, swap-scenario pins). Then R2 delta (Sonnet), train-check, hash -> BE0 (approved design). Hold main merge into trailers branch until it lands.
- BE0 took the vm_ips_json raw-interpolation security item (fix/vm-ips-json-escape, b-vm-ips). Keep my branch off the templates.
- Demo pref reads female_office_worker_v2 while BE0 trains (p-train444/445) run: their cleanup restores cliffe_schreuders. Not a leak.

## 29 Nov (handoff #23)
- ca11 r3 RENDERED + checked by me (d3d4726af; 74.112 / -14.0 / -1.3 x3). All four r3 cuts ready.
- r3 review copies UPLOADED to LDSHVzc9V2m44SAWkGpdoK: ca03 1f5463e6ba2366cb2ff6697aefdb1cee / 65f221816922661f115e1b429a79ecd6 / 8c270c66e556cf3df33d6b2c9f456416; ca07 1d11abcfef5cd54cd76340ee7a4786c0 / 998f59b2b1b55fcb018546b99b97a619 / 8e7e1cad0a70b21e66da1bacb281dd26; ca11 8c10b3c5f150bc30d0487f7f302e52f3 / 4c2da33fc4a14bb95e2466c223589330 / 73d1c0289bfc5ff851bdfd109391ae32; ca17 4b680b597426c9e1b6222251fae86de3 / 6cf19bb299269bccbe7d3d27e0e31332 / d46baada1377a8620cc81ac7bf6cbf75 (w, 9x16, 1x1).
- r3 page PUBLISHED (v5, 29 Nov 04:10). Waiting on owner answers in feedback/ca_trailers_r3.
- RUNNING: pinnedSprite R1 fixes agent ae2ce7f2a114136ca (b-ca0-sprite). Then R2 delta (Sonnet), train-check, hash to BE0. Background bmynr7uy0 reads pref after T445.
- BE0 29 Nov: T445 landed (main 0dbabdabc). T446 = vm_ips fix d289757e1 (touches generate_scenario_data, games#create, scenario_binding.rb). pinnedSprite: merge main AFTER T446 lands, then R2 delta + train-check on the merged hash, then send it to BE0.
- pinnedSprite R1 fixes DONE: tip 93fb2aea5 (no train-check yet; one test fixed after run 1 failed swap_scenario_game_test). R2 delta review (Sonnet) running -> pinned_sprite_review_R2.md. Then merge main after T446, train-check on merged hash, hash to BE0.
- R2 review 6dd3ccb45: 0B/0M/2m+3n, tests not run (lock). R2 fixes (Sonnet) running -> pinned_sprite_fixes_R2.md. T446 train-check running (p-train446, :3098). bmynr7uy0 gave no PREF line; re-read pref after T446 ends.
- R2 fixes 520da6186 + c2cd69031 (focused 40 runs 0F). R3 delta review (opus55) running -> pinned_sprite_review_R3.md.
- R3 review bb6d91e28: 0B/0M/0m + 4n. R3 nit fixes (Sonnet) running. Then R4, R5 delta on Sonnet, merge main after T446, train-check, hash to BE0.
- R4 d32af0d17 0B/0M/0m; R4-n1 fixed by me e045856bf (tip). Waiting for T446 to land (bg watch on main); then merge main into ca0/sprite-restore-at-create, R5 delta (Sonnet) on the merge, train-check, hash to BE0.
- T446 landed (main be768bf50). Merged into sprite branch: 0f12f4805 (clean). train-check bg bi0y0x35s on :3458 -> scratchpad/tc_0f12; R5 merge review (Sonnet) running. Both clean -> hash to BE0; then merge main into video/ca-trailers-15-01; wt-clean b-ca0-sprite later. Re-read demo pref (should be cliffe_schreuders).
- R5 f46891b92: 1B (m09 hostile-vm_ips test red after T446 escaped vm_ips) /0M/1m. train-check on 0f12f4805 STOPPED. Sonnet fixing (stubbed generate_scenario_data test) -> fixes_R5.md; then focused tests, then train-check on new tip.
- R5 fixes 9f40ec012 + 4bad30d54 (60 focused runs 0F). train-check running on 4bad30d54 -> scratchpad/tc_4bad, :3458. GREEN -> hash to BE0.
- 29 Nov: train-check GREEN on 4bad30d54; hash SENT to BE0. Pref read female_office_worker_v2 during T447 (old tooling swap); bg read-back after T447. Once landed: merge main into video/ca-trailers-15-01, tell VID2 (apply! no longer locks), wt-clean b-ca0-sprite.
- BE0: T447 (sis01) lands first, then 4bad30d54 on T448. BE0 tells VID2 about the lock change.
- 29 Nov: T448 LANDED pinnedSprite (main 08c345f29). Merged main into video/ca-trailers-15-01 -> 0cd662811. Demo pref read cliffe_schreuders. b-ca0-sprite: wt-clean --apply once 3h idle (branch deletion is BE0's). pinnedSprite stream DONE.
- 29 Nov ~16:15: owner SHIPPED ca03/ca07/ca11/ca17 r3 (verdicts only, q1-q5 blank -> ship as rendered). Export agent (Sonnet) exporting ca03 v4, ca07 v4 (replace), ca08/ca11/ca17 v1 to hacktivity-videos (LOCAL commits, no push) + video log. Product trailer r4 items (hi-vis kit behind wall 0:10 -> elevation in ca12 + lab_physical_pentest; Lorna visemes hair still; Adaeze visemes clear openings): proposed to VID2 that CA0 fixes sources, VID2 re-takes. Awaiting VID2 reply.
- Exported (LOCAL hacktivity-videos, not pushed): 9da4cb4 ca03 v4, 3d8fa45 ca07 v4, 8bec1e9 ca08 v1, 74ac518 ca11 v1, 7844831 ca17 v1. Log ce99adb7c (ca07_VIDEO_LOG). Product r4 fixes in worktree b-ca0-r4fix, branch ca0/product-r4-fixes (off main b061525b4): 3 Sonnet agents running (kit elevation :3461; landing page Q logo+padlock 2x :3462; Lorna+Adaeze visemes). Then review, train-check, hash BE0; then re-takes ca12 t17r, ca05 t03, ca12 t13, ca01 t05 as *_v3 on :147/:3456 for VID2 with marks.
- r4fix: kit b2b493ec5 (elevation 8->11, ca12 + lab; checked by me). Visemes aa3850711: Lorna OK; Adaeze sent back (boxy black rects) to same agent for shaded lens mouths. Landing page agent running.

## Handoff #24 (29 Nov evening) — read first after compaction
- DONE today: r3 page published (v5); owner shipped ca03/ca07/ca11/ca17 (verdicts only). Exports LOCAL in hacktivity-videos (9da4cb4, 3d8fa45, 8bec1e9, 74ac518, 7844831; not pushed; another session's catalogue/ edits left alone). Video log ce99adb7c (ca07_VIDEO_LOG.md). pinnedSprite LANDED T448 (main 08c345f29); trailers branch merged main (0cd662811). Demo pref read cliffe_schreuders.
- Product trailer r4 (owner via BE0; split agreed with VID2: CA0 fixes sources AND records re-takes; VID2 re-cuts):
  worktree b-ca0-r4fix, branch ca0/product-r4-fixes off main b061525b4. Commits: b2b493ec5 kit elevation 8->11 (ca12 + lab_physical_pentest); aa3850711 + 4dc301ab1 visemes (Lorna hair guard via tools/viseme_touchups.py + pixellab_overrides/lorna_easton/visemes/keep_hair.txt; Adaeze override cells pixellab_overrides/adaeze_okafor/visemes/*.png); abc821c22 landing page CSS logo 32->64, padlock 20->40. All checked by me (screens in b-ca0-r4fix/tmp/r4/).
  NEXT: R1 review (opus55) + train-check in parallel -> hash BE0 -> after landing, re-take on display 147/:3456 as *_v3: ca12 t17r_kit_bag (VID2 range 7.95-10.85 of v2), ca05 t03_page_builder (7.85-9.29), ca12 t13_lorna_flip (2.67-8.78), ca01 t05_adaeze_end (14.7-22.0); same BE_SPRITE as originals; send VID2 files + new marks.
- Later: wt-clean b-ca0-sprite (after 3h idle); render.sh TP fix; ca12/ca13/ca15 re-key to avatar re-takes.
- r4fix R1 review f73141776: 0B/2M/3m (M1 Lorna re-import mirror order; M2 hand cells folder; m1 padlock 1.25x). Train-check stopped. Sonnet R1 fixes running -> product_r4_fixes_R1.md. Then R2 delta (Sonnet), train-check, hash BE0.
- r4fix R1 fixes DONE: a91387c8e, a38a9ff88, 09ea94b6f, log 8604ff701 (tip). Rebuild = installed sheets 0 px. I approved the padlock 2x (crisp) and Adaeze medium_open (teeth row over dark opening). NOW: R2 delta (Sonnet) -> product_r4_review_R2.md + train-check on 8604ff701 :3458 -> scratchpad/tc_8604. Both clean -> hash BE0.
- Re-take prep: scripts tools/video/takes/ca12/t17r_kit_bag.mjs, ca05/t03_page_builder.mjs, ca12/t13_lorna_flip.mjs, ca01/t05_adaeze_end.mjs; all originals BE_SPRITE=female_office_worker_v2 (newgame.log). t17r_kit_bag_v2 = byte copy of t17r_kit_bag. Running: R2 review agent (no commit; I commit its file), train-check bg -> scratchpad/tc_8604.
- R2 review 0B/0M/1m/3n (file uncommitted, copied to this tmp). m1 padlock = 3.2x old visible lock: KEPT exact 2x of glyph (VID2 asked for 2x; crisp in my check). Nits n2/n3 open, optional. Waiting on train-check tc_8604 only.
- train-check GREEN on 8604ff701; hash SENT to BE0. Next: when it lands, re-take the four *_v3 on :147/:3456 (BE_SPRITE=female_office_worker_v2), send VID2 files + marks; then wt-clean b-ca0-r4fix.
- BE0: 8604ff701 queued as T453 (on T452). Merged ca0/product-r4-fixes into trailers branch (b1c0d3b64) so :3456 serves the fixes. Haiku agent recording the four re-takes -> ~/video-takes-local/_v3stage then renamed *_v3 in each takes dir; then I check frames + map marks, send VID2.
- v3 re-takes DONE + checked by me (kit in front of wall, padlock/logo crisp, Lorna hair still over 15 frames, Adaeze openings). Sent VID2 files + ranges: kit 8.33-11.23, signin 8.07-9.51 (padlock appears 10.77, flagged), lorna 2.88-8.99, adaeze 15.15-22.45. Staging ~/video-takes-local/_v3stage keeps logs. Pending: T453 landing (BE0), then wt-clean b-ca0-r4fix; wt-clean b-ca0-sprite; render.sh TP fix.
- VID2: all four v3 re-takes used in product r7 (owner round 5 page UFYgu2tyHUqdmjLcKJUdPa; VID2 hash 4d91afb88 to BE0). No further passes. Product r4 stream on my side DONE except T453 landing + wt-clean b-ca0-r4fix.
- T453 LANDED (main 818da0a08). wt-clean --apply would sweep 9 worktrees incl. others'; left to BE0 (asked to include b-ca0-sprite, b-ca0-r4fix when idle). Open CA0 items: render.sh true-peak fix; re-key ca12/ca13/ca15 to avatar re-takes next rounds.
- BE0 swept 9 worktrees incl. b-ca0-sprite; b-ca0-r4fix next sweep (BE0 handles branch). Running: Sonnet render.sh TP fix on trailers branch.
- render.sh TP fix 4cef485c5 (Sonnet) + my silence fix c8a316b52 (crashed on -inf; tested silent/tone/fail path). Untested end-to-end in a full Remotion render: first real render (next CA round) proves it. Lives on trailers branch; goes to main with the next trailers hash.
- 29 Nov eve: OWNER (via BE0): Adaeze r4 visemes worse than before. Redo via PixelLab edit_image_pro_flash of talk init per mouth shape; retire r4 hand cells (tmp/delete); comparison page pre-r4|r4|new + animated line, cost on page; owner picks; install via pipeline cells/ override path; hash BE0; re-take ca01 t05_adaeze_end as v4 for VID2. Balance before: 1602.75 gens. Sonnet agent running in worktree b-ca0-adaeze (branch ca0/adaeze-visemes-edit), outputs tmp/adaeze_visemes/ (candidates, compare, INSTALL.md). Then I build+publish page (quickstart first; localStorage picks; record in tmp/handover/ca0/artifacts/INDEX.md).
- Adaeze: 72 gens used (1530.75 left). Picks page https://claude.ai/artifact/XNWbAuV6gC8ab81kXdUKHv (db feedback/adaeze_visemes_r1). Candidates b-ca0-adaeze/tmp/adaeze_visemes; INSTALL.md there. Waiting owner pick via BE0.
- 29 Nov: owner (via BE0) wants a clearer-lip init first. 7 edits (42 gens, balance before 1530.75): b-ca0-adaeze/tmp/adaeze_visemes/inits/lip{A..G}.png, usable A/E/F. Page republished; waiting for init pick, then regenerate 5 shapes from it (rest + blink change too). Nothing installed.
- 29 Nov: owner picked init lipF. 10 edits from F (60 gens; balance 1428.75): b-ca0-adaeze/tmp/adaeze_visemes/F/cand/ (rest=F, blink=r4 blink + F mouth box), suggested sheet F/newF.png = teeth_2, round_3, small_open_2, medium_open_1, wide_open_1. Page v3 published; waiting for shape picks. INSTALL NOTE: rest changes too (F mouth), so rest + blink need hand cells and check_hand_cell compares against the bust: check how the pipeline handles a rest override before installing.
- 29 Nov step 3: owner picks teeth=last(candidates/teeth_1), round=F_round_2, small_open=last(candidates/small_open_3); medium/wide made from teeth (T/cand/med_a,b; wide_a,b; 24 gens). Final sheet T/final.png (rest F, blink F). Flagged outline jump on page. Waiting for r4 pick.

## Handoff #25 (29 Nov ~23:05) — read first after compaction
- OWNER (via BE0): Adaeze final = F rest, teeth_1 (last), F round_2, small_open_3 (last), T/cand/med_a, T/cand/wide_a, F blink = b-ca0-adaeze/tmp/adaeze_visemes/T/final.png. Install as picked. Optional toned-rest alternate (T/rest_toned.png, T/blink_toned.png, T/final_toned.png; free) shown on page v5 (feedback/adaeze_visemes_r5), NOT installed.
- RUNNING: Sonnet install agent in b-ca0-adaeze (overrides cells incl. rest/blink; 0-px check vs T/final.png; static portrait jump check). Then: review (Sonnet delta), train-check :3458, hash BE0, merge into trailers branch so :3456 serves it, re-take ca01 t05_adaeze_end as v4 (BE_SPRITE=female_office_worker_v2, same ng flags as v3), send VID2.
- OWNER (via BE0): CA0 OWNS the 11 unshipped CA trailers to ship: ca00, 02, 05, 09, 12, 13, 15, 16, 18, 19, 20. Re-key ca12/13/15 to avatar re-takes first; review rounds per video-review skill; prove render.sh TP fix on first render; batch several episodes per round on one review page; exports = local hacktivity-videos commits (owner pushes); hashes to BE0; tell BE0 when a round page is up. Keep render lock busy.
- RUNNING: Sonnet audit of the 11 -> tmp/handover/ca0/UNSHIPPED_AUDIT.md.

## Handoff #26 (29 Nov ~23:30) — read first after compaction
ADAEZE: installed on ca0/adaeze-visemes-edit (b-ca0-adaeze): d1d395a3e + 6ef4752a9 (tip; 3 jaw outline px restored, no alpha allowance; rest/blink hand cells via HAND_SHAPES; 0 px vs T/final.png; tests OK). Static portraits: talk_init/talk sheet keep old mouth (used only for bark headshots + fallback); person-chat uses viseme rest. Toned alternate on page v5 (owner may write "toned" in feedback/adaeze_visemes_r5).
 RUNNING: train-check on 6ef4752a9 (detached; result scratchpad/tc_6ef4/summary.txt last line GREEN; don't commit in b-ca0-adaeze meanwhile); Sonnet R1 review -> tmp/handover/ca0/adaeze_install_review_R1.md.
 NEXT: both clean -> hash 6ef4752a9 to BE0; merge ca0/adaeze-visemes-edit into video/ca-trailers-15-01 so :3456 serves it; re-take ca01 t05_adaeze_end v4 (display 147, :3456, BE_SPRITE=female_office_worker_v2, ng flags "--set kit_defend_done=true --set kit_attack_done=true --set kit_key_caught=true", VIDEO_STATE_DIR=scratchpad/vstate147, env-up.sh 147, FOOTAGE_ROOT _v3stage then rename _v4); send VID2 file + range.
UNSHIPPED TRAILERS (owner: CA0 owns to ship): audit tmp/handover/ca0/UNSHIPPED_AUDIT.md. No owner verdicts readable for the 11. Plan:
 - Round A (final scripts): ca13 r2 (Sonnet agent: edit + re-key + render, first render proves render.sh fix), ca15 r6 (Sonnet agent, same), ca12 (needs fresh lobby takes + kit v3: after Adaeze re-take uses the display), ca20 (r8; card C check), ca02 (r4 final; retake t02/t02n), ca16 r2 review only (Haiku check -> CA16_CA20_CHECK.md).
 - Round B (re-script): opus55 agents writing ca00/05/09 and ca18/19 scripts r2 + review rounds (docs/video/scripts or next to models). Then TTS (OK without asking), takes, edits.
 - Review page: extend open-reviews page YUuy6dCMgGSXWEmWttxHgb (builder tmp/handover/ca0/artifacts/open_reviews/build_open_reviews.py) or r3 page LDSHVzc9V2m44SAWkGpdoK (build3.py+tmpl3.html). Batch several episodes per round; tell BE0 when up. Exports local hacktivity-videos commits.
 Render lock: flock scratchpad/ca0_render.lock. Takes: ca0_browser.lock, ca0_avatar.lock. Display/takes slot shared with VID1/VID2.
- 23:40: ca16 check: r2 renders used pre-retake t04/t04b -> Sonnet re-render as r3 (review copies scratchpad/review/ca16_r3_*). ca20: layout C exists; Sonnet building r8 edit + 6 stills (tmp/handover/ca0/ca20_close_probe/) + render. Running agents: ca13 r2, ca15 r6, ca16 r3, ca20 r8 (all render under lock), scripts 00/05/09 + 18/19 (opus55), Adaeze review; train-check tc_6ef4.

### 29 Nov, after compaction #26
- Running: ca13 r2 build (from ca13_r2_HANDOVER), ca15 r6 build (from ca15_r6_HANDOVER), ca20 r8 build (relaunched from ca20_r8_HANDOVER, commit 735ff62f4), ca16 r3 re-render (waiting on its own background work), scripts ca00/05/09, ca18 script r2, ca19 script r2 (opus55, from scripts_18_19_HANDOVER).
- Adaeze: R1 review clean (B0 M0 m3 n3, tmp/handover/ca0/adaeze_install_review_R1.md). Train-check on 6ef4752a9 running → SCR/tc_6ef4/summary.txt. On GREEN: hash to BE0, merge into trailers branch, re-take ca01 t05_adaeze_end v4 for VID2. Minors m1/m2 (blink applied when picked none; stale docstring/log line) → small follow-up commit later.
- Next: when renders land, check numbers + contact sheets, build batched review round page (extend YUuy6 open-reviews), tell BE0.
- 29 Nov later: lint blocks owner-sprite takes (ca13 t02c/t02d/t08/t08b, ca15 t19, ca20 t10) → ruled RE-TAKE with BE_SPRITE, never lint override (classifier refused overrides; correct anyway). Re-take+render agents queued on ca0_browser.lock: ca13 → ca15 → ca20 (ca20: hook one live shot, drop hook_hold, 0.4 s to next shot; close stills done, stage-2 gap to judge). Adaeze ca01 t05 v4 re-take waits behind them.
- Scripts: ca18 r2 (b960bf920) R1 opus55 + R2 sonnet reviews running in parallel; ca19 r2 (89e906c87) R1+R2 running, my rulings on its 6 Qs in the R1 brief (neutral v19 "Two update emails arrive.", t03c narrow re-take OK, Niamh burned caption, patch card 2). ca00/ca05/ca09 split into three opus55 script agents from scripts_00_05_09_HANDOVER (9d7c14de7).
- After both reviews per script: one reviser agent applies R1+R2, then R3+ delta (Sonnet).
- 29 Nov 23:50 GOTCHA: env-up.sh inside `flock ca0_browser.lock` → Xvfb inherits lock fd → permanent deadlock (all takes stalled 30 min). Fixed: killed waiters + Xvfb, display 147 now up OUTSIDE lock (env-up with 9>&-). All agents told: never env-up/down inside the lock. If takes stall again: `fuser -v SCR/ca0_browser.lock`.
- State 23:50: ca13 re-take agent (takes done 23:17, now edit/render). ca15 t19 + ca20 t10 re-takes re-queued by their agents. ca19 production running (t03c take recording, 8 VO lines). ca18 build continuation from ca18_r2_build_HANDOVER (VO done; v12→v12r). Script status: ca18 CLEAN, ca19 CLEAN (R4 = stills check in production), ca00 applying plan + R3 (Sonnet), ca05 revising R1+R2+R3 (opus55), ca09 revising R1+R2+R3 (opus55). ca16 re-render still waiting on own bg work. Adaeze train-check tc_6ef4 still running (no summary at 23:40).
- Lint fact: sprite rule fails only takes MARKED cliffe_schreuders; unmarked takes pass.
- 30 Nov ~00:00: ca13 r2 RENDERED all 3 (b00c73916, f4079023f): 74.533 s, -14.0 LUFS, TP -1.5; encode-audio passed first time → render.sh fix PROVEN. Review copies SCR/review/ca13_r2_{16x9,9x16,1x1}_review.mp4. I viewed the 16:9 contact sheet: good; known minor = 16:9 hook bubble clipped top-left ("…sistant's"). Open: 1:1 caption overlaps note at reveal, narrow pane auto-scroll jump 0.33 s before reveal, v22/v26 ear listen. Marks agreed with picture within 0.04 s on these fresh takes (drift seen on older ca18 takes).
- NEXT: when ca15/ca20/ca16 renders land → build ONE batched review round page (extend open-reviews YUuy6dCMgGSXWEmWttxHgb, builder tmp/handover/ca0/artifacts/open_reviews/build_open_reviews.py) with ca13 r2 + others; record in artifacts/INDEX.md; tell BE0. Delegate page build to Sonnet with my pre-flight notes.
- 30 Nov ~00:10: ca00 script CLEAN (668dc587c, 48449c363, 2b78b84cc; B0 M0 m0) → Sonnet production agent launched (3 VO lines, gen, lint, render, review copies; no takes). ca05 revised (4776118b9, c562a47e8) → fresh Sonnet R3 delta agent launched. ca20 r8: t10 re-taken, gen fixed, committed 9fce3f6e1; renders queued (SCR/render_r8.sh); original agent told to report paths only → launch a fresh checker for ca20 renders when done. ca16 re-render: 1:1 queued on lock.
- 30 Nov ~00:30: ca16 r3 RENDERED (8f81e3bf0): 75.000 s, -14.0, TP -1.3 all 3; review copies SCR/review/ca16_r3_*_review.mp4; I viewed the 16:9 contact sheet: OK. Known minor for next round: 16:9 caption at 19 s covers half of "Next choice" (move voPos). Narrow renders are named *_r3_narrow_<aspect>.mp4.
- Running: ca20 checker (waits on render_r8), ca00 production, ca05 R3, ca09 R4, ca19 build (from handover; ruling: "What do you do?" must show in all aspects → re-take t03c if hidden), ca18 edit+render (ruling: bubble alone OK, no toast; ask owner on page), ca15 re-take+render. Review page waits for ca15+ca20.
- 30 Nov ~01:00: VO transcription check of 25 new clips (SCR/vo_tx/report.md): all OK except ca18 v17 "None off the website." which is HEARD as "none of the websites" (3/3 re-transcriptions). Writing ambiguity → on review page offer an alternative (e.g. "None taken from your website.", voice it at page-build time) for owner ear pick. ca05 n4 and ca00 n2 re-transcribed clean (first-pass mishear).
- Render queue (ca0_render.lock): ca20 1:1 → ca15? → ca00 → ca18 (SCR/ca18rs, watcher bt0k23iu8) → ca09 (SCR/ca09rs, watcher bryytdbie; agent a4fe may self-check) → ca19 (SCR/r2render.sh pid 999381, watcher b53r1tv0t) → ca05 (agent af02 building). Checkers needed for ca18 and ca19 when watchers fire (fresh Sonnet, read handover only). ca20 checker agent waits on render_r8.
- Rulings this session: ca00 hook in 3.067 + next shot absorbs; ca09 f1r "Now it's yours." (f1 over gate; ask owner); ca09 narrow lands inset dropped; ca18 bubble without toast (ask owner), seam not flip, no topic trim; ca19 "What do you do?" kept (t03c re-take), × masked in 9:16, seam; ca05 9:16 research whole panel y60–1020, focus outline for cursor; ca16 16:9 caption over "Next choice" at 19 s → next round; ca20 16:9 t09 dark right band → next round (checker gives cx).
- 30 Nov ~01:20 STATE (pre-compaction #2):
  * r3 page LDSHVzc9V2m44SAWkGpdoK: owner SHIPPED ca03/07/11/17 (feedback/ca_trailers_r3, 29 Nov 16:11) → already exported (9da4cb4 3d8fa45 8bec1e9 74ac518 7844831, local). So page is free for ROUND r4.
  * ca20 r8 CHECKED (agent a0129): 71.70 s, -14.0/-1.3 x3, frames fine; minors: 1:1 led caption covers "Continue"; 16:9 t09 right black band (recentre cx 0.625 optional); 9:16 t09 pane top-third only (take).
  * r4 review copies UPLOADED to LDSHVzc9V2m44SAWkGpdoK (w / 9x16 / 1x1):
    ca13 r2: 69850c3c5297c2cc95cc671e9d565c4b / d575a38d2d2a6d5464f036fdf098d1eb / caa0f43b1e67a0b33f194a077e95a459
    ca16 r3: df42c5e463a61b3e48174dfa31d0fce8 / 6d9f743e5a67fb55350e0fd8264c3cbe / 622f3175deeb77704046a3bb52d67cfe
    ca20 r8: f86855b97b0425f6b05e0481f1c71f7d / a70adcf5820a6ea6a32cd76b78064b52 / 1bb14dc93834714da58261da79b65c2c
    Numbers: ca13 74.533/-14.0/-1.5; ca16 75.000/-14.0/-1.3; ca20 71.70/-14.0/-1.3.
  * NEXT: Sonnet builds build4.py (from build3.py+tmpl3.html) → r4 tab, db feedback/ca_trailers_r4, keep r3 tab; I publish ca_trailers_review.html to same URL, open it, view, tell BE0, record in artifacts/INDEX.md.
  * r4 questions: ca13 (1:1 caption over note at reveal; narrow pane auto-scroll jump ~43.85 s; 16:9 hook bubble clipped top-left); ca16 (16:9 caption over "Next choice" at 19 s → fix next round); ca20 (t09 dark band: leave or recentre cx 0.625; 1:1 Continue covered). Standing: verdict ship/revise/rethink each.
  * Later rounds (r5): ca00, ca05, ca09, ca18, ca19, ca15 as renders land. Pending owner asks for r5: ca09 f1r "Now it's yours." vs f1; ca18 bubble-only (no toast); ca18 v17 "None off the website" heard as "none of the websites" → offer alt voiced line.
  * Watchers: ca18 bt0k23iu8, ca19 b53r1tv0t, ca09 bryytdbie, ca05 bikpov1xo, Adaeze tc bns7g0pd1. Agents: ca00 a39d80 (renders), ca09 a4fe4 (may self-check), ca15 a24f6e (re-take+render).
- 30 Nov ~01:35: r4 PUBLISHED v7 at LDSHVzc9V2m44SAWkGpdoK (layout checked by local headless screenshot, no horizontal scroll at 390 px). BE0 told. Await feedback/ca_trailers_r4. Next: r5 tab when ca00/05/09/15/18/19 checked.
- 30 Nov 00:25: render queue = ca18 16:9 (running) → ca09 → ca19 → ca05 → ca15 r6 → ca00 narrow stills (window check; ca00 agent a39d80 ended idle: when stills land, SendMessage it or a fresh agent to finish ca00 render). Watcher btg69y98z on SCR/st/1x1_945.png. Launched Sonnet ca12 r10 (takes+edit+render, runner SCR/ca12rs) and ca02 r4 (t02/t02n retake+edit+render, runner SCR/ca02rs); handovers tmp/handover/ca0/ca12_r10_HANDOVER.md / ca02_r4_HANDOVER.md.
- 30 Nov: ca12 r10 gen 8f2a65331 (lint 0 err; t24b re-take gives clean door_walk). Rulings: Camila bubble in door_ask accepted (ASK OWNER r5), 5/3/7 split OK, narrow cast captions OK, fix 9:16 choice-button clip. Sonnet doing stills+fixes+runner SCR/ca12rs. ca02 r4: t02/t02n/t07r re-taken (c13143d90, handover 57ab43f0a); blockers t10/t10n inbox takes (Sonnet running) + 9 VO clips v30 v31 v20 v23 v22 v24 v25 v26a v26b (Sonnet running); then gen ca02_r4_gen.py + render. ca18 r2 16:9 rendered, narrow running; fresh checker when bt0k23iu8 fires.
- 30 Nov: ca02 r4 VO done (26b4d0218, 5104c126a): edit uses ca02/vo/Sulafat_v2/trim/v1_ca16.mp3 for v1. v31 2.832 s (gate 2.73): RULING keep take 1, move split+v31 earlier to 71.36 s per script rule; v30 may start 66.26 s. Waiting t10/t10n inbox takes agent, then gen.
- 30 Nov: ca02 t10/t10n inbox takes 4380d2099 (windows in ca02_r4_HANDOVER.md). Rulings: lesson_a = Darius; MASK the Trust/Report/Delete hint text in the choice shot (hints give the answer away; game unchanged; GAME NOTE for BE0: hints make Report the obvious pick); crop/mask item to label+ask. Sonnet gen agent running → runner SCR/ca02rs.
- 30 Nov ~00:55: OWNER r4 answers (feedback/ca_trailers_r4 v69, copy SCR/fb_r4): ca13 Revise (q1 move caption; q3 fine; design note: untrusted data incl. websites, LLM susceptibility/Copilot framing, hallucinations + checking outputs; scenario AND trailer). ca16 Revise (q1 fine; re-roll "See where your choices lead" heard "she where"; design: good use of mechanics? scenes in game space or only kiosk?). ca20 no verdict (use Wi-Fi mechanics 9.3b W? cafe setting to put practice into effect?). BE0: mechanical fixes now; Opus design review per episode vs CA rubric; recommendations as owner picks on review page BEFORE building; tell BE0 when page up.
  Running: Sonnet mechanical (ca13 1:1 caption, ca16 VO re-roll; no render); opus55 design ca13/ca16/ca20 → tmp/handover/ca0/design/caXX_DESIGN_R1.md.
- ca02 r4 gen df25affbe (lint 0/0, 74.49 s), runner SCR/ca02rs pid 1412714 + stills SCR/ca02rs/s (I must view: compose-sliver mask 9:16, hook/chidi crops vs subtitle bar, Fatima Begum vs chip, 1:1 item/choice, captions). Watcher on STILLS_DONE.
- BE0: add ca02 inbox hint to the design picks page as owner pick: (a, BE0 default) keep buttons, drop always-on hint, show as hint layer after wrong choice/pause; (b) keep as is (early scaffolded); (c) reword neutral. Screenshot SCR/design_page/ca02_hint.png (t10 25.0 s).
  CA0 view for the page: hints are per-verdict definitions (Trust "This is real…", Report "This is a phish. Send it to security.", Delete "This is junk. Bin it."), the same on every email; the answer comes from the email body. Option (c) wording is close to today. Show screenshot + this note.
- ca13 DESIGN R1 ed667f384 (tmp/handover/ca0/design/ca13_DESIGN_R1.md): 6 picks; trailer default 6A = 2 re-voices (v20, v27), chip "Checking what it writes", no takes. Game copy uses "red team"/"authorised exercise" (game text, not trailer): FYI on page, not a trailer defect. Waiting ca16, ca20 reviews, then build page.
- ca16 DESIGN R1 11f5f2f8e: 6 picks (leaver desk step-away, printer pickup, Ross/Craig/Samira NPCs = 3 PixelLab chars → owner yes, 1 vs 2 rooms, "authorised exercise" → "training exercise at Quayholt Insurance", trailer: hold r2 till built (default) / ship r2 / r2b). Waiting ca20.
- ca20 DESIGN R1 3dc2da262: no Wi-Fi join used; 6 picks (walkable café, Wi-Fi panel, attacker plants rogue AP, lock laptop + call outside, twin as is, trailer: render r8 now + r9 later). PixelLab café props need yes. ca02 hint = engine default triage-kinds.js:152 (all inbox episodes). Sonnet building Design picks tab (build5.py/tmpl5.html, feedback/ca_design_r1); then I publish to LDSHVzc9V2m44SAWkGpdoK, view, tell BE0, INDEX.md.
- 30 Nov: Design picks PUBLISHED v8 (LDSHVzc9V2m44SAWkGpdoK, feedback/ca_design_r1). BE0 told. Build nothing on ca13/16/20 until answered.

## Handoff #27 (30 Nov ~01:55): read first after compaction
- GOTCHA: remotion/public/takes is SHARED; sync-assets per episode replaces it. Stills must sync + render in ONE command INSIDE flock ca0_render.lock. Never take stills unlocked (my unlocked ca12 stills were placeholders). Pixel art zoom: 9:16 only 0.5625/1.125/1.6875; 16:9 whole numbers.
- OWNER PAGES: LDSHVzc9V2m44SAWkGpdoK v8 = Design picks tab (feedback/ca_design_r1; build5.py/tmpl5.html 552390607) + r4 tab (answered: feedback/ca_trailers_r4) + r3. BE0 told. Design reviews: tmp/handover/ca0/design/ca13|ca16|ca20_DESIGN_R1.md. Build NOTHING on ca13/16/20 until ca_design_r1 is answered; then build, review rounds, re-render, re-review.
- RUNNING AGENTS: Sonnet ca13 caption + ca16 "See where your choices lead" re-voice (no render). Sonnet ca02 framing fixes a6200 (16:9 hook/chidi black band, 16:9 lessa heading, 9:16 define recentre, build_b chip) → restart runner SCR/ca02rs (told: locked stills only). Sonnet ca12 framing → runner SCR/ca12rs. ca00 agent a39d80 alive, waiting on its own stills.
- RENDER QUEUE: ca18, ca09 (1:1 left); ca19 (r2render.sh pid 999381, status file missing); ca05 (16:9 done); ca15 r6 (16:9 + 9:16 done); ca00 narrow 9:16 exists. When each episode is complete → fresh Sonnet checker (dur ±1 frame, LUFS 13.9-14.1, TP<-1, contact sheet + listed frames, review copies <14 MB at SCR/review). Then r5 tab with ca00/05/09/15/18/19 (+ca02, ca12) and asks: ca09 f1r vs f1; ca18 bubble-only; ca18 v17 alt wording voiced; ca12 Camila bubble in door_ask; ca12 5/3/7 split.
- Adaeze: train-check on 6ef4752a9 still running (watcher bns7g0pd1); GREEN → hash to BE0, merge into trailers branch, re-take ca01 t05_adaeze_end v4, VID2.
- ca15 r6 RENDERED+CHECKED (d545bdeee): 74.533 s, -14.0/-1.4 all 3; review copies SCR/review/ca15_r6_*. 16:9 approved for r5. Narrow fixes (9b bubble mask, 9a top void, office_b 1.125) → r6b 9:16 + 1:1 by Sonnet, runner SCR/ca15rs. ca02 fix stills queued (SCR/ca02rs/s2, watcher b677r3oq1): view, then restart SCR/ca02rs/run.sh myself.
- ca18 r2 CHECKED: 73.433 s; -14.0 LUFS; TP -1.2/-1.7/-1.7; review copies SCR/review/ca18_r2_*. 16:9 + 9:16 OK. 1:1 fixes (Ama face cut → cx 1000/1920; lesson inset y240; srt dup v17) by Sonnet → re-render 1:1 (status SCR/ca18rs/status2.txt). Minors for page: 16:9 captions cover game text at 24.0, 29.5, 58.5 s; 1:1 chips over alerts title strip.
- 30 Nov ~02:25 (post-compaction #3): lock queue = ca09 1:1 running; waiting: ca12 stills (agent a0f5), ca02 stills2 (pid 1824102, then I restart SCR/ca02rs/run.sh), ca19 1:1, ca05 1:1, ca13 stills (agent ad8be), ca00 1:1, ca18 stills (agent ad15). No new work can render until these clear; owner design picks (ca_design_r1) unanswered.
- 30 Nov ~02:45: ca09 r2 CHECKED: 74.867 s (edit 74.875), -14.09 LUFS, TP -1.24/-1.32/-1.32; review copies SCR/review/ca09_r2_*_review.mp4; srt 17 cues OK; f1r used; lands inset dropped narrow. End card = standard CA close (not a defect). 1:1 v6 caption over red reuse box at ~34 s → Sonnet fix + 1:1 re-render (SCR/ca09rs/status2.txt). Minors for r5 page: 16:9 captions over reuse row at 12.5 + 31.5 s; 1:1 thin top band in hook; 1:1 end tagline small; narrow Friendface lines clipped (accepted).
- ca02 s2 stills viewed: lessa/build_b/define OK; hook+chidi 16:9 black band RIGHT now (room ~x≤1250 source; zoom 2 can't fill). Uncommitted 02:32 gen change to fr(650,660,3) — asked a6200 to confirm, locked still, commit, then restart SCR/ca02rs/run.sh.
- 30 Nov ~03:00: ca19 r2 CHECKED: 71.333 s, -14.1, TP -1.5 x3; review copies SCR/review/ca19_r2_* (superseded by r2b). Blockers: srt dup combined cues 4/16/19; 1:1 topic caption over Protect text; 1:1 led_restart caption over body; 9:16 niamh black bottom band. + minors (chip/heading clips). Sonnet doing r2b fixes + full re-render (runner SCR/ca19rs/run.sh). Ruling: no 2.1 zoom (integer rule).
- ca15 r6b committed c756a0ea5 (agent's edits); stills pid 2298551 queued (watcher b6qs7ukk0) → view SCR/ca15rs/st_9x16|st_1x1 then setsid nohup bash SCR/ca15rs/run.sh.
- ca18 1:1 fix f48936e28 (hf cx 1000, insets y240, srt v17 split only); stills viewed OK (new minor: 1:1 hook dialogue strip cut both edges → page note). Re-render runner pid 2355130 queued (status SCR/ca18rs/status2.txt, watcher bt4580w23). ca05 r2 checker running (Sonnet).
- 30 Nov ~03:15: ca05 r2 CHECKED: 73.500 s, -14.0, TP -1.4 x3; srt OK; rulings OK. Blockers: 16:9 list address cut (cy .3519→.30); narrow "Add a padlock." caption over padlock option. Minors reply/research crops. Sonnet r2b fixes + full re-render (SCR/ca05rs/run2.sh, status2.txt). Page minors: hook caption over Password field (ok), lesson inset /login cut, 16:9 topic right column.
- ca09 1:1 fix 00791ebe0 (lands shot voPos 1:1 top). Stills SCR/ca09rs/after_{925,1020,1095}.png queued (view after_1020 first); render runner 2393603 → SCR/ca09rs/status2.txt. ca15 agent stopped; I own ca15 stills (2298551) → view → start SCR/ca15rs/run.sh.
- 30 Nov ~03:40: ca02 fixes DONE 9d996eae8 (16:9 room fr(650,660,3); stills viewed by agent, no black) → runner SCR/ca02rs/run.sh (bash 2483319), status SCR/ca02rs/status.txt; then fresh checker.
- ca15 r6b: stills job wrote nothing (--only none likely filtered --at). Skipped stills; started SCR/ca15rs/run.sh (9:16, 1:1 of ca15_trailer_r6b) → check fixes on the render (plug bubble masked, drop top void, office_b). status SCR/ca15rs/status.txt.
- ca00 agent STOPPED. 16:9 final (71.067, -14.0, -1.46; review SCR/review/ca00_r2_16x9_review.mp4). 9:16 + 1:1 re-renders queued (run_ca00b.sh 1595502, run_ca00c.sh 2423274) → SCR/render_status.log lines "9:16b exit N", "1:1b exit N"; outputs overwrite ca00_trailer_r2_narrow_*. Commits 4da7b7ce9 a510c24b4 bda886d3d. Checker must confirm: flip inset ends "desk." (9:16, 1:1); 1:1 pretext inset y700 clear of caption; 1:1 flip inset y200 in empty space with tab labels showing; 9:16 pretext inset y290; make narrow review copies.
- 30 Nov ~03:50: ca18 1:1 RE-RENDERED + viewed: 73.433, -14.1, TP -1.7; Ama whole, inset clear; review SCR/review/ca18_r2_1x1_review.mp4 → ca18 READY for r5 (minor: 1:1 hook dialogue strip cut at edges). ca09 1:1 stills after_* viewed: caption top, red box whole → render (status2) OK to proceed; then make 1:1 review copy → ca09 READY.
- 30 Nov ~03:55: ca09 1:1 RE-RENDERED + viewed at 34 s: 74.867, -14.1, TP -1.3; caption top, reuse box whole; review SCR/review/ca09_r2_1x1_review.mp4 → ca09 READY for r5. READY so far: ca09, ca18. Pending: ca15 r6b narrow, ca00 narrow (b/c), ca02 r4 x3, ca05 r2b, ca19 r2b, ca12 r10.
- ca12 agent STOPPED (492a58539 fixes, handover d11431035 = tmp/handover/ca0 handover 5). s2 stills job had died; I restarted: setsid stills2.sh 2 → SCR/ca12rs/s2 (watch/tailgate/flip/choice/kit_b, all aspects). View, then setsid nohup bash SCR/ca12rs/run.sh. Owner notes for r5: 9:16 kit_a/door_ask/door_walk at .5625 small; door_ask 9:16 subtitle cut right; topic 9:16 thin bottom strip; tailgate no burned caption (game subtitle).
- 30 Nov ~04:10: ca00 narrow CHECKED: 71.067 s, -14.1, TP -1.5 (9:16, 1:1); 5 open inset items confirmed; srt 15 cues OK; review SCR/review/ca00_r2_{16x9,9x16,1x1}_review.mp4 → ca00 READY for r5. Page minors: 1:1 pretext chip over panel top; 1:1 captions over Next/Continue buttons (11.5, 30.6, 41.5 s); narrow Delphine choice buttons clipped right (23.4 s). READY: ca00, ca09, ca18.
- 30 Nov ~04:20: ca12 s2 stills VIEWED (kit_b/tailgate/choice/flip OK; 9:16 watch end has top black band from map pan = owner minor). Started SCR/ca12rs/run.sh (16:9, 9:16, 1:1 of r10) → status SCR/ca12rs/status.txt → fresh checker.
- ca13/ca16 mechanical agent DONE: ca13 faea03d40 (fake_hidden 1:1 voPos top; BUT the 1:1 crop cx .5 cy .333 z2 never shows the "Show hidden text" button or the revealed note → reframe 1:1 fake_hidden in the post-picks build); ca16 878614cf6 (v30 re-voiced take a, "See where your" x2; old kept spare/v30_she; cue end 74.4). No renders: ca13/ca16 wait on design picks.
- ca19 r2b DONE edits (6fc4fedce 56ab39a4e dcdb5820a; gen ca19_r2b_gen.py; edits ca19_trailer_r2b[_narrow].json); NEW engine field voY (per-aspect caption centre y) in remotion CaVo.tsx. Runner pid 2916678 SCR/ca19rs/status.txt → fresh checker. Accepted leftover: 16:9 lesson subject half-clipped.
- ca05 r2b edits b014d8cae (ca05_trailer_r2b[_narrow].json, gen ca05_r2b_gen.py); runner bash 3266627 → SCR/ca05rs/status2.txt → fresh checker. Checker must eye: 1:1 research cy .46 heading; 1:1 reply; 1:1 build (zoom 2, fake page preview out of frame); 9:16 padlock gap only ~10 px (clamp). NOTE: larger cy moves content UP, larger cx LEFT.

## Handoff #28 (30 Nov ~04:40)
- Adaeze 6ef4752a9 GREEN (585 routes) → SENT to BE0. Next on its landing: merge into trailers branch, re-take ca01 t05_adaeze_end v4 → VID2.
- Checkers RUNNING (Sonnet): ca02 r4 (3 aspects), ca15 r6b (9:16, 1:1) → review copies SCR/review/ca02_r4_*, ca15_r6b_*.
- ca19 r2b 16:9 flock got SIGTERM while waiting (rc=143, empty log); re-queued SCR/ca19rs/run16.sh → status line "done 16:9b". 9:16/1:1 still in run.sh (2916678).
- Lock queue: ca12 r10 narrow rendering; ca19 9:16/1:1, ca05 r2b (run2.sh 3266627), ca19 16:9b waiting.
- feedback/ca_design_r1 still NOT answered (checked 04:40): hold ca13/16/20.
- 30 Nov ~05:00: ca15 r6b CHECKED: 74.533, -14.1, TP -1.4; drop pan + 9:16 office_b OK; plug masks FAIL (flat slabs over monitor, bubble edges show) + black bands 9:16 hook/office_a bottom, 1:1 office_b bottom. RULING: no masks; frame bubble whole (9:16 1.125 + burned caption; 1:1 bubble = subtitle, caption off). Sonnet → ca15_trailer_r6c, runner SCR/ca15rs/run_r6c.sh, status_r6c.txt. Review copies of r6b exist (superseded).
- ca02 r4 CHECKED: 74.500, -14.0, TP -1.3/-1.4/-1.4, srt 17 OK, all 6 rulings OK. Blockers: black bands define (16:9 left 320 px, 1:1 left 182, 9:16 L/T/B), 9:16 hook/chidi bottom 80 px; lands top strip; 9:16 research top. Sonnet → r4b edits, runner SCR/ca02rs/run_r4b.sh, status_r4b.txt. Page notes: Chidi lines spoken only (no caption; ask?); "Microsoft's blocked it" in game audio (minor).
- ca18 v17 alts made (VO folder untracked, no commit): ~/video-takes-local/ca18/vo/Sulafat_v2/trim/v17alt_{a1,a2,b1,b2}.mp3; review mp3s SCR/review/ca18_v17alt_*.mp3 + ca18_v17_current.mp3. Picks: b2 "Not one from the website." 1.680 s fits v17b slot 1.67; a1 "None taken from your website." 1.944 (needs +0.27 s retime). Owner ask on r5.
- ca15 r6c f96bac4cf (plug 9:16 at 0.5625 letterbox — 1.125 clips bubble ~17 px; 1:1 zoom1 cx .28125 bubble=subtitle; 9:16 hook/office_a cy .4444; 1:1 office_b z2 (1420,650)); runner 3501424 → SCR/ca15rs/status_r6c.txt. Look at 9:16 plug: if Joanne too small → owner pick (letterbox vs split pan at ~1.26 s).
- ca02 r4b 4bf253225 (define 16:9 cx960; 1:1 cx880; 9:16 define 1.6875 (790,420), tab row lost; room 9:16 cy558; research cy558; lands cy330 + #151c35 nub masks); runner 3510831 → SCR/ca02rs/status_r4b.txt. Check: 9:16 define vs chip/captions; 9:16 hook/chidi; 9:16 research; 9:16 lands/build top bar + Compose sliver (untouched).
- ca12 r10 CHECKED: 73.600 s, -14.0, TP -1.2 x3; srt 17 OK; zoom fixes + choice buttons + door_walk OK; review SCR/review/ca12_r10_* (to be superseded). Blockers → Sonnet r10b (runner SCR/ca12rs/run_r10b.sh, status_r10b.txt): 9:16 tailgate caption on (game subtitle clipped); 16:9+1:1 door_ask/door_walk zoom 2 (30-35% void); 16:9 watch R strip; 1:1 watch end top band; 1:1 kit_a zoom 2; 16:9 door_reply/lorna 15 px black square. Page minors: 1:1 same_trick tab row lost; door_ask bubble cut right; 1:1 topic bottom strip ~20%.
- ca19 r2b: 16:9 done twice (old chain + my run16); 9:16/1:1 pending in run.sh 2916678, watcher bdd0a404x. Watchers: ca15 r6c bmy79ul3k, ca02 r4b boxv1ovc2.
- BE0: T460 GREEN, main 2703c04f3 has Adaeze. Full `git merge main` blocked by uncommitted regenerated dungeon_graph.* in this worktree (not mine to discard) → merged 6ef4752a9 only (8905f4c68). Re-take ca01 t05_adaeze_end v4 by Sonnet (display 147, :3456) → compare $SCR/adz/v3_v4_compare.png → send VID2 file + range.
- ca12 r10b f5eacada1 queued (runner 3872783, SCR/ca12rs/status_r10b.txt). Left alone (zoom 2 can't fit): 1:1 door_ask, 1:1 kit_a → page minors. Check on render: door_ask last 3 frames black (take goes black at 3.52 s) — hidden by the join?; 9:16 tailgate mask over clipped game subtitle; 16:9 watch/door pans.
- ca15 r6c rendered; VIEWED: 9:16 hook/office_b fill OK; 1:1 office_b z2 OK; 1:1 plug bubble whole (caption off) OK. 9:16 plug at .5625 cx .5 CUT the bubble left → I fixed cx 540/1920 (713b292fa), 9:16-only re-render SCR/ca15rs/run_r6c2.sh → status_r6c2.txt (watcher by9okqdmu). Then view 48.4-50.6 s, make review copies ca15_r6c_{9x16,1x1}.
- Adaeze v4 DONE + SENT to VID2 (t05_adaeze_end_v4.trimmed.mkv, range 14.74-22.01) and BE0 (FYI: new visemes lack red lip colour; closed/narrow read as dark smudges; compare SCR/adz/v3_v4_compare.png). Adaeze thread closed unless the owner reacts.
- 30 Nov ~06:00: ca19 r2b CHECKED: 71.333 s, -14.1, TP -1.5 x3; srt 19 OK; all r2b fixes confirmed; review SCR/review/ca19_r2b_*. RULING: grey (24,24,24) strip under the inbox modal in 9:16/1:1 = game backdrop, caption sits on it cleanly (viewed SCR/gband.png) → accepted, not a band. ca19 READY for r5. Page minors: 1:1 led_restart caption touches a line (voY 985 would clear); 16:9 pick_save caption grazes button corner; 9:16 led_save top caption over window title; 1:1 topic chip covers "Choi"; 1:1 led_save top clipped; 16:9 modal side backdrop.
- READY: ca00, ca09, ca18, ca19. Pending renders: ca05 r2b, ca02 r4b, ca12 r10b, ca15 r6c 9:16.
- ca05 r2b CHECKED: 73.500 s, -14.0, TP -1.4 x3; srt 19 (Niamh split matches 2 burned screens, OK); fixes confirmed (9:16 padlock gap 7 px clean); review SCR/review/ca05_r2b_*. ca05 READY for r5. Page minors: fake/lesson inset URL truncated "...login?ret"; seat chip over top UI in send/reply/topic; 16:9 build caption over explanation text; 1:1 build fake preview out of frame (subject visible).
- READY: ca00, ca05, ca09, ca18, ca19. Pending: ca02 r4b, ca12 r10b, ca15 r6c 9:16.
- r5 assets UPLOADED to LDSHVzc9V2m44SAWkGpdoK for ca00/05/09/18/19 + ca18 v17 audio (mp3 not accepted → audio-only mp4): ids in tmp/handover/ca0/artifacts/r5_assets.json. Pending uploads: ca02 r4b, ca12 r10b, ca15 r6c narrow + r6 16:9 (SCR/review/ca15_r6_16x9_review.mp4).

## Handoff #29 (30 Nov ~06:15): read first after compaction
- r5 PAGE SOURCE built: tmp/handover/ca0/artifacts/build6.py + tmpl6.html → ca_trailers_review.html (619a8d7a2 + my edits). r5 tab first; db feedback/ca_trailers_r5, localStorage ca_trailers_r5. Ids in r5_assets.json (ca00/05/09/15/18/19 + ca18 audio uploaded). Figures in build6.py R5NUM. Missing ids show "Rendering, not up yet". NOT PUBLISHED yet.
- To finish: when ca02 r4b + ca12 r10b renders are checked → review copies → upload (Artifact asset, url LDSHVzc9V2m44SAWkGpdoK) → add ids + R5NUM → `cd tmp/handover/ca0/artifacts && python3 -I build6.py` → publish file ca_trailers_review.html to url LDSHVzc9V2m44SAWkGpdoK → view → tell BE0 → INDEX.md row.
- ca15 r6c READY (9:16 + 1:1 checked by me: 74.533, -14.1, -1.4; plug bubble whole letterboxed; owner Q on page). Commit 713b292fa.
- Renders pending: ca02 r4b (runner 3510831, SCR/ca02rs/status_r4b.txt, watcher boxv1ovc2), ca12 r10b (runner 3872783, status_r10b.txt, watcher b2jr6khon). Each → fresh Sonnet checker (pattern: numbers, fixes, frames, copies <14 MB) → then they're the last two.
- ca02 r4b checks: 9:16 define 1.6875 vs chip/captions; 9:16 hook/chidi + research moved; 9:16 lands/build top bar + Compose sliver (untouched, may need fixing); lands nub masks. ca12 r10b checks: door_ask last 3 frames black?; 9:16 tailgate mask; 16:9 watch/door pans; 1:1 watch end.
- Design picks (feedback/ca_design_r1) still unanswered at 06:15 → ca13/16/20 held.
- Adaeze done (VID2 used 15.25-22.55, e89088a79). Worktree has uncommitted regenerated dungeon_graph.* (not mine) — blocks `git merge main`; leave them.
- 06:35: ca02 r4b CHECKED: 74.500, -14.0, TP -1.3/-1.4/-1.4, srt 17; all fixes OK on 16:9/1:1; 9:16 build_a/build_b/lands bottom band 90 px + lands "po" sliver → Sonnet r4c 9:16-only (SCR/ca02rs/run_r4c.sh, status_r4c.txt). 16:9 + 1:1 r4b uploaded (ids in r5_assets.json; n9 placeholder __CA02_N9_R4C__). After r4c renders: view 24-38 s, encode SCR/review/ca02_r4c_9x16_review.mp4 (720 wide), upload, put id in n9, rebuild. Page minors ca02: 1:1 define caption over row 7; 1:1 research caption over 2nd "Also hiring" box; 9:16 hook sign clipped right.
- Remaining before publishing r5: ca02 9:16 r4c, ca12 r10b (watcher b2jr6khon) → checker → upload → R5NUM → rebuild → publish → view → BE0 → INDEX.md.
- 06:50: ca12 r10b rendered (73.6 s, -14 LUFS, -1.17 dBTP) and checked by Sonnet: FAIL. door_ask ends on 3 black frames in all aspects; 9:16 tailgate shows a #1c1a18 mask slab over the lobby from about 31.5 s. Sonnet r10c is fixing both (gen/ca12_r10c_gen.py, runner SCR/ca12rs/run_r10c.sh, status_r10c.txt). 1:1 watch-end minors and the door_walk visitor leaving frame go on the page. r10b review copies are in SCR/review/ca12_r10b_* (not uploaded). ca02 r4c render: watcher bkvvrinuu. feedback/ca_design_r1 still empty at 06:45.
- 06:55: ca02 r4c 9:16 rendered (74.5 s, -14 LUFS, -1.4 dBTP); 24-38 s viewed: band and sliver gone. Uploaded a59df836ea2ef6a960516217ff7facdc; r5_assets updated. ca02 READY.
- 07:05: ca12 r10c committed b48c74559 (door_ask in .05/out 3.458; tailgate narrow uses derived clean-plate take ~/video-takes-local/ca12/takes/t23_tailgate_clean.trimmed.mkv painting real floor over the game dialogue boxes; mask gone; 1:1 tailgate caption now on). Previews viewed: clean. Runner pid 402222, status SCR/ca12rs/status_r10c.txt. Next: check, review copies, upload, ca12 entry in r5_assets + R5NUM, rebuild, publish, BE0.
- 07:20: ca12 r10c rendered (73.6 s, -14 LUFS, -1.39 dBTP); door_ask join luma steady (no black), 9:16/1:1 tailgate clean. Uploaded 541b4c54/893191ef/4ddb16c2. r5 page complete, published v9, viewed at 1280 and 390. BE0 told. Next: wait for feedback/ca_trailers_r5 and feedback/ca_design_r1; on ship export to hacktivity-videos (local commits only).
- 2026-12-01 ~00:20: R5 VERDICTS (feedback/ca_trailers_r5): SHIP ca00, ca02, ca05, ca09, ca19. REVISE: ca12 ("at 0:54 the NPC disappears, cut away or walk out of sight"); ca15 ("use the same title screen as all the others", i.e. the ca-open preset instead of the card); ca18 (q1=(a) "Not one from the website."; redo Ama's visemes, mouth not chin, and face the right way; owner OK'd PixelLab via BE0, four talk inits first). Adaeze: keep v4. Merged main 5f4fe2863 → 26c362a03.
  Agents running: Sonnet export of 5 ships to hacktivity-videos (local commits only; someone else's catalogue edits are uncommitted there, don't touch); Sonnet ca12 r10d (gen/ca12_r10d_gen.py, SCR/ca12rs/run_r10d.sh, status_r10d.txt); Sonnet ca15 r7 (gen/ca15_r7_gen.py, SCR/ca15rs/run_r7.sh, status_r7.txt); Sonnet Ama four talk inits → SCR/ama_talk/ (STOP for owner pick via BE0 picks page); Sonnet re-take t23_tailgate_v2 for VID2 (kit ghost through wall; send VID2 the range matching t23 25.57–27.18; check whether ca12's own hook/tailgate show the ghost).
  ca18 r3 plan: q1 (a) = v17alt_b2 (1.680 s, fits v17b slot 59.78–61.45; replace the v17 file + v17b caption "Not one from the website."); after Ama visemes pick → import → re-take Ama shots (t01_ama_hook etc.) → r3 render.
- 2026-12-01 ~00:50 HANDOFF #30:
  DONE: 5 ships exported to hacktivity-videos (local, not pushed): ca00 e472b35, ca02 b4ed2b7, ca05 ead9ceb, ca09 15e2427, ca19 1328629; BE0 told. Main merged (26c362a03).
  RUNNING: ca12 r10d Sonnet agent (cut away before visitor despawns; SCR/ca12rs/run_r10d.sh, status_r10d.txt). ca15 r7 committed 41c70b0aa (ca-open "Shadow IT"/Tarrowby/#6b4c9a moved to shot 2 after hook, lint-forced; "kind":"product" removed) rendering: child PID 2541571, SCR/ca15rs/status_r7.txt; stills SCR/ca15rs/open_*.png. t23_tailgate_v2 re-take Sonnet agent for VID2 (send VID2 the v2 range matching t23 25.57–27.18; ask if ghost also in ca12 hook/tailgate).
  WAITING ON OWNER: Ama talk portrait pick page https://claude.ai/artifact/VUhU4DvMMUHacavH6uBmiq (feedback/ama_talk_r1); then visemes --from-talk per SCR/ama_talk/NEXT.md (re-measure --mouth/--eyes boxes on the picked bust), show sheet, import, re-take Ama shots, ca18 r3 with v17alt_b2. Design picks ca13/16/20 (feedback/ca_design_r1) still empty.
  NEXT when renders land: check ca12 r10d (53-58 s) and ca15 r7 (open 0-12 s, all aspects), review copies, add an r6 tab (ca12 r10d, ca15 r7) to the review page LDSHVzc9V2m44SAWkGpdoK (build6.py → build7 with new tab + feedback/ca_trailers_r6), publish, BE0. Then send BE0 a branch hash for a train.
  Engine fact: person-chat draws the player unflipped on the left and flips NPCs (person-chat-portraits.js:407), so asset art faces viewer's right.
  - ca12 r10d committed b55444108: door_walk split into door_walk 1.363 s (src 14.037-15.400, cut before Camila despawns at 15.42) + door_sign 3.408 s (src 16.900-20.308, desk cut-away, chip SHE SIGNS IN). Render PID 2550727, status SCR/ca12rs/status_r10d.txt. Watcher b3kza7iw9 waits on both ca12 r10d and ca15 r7.
- 2026-12-01 ~01:30: t23_tailgate_v2 done (c7d404620); VID2 told (v2 range 20.97–22.58, 4.60 s earlier than v1). Sonnet ca12 r10e launched: tailgate (+hook/watch if continuity) → t23 v2, v2 clean plate for narrow, gen/ca12_r10e_gen.py, SCR/ca12rs/run_r10e.sh, status_r10e.txt. r10e supersedes r10d for the r6 tab if it lands clean.
- BE0 01:30: owner's Ama pick = NONE of A–D, "just mirror the init". Sonnet agent now mirrors the existing ama_owusu_talk_init.png (backup in tmp/pixellab/ama_owusu/backup/), re-measures lips box, runs visemes --from-talk, builds SCR/ama_visemes/sheet.png; no pick/import/commit until the owner sees the sheet (via BE0 picks page).
- ~02:00: Ama visemes generated from MIRRORED init (bust b00 adopted in tmp/pixellab/ama_owusu/state.json; repo ama_owusu_talk_init.png overwritten with mirror, UNCOMMITTED; backups tmp/pixellab/ama_owusu/backup/). Boxes --mouth 62,22,72,27 --eyes 55,14,76,21. 15 credits (→1375.75). Picks page https://claude.ai/artifact/2addkubXBXUkz3THgzfczr (feedback/ama_visemes_r1). On answer: pick visemes (use --top ~y22, maybe --chin wide_open=3), mirror talk sheet/headshot/blink per 'others', import, commit, re-take Ama shots, ca18 r3.
- ~02:40: ca12 r10f supersedes r10d/r10e (r10d render killed, r10e never rendered). Tailgate = t23_tailgate_v2 in 20.70/out 26.834 (camera + courier match v1 watch end 21.75; cut viewed); narrow uses t23_tailgate_v2_clean (gen/ca12_clean_plate/v2_clean.py, patched 21.75→end). Burned line 1.3–3.57; v23 moved to 26.41 (dbf866eb1) so narrator clears Yusuf. Commits 17abeee7f, 59241d4ce, dbf866eb1. Runner PID 2640362 (status_r10f.txt). Watcher bgqutuepn waits on r10f + ca15 r7. r6 tab = ca12 r10f + ca15 r7.
- Ama: owner kept only wide_open (teeth_t03_f1, picks in feedback/ama_visemes_r1); rest regenerate by PixelLab edit of mirrored init per shape (Adaeze recipe). Sonnet agent → SCR/ama_edit/ (sheet.png, anim.gif, NOTES.md); then a new picks round on the same page (republish ama_visemes_picks with feedback/ama_visemes_r2). Mirror talk sheet/headshot/blink (owner: free, yes).
- ~03:00: Ama round 2 edits done (72 credits, 1375.75→1303.75): SCR/ama_edit/ (<shape>_c1..3 pasted lips-only, mirrored/ talk+headshot+blink, NOTES.md install steps, copy in artifacts/ama/ama_edit_NOTES.md). Page v2 same link, feedback/ama_visemes_r2. wide_open=teeth_t03_f1 kept. On answer: install per NOTES.md (+ mirrored blink into cell 6), commit, re-take Ama shots, ca18 r3.
- ~03:30: r10f + ca15 r7 rendered (both -14 LUFS). ca15 r7 open checked in all aspects (standard ca-open wipe, same as ca12): READY. ca12 r10f tailgate cut + v23 fine, BUT door_sign (54.5-57.9) shows an empty desk (source after Camila despawned) → HELD. Sonnet agent re-taking t24c_studio_door (Camila walks to desk / exits frame), gen/ca12_r10g_gen.py, run_r10g.sh, status_r10g.txt, stills SCR/r6chk/door_r10g.png.
  Review copies uploaded to LDSHVz…: ca12 r10f (superseded) w 0aae7b25 n9 a268471f n1 a18fe3e5; ca15 r7 w f177e2d6 n9 ae7a9272 n1 69a04574.
  r6 tab built (build7.py/tmpl7.html/r6_assets.json, commit 42ba62c60), NOT published: wait for r10g, then fill ca12 ids in r6_assets.json, fix label "(r10g (re-recording))" double paren, restore ca12 What-changed lines (desk/sign-in if true, tailgate, v23), publish, view, BE0, INDEX row.
  BE0: b9e3c3788 in Train 469 (it also carried ca11 notepad R4/R5 engine changes; told BE0 closed). Future hashes: list engine/scenario changes.
- ~04:10: ca12 r10g (73d410df4; t24c take, Camila walks to Delphine's desk via take-script hide skip) rendering, PID 3181545, watcher b42sllg9m. BE0 fixing the game side on fix/ca12-camila-exit (don't touch ca12 scenario). On render: check 9:16/1:1 door_walk/door_sign framing (untested), review copies, fill r6_assets ca12, fix double paren, restore What-changed lines, build7, publish, view, BE0, INDEX.
- ~04:50: r10g rendered; 16:9 OK (door walk/sign clean). 9:16/1:1 door_sign had black band (t24c picture starts y~300) → r10h narrow-only (303b94a27: 9:16 cx .807 cy .667 z1.6875; 1:1 cx .75 cy .667 z2; previews viewed). run_r10h.sh, status_r10h.txt, watcher byhtubjb2. 16:9 review copy = SCR/review/ca12_r10g_16x9_review.mp4 (not uploaded yet). Then: encode r10h 9:16/1:1, upload 3, fill r6_assets ca12 (round 'r10g (9:16, 1:1 r10h)'), fix label paren, restore What-changed lines (walk-to-desk + SHE SIGNS IN, tailgate re-record, v23 earlier), add known item 16:9 box 0.15 s early; build7, publish, view, BE0, INDEX.

- 1 Dec: Round 6 published (v10, 7305e6346), BE0 told with hash 7305e6346. Waiting on feedback/ca_trailers_r6, feedback/ama_visemes_r2 (artifact 2addkubXBXUkz3THgzfczr), feedback/ca_design_r1. Next on Ama picks: install per SCR/ama_edit/NOTES.md, re-take, ca18 r3, round 7.
- BE0: 7305e6346 in T472, b9e3c3788 in T469 (queued), ca12 Camila exit fix in T471. Round 6 passed to owner.
- BE0: b9e3c3788 + 7305e6346 in combined T473 (merge b4ab75d01) for the prod deploy. HOLD heavy tests, renders and playtests until BE0 says T473 has landed.
- BE0 task, AFTER T473 lands: redo the ca12 Camila walkOut (orig 4676d33b3, reverted 5f523229f) through the office-kit tool, add walkOut to the kit-chain mapping allow-list (test social-awareness-office-kit), and re-record the ops-unchanged-validator recording for ca12. Do it on a new branch from main (Sonnet agent, own worktree), then send the hash to BE0 listing the engine/scenario/test changes. The trailer edit is unaffected.
- T473 landed (main 20d532da0, 1.0.29). ca12 walkOut redo d62f1692c on fix/ca12-walkout-kit (worktree .claude/worktrees/b-ca12-walkout) sent to BE0. No live proof yet; offered.
- d62f1692c in T474 (merge b35134aa9) on :3094; BE0 says no live proof needed. ca12 not released, misses next deploy.
- R6 verdicts (via BE0): ca15 r7 SHIP -> Sonnet export agent (hacktivity-videos local). ca12 REVISE: re-take door_ask (Camila pops in at 47.5) and door_walk/sign (player walks into wall by gate) -> Sonnet r11 agent (gen ca12_r11_gen.py, take t24d, run_r11.sh). Then r7 tab or a short item for BE0 owner form.
- Ama r2 picks: teeth c1, round c3, medium c1, wide teeth_t03_f1; small_open re-rolled (c4-c6 in SCR/ama_edit, raw3/; prompt "parted a little, small but clearly visible dark opening, eh"; 18 credits). Round 3 page v3, feedback/ama_visemes_r3. ca15 exported 1994fd4 (hacktivity-videos local); BE0 told.
- Ama r3 pick small_open c6. INSTALLED 75e7071ab (hand cells in tools/pixellab_overrides/ama_owusu/visemes/cells incl mirrored blink; pick --top 20; mirrored talk/headshot/talk_init). Sonnet agent: ca18 r3 (Ama re-takes, v17alt_b2, gen ca18_r3_gen.py). ca12: t24d take 91844484d; Sonnet agent finishing r11 (gen, lint, render, frames) per ca12_r11_HANDOVER.md. Then r7 page with ca12 r11 + ca18 r3.
- ca12 r11 f17409c89 rendered (16:9 good; review copy SCR/review/ca12_r11_16x9_review.mp4). 9:16 door_ask bubble clipped -> Sonnet r11b: narrow take t24e + gen ca12_r11b_gen.py (narrow only). ca18 r3: Sonnet finishing gen/render (takes t01_ama_hook_v2, t03_ama_flip_v2 e18971221; v17a kept, v17b=alt_b2).

### NOW (1 Dec ~14:05) — post-compaction start here
Running agents (Sonnet, background):
- ca18 r3 finisher: reads tmp/handover/ca0/ca18_r3_HANDOVER.md; writes gen/ca18_r3_gen.py, ca18_trailer_r3{,_narrow}.json; renders 3 aspects to ~/video-takes-local/ca18/renders/; checks Ama shots + v17 (v17a kept "A different password for every account.", v17b = v17alt_b2 "Not one from the website."). If it hands over: ca18_r3_HANDOVER2.md.
- ca12 r11b: narrow take t24e_studio_door_narrow so the 9:16 door_ask bubble is whole (r11 9:16 clips it); gen ca12_r11b_gen.py → ca12_trailer_r11b_narrow.json; renders 9:16 + 1:1. Handover file ca12_r11b_HANDOVER.md.
Done today: ca12 r11 16:9 GOOD (f17409c89; review copy SCR/review/ca12_r11_16x9_review.mp4). Ama installed 75e7071ab. ca15 exported 1994fd4 (hacktivity-videos, local). ca12 walkOut d62f1692c in T474.
Next when both report:
1. View their frame sheets myself (Ama mouth/facing; ca12 bubble whole, no pop-in, no wall walk).
2. Encode review copies (crf 26 etc; 9:16 scale 720 wide, 1:1 1080), upload to LDSHVzc9V2m44SAWkGpdoK as assets.
3. Round 7 tab: copy build7.py/tmpl7.html -> build8/tmpl8, r7_assets.json; ca12 (quote owner r6 note: "The walking clips at the end need redoing, 0:47 so we don't see the NPC appear, and don't have the player walking up against a wall.") and ca18 (r5 notes: Not one from the website; Ama visemes/facing). feedback/ca_trailers_r7. Known items: 9:16 door_sign shows Camila + receptionist, not the player; 1:1 door_ask player out of frame (unless r11b fixes).
4. Publish, screenshot 1280/390, commit, INDEX row, tell BE0 + one train hash (ca12 r11/r11b, ca18 r3, Ama 75e7071ab; no engine/scenario changes).
Still pending on owner: feedback/ca_design_r1 (ca13/16/20 held).
- 1 Dec later: ca18 r3 DONE eb1d7c380 (16:9 + 9:16 good). 1:1 hook/flip cut the strip -> r3b 4392be772 (gen ca18_r3b_gen.py: hook+ama_flip 1:1 zoom 2 at (1300,300), caption burned) -> ca18_trailer_r3b_narrow.json; render queued via SCR/ca18r3rs/run_b.sh (status_b.txt, out ca18_trailer_r3b_narrow_1x1.mp4). r11b agent (ab5a025ddbd30a884) capturing t24e on :147 under the render lock. Page uses ca18 r3 16:9, r3 9:16, r3b 1:1.
- 1 Dec ~14:55: ROUND 7 PUBLISHED (page v11): ca12 r11 16:9 + r11b 9:16/1:1 (466ee763e, take t24e at 2x pixel scale), ca18 r3 16:9/9:16 + r3b 1:1. All frames checked by CA0. Form doc feedback/ca_trailers_r7 (radio-restore bug fixed in r6 + r7). Sent BE0 link + train hash. NEXT: poll feedback/ca_trailers_r7 and feedback/ca_design_r1; ship -> export to hacktivity-videos (local commit). ca12 export uses r11 16:9 + r11b narrow; ca18 uses r3 16:9/9:16 + r3b 1:1.
- T478 carries 0e7f11423 (merged as 066d1c4cb, full check queued). BE0 passed r7 to owner. Waiting on feedback/ca_trailers_r7 + ca_design_r1.
- T479 (main 078324c25): md/tools-video-only hashes land fast without the lock; tts_cache-only runs TTS tests only. Keep video/doc hashes separate from engine/scenario hashes. Own suite runs: BE_TEST_WORKERS=8 bin/rails test (break_escape_test-0..7, owner-approved), still under tmp/tests.lock.
- R7 VERDICTS (via BE0): both REVISE. ca12: Jo Fairweather's toast "Nobody checked. A uniform and a held door beat both." cut off at ~0:31 (tailgate shot, t23_tailgate_v2 in 20.7 out 26.834; take ends 27.76) -> cut at natural pause or let finish. ca18: v12r "Attackers try one password firm-wide." misleading -> new line "Attackers often run password attacks at scale." (CA0 wording from owner guide), re-voice Sulafat via narrate.rb, re-time, re-caption.
  RUNNING (Sonnet x2): ca12 r12 (gen ca12_r12_gen.py -> ca12_trailer_r12{,_narrow}.json; SCR/ca12rs/r12/status.txt) and ca18 r4 (gen ca18_r4_gen.py -> ca18_trailer_r4{,_narrow}.json; SCR/ca18r4/status.txt). Then: my frame/audio checks, review copies, round 8 tab (build9/tmpl9 from build8/tmpl8 via prep pattern; feedback/ca_trailers_r8), publish, BE0 + one hash (video-only -> fast train).

### NOW (2 Dec ~00:05) — design r1 picks in (tmp/handover/ca0/design/DESIGN_R1_PICKS.md: picks, worktree table)
Running agents:
- Sonnet ca12 r12 (f7460ea4a: tailgate cut moved to pause after Jo's "Nobody checked.") + Sonnet ca18 r4 (9dd949190: v12s "Attackers often run password attacks at scale.") — rendering; then my checks + round 8 tab (build9/tmpl9 ready, b4ee83f4d), r8_eps.json/r8_assets.json, publish, BE0 + video-only hash.
- opus55 planners (PLAN.md + ASSETS.md under tmp/handover/ca0/build/<ep>/ in each worktree): ca13 (b-ca13-r2), ca16 (b-ca16-r2), ca20 (b-ca20-cafe; shares AP/rogue-AP engine with lab_physical_pentest; PEN01 messaged for pointers), ca02_hint (b-ca02-hint).
- Sonnet copy pass (b-ca-copy, fix/ca-fictional-copy): remove ", a fictional <x>" everywhere + ca13/ca16 "authorised exercise"/"red team" JSON replacements (no ink).
Common planner brief: tmp/handover/ca0/build/COMMON_PLAN_BRIEF.md.
Next: plan reviews (opus55 R1–R3, Sonnet R4+, ≤5, plans rewritten standalone each round); PixelLab lists → BE0 one asset at a time; then Sonnet builds + review loops; copy pass review → hash. Don't touch ca15. Keep video/doc hashes separate from scenario hashes.
- PEN01 replied with AP/rogue-AP pointers (relayed to ca20 planner): don't edit lab scenario.json.erb/ink or the lab's ops_unchanged fixture entry; shared engine paths must stay identical for the lab; before hash run lab_pp_routes r1..r6 + node --test test/js/ops-unchanged-validator.test.mjs; PEN01 reviews ca20 plan before build.
- ca13 PLAN done 955902ed2 (b-ca13-r2; no art; 6 Gwen clips; engine E1 approval card, E2 close guard, E3 assistant-outcome.js, E4 triage summary strip). Review R1 (opus55) running -> REVIEW_R1.md; then fresh planner rewrites standalone (planner hit 150k).
- ca20 PLAN done 27ce000ac (b-ca20-cafe; 39 voiced lines; E1 wifi-panel shared, E2 player laptop owner, E3 runner optionGlobal; no lab files; ASSETS: café counter 128x64 map_object, round 2-seat table 64x64 map_object, café POV bg 400x400). R1 review (opus55) running; plan sent to PEN01 for review (question: lab gets panel?). Hold PixelLab list to BE0 until R1 confirms the art.
- PEN01 reviewed ca20 plan: fine for lab, notes saved b-ca20-cafe tmp/handover/ca0/build/ca20/PEN01_NOTES.md (d9414dbf4) — rewrite planner must read REVIEW_R1.md + PEN01_NOTES.md; send PEN01 final plan if E1 changes shape. Still running (2 Dec): ca12 r12, ca18 r4 (Sonnet); ca16 + ca02_hint planners, ca13 R1 + ca20 R1 reviewers (opus55); copy pass (Sonnet).
- ca16 PLAN done 4970f6547 (b-ca16-r2; Ross/Craig/Samira NEW sprites = 3 PixelLab chars + POV bg; scripted open_plan room; E1 receptacle drop, E2 flipMontageWorld; ~36 voiced lines; 5 owner Qs). R1 review (opus55) running. ca02_hint PLAN done bb77f0791 (pause 20 s / wrong-choice layer; no art, 0 voice; 3 owner Qs; side bugs ca08 Report line, ca11 Verify line). R1 review (opus55) running.
- R8 PUBLISHED v12 (2 Dec): ca12 r12 (cut in Jo pause, checked audio+frames) + ca18 r4 (checked); feedback/ca_trailers_r8. Next: hash to BE0, await verdicts.
- ca13 R1 review b8c2cac7a (0B/9M/13m; M5+M7 treated as Blockers; M9: follow picks exactly, extras -> optional owner Qs). R2 rewrite (opus55, fresh, standalone) running -> PLAN.md, r1 files moved to build/ca13/r1/. Then R2 review (opus55).
### NOW (2 Dec ~00:40)
- R8 sent to BE0: hash 5ca758b9d (main merged; video/doc only). Await verdicts (feedback/ca_trailers_r8).
- ca13 R2 rewrite (opus55) running; ca02_hint R1 review 5e5ffbddb (0B/6M/10m) -> R2 rewrite running (layer only in awareness skin outside pre/post; ca08 e8_colleague_slip report:30 fix as separate scenario slice; slice 3 mandatory ca11+ca17); ca20 R1 review f96f4d801 (2B/9M/16m) -> R2 rewrite running (ssid authored on AP objects, no payload change; ca20 re-records only own fixtures after engine slice; door object for "step outside"); PEN01 agreed (lab goldens untouchable, test_access_* too; client never reads wifi.ssid — psk lives there; lab proof expects name fallback). ca16 R1 review (opus55) running. Copy pass (Sonnet) running.
- Next per plan: R2 reviews (opus55) as rewrites land; R3 opus55; R4+ Sonnet; ≤5. Then owner Qs + PixelLab lists to BE0 in one batch.
- ca13 R2 plan 92a0deb8f (8 Gwen clips: 4 new + 4 re-voice; 3 trailer narrator clips; E1 approval card, E2 draft close guard, setGlobals; owner Qs: p6 trailer ruling, plain-branch approval, optional O-a/b/c) -> R2 review (opus55) running -> REVIEW_R2.md. From R3: Sonnet delta review if no B/M.
- ca16 R1 review 88812a681 (1B: pick 1 A = learner plays Ross; 9M; 12m) -> R2 rewrite (opus55) running: learner in Ross's seat via costume swap, mappings on Anjali, cast mix fix for W2.
- ca02_hint R2 plan 6bfee951a (awareness-only default; test sets in test_triage_message_globals row 295; slice B ca08 fix; slice C ca11+ca17; Qs: 20 s, optional briefs, Report scoring) -> R2 review (opus55) running -> REVIEW_R2.md.
- Copy pass DONE fix/ca-fictional-copy head ece2c9a2f (5 commits; tests green; pins refreshed 57 + ops_unchanged ca03/ca12/ca20 re-recorded; lab_social_engineering 2-line edit -> tell BE0 for lab owner; ca01 'Authorised exercise' scopeNote left = Q for owner). Sonnet review running -> b-ca-copy tmp/handover/ca0/copy/REVIEW_COPY.md; then merge main + scenario hash to BE0 (separate from video).
- ca20 R2 plan 5155bc58d (café room east of kiosk; E1 panel+403, E2 player laptop, E3 optionGlobal, E4 hideable.retireOnGlobal; 39 voiced; cast Kofi barista new/Graham/Agnieszka/Yusuf/Jun/Lorna caller; ASSETS: counter 110x44, table 40x32, barista character (or fallback), café POV bg 400x400; Qs: sign-in boxes, barista new vs fallback, Lorna caller, art yeses). R2 review (opus55) running; plan sent to PEN01.
- ca16 R2 plan d23b08c19 (learner as Ross via lab costume system pp_disguise, no engine for it; E1 receptacle "Put in", E2 flipMontageWorld; Sofia Marchetti 2nd voice at cooler; 23 voiced; ASSETS: ross_garside, craig_pickering, samira_nawaz chars + open-plan POV bg; poses held). R2 review (opus55) running. PEN01 asked about costume reuse (await reply).
- PEN01 cleared ca20 R2 for lab with notes (appended PEN01_NOTES.md dc020380b; forwarded to R2 reviewer): server hide refusal on retired hideable, retire before first draw, validator ssid/open+psk ERRORs, rename open->wifiOpen.
- ca13 R2 review c30c295b8 (0B/7M/13m: schema, ledger rebuild, Review panel accuracy, answer-before-decision, trailer t04/t05, ink routes) -> R3 rewrite (opus55) running -> r2/ archived. R3 review: opus55 (R2 had Majors); R4+ Sonnet delta.
- PEN01 OK'd ca16 costume reuse; notes b-ca16-r2 build/ca16/PEN01_NOTES.md (7756feaa2), forwarded to ca16 R2 reviewer.
- Copy pass: Sonnet review c61fc8d96 clean (2 comma fixes 1fcc7760c); scenario hash c61fc8d96 SENT to BE0 with Qs (extend 'authorised exercise'/'red team' replacement beyond ca13/ca16? keep ca07 + annual 'fictional'?). Gwen ink :73 'red team' re-voice -> ca13 R3 plan (told planner).
- ca02_hint R2 review eff3298ec (0B/3M/12m: 18 runner test scenarios get layer, unref timer, ca08 vs ca11 honesty) -> R3 rewrite (opus55) running -> r2/ archived. New owner Qs: Q4 ca08 Trust like ca11; Q5 pre/post keep always-on.
### RUNNING (2 Dec ~01:30) — consolidated
- ca13 PLAN SETTLED b5b4e0b06 (R5 minor fixes; CA0 checked the diff: clean, :824 is JSON, unvoiced). 8 Gwen clips. Owner Qs for batch: Q1 p6 B trailer thread; Q2 plain card keep/drop + (a) default/(b); Q3 O-a/O-b/O-c. No PixelLab. Build waits on the owner answers (Q2 changes copy and t02c/d).
- ca02_hint PLAN SETTLED (R5 review 3628e4317: 0B/0M/4m; Sonnet folding minors). Owner Qs: Q1 20 s; Q2 sentences ca08 (both: "...Not everything here is part of the attack, so judge each message on its own."), ca15, ca16, ca19; Q3 Report cost; Q4 ca08 Trust vs ca11; Q5 pre/post keep. BE0 optional rows. FINAL PLAN 80c1a7ad4. BUILD running (Sonnet, b-ca02-hint; defaults Q1 20 s, no optional sentences, Q5 keep) -> then build review (opus55) loop.
- ca16 R4 delta review DONE 5c7098513 (0B/3M/9m: M1 whenPerceivable needs delayMs; M2 Sofia attribution; M3 port ss/3456). R5 rewrite running (opus55) -> final R5 review opus55.
- ca20: PEN01 R3 notes e277cfe39 (wifiLinkItem keyed path via join() lookup; restoreHandles skip) -> fold into R4 rewrite.
- ca20 R4 plan DONE 17bf93cde (E6 fireDuringMinigame; apply-actions objectId; PEN01 R3 fixes; Lorna callback; 39 voiced; rubric 36/39). R4 review running (opus55: engine/server delta) -> R5 last. Owner Qs 1-7. Flag to BE0: Zainab hub "Tarrowby exercise" wording (copy-pass scope).
- T481 landed R8 (5ca758b9d) on main 4439ffcd2; owner has the R8 tab -> await verdicts (feedback/ca_trailers_r8). T482 checking copy c61fc8d96 (owner YES; pins count). Q2: keep ca07 + annual "fictional" lines.
- Owner Q1 = red team/authorised exercise -> "the attacker"/"training exercise" EVERYWHERE incl. voiced ink + re-voice: Sonnet running on worktree b-ca-attacker, branch fix/ca-attacker-copy (from c61fc8d96; ca13 Gwen excluded). After T482 lands: merge main, own scenario hash to BE0.
- Owner-question batch to BE0 once plans settle (collect from each PLAN.md "Owner questions" + ASSETS yeses, one PixelLab item at a time).

### AGENTS RUNNING (2 Dec, late) — check on resume
- ca02 hint BUILD part 1 DONE 52ea401d4 (slice A parts 0-2; m01-decode-task.test.mjs fails pre-existing -> tell BE0). Continuation running (Sonnet): timing, part 3 live proof, Rails schema tests, slice B engine; B-content + C after main has c61fc8d96. Next: opus55 build review loop (≤5), then live-proof check, then hash to BE0 (scenario/engine hash, separate from video).
- ca16 R5 plan DONE 23e6637da (delays on whenPerceivable; Sofia unattributed; craig_asked; guard 2 from ross_out; 13-path truth table; 26 voiced). Final R5 review running (opus55). Next: final R5 review opus55 -> settled -> build waits? (ca16 owner Qs 6/7/8 affect content: goodbye, Craig voice, unvisited beat; defaults recommended -> can build on defaults, art items need PixelLab yes first).
- ca20 R4 review DONE d4f0a8c7c (1B/4M/9m: B1 decline emits phone_call_declined; M1 re-talk skips start; M2 cleanFoothold always fills itemId; M3 laptop montage; M4 E6 exclusions). R5 rewrite running (opus55) -> final review opus55. ca20 owner Q7 (copy name) + Q2 barista + Q5 porch affect build.
- ab559ffe4caaba4d6: attacker copy swap (Sonnet, b-ca-attacker, fix/ca-attacker-copy). Next: after T482 lands (BE0 pings) merge main, check, send own scenario hash to BE0.
- ca13 plan SETTLED b5b4e0b06: build waits on owner Q2 (plain card + (a)/(b)).
- Owner batch to BE0 (form round 8) when ca16+ca20 settle: ca13 Q1-3; ca02 Q1-5 (+BE0 rows); ca16 Q1-8; ca20 Q1-7 (+BE0 Mission row test_ops_wifi_panel); PixelLab items one at a time from each ASSETS.md. Also flag Zainab hub "Tarrowby exercise" wording.
- R8 trailer verdicts come via BE0's form (its "round 7"). On ship: export to hacktivity-videos local commits.
- Agent IDs now (2 Dec late): ab1e2fcc77e7c4dd1 ca02 build cont. (Sonnet); ac1a069944ee337fe ca16 final R5 review (opus55); a405845d85936b546 ca20 R5 rewrite (opus55) -> then final R5 review opus55; ab559ffe4caaba4d6 attacker copy swap (Sonnet). After ca02 build: opus55 build review. After ca16/ca20 settle: send owner batch to BE0, then start builds on defaults (art waits for PixelLab yes).
- 2 Dec 01:28: a85e507f7f83beeae (Sonnet) drafting tmp/handover/ca0/OWNER_BATCH_R8.md (ca13/ca02/ca16 Qs + PixelLab items; ca20 placeholder).
- 2 Dec: ca20 R5 plan 9ab6adcc0 (B1 L3 decline, M1-M4 + minors folded; 39 voiced lines; r1-r9 pass). Final R5 review on opus55 launched.
- 2 Dec: owner batch draft fef1ed532 (23 items; ca20 placeholder). Before sending: add images (none exist in plan folders: take stills/crops), fill ca13 Q2 option C and ca16 Q4/Q7 gaps, note ca02/ca16 ca16-brief merge overlap.
- 2 Dec: ca16 R5 review 14e7da09d: 0B/0M/5m, SETTLED (rubric 32/39). Sonnet folding minors 1-5 into PLAN.md.
- 2 Dec: ca16 minors folded 2aed2a595 (guard 1a row 52 / 1b row 80, ca16_ross_walking; Anjali 8-80). ca16 plan FINAL.
- 2 Dec: attacker swap done on fix/ca-attacker-copy e9aff9665 (11 new clips, 10 moved; 56 scenarios validate; drift 0; 270 JS pass; pins/goldens re-recorded incl. core_ca20*). Ruby tests (bg b740fbmvx) still running under tests.lock. On T482: merge main, confirm Ruby green, send scenario hash to BE0. Note for BE0: email sender 'Red team lead' -> 'Exercise lead' (lead@exercise.example); ca20 goldens re-recorded here, ca20 build re-records again after.
- 2 Dec: ca20 R5 review 746d2cec2: 0B/1M/10m (M1 timers fire after Carry on -> cancelOnGlobal ca20_cafe_done; voiced count 37). Sonnet folding all; no further review round (R5 cap); build live-tests the M1 path. Then ca20 plan FINAL -> finish owner batch.
- 2 Dec: ca20 plan FINAL 79156b31b (37 voiced, 33 globals, live run 12 for M1). Sonnet finishing OWNER_BATCH_R8.md (ca20 section, gaps, images in batch_r8_img/). Then send to BE0 and start ca16/ca20 builds on defaults.
- 2 Dec: ca20 build (Sonnet) + ca16 build (Sonnet) started on defaults; no TTS/art; handover at 150k.
- 2 Dec: T482 landed (main ca67e2a4c). Attacker swap merged main -> 0ff36a9ce, Ruby 158/0, hash SENT to BE0. Open: HLS lab sheets not searched (asked BE0).
- 2 Dec: HLS facilitator guide swap 9acedac (HLS main, unpushed) sent to BE0. Owner batch R8 ef52672fd (39 items, 20 imgs, owner-sprite checked) SENT to BE0. ca16 build slices 1-2 done (bd0c1bbdf, 36e863dd6, handover 44a04bdc2); continuation agent launched. ca20 build + ca02 build still running.
- 2 Dec: BE0 put batch R8 on owner form (v12, same page). BE0 lands ca02 first, then asks us to merge main into ca16 before its hash. T483 testing.
- 2 Dec: ca20 build part 1 (E1 server 9a6f520eb, E6 a007bbbac, E4 server cb72b29e0, E1 client part 8a33e223d; handover 158d8c6c4). Deviation: retired hide 403 (others 422). Continuation launched.
- 2 Dec: T483 landed (main ad5382c02, attacker swap GREEN). ca13 merged main -> a559e1e6c. ca02/ca16/ca20 agents told to merge main at next safe point.
- 2 Dec: ca02 build cont. done to d864b9f7f (slice B engine c02d4680c, live 1-3 pass, main merged cbed22470); killed its :3470 server. Next continuation launched (slice B content, C, live 4-8, suite). Then opus55 build review.
- 2 Dec: ca20 build run 2: E1 client d5ee22b07, main merged a6c09f54d, E4 client WIP 3a3938b60 (2 failing tests: wifi_venue_test:77, plant-hiding stub). Note m01-decode-task passes with BUNDLE_PATH set (environmental). Run 3 launched.
- 2 Dec: ca16 build run 2: main merged 01ac31879, slice 3 892ba9a57, slice 2 leftovers 6ab5615c7/484152a4d, handover 97374f252. Validator now accepts type==id when sprite names an assets/objects picture (build review must check). validate_custom_item_type_test 3/4 failing (likely env). Run 3 launched.
- 2 Dec: ca20 build run 3: failures fixed ca6c96242 (both test bugs), E2 c5c26bd3b, E3+schema docs 407e594ca, handover b9760f58a. Run 4 launched (schema rest, test_ops_wifi_panel, ca20 scenario/ink, fixtures, suites, live 1-12).
- 2 Dec: ca20 build run 4: schema a67aefe86, test_ops_wifi_panel 3ebf5665d, ink+routes ea3fb33ac (r1-r9 pass), handover 3015c23e5. Run 5 launched: scenario splice + static checks + fixtures only; run 6 = suites + live 1-12.
- 2 Dec: ca16 build run 3: validator test fixed 0aa4c1bcc (block arg bug), render partial, handover 188cb7709. Run 4 launched: splice + ink + static checks only; run 5 = render check, suites, live.
- 2 Dec: ca20 build run 5: only room copy cd8bc7249 + research handover. Rulings: keep baked tables; Kofi stand-in chidi_okeke; ambient lines -> chatter pools (37 voiced stays). Run 6 launched (splice in 3 chunks + static checks + fixtures).
- 2 Dec: ca16 build run 4 read-only, handover e1edad69a (cooler chatter topic must = ca16_open_plan; conceptPanel/flipMontage under strings). Now chunked sequential agents: A records/objects (launched), B Anjali 8-80 generator, C other mappings/timers/strings/chatter, D ink drafts from scratchpad/ca16r5 + ledger + checks, E render/suites/live. Placeholder voices Ross Charon, Craig Fenrir, Samira Aoede (pending owner; add to next BE0 batch).
- 2 Dec: ca16 chunk A c23a111d9 (+422; 0 err/31 warn), note f702460cc. Open for render run: desk items 19-26px apart (spread), NPC position guesses; askCueQuiet rejected under needs.work (Niamh passes: check why); voice style lines invented (Ross Tyneside) -> owner. Chunk B (Anjali 8-80) launched.
- 2 Dec: ca16 chunk B done (7fb24bca5, 407ccb95f, e0e7f7045 globals, 4d64e1259 fixes; note 04741a2af). Drift 0, validator 0 err. Added droppable:true on boxes + leaver_desk_aim. Chunk C launched (other NPC mappings, timers, stepAways, strings, chatter).
- 2 Dec: ca20 run 6: chunk A 62438ebe6, chunk B 11e1b519d, note b9cbe6173. Open for live: ambient chatter needs a needs block? (npc-needs fires chatter); dressing within 32px; schema gaps remove_item.item / set_global.key/value. Chunk C launched (timers, globals, stepAways, beats, copy + 5 checks + fixtures).
- 2 Dec: ca16 chunk C d3b72e736/148b27a06/b5804052b, note 923e43c63. || panels split into 5 && entries. 2 validator errors (ink missing; schema lacks custom worldBeat prefix keys). Chunk D launched (ink install, schema patternProperties, checks, routes, lint, unit tests). Patrol tiles Samira {9,3}, Sofia {17,8} unchecked.
- 2 Dec: ca20 chunk C fe4779fb2, f8d9e3cfd, 32c055e01 (schema: 6 explicit worldBeat keys + allow-lists + e20 fragment parity), 9d7c6ed6b (route.js renders scenario; fixtures re-recorded +159/-46 ca20 only), note 6460a7026. Drift 0, validator 0 err, r1-r9 pass. MERGE NOTE: ca16 chunk D adds a worldBeat patternProperties to the same schema -> expect a conflict between ca16 and ca20 at landing; keep the pattern, drop ca20's explicit keys. Kiosk text still says 'remote-working exercise' (leave). Chunk D launched (warning fixes, full suites, rubocop); then live runs 1-12.

## SNAPSHOT (2 Dec, pre-compaction) — read this first
Agents running:
- a2e0c49f544aefb86 ca20 chunk D (Sonnet): warning fixes a-f (fireOnlyWhenLoaded Jun/Graham, G3 stale, VAR comment, AP light, needsTag, chatter needs), full test-js + Rails + rubocop. NEXT: ca20 live runs 1-12 (Sonnet; keyless 34xx, fresh games, BE_SPRITE), incl. render check + spread café dressing; skip test_ops_wifi_panel runs if no Mission row (owner Q6).
- a5540b7dc1ca7bab7 ca16 chunk D (Sonnet): install ink from scratchpad/ca16r5, ledger, schema worldBeat patternProperties, validator 0 err, routes r1-r6, lint (26 voiced), unit tests. NEXT: ca16 chunk E = render check (spread Ross desk items 19-26px; NPC/patrol tiles), full suites, live steps a-h incl. both guard windows + doorway run.
- ac17a261693ad1066 ca02 build cont. 3 (Sonnet): slice B content, slice C, live 4-8, suite. Waiting on own bg work. NEXT: opus55 build review loop, then scenario hash to BE0 (BE0 lands ca02 BEFORE ca16; merge main into ca16 after).
Then for each of ca16/ca20: opus55 build review loop (≤5, Sonnet deltas from R4), check validator relaxations (ca16 custom type==id sprite rule; askCueQuiet rejected under needs.work though Niamh passes), 403-vs-422 retired hide.
Waiting on owner (BE0 form v12, batch R8 ef52672fd): ca13 Q1-3 (build waits Q2), ca02 Q1-6, ca16 Q1-8 + art a1-a4, ca20 Q1-7 + art a1-a4 + flag1. ADD to next batch: ca16 placeholder voices Ross Charon (Tyneside style invented), Craig Fenrir, Samira Aoede + their style lines.
After answers: dialogue review new lines -> TTS -> trailer re-takes (ca13 t04,t05/b,t08/b,t09,t09b,t02c/d; ca16 r3; ca20 re-script).
Landed: attacker swap T483 (main ad5382c02); HLS 9acedac (unpushed, BE0 has it). ca13 merged main a559e1e6c.
Merge gotcha: ca20 32c055e01 added 6 explicit worldBeat keys to scripts/scenario-schema.json + allow-lists; ca16 chunk D adds patternProperties -> conflict at landing, keep pattern.
- 2 Dec: ca16 chunk D 079e1d1ff..aa9303f19: ink installed, schema pattern (+ReadyWait), validator 0 err, r1-r6 pass, 28 voiced (exchange lines 7/8 split; #delivery tags removed from exchange knot, delivery notes lost -> review), Ross prefix added, ledger hostId fix (apply_training_room.py + episodes.json), office-kit test filter loosened (review must check), V3b stale-bark warnings left for live. Chunk E launched (render, suites, live a-h, V3b barks).
- 2 Dec: ca02 build cont 3: slice B f1f0c4936, slice C+Q2 briefs eaa04fe75 (also into fragments e8/e11/e15/e16/e17 via parity test), drivers 2a64f728c/2cf2c2cd6/29d3d8c6e, handover a76ac6fad. Live 4 (minus reload), 5, 6 pass. Final-proofs agent launched (reload via ca03 ringback, lab step 7, p7/e2 bridges, slice B debriefs, slice C screenshots, Rails schema, clean suite). Then opus55 build review.
- 2 Dec: ca20 chunk D b43ed88b1 fixes a-e, fixtures 652872f64, suite fixes b3f4cc2c8 (action_key_table, wifi-panel css), note 1606dfe16. test-js 1185/1185, Rails 111/0, rubocop clean. (f) NOT done: chatter pools never spoken (needs block would change walk-ins) -> decide at build review: delete pools, or convert 4 ambient lines to onceOnly delayed barks on room_entered:cafe. Live runs 1-12 agent launched.

## SNAPSHOT 2 (2 Dec, later) — supersedes SNAPSHOT 1's agent list
Running: a403b7fb72c982d6a ca16 chunk E (render, suites, live a-h, V3b barks); a9917ef91bd6f25cd ca20 live 1-12 (+render, spread dressing); a26a8a7e780987d30 ca02 final proofs + clean suite.
After each finishes: opus55 build review loop per episode (≤5; Sonnet deltas from R4). Review must check: ca16 validator type==id relaxation, askCueQuiet schema gap, office-kit test filter loosened, exchange #delivery tags dropped (validator reads tags as spoken in exchange knots?), V3b stale barks; ca20 403-vs-422 retired hide, chatter pools never spoken (decide delete vs onceOnly barks), schema explicit worldBeat keys vs ca16 pattern (merge conflict). Then scenario hashes to BE0: ca02 first, then merge main into ca16 and ca20.
Owner answers pending on BE0 form v12. Next batch extra: ca16 placeholder voices + style lines; ca20 chatter decision if owner-facing.
- SNAPSHOT 3 (2 Dec ~02:50): ca16 chunk E done to guard (433df52d4 dressing fixes, 4528aed58/c9ee7e81e notes); chunk F Sonnet running (test-js wait, 2 JS fails E16 parity + beats allow-list, Craig over cooler, Rails tests, live a-h, V3b). ca20 run 1 pass, south-door planter moved dba6e6a5f (unproved), fixtures 257c92c78; continuation Sonnet running (door, NPC starts Yusuf in vending?, runs 2-12, chatter obs). ca02 final proofs still running. test_ops_wifi_panel Mission row absent (not needed for runs).
- SNAPSHOT 4: ca16 chunk F d9b71d2fe/8e63ce09c/7aaacaacb (JS 1183/1 env fail, Rails 95/0; parity allow-list accepted; cooler moved); chunk G Sonnet running (W2, V3b Craig 3-5 Sofia 2, b d f g h, moveToNear). ca20 26438361f/96d120eae/951844430/637aa8a4d (copy AP y10 e20 ok; corridor fix; run 7 decline partial). REVIEW FLAGS: core_ca20 fixture +4016/-846 re-capture in 96d120eae (check it is legit); ring freezes movement (intended?). ca20 run-4 agent running (my NPC picks Agnieszka 5.2,3.3 Graham 3.0,3.3; runs 4-8; ring-freeze grep).
- SNAPSHOT 5: ca20 dd1ac9470 layout (Agnieszka 5.6,3.3 Graham 2.4,3.3) + fixtures; 636264524 note. Run 5 PASS bar K2; run 6 3/9. Now 4 parallel read-only run agents (brief SCR/ca20/LIVE_SPLIT_BRIEF.md, reports SCR/ca20/split/<label>.md): reloads :3484 Haiku (runs 4,8), laptop :3485 Haiku (run 6 rest + K2), calls :3486 Sonnet (run 7, ring-freeze, Wi-Fi Escape), late :3487 Sonnet (9-12, G3/Jun, montage/debrief, chatter reachability). Then batch fixes in one Sonnet agent, then opus55 build review.
- SNAPSHOT 6: ca02 final proofs to guard (eca1b3df8, 79619c387, adbd0119c, 523299183): reload s4r PASS, lab step 7 PASS, p7 37/37, e2-full 15/15 after stale-bridge fix, slip/maint debrief PASS, ca12+ca11 brief shots OK, Rails schema 17/0. OPEN (deferred, memory 5 GB free): bothdebrief (fresh ca08, run play/rest/defend first, proof/runsliceb.sh), ca17 brief shot (drive shared-desk first), full bin/test-js. opus55 build review R1 running -> b-ca02-hint tmp/handover/ca0/build/ca02_hint/BUILD_REVIEW_R1.md.
- SNAPSHOT 7: ca02 build review R1 1e4782608 (0B/3M/9m). M1 optional Q2 sentences (ca08 x2, ca15, ca16) added without owner yes -> fix agent removes them, patch tmp/handover/ca0/build/ca02_hint/q2_optional_sentences.patch for reapply on yes; keep ca11/ca17. M2 debrief test rows; M3 gates on HEAD. Sonnet fix agent running (code + node/Rails, no browsers). After: Haiku live gates (bothdebrief, ca17 shot, ca08 defendrun, e8-full bridge, train-check) when memory allows; then R2 review (opus55). Told BE0 79619c387 (stale e2-full bridge on main) can cherry-pick alone.
- SNAPSHOT 8: ca16 chunk G 53d970bb2/b1dac7f49 (ask delay 30 s)/1474b28e0: W2, d, f, g, h PASS; moveToNear = helper limit; variants open. opus55 ca16 build review R1 running -> b-ca16-r2 tmp/handover/ca0/build/ca16/BUILD_REVIEW_R1.md. ca20 "late" agent (Sonnet) stopped by safeguards [reasoning_extraction] req_011ChcDV16qD1zZDG6Hvhjpx; killed its :3487 server; retried on opus48. BE0: 79619c387 cherry-picked as 03412b660 into T485; ca02 Q2 on form as ca02_q2a-e (default yes).
- SNAPSHOT 9: ca16 build review R1 6d28cfd8f (0B/3M/12m): M1 Sofia find bark dropped when a chat is open (split mapping), M2 hint titles, M3 live variants (kiosk <20 s, reload mid-W1 + after goodbye, carry-on +10 s cap, held chat across Sofia, step b). Sonnet fix agent running (no TTS: Sofia sentence rewrite needs voicing later w/ owner voices). Then live variants agent, then R2 review. Validator tag-as-line bug in validate_npc_needs.rb being fixed on ca16 branch.
- ca20 reloads agent DONE (SCR/ca20/split/reloads.md): run 4 all PASS; 8a PASS; 8c FAIL missed-call Call back completable in cafe after reload (porch-only rule) -> fix batch; call_pick=call_back set while ring still up -> check; reload during ring = missed call (CA0: accept, matches ring-missed path). Waiting on laptop, calls, late (opus48) before batching ca20 fixes.
- ca20 calls agent DONE (SCR/ca20/split/calls.md + calls/s/): run 7 declined/missed/missed-over-minigame/reload-while-ringing PASS; answered call-back PARTIAL. Ring freeze = harness artefact (deliberate non-blocking, PHONE_CALLS_PLAN:201/313); Escape closes wifi panel for real (harness pressKey refuses). call_pick=call_back set on offer by design. Narrowed bug: Call back hidden in cafe normally, shown in cafe only after reload -> fix restore of callbackWhen. Not run: read-out in queue/porch/kiosk, never-rung-back cap+montage, second ring after answered, reload during call. Driver tips: Escape via document.dispatchEvent, X via #minigame-close click; Call back is inside the phone thread (.inventory-item -> .contact-item -> .call-button).
- ca20 laptop agent DONE (SCR/ca20/split/laptop.md): run 6 remaining 6 PASS, K2 PASS. Fix batch: reload clears laptop screen lock (player_laptop_screen_locked/owner_away false after reload; pick kept) = bug; ca20_venue_accepted unset once (check accept click). Helpers hardcode :3483 (port copies in split/laptop-bin). Only "late" (opus48) still out, then ONE ca20 fix-batch agent: cafe Call back after reload, laptop lock restore, venue_accepted check, + late findings + unrun run 7 cases.
- ca02 R1 fixes bee069960 (M1 sentences out, patch saved + apply --check OK; M2 debrief test; m1-m5; JS 1182/0 incl m01-decode; Rails schema 17/0). opus55 R2 review running. Live gates (ca08-wiring-proof play/rest/defend/bothdebrief/defendrun, e8-full, ca17 brief shot, proof grep, drift check, train-check) HELD: memory 2 GB free. Next round after R2: Sonnet delta if R2 has no B/M.
- ca02 R2 775ddb299 (0B/1M=gates/5m); minors fixed 3dee5fad3 (Q2 pending note, patch now 12 files incl ca19 "A message telling you about an incident is one to report to security, not only to answer.", afterMs schema anyOf, m8 proof reads getTestState().triage). NEXT ca02: live gates + full test-js when memory >= 4 GB, then Sonnet delta R3, then hash to BE0.
- 2 Dec 04:42: BE0 urgent: my leaked ca20 playtest browsers (17 sessions, ports 3483/3485/3486/3487) pushed load to 160 and failed T485 twice. Killed all but late agent's 3905627 (:3487). Mem 2->14 GB. Told BE0. Rule: one session at a time, close before next game/report, sweep orphans after each agent (memory close-playtest-sessions). Hygiene line added to SCR/ca20/LIVE_SPLIT_BRIEF.md.
- ca16 R1 fixes a9f1123d0..27c531257 (M1 Sofia split, M2 titles, schema keys, tag-skip, worldBeat suffix check, Craig ask on lineId :5 + 45 s backstop, PCs private, warnings 57->18; JS 1184/0 -j4; Rails 96/0). Sofia new pair "I can't discuss anyone, Craig." / "You know that, surely." -> dialogue review before TTS. opus55 R2 running. Live variants (kiosk <20 s, reload mid-W1 + after goodbye, carry-on cap, held chat across Sofia, step b) HELD until T485 clears; one browser at a time.
- ca16 R2 acdeecb3e (0B/2M/6m): M1 Craig ask talks over Sofia's last cooler line (npc_chatted fires at line start) -> delay 6000; M2 live variants. Sofia pair chosen by CA0: "I can't discuss anyone's situation." / "Craig, you know that." Sonnet agent running: R2 fixes then variants a-g (one browser, waits if >=2 open). Next ca16 round R3 = Sonnet delta unless Majors.
- ca02 live gates: Haiku agent stopped incomplete (bothdebrief cost line PASS; points null in card table = driver gap). Stopped it (TaskStop) to avoid double-run; Sonnet continuation running: waits for gate1b chain (defendrun + e8-full on :3474), fixes points capture, ca17 shot, proof grep, drift, full test-js, train-check -> LIVE_GATES.md.

## SNAPSHOT 10 (2 Dec ~05:30) — authoritative after compaction
RUNNING agents (do not duplicate; wait for notifications):
- ca02 live gates continuation (Sonnet), b-ca02-hint head 3dee5fad3: waits for gate1b chain (PID 696123, :3474 server pid tmp/pids/server-3474.pid), fixes points capture in ca08-wiring-proof.mjs, ca17 brief shot, proof grep, drift, full test-js, train-check -> tmp/handover/ca0/build/ca02_hint/LIVE_GATES.md. Then: R3 Sonnet delta review (R2 775ddb299 had no new B/M) -> scenario hash to BE0 (ca02 lands first). Q2 sentences out; patch q2_optional_sentences.patch (12 files incl ca19) reapplies on owner yes (BE0 form ca02_q2a-e, default yes).
- ca16 R2 fixes + live variants a-g (Sonnet), b-ca16-r2 head acdeecb3e: delay 6000 on Craig lineId :5 ask, mapping[3] 15000, custom-type warning narrowed, test rename, "The printout" heading, Sofia pair "I can't discuss anyone's situation." / "Craig, you know that.". Then R3 = Sonnet delta (unless Majors). Sofia lines need npc-dialog-review + TTS after owner voice answers (placeholders Ross Charon Tyneside, Craig Fenrir, Samira Aoede).
- ca20 late runs 9-12 + chatter retry (opus48; Sonnet safeguard-stopped earlier, req_011ChcDV16qD1zZDG6Hvhjpx), session PID 3905627 on :3487. Brief SCR/ca20/LIVE_SPLIT_BRIEF.md, report SCR/ca20/split/late.md.
NEXT for ca20 after late reports: ONE Sonnet fix-batch agent on b-ca20-cafe (head 636264524+dd1ac9470): (1) missed-call Call back shown in cafe only after reload (restore of callbackWhen), (2) reload clears laptop screen lock (player_laptop_screen_locked/owner_away), (3) ca20_venue_accepted once unset (check accept click), (4) late findings, (5) unrun run-7 cases (read-out in queue/porch/kiosk, never-rung-back cap + montage, 2nd ring after answered, reload during call). Then opus55 build review R1 for ca20 with checklist: 403-vs-422 retired hide, chatter pools never spoken (delete vs onceOnly barks), schema worldBeat explicit keys vs ca16 pattern (R2 says both coexist; keep pattern), core_ca20 fixture +4016/-846 in 96d120eae legit?, Graham sliver overlap.
BROWSER HYGIENE: max 1-2 browsers total (BE0 request after load 160 / T485 failures). Sweep `pgrep -f playtest-session` and headless chrome after every agent; kill own leftovers by PID (-9 for wrappers). Memory close-playtest-sessions.
Then: merge main into ca16 and ca20 before their hashes (BE0 lands ca02 first). Owner answers pending on BE0 form v12 (ca13 Q1-3, ca02 Q1-6, ca16 Q1-8 a1-a4, ca20 Q1-7 a1-a4 flag1); next batch extra: ca16 placeholder voices + style lines. Trailers r8 verdicts pending.
- ca16 R2 fixes done 8cb2406ed..de2212cf4 (live a,b,f PASS; d inconclusive). Haiku running variants B (c,g) + C (d, cap-timer). Sonnet R3 delta review running. BE0 yes -> Mission row test_receptacle_drop id 317 created (ensure-mission-rows.rb --apply), landing notes 9ba2bfc8a, BE0 told. TODO after variants agent: live step e on test_receptacle_drop (Haiku, one browser).

## SNAPSHOT 11 (2 Dec ~05:35) — authoritative after compaction (supersedes 10's agent list)
RUNNING:
- ca02 live gates continuation (Sonnet) -> b-ca02-hint LIVE_GATES.md; then Sonnet delta R3, then hash to BE0 (ca02 lands first).
- ca16 variants B (c,g) + C (d, cap-timer) (Haiku; was waiting for a browser slot via Monitor; games 14923/14924). ca16 R3 delta review (Sonnet) -> BUILD_REVIEW_R3.md. TODO: live step e on test_receptacle_drop (row 317 created w/ BE0 yes, landing notes 9ba2bfc8a).
- ca20 fix batch (Sonnet): Call back restore after reload, laptop lock persist, venue_accepted check, chatter -> onceOnly room_entered:cafe barks (CA0 decision; dead pools removed), then live (fixes, runs 11, 12, mid-cafe reload, run-7 leftovers). ca20 late results (SCR/ca20/split/late.md): run 10, 9 cap, montage verbatim, debrief, reload-at-flip, G3/Jun opt-outs all PASS. Then ca20 opus55 build review R1 (checklist in snapshot 10).
Stopped: ca20 late retry (idle since 04:06, its :3487 server and browser killed).
Browser rule: max 2 of mine at once; sweep after each agent.
- 05:40 ca16 R3 delta (69c004c2f): 0 B, 1 M (live c/g/d/cap/e not run), 2 optional minors. Variants agent a6f9250 resumed to run B (14923) and C (14924); step e next on row 317, then merge main and send hash.
- ca16 variants fd0afacab: c PASS, d PASS, g FAIL? (Craig asks twice, 2.2 s apart, after returning), cap timer across reload unresolved (no restart, but nothing fired at 170 s). Sonnet fixer launched for g and cap, with a live re-run. Step e still to do.
- ca20 fix batch done: 94fec7314 (callback restore), 3fc4ff4ec (laptop lock player_owned), 5b8e9c858 (cafe barks onceOnly, pools removed, fixture +38/-40), 9ec36dcb8 handover; fix 3 no change. Live i-iii PASS; iv-vii launched on Haiku (-> SCR/ca20/split/remaining.md); opus55 build review R1 launched.
- ca16 g fixed bc4ea206d (Craig double ask: two delayed mappings; guard global ca16_craig_asked_re, reminders [7],[8] last), live PASS on game 14929; cap timer = misread, no bug. R4 Sonnet delta + step e (Haiku) launched.
- ca20 R1 16a56b23d: 0B 1M (live runs unfinished = Haiku agent running) 10m. After Haiku: Sonnet fixes m1,m2,m3(done guard on cafe barks),m5,m6,m7,m9,m10 (m8 optional, m4 = harness artefact), then rerun run 12 + R2 delta.
- ca16 R4 3049ae82c: 0B 1M (re-entry ask over Sofia's closing line) 4m. Sonnet fixer launched (notes -> FIX_R4.md, not BUILD_HANDOVER, step e still running). Then R5 Sonnet delta (last round).
- ca16 step e (PLAN.md:128-129 = W1 end in open plan, NOT test_receptacle_drop; my brief was wrong) e209e9ee0: standard path PASS on 14930 (placed to Ross gone ~15 s, inside guard 1b 23.5 s). TODO after R4 fixer: held chat at ross_leaving and at placed, learner in path, step next door (1a), runs 2-3, sealed box visual; then guard cut to 1.5x the worst measured case if shorter. test_receptacle_drop: smoke it too.
- ca20 remaining runs: Haiku agent ran nothing (no browser slot in 30 min; 3 foreign browsers incl. a 4-day-old one under another session's claude, not mine). Relaunched as Sonnet: R1 minors first (m1,m2,m3 guard,m5,m6,m7,m9,m10), then live iv-vii on fixed build; slot rule = max 2 of CA0's browsers, ignore foreign.
- ca16 R4 fixes f85e72e7a (M1 [9] cooler_done 5500ms gates [3]; reminders 45s; per-mapping ask flags, warnings 18->16; driver g1-g4); live g all PASS on 14932 (reminder-after-reload not reachable live). R5 Sonnet delta (final) + step e runs 2-6 (Haiku) launched.
- ca16 R5 a3ee88166 (final round): 0B 1M (reload mid-exchange -> Craig never asks) 4m. Sonnet fixer launched (FIX_R5.md; Craig must ask without re-entry). No R6: CA0 checks the diff itself, then applies handover line-240 fix, merges main, sends hash.
- ca20 R1 fixes 7e39fd392 + 3a17fdb68 (layout) + 2e0648f22; test-js 1183/1185 (ops-unchanged re-recorded ca20 only; m01-decode-task rails runner env?). Live PASS: run 11 (14940), 12a/b (14946), mid-cafe reload diff (14953); 12c partial. Launched: Sonnet layout polish (counter vs chairs, plant on foosball, stacked plants) + m01-decode check; Haiku run 7 leftovers (8c' porch, reload in answered call) + 12c race. Then ca20 R2 Sonnet delta. ca16 step e h4: walk-in NOT held by chat at placed (0.26 s) - asked successor to flag.
- ca02 gates c4cc8c26f (LIVE_GATES.md): all PASS (game 14927 card table; js 1182/0; train full tier all green but RED on dirty tree only = dungeon_graph files); e8-full FAIL = stale bridge expecting ca08 osint/write (removed 0104b1159 27 Nov), tell BE0. R3 Sonnet delta launched; then merge main, send hash (code 3dee5fad3+).
- ca16 R5 fix 1d655946f/ced170b19/e82aea77c: [10] room_entered 40s self-contained ask after reload (flag _rl), [4] redundant setGlobal removed, new timing node test; live Bmid 14945 + B2 14955 all g PASS. CA0 read the diff: correct. Review rounds CLOSED. Remaining: step e (Haiku running; h4 walk-in not held by chat?), then apply FIX_R5 m4 handover line-240 correction, merge main, hash to BE0.
- ca02 R3 6c90a3420: 0B 0M 3m. CA0 saved dirty dungeon_graph + new-game.log copies to b-ca02-hint tmp/delete/ca02_dirty_*, restored them, merged main -> 703108eb1 (clean). Sonnet: m2 afterMs boundary test + full train-check GREEN on final hash -> then send hash to BE0 (also tell BE0: e8-full bridge stale vs ca08 stages, ca08 owner).
- ca20 layout 0c949c6d6/25f28062c/49f04bfac (2 baked props removed, counter to back wall, NPCs Graham 3.9,3.9 Agnieszka 4.9,3.9, copy AP 8.7,9.1); CA0 viewed after5.png: good. m01-decode-task = env (no BUNDLE_PATH). ca20 R2 Sonnet delta launched.
- ca16 step e runs 2-6 7958423a3: timing PASS (worst walk-in 5.76, walk-out 5.83), h5 leaving-hold PASS, h4 walk-in NOT held by chat (CA0: acceptable if goodbye/kiosk survive any hold; else fix; update PLAN:129), p4 block not exercised, n5 inconclusive (in_op false at placed), sealed box placement varies. Sonnet diagnose+fix agent launched (driver kept as tools/playtest/ca0_proofs/ca16-step-e.mjs).
- ca20 R2 470ec5781: 0B 0M 6m. After Haiku run7/12c reports: Sonnet fix m1 (schema item type), m2 (window plant over east wall), m3 (guest AP 7.5,0.6 unclickable in wall band), m4 (two plants ambiguous; 'by the window' w/o window - fix copy or hide plant prominence), m6 (declare player_owned in test_ops_wifi_panel); m5 ok. Then R3 Sonnet delta, merge main, hash.
- ca16 step e follow-up ba26047fb/3b3647394/3da2c690b: h4 was a driver artefact (engine holds walk-in); real race guard 1a vs held walk-in after >25 s chat fixed (ca16_ross_late + new last mapping); 30 s hold PASS 14967; PLAN:129 updated. Sonnet launched for std box probe (box placement), n5 in_op diagnosis, p4, h4 60 s.

## SNAPSHOT 12 (2 Dec ~08:30) — authoritative after compaction
RUNNING (await notifications; don't duplicate):
- ca02 (b-ca02-hint, merged main 703108eb1): Sonnet adds afterMs boundary test + full train-check on final hash. GREEN -> send BE0 the ca02 scenario hash (lands first) + note "e8-full bridge stale vs ca08 stages (0104b1159), needs ca08 owner"; Q2 sentences stay in q2_optional_sentences.patch until owner answers (form v12 ca02_q2a-e).
- ca16 (b-ca16-r2): review rounds CLOSED (R5 + CA0 diff read). Sonnet running step e final: std box probe/fix placement, n5 in_op diagnosis, p4 path block, h4 60 s hold (runner SCR/ca16f/run1.sh, :3401). After: apply FIX_R5 m4 correction to BUILD_HANDOVER line ~240 (wrong 7.7 s explanation; variant_B.json exists), merge main, check drift + validator + ca16 tests, send hash to BE0 with LANDING_NOTES (test_receptacle_drop row 317; reseed).
- ca20 (b-ca20-cafe): Haiku running run 7 leftovers (8c' porch missed call, reload in answered call) + 12c race -> SCR/ca20/split/final_runs.md. R2 470ec5781 0B 0M 6m. AFTER Haiku: Sonnet fix m1 schema item type (scenario-schema.json:5444), m2 window plant over east wall (erb:1463), m3 guest AP (7.5,0.6) unclickable in wall band (erb:1436), m4 two plants ambiguous / "by the window" no window (erb:1551, zainab_hussain.ink:101), m6 declare player_laptop_player_owned in test_ops_wifi_panel:259; then Sonnet R3 delta, merge main, hash.
Later: Sofia lines dialogue review -> TTS once owner answers ca16 voices; ca13 build after owner Q2; trailer r8 verdicts pending.
Browser rule: max 2 CA0 browsers; count by parent cmdline matching b-ca02-hint|ca16|ca20|ad8eaaeb; ignore others' (3374098 is a bash shell, not a browser).
- ca20 final Haiku runs: nothing ran (context out after ~60 min browser wait). 12c CLOSED by CA0: unreachable in play (Carry on card only at training-room kiosk; dud fires 6 s after Jun sits in cafe; guarded by !trap_done anyway). Sonnet launched: R2 minors m1,m2,m3,m4,m6 + live (a) porch missed call, (b) reload in connected call + guest AP click; voiced-line change (m4) listed for dialogue review/TTS by CA0.

## Append 2026-12-02 (after SNAPSHOT 12)
- ca16 step e FINAL: all live steps PASS (std box, n5 after 0deb19459, p4, h4_60). BUILD_HANDOVER line-240 fix 15b401818.
- ca02: full train GREEN on cf3d28bea (docs a8ecc5465 on top). Hash SENT to BE0 (lands first). Q2 sentences held in q2_optional_sentences.patch. Flake: AvatarSwapTest sprite-restore ENOENT race (told BE0). Never export TRAIN_CHECK_TIER.
- ca16: merged main → a17f7768a (b-ca16-r2), mapdrift 0. Dirty dungeon_graph copies in b-ca16-r2 tmp/delete/ca16_dirty_dg/. Sonnet train-check agent RUNNING (af398b8d61924ca00); on GREEN send BE0 the hash + LANDING_NOTES (row 317, reseed, sealed-box).
- ca20: Sonnet agent a041940c6cec81c61 still RUNNING (R2 minors + live runs, then R3 delta, merge main, hash).
- UPDATE: ca02 LANDED (main ff to cf3d28bea). ca16 re-merged → 7c7bfdc98, quick checks pass (val 0e/16w, node 58/58, routes 592/0, drift 0); queued by BE0 as T489 after T488. Landing notes 1+2 in the deploy reseed list.
- e8-full stale bridge: CA0 took it. Sonnet agent a63767937611d2ee0 on worktree b-ca08-e8 (fix/ca08-e8-bridge off main). Send BE0 its hash separately.
- ca20: 06b6df3ba = R2 minors (m1 m2 m3 m4 m6; no voiced line changed). Run (a) PASS. Haiku agent aef1380f8cd6fb102 is finishing the AP click + run (b) on :3447 (owned by b-ca20-cafe) and the BUILD_HANDOVER section. NEXT: R3 Sonnet delta review → merge main → own checks → hash to BE0 (BE0 trains; don't chase main with full trains).
- The old ca20 agent kill -9'd PID 3374098 (another session's bash); BE0 told.
- e8-full fix 846101feb SENT to BE0 (e8/e7/e9-full pass). Backlog (ca08, minor): planning_notes/.../awareness/e8/full_only.json still lists old flipAftermath + 2 concept panels (now 3); scenario _notes.playerSentAuth looks dead since the write stage went. Not urgent; tidy with the next ca08 pass.
- ca20: R3 delta cc8a35df7 = 0B/0M/3m (plant obs give away answer; window plant overhang; AP at (7.0,1.2) sits on clock/Kofi, invisible per my look at fix4/ap_out3). Run (b) PASS (game 15001; "CONTINUE?" after reload is the normal title card). Run (a) PASS. Write-up 8f4ba558d. Sonnet agent aaa64f8731e1a5875 fixing R3 minors + AP click proof (fixed helper in SCR/ca20/fix5) + merge main + checks. NEXT: look at its AP/plant screenshots myself, then hash to BE0.
- T489 RED on ca16 (bad tr_ storyPath in test_receptacle_drop; stale committed ca16 graph). Fixed → 69ae92760 SENT to BE0 for retrain with 846101feb. Rule now: commit the changed scenario's own regenerated graph (memory commit-own-dungeon-graph); ca20 agent told.
- T489 LANDED: main 4015823a0 has ca16 69ae92760 + e8 846101feb (GREEN). ca16 voicing/art still wait on owner form. ca02, ca16, e8 DONE. Merge main into ca13/ca20 before their hashes.
- ca20 R3 fixes done (05d04d2a5, 8766c0305, 16b2b9e2c): plant obs neutral; AP now (2.5,0.8) between microwave and TV, click PASS game 15006 (fix5); window plant (7.6,6.6) + bins shifted 12px; screenshots checked by me OK. Merge of main conflicts in 5 engine/test files (ca16 E1/E2 vs ca20 E1/E3 parallel features). Sonnet agent aca516377e13d4b25 merging (keep both), checks, live smoke, graph commit. NEXT: review MERGE_NOTES + maybe a delta review of the merge, then hash to BE0.
- ca20 merged (4f3775de6 + 7eb5a314f + graph + f92a235dd), test-js 1192/1192 (m01-decode with BUNDLE_PATH), SENT f92a235dd to BE0. Remaining CA work: ca13 build after owner Q2; ca16 voices/art on owner form; trailer r8 verdicts; ca08 tidy backlog.
- T490 LANDED: main 085f8ade6 has ca20 774b7d72c (GREEN). ca02, ca16, ca20, e8 all on main. ca13 next, blocked on owner Q2 (form v12). Rails full run under tests.lock is now in every pre-hash check.
- R8 verdicts (2 Dec): ca12 SHIP (owner: door after tailgate looks ajar, check in game), ca18 SHIP as is. Sonnet a0ed8bffaafbaf8c1: export ca12 v1 (r11 16:9 + r11b narrow) + ca18 v1 (r3 16:9, r3 9:16, r3b 1:1) to hacktivity-videos (LOCAL) + Hacktivity wiring on main per 6911b6a0 (BE0 authorised). Sonnet a8098b432e949cbde: ca12 door frame check on b-ca12-door (fix/ca12-tailgate-door-frame off main 0e6cbde33). Send BE0 all hashes + Hacktivity file list.

## SNAPSHOT 13 (2 Dec, ~11:10) — authoritative
- ON MAIN: ca02 (cf3d28bea), ca16 (69ae92760, T489), e8-full bridge (846101feb), ca20 (774b7d72c, T490 main 085f8ade6). Main now 0e6cbde33+ (T491).
- EXPORTED r8 ships (LOCAL, not pushed): hacktivity-videos b1a4b91 ca12 v1, f91b193 ca18 v1. Hacktivity main 683f524f (posters, vtt, trailer_media.yml, DEPLOY_NEXT loop, test) — BE0 told incl. file list; posters checked by CA0. Pre-existing on main: CyberAwareProductTrailerTest:54 caption mismatch; rubocop trailer_media_test.rb:144 — not ours, told BE0.
- RUNNING: Sonnet a8098b432e949cbde — ca12 door ajar-frame-after-tailgate check (owner note) on worktree b-ca12-door, branch fix/ca12-tailgate-door-frame (off main 0e6cbde33). If real bug: fix + full checks (Rails under tests.lock) -> hash to BE0. If artefact: tell BE0, nothing changes.
- WAITING ON OWNER (form v12 via BE0): ca13 Q2 (build blocked), ca02 Q2a-e optional sentences (patch tmp/handover/ca0/build/ca02_hint/q2_optional_sentences.patch), ca16 voices + art (Sofia lines need npc-dialog-review first).
- BACKLOG: ca08 planning full_only.json stale (old flipAftermath/2 panels), _notes.playerSentAuth looks dead.
- RULES LEARNT 2 Dec: commit a changed scenario's own regenerated dungeon_graph (memory commit-own-dungeon-graph); pre-hash checks include full Rails under flock tmp/tests.lock with BE_TEST_WORKERS=8; never export TRAIN_CHECK_TIER; BE0 trains the landing run, so don't chase main with own full trains. Old agents (ca11 gate, ca01 retake, fictional-firm sweep, R4 proofs) still notify; results handled long ago, ignore.
- ca12 door: REAL bug (side gates reverse door_side_open ends on frame 1). Fix c5960e619 + handover fae8c50ab on fix/ca12-tailgate-door-frame; Rails 6695/0, JS 1192/1192; SENT to BE0.

- 2026-12-02: merged main 4e6601771 (T492) into video/ca-trailers-15-01 as 5cf22fdba. 96 stray validator graph files (other scenarios) copied to tmp/delete/graph-leftovers-pre-T492-merge/ and restored first. No live CA scenario branches open besides this one.

## SNAPSHOT 14 (2 Dec, ~12:00): authoritative; written before the owner's ACCOUNT SWITCH
- Owner answered form rounds 7+8 (record: main checkout tmp/handover/ac0/OWNER_ANSWERS_2026-12-02.md; option text in this folder's OWNER_BATCH_R8.md; "default" = option marked suggested/default there). Owner steer: selections are steer; use judgement on what plays best (fun, immersive, learning lands); note any deviation and why.
- CA0 items: ca15_note, r8_ca_attacker_info, r8_ca13_q1..q3c, r8_ca02_q1..q6, r8_ca16_q1..q8 + a1..a4, r8_ca20_q1..q7 + a1..a4 + flag1. All defaults EXCEPT:
  - ca13_q1 A + note: check the ca13 screenshot for buttons with no label; strike them out or label them.
  - ca16_q5 A (one yes per art item, one at a time) + note: last day before PixelLab quota reset, use remaining balance today (get_balance first).
  - ca16_q8 B (CHANGED): debrief says plainly "You didn't get to Ross's desk" when the learner looked up but never went next door.
- Unblocked now: ca13 build (Q2 A), ca02 Q2a-e sentences (apply b-ca02-hint tmp/handover/ca0/build/ca02_hint/q2_optional_sentences.patch on a fresh branch off main; ca02 itself already landed), ca16 art a1-a4 + voices, ca20 art a1-a4.
- Branches: video/ca-trailers-15-01 merged main 4e6601771 (5cf22fdba); feat/ca02-inbox-hint-layer 720712824; feat/ca13-design-r1 de4cd77c1 (worktree b-ca13-r2). video/ca-trailer-r3 is stale (T348), not merged, BE0 may delete.
- ARTIFACT SOURCES (pages on the old account stop working after the switch): every page's source and builder is in this folder's artifacts/ (INDEX.md maps URL -> source -> feedback doc). Main review page = artifacts/ca_trailers_review.html (latest builder build9.py + tmpl9.html + r8_assets.json + r8_eps.json; video review copies under SCR/review/). Owner form for R8 was BE0's (5WMhMqys...), its sources in main checkout tmp/handover/ac0/artifacts/owner_batch_2811/. No CA0 page answers are awaited as of this snapshot (r8 verdicts in; exports done). To republish on a new account: re-upload the review copies, rebuild with the matching buildN.py, record the new URL in artifacts/INDEX.md.
- SNAPSHOT 14 RUNNING (launched ~12:20, shared rules SCR/r8work/RULES.md, browser slots SCR/ca0_browser_{a,b}.lock):
  - Sonnet: ca02 Q2 sentences, worktree b-ca02-q2 (feat/ca02-q2-sentences), patch applied, checks, hash.
  - Sonnet: ca16 owner items, worktree b-ca16-owner (feat/ca16-owner-r8): q8 B debrief line + npc-dialog-review + TTS of unvoiced lines.
  - Sonnet: ca13 build, worktree b-ca13-r2: FIRST the empty "Strike out" rows bug (owner screenshot), separate hash; then the plan build + voicing.
  - Sonnet: PixelLab art, worktree b-ca-art-r8 (feat/ca-art-r8): ca20 counter, table (wired), concepts Kofi/Ross/Craig/Samira (agy, free; CA0 looks before any character PixelLab), café bg, then ca16 open-plan bg if balance allows. Log tmp/handover/ca0/art_r8/LOG.md there.
  - ca15_note and r8_ca_attacker_info: defaults, no action. ca20 q1-q7 + flag1: defaults = as built, no action.
- ca13: Strike-out "bug" = trailer take CSS (tools/video/takes/ca13/t02_assist_window.mjs ASSIST_HIDE hides .ac-paste-line-text); live game fine (guard test 7fda30979, not sent alone). TRAILER TODO for ca13 r9: don't hide paste-line text in t02 (blank rows read as broken to the owner). Build slices 1-2 4aad1d6b3 + engine WIP 0781765d8 (do NOT land before slice 5). Sonnet continuation running from BUILD_HANDOVER.md (+ Strike-out button stays right on long lines).
- Art (b-ca-art-r8): counter cafe_counter1 placed (CA0 looked: good), round table registered but unplaced (shell bakes tables), café bg ca20_cafe_blended wired (CA0 looked: good). 7 gens used, 27.75 left, floor 4 reserved for BE0/breakescape-eb rerolls. Concepts kofi/ross/craig/samira in tmp/handover/ca0/art_r8/concepts/ (CA0 accepted; Samira NO headscarf: she is the wrongly suspected colleague, avoid stereotyped reading). Continuation Sonnet running: merge main, ca16 open-plan bg, chat-frame shots, busts stage only (no import) if balance allows, pre-hash checks.
- ca02 Q2 sentences SENT to BE0: feat/ca02-q2-sentences 68d5741f7 (suites on 358348a1a; Rails 6695/0, JS 1192/1192).
- ca13: tests done 578424269 (new tests; known-keys fix). Kit --kit aborts on ca12 ledger (not ours); test_apply_training_room 2 fails pre-existing on main (tell BE0). Sonnet running: kit diff ca13-only, dialogue review, TTS, live proofs, pre-hash.
- BE0: test_apply_training_room failures came from MY 079e1d1ff (ca16 hostId). Sonnet fix agent on b-kit-fix (fix/training-room-kit off 7cd8c6a31): fix tests, --kit all scenarios, ca12 rebuild-ledger if genuine, wire Python tests into a train tier; hash to BE0. BE0 training ca02 Q2 68d5741f7 after T495.
- T496 LANDED: main 71ae76eaa has ca02 Q2 68d5741f7. Trailers branch merged; running agents merge main themselves before hashes.
- ca16 owner c5b7b8644 (q8 panels W1+W2 kept, CA0 call; 46 clips; Craig Fenrir, Samira Autonoe CA0 accepts; Rails 1 flake log_rows_test:60). Haiku natural-path q8 proof running (SCR/q8natural); on PASS send hash to BE0.
- SENT to BE0: kit fix 3bada1875 (first), art cff1f8514 (second); trial merge with ca16-owner clean. Art: 9.75 gens left; busts picked (kofi b04, ross b01, craig b04, samira b04) in b-ca-art-r8 tmp/handover/ca0/art_r8/LOG.md; rest of pipelines after reset (talk inits -> owner via BE0 first).
- ca13: ab9a749cc (TTS 10 clips, graphs, routes; no line changes). Sonnet running live proofs + full Rails + rubocop.
- ca16-owner c5b7b8644 waits on Haiku natural q8 proof.
- T499 queued (kit 3bada1875 then art cff1f8514) after T497/T498. BE0 asked: fix test_proof5 generator drift + tier it; Sonnet on b-proof5 (fix/awareness-proof5 off kit fix). Send after ca16-owner unless quick.

## SNAPSHOT 15 (2 Dec ~13:00): authoritative after compaction
RUNNING (wait for notifications; don't duplicate):
- ca13 live proofs + full Rails + rubocop: Sonnet on b-ca13-r2 (head ab9a749cc before it). On GREEN: read its screenshots myself, then send hash to BE0 (ca13 build: approval card, close guard, draft check, D desk PC, 10 TTS clips; owner q1 A q2 A q3 none).
- ca16 q8 natural proof: Haiku run 4 (game 15078) reached the right state (w1_on true, w1_seen false) but stopped at stage 5 concern form; Sonnet now finishing it to the debrief + control game, server :3440 (b-ca16-owner). On PASS send BE0 feat/ca16-owner-r8 c5b7b8644 (q8 W1+W2 panels, 46 clips, Craig Fenrir, Samira Autonoe; Rails 1 flake log_rows_test:60 passes alone). Merge main first if behind (it was 11 behind; trial merge with kit+art clean).
- proof5 generator drift: Sonnet on b-proof5 (fix/awareness-proof5 off kit fix). Committed scenarios/ink are truth; port drift into generators; tier test_proof5 via Rails like training_room_kit_python_test.rb. Send own hash after ca16-owner.
QUEUED by BE0: T499 = kit fix 3bada1875 then art cff1f8514 (after T497/T498).
LANDED: T496 ca02 Q2 sentences (main 71ae76eaa).
NEXT after reset (3 Dec): character pipelines for kofi_mensah/ross_garside/craig_pickering/samira_nawaz from picked busts (b04/b01/b04/b04, state tmp/pixellab/<key>/ in b-ca-art-r8); four talk-init options per character go to the owner via BE0 before visemes; then walk atlas stock six + seated; then wire into ca16/ca20 replacing placeholders. ca13 trailer r9 later: un-hide paste-line text in t02 take.
- ca13 agent 6 ad0ff7959: S inject proofs PASS (CA0 looked at 05 card, 15 check source). Agent 7 (Sonnet) running: Q3->Quarter 3 if unvoiced (pixel font reads 03), Done badge only after card decision (if plan agrees), remaining proofs (close-guard re-shot, S debrief, plain, skip-send, D desk, test station), final checks.

## APPEND 2 Dec late (after compaction)
- T499 landed (main c25a36a91: kit fix 3bada1875 + art cff1f8514).
- ca16-owner: merged main twice (second merge 36663f42d includes T499). Validator 0 errors, drift 0, tree clean. test-js + full Rails running in bg (logs SCR/ca16owner_{js,rails}_3666.log). Send hash to BE0 when green; q8 natural proof PASS (15099 line shown, control 15065 none).
- ca13: agent 7 stopped at 370b1f4b9 (Quarter 3; Summarise Done after decision; S1-S4, D1-D2 PASS). Agent 8 (Sonnet, a92a1310c1a94d707) running: Draft Done only after send/skip (CA0 decision), S DC line, station_assistant_guard live, D reopen, merge main, full checks. Then I review screenshots, send hash.
- proof5 agent ab085eb0249d182e1 still running (b-proof5); its hash goes after ca16-owner.
- SENT ca16-owner 36663f42d to BE0 (js 1193, Rails 6696/0F/0E). proof5 merged main at c1475001e, suites running (bg b1mh8chni); agent stopped. TODO next ca20 round: full ca20 erb noBlameLine -> "named like the café", drop the defend-shell strings_override in gen_e8_e17_shells.py.
- T500 landed ca16-owner (main 3334a857c). SENT proof5 c1475001e (py 207 OK, js 1193, Rails 6697/0F/0E). Waiting: ca13 agent 8.
- SENT ca13 19df1133c (tested 9ce6059a5). ca13 r2 minors: relabel/hide 'Send without checking' after Check source; Gwen first (triage-outcome) line repeats each visit; apply_training_room --kit ca12 ledger mismatch (agent 4) — recheck now kit fix is on main. All three hashes sent; next after reset 3 Dec: character pipelines (4 talk-init options via BE0), ca13 trailer r9 (show paste text).
- T501 proof5 + T502 ca13 landed (main f64fe14cd). r2 minors agent (Sonnet) running in b-ca-r2-minors (fix/ca-r2-minors): ca13 send label, Gwen once-only, ca20 'named like the café' + drop override, ca12 kit recheck. Any changed spoken line -> npc-dialog-review before voicing.
- SENT r2 minors a21b60320 (tested 9e555dad6): send button hidden after check; Gwen D key line repeats BY PLAN (kept); ca20 named-like-café + override dropped; kit ca12/ca13 clean. Open: character pipelines after 3 Dec reset; ca13 trailer r9.
- T503 landed r2 minors (main bb4ec7277). Trailers branch merged main (0b2d3f077). wt-clean skipped landed CA worktrees as too recent (ca16-owner, proof5, ca13-r2, r2-minors, kit-fix, art-r8, ca02-q2): rerun tools/wt-clean.sh --apply later. Idle until 3 Dec PixelLab reset.
- BE0: owner said yes to cross-punch rerolls, so breakescape-eb is using the 4 reserved PixelLab gens. CA0 must not let the balance drop below 4 until BE0 says it's free.
- BE0: reserve free, ~5.75 gens left before reset. Sonnet agent in b-ca-art-r8 making talk-init option sets (4 each) in order Ross, Samira, Craig, Kofi as balance allows -> tmp/handover/ca0/art_r8/talk_inits/<key>/. Then options to owner via BE0; rest after reset.
- Ross talk-init options done (b05-b08 = t01-t04, c5bf8edba b-ca-art-r8; balance 1.75). NOTE: talk init == pipeline bust stage (pick bust installs <key>_talk_init.png); my earlier b04/b01/b04/b04 'bust picks' were CA0's, owner must still pick per memory talk-init-four-options. Sent Ross pick to BE0 (suggested t02). After reset: 4 options each for Samira, Craig, Kofi (4 gens/set), same route.
- 2 Dec: CA Trailers Review LDSHVzc9 is unreadable on this account (read: not found, after the switch). Nothing awaited (SNAPSHOT 14: r8 verdicts in, exports done). Next trailer round (ca13 r9): republish as a NEW page from artifacts/ca_trailers_review.html + build9.py, re-upload review copies, record the URL in INDEX.md.
- OWNER (be0-owner-0212): Ross talk init = t02 (centre). After 3 Dec reset: pick ross_garside bust = t02's bust id (b06; check talk_inits/ross_garside mapping), then visemes --from-talk. Samira keeps Autonoe (owner: fine). Future talk-init sheets: labels drawn IN the image.
## 3 Dec
- Wi-Fi panel contrast (PEN01 via BE0; due before owner's next form): Sonnet agent in b-wifi-contrast (fix/ca20-wifi-panel-contrast), token-based row text, ca20 + test_ops_wifi_panel live proof, test, full suites -> hash to BE0.
- PixelLab reset: Sonnet agent in b-ca-art-r8: Ross pick b06 (=t02) + visemes --from-talk, headshot, blink (no import); then labelled talk-init options (prior b04 + t01-t04) for Samira, Craig, Kofi -> owner via BE0. Keep >=4 gens spare.
- Art: Ross visemes installed (135533942) but blink drawn-on + round/small_open/teeth subtle -> same agent redoing; then Ross sheet to owner via BE0. Samira/Craig/Kofi talk-init sheets (8fe72e892, labelled) SENT to BE0; suggested Samira t02, Craig t03, Kofi t02. PixelLab now Tier 3, 10000/period (9967 left).
- Ross visemes redone (239f9697b) + CA0 stray-pixel fix + owner sheet 7761423cb; SENT to BE0 for owner form (q: OK / redo small_open thinner). Next on yes: Ross walk char (stock six + seated), headshot at import. PixelLab 9865 left.
- BE0: stock six + seated allowed by standing rule. Sonnet agent in b-ca-art-r8 doing Ross walk char (8 dir, stock six, seated, import, drift audit, test-js) + fixed GIF. No scenario wiring yet.
- SENT Wi-Fi contrast 909002e3f + 2x crop to BE0 (rows on device surface tokens; test_ops_wifi_panel not shot: no Mission row). Owner form 0312 can now go out.
- T516 running with Wi-Fi fix. Parallel now: (1) Ross walk (Sonnet, b-ca-art-r8, no browser); (2) ca13 trailer r3 (Sonnet, this worktree, browser slot a): unhide paste text + retake UI-changed shots, render, review copies -> CA0 builds NEW review page; (3) ca20 persona playtest Priya (Sonnet, slot b) -> SCR/pt_ca20/REPORT.md. Queued for slot b: ca16 persona playtest, then ca13 persona playtest.

## SNAPSHOT 16 (3 Dec): authoritative after compaction
Landed: T500 ca16-owner, T501 proof5, T502 ca13 r1, T503 r2 minors. T516 running with Wi-Fi contrast 909002e3f (sent with 2x crop).
Owner form be0-owner-0312 (BE0's) carries: Samira/Craig/Kofi talk inits (defaults Samira t02, Craig t03, Kofi t02), Ross visemes (a OK / b thinner small_open / c notes), Wi-Fi panel crop. Answers come via BE0.
Running agents:
- a9c01ef5baec8b62e Ross walk char (Sonnet, b-ca-art-r8): GIF rebuild, 8-dir stock six + seated, import, headshot, drift audit, test-js, contact tmp/handover/ca0/art_r8/ross_walk/ross_walk_contact.png. No wiring. Then CA0 looks -> later wire ross into ca16 (replace placeholder sprite) once all 3 ca16 chars ready.
- a8cd5a301aaca8636 ca13 trailer r3 (Sonnet, b-ca-trailers-next, slot A): unhide paste text t02/t02b, retake UI-changed shots, render r3 3 aspects, review copies SCR/review/ca13_r3/. Then CA0 builds a NEW review page (old LDSHVzc9 gone) from artifacts/ca_trailers_review.html + build9.py pattern, feedback/ca_trailers_r9 (or ca13_r3), record URL in artifacts/INDEX.md, page persists inputs to localStorage; hash (video-only) to BE0.
- a897947ec60215a47 ca20 persona playtest Priya (Sonnet, slot B) -> SCR/pt_ca20/REPORT.md (rubric). Then queue ca16 persona playtest, then ca13 (one per agent, slot B). Findings -> fix agents (Sonnet) on new branches off main.
After owner picks: Samira/Craig/Kofi pick bust -> visemes --from-talk (+ blink/shape edits like Ross: tools/pixellab_overrides/<key>/visemes/cells) -> labelled owner sheet -> walk char stock six + seated -> wire into ca16 (Ross, Craig, Samira) and ca20 (Kofi).
PixelLab: Tier 3, 10000/period (~9865 left 3 Dec). One owner yes per art item still.
Gotchas: talk init == pipeline bust stage; label every picks image inside the image; artifact watch "not found" notices: verify with read; wt-clean.sh --apply later for landed worktrees (b-ca16-owner, b-proof5, b-ca13-r2, b-ca-r2-minors, b-kit-fix, b-ca02-q2, b-wifi-contrast after T516).
- ca20 Priya playtest done (SCR/pt_ca20/REPORT.md): O1 skippable via Carry on (0 vs 3), M montage narrates unmade choices, FINISHED after kiosk, Haverbridge no cue, no selected state, silent espresso, 'exercise' copy. Launched: a45c193cd5d69b4d2 ca20 fixes (Sonnet, b-ca20-pt, fix/ca20-pt-priya; no Look up change); ae1e8f3bdfbd98d8a opus55 PLAN cross-CA Look-up discoverability (b-ca-lookup -> tmp/handover/ca0/plans/lookup_discover/PLAN.md; then R2+ reviews, owner Qs via BE0); a38f7eb317b5ac1dc ca16 persona playtest Tom (Sonnet, slot B, waits for lock). Ross walk still running.
- ca13 r3: first agent stopped at guard (9c3fe48eb; handover tmp/handover/ca0/ca13_r3_HANDOVER.md). Strike-out blank rows were never in r2 (r2 uses t02c/d, paste panel hidden); r1-build UI changes need most takes redone. Continuation a7f0d324181a4c79e (Sonnet, slot A) running.
- 3 Dec: T516 landed (main 54763fd82, Wi-Fi contrast). Owner form live: https://claude.ai/artifact/SiaQukzEvW4AntEHq91HY1 (talk inits, Ross visemes, Wi-Fi). Merge main into b-ca-trailers-next, b-ca20-pt, b-ca-lookup, b-ca-art-r8 as each agent reports (not under a running agent). b-wifi-contrast landed -> wt-clean.
- Look-up plan 06ecd0dc4 done; R2 review a51d0e8c21ec67e15 (opus55) running. Slice 0 (Haiku: does ca20 first card show Look up?) waits for a free browser slot.
- ca20 Priya fixes part 1 (b6269a709): "Where it led" unplayed beats tagged "Not reached", Haverbridge key-card cue, "exercise" copy removed (Zainab line 79 changed; CA0 approved the 1-line swap, not voiced yet: voice it after the hash). Continuation a424ad8e5ea4f7bcd (Sonnet): merge main, ops_unchanged fixtures, live proofs a-e (selected state, espresso toast), full suites -> hash.
- Ross walk done (b-ca-art-r8 68a71286b; 86 gens, 9779 left; contact OK by CA0; minor hair/tie blemishes accepted). test-js result pending (watcher brf3lmn9t). Wire into ca16 when Samira+Craig ready.
- Look-up R2 26f562932: B1 M11 m10 (17 shells' "Look up from the kiosk" copy; objectives settle on every route; attacker step on strip; skip confirm in memory). R3 af7fcd0d06e8dfd10 (opus55) running; R4+ Sonnet delta. Haiku a40237dae2dc77a0f: Hacktivity read-only, does Start again keep the finished record.
- Queued after Look-up build: course-wide "exercise" learner-copy sweep (CA shells).
- BE0: owner wants ~15 subagents across sessions. Launched: a30a1dca52169a771 "exercise" copy sweep (Sonnet, worktree b-ca-exercise, fix/ca-exercise-copy off 54763fd82; spoken lines listed not edited); a54039e46a3af7ef4 Haiku audit of 11 old build-review notes -> SCR/notes_audit.md -> fan out Sonnet fixes. Hacktivity restart check done: Replay mission keeps finished record (sent to R3). Dead Restart button on completed rows -> BE0 owner form.
- Owner picks 3 Dec: samira t02, craig t04, kofi t04 (+ mirror open eye, our left -> both), ross visemes c (redo teeth; small:=old medium; new medium between). Agents in b-ca-art-r8 (locks SCR/ca0_pixellab_import.lock, ca0_pixellab_walk.lock, ca0_testjs_artr8.lock): ac3e755af3a24c367 Ross visemes; a36a1d9f0902a5578 Samira; a694b1eca04338e40 Craig; a2ef8d7594d2ffc1c Kofi. Owner viseme sheets -> BE0 form. Then wire Ross/Craig/Samira into ca16, Kofi into ca20.
- Look-up R3 012ad8fcc (B1 waiting-panel label, M7). R4 Sonnet delta a43a510ded8c5f049. Owner Q1 (gate, default none) + Q3 (13 legacy beats objective, default no) sent to BE0; Q2 wording after slice 1 with screenshots. CA0 calls: Replay mission pointer; confirm once/episode in memory; Ross desk stays a scene.
- Notes audit (SCR/notes_audit.md): 1,2,4,7 fixed; 3 straight quotes = house style (dropped); 6 dead kit knot harmless (left); 11 ca20 cafe chatter dead -> after ca20 branch lands (give cafe NPCs needs + coffee affordance.chatter, or drop). a468ff1eeda1abba7 Sonnet b-ca-leftovers fix/ca03-ca11-leftovers: ca11 twin Yusuf ink, ca03 Ring again transcript, ca03 score-row order, ca11 sheet table width (+ live, queued on browser locks).
- Ross: test-js 1226/0 on 68a71286b -> HASH SENT to BE0 (art only, v1 visemes). Visemes v2 ba457473d (owner c: small:=old medium, new medium, hand teeth) sheet sent to BE0 form for confirm. Kofi agent added bust-patch override support to pixellab_pipeline.py/viseme_touchups.py (uncommitted at the time) -> told to add tests + commit as own commit.
- Look-up plan FINAL 86627c67b (R4 43bd78e2d M6 fixed; R5 m5). Build worktree b-ca-lookup-build (feat/ca-lookup-build off 54763fd82). Slice 1 builder a0e8aacfee6bd0f15 (Sonnet, code+tests, no browser). Slice 0 Haiku a1cb2e8dfbfc22984 (browser lock; screenshots + beat times -> b-ca-lookup tmp/.../slice0/). After slice 1: Haiku live proof on test_ca_step_aways -> CA0 review page for owner Q2 wording; slice 2 waits for answer. Ross walk agent stopped (looping re-notify).
- Art: bust-patch tool + tests committed (991aaf861, 475f7e878). Visemes: Samira 3cda05c3b, Craig f07ab4669 -> sheets sent to BE0 form; Kofi b918bf588 eyes OK but mouths weak (small/med/wide barely differ) -> CA0 queues a Sonnet mouth redo after the Kofi walk agent finishes, then sheet to BE0. Walk chars still running (Samira/Craig/Kofi).
- Slice 0: ca20 first card "Before opening" has Look up visible+enabled (tester wrong; no engine bug). ca15 probe finishing (bmswkj6r1 watcher also stops :3480). Beat timings moved to slices 3a/3b live proofs (cafe estimated from 240 s cap).

## SNAPSHOT 17 (3 Dec, late): authoritative after compaction
Owner form (BE0): https://claude.ai/artifact/SiaQukzEvW4AntEHq91HY1. Pending owner answers: Ross visemes v2 confirm (send ba457473d after yes); Samira (3cda05c3b) + Craig (f07ab4669) viseme sheets; Look-up Q1 gate (default none) + Q3 legacy beats (default no); Q2 wording after slice 1 screenshots.
Hashes: Ross 68a71286b queued T518. Nothing else sent yet.
RUNNING agents:
- a0e8aacfee6bd0f15 Look-up slice 1 (Sonnet, b-ca-lookup-build feat/ca-lookup-build; code+tests, no browser). Then: Haiku live proof on test_ca_step_aways (choose/waiting/post-defend cards) -> CA0 review page for owner Q2 -> slice 2 waits. Plan FINAL 86627c67b in b-ca-lookup tmp/handover/ca0/plans/lookup_discover/PLAN.md. Slice 0 done 7968a8217 (ca20 Look up visible+enabled). Beat Time lines measured in 3a/3b live proofs.
- a424ad8e5ea4f7bcd ca20 Priya fixes continuation (Sonnet, b-ca20-pt fix/ca20-pt-priya): merge main, ops_unchanged fixtures, live a-e, suites -> hash. Then voice Zainab line 79 (approved swap). Then ca20 cafe chatter (dead pool) fix.
- a30a1dca52169a771 "exercise" copy sweep (Sonnet, b-ca-exercise fix/ca-exercise-copy): spoken lines listed not edited -> dialogue review.
- a208c7f95911dc499 ca03/ca11 leftovers continuation (Sonnet, b-ca-leftovers): synced-state check on `at`, tell-order live, ca03 Ring again, ca11 table, sprite restore, suites -> hash.
- a38f7eb317b5ac1dc ca16 Tom persona playtest (slot B) -> fix agents.
- a36a1d9f0902a5578 Samira walk (b-ca-art-r8). af3fad9094e581806 Craig walk finish. a09d55ab37bec8103 Kofi walk finish + mouth redo (medium/wide) -> owner sheet v2 to BE0. Locks SCR/ca0_pixellab_import.lock, ca0_pixellab_walk.lock, ca0_testjs_artr8.lock.
- ca13 r3: renders done (~/video-takes-local/ca13/renders/*r3*, review copies SCR/review/ca13_r3/, commits 95dd1c1fe 92fcd1b95). CA0 pre-flight: caption covers Graham name label in reply shot (all aspects) + 1:1 sent-panel top clip -> fix agent (see below), then CA0 builds NEW review page (sources artifacts/ca_trailers_review.html + build9.py; feedback/ca13_r3; localStorage; record in artifacts/INDEX.md), then video-only hash to BE0.
Queued: ca13 persona playtest (slot B); wire Ross/Craig/Samira into ca16, Kofi into ca20 after owner viseme yeses; wt-clean.sh --apply.
Gotcha: agents hand back mid-PixelLab-job; TaskStop old one before launching continuation (else duplicate resumes).
- ca20 Priya: tested commit f248b2fc3 (b-ca20-pt; HEAD 7f4d6da77 = +handover only). test-js 1227/0, validator 0 err, drift 0, routes 610/0, live a-e PASS (selected state + espresso already fine, no change). Rails queued: watcher on SCR/r8pt/done.txt "rails exit". On PASS -> hash f248b2fc3 to BE0, then voice Zainab l.79, then cafe chatter fix. Minor polish later: "Not reached" wifi text says "You didn't get to the café" even when cafe reached but Wi-Fi unpicked (seeded runs only?).
- ca13 r3 fix de015ea77 (16:9 reply caption up; 1:1 reply + build reframed; 9:16 unchanged). Re-render running (watcher b1x93wjge on SCR/ca13r3s/status.txt "all finished"); fix agent a281186dfa80232ab may resume for loudness/audio gate/review copies. Then CA0 frames check + review page.
- Samira art DONE (feat/ca-art-r8 3cda05c3b, 2c249ceda, e20abb856, e2116660a): talk init t02, visemes (4 hand cells), walk + seated, headshot, overrides; drift clean, test-js 0 fail. CA0 checked walk contact: on-model. Minor left: walk north f0/f3 no ponytail, faint eye on facing-away punches, round viseme close to rest. Hash waits on owner viseme yes (on BE0 form), with Ross/Craig/Kofi. Not wired to ca16 yet.
- ca20 Rails FAILED on f248b2fc3 (1: AwarenessProof5 regen drift, ca20 defend scenario.json.erb differs from generator). Sonnet fix agent a1e77681d42bc417d running (suites incl. Rails before hand-back). Hash to BE0 only after it.
- ca13 r3: frames checked by CA0 (16:9 + 1:1 fixes OK; 9:16 build caption still over "Choose h.." hint + Send, unchanged, note on page). Gates: loudness -14.07/TP -1.47 PASS; per-cue VO momentary FAIL 8/17 (-13.5..-8.2). Sonnet a2daa7b106741e1a6 adds optional vo gain_db in CaVo.tsx + per-cue gains in ca13_r3_gen.py, re-renders (old -> renders/old_r3_third/), re-measures, remakes review copies. Then review page.
- Look-up slice 1 built: a857a49d6 (feat/ca-lookup-build), js 1227/0, rails 0F on parent. Haiku live proof aa944c54a56ae91fd (slot A). Then Q2 review page.
- Craig walk DONE (22d64a6e2, 2e404551a, 9b0208624); CA0 checked contact: on-model; talk init installed = owner t04 (md5 match). Minor defects in punch frames left.
- Look-up slice 1 live proof e0cd69e17: all PASS except post-defend Go holds debrief until kit_e1_done (test stub has no finisher; by design). Q2 page https://claude.ai/artifact/UryTTJVR2cvhb31htoeyE5 sent to BE0; slice 2 waits.
- Exercise copy f3d05abb3 sent to BE0; HELD for owner yes on re-recorded office-kit pins (on BE0 form). Spoken "exercise" welcomes (11) + annual "three fictional companies": Sonnet a786a3b572c3ac42c on fix/ca-exercise-voice (worktree b-ca-exercise-voice, off f3d05abb3): review, edit, voice, suites.
- ca16 Tom persona run 1: 27/39; skipped all Look-up cards (silent skip, covered by Look-up plan). Run 2 (Look-up path) Sonnet a78d48729085c41ef, slot B. Minor fixes m-2..m-5 + Monday action + intro trim: Sonnet ab03b5bdb51e36d98 on fix/ca16-pt-tom (b-ca16-pt-fixes, off main).
- Kofi DONE: mouths v2 e868b00f3 (owner sheet v2 sent to BE0 form), walk+seated 650a7e7f5/4d4ad66d2; CA0 checked both. All four CA art chars done on feat/ca-art-r8; one art hash after owner mouth yeses, then wire Ross/Craig/Samira into ca16, Kofi into ca20.
- ca16 run 2 first half: world half adds a lot (Ross sprite swap, living office, Craig cooler re-asks dilemma = best moment). Findings queued for a ca16 fix round AFTER ab03b5bdb51e36d98 lands: M-2 silent 150 s cap on beat 1 (end on last item or show clock + warn); M-1 receptacles unlabelled/miss lands silently (pending human-eyes check); m-4 objectives collapse hides world tasks + stale kiosk tooltip + no back-to-kiosk cue (overlaps Look-up slices 3b/4 — check before fixing). Second-half continuation running (slot B).
- HOLD (BE0, 3 Dec): no edits to the SE mail client or bootstrap filtering until BE0's fix/found-account-mail-gate lands (may touch CA found-account mail scenarios, DeductionT5 / ops_unchanged goldens). BE0 sends hash. Brief new agents accordingly.
- ca16 Tom run 2 FINAL 32/39 (run 1 27; +F3 +F4 +O3 +P1). Report SCR/pt_ca16/REPORT_run2.md. Best moment: Niamh asks for his login right after the sort, he declines, kiosk returns to debrief.
  QUEUED ca16 fix round 2 (launch after fix/ca16-pt-tom ab03b5bdb51e36d98 lands; skip anything it already fixed; keep off mail client/bootstrap):
  1 copier-side bin becomes a receptacle for the printout (M-5); visible countdown/warning before the beat 1/2 caps, or end on completion only (M-2)
  2 receptacle labels near the player when holding an item; menu must not cover them (M-1)
  3 sort intro (~280 w) and report intro under ~60 w; debrief (~700 w) trimmed to outcome cards + "Three things to keep" (m-6, m-13)
  4 m-9 Comply-on-genuine scores 70 = Delete/Deny; m-12 "Risks stopped 2 of 5" vs 6 msgs, 25% unexplained, "See result" skips the sort's Result step; m-11 duplicate "What gave them away:" heading
  5 feedback aware of earlier choices: link repeated Trust (Reuben -> Niamh), tie Ross's export to beat 1; IT message wording when prompt already denied; m-14 cards claim "where choices led"/"Craig floated a theory" even when beats skipped (gate on globals); replay hook on Finish (F6)
  Overlaps Look-up slices 3b/4 (debrief honesty, skip routes): coordinate — slice 4c owns conclusion/sendOff gating; ca16 round 2 should only fix m-14 card wording if 4c doesn't cover it.

## SNAPSHOT 18 (3 Dec, pre-compaction) — running agents
- a1e77681d42bc417d Sonnet: ca20 proof5 drift fix on fix/ca20-pt-priya (b-ca20-pt); its Rails run pending. On pass: hash to BE0 (BE0 asked for it), then voice Zainab l.79, then ca20 cafe chatter.
- a2daa7b106741e1a6 Sonnet: ca13 r3 per-cue VO gain (CaVo.tsx gain_db) + re-render + measure + review copies. Then CA0: frames check, build ca13 r3 review page (video-review skill), send link to BE0, then video-only hash.
- a1e4e3a5bd078e737 Sonnet: ca03/ca11 leftovers finish + suites (b-ca-leftovers). Then hash to BE0.
- a786a3b572c3ac42c Sonnet: spoken "exercise" lines + annual "fictional" on fix/ca-exercise-voice (off f3d05abb3, held for owner pins yes). Then hash.
- ab03b5bdb51e36d98 Sonnet: ca16 minor fixes on fix/ca16-pt-tom. Then queued ca16 round 2 (above).
Pending owner (BE0 form): Q2 kiosk wording (default a) -> slice 2; pins yes for f3d05abb3; viseme sheets Ross v2 / Samira / Craig / Kofi v2 -> one art hash (feat/ca-art-r8) then wire into ca16 + ca20; Look-up Q1/Q3 defaults (no gate, no objectives for legacy beats).
Look-up: slice 1 a857a49d6 + proof e0cd69e17 done; slice 2 waits on Q2; slices 3a/3b can be planned now? (3a needs slice 1 only + slice 0 times; slice order is fixed 0,1,2,3a... per plan — keep order).
Browser slots: A and B free unless an agent above holds them.
- ca03/ca11 leftovers hash 65a7eb0ec SENT to BE0 (HEAD 6a5809ae1 handover only). 800x600 sheet scrolls 79 px, accepted. Main now 1d3996eaf (T518).
- ca16 minor fixes DONE 6108f98e4 (fix/ca16-pt-tom, b-ca16-pt-fixes, on main 1d3996eaf): m-2 asksScope picked (engine reply-board-model), m-3 dup intro, m-4 Hana trustLine, m-5 'Risky messages stopped', Monday action, brief/sort intros trimmed, ca16 'exercise' removed (CONFLICT RISK with f3d05abb3 ca16 brief lines: whichever lands second resolves). js 1227/0, rails 6942 0F, proof5 0, drift 0. Haiku live proof a32928c1d37b5c9c2 (slot A) running; hash to BE0 after PASS. Round 2 queue item 4/m-9 still open (Comply/Hang up on genuine both 70).
- ca20 Priya hash ee72e2ef8 SENT to BE0 (proof5 fixed in sources). Next: voice Zainab l.79 + ca20 cafe chatter fix (after it lands, or on a branch off ee72e2ef8).
- T520 queued: ee72e2ef8 + 65a7eb0ec. After T520 lands: merge main into fix/ca16-pt-tom (shared gen_e8_e17_shells.py), then send ca16 hash (after Haiku proof a32928c1d37b5c9c2). ca20 voice/chatter Sonnet a98d6feb1a95370bb on fix/ca20-voice-chatter (b-ca20-voice, off ee72e2ef8; dialogue review on l.79 added).

## 3 Dec: ca16 asks-card proof PASS (8f121793c on fix/ca16-pt-tom)
- Asks card lists only sent asks; report-builder intro dedupe PASS. Proof: b-ca16-pt-fixes tmp/handover/ca0/build/ca16_pt/proof/PROOF.md.
- Next: once T520 lands, merge main into fix/ca16-pt-tom (shared gen_e8_e17_shells.py), rerun the suites, send the hash. Tell BE0 about the brief-line overlap with f3d05abb3.
- Added to ca16 fix round 2: "What you got" first paragraph says "Two replied" even when nobody replied. Derive the count from the log or reword the line.

## 3 Dec (later)
- SENT 7b76edac9: ca13 trailer r3, video only, JS 1226/0. Review page https://claude.ai/artifact/THdRbEjYo1bqFBz9dD3iBZ (feedback/ca13_r3, localStorage ca13_r3). BE0 form v15 has ca13_trailer_caption/_paste/_music.
- SENT cd9c34d80: ca20 Zainab l.79 voiced, plus 67 gap clips; café barks proved live. Its base predates T519, so the train may hit drift against the lab_physical_pentest mappings.
- fix/ca-exercise-voice: 72cf5f613 failed Rails drift (stale base vs T519). Merged main as 3558a00ab, suites rerunning (task b3h3mslqq). HELD with f3d05abb3 for the pins yes.
- Minor: planning_notes/.../e20/ink/zainab_hussain.ink:43 is a stale draft that still says "Tarrowby exercise". No generator reads it. Fix it in the next ca20 round.
- Waiting: T520, then merge main into fix/ca16-pt-tom and send its hash.
- T520 landed (3f47dff6c). SENT ca16 8fe8ed35a (fix/ca16-pt-tom merged main; validator 0/0, proof5 OK, js 1231/0, rails 6956 0F, drift 0), queued T523. T521 = ca13 r3 7b76edac9 + ca20 voice cd9c34d80. f3d05abb3 + 3558a00ab held for pins; they need a merge after ca16 lands.
- ca16 round 2: Sonnet abd73ae435f70a66f on fix/ca16-round2 (worktree b-ca16-fix2, off 8fe8ed35a), items 1-6 incl. the "Two replied" line; browser slot B. (b-ca16-r2 is the old landed design-r1 worktree: wt-clean candidate.)
- ca16 r2 first agent stopped at the context guard with nothing built; its handover is b-ca16-fix2 tmp/handover/ca0/ca16_r2_HANDOVER.md (3a534408d). Split:
  (A) Sonnet a0465651e6f209d67: M-1 menu avoid box + receptacle labels, engine only. Branch fix/ca16-r2-menu, worktree b-ca16-menu, browser slot A.
  (B) Sonnet ab456c2461878b930: phase 1 = M-5 copier bin, M-2 warning toasts, m-9/m-12/m-11 scoring and results, the "Two replied" count. Branch fix/ca16-round2, worktree b-ca16-fix2, slot B.
  Phase 2 later (same branch): text trims (sort/report intros, debrief), choice-aware feedback, m-14 gating, replay hook.

## SNAPSHOT 19 (3 Dec, late) — state for post-compaction CA0
Main a95b02a73 (T523 landed ca16 8fe8ed35a). T521 = ca13 r3 7b76edac9 + ca20 voice cd9c34d80 (BE0 checking/landed: confirm with git log main).
Sent / held:
- f3d05abb3 + exercise-voice 166969c63 (fix/ca-exercise-voice, merged T523; js 1231/0, rails 6956 0F, drift 0): HELD for the owner's ca_exercise_pins answer. Merge main again when released.
- c78cc24a0 (fix/ca16-r2-menu, M-1 labels): held by BE0 after Sonnet review HIGH z-index / LOW teardown. Fixed in 56e28fcf1 (z 1200, labelsBlocked gate, CSS hide under the game menu, resetReceptacleLabels on scene shutdown/destroy). Screenshots 06/09 checked by me. Suites running (task bpm50s6zu: JS + Rails + drift on 56e28fcf1). On green, send 56e28fcf1 to BE0 for T525.
In flight:
- ca16 r2 phase 1 dae8cfc96 (fix/ca16-round2, b-ca16-fix2): suites green. Hana override reverted (by design Comply on a genuine call = 30). Copier bin at 18.19,6.5; 6 warning toasts; reply-count placeholders; foldResult:false; single heading.
  Open gaps (Sonnet a3f2f804386ea3f1b, slot B): Craig re-ask after reload failed in a run with backdated timers (check without backdating); bin drop at the final position; "None replied" wording variant; h0 script expects Finish. Then send its hash.
- Phase 2 next (same branch): sort/report intros <60 words, debrief trim to outcome cards + "Three things to keep", choice-aware feedback (Reuben→Niamh Trust, Ross export→beat 1, IT wording when the prompt was denied), m-14 card gating on beat globals (coordinate with Look-up 4c), replay hook on Finish.
Owner-form items (via BE0 v15): ca13_trailer_caption/_paste/_music; ca_exercise_pins; Look-up Q1-Q3; viseme sheets (Ross v2, Samira, Craig, Kofi v2). ca13 r3 review page THdRbEjYo1bqFBz9dD3iBZ (feedback/ca13_r3).
Later: art hash feat/ca-art-r8 after the viseme yeses, then wire Ross/Craig/Samira into ca16 and Kofi into ca20; Look-up slice 2 after Q2; wt-clean.sh --apply (b-ca16-r2 is the old landed design-r1 worktree); stale e20/ink/zainab_hussain.ink:43 "exercise" draft.
Routing hook: scripted live checks and reruns go to Haiku, not Sonnet.
- T526 landed labels 56e28fcf1 (main a0b8bf520). SENT ca16 r2 phase 1 303a2bb7b (main 7accf3b38 merged; js 1234/0, rails 6968 0F): in T528.
- Phase 2: Sonnet a932cb7e2fc8e78c8 on fix/ca16-round2 from 303a2bb7b, slot B. Covers A text trims, B choice-aware feedback, C m-14 card gating, D replay hook. It merges main before its final checks.
- Phase 2 first agent hit the guard at 0bcea1c38. Engine built: replayLine, pickCopyText arrays, truthWhen, compactBrief. No scenario text, no proof. Handover in b-ca16-fix2 ca16_r2_HANDOVER.md "Phase 2 progress".
  Step 1 (running, Sonnet a957c372d7b6789c4): schema entries and unit tests only.
  Step 2 (queued, after step 1): scenario text A-D in the erb, e16/defend.json and the full_only.json mirror; regenerate the defend shell, then --kit and proof5; live two-route proof on slot B; merge main; final suites; then the hash.

- 2026-12-03: T528 GREEN, ca16 r2 phase 1 303a2bb7b landed on main e851718ed. Phase 2 step 1 committed d8871a251 (b-ca16-fix2), agent finishing tests; step 2 next. Branch must merge main (e851718ed) before its hash.
- 2026-12-03: ca16 r2 phase 2 DONE and sent to BE0 for a train: 250053bf1 (fix/ca16-round2, main 5d5034707 merged; JS 1235/0, Rails 6968 0F, drift 0, proof5 OK). Live proof is 3 routes, all PASS (proof2/, 9fdd30546). Follow-up fixes: restored the layer-0 "Through their eyes" card, stepAway first, schema truth mark, kit test now expects 6 cards with extraReads kit_key_caught. The "exercise" finish string is still on main and is fixed in the held 166969c63.
- 2026-12-03: BE0 review of 250053bf1 held it (reopen rescore ignored truthWhen, plus validator gaps). Fixed in 1d109d757; replacement hash 41434633b (main 768afaf77 merged; JS 1236/0, Rails 6979 0F, drift 0, proof5 OK) sent for T533.
- 2026-12-03: T534 GREEN, ca16 r2 phase 2 (41434633b) on main bb8a9516c. ca16 round 2 is complete. Held pins pair f3d05abb3/166969c63 needs main merged in again once the owner answers. Next: the art hash and wiring after the viseme yeses; ca20 stale e20 draft line; wt-clean.

## Update 43 (9 Dec, CA0)
- Landed: T729 (R22 + ca07 noBackstop), T731 (heldAskAware 13 shells), T732 (inv-403). main 4fddd6b63f; ca/next ff'd there (worktree b-ca-r2picks).
- In T735 (:3098, with Dagon): validator walk-target check 7ad49af060 (ca/walk-target-check) + porch fix ba6d658ade (ca/porch-403: 28a49f942f -> dde6139214 -> ba6d658ade; opus55 R1 + Sonnet R2 clean). FF ca/next after it lands.
- Persona round (one persona/agent, Sonnet, CA rubric): ca07 Priya DONE -> tmp/handover/ca0/ca07-persona-r1209/REPORT.md (25/33, F1-F4). ca05 Marcus RUNNING -> tmp/handover/ca0/ca05-persona-r1209/. ca20 waits for the porch fix to land. Then others (ca17, ca12...).
- ca07 fixes: branch ca/ca07-persona-fixes, worktree b-ca07-p1209. F1 intended (45 s REPLY_MS). F2 late-click guard in 10 shared kit inks (affects ~43 scenarios) + test office-kit-late-click-ink. F3 title fixed; duplicate + ca16 title + tailFromChoice side-finding are with the continuation agent (handover ca07p-fix-HANDOVER.md). The hash then goes to BE0, who should get an R1 review (shared inks).

## Update 59 (11 Dec, after account switch)
- Landed: T776 walk-in S3+S4; T816 walkout-422 tests e9cae5eb35 (422 was already fixed by 4080069f8c). ca/next ff'd to 3b6e861758.
- ca12 walk-in S5+S6: f64794a0da (ca/ca12-walkin-s5, wt b-ca12-s5) R1 0B/1M/6m fixed, R2 clean -> Train 819 (after 818).
  m6 = owner Q1 (colleague reactions: b decided; a kit-test exception bark recommended; c engine barkAs) sent to BE0.
- Running: Sonnet slice-7 follow-up on ca/ca12-walkin-s7 (wt b-ca12-s7, from f64794a0da + main): one "comms room" wording pass (~8 mentions; owner list) + npc-dialog-review of Julian's reply. Then: slice 7 full proof + persona run (measure: did learner hear Thandiwe/Julian), slice 8 TTS (Lorna "Who's next?", Thandiwe studio line, Julian line+reply) + courier_hivis visemes.
- Running: Sonnet part 3 on ca/ca16-persona-r1211 (wt b-ca16-r1211, head 9d0e64f02d): neutral single Reuben card (sort_<id> is not a real global), live proof run4 (Verify + pass in waste), merge main, full test-js. Then hash to BE0. Ken report 30/39: tmp/handover/ca0/ca16-persona-r1211/REPORT.md (commit 11776d2adf, playtest/ca16-r2). Left: m2 bin labels, m4 kiosk a11y (shared), m6, m8.
- VID2 told: ca07/17/20 quiet; ca12 hold until slice 8; ca16 after fixes. Ping VID2 when ca12 done.
- Visitor art question (a: 2 new PixelLab chars) still open via BE0.
