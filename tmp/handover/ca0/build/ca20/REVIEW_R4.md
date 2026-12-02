# ca20 café plan: review R4 (PLAN.md and ASSETS.md at 17bf93cde)

I read the R4 plan and the delta since fc0b540b1, then checked its engine and server claims against the worktree (feat/ca20-cafe at 17bf93cde). I compiled the scratch inks in `scratchpad/ca20r4/` with `bin/inklecate`. JS paths are under `public/break_escape/js/`. S = the ca20 scenario.json.erb.

Counts: 1 Blocker, 4 Major, 9 minor.

## R3 findings: status

- B1 (incoming read-out rewarded) is fixed: reading out on `incoming` writes `read_it_out` wherever the player stands (scratch lorna_easton.ink `incoming`), and the montage lines are reworded (4.1).
- M1 is fixed (E6 `fireDuringMinigame`, Z8 delayed 2 s). M2 is fixed (J3 writes the seat). M3 is fixed (G2/A2/Y2, Lorna in training_room). M5 is fixed (authored actions carry `objectId`; checked below). M6 is fixed in the mappings (Z14 to Z16 guard on `ca20_laptop_pick === ''` and `!ca20_cafe_done`; the lock persists until `open_wifi_panel`). M7 is fixed (ca20_routes, corrected lab commands). M8 is fixed (13-item scale). M9 is now Q7.
- M4 is only partly fixed. The ring-back exists for an answered "I'll call you back", but a declined ring does not set `ca20_call_owed` (B1 below).
- R3 minors m1 to m11 are addressed in the text. m4's "no itemId" half needs rework (M2 below).
- PEN01's R3 notes: note 1 (keyed path) is folded in correctly. Note 2 (reload) is folded in, but one of its three skip conditions can never be met (M2).

## Blocker

**B1. A declined ring never sets `ca20_call_owed`, so "declined and rang back" is recorded as `read_it_out` and the montage tells the learner something false.**
Plan 3.4 says "Declining or missing the ring also sets `ca20_call_owed` (a `phone_call_missed:lorna_easton` mapping)" (L2, 4.5). Test 6 says "a declined ring and an unanswered ring both emit `phone_call_missed`". That is not what the ringer does. Declining goes through `declineOffer`, which emits `phone_call_declined:<npc>` and not `phone_call_missed` (minigames/phone-chat/phone-ringer.js:561-568). Only a ring timeout or rang-off (`miss`, :571-573), a give-up (:650) and a call closed by something else (:774) emit `phone_call_missed`. `leaveMissed` still leaves a callback on the ring's own knot `incoming` (:503).
On the "declined, then rang back from the porch" path:
- `ca20_call_owed` stays false. `incoming` does not divert to `callback` (scratch lorna_easton.ink `=== incoming ===`), so the player hears "Hello, it's Lorna... Have you got a minute?" on a call they placed.
- Reading the code out there writes `ca20_call_pick = "read_it_out"`.
- The montage then says "You read the alarm code and the room list out on a call you hadn't checked", which is false: the learner did the safe thing. That fails A1 on a path the plan lists as covered (4.1 "Both are true on every path", live run 7 "declined, porch, 'Call back' (`call_back`)").
It gets worse if the player opens the phone in the café after declining. `liveCallback` clears a callback whose `callbackWhen` fails (phone-ringer-dom.js:660-666), and Lorna's `call` entry needs `ca20_call_owed`, which is false. The player then cannot ring her back from the porch at all.
Fix: add L3 on Lorna, appended after L2: `phone_call_declined:lorna_easton`, condition `!globalVars.ca20_call_ended`, `setGlobal: { ca20_call_owed: true }`. Keep L2 for the unanswered and dropped cases. Correct the test line in 6: a decline emits `phone_call_declined` and an unanswered ring emits `phone_call_missed`. Both leave a callback on `incoming`, and with L2 and L3 both set owed, so `incoming` diverts to `callback`. Add both to ca20-mappings.test.mjs. In live run 7, assert `call_back` after "declined, opened the phone in the café, then porch, Call" (this exercises the stale-callback clear and the `call` entry fallback).

## Majors

**M1. Zainab's re-talks never reach `trap_again` or `cafe_again`. Two exits also run straight into her welcome lines.**
A re-talk does not run `start`. person-chat resumes the saved story (person-chat-minigame.js:533-566), and a story resting at choices re-enters the knot that owns them (person-chat-reopen.js:46-60). `start` runs only on a first conversation or after a finished story. Zainab's story is never finished, because every exit diverts back to `hub`. So the plan's claims "Talking to her again while the trap is live gives her reminder (line 3)" (3.2) and "Talking to her again during the day repeats the second line" (3.4) do not hold. Each re-talk re-enters `hub`, where `hub_quiet` is already consumed, and she says the episode welcome ("Welcome to the Tarrowby exercise...") mid-trap or mid-café.
Two choices also divert to `hub` without setting `hub_quiet`, so the welcome lines run in the same turn as the exit:
- `trap_reasoning_said` "Back to the kiosk." (scratch zainab_hussain.ink)
- `cafe_again_body` "Will do." (same file)
Both are on the main path.
Fix: put the routing inside `hub`, under the quiet check, and park every ca20 exit through `hub_quiet`:
```
=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { ca20_trap_given && not ca20_trap_done:
        -> trap_again
    }
    { ca20_cafe_open && not ca20_cafe_done:
        -> cafe_again
    }
    ...existing lines...
}
```
Give `trap_choices` "On it.", `trap_reasoning_said` "Back to the kiosk." and `cafe_again_body` "Will do." the line `~ hub_quiet = true` before `-> hub`. `start` can keep the same two checks for the first-talk and after-reload case. In the routes, use reopen talks (a talk with no knot, route.js header) and not `talk start`. Add `notSaid: ["Welcome to the Tarrowby"]` after each exit, and `said` for line 3 and line 11 on the re-talks (r1, r3).

**M2. `restoreHandles` "skips a foothold with no itemId", but the client always fills in an itemId.**
`cleanFoothold` sets `itemId: f.itemId || linkItemId(f.id)` (network-links.js:91-100). After `load()` or `join()`, no foothold lacks an `itemId`. So the first skip condition in E1 ("a foothold with no `itemId`") is dead, and the unit test "a foothold with no `itemId` ... gains no tray item" either fails or tempts the builder into changing the fallback. Changing the fallback would alter every lab foothold whose server copy lacks the key. `cleanFoothold` also copies only `sprite`, `observations` and `storeIn` (:103-105), so `wifiLinkItem` is dropped today unless it is added there.
Fix: in E1 and the tests, key the skip only on `wifiLinkItem === false` on the foothold, or on its source AP object. Add `wifiLinkItem` to `cleanFoothold`'s kept keys as a boolean (`if (f.wifiLinkItem === false) out.wifiLinkItem = false`). Leave the `linkItemId` fallback alone. Drop the "no itemId" case from the network-links test and keep the lab-shaped "missing item comes back" case. Server side, `foothold_for_client` can still omit `itemId` (the client's fallback is harmless once the flag skips it), or keep it. Say which, and make network_wifi_test.rb assert the same thing. The join() look-up by apId with password-minigame.js untouched is correct as planned (password-minigame.js:1381 calls `links.join(this.join.apId, key)`, and the open path probes `join(apId, null)` at network-links.js:627). The keyed-path test through the real minigame is feasible: ten existing tests already load password-minigame.js (for example keyring-token.test.mjs), so copy one of their harnesses.

**M3. The `mind_laptop` montage lines describe the order trip and Graham's read, but the pick records the first leave of any kind.**
Under the "first leave decides" rule (3.4, Z14 to Z16), the first leave can be the walk to the porch for the call, not the order. `leave_it` is written at the moment of leaving, but Graham reads only if the laptop is still away and open 6 s later (G3). Neither montage line is true on every path:
- `leave_it`: "The man at the next table read your open inbox while you waited for your coffee." This is false when the player came back within 6 s (live run 6, "left open and back within 6 s (still `leave_it`)": no glance, no `ca20_laptop_read`), and false when the first leave was to the porch.
- `take_it`: "There was nothing on the table for anyone to read" is false for a player who locked on the first leave, later unlocked through Wi-Fi, and left it open on a later trip (live run 6 has exactly this case).
- The situation "You went to the counter to order." misdescribes a porch-first leave.
Fix (no new voiced lines; montage text is on-screen only):
- Situation: "The first time you walked away from your laptop in the café."
- Option `take_it`: "Locked the screen or took the laptop with you".
- Montage `leave_it`: "You walked off and left the screen open. From the next table, anyone could read your inbox. Graham meant nothing by it; the screen was just there." Do not say he read it unless the montage can key off `ca20_laptop_read`.
- Montage `take_it`: "The first time you walked away, the screen was locked or the laptop went with you. Nothing was left out for anyone to read."
Alternatively, if E3 can take a second global, key a third line off `ca20_laptop_read`. That is a larger change; the wording fix is enough.

**M4. E6 "opens nothing" is under-specified against the real mapping fields.**
The plan's list ("no person-chat, phone or video conversation, no `ring`, no `minigame`") does not match the config names in `_buildMappingConfig` (npc-manager.js:1495-1544), and it misses fields that open UI:
- The field is `openMinigame`, not `minigame`.
- `endingCheck: true` opens the ending confirm (npc-manager.js:1739-1757).
- `actions` can open UI: `confirm_action` opens a dialog (apply-actions.js:596), and the new `open_wifi_panel` opens a minigame.
- `_buildMappingConfig` copies only named keys, so `fireDuringMinigame` must be added there or it is always undefined.
Fix: E6 defines "opens nothing" as: no `conversationMode`, no `ring`, no `openMinigame`, `endingCheck` not true, and no `actions` entry of type `confirm_action` or `open_wifi_panel`. `_buildMappingConfig` gains `fireDuringMinigame: mapping.fireDuringMinigame === true`. The validator WARN uses the same list. npc-mapping-delay.test.mjs adds cases for `openMinigame`, `endingCheck` and an `open_wifi_panel` action (each ignored, so it waits). The ring case can stay, but a ring already skips the wait (npc-manager.js:962), so it proves nothing new.
The rest of E6 checks out:
- The wait is the single `if (!config.ring && !cutsIn && window.MinigameFramework?.currentMinigame)` at :962. A guarded bypass there is safe, and the condition is still re-checked at fire (`_handleEventMapping` at :1714).
- npc-manager.js has two static imports (:4-5). The delay test inlines it with those two rewritten (npc-mapping-delay.test.mjs:12-18). 64 files under test/js mention npc-manager.js, so "63 inline it" is about right, and "no new import" is the right rule.
- Minigames pause only keyboard input, not the scene (minigame-manager.js:111-140), so Jun walks and `npc_arrived` fires while the console is open.
- The console's `listenForGlobals` subscribes to every `apCaptureLog` global and redraws only while `this.tab === 'log'` (rogue-ap-minigame.js:132-145). The clone itself runs on the Clone tab (`startClone`, :350-373). So the capture shows live only if the player has switched to Log (see m1).

## minors

- **m1.** Nothing sends the player to the Log tab after a clone, so "the player watches the capture land" (3.2) depends on them finding it. Fix in ca20 data only (the console is the lab's): end the clone log text with a cue, for example "Copy of BeanBarrow Guest up, same name, louder than the café's own. Watch the Log for a laptop." Live run 1 should switch tabs the way a player would.
- **m2.** Ports (section 7): 3456 is missing from the never-use list, and there is no `ss -ltn` check before starting. Add both. The main-checkout comparison server also needs a free port in 3400 to 3499.
- **m3.** Z9's `remove_item` "with condition (held)": no action condition can test inventory (evaluateActionCondition reads globals). `remove_item` is already a no-op when nothing is held (apply-actions.js:350-372, "No-op if the item isn't held"). Drop the condition.
- **m4.** `ca20_call_overheard` is set whenever the player is not in the porch, including at the kiosk in training_room (scratch lorna_easton.ink `{ not ca20_outside: ... }`). Agnieszka and Yusuf would then bark "Was that an alarm code? Out loud?" from a room the player is not in. Add a `ca20_in_cafe` global (true on `room_entered:cafe`, false on the porch and the training room, using the Z17 to Z19 pattern) and set overheard only when it is true. The pick stays `read_it_out` either way.
- **m5.** Lorna's `start` routes "owed and outside" to `callback`, so opening her text thread in the porch counts as ringing her back. The habit is the call. Let only the Call button (`call` entry, knot `callback`) and the missed-call callback reach `callback`. In `start`, owed (anywhere) gives line 9.
- **m6.** `trap_reasoning`: all three picks lead to the same four lines in the same order, so the player's answer is never acknowledged (ink best practice; O2). Reorder by pick, with no new lines: the stronger signal gives 6, 8, 7; the same name gives 8, 6, 7; the page gives 7, 6, 8; then line 9. Lines 6 and 8 back to back also say "same name" twice. With the reorder, the repeat reads as a reply.
- **m7.** An owed call that is never rung back holds the day open until the 4-minute cap, even when the Wi-Fi and the order are done. Zainab's 210 s warn ("Finish what you're doing") does not point at the call. Add an unvoiced text from Lorna once `ca20_call_owed && ca20_wifi_pick !== '' && ca20_ordered` holds for 30 s ("Whenever you're somewhere quiet. L."). Texts are not spoken, so the voiced count stays 39.
- **m8.** Speaker prefixes: the inks use "Kofi Mensah:" and "Lorna Easton:". State in 4.4 that `cafe_barista` has `displayName: "Kofi Mensah"` (the id differs from the name), and that the Q2 fallback renames the ink prefixes and drops "love" if Rosa voices the lines.
- **m9.** The voiced-line table proves the ambient pool lines (Graham 4 and 5, Agnieszka 2, Yusuf 2) by "heard at least once" in live runs. Pools are random, so that is not guaranteed. Prove them with a pool unit check over the rendered NPC JSON (each line present and voiceable), and list them for the TTS top-up.

## Truth tables (learner accuracy)

Call (after B1's L3):

| Path | Pick | Montage line true? | Lorna revisit |
|---|---|---|---|
| Read out on `incoming` in the queue | `read_it_out` (overheard, barks) | Yes | 8 |
| Read out on `incoming` in the porch | `read_it_out` (no barks) | Yes ("anyone in earshot, or anyone using her name, could have") | 8 |
| "I'll call you back", porch, Call, read out | `call_back` (L1), owed cleared | Yes | 8 |
| "I'll call you back", never rang | `call_back`, cap closes | Yes (the "If the code went anywhere" clause) | 9 |
| Declined or missed, never rang | `call_back` | Yes | 9 |
| Declined, rang back from the porch | today `read_it_out` (**false**, B1); with L3 `call_back` | With L3, yes | 8 |
| Read out at the kiosk in training_room | `read_it_out` | Yes; queue barks wrong (m4) | 8 |

Laptop: see M3. As written, `leave_it` is false on "back within 6 s" and on a porch-first leave, and `take_it` is false on "locked first, open later". With M3's wording, all are true.

Wi-Fi:

| Path | Pick | True? |
|---|---|---|
| Venue accept | `venue_or_hotspot` | Yes |
| Hotspot row | `venue_or_hotspot` | Yes |
| Copy joined, page closed | `venue_or_hotspot` | Yes: the montage claims only that the password never reached the box |
| Copy sign-in (before or after a safe pick) | `sign_in_fake` (Z10 has no pick guard, so it wins) | Yes |
| No Wi-Fi by the cap | unplayed: unsafe line, no "your choice" mark | Course convention |

Two identical names: the panel rows are keyed by apId. The client sees only `ssid` and the network `name`, and both are "BeanBarrow Guest" (4.2), so nothing in client data labels the copy. The server never reads `networks.<id>.wifi.ssid`: the only reads are the psk compare at network_access.rb:392 and the secret lists in ops_log.rb:973 and capture_model.rb:328/369. `WITHHELD_SCENARIO_KEYS` drops `networks` from the bootstrap (:18). The concept panel (4.1) teaches only true advice: both kinds of copy, stronger or weaker, the venue's page never asks for a work password, VPN or hotspot on any open network, and no claim that a VPN makes a fake page safe.

## Checks that passed

- **M5.** `applyActions` already takes `objectId`/`objectData` options (apply-actions.js:206). Only the new `open_wifi_panel`/`lock_screen` cases read `action.objectId ?? opts.objectId`. The existing `unlock_object` already reads `action.objectId` with its own meaning (:277), and the plan does not touch it. No other caller changes: api-client.js:140, interactions.js:810/815/1172/1193/1204/2283, flag-station, esd-pushbutton, scenario-timer-dispatcher.js:282/336, inventory.js:1177, wearables.js and npc-manager.js:2025. action-menu.js:83 stays `{ source: 'action_menu' }`, so `remove_item` from authored actions still sends no `used_on`.
- **L1.** A mapping's `actions` run beside a ring: they run in the handler body (npc-manager.js:2023-2031), and the comment there notes a dropped ring rolls back `setGlobal` but not actions. Lorna has no `ringWhile`, so nothing drops it. `set_global` with an action `condition` is read by `evaluateActionCondition` (:217-220).
- **The callback dials the ring's own knot.** `leaveMissed` → `setCallback(npcId, o.knot, ...)` (phone-ringer.js:503, :471-480), and `callbackWhen` is recovered after a reload by knot (npc-manager.js:3557-3567). The `call` entry gated on `ca20_call_owed && ca20_outside` is the porch route once the in-café stale-callback clear has run.
- **The cap is the only close for an owed call never rung back.** Z20 to Z22 need `ca20_call_ended`, so only `ca20_t_cap` closes it. That is correct, and m7 suggests a cue.
- **M6.** Z14, Z15 and Z16 all guard on `ca20_laptop_pick === ''`, `ca20_cafe_open` and `!ca20_cafe_done`. `=== ''` parses (`parseLiteral`, npc-manager.js:29-41), and `data.screenLocked` resolves through `data.` paths (:56-63). G3 re-checks `ca20_laptop_pick === 'leave_it'` at fire. `leave_it` can no longer be written by the engine unlocking the screen, because the lock persists until `open_wifi_panel`.
- **Conditions.** No `||` anywhere in 4.5. Every term is `value`, `data.x` or `globalVars.x` with `===`, `!==` or `!`, all supported (npc-manager.js:25-136).
- **Mapping order.** New mappings are appended after Zainab's six, and the new NPCs hold only new arrays. `check_mapping_index_drift.rb main` is in 10.
- **Recovery walk-ins.** `walkNPCIn` returns the pending promise for a walk-in already under way (npc-walk.js:612) and settles 'already' for a visible NPC (:636), so G1+G2, A1+A2 and Y1+Y2 never double-walk. J3 sets the seat without a walk.
- **Ink.** All three scratch inks compile with `bin/inklecate` with no errors or warnings. Voiced lines: Zainab 14 (10 in ink, 4 bark fields), Kofi 7, Graham 5, Lorna 9, queue 4, total 39, as in section 8. No printed variables, no inline stage directions, `#delivery:` tags only. The route table covers every voiced line, with m9's caveat on the pools. Lorna's knots all end in `-> END`, so her thread restarts at `start` correctly. Kofi's re-talk resumes at a hub with no opener, as intended.
- **Lab safety (9.1, 9.2).** No edits to LAB's scenario.json.erb, its ink or its ops_unchanged entries. core_lab_physical_pentest.json, network_ops_unchanged_test.rb and test_access_* are untouched. ca20 re-records only its own entries, in landing B's last commit, with the diff stat. password-minigame.js and capture-log-model.js are untouched. The lab's APs have no `wifiLinkItem`, `revealOnGlobal` or `portal`, and its kit has no `retireOnGlobal`. PEN01's R2 and R3 notes are reflected, and the plan goes back to PEN01 because E1 changed shape.
- **Delta-only sync (9.3).** 31 fixed globals (26 + 5), at most two footholds and no link items, one plantedItems entry, and a five-beat recap written once. Nothing grows.
- **Copy.** No proposed on-screen copy uses the banned phrases. Zainab's existing welcome still says "Welcome to the Tarrowby exercise" (unchanged lines). Leave that to fix/ca-fictional-copy, as 4.1 already does for `scopeNote`.

## Rubric (projected; 0 to 3; max 39; bar 26 with A1 and A2 at 3)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | The box is in the plant within two minutes. |
| F2 challenge | 2 | The capture can land unseen on the Clone tab (m1), and an owed call holds the day to the cap (m7). |
| F3 agency | 3 | The template, the Wi-Fi row, the laptop and the call all change what happens. |
| F4 living world | 2 | Kofi talks; the rest are barks. |
| F5 pace | 2 | Bounded by the cap; measure in a playtest. |
| F6 reaction | 2 | Not observable before a playtest. |
| O1 attacker shown | 3 | Scan, clone, capture. |
| O2 reasoning | 2 | The player's "why it worked" pick gets the same reply in the same order (m6). It reaches 3 with the reorder. |
| O3 transfer | 3 | "It never asks for a password"; ring back on the number you have. |
| O4 tone | 3 | Kind, no blame. |
| A1 accurate | 2 | B1 (declined and rang back is scored unsafe) and M3 (laptop montage) are false on reachable paths. It reaches 3 once both are fixed. |
| A2 safe takeaway | 3 | Pattern level; the VPN claim is correct. |
| P1 practice | 3 | The habits are done by hand on day two. |
| **Total** | **33/39** | Above the bar, but A1 is at 2. The planner's 36 holds once B1, M3 and m6 are fixed (A1 3, O2 3), and F2 reaches 3 with m1 and m7. |

## Owner questions

- Q1 to Q7 stand as written. No new owner question: B1, M1 to M4 and the minors are engine or ink facts or copy fixes that the plan can make itself.
