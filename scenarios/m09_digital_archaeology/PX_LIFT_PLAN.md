# m09 Digital Archaeology: PX lift plan (builder spec, review R1 applied)

Status: complete, one spec for a Sonnet builder. Parts 1 to 3 and review R1 (`tmp/handover/missions/m09-lift/R1_REVIEW.md`) are folded in; superseded detail is deleted (git history keeps it). Line numbers are `scenario.json.erb` on `design/m09-lift` at 4fc29cd0a3 unless stated. Where an anchor or text could not be confirmed from the plan and the review, it is marked **[builder: confirm]**. No codes, passwords or flag values appear here. All new player-facing lines are drafts for **npc-dialog-review at build time**, then TTS.

Kind of game: SAFETYNET campaign mission. TV spy thriller, HaX the handler, ENTROPY the enemy, VM flags required and diegetic.

## Background (what parts 1 and 2 decided that still stands)

- Target: row 5 Physical threat (PX score 3, the one real gap). PX's 22 Dec regrade has rows 1, 3 at 4; rows 7 and C owe PX checks on its next leg, not asks. Nothing is owed to the owner (m04 onward: recommended calls taken).
- Dropped earlier: L1 (Sorensen tips the box), L2 (cabinet cost), L4 (regrade leg, already run). #461 already plays the shredder bark and sound in the cage.
- Row 1 (T4, stale objective toasts on the brisk route) is an engine bug for the engine stream, own branch, not this one.
- No runtime ops-log row (A24): the engine has no action for an authored row. No gate on the closet door (A12 gates take north and south doors only). There is no relock action.
- The race timer runs through chats (`:2949`, "no waitUntilIdle"). Any forced person-chat in the race takes seconds off the 120 s, so race-time beats must be non-blocking (lighting, observation text, a bark) and the 120 s and its actions (`:2947-2961`) stay untouched.
- NPCs and their eventMappings register only when their room loads (`npc-lazy-loader.js:120-150`, from `rooms.js:1208-1210`). A mapping on an NPC fires only if that NPC's room has been loaded. The m09 route runner registers every mapping at once (`m09_routes/route.js:67`), so it cannot catch this.
- Dillard's walk-in (`:1712-1719`) fires on `tran_alerted` on every route, with no route check; only Tran's sighting (`:1815-1818`, `requireGlobal: m01_maya_ko`) sets it, and that fires only in `server_closet`. So the walk-in always fires with the player in the closet. PX saw him hostile at the closet doorway with no line (m09L): his knot almost certainly ran unseen. His knot has one line with `#hostile:archive_guard` above it (ink:11, kept above on purpose, puzzle chains R6 m1).
- Lighting emitter variants re-resolve every 250 ms, keyed by object id or texture prefix, first matching `condition` wins, effects `blink|pulse|breathe`, `leds`, `ledColor`. m09 already uses a conditioned emitter (`m09_degausser`, `:1779`).
- `bark`, `setGlobal`, `patrolOverride` are real mapping fields (`npc-manager.js:1927, 1951, 1980`). An off-room person bark shows as a toast (`:3404-3416`), never a phone text, so a tap cannot open a remote talk-down (`npc-barks.js:1427-1437`).
- Voice and register: Dillard is US by design (`:1702`). NPCs speak plainly, no riddles, no em dashes.

## Dropped (and why)

- **The `server_closet` card lock (part 2 option b, part 3 P3.2 a), probe P3 and the "no lock" fallback talk.** The Victoria route strands: `stacks_card` is required only by `restricted_cage` (`:2171-2173`), and on the Victoria import the cage opens by `npcUnlockRequires` (`:2174`) while the hatch hides on `cage_opened` (`:2125`), so that player may never hold a card, never reach `pull_the_uplink` (`:1048`) or the uplink's save (`:1843-1860`) in the closet, and could never win the race. On every route a first entry during the race would also cost a swipe and an rfid minigame inside the 120 s, which the brief rules out. The lock was static, so no antagonist acted either. It was also a server-input change and a lock/key change. With it gone BE0 has nothing to be told.
- **`tran_closet_locked`, Tran's lock mapping and the reader's "LOCKED FROM INSIDE".** The mapping's condition (`!server_closet_entered`) means the closet has never loaded, so Tran is not registered when `deck_choice_made` changes: it could never fire, and `npc.roomId` would not resolve for the move (`npc-manager.js:2791-2805`). With no lock the text would be false anyway: the door opens on one tap.
- **Tran's `patrolOverride` move to (1.2, 4.4).** Nobody watches it (its condition is that the player has never seen the room), `goToAndStay` is client-side so a reload puts him back at (3.3, 3.5), and the tile is within a tile of the lead (1.9, 3.7), so a tap on the lead could list Tran: the R2 fault at `:1788` again. Tran stays where room dressing R2 put him. (`stopOnArrival` was already dropped.)
- **Dillard's walk-in person-chat** (stripped in place, see R5 f). T4 as above.

## Slices

### Probes (before build, one native Sonnet proof run, PROOF_BRIEF_RULES pasted)

Each on a test copy or a temporary branch commit, never main. P3 was dropped with the lock; labels kept so review notes still match.

- **P1. Off-room bark.** Never enter `server_closet`, take the Recruiter's call (`deck_choice_made` true), enter `open_stacks`: does Tran's open-stacks bark show as an off-room toast when his room has never loaded? Registration is the doubt (lazy loader). If it does not show, drop that bark (R5 g mapping 2) and keep the closet bark. Also confirm `onceOnly` is consumed only when the condition passes, not on a failed condition **[builder: confirm]**, for both Tran's closet bark and Dillard's relay.
- **P2. Reader and latch.** Render `closet_reader` in `open_stacks`: it must not sit on the east door, the fire-alarm point or the item at (17.5, 0.94); move it if it does. Reload inside the closet before the call: the latch (`server_closet_entered`) is set by entry, so the reader must keep its post-entry text after reload (globals persist; confirm).
- **P4. Dillard.** After the m09L sequence (`m01_maya_ko`, Tran's sighting sets `tran_alerted` with the player in the closet): with the walk-in chat stripped, does the walk-in still show him, and is he non-hostile until the relay's line? Is `archive_guard_warned` false until the player steps into `open_stacks`? Does Esc on his line leave him hostile?

### Slice A: W, the wipe seen in the room (data only). Size S

**A1. Closet lead lighting.** `server_closet` lighting `:1779`.
Before (end of the emitters object): `..., "server_rack": {"leds": 0.5}, "pc6": {"radius": 22, "intensity": 0.35}}},`
After: `..., "server_rack": {"leds": 0.5}, "pc6": {"radius": 22, "intensity": 0.35}, "beta_uplink_lead": [{"condition": "globalVars.beta_wipe_started && !globalVars.beta_uplink_cut && !globalVars.beta_wiped", "color": "#ff4a3a", "radius": 12, "intensity": 0.6, "effect": "pulse", "above": true}, {"intensity": 0}]}},`
The lead only shows once `beta_wipe_started` is set (`revealOnGlobal`, `:1837`), so the glow cannot show early. The fallback entry covers `beta_wiped`.

**A2. Salvage cage rack lighting.** `salvage_cage` lighting `:2756`.
Before: `"server_rack": {"color": "#ffb060", "radius": 56, "intensity": 0.8, "effect": "blink", "leds": 0.6, "ledColor": "#ffb060"},`
After: `"server_rack": [{"condition": "globalVars.beta_wipe_started && !globalVars.beta_uplink_cut && !globalVars.beta_wiped", "color": "#ff4a3a", "radius": 56, "intensity": 0.8, "effect": "pulse", "leds": 0.9, "ledColor": "#ff4a3a"}, {"condition": "globalVars.beta_wiped", "intensity": 0, "leds": 0}, {"color": "#ffb060", "radius": 56, "intensity": 0.8, "effect": "blink", "leds": 0.6, "ledColor": "#ffb060"}],`
The last entry is today's entry, unchanged. Pulse, not blink or flicker (no photosensitivity clamp needed).

**A3. Rack observation.** `tomb_beta_rack` `:2776-2779`, appended as the third variant (last, because `test/js/m09-s4-wipe-race.test.mjs:142` pins `observationVariants[0]` to `beta_wiped`; the three conditions are disjoint).
Before (`:2778`): `{ "condition": "globalVars.beta_uplink_cut", "value": "The rack hums on, quieter. The uplink is out of it." }`
After:
```json
            { "condition": "globalVars.beta_uplink_cut", "value": "The rack hums on, quieter. The uplink is out of it." },
            { "condition": "globalVars.beta_wipe_started && !globalVars.beta_uplink_cut && !globalVars.beta_wiped", "value": "Every drive light is racing. Tesseract is wiping it from outside." }
```
(Matches the `beta_wiped` variant's "He shut it down from outside", `:2777`. Name Tesseract: the player knows who, he has just called.)

Slice A proof: validator, s4 test, render the closet and the salvage cage mid-race and wiped.

### Slice B: R5 revised (row 5, 3 to 4). Size S to M

What the player sees on the main route: the rack pulsing red in the salvage cage and the lead pulsing in the closet (slice A), a closet reader whose text turns after the Recruiter's call to say Tran is still inside, Tran's line through the wall in the stacks, Tran's line to the player's face when they enter the closet during the race (he does not move, turn hostile or cost time), and Dillard warning before he acts, face to face. No timing or difficulty change, no new step, VM flags and `concludeRequires` (`:1060`) untouched.

**B1. Closet reader (R5 e): new last object in `open_stacks`, after `hl_box`** (`:1768` becomes `        },`)

```json
        {
          "_comment": "PX lift R5: the closet's card reader. It only says true things: Tran swiped in and has not swiped out (keyed on existing globals, no lock). Sprite: hq_badge_reader1 (assets/objects/hq_badge_reader1.png, lab_physical_pentest's badge_reader), no new art. Position: one tile in from the east door's north side; probe P2 checks it in a render.",
          "type": "notes",
          "id": "closet_reader",
          "name": "IT Closet Card Reader",
          "sprite": "hq_badge_reader1",
          "position": { "x": 18.6, "y": 1.3 },
          "takeable": false,
          "readable": true,
          "readDisplay": "gameDisplay",
          "addToNotes": false,
          "observations": "The IT closet's card reader.",
          "observationVariants": [
            { "condition": "globalVars.deck_choice_made && globalVars.tran_outcome === 'left' && !globalVars.server_closet_entered", "value": "Tran swiped in and never swiped out." }
          ],
          "text": "IT CLOSET. Authorised contractors only.",
          "textVariants": [
            { "condition": "globalVars.deck_choice_made && globalVars.tran_outcome === 'left' && !globalVars.server_closet_entered", "value": "IT CLOSET. Last card: J. TRAN, IT contractor, 22:52. Still in." }
          ]
        }
```

Notes: `type: notes` with a `sprite` override follows `tape_side_console` (`:1863-1880`) and `hl_box` (`:1741-1742`). The sprite is loaded globally (`public/break_escape/js/core/game.js:1552`). The base texts are changed from earlier drafts so they make no claim about a lock (the door is open): "Authorised contractors only" is a sign, not a lock claim. The reader's base `text` and `observations` **[builder: confirm]** against the dressing that R2/R6 already left in the room. The time "22:52" is flavour, not a code; **[builder: confirm]** it does not contradict the mission's game clock or any ops-log time. Position: the stacks map is 20x10 tiles and the closet door sits at about tile y 2.5 on the east wall (`test/js/side-door-cut-real-rooms.test.mjs:36`); 18.6, 1.3 is a guess for the wall beside it, so P2 renders it. Sprite `hq_badge_reader1` is a small grey wall panel that suits an IT closet (rejected: `lodge_reader_panel1.png`, brass, Eldritch Hacker look).

The variant keys on `deck_choice_made && tran_outcome === 'left' && !server_closet_entered`, all existing or newly defaulted globals. No mapping hosts this beat. (If one is ever wanted, it goes last on `agent_0x99`'s list in the loading_dock, never on Tran's.)

**B2. Dillard's walk-in: strip the chat in place (R5 f, step 1).** Mapping at `:1712-1719` on `archive_guard` (fires on `tran_alerted`): remove `conversationMode` and `targetKnot` from it, keeping its index and every other field (walkIn only) **[builder: confirm the exact fields at `:1712-1719`]**. The catch-up `setVisible` mapping (`:1720-1725`) is untouched. Result: the relay below is the only thing that opens his line.

**B3. Dillard's relay (R5 f, steps 2 and 3): after `:1725` on `archive_guard`, appended last** (`:1725` becomes `            },`)

```json
            {
              "_comment": "PX lift R5 (P2.2 item 7): his only opener. The walk-in no longer chats (it fired with the player in the closet, so his knot ran unseen; px/r7/m09L). He speaks once, face to face, when the player steps into the stacks, and turns hostile then. The knot sets archive_guard_warned as a once-guard for reloads. Not while the race runs: a chat would take seconds off the 120 s.",
              "eventPattern": "room_entered:open_stacks",
              "condition": "globalVars.tran_alerted && !globalVars.archive_guard_ko && !globalVars.archive_guard_warned && !(globalVars.beta_wipe_started && !globalVars.beta_uplink_cut && !globalVars.beta_wiped)",
              "onceOnly": true,
              "conversationMode": "person-chat",
              "targetKnot": "start"
            }
```

It sits after the catch-up `setVisible` mapping on the same event, so he is shown before he speaks. Side effect, intended (comment at `:1688`): he turns hostile when the player meets him, not while hidden in another room. P4 checks the walk-in shows him and he stays non-hostile until the line.

**B4. Tran's mappings (R5 g): after `:1824` on `jesse_tran`, appended last, in this order** (`:1824` gains a trailing comma)

```json
            { "_comment": "PX lift R5: latch the first entry into the closet (the reader's text turns only while the player has never been in).", "eventPattern": "room_entered:server_closet", "onceOnly": true, "setGlobal": { "server_closet_entered": true } },
            { "_comment": "PX lift R5: Tran through the wall, once, after the Recruiter's call. A bark (off-room toast), never a chat, so it may play in the race without costing time. Probe P1: if it does not show with his room never loaded, delete this mapping.", "eventPattern": "room_entered:open_stacks", "condition": "globalVars.deck_choice_made && globalVars.tran_outcome === 'left' && !globalVars.tran_hostile && !globalVars.beta_uplink_cut && !globalVars.beta_wiped", "onceOnly": true, "bark": "I know you're out there. Stay out of my closet. I'm working." },
            { "_comment": "PX lift R5 (review S1): the in-room act. Tran speaks to the player's face when they walk into his closet during the race. No movement, no hostility, no timing cost (a bark never stops the clock). He is registered because the player is in his room.", "eventPattern": "room_entered:server_closet", "condition": "globalVars.beta_wipe_started && !globalVars.beta_uplink_cut && !globalVars.beta_wiped && globalVars.tran_outcome === 'left' && !globalVars.tran_hostile", "onceOnly": true, "bark": "That's my uplink. Touch it and we've got a problem." }
```

If the route budget allows only one Tran line, keep the closet bark (mapping 3) and cut the open-stacks bark (mapping 2): it is said face to face. A player already inside when the race starts gets no closet bark (no entry event); accepted. The sighting mapping (`:1815-1818`) on the same event is unchanged.

**B5. Dillard's ink (R5 h): `ink/m09_archive_guard.ink`**

- Insert at `:7` (blank line before `=== start ===`): `VAR archive_guard_warned = false` and a blank line.
- After `:11` (`#hostile:archive_guard`, stays above on purpose): `#set_global:archive_guard_warned:true`
- `:12` before: `Lyle Dillard: Dillard, Statewide Security. Stay where you are.`
  After (two lines):
  `Lyle Dillard: Statewide Security. The stacks are shut for the night.`
  `Lyle Dillard: Stay where you are. I won't ask twice.`
  Recompile `m09_archive_guard.json`.

**B6. Global defaults (R5 i): `globalVariables`, end of the block `:3101`**

Before: `    "tran_reels_told": false`
After:
```json
    "tran_reels_told": false,
    "server_closet_entered": false,
    "archive_guard_warned": false
```
Neither goes into `exportGlobals` (`test/js/m09-s0-wiring.test.mjs:27` checks the beta globals stay out; keep these out too). There is no `tran_closet_locked` and no lock field on `server_closet`.

## Ink routes (`scripts/ink_runtime_check/m09_routes/`, run with `tools/run-ink-routes.sh`)

Re-run: `r10_tran_letters_deal_talked`, `r11_tran_ko_no_deal_offered`, `r54_tran_ko_beta_globals_stay_false`, `r55_tran_stop_wipe_hostile`, `r56_tran_no_deal_hostile`, `r79_oc13_guard_sees_ko` (sets `tran_alerted`), `r58_hax_status_race_running`, `r59_hax_status_race_cut`, `r60_hax_status_race_missed`, `r61_debrief_named_race_cut`, `r62_debrief_taken_race_missed`. No existing route drives `m09_archive_guard.ink`. Tran's ink is unchanged.

The runner's `act()` (`route.js:131-143`) prints nothing for a mapping's `bark`, and for `conversationMode` only prints `[opens <npc> @<knot>]` without playing the knot. The new routes therefore assert only what the runner can show. Do not extend `act()`. Verbs: `enter`, `event`, `set`, `talk`, `look`, `read`, `said`, `notSaid`, `expect`, `isHostile` **[builder: confirm in `route.js` that `enter` fires `room_entered` mappings, `look`/`read` resolve variants, `said`/`notSaid` match a substring, and `isHostile` can be negated]**. Route ids r94 to r96 are free.

- `r94_guard_relay_opens_once`: import `m01_maya_ko`; set `tran_alerted` (fire `global_variable_changed:tran_alerted` if `set` does not); `notSaid "[opens archive_guard"` (the walk-in no longer chats); enter `open_stacks`; said `[opens archive_guard @start]`; `talk` the knot; said both Dillard lines ("The stacks are shut for the night", "I won't ask twice"); expect `archive_guard_warned` true; `isHostile archive_guard`; leave and enter again; `notSaid "[opens archive_guard"`. Second pass: fresh start with `tran_alerted` and `beta_wipe_started` true (race running): enter `open_stacks`; `notSaid "[opens archive_guard"`.
- `r95_closet_reader_turns`: set `tran_outcome` left; read `closet_reader` says "Authorised contractors only"; set `deck_choice_made` true; read says "Still in" and look says "never swiped out"; fire `room_entered:server_closet` (latch); expect `server_closet_entered` true; read says "Authorised contractors only" again. Second pass with `tran_outcome` `ko`: after the call, read says "Authorised contractors only" (no turn). No bark assertions: the runner cannot make them (covered by the unit test and the live proof).
- `r96_rack_race_variant`: set `beta_wipe_started`; look `tomb_beta_rack` says "Every drive light is racing" and "Tesseract"; set `beta_uplink_cut`; look says "quieter".

## Tests (`test/`, `test/js`; grep run 22 Dec with `--exclude-dir=log`, re-run by the builder, plus the review's extra hits)

| File | Hit | Effect |
|---|---|---|
| `test/js/m09-s4-wipe-race.test.mjs` | `:114-116` lead reveal, `:141-142` rack `observationVariants[0]` is `beta_wiped` | Passes if the race variant goes last (A3). Run. |
| `test/js/m09-tran-wipe-signpost.test.mjs` | `:24` `tape_side_console` in `server_closet`, `:33` Tran's `npc_ko` mapping | Unchanged objects; run. |
| `test/js/m09-r6-mapping-shape.test.mjs` | `:59-65` the retired `deck_choice_made` slot | Found by its `retired_2026_12_21` marker, so Tran's new mappings do not confuse it. Run. |
| `test/js/m09-s0-wiring.test.mjs` | `:19-27` beta globals not exported | Run. |
| `test/js/side-door-cut-real-rooms.test.mjs` | `:36` the closet's west door cut | Geometry, lock-blind; run. |
| `test/fixtures/combat_stats_golden.json` | `:2968` `archive_guard`, `:2995` `jesse_tran` | Combat fields unchanged; regenerate only if the check fails. |
| `test/js/fixtures/m01-m10-position-golden.json` | room positions | No new room or connection; no change. |
| `test/js/m09-office-delta`, `m09-shredder-optional`, `npc-hostile-sync-soon`, `phone-reopen-stale-exit` | render m09 or name a touched id in passing | Run. |
| `test/js/m09-friction2`, `m09-stuck-nudges`, `m09-debrief-echoes`, `m09-cage-exit-debounce`, `ending-check-before-choice`, `rfid-clone-duration`, `validator-office-life`, `train-tier` | render m09 or name `stacks_card` / `deck_choice_made` (review m1) | No change expected with the lock dropped; the builder runs the whole m09 JS set. |
| `test/controllers/break_escape/m09_m10_npc_door_evidence_test.rb`, `m09_file_number_not_in_payload_test.rb`, `biometric_requires_sample_test.rb`, `test/fixtures/files/payload_scan_opened_exceptions.json` | Ruby door and payload tests (review m1) | Out of scope while no lock is added. If a later round puts a closet lock back, these are in scope and tell BE0 (new required `stacks_card` edge to `pull_the_uplink`, a server-input change). |
| any test pinning Dillard's walk-in mapping (`tran_alerted`, `:1712-1719`) | not grepped | **[builder: confirm]** grep `test/` and `test/js` for `tran_alerted` and `archive_guard` `conversationMode`; update any that expects the walk-in to chat. |

"Stay where you are" has no hit in tests; no hit for the new ids. New unit test `test/js/m09-px-lift-r5.test.mjs` (plain node, per memory js-tests-plain-node): Tran's three mappings and Dillard's relay are the last entries of their lists; the walk-in mapping has no `conversationMode` or `targetKnot` and kept its index; the reader's variants carry `!server_closet_entered`; the relay's race guard; the rack and lighting variants' conditions are disjoint; the two defaults exist and are not in `exportGlobals`; **no `tran_closet_locked` anywhere and no `locked`/`lockType`/`requires` added to `server_closet`**; Tran's closet bark is `onceOnly` with the race condition and has no `patrolOverride`. Add it to the harness copy list if it imports engine code (memory: js-test-harness-copy-list).

Also for the builder: validator 0 ERROR; lock/key diff (V9) shows **no change**; dungeon graph regenerated (own scenario only); `tools/check_mapping_index_drift.rb main` (the walk-in edit keeps its index); ink compile; `bin/rubocop` on any touched Ruby.

## Voiced lines (recount)

4 new clips: Tran's open-stacks bark (1), Tran's closet bark (1), Dillard's two lines (2). 3 if probe P1 drops the open-stacks bark. 1 clip retired: Dillard's old line (move to `tmp/delete/`, tts-audio prune). Unvoiced text: the reader (text, observation, two variants) and the rack variant. HaX texts: none changed.

## npc-dialog-review at build (mark for the reviewer)

Run npc-dialog-review on: Tran's two barks, Dillard's two lines, the reader text and the rack variant. It must also read **Tran's ink and the Recruiter's ink in full** (R1 did not) and check that nobody already says "a guard is coming" or "Tran knows you're here", so Tran's barks and Dillard's warning are not a re-tell (story repetition rule). Tran's line does not say who tipped him off, on purpose; if the reviewer wants a reason, read the Recruiter's ink first.

## Size and risk

| Item | Size | Risk | Guard |
|---|---|---|---|
| W lighting (closet lead, salvage rack) | S | Low. Wrong-looking glow at worst. | Render both rooms mid-race and wiped. |
| W rack observation | S | Low. Test order. | Appended last; run the s4 test. |
| Closet reader and `server_closet_entered` latch | S | Low to medium. A reload in the closet before the call could show the reader's "still in" text on a player who was in. | r95; P2 reload check. |
| Tran's open-stacks bark | S | Medium. Tran may be unregistered with his room unloaded, so no toast shows. | P1; fallback: delete the mapping. |
| Tran's closet bark | S | Low. A bark never stops the clock; no move, no hostility. | Live proof: enter the closet mid-race, bark once, timer unaffected. |
| Dillard walk-in strip and relay, ink | S | Medium. Walk-in must still show him; relay must fire once and not in the race. | P4; r94; live proof of the m01_maya_ko route. |
| T4 | S to M | Engine, separate stream. | Not in this branch. |

Overall slice size S to M. No difficulty or timing change: the 120 s is untouched, the only in-race beat is a bark, and the relay holds off during the race. No lock or key change, so no BE0 notice and no server-input change.

## Slice order

1. **Probes** P1, P2, P4 (one native Sonnet proof run).
2. **Slice A, W** (data only, Sonnet from this spec): A1 to A3. Validator, s4 test, render the closet and salvage cage mid-race and wiped.
3. **Slice B, R5 revised** (Sonnet from this spec): B1 to B6; routes r94 to r96; new unit test; re-run the listed routes and tests; mapping drift check; then npc-dialog-review (above), then TTS.
4. Build review (opus55 R1, Sonnet deltas), then live proof with real taps, PR with Stream: and Notify: PX. The live proof covers both main routes to the credits, plus these legs: (a) **never enter the closet, take the Recruiter's call, run the race**: the reader turns, Tran's open-stacks bark shows (if P1 kept it), entering the closet mid-race gets Tran's bark once with the clock unaffected and the lead pulsing; (b) the `m01_maya_ko` route: Tran's sighting, Dillard shown without a chat, his two lines at the stacks, hostile only then.
5. **T4**: engine stream, own branch.

## Left open

- The Victoria route's card availability is moot now (no lock). The header block (`:41-682`) was not read; no HaX text needs changing.
- Reader base text, the "22:52" flavour time and the walk-in's exact fields are **[builder: confirm]** (above).
