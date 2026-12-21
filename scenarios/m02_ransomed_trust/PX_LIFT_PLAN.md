# m02 Ransomed Trust: PX lift plan (MI3)

## Header

- Mission: m02 Ransomed Trust (campaign; m01-m03 owner rules apply).
- Read from: scenario, ink and STORY_FACTS.md at MS2's `fix/m02-r4-minors` HEAD dd8676815d (R4 slice B on top of main with #482 slice A and #491 toast hold). This plan's worktree is at 71fd574e35. Anchors below are `erb` = `scenarios/m02_ransomed_trust/scenario.json.erb` and ink file lines **in that slice-B tree**. They stay valid once slice B lands on main. Build on main after slice B lands, never before.
- Rows targeted, PX R4 score and cause:
  - **1 No repetition: 3.** Ghost route M4 (debrief "somebody is teaching them" four times) and offline route m8/m9/m10 (HaX repeats in her own thread, relay confirm echo). Source: `tmp/handover/m02_dialogue/reviews/PX_REVIEW_R4.md` scorecard row 1, findings M4, m8-m10.
  - **7 Progressing: 3.** Brisk M1 (three pointers in 17 s at the strike) and M3 (HUD task never met); offline M2 (Reeves gate on a badly named document) and m7 (timed texts landing on other beats). PX_REVIEW_R4.md row 7, M1-M3, m7.
  - **C Coherence: 3.** m1 (Reeves told as news after he confessed), m2 (warning lists a cabinet Gary handed over), m4 (debrief says "your terms" while Ghost is silent). PX_REVIEW_R4.md row C.
- Current row: 3,4,4,5,4,4,3,4,4,4,4,3.

## Diagnosis after slice B

Every R4 finding behind these three rows is closed by #482, #491 and slice B (`git log origin/main..HEAD` in the m02-r4b worktree: b332ae4500, 35b4b26de2, 13b884270a, 839000f6d5, 5e277a69c2, 9e93ae2fe5, b66bdeb9f8, 8bde8c0bcb, a060285323). Read against the three recorded routes, my judgement is:

- **Row 1 reaches 4 on all three recorded routes.** Brisk was 4 already. On the Ghost route, M4 was the only heavy repeat. On the offline route, m8, m9, m10, t2 and t9 are cut. One design-level repeat remains, and slice B does not reach it. HaX re-states "there is an insider" in three timed texts before the badge exists: erb:1061 ("Someone inside made that call."), erb:1161 ("Whoever made that call is still in the building...") and erb:1273 ("Somebody on staff works for ENTROPY..."). The offline recording has all three, at 09:11, 13:47 and 15:11. R4's m10 fix kept the first two and the hub recap went, so a fresh reviewer can still count three same-medium tellings. Change 1 holds the row.
- **Row 7 reaches 4 once PX's live proofs 1, 2 and 4 pass on main.** The strike now sends one ward pointer (erb:1660, skipped once the lead is pulled), and the badge text no longer says "first". The post-log gate is consistent (M2), and the naming nudge holds through Bed 4's crisis (erb:1036, `holdWhileGlobal`). The structural weakness that remains is after the restore decision. On every non-offline route HaX sends **two boardroom pointers 40 s apart**: the naming nudge at 30 s (erb:1036/1044, "Before the comms relay: ... name them") and the relay pointer at 70 s (erb:1432, "the comms relay is the last thing you do here"). On the paid route these sit among five HaX texts in 50 s (route text 20 s, nudge 30 s, swap services 40 s, Bay B about 62 s, pointer 70 s). On the offline route, the held nudge is released by Bed 4's outcome and lands seconds after erb:1478/1484, which also say "the boardroom comms relay is the last thing you do here". Both cases give two next-step texts for one place, and the relay clause is told twice in the same medium (rows 7 and 1). Change 2 holds the row.
- **C reaches 4 on the three recorded routes** (m1, m2, m4 and m15 are closed). The weakest route for C is now an **unplayed** one. R4 "Not covered" lists FULL_PAID, Bed 4 bagged, combined recovery, expose, the handover and hostile stances, the named ambush, Kim "Pay"/"Refuse", and the debrief optional items. All four C findings so far (m1, m4, m15, m16) came from the debrief composing route claims from about twenty globals. No route is held to "each claim told once, and true for this cell". Change 3 makes the debrief's claims a checked matrix and records one more route through the cells that have never been played.

No story-structure, cast or map change is warranted for these rows. Map flow showed no row-7 cause in R4: the boardroom code comes from Kim's diary or HaX's opt-in hub (`m02_phone_agent0x99.ink:1080-1085`), and the post log, Reeves and the relay share one room. The plan is therefore lean: three changes, no new art, no engine work, and **no voiced line added, changed or cut**. HaX's phone texts and phone chat are not in `tts_cache/m02_ransomed_trust`: the cache holds no agent0x99 entries.

## Changes

### Change 1: HaX's insider thread carries only new facts (rows 1, 7; size S; no engine)

Why: each HaX text on the insider thread should add one fact the player did not have: the call came from inside, then why the call was made, then where the badge will be. As written, three texts open by re-stating that an insider exists.

What the player sees (all routes): at Gary's talk, "It came from an internal extension. Someone inside made that call." (unchanged). When Val's office opens, a text about **why** the call was made, which points at the server room. When the first insider evidence lands, a text that files it and points at the badge, with no re-premise.

Friction: none added. The next step in each text is unchanged.

Edits (erb, text only; conditions and delays unchanged):
- erb:1161 (`val_opened_office`). Old: "That'll hold. Whoever made that call is still in the building, frightened of what's on that backup server. Go and find out why." New: "That'll hold. That call was meant to keep you off the backup server. Go and find out why."
- erb:1273 (`insider_evidence_partial`). Old: "That's filed. Somebody on staff works for ENTROPY, with the run of the building at night. Their backup server should name the badge." New: "That's filed with the rest. Ghost's files on the backup server should name the badge."
- erb:1061 unchanged.

Spoken lines: none (phone texts are not voiced). Before the hash, grep tests and goldens for the old strings: `test/js/m02-blind-fixes.test.mjs`, `m02-restore-weight.test.mjs` and `m02-r4-majors.test.mjs` hold at least one of the edited texts, and so does `test/js/fixtures/ops_unchanged/validator_and_graph.json` (re-record it).

### Change 2: one boardroom text after the decision (rows 7, 1; size M; no engine)

Why: after the restore decision the player has one place to go, the boardroom, where the post log, Reeves and the relay all are. HaX should say so once. Today a player with the badge but no name gets the naming nudge and then a second relay pointer. On the offline route the Bed 4 outcome text and the released nudge arrive together.

What the player sees:
- **Brisk / paid, free keys or combined, badge known and not yet named:** at 30 s, one text: "Whoever carries SC-4471 is still in the building. Boardroom, west of handover: read its post log and name them. Then the comms relay." (post log not read; 23 words). Or: "Whoever carries SC-4471 is still in the building. You've read their post's log. Name them, then the comms relay." (post log read). No 70 s pointer follows. The route text (20 s), the paid swap-services text (40 s) and the Bay B text stay; they carry cost, not direction.
- **Badge not known, or Reeves already named at decision time:** the 70 s pointer (erb:1432) plays as today. It is the only boardroom text.
- **Offline, badge known and not named:** the Bed 4 outcome text drops its relay clause ("Ward says he's breathing and a nurse has the bag. That was you." / "The ward's told me about Bed 4. I'm sorry."). The held nudge, released as Bed 4's crisis clears, is the one boardroom text, with the relay clause above. Offline with the badge unknown or Reeves named: the Bed 4 texts play as today.
- A player who names Reeves in the 30 s before the nudge loses it (`skipIfGlobal: insider_identified`, unchanged) and gets no relay pointer. That player is standing in the boardroom: both naming paths need the boardroom post log or Reeves's face. The relay is in that room, and Reeves's confession leads to it. Live-check this case (proof item 3).

Friction: none added. Fewer texts in the busiest minute.

Edits (erb; conditions take no `||`, so split by twins):
- erb:1036 and erb:1044 (naming nudges): message text as above. Condition and hold unchanged.
- erb:1432 (relay pointer, `make_ransom_decision`): add `&& !globalVars.insider_badge_id_found` to the condition. Append a twin (last on the list, `_comment` naming this plan) with the same delay, skip and text, with `&& globalVars.insider_identified === true`. The pointer then fires only when no nudge is due. When the badge is known but Reeves is not named, the nudge carries the relay.
- erb:1478 and erb:1484 (Bed 4 outcome texts): add `&& !globalVars.insider_badge_id_found` and append two twins carrying `&& globalVars.insider_identified === true` with today's text. Append two more twins carrying `&& globalVars.insider_badge_id_found === true && !globalVars.insider_identified` with the relay clause cut (text above).
- New eventMappings are appended last on the HaX list. Run `check_mapping_index_drift` and keep retired indexes in place.
- Test: a JS test (new file `test/js/m02-px-lift.test.mjs`) evaluates each post-decision HaX mapping's condition for the cells {paid, free keys, combined, offline} × {badge unknown, badge known and unnamed with post log unread or read, named}. It asserts that exactly one reachable message per cell mentions the boardroom or the relay. Add it to the JS harness copy list if it imports an engine file.

Spoken lines: none.

### Change 3: the debrief's route claims as a checked matrix, plus one unplayed route recorded (row C, with row 1 on the debrief; size M; no engine)

Why: C's weakest route is now an unplayed one. The debrief reads about twenty globals, and four of R4's C/row-1 findings were debrief claims that were wrong or repeated for a cell nobody had played. This change gives every route claim a single owner line and checks it across the cells.

What the player sees: nothing new where the debrief is right. Where the sweep finds a wrong or doubled claim, the player hears one line fewer, or the variant that fits their night.

Work:
1. **Claims table in STORY_FACTS.md** (new subsection under section 6, Outcomes). Columns: claim family, owning knot and line, cells where it plays, what it must say. Families: (a) how and when the wards came back; (b) Ghost's continued access ("still in that network"); (c) Reeves's end, and whether the player already heard it from him (confronted, ambushed, named to HaX, never met); (d) Kim's vote and the player's advice; (e) Gary's outcome against exposure and protection; (f) the ENTROPY training / Derek link; (g) deaths, matching the credits count; (h) Ghost's deal kept, broken or void.
2. **Route fixtures** under `scripts/ink_runtime_check/m02_routes/`, one per unplayed cell: FULL_PAID; combined recovery; offline with Bed 4 bagged; offline with Bed 4 lost; expose after the named ambush; Reeves stances handover and hostile; Kim advice Pay, Refuse and Time × paid and offline; free keys plus send (deal kept). Each walks the debrief with the optional items picked. `said` covers the family's owning line, and `notSaid` covers that family's other variants and the known doubled phrasings ("still in that network" outside its owner, "on your word" without advice, Reeves introduced as news after `insider_ambushed` or face-to-face naming).
3. **Fixes the sweep finds** are made by cutting or regating voiced lines (a `{flag:}` gate, or a choice hidden once its family is told), never by rewording. Any wording change goes back to the plan reviewer as an addition to the spoken-line list before it is built, then through npc-dialog-review and TTS.
4. **One recorded route for PX** (playtest, native Sonnet): combined recovery, Kim advised "Pay", Reeves named to his face, evidence sent, the debrief's optional items all opened. This covers four never-played cells in one run.

Friction: none for the player.

Spoken lines: none planned. Cuts and regates found by the sweep are listed in the build report, with each line's TTS key, so cached audio is pruned rather than regenerated.

## Build slices

Build only after slice B (`fix/m02-r4-minors`) has landed on main. Branch from main.

1. **Slice 1: Changes 1 and 2** (Sonnet). These are text and condition edits in the HaX list and the new JS test. Static checks: validator, `check_mapping_index_drift`, the scenario renders, `bin/test-js` on the m02 tests, grep of tests and goldens for every old string, the ops_unchanged fixture re-recorded, and `tools/run-ink-routes.sh --only m02`.
2. **Slice 2: Change 3, parts 1 and 2** (Sonnet). The claims table and route fixtures, with no game edits. Run the fixtures: the failures are the fix list.
3. **Slice 3: Change 3, part 3** (Opus if any fix needs a judgement between two lines; otherwise Sonnet). Cut or regate per failure. Static checks: ink compile, `tools/run-ink-routes.sh`, npc-dialog-review only if a reworded line was approved, and TTS prune for cut lines.
4. **Slice 4: Change 3, part 4.** The recorded route, then a PX delta on rows 1, 7 and C.

## Live-proof checklist

Paste PROOF_BRIEF_RULES verbatim into the proof brief. Use real tap-to-walk talks from the front.

1. Brisk paid route: from the decision to the boardroom, read every HaX text with its time. Expect one boardroom text (the 30 s nudge carrying the relay) and no 70 s pointer.
2. Offline route with Bed 4 bagged, then again with Bed 4 lost: expect the Bed 4 text without the relay clause, then the one released nudge carrying it.
3. Paid route, naming Reeves to his face within 30 s of the decision: expect no boardroom text, and the relay reachable from that conversation.
4. Paid route with the badge unknown at the decision (flag 4 not yet in): expect the 70 s pointer once.
5. Val's office opening, then first insider evidence: read the two new HaX texts on screen.
6. Both main routes (brisk paid, offline) through to the credits.
7. The recorded combined/Pay/named/expose route through to the credits (Change 3, part 4).
8. PX's owed proofs 1, 2 and 4 from PX_REVIEW_R4.md (#482) run in the same session if they are not yet done.

## Owner calls

None needed for Changes 1-3: they are text trims and checks, each clearly better than leaving it, with no voiced change.

For the BE0 form, one design call this plan does **not** take (from "New features considered"):

1. **Ops-log reader for the badge step (A24).** Val's security office would get an `ops_log_terminal` reading one log source. Its seed rows would be the drill nights' door holds by the night-security post's badge, among ordinary swipes. The player flags the row that does not belong, and the right flag counts as one more way to name the post, alongside the boardroom post log, the night rota already in that office (`read_night_rota`, `m02_npc_asset.ink:34`) and Reeves's safe (the gate at `m02_npc_asset.ink:108`).
   - For: a deduction the player does, not one they are told. It teaches reading an access log, at the insider-threat beat. It puts Ghost's log (SC-4471) and the building's own record on one screen (rows 7 and C; row 2).
   - Against: the building's access control is down tonight, so the reader has to be framed as Val's own export of past drills. Today only `test_ops_*` and `demo_ops_*` scenarios may declare `logSources` (`docs/ACCESS_AND_NETWORKS.md:965`), so allowing it in a campaign mission is engine and validator work. The digest's section 7 lists the read side as unverified. A seed row's `as` must be an NPC id, and with `showCardHolder` it could print Reeves's name and spoil the post-to-person step. The security office already holds the night rota, a second source for the post. A player who reads the reader next to Ghost's log, the rota and the post log gets the badge-to-post fact up to four times (row 1), at a gate #482 has just made consistent.
   - If taken: a probe slice comes first. (a) Run `test_ops_logs` `PLAYTEST.md` beats 8-19 on main, to prove the read side and the seed-row anomaly flag live. (b) Put a throwaway reader with two seed rows in a `test_ops_*` copy of the security office, and check what IDENTITY shows for a post badge with `showCardHolder` true and false. (c) Only then change the scope rule and append the flag's mapping last. The flag is client-only (best effort, per the cheat-resistance policy), which is acceptable because it is one of four routes, not a gate.
   - Recommend: no in this cycle. Revisit if PX's next regrade still finds players stuck at the naming step.

## Rows not lifted by this plan

None of the three targeted rows is expected to stay at 3. Rows 1, 7 and C reach 4 with #482, #491 and slice B on the recorded routes. This plan holds them at 4 on the weakest routes: the offline HaX thread, the post-decision minute, and the unplayed debrief cells.

Not targeted, and noted for the next cycle: row 2 (Kim's office, about 3 min 20 s mostly one-way, and the 3-minute debrief), and row 11 (the field-kit drop has no later effect, and a refused deal costs nothing visible on the offline route). The row-11 fix for the drop is a story beat, not a device outage (see "New features considered").

## New features considered

Checked against `tmp/handover/missions/NEW_FEATURES_DIGEST.md` (21 Dec) and the m02 scenario at dd8676815d. Feature ids (A1-A25, N1-N16) are the digest's.

One story fact decides most of the device family. The ransomware took the building's access control with everything else. The server room reader survives only because Gary won it an isolated controller in 2019 (STORY_FACTS timeline), and his card is "the only credential in the building that still opens anything" (erb:3509). Every other door tonight is a key, a PIN or a lock to pick. A feature built on live readers, card lists or sign-in screens contradicts the premise the player is told in the first minute.

Result: no new feature is adopted in this cycle, so the changes above add no eventMapping, no probe slice and no engine work. One design call (the ops log) goes to the owner. The other candidates are rejected below with their reasons.

### Office life

- **Uses.** `officePresets` (erb:713). Gary is pinned at his post: a caffeine need served from his own mug (erb:3470-3473), one copier run after the conversation in which the keycard changes hands (erb:3482-3488), and the watched-picking catch on his cabinet (erb:3476; the corridor has its own at erb:4883, and `catchHint: false` at erb:666). The Night Handover pair have needs and breaks (erb:5078-5134), coffee and cooler chatter pools (erb:5213, 5218), three once-only exchanges keyed to the cover state (erb:5123-5126), and machines that go off once the night staff are attacked (erb:5211-5221). Motion-lit rooms: server room (erb:3756), emergency storage with a flicker (erb:4250), security office (erb:4681) and the ward approach (erb:5286). Levers: none, by design (`office_life/PLAN.md` section 4: a magnet draws the pair from nothing they guard, and Gary is a fixed NPC).
- **Could use.**
  - A lever (magnet or desk-phone ring) to draw Gary off his cabinet: rows 2 and 3.
  - A security window on Gary's copier page (`habits.print`): row 2.
  - A chatter line or exchange that tells the player where to go after the decision: row 7.
- **Chosen: none.**
  - Gary's lever would remove the lesson the briefing sets up ("Don't let staff see you picking locks", `m02_opening_briefing.ink:108`). It would also move a fixed NPC. His four routes to the card (rapport, leverage, theft, force) already carry row 3 at 4.
  - The copier page would give the player a fact Gary's own talk already gives (row 1).
  - A staff voice pointing at the boardroom would be one more teller in the minute where Change 2 cuts HaX to one text (rows 1 and 7).

### Physical security devices

- **Uses.**
  - Watched lock-picking with the m01 lockpick and field guide (kit is cumulative).
  - One live card reader: the server room, `lockType: rfid`, `requires: server_room_keycard` (erb:3769-3772). The card is in Gary's `itemsHeld` (erb:3503-3512).
  - Social-engineering passes as readable items (agency lanyard erb:2537, Gary's spare erb:3517, staff-room spare erb:5197). HaX's pickup texts are at erb:1084-1103, and the second-pass take-back at erb:2339-2354. The pass is shown to Val in ink. It is not an A13 wearable.
  - The field kit plugged into the backup segment's patch panel: a bespoke `requiresItem` object (erb:4221-4243) that reveals the VM launcher and the flag station (`revealOnGlobal`, erb:3786, 3801). It does N1's job without the network view.
  - ENTROPY's PIN oracle case behind the rack (Ghost's `on_cracker_taken`, `m02_phone_ghost.ink:332`, mapped at erb:2060).
- **Could use, and rows lifted.**
  - **A24 ops log with seed rows and an anomaly** (rows 7 and C; row 2). A reader in Val's security office would show past drill nights, and the player would flag the night-security post's door holds. That ties Ghost's log (SC-4471) to the building's own record and teaches reading an access log. See Owner call 1.
  - **A2 access lists, A12 gates and tailgating** on the ward or corridor doors (rows 2 and 5).
  - **A3 card copying** of Gary's keycard, so he never misses it (row 3).
  - **A13 the pass as a wearable** that NPCs react to on sight (no targeted row).
  - **N1 jack, with N5 unplugging or N7 outage, for the field kit**, so Ghost's "Your field kit dropped for a second just now" (erb:2063-2065) becomes a real outage (row 11).
  - **A4, A6 and A8 sign-in PCs and open screens; A16 and A17 plants and capture proof; A22 and A23 MFA and helpdesk resets; A25 a second step on a lock.**
- **Chosen: none.**
  - A2, A12 and A3 need live readers on doors that the story has dead. Copying Gary's card would also drop the four routes to it, which are the beat's agency. It would bring in a tool m01 never issued, and with it the server's gate split (digest section 6).
  - A13: Val's lanyard challenge is one of the moments R4 names under row 2. A pass she reacts to on sight would end that challenge before she speaks.
  - N1/N5/N7: the gap R4 records under row 11 is that nothing follows from the drop. An outage would send the player back to re-seat the kit at a cost of one walk, with nothing learned. The row-11 fix is a story beat in which Ghost acts on what the drop showed him. It is left to the row-11 cycle (see "Rows not lifted").
  - A4/A6/A8: every PC in the building shows a ransom note (the `ransomware_display` locks). An open sign-in screen contradicts that. A16/A17 have no story need: the player plants one device, the field kit, and it already teaches the idea. A22, A23 and A25 are taught nowhere before m02, they make no sense at 4 a.m. with the systems down, and they would add steps with no payoff.
  - A24: not adopted in this cycle; see Owner call 1. Only `scenarios/test_ops_*` and `demo_ops_*` may declare `logSources` today (`docs/ACCESS_AND_NETWORKS.md:965`), and the digest's section 7 lists the A24 read side as unverified.

### Threat that acts

- **Uses.** Ghost hijacks the Bed 2 pump (the strike), cuts the lights, drops the field kit for a second after the database flag (erb:2063-2065), video-calls with the free-keys offer, hijacks the relay, and re-encrypts pharmacy if the deal is broken. Reeves rings control from an internal phone and burns the player's cover (STORY_FACTS beat 3). ENTROPY's handling notes tell the player he chose that method himself ("Remove their standing", erb:4210).
- **Could use, and rows lifted.**
  - `revoke_card` for Reeves's burn, so the player's pass goes red at a reader (rows 5 and 11).
  - `lock_screen`, so Ghost or Reeves locks a screen in the player's face (row 11).
  - Ghost's drop as a real outage (row 11).
  - Reeves's drill-night door holds shown as rows in an ops log (rows 5 and C).
- **Chosen: none.**
  - `revoke_card` needs a live card system. The player's passes are paper lanyards. The one live card is Gary's, on a controller only IT runs, and revoking it would shut the server room and with it the VM steps. The burn already lands as a person acting through a phone, and its cost is Val's challenge.
  - `lock_screen` has no unlocked screen to act on.
  - The drop is rejected for the reason given under devices.
  - The ops-log rows are Owner call 1.

VM flags stay required on every route, and nothing above would bypass them. Nothing is adopted, so no new eventMapping, probe slice or kit item enters this plan. If the owner takes call 1, that call carries its own probe slice.
