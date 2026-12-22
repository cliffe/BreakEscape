# m08 The Mole: PX lift plan (v4)

Stream MI3. Target: row 11, the antagonist acts. PX already regraded rows 3 and 5 to 4; nothing here touches them.
Aims: fun with little friction, no answers given away, natural lines that never re-tell what the player just heard, an antagonist who acts, choices whose cost the player sees. VM flags stay required.

| Row | Now | Target | How |
|---|---|---|---|
| 11 Antagonist acts | 3 | 4 | C1: once the player holds both the door audit and a clock, Nightshade leaves his lab, reads the player's door log at ATHENA's desk, and clears his locker unless the player stops him |

## C1. Nightshade moves once the deduction is in hand

### Globals

- `ns_move`: `""` (at his bench) → `"lobby"` (walking to, or waiting at, ATHENA's desk) → `"locker"` (clearing locker 0x47 in the break room) → `"done"` (back at his bench, down, hostile, or gone to the suite). The phase is set when a walk *starts*, so a reload mid-walk restores the right record.
- `clock_known` (false): the player holds a clock source, i.e. HaX's timeline (`found_timeline`, break room, erb:2902), the printed log excerpt (`found_access_logs_hint`, server room, erb:2405) or the root log from flag 4 (`found_access_logs`, erb:887-908). These are the three sources the Director's naming (m08_director_netherton.ink:297-302) and HaX's phone naming (m08_phone_agent_0x99.ink:100) accept.
- `clearout_met` (false): the player has walked in on the clear-out. Set the moment they enter the break room during the `locker` phase, before the chat opens, so the locker tidy can never fire after they arrive.
- `ns_archive_seen` (false): he has walked out after reading the player's archives entry (beat (a)). It records why he moved without marking him tipped off: the tip-off is recorded only if he actually clears the locker unseen.
- `clearout_outcome` (`""` / `"stopped"` / `"let"`).

Every "not started" test is written as `ns_move !== 'lobby' && ns_move !== 'locker' && ns_move !== 'done'`, so a save made before this build (where `ns_move` is undefined) behaves like a new run.

### clock_known (ATHENA, appended last)

ATHENA (`receptionist_ai`, erb:708-794) is a person on main_lobby, which is always loaded, so she hosts the derived flags.
- Three `global_variable_changed:<source>` mappings, `value === true`, onceOnly, set `clock_known: true`.
- Three `game_loaded` mappings, `globalVars.<source> === true && globalVars.clock_known !== true`, set it for a save made after a clock was found but before this build (`game_loaded` on an NPC list: m09 erb:350).

### The setter

One rule, on ATHENA, appended last: an ERB loop gives one `room_entered:<r>` mapping for each r in director_office, operations_floor, intel_analysis, server_room, security_archives and cryptography_lab (6 mappings), condition:

`found_badge_audit === true && clock_known === true && <not started> && nightshade_ko !== true && nightshade_hostile !== true && fate_decided !== true`

It sets `ns_move: 'lobby'`. main_lobby, break_room and interrogation_room are left out: the lobby is where the beat plays, the break room is the clear-out, and the suite means the case is made.

The walk follows the deduction. Both halves are needed before anyone can name him: the Director refuses without the audit and without a clock (director ink:290-302), HaX's phone reading needs `found_badge_audit` and a clock source (phone ink:100), and the flag-4 fallback (`audit_closed`, erb:893) sets `found_access_logs` in the same step. So the beat never runs ahead of the point where the player could already name him; what is left is the confirmed row (`audit_ready()`, director ink:537), and the walk is a pressure on that step, not a substitute for it.

A tip-off before that point does not start the walk. Its cost stays the existing one: the off-screen tidy (below), the warning credit and the confrontation line for its source. An accusation in his lab ("I'll be here when you come back", suspect_nightshade.ink:125) is a tip-off like any other, so he stays at his bench.

**Route table.** Door facts: the lobby joins director_office, operations_floor and cryptography_lab (erb:639-643); operations_floor joins intel, server and archives; archives only to operations_floor (erb:2426); the lab joins the lobby, the suite and the break room (erb:2486-2490); the suite only to the lab (erb:2643); the break room only to the lab (erb:2787).

| Route (last of audit/clock found in) | Setter fires | Where the player meets him | Before or after naming |
|---|---|---|---|
| Audit last, in the archives | operations_floor, on the way out | lobby, at ATHENA's desk (the only way on from ops is the lobby) | before; the Director's office is reached through the lobby |
| Clock last, in the server room (excerpt or flag 4) | operations_floor or the server room itself on re-entry | lobby | before |
| Clock last, in the break room (timeline) | cryptography_lab, the next room | the lab: he walks out east past the player; then the lobby | before |
| Director naming | already fired: director_office is a setter room and the naming happens inside it | lobby on the way out, named beat (e) | after |
| HaX phone naming (Director down), all four flags not yet in | the next setter room after the naming | lobby or lab, named beat (e) | after |
| HaX phone naming in the archives or break room with all four flags already in | none: the suite exit sets `done` first | no beat; he is taken to the suite as today | after (the case is made, so nothing is lost but the scene) |
| Nightshade KO'd or hostile first | never | he is down or fighting the player | n/a |

Every naming route except the last row passes the walk or the lobby beat once audit and clock are both known. The last row needs a downed Director, all four flags and a phone naming before leaving the room.

### Records

He has three records with one sprite and voice: `agent_nightshade` (lab bench, erb:2492), new `nightshade_lobby` (main_lobby, initiallyHidden, beside ATHENA's desk, about two tiles from her) and new `nightshade_clearout` (break_room, initiallyHidden, at locker 0x47). Each new record copies `behavior` and sets `globalVarOnKO: nightshade_ko`. Only `agent_nightshade` holds the locker key (erb:2517-2529).

**agent_nightshade** (appended to its list, erb:2535-2582):
1. `global_variable_changed:ns_move`, `value === 'lobby'`: walkOut `{to:'main_lobby'}`.
2. `room_entered:cryptography_lab`, `ns_move === 'lobby'`: setVisible false (instant; no second copy at the bench while `nightshade_lobby` stands at the desk).
3. The same with `ns_move === 'locker'`.
4. `global_variable_changed:ns_move`, `value === 'done' && nightshade_ko !== true && nightshade_hostile !== true && all_flags_submitted !== true`, delayMs 6000: walkIn.
5. The same with `mole_identified !== true` in place of `all_flags_submitted` (conditions have no `||` or `!(a && b)`; the existing hides at erb:2549-2562 win when both hold).
6-7. `room_entered:cryptography_lab` with `ns_move === 'done'`, the same guards as 4 and 5: setVisible true (a reload inside the 6 s loses the delayed walkIn, npc-manager.js:1145-1210).
- Edit the lab bark (erb:2575-2580, "Server room had a visitor tonight…"): add `ns_move !== 'lobby' && ns_move !== 'locker'`, so it never plays while he is walking out or away.

**nightshade_lobby**:
1. `global_variable_changed:ns_move`, `value === 'lobby'`, delayMs 2500: walkIn. `room_entered:main_lobby` with `ns_move === 'lobby'`: walkIn (reload backstop).
2. Beats on `room_entered:main_lobby`, each delayMs 4000, `whenPerceivable`, common guard `ns_move === 'lobby' && nightshade_ko !== true && nightshade_hostile !== true && fate_decided !== true`, each with walkOut `{to:'cryptography_lab'}`. "Untouched" below means `found_go_bag !== true && found_architect_comms_local !== true && found_deep_state_manual !== true && nightshade_tidied !== true`, written out in full (no derived flag).
   - (a) not named, not tipped off, untouched: `{ns_move:'locker', ns_archive_seen:true}`. He has read the player's archives entry and goes to clear his locker. `nightshade_tipped_off` is not set here: if the player stops him, lets him go, or names him before the tidy, nothing was cleared unseen, so the erb:265 credit and the debrief's tipped-off line stay off. Another bystander's tip-off can still fire during the walk (its existing mappings need `nightshade_tipped_off !== true`) and is then recorded with its own source, which is true.
   - (b) not named, tipped off, untouched: `{ns_move:'locker'}`. The earlier source stands.
   - (c1-c4) not named, one mapping each for `found_go_bag`, `found_architect_comms_local`, `found_deep_state_manual` and `nightshade_tidied` being true: `{ns_move:'done'}` only. There is nothing left to clear, so he goes back to his bench. No tip-off is recorded: a player who searched the locker first did nothing to warn him. When two of these hold, the first to fire sets `done` and the rest fail their re-check at fire time (npc-manager.js:1209).
   - (e) named (`mole_identified === true`): `{ns_move:'done'}` plus his bark "I know the way."
3. Three hides on all_flags + named, copied from erb:2549-2562 with `room_entered:main_lobby`.

**ATHENA** (appended last; both barks on `room_entered:main_lobby`, delayMs 1500 so they play before his walkOut, `whenPerceivable`, onceOnly, guard `ns_move === 'lobby' && athena_ko !== true && athena_hostile !== true && nightshade_ko !== true && nightshade_hostile !== true`):
- not named: "Agent, your door log for tonight is being read. From this desk."
- named: "Agent Nightshade, your access is suspended. Return to your desk. The Director will send for you." He answers "I know the way." and walks back to his bench, where a named man waits until the four flags are in (the existing design, erb:2530-2534).
- Edit the route-log bark (erb:786-791): add `ns_move !== 'lobby'`, so the two never stack in one visit. The new line adds a fact the old one does not (now, at this desk) and does not repeat "planning-access account".
- Phase exits (each `global_variable_changed:<g>`, `value === true`):
  - `nightshade_ko`, one mapping with `ns_move === 'lobby'` and one with `ns_move === 'locker'`: set `ns_move: 'done'`.
  - `nightshade_hostile`: the same pair.
  - `mole_identified` with `ns_move === 'locker'`: `done` (he walks back from the locker; security holds the bag).
  - Suite exit: `mole_identified` with `all_flags_submitted === true && ns_move !== 'done'`, and `all_flags_submitted` with `mole_identified === true && ns_move !== 'done'`: `done`. Plus a `game_loaded` twin for a save made in that state.
- Tidy latch (erb:763-769). Today it fires on the next room entry after any tip-off, in the seven rooms main_lobby, director_office, operations_floor, intel_analysis, server_room, security_archives and interrogation_room. It becomes two mappings per room (14):
  - early tidy, unchanged in effect: the existing condition plus `ns_move !== 'lobby' && ns_move !== 'locker' && ns_move !== 'done'`; sets `nightshade_tidied: true`. A tip-off before the walk still costs what it costs today, and a player who goes straight for the locker still beats him to it.
  - tidy at the locker: the existing condition with `nightshade_tipped_off === true` replaced by `ns_move === 'locker' && clearout_met !== true`, delayMs 15000 (re-checked at fire time, so a player who follows him into the break room within 15 s meets him); sets `{nightshade_tidied: true, ns_move: 'done'}`.
  - archive tip-off record (one mapping, `global_variable_changed:nightshade_tidied`, `value === true && ns_archive_seen === true && nightshade_tipped_off !== true`): sets `{nightshade_tipped_off: true, tipoff_source: 'archive'}`. Only a tidy he finished unseen after beat (a) counts as a tip-off, so the confrontation's archive line, the debrief and erb:265 agree.
  Never while he waits in the lobby, never after the player has met him, never in the `done` phase.
- go-bag lining (erb:770-781): add `clearout_outcome !== 'let'` to both mappings, so a holdall he emptied in front of the player is not later described as full.

**nightshade_clearout**:
1. `global_variable_changed:ns_move`, `value === 'locker'`: walkIn. `room_entered:break_room` with `ns_move === 'locker'`: walkIn (backstop).
2. `room_entered:break_room` with `ns_move === 'locker' && nightshade_ko !== true && nightshade_hostile !== true && clearout_met !== true`, no delay: sets `clearout_met: true`. A twin, delayMs 800, `whenPerceivable`, with `clearout_met === true && clearout_outcome === ''` in place of `clearout_met !== true` (re-checked at fire time, npc-manager.js:1209): opens person-chat `m08_nightshade_clearout`. Setting the flag at once closes the window in which the 15 s tidy could fire between the player's entry and the chat.
3. `conversation_closed:nightshade_clearout` with `clearout_outcome === ''`: `{ns_move:'done', clearout_outcome:'let'}` and walkOut to cryptography_lab. Closing without choosing counts as letting him finish.
4. The same with `clearout_outcome !== ''`: `{ns_move:'done'}` and walkOut.
5. `global_variable_changed:ns_move`, `value === 'done' && clearout_met !== true && nightshade_ko !== true && nightshade_hostile !== true && all_flags_submitted !== true`: walkOut (the locker tidy or the named exit fired while the player was away). A twin with `mole_identified !== true` in place of `all_flags_submitted`.
6. Three hides on all_flags + named, with `room_entered:break_room`.

**agent_0x99_person** (HaX in the break room, erb:2789-2815). She has no eventMappings today, so this list is new and her existing break-room behaviour (no mappings, KO and hostile state only) is unaffected.
- `global_variable_changed:ns_move`, `value === 'locker' && hax_ko !== true && hax_hostile !== true`: walkOut `{to:'cryptography_lab'}`, so the clear-out is a two-hander. `room_entered:break_room` with `ns_move === 'locker'` and the same guards: setVisible false.
- `value === 'done' && hax_ko !== true`, delayMs 3000: walkIn. `room_entered:break_room` with `ns_move === 'done' && hax_ko !== true`: setVisible true (reload backstop; harmless when she never left).

**HaX's phone, `agent_0x99` list** (appended last): copy the hostile latch set and clear (erb:1038-1060) for `nightshade_lobby` and `nightshade_clearout` onto `nightshade_hostile`, with the opener "Nightshade's coming for you." Copy the neutral and named KO texts (loop erb:1000-1015) for both ids. Her tidy texts (erb:1113-1123, 1389-1403) need no edit: `nightshade_tidied` is now set only by the latch, and the latch never fires once the player has met him.

### The clear-out (cost on screen, both sides)

New ink `m08_nightshade_clearout.ink`, with one choice:

> *(Narration)* Nightshade has the holdall down from the top shelf of locker 0x47 and is moving papers from it into his coat.
> **Nightshade:** Agent. Personal things. I'll be a minute.
> + [Put it back, 0x47. (He'll know he's caught.)] sets `clearout_outcome = "stopped"`
>   **Nightshade:** As you like.
>   *(Narration)* He puts the papers back in the holdall, zips it and shuts the locker. On the way out he types one line on his phone with his thumb.
> + [Say nothing. Let him finish. (The bag goes with him.)] sets `clearout_outcome = "let"`
>   *(Narration)* He empties the holdall into his coat, leaves it unzipped on the shelf and walks past you with a nod, as if you'd done him a favour.

A (stopped) keeps the evidence, and ENTROPY is warned (the phone line). B (let) loses the holdall's contents, and he takes the player for soft and warns no one. Neither dominates. B takes only the holdall: the USB stick and the recruitment brief stay on the shelf, so B does not set `nightshade_tidied` and never shows the tidy's wiped stick or torn page.

**Go-bag under B** (erb:3053-3070): two textVariants placed first, keyed on `clearout_outcome === 'let'`:
- not named: "The holdall is on the top shelf, unzipped and empty."
- named: "The holdall is on the top shelf, unzipped and empty. The passport and the ticket went out in his coat."
plus observationVariant "A holdall on the top shelf, unzipped. It looks empty." Under A the bag keeps its full text.

### Where the cost is named later

Confrontation (`m08_nightshade_confrontation.ink`), new branches placed first in the tip-off block (134):
- stopped: "You made me put the bag back. So I told my people I was burned before I reached the lab."
- let: "You stood there and let me empty that bag. I took it for nerves, so I warned nobody."
- tidied with `tipoff_source == "archive"` (he reached the locker unseen): "ATHENA logs the archives door too. You read the audit, and I read your entry. So I emptied my go-bag and wiped the file off the stick."
The KO and hostile lines (119-124) become room-neutral (lines 16-17 of the table).

Debrief (`m08_closing_debrief.ink:227-229`). The tipped-off block becomes:
- `clearout_outcome == "stopped"`: **Netherton:** "You made him put the bag back, so we have his passport and his ticket. He also had time to warn ENTROPY that he was burned."
- `clearout_outcome == "let"`: **Netherton:** "You let him empty that bag in front of you. The passport went with him. ENTROPY doesn't know he's burned, though."
- else, if tipped off: the existing line.
- Triple-agent disposition with stopped (about 237-242): **Netherton:** "And he warned ENTROPY from the break room tonight. We'll have to check everything he gives us."

Credits (scenario.json.erb):
- new, `clearout_outcome === 'stopped'`: "GO-BAG: Put back on the shelf. He sent one message on the way out."
- new, `clearout_outcome === 'let'`: "GO-BAG: Emptied in front of you. You let him."
- erb:272 ("Packed nine days ago") gains `clearout_outcome !== 'let'` (it already needs go_bag_lining_known, which B no longer sets; the term keeps the record explicit).
- erb:273 becomes "GO-BAG: Emptied once he knew".
- erb:275 becomes "THE USB STICK: Wiped once he knew. His thumbprint survived it."
- erb:292 becomes "NIGHTSHADE: Knocked down before the evidence was in."
- erb:293 becomes "NIGHTSHADE: Struck before the evidence was in, and left standing."
(He can now be hit in the lobby or the break room, so the room goes.)

The confrontation and debrief inks declare `VAR clearout_outcome = ""`; the clear-out ink declares it and sets it, so the global syncs.

### m09 stays true (m09 is not edited)

m09 reads `m08_nightshade_tidied` (exported at erb:3137) in m09_briefing.ink:57-61 and :69-73, the Sorensen bins (m09_sorensen_door.ink:59, m09_sorensen_hatch.ink:127), the afterwards text (m09_phone_agent0x99.ink:374-379) and the debrief cage lines (m09_closing_debrief.ink:271-287). With tidied: "Nightshade cleared his locker before we reached it. The airline kept his booking." and the bin is "what Nightshade cleared from his locker". Without: "Nightshade's go-bag held a one-way ticket to Helena." and the bin is the Social Fabric letters, which makes no m08 claim. m09 also reads `nightshade_ko_before_fate`, `nightshade_triple_agent` and `nightshade_arrested` (briefing :262-276); this plan does not change how those are set.

| m08 outcome | m08_nightshade_tidied | m09 line | True? |
|---|---|---|---|
| A, stopped | false | the go-bag held a Helena ticket | yes: the bag went back on the shelf with it |
| B, let | false | the go-bag held a Helena ticket | yes: it held it until he moved it to his coat; m08 says only that the passport went with him |
| Tidy latch, early or at the locker | true | he cleared his locker before we reached it; the airline kept the booking | yes: the player never reached him |
| Tipped off, locker already searched | false | the go-bag held a Helena ticket | yes: the player holds the bag |
| Clean (no tip-off, no walk yet) | false | the same | yes |
| KO or hostile in any phase | false unless the early tidy had already fired; both latches are guarded on `!nightshade_ko`, and the exits set `done` | whichever applies above; "you put him down before he chose" (:265) names no room | yes |
| Triple agent with A | false | :263 "You kept him in play anyway" | yes; the m08 leash line ("We'll have to check everything he gives us") fits m09 later treating his coordinate as genuine (m09_closing_debrief.ink:353) |

## Spoken-line table

| # | Speaker | Old | New | TTS |
|---|---|---|---|---|
| 1 | ATHENA | none | "Agent, your door log for tonight is being read. From this desk." | new, voice |
| 2 | ATHENA | none | "Agent Nightshade, your access is suspended. Return to your desk. The Director will send for you." | new, voice |
| 3 | Nightshade | none | "I know the way." | new, voice |
| 4 | Narration | none | "Nightshade has the holdall down from the top shelf of locker 0x47 and is moving papers from it into his coat." | text only |
| 5 | Nightshade | none | "Agent. Personal things. I'll be a minute." | new, voice |
| 6 | Choices A/B | none | "[Put it back, 0x47. (He'll know he's caught.)]" / "[Say nothing. Let him finish. (The bag goes with him.)]" | text only |
| 7 | Nightshade | none | "As you like." | new, voice |
| 8 | Narration A | none | "He puts the papers back in the holdall, zips it and shuts the locker. On the way out he types one line on his phone with his thumb." | text only |
| 9 | Narration B | none | "He empties the holdall into his coat, leaves it unzipped on the shelf and walks past you with a nod, as if you'd done him a favour." | text only |
| 10 | Nightshade (confrontation) | none | "You made me put the bag back. So I told my people I was burned before I reached the lab." | new, voice |
| 11 | Nightshade (confrontation) | none | "You stood there and let me empty that bag. I took it for nerves, so I warned nobody." | new, voice |
| 12 | Nightshade (confrontation) | none | "ATHENA logs the archives door too. You read the audit, and I read your entry. So I emptied my go-bag and wiped the file off the stick." | new, voice |
| 13 | Netherton (debrief) | none | "You made him put the bag back, so we have his passport and his ticket. He also had time to warn ENTROPY that he was burned." | new, voice |
| 14 | Netherton (debrief) | none | "You let him empty that bag in front of you. The passport went with him. ENTROPY doesn't know he's burned, though." | new, voice |
| 15 | Netherton (debrief) | none | "And he warned ENTROPY from the break room tonight. We'll have to check everything he gives us." | new, voice |
| 16 | Nightshade (confrontation:121) | "You put me on the floor of my own lab. I've had worse from people I liked less." | "You put me on the floor before you had a case. I've had worse from people I liked less." | changed, re-voice |
| 17 | Nightshade (confrontation:124) | "You hit me in my own lab and walked away. I've been deciding ever since whether that was nerves or a message." | "You hit me and walked away. I've been deciding ever since whether that was nerves or a message." | changed, re-voice |
| 18 | HaX text | none | "Nightshade's coming for you." | text only |
| 19 | Go-bag object | none | the two `let` variants above | text only |
| 20 | Credits | erb:273, 275, 292, 293, plus two new | as above | text only |

Counts: 11 new voiced lines (1, 2, 3, 5, 7, 10-15), 2 changed voiced lines (16, 17); text only: 3 narration lines, 2 choices, 1 HaX text, 2 object variants and 6 credit entries. Each new or changed voiced line goes through npc-dialog-review before TTS.

## C2. Probe slice (build first)

Use the test scenario `test_ns_move` (never a game row). Check:
1. The hand-over between records: no frame shows two Nightshades, and walkOut on one record followed by walkIn on another lines up.
2. The lab first loaded in the lobby phase and in the locker phase: instant hide, no walk.
3. `whenPerceivable` against the Mission Brief popup on reload: the beat waits.
4. A bark plus walkOut in one mapping, and ATHENA's bark ordered before his walk.
5. Visibility after a reload in each phase, including a reload inside the 6 s `done` walkIn (the room_entered show backstops).
6. KO and hostile on the new records: the latch, HaX's texts, the credits, and the exits.
7. KO and hostile in the lobby: `ns_move` goes to `done`, ATHENA's bark does not replay on re-entry, HaX comes back.
8. The locker searched before the lobby: a (c) beat, he walks back to the bench, no tip-off credit.
9. Two "searched" terms true at once: one (c) fires, the other fails its re-check.
10. `game_loaded` mappings on ATHENA fire (clock_known and the suite exit).
11. The tidy at the locker with delayMs 15000: entering the break room inside the window stops it.
12. The suite exit while the lobby record is in view: he hides; note how it looks.
13. The lab entered after the suite move: no copy at the bench.
If an item fails, it is recorded as an engine item. None are expected.

## Build slices

1. C2 probe, committed.
2. Globals, ATHENA's clock_known, setter, exits, barks and latch edits; the lobby record and beats; check_mapping_index_drift.
3. The clear-out record, ink and HaX's walk; the go-bag variants; the confrontation, debrief and credits edits; HaX's phone list copies.
4. tools/run-ink-routes.sh, the validator, JS and scenario tests (grep tests and goldens for the edited ids and text: erb:272-293, the confrontation KO lines, the tidy latch), then the live proof, then TTS.

## Live-proof checklist (real tap-to-walk talk, :3002)

1. Audit first, then the timeline: no walk until the timeline is in hand; then he walks out of the lab past the player.
2. Clock first, then the audit: beat (a) in the lobby on the way back from the archives; break room, choice A; debrief and credits show the stopped lines; the bag reads full.
3. The same with choice B: the bag reads empty; debrief shows let; credits show let; the "flight to Montana" question is not offered.
4. Closing the clear-out chat without choosing counts as let.
5. Player follows him late (more than 15 s, via another room): the tidy at the locker fires, the confrontation gives the archive line, and HaX's tidy text appears.
6. A tip-off before the audit (breach timer): the early tidy, as today; later the walk, beat (c) with `nightshade_tidied`.
7. Accusation in his lab before the clock: he stays at his bench.
8. Director naming: beat (e) and the named ATHENA line on the way out; he walks back to his bench.
9. Phone naming after a Director KO: beat (e).
10. Reload in each phase (lobby, locker, done).
11. KO and hostile in the lobby and at the locker.
12. The lab after the suite move: empty bench.
13. The win path unchanged: suite open, confrontation, leash, debrief.

## Owner calls

None. BE0's requirement (cost on screen and named in the debrief per outcome) is built in above.

## Calls taken

- The walk waits for audit and clock together. Starting it on the audit alone, or on a tip-off, would show the player the mole before the clock step; starting it later than both would let most players name him before he moves.
- A tip-off before that point keeps today's off-screen tidy, so it still costs something, and the confrontation's per-source lines stay true.
- The setter is room-entry based, so one rule covers every source and cannot fire mid-chat.
- The lobby waits for the player (whenPerceivable) instead of running on a timer, so the beat is always seen.
- The tidy at the locker waits 15 s, so a player who follows him has a fair chance; one who goes elsewhere first loses the bag.
- A looted locker sends him back to his bench with no tip-off recorded.
- B is narrower than the tidy (the holdall only) and does not set `nightshade_tidied`, so m09's "cleared his locker before we reached it" stays reserved for the unseen tidy.
- The named ATHENA line sends him back to his desk, which matches where a named man waits until the flags are in.
- The Off-Duty witness bark is cut. It raced the chat and re-told the lobby beat.
- erb:1488 (the breach text) stays as it is.
- PX note 2 (the last hub's only other option is the Architect question) is declined: it is not row 11.
- `clearout_outcome` is not added to exportGlobals. m09's lines are true without it; MI2 can ask for it if m09 wants an A/B echo.

## Rows not lifted

Every row other than 11 stays at its PX grade. Rows 3 and 5 were already regraded to 4.

## New features considered

| Family | Already in m08 | Could use, and which rows | Chosen and why |
|---|---|---|---|
| Office life | Built and reviewed (office_life/): two ops-floor staff with needs, homes and cooler chatter (erb:2051-2098, 2186), presets, exchanges; motion-lit rooms (erb:2324, 2417, 2616) | more needs NPCs or levers for rows 2 and 3 | Not extended. Nightshade's moves are scripted walks on story records, and office-life rules forbid scripted walks on needs NPCs; the beat needs exact timing, not a routine. |
| Physical security devices | Card copying (A3): the rfid_cloner on the Director's keycard and the visitor badge (erb:353, 1822), and the rfid lock on the server room | revoke_card (Nightshade revokes the player's cloned card at ATHENA's desk) for row 11; gated doors or disguises for row 3 | Declined. The player is staff inside their own HQ, so gates and disguises add friction without serving the deduction. Revoking the clone would lock the player out of the server room and the VM flags late in the mission, a dead end with no fun or learning in it. |
| Threat that acts | The timed tip-off (erb:1331-1353), ATHENA's route tell (erb:786-791), the off-screen tidy with its signs (locker, holdall, stick, HaX's text), KO and hostile states | the ops log (A24): a row showing the player's door entry read by a planning-access account, for rows 5 and 11 | PX suggested A24 for row 11, then withdrew it: A24 cannot take an authored row at runtime until MS2's appendLogRow lands (LTH brief, recipe note). The fallback is used: in-room lines (ATHENA's desk line), object text on a global (the holdall variants), and the walk itself, which shows the act on screen. |

## Files and anchors

- scenarios/m08_the_mole/scenario.json.erb:
  - ATHENA `receptionist_ai` list (erb:708-794; tidy latch erb:763-769; go-bag lining erb:770-781; route bark erb:786-791);
  - HaX `agent_0x99` list (erb:795-1518; KO loop erb:1000-1015; hostile latch erb:1038-1060);
  - `agent_nightshade` (erb:2492-2583; lab bark erb:2575-2580);
  - `agent_0x99_person` (erb:2789-2815, no mappings today);
  - new `nightshade_lobby` and `nightshade_clearout`;
  - go-bag erb:3053-3070;
  - credits erb:272-275 and 292-293;
  - globals near erb:3411.
- ink: m08_nightshade_confrontation.ink (119-124, 134-166), m08_closing_debrief.ink (227-242), new m08_nightshade_clearout.ink.
- Read only: m09_briefing.ink:55-73, m09_sorensen_door.ink:59, m09_sorensen_hatch.ink:127, m09_phone_agent0x99.ink:374-379, m09_closing_debrief.ink:271-287.
- Citation for walk events: README_scenario_design.md:3162.
