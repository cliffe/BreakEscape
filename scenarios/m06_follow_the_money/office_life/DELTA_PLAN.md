# m06 office life: delta plan to the current standard

Mission `m06_follow_the_money`. Branch `feat/m06-office-delta`, worktree `.claude/worktrees/m06-office-delta`, base main `93d73a95ee`. A Sonnet agent builds from this plan. Line numbers are `scenarios/m06_follow_the_money/scenario.json.erb` on the base; re-find them with `tools/scenario_grep.rb` before each edit, because edits shift them.

m06 office life is already built (November `PLAN.md`, build reviews `REVIEW_BUILD_R1.md` to `R4.md`, last office-life commit `4fd967fc43`). The December story rework came after it (fund sweep, Irina's custody recruit, Kemal's escalation, the watch and freeze routes, `ex_floor_after_satoshi`). This plan adds only what the m02/m03 standard asks for and the build lacks. Everything not named here stays as it is.

## 0. Analysis

### What is live and stays

| Item | Where |
|---|---|
| `officePresets: true` | `:685` |
| Dani (`trader_npc`): caffeine, home tile (5,7), leash, `late_floor`, two mapped breaks gated `!floor_staff_ko` | `:2201` to `:2242` |
| Lerato Dlamini: seated at `lerato_desk`, caffeine and hunger, leash, coupled break, three exchanges | `:2246` to `:2287` |
| Tomasz Wisniewski: seated at `tomasz_laptop`, caffeine and hunger, leash, `answersPhones`, screen habit (`lockChance 0.2`, threshold 22 s), handover-sheet print on `conversation_closed:irina_volkova`, coupled break, one exchange | `:2289` to `:2332` |
| Machines `floor_coffee` (capacity 2, pool `coffee`), `floor_copier`, `floor_fridge`, all `offWhen: floor_staff_ko` | `:2364` to `:2390` |
| `tomasz_laptop` text and variants; `lerato_phone`; `floor_spare_phone` lever; `tomasz_handover_sheet` reveal slot | `:2391` to `:2458` |
| Lab `pizza` magnet lever | lab objects |
| Trouble global `floor_staff_ko`, set by four appended HaX `npc_ko` mappings | `:810`, `:1791` to `:1794` |
| KO credits for Dani, Lerato, Tomasz, Priya | `:277` to `:285` |

### Cast classes (D78) on the base

From `--office-summary` (V1) on the base.

| NPC | Class | Needs now | This pass |
|---|---|---|---|
| Dr Irina Volkova | holding (`itemsHeld`: CTO badge, wordlist, executive badge; `rfidCard`), key source, task `meet_irina`, trading floor (5,5) | none | leash (2.2), struck reaction (4.1). No at-post need (2.1) |
| Priya Raghavan (`blockchain_analyst`) | task, plot-located, lab | none | leash (2.2), struck reaction (4.1) |
| Dani Okonkwo (`trader_npc`) | task, free, moved in November | caffeine | struck reaction (4.1), pool gates (6.1) |
| Lerato, Tomasz | ambient | as built | struck reaction (4.1), pool gates (6.1), upset openings (6.2) |
| Checkpoint guard | patrol, `los` | none | never; his KO is a story outcome with its own credits |
| Kemal (`satoshi_minder`) | patrol, fighter, `challengeOnSight` | none | never; his hostility is the story's own |
| Satoshi | task, boss confrontation | none | never; the fight is the story's own choice (m05 Torres rule) |
| HaX, Netherton, Nightshade, briefing, debrief | phone or cutscene | none | never |

### Gaps against the current standard

1. **Room tone is not set** (`roomTone` absent; `room-tones.json` has no default for any `room_hce_*` type).
2. **At-post need for a holding NPC (D84).** The only holder who stands at a post is Irina. Decided: none. Her post (5,5) is open floor between desk rows, so a mug has no surface within reach; that is the m04 Vance failure (mug drawn on the floor). She is also the mission's central conversation, a key source, and hidden on `irina_taken`. Dani, Lerato and Tomasz already have needs.
3. **Story re-check against the December `STORY_FACTS.md`.** Read: the 27 pool lines, the four exchanges, the Lerato and Tomasz hubs, the laptop variants, the handover sheet.
   - One fault: `ex_floor_after_satoshi` (gate `monitoring_enabled`) opens "More police. Satoshi's wing this time." and ends "Nobody's told us a thing. Again." Both presume police already came for Irina. When Irina was recruited, not detained, no police came before, and the lines are false. Fix by gate, not by rewrite (6.3): add `"irina_taken": true`. No line changes, no re-voice.
   - Doc fault: `STORY_FACTS.md:123` quotes Lerato's seizure line as "My phone hasn't stopped all night."; the game copy is "Ten minutes and this phone won't stop." Game copy is the source of truth: fix the doc.
   - Everything else holds: staff know nothing of the operation (`STORY_FACTS.md:122`); "Asia's about to open", "on until the sun's up" fit an evening arrival and a 04:00 debrief; the police pair in `ex_floor_after_irina` matches the detained route ("Two officers, very quiet" is cited in `STORY_FACTS.md:78`); the seizure exchange names no wallet, fund or amount; the Dani and Tomasz exchange is gated `irina_arrested: false`. The laptop and handover sheet carry no code, wallet, name outside the floor, or time. Nothing in office life refers to the fund sweep, which the staff cannot see.
4. **Pools are plain lists.** Dani (`:2223` to `:2226`), Lerato (`:2262` to `:2266`), Tomasz (`:2304` to `:2308`). Silence after trouble holds only through the machines' `offWhen` on a KO; a hit short of a KO changes nothing, and a pair already at the machine keeps talking.
5. **Attacks.** No `npc_attacked` mapping exists in m06. A hit on any floor staff member, Irina or Priya short of a knock-out sets nothing, sends no HaX text and leaves no credits trace; Dani's and Priya's credits still say "left alone". Irina and Priya have no `behavior.hostile`, so a punched one chases the player out of the room, and a knock-out away from Irina's post drops her three held items where HaX's relays do not expect them. V4 warns on Dani, Lerato and Tomasz; `E1_PROBE_PASSED` (`scripts/validate_office_life.rb:44`) is still `false`, so the live attack runs (10.2) are the evidence.
6. **Maps since the build.** Two map commits after 21 Nov: `70ab1cf46d` (lab: a path to the pizza) and `894124336f` (server room doorway). Neither touches the trading floor, and the scenario diff since `4fd967fc43` moves only `hashchain_brochure` (reception). No trading-floor trip changed, so the 22 s threshold stands; one short confirmation run is in 10.2 (P8).
7. **Docs.** The November `HANDOVER.md` ends at build round 4 with live checks listed as open; `PLAN.md` says `officePresets` is unset at one place and set at another. They get a pointer to the DELTA files, not a rewrite.

## 1. Aim and tier

Tier 2 stays. Bring m06 to the m02/m03 standard without touching the plot:
- room tone for four rooms (3.2);
- leashes for Irina and Priya (2.2);
- a hit on HashChain staff or on Irina is recorded, gets one HaX text and a credits line (4.1);
- the floor falls silent after a hit (6.1) and two extras say so (6.2);
- one exchange gate corrected (6.3);
- live checks (10).

The lock and key structure does not move. No new rooms, NPCs or objects. Two new voiced lines, two HaX texts (written, not voiced), five credits lines. VM flags stay required. `mission.json` stays `"playtest": "not_ready"`. Office life still never writes `cover_strained`.

## 2. People

### 2.1 No at-post need

See gap 2. Nobody new gets needs.

### 2.2 Leashes

Add `"behavior": { "hostile": { "leash": true } }` to `irina_volkova` (after `taskOnKO`, `:2140`) and `blockchain_analyst` (after `taskOnKO`, `:2777`), the same form as Dani (`:2228`). No `chaseRange`. A leashed NPC gives up past the default range or when the player leaves the room and walks home, so a knock-out happens in her own room: Irina's held items drop on the trading floor, where HaX's relays expect them. A punched NPC stays hostile (base behaviour); `meet_irina` and `question_the_analyst` still complete on KO (`taskOnKO`), so a leash closes no route.

Side effect, kept on purpose: both become authored fighters. Update their entries in `test/fixtures/combat_stats_golden.json` the way m03 did for Ffion and m05 for Owen.

### 2.3 Everyone else

Dani, Lerato and Tomasz keep needs, seats, breaks, the print command, the phone lever and the pizza. Guard, Kemal, Satoshi and the phone and cutscene records are unchanged.

## 3. Rooms and objects

### 3.1 Objects

No object added or moved. The three machines change one field each (6.1): `offWhen` from `floor_staff_ko` to `floor_staff_upset`. A KO always comes after a hit (`npc_attacked` fires first), so the new switch covers every case the old one did.

### 3.2 Room tone

Top level, after `"officePresets": true` (`:685`):
```
"roomTone": true,
"roomToneTypes": { "room_hce_trading": "office", "room_hce_lab": "it", "room_hce_servers": "server", "room_hce_vault": "server" },
```
- Trading floor: `office` (bed `office_ambient` at 1.0, typing, spots). Unlike m05's emptying evening office, this is a staffed 24-hour exchange with Asia about to open and four people on the floor. Typing follows Lerato and Tomasz seated; `copier_run` plays because the floor has a copier; `distant_phone` is filtered out because the floor has a desk phone (`office-room-tone.js:74`).
- Blockchain lab: `it` (bed at 0.8). Priya is not seated, so no typing loop plays.
- Server room (`room_hce_servers`) and data centre (`room_hce_vault`): `server` (ventilation at 0.6).
- Unmapped, carried by the music: reception lobby, security checkpoint, Irina's office, executive wing, Satoshi's office. They are empty or hold one person; there is no night variant in the engine.
- `roomTone: true` also turns on the machines' start and output sounds and the duck under a heard line.

## 4. Trouble

### 4.1 A hit counts

New globals, declared `false` next to `floor_staff_ko` (`:810`): `trader_struck`, `analyst_struck`, `lerato_struck`, `tomasz_struck`, `irina_struck`, `floor_staff_upset`, `staff_struck`.

Append seven mappings as the last entries of HaX's `eventMappings` (`agent_0x99_handler`; the list ends after the safe-opened `triggers.each` loop that starts at `:1797`). Never insert in the middle: the server keys handlers by index.
```
{ "_comment": "Office-life delta (office_life/DELTA_PLAN.md 4.1): a hit short of a KO is recorded. Appended last (index rule).",
  "eventPattern": "npc_attacked:trader_npc", "onceOnly": true,
  "setGlobal": { "trader_struck": true, "floor_staff_upset": true, "staff_struck": true } },
{ "eventPattern": "npc_attacked:lerato_dlamini", "onceOnly": true,
  "setGlobal": { "lerato_struck": true, "floor_staff_upset": true, "staff_struck": true } },
{ "eventPattern": "npc_attacked:tomasz_wisniewski", "onceOnly": true,
  "setGlobal": { "tomasz_struck": true, "floor_staff_upset": true, "staff_struck": true } },
{ "eventPattern": "npc_attacked:blockchain_analyst", "onceOnly": true,
  "setGlobal": { "analyst_struck": true, "staff_struck": true } },
{ "_comment": "Office-life delta 4.1: Irina is not staff in the credits sense, but the floor sees the hit.",
  "eventPattern": "npc_attacked:irina_volkova", "onceOnly": true,
  "setGlobal": { "irina_struck": true, "floor_staff_upset": true } },
{ "_comment": "Office-life delta 4.1: one text for any hit on staff. Written, not voiced.",
  "eventPattern": "global_variable_changed:staff_struck", "condition": "value === true", "onceOnly": true,
  "sendTimedMessage": { "delay": 2500, "message": "Leave HashChain's staff alone. They're not part of this." } },
{ "eventPattern": "global_variable_changed:irina_struck", "condition": "value === true", "onceOnly": true,
  "sendTimedMessage": { "delay": 2500, "message": "You hit Volkova. She won't talk to you now." } }
```
- Priya's lab is not the floor, so her hit does not set `floor_staff_upset`.
- The Irina text states the result in plain words (a hostile NPC gives the "past talking" toast) and points nowhere; it is true before or after her turn or detention. The builder confirms live that a punched Irina cannot be talked to (P4); if she can, change the text to "You hit Volkova. Don't expect her help now." and record it.
- `npc_attacked` fires before `npc_ko`, so a fight that ends in a KO sends this text first and the existing KO relay after, as in m03 and m05.
- `setGlobal` re-emits `global_variable_changed` even when the value does not change. The `onceOnly` on the text mappings keeps each text to one; tests require one false-to-true change, not exactly one event.
- None of these writes `cover_strained`. The existing KO loop still does for Dani, Priya and Irina KOs.

### 4.2 Credits

Read in order, not by index (`:277` to `:296`):
- Add `&& !globalVars.trader_struck` to Dani's two "left alone" lines (`:277`, `:278`) and `&& !globalVars.analyst_struck` to Priya's two (`:283`, `:284`).
- New lines:
  - after `:279`: `{ "text": "DANI OKONKWO (TRADER): Struck; had done nothing wrong", "style": "entry", "condition": "globalVars.trader_struck && !globalVars.trader_ko" }`
  - after `:281`: `{ "text": "LERATO DLAMINI (FLOOR COORDINATOR): Struck; had done nothing wrong", "style": "entry", "condition": "globalVars.lerato_struck && !globalVars.lerato_ko" }`
  - after `:282`: `{ "text": "TOMASZ WISNIEWSKI (APP SUPPORT): Struck; had done nothing wrong", "style": "entry", "condition": "globalVars.tomasz_struck && !globalVars.tomasz_ko" }`
  - after `:285`: `{ "text": "PRIYA RAGHAVAN (ANALYST): Struck; had done nothing wrong", "style": "entry", "condition": "globalVars.analyst_struck && !globalVars.analyst_ko" }`
  - after `:270`: `{ "text": "DR. IRINA VOLKOVA: Hit, though not knocked down", "style": "entry", "condition": "globalVars.irina_struck && !globalVars.irina_ko" }` (it can print beside her fate line; the two say different things).
- Add the five new conditions, each negated, to the fallback line `:296`. (That fallback is unreachable on the base, because the two Satoshi lines cover every case; the terms are added only so the list stays complete.)

Debrief: no change.

## 5. Levers and openings

None new. The phone lever, the pizza and the laptop window stay as built.

## 6. Spoken lines

### 6.1 Pool gates and the floor's switch

Turn the eight pools into the object form, lines word for word:
- Dani `coffee` (keep its `overhearRadius`) and `grumble`;
- Lerato `coffee`, `grumble`, `phone`;
- Tomasz `coffee`, `grumble`, `phone_message`;

each with `"requireGlobal": { "floor_staff_upset": false }`. Change `offWhen` on `floor_coffee`, `floor_copier` and `floor_fridge` to `"floor_staff_upset"`. Add `"floor_staff_upset": false` to all four exchanges' `requireGlobal` (keep `floor_staff_ko`). The object form keeps the TTS cache keys, and V12 checks the gate.

Not changed: the mapped breaks and the print command still read `!globalVars.floor_staff_ko`. With the machines off, a mapped break after a hit finds nothing to use, which is the intent.

### 6.2 Upset openings (two new voiced lines)

Both inks declare `VAR floor_staff_upset = false` (the engine syncs scenario globals into a story that declares the same VAR). Both hubs never end: they exit with `#exit_conversation` and divert to `hub` under `hub_quiet`. The upset opening follows the m05 shape, guarded by `hub_quiet` so the divert back is silent:
```
=== hub ===
{floor_staff_upset and not hub_quiet: -> upset}
... the existing hub, unchanged ...

=== upset ===
Lerato Dlamini: Stay back. I saw what you did.
~ hub_quiet = true
#exit_conversation
-> hub
```
- `m06_npc_lerato.ink`: `Lerato Dlamini: Stay back. I saw what you did.`
- `m06_npc_tomasz.ink`: `Tomasz Wisniewski: Please keep away from me.`

The guard is the first line of `hub` in each. `start` diverts to `hub` on every talk, so the first talk after trouble also opens on it. Who hears each: a punched NPC stays hostile, so nobody hears their own line; Lerato's plays after a hit on Dani, Tomasz or Irina, Tomasz's after a hit on Dani, Lerato or Irina. All four are on the floor all evening (needs leashed to `trading_floor`), so "I saw" holds. Dani's ink (story) and Priya's and Irina's are not changed. Run `npc-dialog-review` on the two new lines only, then voice them (accepted without asking).

### 6.3 Exchange gate

`ex_floor_after_satoshi` (`:2270`): `"requireGlobal": { "monitoring_enabled": true, "irina_taken": true, "floor_staff_ko": false, "floor_staff_upset": false }`. `irina_taken` is declared `false` (`:830`). With Irina recruited or knocked out, the watch route has no exchange; the freeze route keeps `ex_floor_after_seizure`, which presumes nothing.

Barks: none exist in m06 office life; none added.

## 7. Sync budget

Seven new booleans, false to true only, set by `onceOnly` mappings. Seven new HaX mappings; V8 office-life onceOnly stays at 2/10 (`npc_attacked` and `global_variable_changed` are not office-life events). Nothing new in `player_state`.

## 8. Field names

All existing: `roomTone`, `roomToneTypes`, `behavior.hostile.leash`, `offWhen`, pool `{ lines, requireGlobal, overhearRadius }`, exchange `requireGlobal`, mapping `eventPattern`, `condition`, `onceOnly`, `setGlobal` (several keys), `sendTimedMessage`, credits `{ text, style, condition }`. No engine change.

## 9. Costs and approvals

- Art: none.
- Voicing: two clips (6.2), after the dialogue review.
- Owner calls: none needed to build (m04 to m10 rule). Notes are in `DELTA_HANDOVER.md`.

## 10. Test plan

### 10.1 Static, after each slice
- Validator: 0 errors. Base is 43 warnings. Record the new count and explain each new warning; any unexplained one is a fault. Diff the info lines against `validator_info_lines.txt`.
- `ruby scripts/lock_key_diff.rb scenarios/m06_follow_the_money/scenario.json.erb scenarios/m06_follow_the_money/office_life/baseline_locks.json`: empty. Commit m06's regenerated graph; leave other scenarios' regenerated graphs unstaged.
- Positions diff against `positions_base.txt`: no object added or moved by this pass.
- `--office-summary` against the base V1: Irina and Priya gain class `fights`; nothing else changes.
- V6: re-run `app:break_escape:tts:office_lines` for m06 on the base first and record it; after the build the count is unchanged (person-chat hub knots are not counted). Prove the two upset lines are voiced with the tts-audio person-chat coverage check.
- Compile both inks; `tools/run-ink-routes.sh` for m06; dialoguelint on the new lines and both HaX texts.
- Mapping indexes, a pass condition: every NPC's existing `eventMappings` keep their indexes; HaX's seven new mappings are its last seven; `ruby tools/check_mapping_index_drift.rb main` passes.
- Grep `test/js` and `test/` for `irina_volkova`, `blockchain_analyst`, `trader_npc`, `lerato_dlamini`, `tomasz_wisniewski`, `floor_staff_ko`, the m06 credits strings "left alone", and m06 chatter shape assumptions (known hits: `test/fixtures/combat_stats_golden.json`, `test/js/m06-confirm-minors.test.mjs`, the two relay controller tests); run the hits; update the combat golden for Irina and Priya. Check Rails goldens for m06 scenario text.
- `bin/rubocop` on any touched Ruby file.

### 10.2 Live proof: small runs

Keyless server from the worktree on port 3901, PID recorded, killed by PID. `new-game.rb` with `--unlock security_checkpoint --unlock trading_floor --unlock blockchain_lab` (needs state is null without the unlocks); use the id it prints. Fresh game per run, `window.__test.throttleFps(20)`, fixed steps on. Paste `tmp/handover/missions/PROOF_BRIEF_RULES.md` (main checkout) verbatim into every brief under "## Standard rules for every proof and playtest agent (paste verbatim)". Pool lines never reach the driver's `drain`: read them with `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`. Attacks go through the real punch path, not the bridge KO helper. Talks open with a real tap from the front. Each run is one Haiku job of 2 to 4 checks; a Sonnet checks any Haiku FAIL or surprising PASS before a fix. Record in `DELTA_LIVE.md` (run, game id, result).

| Run | Checks |
|---|---|
| P1 Room tone | (a) trading floor: `room_tone_started`, `office_ambient` at 1.0, typing while Lerato or Tomasz is seated; (b) lab `office_ambient` 0.8; (c) server room and data centre ventilation; (d) lobby and checkpoint: no profile bed |
| P2 Floor hit | (a) hit Lerato once: `lerato_struck`, `floor_staff_upset`, `staff_struck` each false to true once, staff text once; (b) run to the checkpoint: she does not follow through the door and walks back; (c) no pool line and no exchange for 3 min, machines off |
| P3 Upset openings | (a) hit Dani once; Tomasz's talk opens on "Please keep away from me." and exits; (b) a second talk plays it once and exits (no loop); (c) Lerato's talk opens on her line |
| P4 Irina | (a) hit Irina once: `irina_struck` once, Irina text once, no staff text, `staff_struck` stays false; (b) leash holds on the trading floor; (c) a talk tap gives the "past talking" toast (else apply the 4.1 text fallback); (d) knock her out on the floor: items drop on the trading floor, `meet_irina` completes |
| P5 Priya | (a) hit Priya once: `analyst_struck`, `staff_struck`, text once, leash holds in the lab; (b) the floor pools still speak (`floor_staff_upset` false) |
| P6 Credits | Seed the ending through the bridge (`--complete-task` for the main tasks): (a) Dani struck, no KO: "Struck" line, no "left alone"; (b) Dani KO: KO line only; (c) Irina struck and recruited: both her lines; (d) nobody touched: as the base |
| P7 Exchange gate | Seed `monitoring_enabled` with `new-game.rb` (never in the page): (a) `irina_taken` false: `ex_floor_after_satoshi` does not play in 5 min with Lerato and Tomasz at the coffee; (b) `irina_taken` true: it plays once |
| P8 Trip re-check | three natural Tomasz coffee trips: `expectedAwayMs` under 22000 each, as November measured (14.5 s expected); record real away |

### 10.3 Sonnet walkthrough

One run from briefing to credits with office life on: guard, floor (talk to Lerato and Tomasz once each), Irina (badge), Priya, Dani, server room flags seeded, data centre, executive wing, Satoshi, a fund decision, the warned ending, credits. Nothing blocks or reorders; report drag, confusion and anything that sounds wrong for the night.

## 11. Staged implementation

1. Slice A (data): 3.2, 4.1 globals and seven HaX mappings, 4.2 credits, 6.1 pool gates, offWhen and exchange gates, 6.3. Static checks. Commit by explicit path.
2. Slice B (people): 2.2 leashes and the combat golden. Static checks. Commit.
3. Slice C (lines): 6.2 two ink edits, compile, routes, dialogue review, voice. Commit inks, compiled JSON and audio by explicit path.
4. Slice D (live): P1 to P8, then 10.3. Fixes as follow-up commits.
5. Build reviews: R1 on opus55, then Sonnet deltas; stop at the first clean round.
6. Docs: a pointer at the top of the November `HANDOVER.md` and `PLAN.md` to the DELTA files; `STORY_FACTS.md:123` quote fixed to the game copy; `STORY_FACTS.md` gains the struck globals, the two HaX texts and the new credits lines, and the `ex_floor_after_satoshi` gate. Walkthrough and lab sheet do not change.

Every commit: stage explicit paths, check `git diff --cached --stat`, no attribution lines, never on main. New eventMappings go last.
