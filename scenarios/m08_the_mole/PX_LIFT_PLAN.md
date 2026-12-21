# m08 The Mole: player-experience lift plan

## Header

- Mission: m08 The Mole. Worktree `.claude/worktrees/mi3`, branch `design/mi3-m08-px-lift`, base commit read: `71fd574e35`. erb = `scenarios/m08_the_mole/scenario.json.erb`.
- Current rows: 4,4,3,4,4,4,4,4,4,4,3,4. Row 5 was re-scored to 4 on the m11 live leg (tmp/handover/px/LIFT_LIST.md:205). Open counts 0/0/0/0.
- **Target: row 11 (3).** Row 3 is held on the m8 leash live check (PX_REVIEW_R6.md:62-66), which PX is running. This plan claims nothing for row 3 unless that check fails (see "Rows not lifted").

| Row | Score | Cause |
|---|---|---|
| 11 Antagonist acts | 3 | "Acts are reported or read, not seen" (PX_REVIEW_R3:21). Nightshade's only act, the locker tidy, latches on the player's next room entry outside the lab and the break room (erb:746-769, on ATHENA `receptionist_ai`). The player learns of it from a HaX text (erb:1399-1403) and the emptied-locker variants. The tell is spoken (ATHENA erb:786-791, lab bark erb:2575-2580), not acted. On the fast route (audit plus HaX's timeline, no breach, no locker) no tip-off fires at all, so that route has no act (PX_REVIEW_R2:27). |

Facts the plan rests on: Netherton refuses a name without `found_badge_audit` (ink/m08_director_netherton.ink:297-301). The audit is read in `security_archives`, whose only door leads north to the ops floor (erb:2426). The director's office opens only off the lobby (erb:1737, lobby connections erb:639-643). So every naming route reads the audit and then crosses `main_lobby` on the way to Netherton. The archives password is on a post-it in the break room only (erb:58), so every such route has also met the break room.

## Changes

### C1. Nightshade moves on the audit: seen in the lobby on every naming route, met at his locker by a player who follows (M, no engine work expected; probe first)

**Row lifted.** 11. On every naming route the player watches Nightshade act in the room they are in. He is at ATHENA's desk checking who read the archive tonight, and he walks off west towards his locker. A player who follows meets him mid clear-out and can stop him. A player who goes on to Netherton finds the locker emptied later, and HaX does not have to tell them, because they saw him go.

**Phase global.** One string global, `ns_move`, holds the state so that a reload rebuilds it (no `delayMs` clock, no saved patrol). The values are: `""` (nothing yet), `lobby` (at ATHENA's desk), `locker` (in the break room clearing), `done` (back at his bench). Every record re-applies its own visibility on `room_entered` from `ns_move`, so a record whose room loads late still shows the right state (README_scenario_design.md:3196-3219).

**Triggers.**
- **Audit (every naming route).** `global_variable_changed:found_badge_audit` sets `ns_move = "lobby"`, guarded on `!nightshade_ko && !mole_identified && !fate_decided`, and only if `ns_move` is still `""`. The mapping is appended to ATHENA's list.
- **Tip-off (existing sources, erb:1205-1353)**, if it comes before the audit. `global_variable_changed:nightshade_tipped_off` sets `ns_move = "locker"`, with the same guards and only if `ns_move` is `""`. If the player is in the lab when this happens (for example after an accusation), the walk fires on `conversation_closed:agent_nightshade`, so he leaves after the chat and not during it. His line "I'll be here when you come back. I've nowhere else to be." (suspect_nightshade.ink:125) stays. Watching him walk out straight after saying it is the act.

**Records (each with its own mappings, appended at the end of its own list).**
- `agent_nightshade` (lab): hidden while `ns_move` is `lobby` or `locker`. When the change happens with the player in the lab, he uses `walkOut` (west door, `timeoutMs`). Otherwise `setVisible:false` is applied on `room_entered:cryptography_lab`. He shows again when `ns_move` is `done`.
- New `nightshade_lobby` (main_lobby, by ATHENA's desk; the lobby is the start room, so its mappings register at once). Visible while `ns_move == "lobby"`. On `room_entered:main_lobby` while `lobby`, ATHENA barks line 1 (`delayMs` about 1500). He then uses `walkOut` west into the lab door, which sets `ns_move = "locker"`. If the locker is already tidied or looted, the mapping sets `done` instead. He waits at the desk until the player enters the lobby. That costs nothing, and it means the act cannot be missed.
- New `nightshade_clearout` (break_room, at locker 0x47). Visible while `ns_move == "locker"`. When the player enters the break room in that phase, `clearout_met` is set and the chat opens on him (`conversationMode` as the suite, closable). Closing it without choosing counts as outcome B.
- `agent_0x99_person` (HaX in person, break room): hidden while `ns_move == "locker"` (she is out on a coffee run), shown otherwise. Her phone text "…not by you" (erb:1399-1403) stays true, and she does not watch the act happen.
- `background_agent` (Off-Duty Agent, break room): one `whenInView` bark, line 11, `onceOnly`, while `ns_move == "locker"`. He is the witness, so HaX stays out of it.
- All three Nightshade records carry `globalVarOnKO: "nightshade_ko"` and the same `behavior`. The KO text, hostile latch and fight opener for `nightshade_lobby` and `nightshade_clearout` are appended last, copying the `agent_nightshade` entries (erb:995-1060). The ERB loops there are not edited. The credits line "Struck in his lab" (erb:293) gets a room-neutral variant: "Struck down mid-shift."

**The tidy keeps its old clock.** The room-entry latch (erb:746-769) is unchanged except for one guard, `globalVars.clearout_met !== true`, and one extra trigger: `ns_move == "locker"` counts as tipped off. So if the player does not follow him, the tidy completes on their next entry to any room other than the lab or the break room (on the fast route that is usually the director's office). The same mapping sets `ns_move = "done"`. A reload keeps `ns_move`, so the latch still finishes the tidy. Its guards stay as they are (nothing taken from the locker, he is not down, not named, fate not decided): a looted locker is never tidied.

**Outcomes at the locker.**
- A, "make him put it back": sets `clearout_stopped`. The locker stays as it is (not tidied, still locked). The player opens it by the routes that exist now: his key, already handed over (`gave_locker_key`, suspect_nightshade.ink:108-114), or picks. He walks out and `ns_move` becomes `done`. No unlock action is used, because the server refuses NPC object unlocks (game.rb:6283, :6622).
- B, "let him finish": sets `nightshade_tidied`. The existing emptied variants apply (bag on the top shelf, unzipped and empty, erb:3058-3068). He walks out and `ns_move` becomes `done`.
- Looted (the player emptied the locker first): a short knot with no choice, lines 9-10. Then `done`.
- Naming while `ns_move` is `lobby` or `locker`: `mole_identified` sets `ns_move = "done"` on ATHENA's list. The two extra records hide on their own `mole_identified` mappings, and the suite record takes over as it does now.
- Tip-off before the interview (for example an early break-room pick in view of the witness): `nightshade_tipped_off` sets `locker` as above. The interview is not required.

**What the player sees.**
- *Fast route (password post-it, audit, HaX's timeline, Netherton):* they read the audit in the archives and walk north and west. In the lobby, ATHENA reads him the night's archive count, and Nightshade turns and walks into the lab. The player goes north to Netherton. The tidy latches on entry to the director's office. If they look in the locker later, it is emptied, and they saw him leave to do it.
- *Thorough (VM in the server room, breach clock):* if the tip-off comes first, he walks out of the lab and is at the locker. A player who follows has the chat. Otherwise the audit gives the lobby beat as above.
- *Follower:* the lobby beat, then the empty bench in the lab, then the break room: HaX is out, the Off-Duty Agent says line 11, and Nightshade is at 0x47 emptying the bag. The player chooses A or B.
- *Rough:* punching any Nightshade record goes through the same KO wiring.

**Friction.** None is added on the fast route: the lobby beat plays while the player is walking through. A follower takes one extra walk and has one two-option chat. The deduction is left intact. The lobby beat comes after the player holds the audit that already decides who. The naming gate is unchanged (audit, clock, row confirmation).

**Files and anchors.** erb `receptionist_ai` list (ATHENA, ends after erb:791): append the phase mappings, and add the guard and trigger to erb:746-769 (a condition edit, so no index moves). erb `main_lobby` npcs: new `nightshade_lobby`. erb `cryptography_lab` `agent_nightshade` (mappings end about erb:2580): append. erb `break_room` (erb:2788+): new `nightshade_clearout`, plus appended mappings on `agent_0x99_person` and `background_agent`. erb globals (about erb:3400): `ns_move`, `clearout_met`, `clearout_stopped`. erb credits (erb:267-293): the GO-BAG variant and the room-neutral KO line. erb:1488: HaX text 14. New ink `ink/m08_nightshade_clearout.ink` (knots `start`, `stop_him`, `let_him`, `looted`). `ink/m08_nightshade_confrontation.ink`: a `clearout_stopped` branch ahead of the `accused_nightshade` fallback at :161. STORY_FACTS: the order of play and the "who learns" sections.

**Spoken lines (13 new, 1 changed; voiced unless marked).**
1. ATHENA (lobby bark): "Archive terminal reads for tonight, Agent Nightshade: one."
2. Narration (clearout start): "Nightshade has the holdall down from the top shelf of locker 0x47 and is emptying it into his coat pockets."
3. Nightshade: "Agent. Personal things. I'll be a minute."
4. Choice (not voiced): "[Put the bag back, 0x47. (Out loud. The off-duty agent is watching.)]"
5. Choice (not voiced): "[Say nothing. Let him finish.]"
6. Nightshade (stop_him): "As you like."
7. Narration (stop_him): "He zips the holdall shut, puts it back on the shelf and walks back to the lab."
8. Narration (let_him): "He empties the last of it, leaves the holdall unzipped on the shelf and walks past you."
9. Narration (looted): "Nightshade is at locker 0x47, holding the holdall you already emptied."
10. Nightshade (looted): "You've been thorough."
11. Off-Duty Agent (bark): "He's taking stuff out of his locker. In a hurry."
12. Nightshade (confrontation, `clearout_stopped`): "You made me put the bag back. After that I stopped pretending."
13. Credits (text, not voiced): "GO-BAG: You made him put it back."
14. Changed HaX phone text (not voiced), erb:1488: "That's the four minutes. He'll have read your route by now." becomes "That's the four minutes. He'll have read your route by now, and he'll be moving."

Lines 1-12 go through npc-dialog-review before voicing. Line 1 is about the archive and his act, so it does not re-tell ATHENA's route bark (erb:786-791), which is about the server room.

### C2. Probe slice (S, first)

A test scenario `scenarios/test_ns_move` with three rooms (lobby, lab, break room), one string phase global and a key-locked locker. It proves, in this order:
1. A phase set while a room has never been loaded, then shown correctly on first entry by `room_entered` re-application. A hidden record in an unvisited room registers its mappings only on load.
2. `walkOut` with `timeoutMs` on a record whose own mapping sets the next phase. This includes `walkOut` fired from `conversation_closed`.
3. A reload in each phase: the visibility rebuilds from the global, and the room-entry latch still completes the tidy.
4. A KO on the second and third records sets the shared `globalVarOnKO` and hides the others.
5. A `whenInView` bark on a needs NPC (the Off-Duty Agent) fires once, and needs are not broken.
After every mapping append, run `check_mapping_index_drift`. If any of steps 1-4 needs engine work, it goes back to BE0 as an owner call before slice 2.

## Build slices

1. **Probe (C2).** The test scenario, node tests (plain node; add any new engine import to the harness copy lists), and a short live proof of the five items.
2. **Scenario wiring (C1, erb).** New records, `ns_move` and its mappings (each appended last on its own list), the guard and trigger on the latch, the HaX hide and show, the witness bark, the KO and hostile copies, globals, the credits lines, and HaX text 14. Checks: validator (V2 "story NPC leaving room" is expected and intended), `check_mapping_index_drift`, the office-life validator (V3: no `npc_arrived` on a needs NPC), and m08's own dungeon graph only.
3. **Ink (C1).** `m08_nightshade_clearout.ink` and the confrontation branch. Checks: compile, `tools/run-ink-routes.sh` (new routes: fast, follower A, follower B, looted, KO at the locker, KO in the lobby, naming while `ns_move` is `lobby`), and a grep of tests and goldens for edited ids and the erb:1488 text.
4. **Docs and voicing.** STORY_FACTS; npc-dialog-review on lines 1-12; TTS; the stored TTS room-order test.

## Live-proof checklist

Real tap-to-walk talks from the front. Seed VM flags where a route needs them (proofs never edit a game row). Paste PROOF_BRIEF_RULES into the brief. Rewind timers with `_timerStartTimes`, and keep main's 60 Hz feel.
1. Fast route: post-it, audit, then the lobby. ATHENA says line 1 and Nightshade walks into the lab on screen. Go north to Netherton: the tidy latches, and the locker later reads emptied. Name him and reach the credits.
2. Follower: after the lobby beat, the lab bench is empty and HaX is out of the break room. The Off-Duty Agent says line 11 once. The chat opens at 0x47. Choose A: the locker is still locked, holds its full contents and opens by key or pick. HaX is back on the next entry. Confrontation line 12 and credits line 13 show.
3. Same, choose B: the bag reads unzipped and empty, and the line 12 branch does not show.
4. Tip-off first (accuse him after the audit lead): he walks out after the chat closes, not during it.
5. Reload while `ns_move` is `lobby`, and again while it is `locker`: no second Nightshade, the right records show, and the tidy still completes on a room entry.
6. Looted locker, then the audit: lines 9-10 at the locker and no tidy.
7. KO him in the lobby, and in a second run at the locker: `nightshade_ko` is set, the other records are hidden, the KO text fires, and the credits read the room-neutral line.
8. Both main routes (fast and thorough) to the credits.

## Owner calls

None. Every change is a scenario, ink or story call (m08 is m04 onward), with no new art, engine work or money. If the probe finds that a step needs engine work, it goes to BE0 as an owner call before the build.

## Calls taken (logged)

- **Trigger on `found_badge_audit`, act shown in the lobby.** Taken because it is the one beat every naming route passes (Netherton refuses a name without it), and the lobby lies on every path from the archives to his office. The tip-off trigger stays for players who rouse him earlier.
- **He waits at ATHENA's desk until the player arrives.** Taken so the act cannot be missed. It costs nothing in time, and the only way to see the wait is to avoid the lobby, which the fast route cannot do.
- **The tidy keeps the existing room-entry clock.** It survives a reload, and it matches what happens today when the player does not follow.
- **Outcome A does not unlock the locker.** The server refuses NPC object unlocks, and the player already has the key or picks.
- **HaX steps out during the clear-out.** This keeps her "not by you" text true and leaves the witness role to the Off-Duty Agent.
- **His "I'll be here when you come back" line stays.** He walks out once the chat closes, so the player sees the line broken.
- **The lobby beat hints at him only after the audit.** The audit already decides who, so no deduction is taken from the player.
- **M8-4 (Tomb Gamma) stays held.** This plan does not touch lock_in or gamma_asked.

## Rows not lifted by this plan

- Row 3 is not claimed. The choice at the locker is a real player action with a visible result (the locker contents, the confrontation line and the credits line). Its two options are not balanced in cost, so row 3 rests on PX's leash check. If that check fails, row 3 needs its own plan.
- Row 5 is already 4. Rows 1, 2, 4, 6-10 and C are not targeted.

## New features considered

Source: `tmp/handover/missions/NEW_FEATURES_DIGEST.md` (21 Dec). Its line refs may be a few off. Features it lists as unverified (A18-A24, N12-N16) are not relied on here.

| Family | m08 already uses | Could use, and rows | Chosen |
|---|---|---|---|
| Office life | Relief watch with needs, chatter and once-only exchanges; Junior Analyst; Off-Duty Agent as locker witness; HaX in person in the break room | Witness barks on the clear-out (row 11); a coffee-run window to beat him to the locker (row 3) | The Off-Duty Agent's one witness bark (C1 line 11), with HaX in person out on a coffee run during the clear-out. A coffee-run window for the player would add a second timer to the same race. Left out. Nightshade is a plot-located story NPC with no needs, so `patrolOverride` on him is allowed (the skill forbids it only for needs NPCs). Validator V2 "story NPC leaving room" is expected as a warning and is intended. |
| Physical security devices | RFID clone at the server-room reader (A3), badge printer PIN, lockpicks, PIN safe, suite keypad, key locker | Gated doors (A12); capture proof (A16) and item plants (A17: keylogger, rogue USB); network jack (N1); ops log reader (A24) | None. **Gates:** no m01-m10 mission uses one, and no m08 door has a tailgating beat. A gate would add a door rule but no antagonist act, so row 11 stays where it is. **Plants:** a grep of m01-m07 `scenario.json.erb` for keylogger, `rogueDevice`, `captureProof`, `networkJack` and `gate` finds nothing. The one `requiresItem` (m02 erb:4177) is the field kit, not a plant. Plants are proven only in `lab_physical_pentest`, so requiring them in m08 would break the cumulative kit. They are player acts, which serve row 4, not the mole's acts. **Ops log:** `logSources` is allowed only in `test_ops_*` / `demo_ops_*`, the read side is unverified, and the server writes rows only for player actions. The schema has no action that wipes a row. A mole who wipes the log is therefore engine and validator work for little gain over C1, which already shows the mole acting. |
| Threat that acts | The tell (ATHENA bark, lab bark), the HaX clock texts, the unseen tidy | The mole walks, clears and is met in the room (row 11); `revoke_card` on the player's clone (rows 4, 11); `lock_screen` on a terminal (row 11) | C1: Nightshade moves on the audit, seen in the lobby on every naming route and met at his locker by a player who follows. It uses walk and visibility machinery, probed first in C2. **Card revocation**, reconsidered: the action exists (`revoke_card`, which adds to `revoked_card_ids`), and revoked cards and clones open nothing. Revoking the clone on tip-off would lock the player out of the server room, where the VM flags are relayed. The tip-off usually fires during the VM work, so this would block required flags. Revoking only after the flags are in would be seen by few players and adds nothing C1 does not already do. Rejected. **Screen lock:** his desk already reads as session-locked, so `lock_screen` would change nothing the player can see. Rejected. |
