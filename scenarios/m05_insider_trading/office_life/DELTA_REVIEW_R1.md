# m05 office-life delta plan: review R1

Reviewer: opus55 subagent, 16 Dec. Plan reviewed: `DELTA_PLAN.md` at 96b66e1843. Sources read at the same head. Tags: B blocker, M major, m minor. Line refs `S:` are `scenarios/m05_insider_trading/scenario.json.erb`, `P:` are `DELTA_PLAN.md`.

## Findings

### Settled at source: ink VAR sync for `qdc_staff_upset`

Works. `syncGlobalVariablesToStory` (`public/break_escape/js/systems/npc-conversation-state.js:503` to `:521`) writes every scenario-declared global into a story that declares a VAR of the same name; person-chat runs it twice before the first Continue and re-navigates a restored story to its current knot so conditions re-evaluate (`person-chat-minigame.js:636` to `:674`). Niamh's ink already reads a synced scenario global the same way (`owen_knows_cover`, `m05_npc_niamh_doherty.ink:21`). m03 Zainab uses the same pattern for `wh_staff_upset` (`m03_npc_zainab_hussain.ink:5`, `:19`).

### Settled at source: V8 after the five HaX mappings

Scratch copy of the scenario with the five mappings appended and the global declared, validated outside the worktree: V8 line unchanged, "heard_ globals 4/8; office-life onceOnly mappings 3/10; small keys 7/64". `npc_attacked` is in `OFFICE_LIFE_EVENT_EXCLUSIONS` (`scripts/validate_office_life.rb:65`) and `global_variable_changed` is not an office-life prefix, so none of the five counts. The same run adds one objective wiring warning: HaX has two onceOnly mappings on `global_variable_changed:qdc_staff_upset` (indices 112 and 128) that can pass together. That is intended (both should fire).

### F1 (M) Upset openings: the ink shape loops or ends the story. `P:235` to `P:237`; `m05_npc_thandiwe_moyo.ink:8` to `:9`, `:33` to `:37`

The m05 ambient inks never reach DONE or END (header comment, lesson 21): `goodbye` sets `hub_quiet`, exits and diverts back to `choices`. The plan says the upset line is followed by `#exit_conversation` and says nothing after it. If the builder copies the goodbye shape (`-> choices`), `choices` finds `qdc_staff_upset` still true and plays the line again, without end. If the builder copies m03 Zainab (`-> DONE`), m05's "never reaches DONE" structure is broken (m03 has a root divert to restart from; m05's inks do not). Fix: give the exact shape, guarded by `hub_quiet` so the divert back is silent: `{qdc_staff_upset and not hub_quiet: -> upset}` as the first line of `choices`, and an `upset` knot that says the line, sets `hub_quiet = true`, exits and diverts to `choices`. For Niamh the guard goes above her multi-branch block.

### F2 (m) Validator warning count. `P:262`

Expected warnings on the build are 59: the base's 57, the HaX wiring warning above, and V4 on Owen. The plan says "plus any wiring warning"; give the number.

### F3 (M) A struck NPC stays hostile, so its talk never opens again. `P:281` to `P:283`; `public/break_escape/js/systems/player-combat.js:61` to `:73`, `interactions.js:992`, `:2545`

A punch turns a calm NPC hostile and nothing in the engine calms it again except a Restart after the player's knock-out (`npc-hostile.js:257` to `:268`) or influence recovery (`npc-game-bridge.js:984`). A talk tap on a hostile NPC gives the "She's past talking." toast (`combat-input.js:50` to `:58`). So:
- R5 (b) "her talk still opens later" for a struck Lisa is false on the base and after the plan; the check would fail and send the builder after a non-bug.
- R6 (a) "hit her: her upset line plays on talk" for Bernadette cannot pass: a struck NPC's own upset line is unreachable. The upset lines are heard from the staff who were not hit (Thandiwe after Niamh, Bernadette after any earlier break-room hit).
The leashes do not change this (base NPCs stay hostile too), so no route closes that was open. The plan should say who can hear each upset line, and the checks should test the unhit partner, plus a "past talking" toast on the struck one.

### F4 (M) `disableAttacks` is a scenario-level switch, not an NPC field. `P:213`, `P:251`; `player-combat.js:17` to `:24`, `npc-hostile.js:563` to `:570`

`attacksDisabled()` reads `window.gameScenario.disableAttacks`; on an NPC record it does nothing. Set top-level, it would turn off punching for the whole mission (and the Torres fight). The per-NPC field is `koImmune: true`: punches pass over the NPC without turning it hostile or emitting `npc_attacked`, and it cannot be knocked out (`player-combat.js:828`). Fix: the torres_seen fallback is `"koImmune": true` on `torres_seen`; field list updated.

### F5 (m) torres_seen probe: a knock-out is also a failure. `P:185`, `P:255`; `S:1986` to `:2024`

`torres_seen` has no `globalVarOnKO` and no fight of its own. If the probe can knock him out mid-walk, the corridor holds an unconscious Torres while the real one waits in the data centre. The probe's failure criteria should include "can be knocked out", which takes the same `koImmune` fallback.

### F6 (m) Bernadette's upset line assumes she saw the trouble. `P:209`

She appears only when the player enters the server room, so the trouble she reacts to always came before she arrived (she cannot hear her own line: F3). "Keep your hands to yourself. I'll do the bins later." reads as if she was struck. Use a line that says she heard about it: "I heard what went on in here earlier. Keep away from me."

### F7 (m) Niamh's upset line echoes m03. `P:208`

"Don't come near me. I mean it." is close to m03 Zainab's "Stay away from me. I mean it." A player who has just finished m03 hears a repeat. Use "Don't come near me. I'm not joking."

### F8 (m) V6 base count unverified. `P:238`; `office_life/v6_office_lines_base.txt`

The base file reports 0 office-life clips, which cannot be right with 21 pool lines and four exchanges on the base. "Base count plus 3" has no trustworthy base. The builder re-runs `app:break_escape:tts:office_lines` for m05 on the base before slice C and records the number.

### Noted, no change

- Owen's mug `offWhen: qdc_staff_struck` also turns off when Patricia or Halloran is struck, which he does not see. Harmless (he cannot be seen drinking from it once the player has caused trouble anyway) and simpler than a per-NPC global.
- A struck but not knocked-out Owen, Patricia or Lisa stays hostile and cannot be talked to until a Restart. That is the base behaviour and the leash does not change it.
- KO and double-count: `npc_attacked` fires once per NPC on the first punch, before any `npc_ko`; the text mapping is onceOnly; credits never print a bare heading. Pass.
- Leashes, room tone keys (`kitchen`, `quiet_office`, `server` exist in `room-tones.json`), pool gates (`npc-needs.js:350` to `:384`), new mappings last, credits conditions: pass.

## Counts and outcome

0 B, 3 M (F1, F3, F4), 5 m (F2, F5, F6, F7, F8).

| Finding | Outcome |
|---|---|
| F1 | Fixed: 6.2 gives the exact ink shape |
| F2 | Fixed: 10.1 states 59 warnings |
| F3 | Fixed: 6.2 says who hears each line; R5 (b) and R6 (a) test the unhit partner and the "past talking" toast |
| F4 | Fixed: 4.3 and 8 use `koImmune` |
| F5 | Fixed: 4.3 and R6 (b) count a knock-out as a failure |
| F6 | Fixed: Bernadette's line reworded |
| F7 | Fixed: Niamh's line reworded |
| F8 | Fixed: 10.1 asks for a fresh base V6 run |
