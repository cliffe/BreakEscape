# Test Scenarios for Grid-Based Room Layout System

This directory contains test scenarios designed to validate and demonstrate the new grid-based room layout system.

## Grid Unit System Overview

- **Base Grid Unit (GU)**: 5 tiles wide × 4 tiles tall (160px × 128px)
- **Tile Size**: 32px × 32px
- **Valid Room Widths**: Multiples of 5 tiles (5, 10, 15, 20, 25...)
- **Valid Room Heights**: Formula `2 + (N × 4)` where N ≥ 1
  - Valid: 6, 10, 14, 18, 22, 26...
  - Invalid: 7, 8, 9, 11, 12, 13...

## Room Size Examples

| Type | Size (GU) | Tiles (W×H) | Pixels (W×H) | File |
|------|-----------|-------------|--------------|------|
| Closet | 1×1 | 5×6 | 160×192 | small_room_1x1gu.json ✓ |
| Wide Hall | 2×1 | 10×6 | 320×192 | hall_1x2gu.json ✓ |
| Standard | 2×2 | 10×10 | 320×320 | room_office2.json, room_ceo2.json, etc. ✓ |
| Tall Hall | 1×2 | 5×10 | 160×320 | (to be created) |
| Very Wide Hall | 4×1 | 20×6 | 640×192 | (to be created) |

## Test Scenarios

### 1. test_vertical_layout.json
**Purpose**: Test traditional vertical stacking with north/south connections

**Layout**:
```
    [CEO Office]
         ↑
 [Office1][Office2]
     ↑       ↑
   [Reception]
```

**Tests**:
- Single north connection (Reception → Offices)
- Multiple north connections (Offices → CEO)
- Door alignment between 2x2 GU rooms
- Grid-based positioning
- Deterministic door placement (alternating corners)

**Rooms Used**: All 2×2 GU (room_reception2, room_office2, room_ceo2)

---

### 2. test_horizontal_layout.json
**Purpose**: Test east/west connections and four-direction navigation

**Layout**:
```
[Storage] ← [Office] → [Servers]
               ↑
          [Reception]
```

**Tests**:
- East/West connections
- Single door placement on east/west edges
- Four-direction connection support
- Side door alignment
- Mixed direction connections in one room

**Rooms Used**: All 2×2 GU

---

### 3. test_complex_multidirection.json
**Purpose**: Test complex layouts using all four directions

**Layout**:
```
   [Storage]    [CEO]
       ↑          ↑
   [Office1] ← [Office2] → [Servers]
                  ↑
             [Reception]
```

**Tests**:
- All four directions in use
- Central hub room with 4 connections
- Complex navigation requiring backtracking
- Door alignment in all directions
- Grid-based positioning for complex layouts

**Rooms Used**: All 2×2 GU

---

### 4. test_multiple_connections.json
**Purpose**: Test multiple room connections in the same direction

**Layout**:
```
   [Server1][Server2][Server3]
        ↑       ↑       ↑
      [---- Hub ----]
             ↑
        [Reception]
```

**Tests**:
- Multiple connections in one direction (Hub has 3 north connections)
- Door spacing across room width
- Alignment of multiple doors
- Array-based connection syntax
- Asymmetric connection handling (hub: 3 north doors, each server: 1 south door)

**Rooms Used**: All 2×2 GU

---

### 5. test_mixed_room_sizes.json
**Purpose**: Test different room sizes and door alignment between them

**Layout**:
```
  [Closet-1×1] [CEO-2×2]
         ↑        ↑
   [Wide Hall-2×1]
         ↑
  [Reception-2×2]
```

**Tests**:
- Different room sizes in same scenario (1×1, 2×1, 2×2 GU)
- Door alignment between different-sized rooms
- Centering of smaller rooms on larger rooms
- Horizontal hallway connector (2×1 GU)
- Grid-based positioning with varied dimensions

**Rooms Used**:
- small_room_1x1gu.json (1×1 GU closet - 5×6 tiles)
- hall_1x2gu.json (2×1 GU wide hallway - 10×6 tiles)
- room_reception2.json (2×2 GU)
- room_ceo2.json (2×2 GU)

**Note**: This scenario now uses actual variable-sized rooms from the new grid system!

---

## How to Test

1. **Load a test scenario** in the game
2. **Check the console** for positioning and validation logs:
   - Room positions (grid coordinates)
   - Door placement calculations
   - Overlap detection results
3. **Verify visually**:
   - Rooms align properly on grid boundaries
   - Doors connect rooms correctly
   - No visual gaps or overlaps
   - Player can navigate through all doors
4. **Check door alignment**:
   - Doors should align perfectly between connecting rooms
   - Multiple doors should be evenly spaced
   - East/West doors should be on room edges

## Expected Console Output

When loading a test scenario, you should see:
```
=== Room Positioning Algorithm ===
Room reception: 10×10 tiles (2×2 grid units)
Room office1: 10×10 tiles (2×2 grid units)
...
Starting room: reception at (0, 0)

Processing: reception at (0, 0)
  north: office1, office2
    office1 positioned at (-160, -256)
    office2 positioned at (160, -256)
...

=== Validating Room Positions ===
✅ No overlaps detected

=== Final Room Positions ===
reception: (0, 0) [320×320px]
office1: (-160, -256) [320×320px]
...
```

## Validation Checks

Each test scenario should pass these checks:
- [ ] All rooms load without errors
- [ ] No room overlap warnings
- [ ] All doors align correctly (verified in console)
- [ ] Player can navigate through all connections
- [ ] Rooms appear visually aligned to grid
- [ ] Multiple doors are evenly spaced
- [ ] Door sprites face the correct direction

## Creating Additional Room Files

To fully test the mixed room sizes scenario, create these room files in Tiled:

### small_room_1x1gu.json (1×1 GU Closet)
- Dimensions: 5 tiles wide × 6 tiles tall
- Layers: walls, room, doors
- Use closet/storage tileset
- Place door markers in appropriate positions

### hall_1x2gu.json (1×2 GU Hallway)
- Dimensions: 5 tiles wide × 10 tiles tall
- Layers: walls, room, doors
- Use hallway tileset
- Suitable for vertical corridors

## Troubleshooting

**Doors don't align**:
- Check room dimensions follow the formula (2 + 4N for height)
- Verify rooms are positioned on grid boundaries
- Check console for positioning logs

**Rooms overlap**:
- Check connection definitions (ensure no circular dependencies)
- Verify room dimensions are valid
- Check validation output in console

**Can't navigate through doors**:
- Verify door collision is set up correctly
- Check that both rooms reference each other in connections
- Ensure lockType/requires properties are correct if doors are locked

## Future Enhancements

Additional test scenarios to create:
- [ ] Wide hallway connector (4×1 GU)
- [ ] Maximum connections (testing limits)
- [ ] East/West multiple connections (stacked vertically)
- [ ] Mixed size complex layout (all sizes together)
- [ ] Edge cases (single-tile-wide rooms, very tall rooms)

## test_phone_calls (phone calls track, slice A2b onwards)

Engine trial for incoming calls that ring. One office, levers that ring each caller, and a person NPC for the opening briefing and the debrief a call hands over to. Compile its ink with `scripts/compile-ink.sh test_phone_calls`. Start it with `--set skip_timed=false` to hear the timed caller; the opening briefing plays first and `caller_basic` rings 3 s after it closes.

| Contact | Shows |
|---|---|
| `caller_basic` | `ring` written without `voiced`; ink reads `call_answer_seconds` (fast and slow answer through the "rings again" lever), End, story end |
| `caller_patient` | `ring: { untilAnswered: true }`: no timeout, a nudge every 10 s; declined, it leaves a callback (A6) |
| `caller_decline` | Decline and timeout events set `declined_seen` and `missed_seen`; the missed call leaves a callback: the header "Call back" and the missed row's button connect to the same knot, whose `call_is_callback` line plays (A6) |
| `caller_voicemail`, `caller_terminal` | `ring` with `onMissed: "voicemail"` (the first withheld, the second in the terminal look): a declined or missed call runs `ring_vm` silently into the thread, its `voice:` lines play on tap, and the VAR it sets is read by the home knot on the next open (A6). Fire `ring_voicemail` and `ring_terminal` |
| `caller_debrief` | the call's choice sets `debrief_go`, a hand-off line, `#exit_conversation`; the person-chat debrief opens straight after |
| `caller_queue`, `caller_queue_b` | two callers on one lever: the second rings after the first ends |
| `caller_replace` | two ring mappings, only the newer knot rings |
| `caller_once` | `lever_once` (`ring_once`): a onceOnly ring mapping and a repeatable one on the same event. The onceOnly call is never replaced (row 4): it rings first, and the second call rings after it ends, answered or missed |
| `timed_caller` | `timedConversation` with `ring` |
| `legacy_voiced` | a voiced mapping call with no `ring`: opens at once, as before |
| `legacy_voiced` (second mapping) | set `globalVars.legacy_on`, hold a call over the keypad, complete the keypad: a `minigame_completed` mapping opens this call first while the held call waits (row 15) |
| `texter` | plain texts |
| `caller_hold` | `ring_hold` (lever, 8 s delay): rings over a keypad, lockpick, container, PC desktop or popup; Answer puts it on hold, closing the minigame opens it (rows 12 to 18) |
| `caller_forced` | `disableClose`: no Decline, auto-answers after 6 s, a hit closes it and it rings back after 4 s without a hit (rows 22, 26) |
| `caller_popup` | `ring_popup` (lever, 8 s delay): rings over the CyberChef or lab-sheet popup, which goes aside while the call runs and comes back after it (row 11) |
| `caller_thread` | `ring_thread` (lever, 8 s delay): rings while the player's phone is open on its own thread, on another contact's thread, or on the contact list (the call shows as a panel inside the phone; Answer closes the phone with no `conversation_closed` for the open thread and it reopens on the same screen after the call). `desk_line` and the `desk_phone` object: a desk phone open at the time shows the banner and a hold instead (rows 10, 12). End pressed while the call's choices show reopens the thread on its home knot |
| `desk_contact` | A5, `call` list: a header "Call" button (`desk_call`) and a `button: false` entry (`extract_call`) placed by the hub choice "I'm done here. Close the file." (`#place_call:extract_call`, then `-> DONE`; the call's "Yes, close it." carries `#ending_check`). Ink-local visit counts carry over a second call. `lever_ring_desk` rings `desk_call` 8 s later: ring it, press Call before answering, and the ring is dropped when the call connects (row 31) |
| `away_contact`, `hidden_contact` | A5, `call` with `when: globalVars.away_back`: Away shows the button and rings out ("No answer" row) until `lever_back` sets the global, then connects; Hidden has no button until then |
| `caller_debrief` (placed) | A5: also has a `call` entry on `ring_call` (`button: false`); the hub choice "I'm ready. Ring the debrief line." places it with `#place_call:ring_call`; the rest is as above |
| `guard`, `brute` | a patrolling guard whose `player_in_view` challenge is dropped during a call (set `guard_off` to switch it off); a hostile NPC (`npcHostileSystem.setNPCHostile('brute', true)`) for a real hit |

Objects: `keypad_safe` (PIN 1234), `pick_case` (lockpick), `open_case` (container with a note), `terminal_pc` (PC desktop with a file), `cyberchef_ws` and `lab_ws` (popups; the lab sheet is a real long page so its scroll position can be checked). Live routes: `tools/phone_calls/routes/a2c_live.sh` (`PC_PORT=<your port>`; hold, banners, popup, forced, v14 to v18, guard, brief).

Later slices add callback and voicemail (A6).

## test_call_third_party

One voiced call from Agent Vector (rings 2 s after load) with Agent HaX cutting in mid-call: the call header shows HaX's headshot and name with "(on the line)", then Vector again; You and Narrator lines leave it alone. Compile with `scripts/compile-ink.sh test_call_third_party`.

## test_combat_hint: first hit closes the phone (20 Dec 2026)

Added to `test_combat_hint` (one room; the `guard` there is untouched). The player starts with the HUD phone (`Your Phone`, contacts `tipster` and `hotline`). A calm `ambusher` (4 HP a hit every 2 s, chase speed 90, not hostile at load) turns hostile when a thread or call picks "Wind him up." (`#hostile:ambusher`, as m09's "Grab his arm"). Two levers on the north wall start the cases, no console needed: "Lever: Text thread" (x 2, y 3) and "Lever: Ring the hotline" (x 3, y 3).

Text thread (`ink/tipster.ink`):
1. Pull "Lever: Text thread": the Tipster thread opens in the phone. Pick "Wind him up.".
2. His first hit closes the phone with "You're under attack! HP 96/100. The phone closed so you can fight or run." (The open phone chat does not hold off his attacks.)
3. Open the phone yourself from the HUD while he is still hitting (not a lever: a lever's chat is held until the fight is over). A phone opened during a fight stays open on every later hit, however slowly he swings, with the shake, the red edge and "You're being hit! ... Close the phone (Esc) to fight back." Get away for 4 s or more and open it again: that is a phone opened in peace, and his next first hit closes it.

Voiced call (`ink/hotline.ink`, a ringer call):
1. Pull "Lever: Ring the hotline", answer the call, pick "Wind him up.".
2. His first hit closes the phone and cuts the call. The call is held: no "Missed call" row, no `phone_call_missed`, no callback. Fight or run.
3. Once there has been no hit for 4 s the Hotline rings again, from its knot. Answer it to carry on; ignore it and the usual missed-call rules apply (missed row, callback). A reload while it is held rings it again.

Unit cover: `test/js/player-damage-interrupt.test.mjs` (first-hit section), `test/js/phone-ring-hit-cut.test.mjs` (the held call). No seed: nothing is random.

## E1 and E2 cases (bubble remainder, ringing banner and walks)

Added with branch `fix/bubble-toast-banner-walk`. Aims: a line said once is shown once, and the world does not freeze because a phone rings.

### E1: a bubble line is shown once (`test_bark_bubbles`)

Use the one-page bark. `test_bark_short` fires from the console with `window.eventDispatcher.emit('test_bark_short', {})`. It makes Dana say "Not with you behind me. Ask at reception." (8 words, one page: 2.4 s to read, and her bubble stays up about 5 s unvoiced) and Lee say a shorter line beside her; judge Dana's. Stand beside Lee (he is at 7,6) and in view of Dana (4,4), so you can open a chat with Lee within a second.

How to look: the bubble layer's own log, `window.npcWorldBubbles.log.filter(e => e.npcId === 'dana' && e.event === 'remainder')`, has one entry per cut bubble. Its `text` is what was handed on to a toast: empty means the line had been read or heard, so nothing was toasted. Bark toasts are the `.npc-bark--speech` elements: `document.querySelectorAll('.npc-bark--speech')`. (The playtest harness `toasts` command reads `.notification` elements and does not see bark toasts, and `barkLog()` skips continuations: do not use either for this.)

Keyless server (no voice):
1. Read in full. Fire `test_bark_short`. Wait 3 s (past the 2.4 s read time, with the bubble still up), then open a chat with Lee. Expected: Dana's remainder log entry has empty `text`, and no `.npc-bark--speech` shows her line, during the chat or after it.
2. Cut early. Fire it again (`test_bark_short` has no cooldown, so you can fire it at once), and open the chat with Lee within 1 s. Expected: the remainder entry holds the whole line; nothing shows over the chat; the line appears once as a toast after the chat closes. Open and close the chat again: no second toast.
3. Walk away (left view). Unit-tested only (needs a two-room layout): `test_bark_bubbles` is one 320 px room, so Dana never leaves the camera and this step cannot be done by hand. Cover: `test/js/bubble-remainder-no-repeat.test.mjs`.

Keyed server (voiced), as well:
4. Read, voice still playing. Fire it, then open the chat with Lee between 2.5 s and 3 s after the bubble appears. The line counts as read at 2.4 s and the voice runs about 3.2 s (estimate: 400 ms a word plus the voice fetch), so the tester has about half a second. If the voice has already ended, you are testing the finished-voice path (no toast, nothing to cancel): fire it again and open the chat sooner. Expected: Dana's voice stops, nothing is queued to replay and nothing is toasted. Dana's voice must never play under Lee's.
5. Cut early. Open the chat within 1 s. Expected: the voice stops, nothing shows over the chat, and when the chat closes Dana's whole line is said again in her bubble, voiced (not a toast).
6. Heard in full, then left view. Unit-tested only (needs a two-room layout; same reason as step 3). Cover: `test/js/bubble-remainder-no-repeat.test.mjs`, including the rule that with the Voice slider at 0 the line is not counted as heard and is toasted if the bubble is cut before the read time.

Unit cover: `test/js/bubble-remainder-no-repeat.test.mjs` (the pure rule, `update()`'s page stamp, and a panel opening over a read bubble with its voice still playing).

### E2: a ringing banner does not stop a walk (`test_phone_calls`)

This is a regression case, not a bug repro. The suspicion (E2) was that a call banner stalls NPC walks. It does not: a forced ring during Derek's walk-out on m01 left the walk unchanged (`tmp/handover/ms2/e1e2/E2_M01_RESULT.md`), and the same holds here (below). E2 was not reproduced.

`leaver` (Nadia, at tile 2,7) walks out through the office's north door when `leaver_go` fires. `lever_leaver_walk` (south side, by Brute) emits `leaver_go` and `ring_patient_late` together, so the call from Caller Patient starts ringing 1.4 s later (`ring_patient_late`, `delayMs` 1400), about 1.5 s into her 2.5 s walk, and keeps ringing (no timeout). Decline or answer the earlier "Basic" call (it rings 3 s after the briefing closes) before you pull the lever: only one banner shows at a time, and Patient waits behind Basic. `lever_leaver_back` walks her in again. The annex room is never entered, so the server refuses it (403) and she walks to the shut door, opens it and fades beside it on the office floor (`npc_left:leaver`, `how: faded`).

1. Pull `lever_leaver_walk`. Expected: Leaver stands for about 0.5 s, then walks for about 2.5 s (8 to 25 px per 250 ms; the faster steps are normal) to the door, arriving near (52,76) at about 3.0 s, and is gone by 3.5 s. The Caller Patient banner appears about 1.5 s after the pull, so it is up for the second half of the walk (ringing mid-walk). A stop after the banner appears and before she reaches the door would be the E2 bug.
2. Decline or answer the call (it has no timeout, so deal with it before you pull the lever again), then pull `lever_leaver_back`. To test Answer mid-walk, pull `lever_leaver_walk` again after she is back and press Answer once the banner is up. An open call may hold the world as before; Leaver should still not stop at the first ring.
3. Pull `lever_leaver_back`: she walks in from off screen.

Her tile matters. A walker heading for a shut door first goes to a point one tile from the door, on the straight line towards where she stands (`npc-walk.js` `goTo`, about lines 591 to 609). From the old spot (8,8) that point fell in the north wall band, the nearest walkable cell was the void north of the wall, and she found no path and faded where she stood. From (2,7) the point lands on the floor beside the door.

Live trace (position and banner every 250 ms, headless, keyless :3089, game 27726, Basic declined first): she set off at 0.5 s, and the banner was first seen in the 1.8 s sample and stayed up. She reached (53,77) at 3.0 s, faded and was gone by 3.5 s, with the banner up throughout. The control run without a ring (game 27697) took the same route and the same time to within one sample. See `tmp/handover/ms2/e1e2/FIX_R3_REPORT.md` and `FIX_R2_REPORT.md`.

## test_combat_ko: combat ends when the last hostile is knocked out (20 Dec 2026)

One room. The player starts with the HUD phone (contact `tipster`). The `ambusher` is hostile at load (4 HP a hit every 2 s, 30 HP) and is the only hostile. Knocking him out fires `npc_ko:ambusher`, which has two mappings: the calm `chief` (x 2, y 4) opens a person-chat, and the `tipster` opens a phone thread.
1. Start the scenario. Walk towards the Ambusher until he comes for you and lands a hit (HP drops below 100).
2. Punch him with F (real input, from the front) until he is down.
3. Expected: the Chief's chat opens at once, inside the 4 s after his last hit. No "Chief wants to talk to you. It opens when the fight is over." toast and no "Tipster sent a message" one. The Tipster thread follows when the Chief's chat is closed.
4. Before the fix (head d3dd8ec7b2), step 3 showed those toasts and held the chat for about 4 s after the last hit.
5. Hostile left up elsewhere: the rule is "nothing chasing you and no awake hostile in your room", so one left awake in another room does not hold the chat. No second hostile ships in the scenario (one room). To see it, after the game loads run in the console `npcHostileSystem.isNPCHostile = (o => id => id === 'ghost' || o(id))(npcHostileSystem.isNPCHostile.bind(npcHostileSystem)); npcBehaviorManager.behaviors.set('ghost', { npcId: 'ghost', currentState: 'idle', roomId: 'elsewhere', update() {} })`, then repeat steps 1 to 3: same result. A hostile awake in your own room, or one chasing you from anywhere, keeps the hold.
Unit cover: `test/js/phone-defer-combat.test.mjs` (the tests after "the last hostile is knocked out").

## test_npc_walk_in_out case (j): far leaver, shut-door approach point (20 Dec 2026)
A regression case for `goTo` in `npc-walk.js`. A walker leaving through a shut door first goes to a point one tile from the door, towards where he stands. For an NPC far off the door's axis that point fell in the wall band and snapped to the void behind the wall: "No path found", a stall, then a fade in place. `doorApproachPoint` now keeps the point on the room floor.
1. Start a game of `test_npc_walk_in_out` with the store unlocked, so the room behind the door is served: `tools/playtest/new-game.sh test_npc_walk_in_out --unlock walk_store`. The far leaver (Far Leaver) stands in the ward's bottom-right corner, about 15 tiles across from the store door (the door is at the left end of the north wall).
2. Go north into the ward, do not open the store door, and press SEND FAR LEAVER. Stay mid-ward so the store is partly out of view.
3. Expected: he walks along the floor to a point just below the door (about 76,-180), the door opens when he is near it, he goes through, the room becomes `walk_store`, and he is hidden once out of sight (`npc_left` with `how: "walked"`). He never crosses a wall or fades in place. In the recorded run this took about 10 s from the press.
4. Before the fix (merge base ce578fdc79, same seed) he did not move at all: the approach point was in the wall band (76,-212), the walk was re-planned every 3 s from the corner, and after about 15 s he faded where he stood (`how: "walked"`, phase `fading`). In an earlier unseeded run on the same code he misrouted south-west into `walk_lobby` instead.
5. Without `--unlock walk_store` the store is not served: he walks to the door and fades there (the doorway fade fallback). That is expected, not a failure.
6. No reachable floor tile near the door (not reachable in this scenario): a `[npc-walk] ... no floor tile near the shut door` warning, and the old approach point is used.
Unit cover: `test/js/npc-walk-door-approach.test.mjs`.

## test_npc_walk_in_out cases (k) and (l): walkOut openDoor, waitForScreens
Run (c) first if you want it: (k) opens the annex.
- (k) Start without `--unlock walk_annex`, go to the ward and press SEND TO ANNEX. Expected: she walks to the annex door, it opens, she walks in and is hidden once out of sight.
- (l) Press START SCREENS TIMER, open the vault keypad within 3 s and leave it open past the countdown. Expected: no bark while it is open; the Timekeeper barks about 0.8 s after it closes.

## test_npc_walk_in_out: a flag station open during a walk (20 Dec 2026)

The ward holds a flag station, the last object in `walk_ward` (after `walk_notice`, so earlier object indices do not shift): id `walk_flag_station`, it accepts the test VM `walk_test_vm` (declared in the scenario's top-level `flags`) and has no real flag, so there is nothing to submit. It exists only to be a VM context. A VM context freezes NPCs (R13), with one exception: an NPC on a scripted walk-OUT keeps walking while a VM launcher or flag station is open. Walk-ins stay frozen. Blur, a hidden tab and the VM Controls overlay freeze everything, walk-outs included.

Walk-out finishes:
1. Start `test_npc_walk_in_out`, go to the ward (north door).
2. Press SEND PORTER. The porter barks, then walks out to the store 2 s later.
3. Within 1 to 2 s of pressing it (the walk is a few seconds long), open the flag station.
4. Expected: the porter keeps walking and leaves while the flag station is open. Any patrolling NPC would stand still until it closes.
5. Before the fix (ce578fdc79) he froze mid-walk until the device closed (m01 arrest, Derek).

Walk-in stays frozen:
1. With the walk-in cases not yet triggered (start a fresh game), press CALL CLERK, then open the flag station at once.
2. Expected: the clerk does not appear or move while the station is open (nobody walks up to a player at a terminal). Close the station and he walks in.

Held chat: any scripted chat that a walk triggers (a person-chat on `npc_left` / `npc_arrived`, as in m05's vault chain) waits while a station is open and opens after it closes. The inspector (f) shows the walk-in half: pick up the notice, close the notice, then open the station before he arrives. He stays frozen, so his arrival chat opens only after you close the station. With no station open the chat opens as he arrives. This scenario cannot show the walk-out half (a chat that waits after the walker has left), because the only walk-out (porter) has no chat and the station is not in the chamber where the talker's `npc_left` chat runs. That half is covered by `test/js/vm-hold-scripted-chat.test.mjs`. Open the station only after the notice has closed: while the notice is open the station will not open.

Unit cover: `test/js/vm-weave-engine.test.mjs` ("a scripted walk-out keeps walking with the launch device open", "isVmSceneOpen is the launcher or a flag station only") and `test/js/vm-hold-scripted-chat.test.mjs`.

---

---

**Last Updated**: 2025-11-16
**Grid System Version**: 2.0
**Compatible with**: New grid-based room layout system

## test_timed_text_hold (held texts, and once-only barks held behind a chat)

One room, Dana (person), the Guard (person) and Agent HaX's phone. The phone half checks that a timed text due mid-chat waits for the chat to close (`holdTimedTextsWhileTalking`) and that a `deliverWhileTalking` text arrives on time.

The bark half checks that a once-only bark counts as fired only when it is heard (bark-once-on-show). The Guard has one `onceOnly` mapping on `global_variable_changed:alarm_armed` (condition `globalVars.alarm_armed`), set by Dana's ink:

1. Talk to Dana, choose "Say the lock-down is on." The Guard's warning is raised but held, because the chat is open.
2. Still in the chat, choose "Say you were wrong, stand it down." (`alarm_armed` goes false), then "That's all." and close the chat. The held warning is stale on release and is dropped silently. Expected: no Guard bubble, and the once-only flag is given back.
3. Talk to Dana again, raise the lock-down again and close the chat. Expected: the Guard says "Lock-down warning: stay clear of the east corridor." once.
4. Talk to Dana a third time and raise it again. Expected: silence (the line was heard, so the flag is spent). Reload after step 3 and raise it again: still silent (saved when shown).
5. Deferred save: in a fresh game, raise the lock-down with Dana's chat open, then reload the page with the chat still open. The Guard's warning was held, so it was not saved. Raise it again and close the chat. Expected: the Guard speaks once.

The Guard has its own small ink (`ink/guard.ink`), so talking to the Guard does not offer the lock-down choices.

Apply on show and presence barks (`applyOnShow`, room-entry barks). The Marshal (same room) has a `onceOnly` `applyOnShow` mapping on the same event, condition `globalVars.alarm_armed === true && !globalVars.guard_warned`, that sets `guard_warned`. The Warden stands in the Annex (door on the east side) with a `room_entered:annex` bark, `delayMs: 6000`, `onceOnly`. Neither has a voice. Read `window.gameState.globalVariables.guard_warned` before and after each step.

6. Raise the lock-down in Dana's chat: `guard_warned` stays false while the chat is open. Close the chat: the Marshal says "Alarm is armed. Nobody leaves the floor." and `guard_warned` becomes true.
7. In a fresh game, raise it with the chat open, reload with the chat still open, raise it again, close the chat. Expected: the Marshal warns once and `guard_warned` becomes true.
8. Enter the Annex and leave within 6 s, then go through the Test Room into the Store (two rooms from the Warden, out of earshot): no bark and no toast. Come back to the Annex and wait 6 s: the Warden speaks once. Standing in the Test Room just outside an opened Annex door, within chatter's far radius of the Warden, still counts as heard. Because a presence bark waits again on every return, a player who darts in and out never hears it. That is intended for ambient lines. `"barkOffRoom": true` on a mapping keeps the old off-room toast.

Presence barks from out of view. The Long Hall (west of the Store) is twice the width of a normal room. The Caller stands at its far west end with a `room_entered:long_hall` bark (`delayMs: 3000`, `whenInView`, `onceOnly`, `applyOnShow` setting `caller_heard`). Read `window.gameState.globalVariables.caller_heard` before and after each step.
9. Enter the Long Hall from the Store and stay by the door for 10 s. Expected: no bubble and no toast; `caller_heard` stays false.
10. Walk west towards the Caller. Expected: in a 1280x720 window, once the Caller is on screen (about 9–10 tiles away) and you are within 480 px, the bubble "Over here, by the far wall." shows once and `caller_heard` becomes true.
11. Leave and come back. Expected: silence.
12. In a fresh game, enter, wait 5 s by the door, then leave to the Store and come back and walk over. Expected: no toast at any point; the bubble shows once when the Caller comes into view.

Compile its ink with `scripts/compile-ink.sh test_timed_text_hold`. Unit cover: `test/js/bark-once-on-show.test.mjs`.

## test_hangup_callback: a hung-up story call leaves a Call back (MI2)

One room, the HUD phone (contacts `owed`, `final`, `twin`, `held`, `diff`) and nine levers on the north wall (x 1 to 9, y 3). Compile its ink with `scripts/compile-ink.sh test_hangup_callback`.

- **Owed** (a): ring it, answer, End call or Esc at the choice. A toast and a "Call back" appear. Dial it: the call replays from `owed_call`; either choice sets `owed_done` and the button clears (`callbackWhen`).
- **Final** (b): `ring.onHangUp: "none"`. Hang up early: no Call back.
- **Twin** (c): the ring knot `twin_call` is also its one authored `call` entry. Hang up `twin_call` early: no engine Call back and no toast; the authored "Call" for `twin_call` is the way back (the callback yields to the same-knot entry while its `when` holds).
- **Held** (d): "Held text thread", pick "Wind him up.", then "Ring held call" during the fight. The voiced call is held, rings when the fight is quiet, and has a mapping-level `onHangUp: "none"`: no Call back.
- **Diff** (e): the ring knot `diff_ring` differs from its one authored `call` entry (`diff_other`, shown while `diff_open` is true). Pull "Open Diff's line" (x 6), then "Ring Diff" (x 7), answer, End call at the choice. A toast and a "Call back" appear for `diff_ring`; Diff's own "Call" is not shown beside it. Dial the Call back and pick either answer: the header shows Diff's own "Call" (`diff_other`) again. With `diff_open` still false, the Call back is the only button; once it has been dialled, the header shows Diff's "Call", which rings out with no answer (a gated entry's default `unavailable: "no_answer"`).
- **Final, jammed** (f): `holdWhileGlobal` across a reload. Final's mappings 1 (`hit_final_jammed`, the (b) ring) and 2 (`hit_final_jammed_text`, a text) are held while `test_jam` is true. Pull "Jam, then ring and text Final" (x 8): it sets `test_jam`, then fires the text and then the ring, and both wait (saved as `timedMessages.held`). Reload, then pull "Clear the jam" (x 9): after the 2 s lead the text arrives, then the ring, each once.

## test_noncombatant: a nonCombatant patient is not a punch target (21 Dec 2026)

One room, no phone, combat on. The `patient` (`nonCombatant: true`, x 3, y 8) stands just below the start (x 3, y 7) with the calm `nurse` beside them (x 3.4, y 8), so one punch facing down covers both. Compile its ink with `scripts/compile-ink.sh test_noncombatant`. Not yet driven in a browser; the placement relies on the 32 px punch range and the 40 degree cone.
1. Start and punch once with F (real input, facing down).
2. The Nurse takes damage and turns hostile (threat music, health bar). The Patient takes nothing: no damage number, no hit flash, no hostility, no knock-back.
3. Punch again and walk the Patient's side: still nothing. Tap the Patient: the chat opens as before.
Unit cover: `test/js/npc-noncombatant.test.mjs`; server cover: `test/controllers/break_escape/forged_ko_drop_test.rb`; validator cover: `test/js/validator-noncombatant.test.mjs`.
