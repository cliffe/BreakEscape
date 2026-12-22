# m08 The Mole: PX lift plan (v3)

Stream MI3. Target: row 11, the antagonist acts. PX regraded rows 3 and 5 to 4 already; nothing here touches them.
Aims: fun with little friction, no answers given away, natural lines that never re-tell what the player just heard, an antagonist who acts, choices whose cost the player sees. VM flags stay required.

| Row | Now | Target | How |
|---|---|---|---|
| 11 Antagonist acts | 3 | 4 | C1: once the audit is read (or he is tipped off), Nightshade leaves his lab, checks the player's log at ATHENA's desk, and clears his locker unless he is stopped |

## C1. Nightshade moves on the audit

### Phase global

`ns_move`: `""` (bench) → `"lobby"` (walking to, or waiting at, ATHENA's desk) → `"locker"` (clearing locker 0x47 in the break room) → `"done"` (back at his bench, or already named and gone to the suite). It starts as `""`, so old saves (undefined) stay inert. Other new globals: `locker_looted` (false), `clearout_met` (false), `clearout_outcome` (`""` / `"stopped"` / `"let"`). The phase is always set when a walk *starts*, so a reload in the middle of a walk restores the right record.

### The setter (closes B1)

There is one trigger rule. Two separate audit and tip-off triggers would leave gaps.

- On ATHENA (`receptionist_ai`), appended last, an ERB loop gives two `room_entered:<r>` mappings for each r in director_office, operations_floor, intel_analysis, server_room, security_archives and cryptography_lab (12 mappings):
  - `globalVars.found_badge_audit === true && globalVars.ns_move === '' && globalVars.nightshade_ko !== true && globalVars.nightshade_hostile !== true && globalVars.fate_decided !== true`
  - the same with `globalVars.nightshade_tipped_off === true` in place of the audit.
  Each sets `ns_move: 'lobby'`. Two mappings are needed because conditions have no `||` (npc-manager.js:18-128). Naming does not block the setter, so a named player still sees him walk (beat e).
- Accusation in his lab: on `agent_nightshade`, `conversation_closed:agent_nightshade` with `globalVars.tipoff_source === 'accused_nightshade' && globalVars.ns_move === ''` sets `ns_move: 'lobby'`. He says "I'll be here when you come back" (suspect_nightshade.ink:125) and walks out east while the player watches.
- main_lobby, break_room and interrogation_room are left out: the lobby is where the beat plays, the break room is the clear-out, and the suite means the case is already made.

**Route coverage (B1).** The win needs the suite (erb:73-77), and the suite is only reached through cryptography_lab (erb:2643), which is reached only from the lobby or the break room (erb:2486-2490). The audit is in security_archives, whose only door leads to operations_floor (erb:2426), a setter room, and operations_floor joins the lobby (erb:639-643).

| Route | Where `ns_move` becomes lobby | Where the player meets him |
|---|---|---|
| Audit read, then anywhere | operations_floor on the way out of the archives | lobby, at ATHENA's desk |
| Tip-off before the audit (breach/locker timers, KO tip-offs, Director) | the next setter room entered | lobby on the next pass; the archives trip forces one |
| Accused in his lab | the chat closing | the lab, as he leaves; then the lobby |
| Named via HaX's phone after a Director KO (M1) | operations_floor after the audit, which the phone naming needs (phone_agent_0x99.ink:100-101) | lobby (beat e) |
| Named by Netherton | the audit read comes first (director ink:164) | lobby (beat e) |
| Setter fires while the player is in the lab | cryptography_lab | the lab: he walks out east past the player |
| Nightshade KO'd before any trigger | never | he is out cold and cannot act; the KO credit (erb:292) and confrontation line cover it |
| Nightshade hostile | never | he fights the player, which is the antagonist acting on screen |

### Records

He has three records with one sprite and voice: `agent_nightshade` (lab bench, erb:2492), new `nightshade_lobby` (main_lobby, initiallyHidden, by ATHENA's desk, about two tiles from her) and new `nightshade_clearout` (break_room, initiallyHidden, at locker 0x47). Each new record copies `behaviour` and sets `globalVarOnKO: nightshade_ko`. Only `agent_nightshade` holds the locker key (erb:2517-2529).

**agent_nightshade** (appended to its list):
1. `global_variable_changed:ns_move` with `value === 'lobby'`: walkOut `{to:'main_lobby'}`.
2. `room_entered:cryptography_lab` with `ns_move === 'lobby'`: walkOut to main_lobby (backstop for a lab first loaded mid-phase).
3. Same with `ns_move === 'locker'`: walkOut `{to:'break_room'}`.
4. `global_variable_changed:ns_move` with `value === 'done'`, `!ko`, `!hostile`, `all_flags_submitted !== true`, delayMs 6000: walkIn.
5. The same with `mole_identified !== true` in place of `all_flags_submitted` (M4: the existing hides at erb:2548-2562 must win, and `!(a && b)` has to be split). No `room_entered` show: the saved visibility restores him.

**nightshade_lobby**:
1. `ns_move` → `'lobby'`, delayMs 2500: walkIn.
2. `room_entered:main_lobby` with `ns_move === 'lobby'`: walkIn (backstop).
3. Five beat mappings on `room_entered:main_lobby`, each delayMs 4000, `whenPerceivable`, `ns_move === 'lobby' && !ko && !hostile && !fate_decided`, each with walkOut `{to:'cryptography_lab'}`:
   - (a) not named, not tipped, not looted: `{ns_move:'locker', nightshade_tipped_off:true, tipoff_source:'archive'}` (M7)
   - (b) not named, tipped, not looted: `{ns_move:'locker'}`
   - (c) not named, not tipped, looted: `{ns_move:'done', nightshade_tipped_off:true, tipoff_source:'archive'}`
   - (d) not named, tipped, looted: `{ns_move:'done'}`
   - (e) named (`mole_identified === true`): `{ns_move:'done'}` plus bark "I know the way."
   "Looted" means `locker_looted === true`, set by three ATHENA mappings on found_go_bag, found_architect_comms_local and found_deep_state_manual. With a looted locker there is nothing to clear, so he walks back to his bench (M5).
4. Three hide mappings on all_flags + named, copied from erb:2549-2562.

**ATHENA** (appended to her list; the bark plays before his walkOut, at delayMs 1500, `whenPerceivable`, `!athena_ko && !athena_hostile`, `ns_move === 'lobby'`):
- not named: "Agent, a planning-access account is reading your log for tonight. From this desk." This names the account class only. The audit's clock step separates Vector from Nightshade, so it gives nothing away (M9).
- named: "Agent Nightshade, your access is suspended. Please wait here for security."
- Edit erb:788 (route-log bark): add `globalVars.ns_move !== 'lobby'` so the two barks never stack (m3).
- Edit the tidy latch condition erb:766: replace `nightshade_tipped_off === true` with `ns_move === 'locker'`, add `clearout_met !== true`, and add `ns_move: 'done'` to its setGlobal. The tidy happens only while he is actually at the locker and the player is elsewhere, never while he waits in the lobby (M2). The loop's rooms stay as they are; break_room is not in it.
- Phase exits: `mole_identified` while `ns_move === 'locker'` → `ns_move: 'done'`; `nightshade_ko` and `nightshade_hostile` while `'locker'` → `'done'`, so HaX comes back.

**nightshade_clearout**:
1. `ns_move` → `'locker'`: walkIn. `room_entered:break_room` with `'locker'`: walkIn (backstop).
2. `room_entered:break_room` with `ns_move === 'locker' && !ko && !hostile && clearout_met !== true`, delayMs 800, `whenPerceivable`: opens person-chat `m08_nightshade_clearout` and sets `clearout_met: true`.
3. `conversation_closed:nightshade_clearout` with `clearout_outcome === ''`: `{ns_move:'done', clearout_outcome:'let', nightshade_tidied:true}`. Closing without choosing counts as letting him finish, plus walkOut to cryptography_lab.
4. The same with `clearout_outcome !== ''`: `{ns_move:'done'}` plus walkOut.
5. `ns_move` → `'done'` with `clearout_met !== true && !ko`: walkOut (the tidy latch or a phase exit fired).
6. Three hide mappings on all_flags + named.

**agent_0x99_person** (HaX at the break room, erb:2791): `ns_move` → `'locker'` sends a walkOut to cryptography_lab so the clear-out is a two-hander. A `room_entered:break_room` backstop covers a first load. `ns_move` → `'done'` with `!hax_ko && !hax_hostile`, delayMs 3000, gives a walkIn. The build checks her existing break-room mappings first and gates any that would fire in the `'locker'` phase.

**HaX's phone, `agent_0x99` list** (appended last): copy the hostile latch set/clear (erb:1038-1060) for `nightshade_lobby` and `nightshade_clearout` onto `nightshade_hostile`, plus the opener "Nightshade's coming for you." Copy the neutral and named KO texts (loop erb:1000-1015) for both ids (M3, m8). Condition edits: erb:1401 adds `globalVars.clearout_met !== true`, so HaX's text does not re-tell what the player saw (M8); erb:1392 adds the same.

### The clear-out (BE0: the cost on screen, both sides)

Ink `m08_nightshade_clearout.ink` (new), with one choice:

> *(Narration)* Nightshade has the holdall down from the top shelf of locker 0x47 and is moving the papers and cash into his coat.
> **Nightshade:** Agent. Personal things. I'll be a minute.
> + [Put it back, 0x47. (He'll know he's caught.)] sets `clearout_outcome = "stopped"`
>   **Nightshade:** As you like.
>   *(Narration)* He puts it all back in the holdall, zips it and shuts the locker. On the way out he types one line on his phone with his thumb.
> + [Say nothing. Let him finish. (The papers go with him.)] sets `clearout_outcome = "let"`, `nightshade_tidied = true`
>   *(Narration)* He takes the last of the papers, leaves the holdall unzipped on the shelf and walks past you with a nod, as if you'd done him a favour.

A keeps the evidence, but ENTROPY is warned (the phone line). B loses the passport and ticket, but he thinks the player is soft and warns no one. Neither choice dominates (M6). The go-bag object already swaps on `nightshade_tidied` (erb:3048-3070).

### Where the cost is named later

Confrontation (`nightshade_confrontation.ink`). These are new branches placed before the tidied branches (133-162):
- stopped: "You made me put the bag back. So I told my people I was burned before I reached the lab."
- let: "You stood there and let me empty that bag. I took it for nerves, so I warned nobody."
- tidied with `tipoff_source == "archive"` (no meeting): "ATHENA logs the archives door too. You read the audit, and I read your entry. So I emptied my go-bag and wiped the file off the stick."

Debrief (`closing_debrief.ink:227-229`). The tipped-off block becomes:
- stopped: **Netherton:** "You made him put the bag back, so we have his passport and his ticket. He also had time to warn ENTROPY that he was burned."
- let: **Netherton:** "You let him empty that bag in front of you. The passport's gone. ENTROPY doesn't know he's burned, though."
- else, if tipped off: the existing line ("And he knew we were coming…").
- Leash (triple-agent) disposition with stopped, about lines 237-242: **Netherton:** "And he warned ENTROPY from the break room tonight. Whatever he feeds us now, they'll have chosen." (PX note 1: this shows the leash's cost.)

Credits (scenario.json.erb):
- new, `clearout_outcome === 'stopped'`: "GO-BAG: Put back on the shelf. He sent one message on the way out."
- new, `clearout_outcome === 'let'`: "GO-BAG: Emptied in front of you. You let him."
- erb:273 becomes "GO-BAG: Emptied once he knew", with `clearout_outcome !== 'let'` added
- erb:275 becomes "THE USB STICK: Wiped once he knew. His thumbprint survived it."
- erb:292 becomes "NIGHTSHADE: Knocked down before the evidence was in."
- erb:293 becomes "NIGHTSHADE: Struck before the evidence was in, and left standing." (Both are now room-neutral because he can be hit in the lobby or the break room; m9.)

Both inks declare `clearout_outcome` and `clearout_met` as VARs so the globals sync.

## Spoken-line table

| # | Speaker | Old | New | TTS |
|---|---|---|---|---|
| 1 | ATHENA | none | "Agent, a planning-access account is reading your log for tonight. From this desk." | new, voice |
| 2 | ATHENA | none | "Agent Nightshade, your access is suspended. Please wait here for security." | new, voice |
| 3 | Nightshade | none | "I know the way." | new, voice |
| 4 | Narration | none | "Nightshade has the holdall down from the top shelf…into his coat." | text only |
| 5 | Nightshade | none | "Agent. Personal things. I'll be a minute." | new, voice |
| 6 | Choices A/B | none | as above | text only |
| 7 | Nightshade | none | "As you like." | new, voice |
| 8 | Narration A | none | "He puts it all back in the holdall…with his thumb." | text only |
| 9 | Narration B | none | "He takes the last of the papers…done him a favour." | text only |
| 10 | Nightshade (confrontation) | none | stopped line | new, voice |
| 11 | Nightshade (confrontation) | none | let line | new, voice |
| 12 | Nightshade (confrontation) | none | archive-tidied line | new, voice |
| 13 | Netherton (debrief) | none | stopped line | new, voice |
| 14 | Netherton (debrief) | none | let line | new, voice |
| 15 | Netherton (debrief) | none | leash + stopped line | new, voice |
| 16 | Nightshade (confrontation:116-124) | "You put me on the floor of my own lab. I've had worse from people I liked less." | "You put me on the floor before you had a case. I've had worse from people I liked less." | changed, re-voice |
| 17 | Nightshade (confrontation:116-124) | "You hit me in my own lab and walked away. I've been deciding ever since whether that was nerves or a message." | "You hit me and walked away. I've been deciding ever since whether that was nerves or a message." | changed, re-voice |
| 18 | HaX text | none | "Nightshade's coming for you." | text only |
| 19 | Credits | erb:273, 275, 292, 293, plus two new | as above | text only |

Counts: 12 new voiced lines, 2 changed voiced lines, 3 narration lines plus 2 choices and HaX/credits text that are not voiced. Each new or changed line goes through npc-dialog-review before TTS.

## C2. Probe slice (build first)

Use the test scenario `test_ns_move` (never a game row). Check:
1. The hand-over between records: no frame shows two Nightshades, and walkOut followed by walkIn on another record lines up.
2. The lab first loaded in the lobby phase and in the locker phase (the backstops).
3. `whenPerceivable` against the Mission Brief popup on reload: the beat waits.
4. A bark plus walkOut in one mapping, and ATHENA's bark ordered before his walk.
5. walkIn and walkOut visibility surviving a reload in each phase.
6. KO and hostile on the new records: the latch, HaX's texts, and the credits.
7. The lab entered after the suite move (M4): no copy at the bench.
If an item fails, it is noted as an engine item. None are expected.

## Build slices

1. C2 probe, committed.
2. Globals, ATHENA setter loop, lobby record and beats, erb:766 and :788 edits; check_mapping_index_drift.
3. Clear-out record, ink and HaX's walk; confrontation, debrief and credits edits; HaX phone list copies and erb:1392/:1401.
4. tools/run-ink-routes.sh, validator, JS and scenario tests (grep tests and goldens for the edited ids and text), then the live proof, then TTS.

## Live-proof checklist (real tap-to-walk talk, :3002)

1. Fast route: audit → lobby beat (a) → break room, choice A; debrief and credits show the stopped lines.
2. Same, choice B; the go-bag is emptied; debrief shows let.
3. Closing the clear-out chat without choosing counts as let.
4. Player skips the break room: the tidy latch fires elsewhere, the confrontation gives the archive line, and HaX's erb:1401 text appears.
5. A tip-off-first route (breach timer, VM flag route): beat (b).
6. Accusation in the lab: he walks out in view.
7. Phone naming after a Director KO: beat (e) and the named ATHENA bark.
8. Reload in each phase (lobby, locker, done).
9. Looted locker before the lobby: beat (c), back to his bench.
10. KO and hostile in the lobby and at the locker.
11. The lab after the suite move: empty bench.
12. The win path unchanged: suite open, confrontation, leash, debrief.

## Owner calls

None. BE0's requirement (cost on screen and named in the debrief per outcome) is built in above.

## Calls taken

- The setter is room-entry based and does not hang off the event itself, so every source is covered by one rule (B1).
- The lobby waits for the player (whenPerceivable) instead of running on a timer, so the beat is always seen.
- The Off-Duty witness bark is cut. It raced the chat and re-told the lobby beat (m6, m12).
- erb:1488 (the breach text) stays as it is. The old line 14 is dropped (m14).
- Old saves lose the tidy that triggered on tipped-off alone. This is acceptable because production is not deployed.
- PX note 2 (the last hub's only other option is the Architect question) is declined: it is not row 11.

## Rows not lifted

Every row other than 11 stays at its PX grade. Rows 3 and 5 were already regraded to 4.

## New features considered

| Feature | Use here |
|---|---|
| Office life | not added; the beat needs scripted walks, not needs |
| Physical security devices | not added |
| Threat that acts | used: walks, desk check, locker clear-out |

## Files and anchors

- scenarios/m08_the_mole/scenario.json.erb:
  - ATHENA `receptionist_ai` list (erb:708-794; tidy latch erb:763-769; route bark erb:786-791);
  - HaX `agent_0x99` list (erb:795-1518; latch erb:1038-1060; KO loop erb:1000-1015; erb:1392, :1401);
  - `agent_nightshade` (erb:2492-2583);
  - `agent_0x99_person` (erb:2791);
  - new `nightshade_lobby` and `nightshade_clearout`;
  - credits erb:272-275 and 292-293;
  - globals near erb:3411.
- ink: nightshade_confrontation.ink (116-124, 133-166), closing_debrief.ink (227-242), new m08_nightshade_clearout.ink.
- Citation for walk events: README_scenario_design.md:3162.
