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

For the BE0 form, design calls I am **not** taking in this cycle (from "New features considered"):

1. **Ops-log reader for the badge step.** Val's office could have an ops log whose seed rows show SC-4471's overrides during both drills, and the player would flag the odd row. Pro: a readable, deducible next step and one screen the NPCs agree with (rows 7 and C). Con: logSources are allowed only in test and demo scenarios today, so this is engine work and needs a probe. It is also a mechanic m02 would have to teach, and it adds a third document to a gate #482 has just made consistent (row 1 risk). Recommend: no, unless PX's next regrade still finds players stuck at the naming step.
2. **Reeves's call shown as an access change.** The booking pull could appear as the player's contractor access being dropped at a card reader. This lifts rows 5 and 11, which are not targeted here, and it changes a beat the owner has already approved (Val's challenge). Recommend: defer to a later cycle aimed at rows 5 and 11.

## Rows not lifted by this plan

None of the three targeted rows is expected to stay at 3. Rows 1, 7 and C reach 4 with #482, #491 and slice B on the recorded routes. This plan holds them at 4 on the weakest routes: the offline HaX thread, the post-decision minute, and the unplayed debrief cells.

Not targeted, and noted for the next cycle: row 2 (Kim's office, about 3 min 20 s mostly one-way, and the 3-minute debrief), and row 11 (the field-kit drop has no later effect, and a refused deal costs nothing visible on the offline route).

## New features considered

**Draft, digest pending:** `tmp/handover/missions/NEW_FEATURES_DIGEST.md` did not exist when this was written. Written from the brief's list, the m02 erb, and the A24 entry of `docs/ACCESS_AND_NETWORKS.md`. Redo against the digest before plan review.

- **Office life.** Uses: m02 is the office-life standard (needs, routines, chatter, once-only exchanges, levers, motion-lit rooms). Could use: nothing more for rows 1, 7 and C. A next step read from people is already carried by Val, Doyle and Bernie. Chosen: none. More chatter would add voices on the same news (row 1).
- **Physical security devices.** Uses: watched lock-picking (lockpick-catch), the server-room card reader, lanyard covers as items (not A13 wearables), the field kit into a network port (a bespoke N1-style beat), and the PIN oracle. Could use: A24 ops log for the badge step (rows 7, C), A2/A12 for Reeves's door overrides (rows 5, 11), A13 wearables for the lanyard (no row gain). Chosen: none this cycle. A24 is restricted to test and demo scenarios and would need a probe; see Owner call 1. The others serve rows this plan does not target, and kit stays cumulative.
- **Threat that acts.** Uses: Ghost cuts a pump and the lights, drops the field kit, hijacks the relay and re-encrypts pharmacy; Reeves pulls the booking by phone. Could use: Reeves's override shown in an access log, or the booking pull shown as revoked access (rows 5, 11). Chosen: none for rows 1, 7 and C; see Owner call 2.

VM flags stay required on every route. None of the above would bypass them.
