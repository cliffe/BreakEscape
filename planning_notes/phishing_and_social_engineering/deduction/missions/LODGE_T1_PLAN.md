# eh_lodge redress T1: secretariat, AV room, kitchen (office life and network ops) — WIP, rev 0

**Status: WIP, paused by the owner on 3 Dec 2026 partway through Stage 1 (analysis) of the `mission-office-life` skill.
Not ready for review.** These are the Stage 0 baseline and the Stage 1 findings so far, plus draft decisions.
Every number still has to be measured. Sources: LODGE_REDRESS_PLAN rev 7 (§2.2, §3.2, §3.4 L3, §6.3 T1, §9 Q5),
../PERSONAL_QUESTS_PLAN.md rev 1 with its R1 findings (`/data/tmp/scratch/pq_r1_findings.md`), and LODGE_VOICE_CAST.md.
The base is build/deduction at ce7ba3907b, which includes T0 at 5523a3399d.

## 0. Baseline (Stage 0, saved in /data/tmp/scratch/lodge_t1/)

- `validate_scenario.rb`: 0 errors, 78 warnings (`validate_base.txt`).
- `--office-summary` gives 22 NPCs (`v1_summary_base.txt`). Six existing members already have needs, each leashed to the
  hall, foyer, library and bar group (Menon, Oduya, Wrona, Quayle, Hargreaves, Siobhan; Gwen is on the foyer, hall and
  bar). **No leash includes the new rooms**, so no existing NPC gains a trip into them. No NPC has any chatter (0 pools).
- `lock_key_diff` baseline: 16 lock nodes, 2 gates (`baseline_locks.json`).
- Not yet done: `positions_base.txt` (recipe §9), the V6 TTS count.
- Scenario flags: the lodge sets no `npcThoughts` (the default is true, because the lodge is not m01-m10, so icons and
  picture chat are on) and no `officePresets`. `gameClock` starts at Fri 21:30, rate 1. Attacks are on. The five
  suspects fight; Gwen, Kwame and Siobhan are `koImmune`.

## 1. Draft decisions so far

1. **No scenario-wide `officePresets: true`.** It would give presets to every declared object in all 21 rooms and change
   the suspects' carry and needs targets. Instead, hand-write each `affordance` on the new rooms' objects, as the lodge
   already does (V1 diff: only the six new NPCs may change).
2. **NPC ids**: `ded_l_clerk` (Yasmin Chaudhry), `ded_l_treasurer` (Nilesh Solanki), `ded_l_staff_it` (Jun Watanabe),
   `ded_l_av_tech` (Ama Owusu), `ded_l_caterer` (Camila Ospina). The voice cast's placeholder `ded_l_it_volunteer`
   becomes `ded_l_staff_it`. D53 keeps each character's name, so the IT account's `creds.username` is `j.watanabe`,
   not the redress's `rhys.it` (the Rails fixture's `rhys` is only a fixture). `ded_l_staff_it` is listed in
   `access.people` on the booking server, and the grant is `access: "user"`.
3. **Sprites**: all five atlases have seated frames. Four have the drink, use and phone poses; `camila_ospina` has
   **no pose frames** (owner item). None of the five is used in m01-m10 or eh_*.
4. **Booking server**: `lodge_booking_srv` is a `type: "pc"`, `headless: true`, `lockType: "login"` object in the
   AV room rack, with one service (draft name `booking`). It has one true weakness `default_creds`
   (class `default_creds`, grants the session above) and one decoy. Route id
   `lodge_booking_srv.booking.default_creds`. `worksOn: { "class": "default_creds" }` goes on the `techniques` entry
   `default_signins`, not on the card `lodge_card_default_creds`. Never put `offWhen` on it.
5. **E-OPS client wiring (packet OPS-C, Sonnet)**. The server is built and tested
   (`test/models/break_escape/deduction_ops_claim_test.rb`). No client code sends an ops claim yet. The design:
   - `deduction-runtime.js` `claimFor`: a source `ops:<findingId>` (split on the first `:`) gives
     `{ via: 'ops', id }`; an empty id gives null.
   - `apply-actions.js` `grant_fact`: a new optional key `"ops": "<findingId>"` sets the source to `ops:<findingId>`
     (both the fact form and the route form). It needs a schema row and a validator rule: the id must be an ops route
     of that fact (extend DL30).
   - The grant comes from a top-level trigger (the next free id is t_lodge_27) on
     `network_technique_used:lodge_booking_srv.booking.default_creds`
     (emitted at `network-view-minigame.js:1074`, also on a repeat use), with `once: false`, so re-using the card
     recovers a lost claim. The claim persists through `ded_pf` like any other.
   - `deduction-model.js` `routePlace`: `via === 'ops'` without a `place` uses a new `deduction-strings.js`
     `placeOps` string, and the lodge route also carries an explicit `place` and `room: lodge_av_room`.
   - Tests: claimFor cases, grant_fact with `ops`, routePlace with and without `place`, a harness that emits the
     event and asserts `claimCell(..., {via:'ops', id})`, the validator rule, and a live chain (plug in, scan, check,
     confirm, use, see the cell, reload; the decoy is refused).
6. **Security windows**. "Her window ends when she sits down again": the window runs from `npc_left_post` until the
   owner is back at post, when the PC answers `attended`. The owner-return bark comes from
   `npc_caught_at_post:<id>` (`npc-needs.js` `_checkCaught`). An already-open screen is not closed, so the bark is
   the warning. Each window gets its own measurement.
   - The clerk's PC, open in her window, shows a repeat of Hargreaves `own_name` (`lodge_hargreaves_online`).
   - The treasurer's PC always locks. You get in with the blotter password or the existing keylogger kit (a new
     `captureProof` on him). It repeats Oduya's DeepOne fact and gives a second plain-fact route to
     `lodge_forum_host`, a client fact today (it has no deduction key) that LURE_JUDGE_PORT may later move.
   - The IT volunteer's PC, open in his window, has a to-do note that points at the booking box's factory sign-in.
     It is a pointer and grants nothing.
7. **Levers (draft)**: a tea break mapped on `conversation_closed:ded_l_clerk`; an errand in the clerk's ink (its
   pretext text goes to opus48 under the CVP rule); one-way coupled breaks at the kitchen urn and kettle (pairs: clerk
   with treasurer, IT volunteer with the AV tech; the caterer greets at the urn). Exchanges are lore or pointers only.
8. **Personal Quests overlap**: the PQ plan is still rev 1, with 4 HIGH findings open, and E-GH `giveRequires` is not
   built. The loft key (T2) and the archive key (T3) open rooms that T1 does not build. A key with no door would be a
   red herring, so the recommendation is that **T1 lands the givers and their office life only; each give ships with
   its door's tranche**, gated by E-GH. For Menon's information quest, T1 supplies only the ops route. The quest's
   gate (R1-6: a neutral ops finding, not `lodge_menon_have_1`) is for PQ rev 2 to decide.

## 2. Open owner questions (drafts, with recommendations)

- Q1 Gives in T1? (a) T1 builds the givers, and the key gives ship with T2 and T3 behind E-GH (**recommended**: no
  key without a door). (b) Ship the gives in T1.
- Q2 The caterer has no pose frames: (a) keep `camila_ospina` with `poses` off (**recommended**, no spend); (b) make
  the PixelLab pose frames; (c) swap to an unused awareness atlas that has poses.
- Q3 The clerk as a key holder from T3 raises V2 when her needs leave the secretariat. Either give the secretariat its
  own kettle and leash her to it, or accept V2 with a reason (she is `koImmune` and the give works anywhere).
  **Recommend the own-room kettle.**

## 3. Still to do (in skill order)

The rest of Stage 1: the cast audit table with file:line, the rooms and machines list, the secrets list, and the tier
(the draft is tier 3). Then Stage 2: the people table, needs numbers after measurement, rooms and affordances, poses,
`SPOKEN_LINES.md` and `DIALOGUE_SAMPLE.md`, the sync budget, costs and approvals, and the test plan. Then the packets,
model routing (build Sonnet, reviews opus55, SE text opus48, classifier stop goes to opus48), file ownership (the scenario erb, `lodge_rooms.py`,
`deduction-runtime.js`, `deduction-model.js`, `deduction-strings.js` and `apply-actions.js` each have one owner at
a time), live proofs, and then the five review rounds arranged through the coordinator.
