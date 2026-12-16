# Awareness course: handover (on hold from 2026-10-23)

> **2026-11-01: scenario folders renamed `awareness_*` → `ca*`** (ca01_invoice_fraud, ca_pre_finance_ab, ca00_first_play, ca_annual_2027_defend). Older notes below use the old names; see `RENAME_2026-11-01.md` for the map.

## Status 2026-10-27: resumed

The user resumed the course on 2026-10-27, so this note is a status file now rather than a hold note. Sections 2, 3 and 6 below describe the state on 23 October and are kept for history.

```
Stage               Progress    B/M/m open  Status
Design              ██████████  0/0/0       closed (3 cycles)
Check forms         ██████████  0/0/0       closed; durations now 9 min
Engine              ██████████  0/0/0       rounds 1-5 plus P6/P7 rounds; closing check pending
Data / dialogue     ██████████  0/0/0       C1-C5 closed (C5: 0/0/0, 2 trivials)
Playtest            ██████████  0/0/0       P6 and P7 done; fixes in; closing check running
Fun changes         ██████████  -           aw1-aw9 in; aw7 -> organiser guidance + two seeded courses (Hacktivity f8b4ad9e)
Training rooms      ██████████  0/0/0       C1-C3 closed
POV backgrounds     ██████████  -           four made and wired (34c7a94d8, 622effe18); approved by the user 2026-10-27
Puzzle-chain pass   ██████████  0/0/0       light pass closed (C1: 0/0/2, both settled)
Host art            ░░░░░░░░░░  -           19 concepts approved (Joanne Pell replaces the Brightwell Farah); PixelLab after 3 Nov
Timing              ██░░░░░░░░  -           estimates from agent runs; human runs postponed; wording now "about 15 minutes"
Facilitator guide   ░░░░░░░░░░  -           one guide in HacktivityLabSheets, last
```

New since the hold, all on main: the E3 MFA-fatigue beat is a learner decision (timing and count); the Brightwell finance host is Joanne Pell; Hana's E5 miss reply names its cause; E6 can tick pressure on the QR notice; E7's cloned voicemail is a critical miss; under the awareness profile, two zero skills cap the grade at "Getting there". The user's decisions are in `../FUN_DECISIONS.md` (two batches on 2026-10-27).

Next, in order: host characters after the PixelLab reset (3 Nov), then a short playtest of the new sprites; human timing runs when the user asks; the facilitator guide last.

## Status 2026-11-01: launch finishing pass

A launch finishing pass actioned the owner's decision-board picks and the outstanding doc/clash items (full record in `../../security_awareness_course/implementation/BUILD_LOG.md`, "2026-11-01: launch finishing pass"). In brief: the "Well done:" top band and the "nothing ticked" prompt are already engine defaults that reach E1-E7; the E2 CV-applicant Moyo clash is resolved (Tendai Moyo → Tendai Shava, text only, no audio); the E13 success screen no longer says "The debrief goes through each one"; the names register (`../../security_awareness_course/NAMES_REGISTER.md`) and the owner-calls note (`../../security_awareness_course/LAUNCH_OWNER_CALLS.md`) are written. E7 is correctly listed at Brightwell in §1 above (TODO §6 needed no fix). Still owner-gated and untouched: TTS (whole course unvoiced), human timing runs, and the facilitator guide. The E13 video-call "you"-tile sprite is left for engine/sprite work. **Update 2026-11-01 (launch picks pass):** the four "owner calls" are all decided (see `../../security_awareness_course/LAUNCH_OWNER_CALLS.md` and `DECISIONS_PENDING.md` "Launch owner calls"). Actioned: a per-episode `strings.habitLine` beside the shared rule of thumb on E15/E17/E20 and E11 (E16 reviewed, no line; engine slot plus a JS test); `defend_pass` renamed `_complete` in the plans (documented-only field, no code impact); the parody brands Wrenfield Travel and Ashby Supplies renamed to Wanderlost Travel and Paperclip & Sons across live files. D9 accessibility deferred, reporting route (free text, sanitised) built on Hacktivity. The host sprites are the eight stand-ins to swap after 3 Nov.


The user put development of the 38-scenario security-awareness course on hold on 2026-10-23. This note is for whoever picks it up later, human or agent. Read it with `AGENTS.md` (mission loop, model choice, standing rules) and the files it points to; trust the scenario files over any design document.

## 1. What the course is

Seven short episodes, each played at a kiosk in a company training room. In the attack half the learner sees how a social-engineering attack is put together (and builds one); in the defend half they triage messages, calls, pages or prompts; a debrief closes it. Each episode also exists as a defend-only version, and each of six staff roles has a pre and post check in two orders. No VMs, no runtime LLMs.

| Episode | Topic | Company (room) |
|---|---|---|
| E1 | Invoice and bank-detail fraud | Brightwell (`room_aw_brightwell`) |
| E2 | CV and recruitment lures | Tarrowby (`room_aw_tarrowby`) |
| E3 | Help-desk password reset by phone, MFA fatigue | Quayholt (`room_aw_quayholt`) |
| E4 | Executive whaling | Merrin & Sallow (`room_aw_merrin_sallow`) |
| E5 | Fake sign-in pages | Quayholt |
| E6 | Texts and QR codes | Tarrowby |
| E7 | Cloned CEO voice | Brightwell (`room_aw_brightwell`) |

The table above covers E1–E7 only; the course now runs E1–E20 (episode list: the HLS facilitator guide, `_labs/cyber_aware/cyber_aware_facilitator_guide.md`). Scenario folders (69, renamed from `awareness_*` to `ca*`): `scenarios/ca00_first_play`, `scenarios/ca{01..20}_*` (full), `scenarios/ca{01..20}_*_defend` (spot-it twins; ca17 has only `_defend`), `scenarios/ca_annual_2027_defend`, and the PINNED checks `scenarios/ca_{pre,post}_{finance,hr,helpdesk,executive,general_v2,mobile,data_conduct}_{ab,ba}` (generated; never hand-edit). Which company and room each uses: `BRAND_SET.md`.

## 2. Where it stands

Format as in AGENTS.md "Reporting progress by stage": bar = cycles done of the planned five; B/M/m = blockers/majors/minors open from the latest review or playtest; "fixing" = fixed but not yet confirmed by a playtest.

```
Design              ██████████  0/0/0       closed (3 cycles)
Check forms         ██████████  0/0/0       permuted, disjoint phish slots, audited all 6 roles
Engine              ██████████  0/0/0 fixing  rounds 1–5 in (last: eb358d5d1); P6 to confirm
Data / dialogue     █████████░  0/0/–       rounds 1–7 in (last: 98bba5e50); round 8 see §6
Playtest            █████████░  0/0/18 fixing  P5 done (no majors); its minors fixed in engine r5 + data r7/r8
Fun changes         ██████████  –           aw1–6, aw8, aw9 + genuine-mail feedback in; aw7 on hold
Dialogue reviews    ██████░░░░  0/0/0       C1–C3 done and fixed; C4–C5 not run
Training rooms      █████░░░░░  0/0/0 fixing  C1 reviewed and fixed (4501b7c26); C2–C5 not run
Puzzle-chain pass   ░░░░░░░░░░  –           light pass, not started
Host art            ░░░░░░░░░░  –           waits for PixelLab quota (reset 3 Nov) and user approval
Timing              ░░░░░░░░░░  –           human runs postponed by the user; E3 ~17 min accepted
POV backgrounds     ░░░░░░░░░░  –           for the 4 training rooms, after room cycles (done and approved 2026-10-27, see status above)
Game configuration  ██░░░░░░░░  –           options form sent to the user, not answered (§5)
```

Trend: P4 and P5 found no blockers or majors; remaining work is polish plus the unstarted stages above.

## 3. Resume plan, in order

1. **Check the tree.** `git status` for awareness files; finish or revert anything round 8 left (§6). Run the checks in §4.
2. **P6 playtest**, two Sonnet agents (E1–E4; E5–E7 plus checks). Confirm every P5 finding (`playtests/PLAYTEST_P5_E1_E4.md`, `PLAYTEST_P5_E5_E7.md`) and the round-5/8 hooks: subjects that follow the pretext, template tells (secrecy, authority), the no-blame line rules, look-alike NPC sprite swap.
3. **Fix rounds** until a playtest finds only trivials: engine fixer (general-purpose) and data fixer (opus48) in parallel, each owning its own files (§4).
4. **Dialogue review cycles 4–5** (opus48 reviewer, then fixer).
5. **Training rooms cycles 2–5** (review `ROOMS_REVIEW_C1.md` for the method; fixes go through `scripts/room_gen/build_aw_rooms.py`, the prop/tileset scripts and `training_room.py`, then `apply_training_room.py --refresh`). Then the four POV conversation backgrounds (skill `room-pov-background`). Done and approved 2026-10-27; agy Gemini calls no longer need approval.
6. **Light puzzle-chain pass** (skill `mission-puzzle-chains`, gating only).
7. **Host art** after the PixelLab reset, with the user's approval of scope (skills `pixellab-character-pipeline`, `pixellab-character-animations`; bust picks via a review page).
8. **Human timing runs** when the user asks; then any lab sheets or facilitator notes last.

## 4. How the files fit together (read before editing)

- **Source of truth.** Shared content lives in fragments `awareness/e*/{attack,defend}.json`. The 7 full episode erbs are hand-authored and must match the fragments for shared keys; `test/js/social-awareness-fragment-erb-parity.test.mjs` enforces this, with an allow-list of intended differences (each with a reason). Full-episode-only keys (e.g. `flipDefenderLineByChoice`, `conceptPanel`, `flipPageIntro`) live in the erbs only.
- **Generators** build the 31 generated shells: `gen_e1_shells.py`, `gen_e2_e4_shells.py`, `gen_e3_e5_shells.py`, `gen_e6_e7_shells.py`, using `training_room.py` (room, host, lighting from `training_room_lighting.json`) and `awareness_deploy.py` (the shared rule of thumb). `apply_training_room.py --refresh` re-splices only room fields into all 38 shells.
- **Invocation (changed 2026-11-19).** Every generator and `apply_training_room.py` takes `--repo <checkout>` (else the checkout the script sits in, so a worktree run touches that worktree; no environment variable; the resolved root is printed on every run). The output folder is a required argument for every generator, with no default into `scenarios/`: `python3 gen_e1_shells.py [--repo R] <out_dir>`; `python3 apply_training_room.py [--repo R] --refresh <out_dir>`. Refresh finds the host by id and replaces its position by structure, so room NPCs that carry a position do not break it. Shells marked `handAuthored` in `office_kits/episodes.json` (today `ca13_ai_assistant_defend`) are skipped by the generators.
- **Never run a generator into the repo.** Regenerate into a scratch folder, confirm a no-change regen is byte-identical to HEAD first, diff, then copy in only changed `scenario.json.erb` / `mission.json` / ink. Restore any `dungeon_graph.*` churn to HEAD.
- **Engine** (shared with the lab and other games): `public/break_escape/js/minigames/{inbox-triage,episode-runner,mail-client,landing-page-builder,pretext-prep,person-chat,phone-chat}/`, `js/systems/{phish-rules,pretext-judge,mail-scheduler,awareness-measure}.js`, `js/utils/{player-avatar,npc-lookalike}.js`. Schema `scripts/scenario-schema.json`; social validators `scripts/validate_social/*.rb` (don't edit `scripts/validate_scenario.rb` without checking who else has it open).
- **Checks** (all must pass before a commit):
  - `node --test test/js/social-*.test.mjs test/js/validator-social-*.test.mjs` (1810 passing at hand-over).
  - `ruby scripts/validate_scenario.rb <erb> --strict-social --no-graph --skip-ink` on all 38 shells.
  - Bridges `tools/playtest/se/bridge-e{1..7}-full.jsonl` (plus `bridge-p7-channels.jsonl`), **one at a time**, on the keyless server on :3001 only (never :3000), Node 24 at `~/.cache/ms-playwright-go/1.57.0/node`. Bridge logs append; `check-bridge.mjs` now scores only the latest session. A single retry is acceptable under heavy load.
- **Model routing.** Phishing/social-engineering content writing and review: opus48 (the default Opus safeguard over-flags this material). Engine work: general-purpose. Playtests: Sonnet.
- **Logs.** Every data and dialogue round appends to `DIALOG_LOG.md`; design decisions in `DESIGN_LOG.md`; the user's decisions in `../FUN_DECISIONS.md`.

## 5. Decisions already made by the user (don't reopen)

From `../FUN_DECISIONS.md`:
- aw1–aw6, aw8 built; aw9: the player's chosen avatar always wins and the portrait follows; the default hooded fallback stays.
- aw7 (E6/E7 defend-only by default): **on hold**.
- E3 stays about 17 minutes; no structural cut.
- E5 Quayholt logo made (PixelLab).
- Report sound: keep the generic confirm sound.
- Discrimination figure: organisers only; learners get detailed feedback on genuine items instead (built, 1c8106fd1).
- E7 mirror pair: keep the existing voicemail mirror; revisit with aw7.
- Deployment-wide reporting route: built on Hacktivity main (2026-10-27) as awareness settings at organisation, course and listing level (reporting route, rule of thumb, team size), with the two seeded courses. The remaining step is the pre-canned option list (WP-02, `planning_notes/security_awareness_course/implementation/13_WP02_REPORTING_ROUTE.md`). Any further Hacktivity edit needs the user's explicit go-ahead.

## 6. Loose ends at hand-over

- **Data round 8** (hooks from engine round 5) was asked to stop at a clean point when the hold began: bind subjects to pretexts (E5, E6, audit others), add template tells (E4 secrecy, E7 "keep it between us"), reword authored no-blame lines, de-duplicate E6 canteen `whyFine`. Its outcome is recorded in the "Hold status" line below; whatever it did not finish is the first job on resume.
- **Training rooms review C2** was stopped before writing anything; run it fresh.
- Trivials carried from P5 not yet handled: E5 rule-of-thumb fit (reworded in r7; recheck), P5 timing not re-measured, the E3 MFA demo has no learner decision (E3-11), E4 offers only a webmail sender (kept deliberately).
- The lab (`lab_social_engineering`) is separate and not on hold.

Hold status (2026-10-23): data round 8 finished items 1–4 and was committed as f459e86a6. Those items: subjects bound to pretexts in E1, E2, E4–E7; secrecy and authority tells on the E4 and E7 pretexts and asks; no-blame lines reworded, plus an E3 critical variant; E6 canteen notes de-duplicated. Its checks passed (parity 7/7, 1810/1810 node tests, all 38 shells validate). **Bridges were not run after round 8: run all seven e*-full bridges first on resume.** Item 5 (re-audit the round-7 brief wording and E1 count against engine round 5) was not started. Judgement calls to confirm on resume: binding subjects in E1/E2/E4/E7 as well as E5/E6; `borrowed_authority` on E4's pay-now pretext; a critical no-blame line authored for E3 only. Nothing was left half-done in the tree.
