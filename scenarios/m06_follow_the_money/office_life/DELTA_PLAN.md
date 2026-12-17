# m06 office life: delta plan to the current standard

Mission `m06_follow_the_money`. Branch `feat/m06-office-delta`, worktree `.claude/worktrees/m06-office-delta`, base main `93d73a95ee`. A Sonnet agent builds from this plan. Line numbers are `scenarios/m06_follow_the_money/scenario.json.erb` on the base; re-find them with `tools/scenario_grep.rb` before each edit, because edits shift them.

m06 office life is already built (November `PLAN.md` and build, last office-life commit `4fd967fc43`). The December story rework came after it (fund sweep, Irina's custody recruit, Kemal's escalation, the watch and freeze routes, `ex_floor_after_satoshi`). This plan adds only what the m02/m03 standard asks for and the build lacks. Everything not named here stays as it is.

## 0. Analysis

### What is live and stays

| Item | Where |
|---|---|
| `officePresets: true` | `:685` |
| Dani (`trader_npc`): caffeine, home tile (5,7), leash, `late_floor`, two mapped breaks gated `!floor_staff_ko` (`:2239`, `:2240`) | `:2201` to `:2242` |
| Lerato Dlamini: seated at `lerato_desk`, caffeine and hunger, leash, coupled break, three exchanges | `:2246` to `:2287` |
| Tomasz Wisniewski: seated at `tomasz_laptop`, caffeine and hunger, leash, `answersPhones`, screen habit (`lockChance 0.2`, threshold 22 s), handover-sheet print on `conversation_closed:irina_volkova`, coupled break, one exchange | `:2289` to `:2332` |
| Machines `floor_coffee` (capacity 2, pool `coffee`), `floor_copier`, `floor_fridge`, all `offWhen: floor_staff_ko` | `:2364` to `:2390` |
| `tomasz_laptop` text and variants; `lerato_phone`; `floor_spare_phone` lever; `tomasz_handover_sheet` reveal slot | `:2391` to `:2458` |
| Lab `pizza` magnet lever | lab objects |
| Trouble global `floor_staff_ko`, set by four HaX `npc_ko` mappings (Dani, Irina, Lerato, Tomasz) | `:810`, `:1791` to `:1794` |
| KO credits for Dani, Lerato, Tomasz, Priya | `:277` to `:285` |

### Cast classes (D78) on the base

From `--office-summary` (V1) on the base.

| NPC | Class | Needs now | This pass |
|---|---|---|---|
| Dr Irina Volkova | holding (`itemsHeld`: CTO badge, wordlist, executive badge; `rfidCard`), key source, task `meet_irina`, trading floor (5,5) | none | leash (2.2), struck reaction (4.1), HaX relays open once she is hit (4.3). No at-post need (2.1) |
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
5. **Attacks.** No `npc_attacked` mapping exists in m06. A hit on any floor staff member, Irina or Priya short of a knock-out sets nothing, sends no HaX text and leaves no credits trace; Dani's and Priya's credits still say "left alone". Irina and Priya have no `behavior.hostile`, so a punched one chases the player out of the room, and a knock-out away from Irina's post drops her three held items where HaX's relays do not expect them. A punch on a calm NPC makes it hostile (`player-combat.js:64-73`) and a talk tap on a hostile NPC only gives "She's past talking." (`combat-input.js:12-18`). Nothing in m06 calms Irina again except the player's own Restart after a knock-out (`npc-hostile.js`, the reset on Restart). So a punched Irina closes her whole talk route, and `irina_fate_decided` (set only by her ink at `ink/m06_npc_irina_volkova.ink:638`, `:669` or her `npc_ko` mappings at `:1430` to `:1456`) can then come only from a knock-out; the `ready` latch needs it (`:1774`). HaX's relay options open only on `irina_ko or irina_taken`, so the badges and wordlist stay unreachable by phone too. That is a dead end on the main path in the base; this pass owns the attack reaction, so it closes it (4.3). V4 warns on Dani, Lerato and Tomasz; `E1_PROBE_PASSED` (`scripts/validate_office_life.rb:44`) is still `false`, so the live attack runs (10.2) are the evidence.
6. **Maps since the build.** Two map commits after 21 Nov: `70ab1cf46d` (lab: a path to the pizza) and `894124336f` (server room doorway). Neither touches the trading floor, and the scenario diff since `4fd967fc43` moves only `hashchain_brochure` (reception). No trading-floor trip changed, so the 22 s threshold stands; one short confirmation run is in 10.2 (P8).
7. **Docs.** The November `HANDOVER.md` ends at build round 4 with live checks listed as open; `PLAN.md` says `officePresets` is unset at one place and set at another. They get a pointer to the DELTA files, not a rewrite.

## 1. Aim and tier

Tier 2 stays. Bring m06 to the m02/m03 standard without touching the plot:
- room tone for four rooms (3.2);
- leashes for Irina and Priya (2.2);
- a hit on HashChain staff or on Irina is recorded, gets one HaX text and a credits line (4.1, 4.2);
- a hit on Irina opens HaX's relays for her badges and wordlist, so no route needs a knock-out for items (4.3);
- the floor falls silent after a hit (6.1) and two extras say so (6.2);
- one exchange gate corrected (6.3);
- live checks (10).

The lock and key structure does not move. No new rooms, NPCs or objects. Four new voiced lines (two floor upset openings, two HaX phone lines), HaX texts (written, not voiced), five credits lines. VM flags stay required. `mission.json` stays `"playtest": "not_ready"`. Office life still never writes `cover_strained`.

## 2. People

### 2.1 No at-post need

See gap 2. Nobody new gets needs.

### 2.2 Leashes

Add `"behavior": { "hostile": { "leash": true } }` to `irina_volkova` (after `taskOnKO`, `:2140`) and `blockchain_analyst` (after `taskOnKO`, `:2777`), the same form as Dani (`:2228`). No `chaseRange`. A leashed NPC gives up past the default range or when the player leaves the room and walks home, so a knock-out happens in her own room: Irina's held items drop on the trading floor, where HaX's relays expect them. Insert the key with a comma after the existing `taskOnKO` value. Irina's `taskOnKO` at `:2140` is followed by `rfidCard`, so add `"behavior"` after its line with a trailing comma. Priya's `"taskOnKO": "question_the_analyst"` (`:2777`) is her last key with no trailing comma: add a comma after it, or the JSON breaks.

A punched NPC stays hostile (base behaviour); `meet_irina` and `question_the_analyst` still complete on KO (`taskOnKO`). The leash only changes where the chase goes. The hit, not the leash, closes the talk route: a hostile NPC answers a talk tap with "past talking" whether or not she is leashed. HaX's relays (4.3) are what keep the main path open after the hit.

Side effect, kept on purpose: both become authored fighters. Update their entries in `test/fixtures/combat_stats_golden.json` the way m03 did for Ffion and m05 for Owen. Today `irina_volkova` and `blockchain_analyst` sit in m06's `defaultNpcs` (`:2248` to `:2370` of the fixture). The expected change is exactly those two moves into `hostile` with `leash: true`, nothing else. `node tools/combat-stats-dump.mjs --write` rewrites the whole file, so after running it, diff the fixture: any change outside those two m06 entries is drift from main and is reverted.

### 2.3 Everyone else

Dani, Lerato and Tomasz keep needs, seats, breaks, the print command, the phone lever and the pizza. Guard, Kemal, Satoshi and the phone and cutscene records are unchanged.

## 3. Rooms and objects

### 3.1 Objects

No object added or moved. The three machines change one field each (6.1): `offWhen` from `floor_staff_ko` to `floor_staff_upset`. The old switch is covered in every case only if every KO also sets `floor_staff_upset`. `npc_attacked` fires only when the NPC was calm at the punch (`player-combat.js:64`), so an NPC already hostile by another route could be knocked out with no hit event. `offWhen` takes one name or an all-must-match object, never an either (`npc-work.js:32-41`). So 4.1 also adds `"floor_staff_upset": true` to the four existing `npc_ko` mappings, and the switch then covers every KO the old one did.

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

Append twelve mappings (eleven in the first draft; R2 m3 added a third `irina_struck` text) as the last entries of HaX's `eventMappings` (`agent_0x99_handler`). The anchor is the mapping whose `setGlobal` is `ko_floor_passed` (`room_entered:trading_floor`, `:1922` to `:1927`), the current last entry; the array closes at `:1928`. Add a comma after that mapping's closing `}` and put the twelve before the `]`. Do not anchor on the `triggers.each` loop at `:1797`: 25 mappings follow it (the Kemal text at `:1809`, the sweep wiring `:1816` to `:1921`, and `ko_floor_passed`). Never insert in the middle: the server keys handlers by index.

First, add `"floor_staff_upset": true` to the `setGlobal` of the four existing `npc_ko` mappings (`:1791` to `:1794`), so the line reads `{ "floor_staff_ko": true, "floor_staff_upset": true }`. Same indexes, no new mapping.
```
{ "_comment": "Office-life delta (office_life/DELTA_PLAN.md 4.1): a hit short of a KO is recorded. Appended last (index rule).",
  "eventPattern": "npc_attacked:trader_npc", "cooldown": 0, "condition": "globalVars.trader_struck !== true",
  "setGlobal": { "trader_struck": true, "floor_staff_upset": true, "staff_struck": true } },
{ "eventPattern": "npc_attacked:lerato_dlamini", "cooldown": 0, "condition": "globalVars.lerato_struck !== true",
  "setGlobal": { "lerato_struck": true, "floor_staff_upset": true, "staff_struck": true } },
{ "eventPattern": "npc_attacked:tomasz_wisniewski", "cooldown": 0, "condition": "globalVars.tomasz_struck !== true",
  "setGlobal": { "tomasz_struck": true, "floor_staff_upset": true, "staff_struck": true } },
{ "eventPattern": "npc_attacked:blockchain_analyst", "cooldown": 0, "condition": "globalVars.analyst_struck !== true",
  "setGlobal": { "analyst_struck": true, "staff_struck": true } },
{ "_comment": "Office-life delta 4.1: Irina is not staff in the credits sense, but the floor sees the hit.",
  "eventPattern": "npc_attacked:irina_volkova", "cooldown": 0, "condition": "globalVars.irina_struck !== true",
  "setGlobal": { "irina_struck": true, "floor_staff_upset": true } },
{ "_comment": "Office-life delta 4.1: one text for any hit on staff. Written, not voiced.",
  "eventPattern": "global_variable_changed:staff_struck", "condition": "value === true", "onceOnly": true,
  "sendTimedMessage": { "delay": 2500, "message": "Leave HashChain's staff alone. They're not part of this." } },
{ "_comment": "Office-life delta 4.1: hit while her fate is still open. Says what is open and what is not. Written, not voiced.",
  "eventPattern": "global_variable_changed:irina_struck", "condition": "value === true && globalVars.irina_fate_decided !== true", "onceOnly": true,
  "sendTimedMessage": { "delay": 2500, "message": "You hit Volkova. She won't talk to you now. Ask me for copies of anything she was carrying. Her fate is still open, and talking is off the table.", "skipIfGlobal": "irina_ko" } },
{ "_comment": "Office-life delta 4.1: hit after she was recruited or detained.",
  "eventPattern": "global_variable_changed:irina_struck", "condition": "value === true && globalVars.irina_fate_decided === true", "onceOnly": true,
  "sendTimedMessage": { "delay": 2500, "message": "You hit Volkova. She won't talk to you now. Her fate is already settled. Ask me for copies of anything she was carrying.", "skipIfGlobal": "irina_ko" } },
{ "_comment": "Office-life delta 4.1: the money is settled and a hostile Irina is still undecided. The base nag (global_variable_changed:assets_decided, 'That's yours too') gains irina_struck !== true; this is its struck twin.",
  "eventPattern": "global_variable_changed:assets_decided", "condition": "value === true && globalVars.irina_fate_decided !== true && globalVars.irina_struck === true", "onceOnly": true,
  "sendTimedMessage": { "delay": 2500, "message": "That's the money settled. Nobody has decided what happens to Volkova. She won't talk while she's hostile. Until she calms, the only way to settle her is to put her down.", "skipIfGlobal": "irina_fate_decided" } },
{ "_comment": "Office-life delta 4.1: a Restart (the player's knock-out respawn) calms every hostile NPC that is not knocked out, so their struck records clear with it. A later hit sets them again. Appended last (index rule).",
  "eventPattern": "npc_hostile_state_changed", "cooldown": 0, "condition": "data.isHostile === false && data.reset === true",
  "setGlobal": { "trader_struck": false, "lerato_struck": false, "tomasz_struck": false, "analyst_struck": false, "irina_struck": false } },
{ "_comment": "Office-life delta 4.1: the floor goes back to normal after a Restart unless one of the four is still down.",
  "eventPattern": "npc_hostile_state_changed", "cooldown": 0, "condition": "data.isHostile === false && data.reset === true && !globalVars.floor_staff_ko",
  "setGlobal": { "floor_staff_upset": false } }
```
Also change the base nag (`:1503` to `:1508`) to add `&& globalVars.irina_struck !== true` to its `condition`, so the two never both send. Its text, "nobody has decided what happens to her. That's yours too.", reads as a prompt to talk and is wrong for a hostile Irina.
- Priya's lab is not the floor, so her hit does not set `floor_staff_upset`.
- The two Irina texts say plainly what is closed (talking), what is open (copies by phone; and, if her fate is undecided, her part) and what is not. The "past talking" claim is true while she is hostile; a Restart after the player's own knock-out calms her again (`npc-hostile.js`), and then she can be talked to. That is accepted: the text says "now", the globals only go false to true, and nothing is lost if she calms. P4 (e) checks it. The talk-closed claim itself is confirmed live in P4 (c); if she can in fact be talked to, drop "talking is off the table" and "won't talk" from all three texts and record it.
- The staff text covers four NPCs and can reach the player just before a KO text, as in m03 and m05; left as is. The Irina texts carry `skipIfGlobal: irina_ko` so a fast knock-out does not put "You hit Volkova..." beside "Volkova's down...".
- `npc_attacked` fires before `npc_ko`, so a fight that ends in a KO sends this text first and the existing KO relay after, as in m03 and m05.
- `setGlobal` re-emits `global_variable_changed` even when the value does not change. The `onceOnly` on the text mappings keeps each text to one; tests require one false-to-true change, not exactly one event.
- None of these writes `cover_strained`. The existing KO loop still does for Dani, Priya and Irina KOs.
- Restart and stale state. `resetHostilesForRespawn` (`npc-hostile.js:257-300`) calms every hostile NPC that is not knocked out and emits `npc_hostile_state_changed { npcId, isHostile: false, reset: true }` for each. Without a clear, each `*_struck` global would stay true after a Restart: the credits would say "Struck" for an NPC who is calm again, the gates that read the globals (the HaX relays in 4.3, the floor's silence) would read stale state, and a second hit would set nothing. So the five setter rows have no `onceOnly`, carry `"cooldown": 0` and a `!== true` condition (a second hit after a Restart sets the global again, and a repeat hit while it is already true emits nothing), and the last two appended rows clear on the reset event, the m07 `elena_struck` pattern (on the `feat/m07-office-delta` branch, not main; in this file, the satoshi_minder reset rows and the m03, m04 and m10 reset clears). The text rows stay `onceOnly`, so a second hit after a Restart sends no second text. `staff_struck` is not cleared: it only latches the one staff text and feeds no gate or credits line. `floor_staff_upset` clears only while `floor_staff_ko` is false, because a knocked-out floor NPC stays down and the floor stays quiet. The clear rows fire once per reset NPC; the repeats set false to false and change nothing.
- A hit sets `irina_struck` only when she was calm at the punch (`npc_attacked`). The globals go false to true on a hit and back to false on a Restart: one key each way, no growth.

### 4.3 HaX relays after a hit on Irina

In `ink/m06_phone_agent_0x99.ink` declare `VAR irina_struck = false // synced scenario global (office-life delta 4.3)` beside `irina_taken` (`:91`), then add `or irina_struck` at each place Irina's "fallen or collected" state opens a relay or an "ask me for a copy" line. Confirmed against the file; the sites are:
- `:189` executive badge relay gate: `(irina_ko or irina_taken or irina_struck) and found_architects_fund and ...`.
- `:211` CTO badge relay gate and `:213` wordlist relay gate: same change.
- `:315` to `:320` (the wordlist hint): `{irina_ko:` becomes `{irina_ko or irina_struck:`, so a hostile Irina's hint says "Ask and I'll send a copy" and not "Get it from her". No new line; the existing text is reused.
- `:356` to `:364` (the executive badge recap): the outer test becomes `{irina_ko or irina_taken or irina_struck:`; the inner `{irina_ko: ... - else: ...}` gets a middle branch so the police line is kept for `irina_taken` only: `{irina_ko: <existing KO line> - irina_taken: <existing police line> - else: The spare executive badge was signed out to Volkova. She won't talk to you now. Ask me for a copy.}` The last line is new and voiced.
- `:580` to `:584` (`exec_reader_help`): the outer test becomes `{irina_ko or irina_taken or irina_struck:`; the branches are `found_architects_fund and irina_ko` (existing), then `found_architects_fund and irina_taken` (the existing police line), then a new `found_architects_fund:` branch "Volkova had the spare on her. She won't talk to you now. Ask me for a copy." (new, voiced), then the existing `else` ("Find the fund first, then you've a reason to chase it.").

The relay knots (`relay_cto_badge`, `relay_exec_badge`, `relay_wordlist`) already guard on what the player holds and need no change. The gates keep `has_keycard` and `has_text_file`, and the badge gates keep `found_architects_fund` where they had it, so the relays still follow the story order. `:227` ("How do I play Volkova?") stays as is: it is opt-in, and a Restart calms her. A recruited or detained Irina who is hit also gets the relays, which covers the slot checks she can no longer do. The relay gates are meant to close again after a Restart: the Restart calms her, `irina_struck` clears (4.1), and she can be talked to, so her own talk route is open again and nothing is lost. They stay open for exactly as long as she is hostile, which is when the talk route is closed.

With 4.1 and 4.3 together, a punched Irina leaves the player with one clear next step on each front: ask HaX for the items, and (if her part is open) a knock-out settles her. No route requires violence for items.

### 4.2 Credits

Read in order, not by index (`:277` to `:296`):
- Add `&& !globalVars.trader_struck` to Dani's two "left alone" lines (`:277`, `:278`) and `&& !globalVars.analyst_struck` to Priya's two (`:283`, `:284`).
- New lines:
  - after `:279`: `{ "text": "DANI OKONKWO (TRADER): Struck; had done nothing wrong", "style": "entry", "condition": "globalVars.trader_struck && !globalVars.trader_ko" }`
  - after `:281`: `{ "text": "LERATO DLAMINI (FLOOR COORDINATOR): Struck; had done nothing wrong", "style": "entry", "condition": "globalVars.lerato_struck && !globalVars.lerato_ko" }`
  - after `:282`: `{ "text": "TOMASZ WISNIEWSKI (APP SUPPORT): Struck; had done nothing wrong", "style": "entry", "condition": "globalVars.tomasz_struck && !globalVars.tomasz_ko" }`
  - after `:285`: `{ "text": "PRIYA RAGHAVAN (ANALYST): Struck; had done nothing wrong", "style": "entry", "condition": "globalVars.analyst_struck && !globalVars.analyst_ko" }`
  - after `:270`: `{ "text": "DR. IRINA VOLKOVA: Hit, though not knocked down", "style": "entry", "condition": "globalVars.irina_struck && !globalVars.irina_ko" }` (it can print beside her fate line; the two say different things: the fate line is what she settled, this one is what the player did, and it needs no `!irina_recruited` or `!irina_arrested` term).
- Order: a struck line prints only while the NPC is not knocked out, and the told or resolved lines for Dani and Priya (`trader_heard_out`, `analyst_walked_through`, `spoken`) are the ones that gain `!*_struck`, so exactly one line per NPC prints. Because a Restart clears the struck global (4.1), a hit NPC who was calmed by a Restart reads as "left alone" again; that matches the world, since she or he is calm and unhurt, and the KO lines are unaffected because they key on the `*_ko` globals.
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

each with `"requireGlobal": { "floor_staff_upset": false }`. Change `offWhen` on `floor_coffee` (`:2369`), `floor_copier` (`:2379`) and `floor_fridge` (`:2388`) to `"floor_staff_upset"`. Add `"floor_staff_upset": false` to all four exchanges' `requireGlobal` (keep `floor_staff_ko`). The object form keeps the TTS cache keys, and V12 checks the gate.

The mapped breaks and the print command also move to the new switch: change `!globalVars.floor_staff_ko` to `!globalVars.floor_staff_upset` in the five conditions at `:2239`, `:2240` (Dani), `:2284` (Lerato), `:2327` and `:2329` (Tomasz). Otherwise, after a hit short of a KO, they still set caffeine to 20 and send the staff towards a machine that is off, which churns needs every 120 s to 240 s and muddies the live logs. With 4.1's change to the four KO mappings, `floor_staff_upset` covers every KO too. Same indexes, no new mappings. The exchanges keep `floor_staff_ko` as well (6.1 above).

### 6.2 Upset openings (two new voiced lines)

Both inks declare `VAR floor_staff_upset = false` (the engine syncs scenario globals into a story that declares the same VAR). Both hubs never end: they exit with `#exit_conversation` and divert to `hub` under `hub_quiet`. The upset opening follows the m05 shape, guarded by `hub_quiet` so the divert back is silent:
```
=== start ===
{floor_staff_upset: -> upset}
~ hub_quiet = true
... the rest of start, unchanged ...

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

The guard goes in two places in each ink. On a first talk `start` sets `hub_quiet = true`, prints the greeting and diverts to `hub` with `hub_quiet` still true, so a guard in `hub` alone is skipped and the player would get Lerato's cheerful greeting and full menu after hitting Dani, the likeliest order. So `start` carries its own guard as its first line, before `~ hub_quiet = true`. `upset` sets `hub_quiet`, exits and diverts to `hub`, so the next talk re-enters cleanly; `met_player` stays false, which is harmless (nobody gets a greeting after trouble). The guard in `hub` stays for re-talks (the engine restores the saved knot, so a re-talk resumes in `hub`, `person-chat-minigame.js:630`). Who hears each: a punched NPC stays hostile, so nobody hears their own line; Lerato's plays after a hit on Dani, Tomasz or Irina, Tomasz's after a hit on Dani, Lerato or Irina. All four are on the floor all evening (needs leashed to `trading_floor`), so "I saw" holds. Dani's ink (story) and Priya's and Irina's are not changed. Run `npc-dialog-review` on the new lines only (the two upset openings and the two phone lines from 4.3), then voice them (accepted without asking).

### 6.3 Exchange gate

`ex_floor_after_satoshi` (`:2270`): `"requireGlobal": { "monitoring_enabled": true, "irina_taken": true, "floor_staff_ko": false, "floor_staff_upset": false }`. `irina_taken` is declared `false` (`:830`). Its only setter is HaX's `room_entered` loop (`:1759` to `:1767`), with condition `irina_arrested === true && irina_taken !== true && irina_ko !== true`; no ink sets it and the recruit route never does, so the gate keeps "More police ... Again" off that route. A detained Irina who is then knocked out never sets it, but her KO sets `floor_staff_ko`, which already closes the exchange. With Irina recruited or knocked out, the watch route has no exchange; the freeze route keeps `ex_floor_after_seizure`, which presumes nothing.

Barks: none exist in m06 office life; none added.

## 7. Sync budget

Seven new booleans, set by a hit and cleared by a Restart (and `floor_staff_upset` also set by the four existing KO mappings). Twelve new HaX mappings, appended last; the text mappings are `onceOnly` and read the globals, nothing is added to `player_state`. Struck globals also go true to false on a Restart (a one-key delta each way, no growth). V8 office-life onceOnly stays at 2/10 (`npc_attacked` and `global_variable_changed` are not office-life events).

## 8. Field names

All existing: `roomTone`, `roomToneTypes`, `behavior.hostile.leash`, `offWhen`, pool `{ lines, requireGlobal, overhearRadius }`, exchange `requireGlobal`, mapping `eventPattern`, `condition`, `onceOnly`, `setGlobal` (several keys), `sendTimedMessage` (with `skipIfGlobal`), credits `{ text, style, condition }`. No engine change.

## 9. Costs and approvals

- Art: none.
- Voicing: four clips (two in 6.2, two in 4.3), after the dialogue review.
- Owner calls: none needed to build (m04 to m10 rule). Notes are in `DELTA_HANDOVER.md`.

## 10. Test plan

### 10.1 Static, after each slice
- Validator: 0 errors. Base is 43 warnings. Record the new count and explain each new warning; any unexplained one is a fault. Diff the info lines against `validator_info_lines.txt`.
- `ruby scripts/lock_key_diff.rb scenarios/m06_follow_the_money/scenario.json.erb scenarios/m06_follow_the_money/office_life/baseline_locks.json`: empty. Commit m06's regenerated graph; leave other scenarios' regenerated graphs unstaged.
- Positions diff against `positions_base.txt`: no object added or moved by this pass.
- `--office-summary` against the base V1: Irina and Priya gain class `fights`; nothing else changes.
- V6: re-run `app:break_escape:tts:office_lines` for m06 on the base first and record it; after the build the count is unchanged (person-chat hub knots are not counted). Prove the two upset lines and the two phone lines are voiced with the tts-audio person-chat coverage check.
- Compile both inks; `tools/run-ink-routes.sh` for m06; dialoguelint on the new lines and all four HaX texts.
- Mapping indexes, a pass condition: every NPC's existing `eventMappings` keep their indexes; HaX's twelve new mappings are its last twelve, after the `ko_floor_passed` mapping; `ruby tools/check_mapping_index_drift.rb main` passes.
- Grep `test/js` and `test/` for `irina_volkova`, `blockchain_analyst`, `trader_npc`, `lerato_dlamini`, `tomasz_wisniewski`, `floor_staff_ko`, the m06 credits strings "left alone", and m06 chatter shape assumptions (known hits: `test/fixtures/combat_stats_golden.json`, `test/js/m06-confirm-minors.test.mjs`, `test/js/m06-sweep.test.mjs`, the two relay controller tests); run the hits; update the combat golden for Irina and Priya (2.2).
- `test/js/m06-sweep.test.mjs` (`:56` to `:78`) pins HaX's tail exactly and fails once anything is appended. Extend its expected tail after the existing last pattern, `room_entered:trading_floor`, with the twelve new patterns in order: `npc_attacked:trader_npc`, `npc_attacked:lerato_dlamini`, `npc_attacked:tomasz_wisniewski`, `npc_attacked:blockchain_analyst`, `npc_attacked:irina_volkova`, `global_variable_changed:staff_struck`, `global_variable_changed:irina_struck`, `global_variable_changed:irina_struck`, `global_variable_changed:assets_decided`, `npc_hostile_state_changed`, `npc_hostile_state_changed`. Keep the `tail[17]` assertions (the new entries come after it). Move `maps.slice(-17)` (`:56`) to `maps.slice(-28, -11)` so the `&&`-only condition check still reads the sweep block, and add a check that the new twelve's conditions contain no `||` (the two clear rows read `data.*` and `globalVars.*` with `&&` only) and that the second clear row's setGlobal is `{ floor_staff_upset: false }`.
- Phone ink: the relay and hint branches in 4.3 are covered by `tools/run-ink-routes.sh` for m06 and by the greps above for `irina_ko` in HaX's ink tests.
- Synced-global check: `irina_struck` is declared in the phone ink and both floor inks declare `floor_staff_upset`; the validator's ink-variable check passes. Check Rails goldens for m06 scenario text.
- `bin/rubocop` on any touched Ruby file.

### 10.2 Live proof: small runs

Keyless server from the worktree on port 3901, PID recorded, killed by PID. `new-game.rb` with `--unlock security_checkpoint --unlock trading_floor --unlock blockchain_lab` (needs state is null without the unlocks); use the id it prints. Fresh game per run, `window.__test.throttleFps(20)`, fixed steps on. Paste `tmp/handover/missions/PROOF_BRIEF_RULES.md` (main checkout) verbatim into every brief under "## Standard rules for every proof and playtest agent (paste verbatim)". Pool lines never reach the driver's `drain`: read them with `window.__test.combat.barkLog()` or `window.npcWorldBubbles.log`. Attacks go through the real punch path, not the bridge KO helper. Talks open with a real tap from the front. Each run is one Haiku job of 2 to 4 checks; a Sonnet checks any Haiku FAIL or surprising PASS before a fix. Record in `DELTA_LIVE.md` (run, game id, result).

| Run | Checks |
|---|---|
| P1 Room tone | (a) trading floor: `room_tone_started`, `office_ambient` at 1.0, typing while Lerato or Tomasz is seated; (b) lab `office_ambient` 0.8; (c) server room and data centre ventilation; (d) lobby and checkpoint: no profile bed |
| P2 Floor hit | (a) hit Lerato once: `lerato_struck`, `floor_staff_upset`, `staff_struck` each false to true once, staff text once; (a2) on a second game, knock out an already-hostile floor NPC with no hit event if one can be reached (for example after the deduction fight or an influence threshold), else seed through the bridge: `floor_staff_upset` still turns true on the KO and the machines go off; (b) run to the checkpoint: she does not follow through the door and walks back; (c) no pool line and no exchange for 3 min, machines off, and no mapped break sends anyone to a machine (the five conditions in 6.1) |
| P3 Upset openings | (a) hit Dani once; Tomasz's talk opens on "Please keep away from me." and exits; (b) a second talk plays it once and exits (no loop); (c) Lerato's talk opens on her line; (d) fresh game, hit Dani first, then make the first-ever talk with Lerato: it opens on her upset line, with no greeting and no menu (the `start` guard, 6.2) |
| P4 Irina | (a) hit Irina once: `irina_struck` once, the "still open" Irina text once and no "settled" twin, no staff text, `staff_struck` stays false; (b) leash holds on the trading floor; (c) a talk tap gives the "past talking" toast (else apply the 4.1 fallback); (d) knock her out on the floor: items drop on the trading floor, `meet_irina` completes, the Irina text did not send if the KO came first; (e) relays: after the hit and before any KO, with the keycard and wordlist not yet held, HaX's menu offers "I need her office badge." and "Send me Volkova's wordlist.", and (with the fund found) "I need the executive badge she signed out."; each sends the item; the recap and the exec-reader help say "She won't talk to you now. Ask me for a copy." and not "Ask her"; (f) seed `assets_decided` with her hostile and her fate open: the struck nag sends once and the base nag does not; (g) player knocked out by her: she is calm after Restart or the respawn point (trading floor 4,3, about two tiles from her post at 5,5) is outside her chase, so there is no KO loop; (h) hit a recruited or detained Irina (fate decided): the "settled" text sends, not the "still open" one; (i) Restart after she knocks the player out: `irina_struck` and any other `*_struck` go back to false, `floor_staff_upset` goes false if nobody is down, her relays close again and a talk tap works; hit her again: `irina_struck` true again and no second HaX text |
| P5 Priya | (a) hit Priya once: `analyst_struck`, `staff_struck`, text once, leash holds in the lab; (b) the floor pools still speak (`floor_staff_upset` false) |
| P6 Credits | Seed the ending through the bridge (`--complete-task` for the main tasks): (0) Dani struck, then a Restart, no KO: "left alone", not "Struck"; (a) Dani struck, no KO: "Struck" line, no "left alone"; (b) Dani KO: KO line only; (c) Irina struck and recruited: both her lines; (d) nobody touched: as the base |
| P7 Exchange gate | Seed `monitoring_enabled` with `new-game.rb` (never in the page): (a) `irina_taken` false: `ex_floor_after_satoshi` does not play in 5 min with Lerato and Tomasz at the coffee; (b) `irina_taken` true: it plays once, with `heard_ex_floor_after_irina: true` seeded as well, because `irina_taken` also opens `ex_floor_after_irina`, which is listed first (`:2268`); or expect the Irina exchange first and then this one |
| P8 Trip re-check | three natural Tomasz coffee trips: `expectedAwayMs` under 22000 each, as November measured (14.5 s expected); record real away |

### 10.3 Sonnet walkthrough

One run from briefing to credits with office life on: guard, floor (talk to Lerato and Tomasz once each), Irina (badge), Priya, Dani, server room flags seeded, data centre, executive wing, Satoshi, a fund decision, the warned ending, credits. Nothing blocks or reorders; report drag, confusion and anything that sounds wrong for the night.

## 11. Staged implementation

1. Slice A (data): 3.2, 4.1 globals, the four KO setGlobal additions, twelve HaX mappings and the nag condition, 4.2 credits, 6.1 pool gates, offWhen, mapped-break conditions and exchange gates, 6.3, and the `m06-sweep` test update. Static checks. Commit by explicit path.
2. Slice B (people): 2.2 leashes (mind the commas) and the combat golden, diffed as 2.2 says. Static checks. Commit.
3. Slice C (lines): 6.2 two floor ink edits and 4.3 phone ink edits, compile, routes, dialogue review, voice. Commit inks, compiled JSON and audio by explicit path.
4. Slice D (live): P1 to P8, then 10.3. Fixes as follow-up commits.
5. Build reviews: R1 on opus55, then Sonnet deltas; stop at the first clean round.
6. Docs: a pointer at the top of the November `HANDOVER.md` and `PLAN.md` to the DELTA files; `STORY_FACTS.md:123` quote fixed to the game copy; `STORY_FACTS.md` gains the struck globals, the HaX texts, the relays that open after a hit on Irina and the new credits lines, and the `ex_floor_after_satoshi` gate. `office_life/SPOKEN_LINES.md` lists the two upset openings, the two phone lines and the five new pool shapes (the eight gated pools), as every November line is there. Walkthrough and lab sheet do not change.

Every commit: stage explicit paths, check `git diff --cached --stat`, no attribution lines, never on main. New eventMappings go last.
