# Spike: slice L0 probes P1 to P4 (and the coordinator's P5 to P7) for EH_LODGE_PLAN rev 7

Status: **run 2026-12-03.** Throwaway scenarios `scenarios/probe_lodge_p1` to `_p4` (never tracked; moved to
`tmp/delete/` at the end). Games 1167 (P1), 1173 (P2), 1186 (P3), 1197 (P4, P6, P7), made with
`tools/playtest/swap-scenario-game.rb test_ko_countdown <probe> --unlock-all`, keyless server on :3048, driven
headless through the playtest bridge (`playtest-session.js --headless --throttle-fps 30`, `eval` of
`window.__test.needs`, `enterRoom`, `moveTo`, `inventoryAct "Drop here"`, `interact`, `mg`). Times are
needs-clock seconds, taken from a recorder wrapped round the needs world's `emit`; wall time matched. Driver
notes and session logs: scratch `ded-lodgeL0/` (not kept). Each probe ran once on a 10 x 10 room layout, so
treat the numbers as one sample (the earlier carry spike showed a 1 to 3 s spread).

## Verdicts

| Probe | Result | One line |
|---|---|---|
| P1 lost-property carry into the hall | **PASS, with one trap** | `#give_item` from an NPC's `itemsHeld` is carried one door to the hall `accepts` object; away **20.25 s** (bottom of the band); a drop on a doorway cell is silently never carried |
| P2 fridge `hunger` | **PASS** | Two peckish members in the bar come, **17.0 s and 20.0 s** away (pizza: one after the other); the hall NPC is not drawn; no limit on takes; a repeat works after the decay |
| P3 keylogger (rewritten per R1 M4) | **PASS on separate docks; original shape not run** | plant on an unlocked `workstation` dock, owner returns to a locked screen, capture, the password then opens the separate locked `laptop` |
| P4 raffle card, capture, portal sign-in | **PASS** | three cards carried **two** doors, captured on `npc_used`, one captured password signs in on the guest PC |
| P5 influence gate (code read only) | **PARTIAL** | nothing raises influence by itself; only ink `se_influence` does; rev 8 already dropped the gate |
| P6 carry across two doors | **PASS** | away **32.25, 32.25, 29.25 s**; the drum serves one member at a time |
| P7 capture proofs for QR captures | **PASS (answered)** | proof is needed; `{accepted, by}` is not a proof form; `{dropped: <card id>}` is |

## P1: Wrona's carry, bar to the hall, with Gwen's lost-property item

Setup: foyer (Gwen, `itemsHeld` one `book1` with a `needsTag`), bar (Wrona, `hunger` need, interest tag
`wrona_lost` weight 3, `noticeRooms: ["bar"]`), hall (`tide_clock`, `accepts` the tag, `useSeconds: 4`). Gwen's
ink line gives it with `#give_item:book1:p1_wrona_notes`. The player visited bar, hall and back before the drop.

- **The give works.** The item reached the inventory with no error; the item id is defined in one place
  (Gwen's `itemsHeld`), so `carriable_object_index` indexes it (`app/models/break_escape/game.rb:1423-1445`).
  `chat-helpers.js:130-134` accepts `type:id` as well as `type|id`.
- **The carry.** Drop at 140.25. `npc_action_windup` 140.75, `npc_left_post` **141.5**, `npc_picked_up` 143.25,
  `npc_use_started` at the clock 149.75, `npc_used` 153.75 (4 s, `useSeconds`), `npc_returned_post` **161.75**.
  Away (left to returned) **20.25 s**; drop to return 21.5 s. One `carry_object` POST, no 4xx. The item was
  gone from the world afterwards. The drop was 36 px from Wrona's post; the clock sat 4 tiles into the hall.
- **The trap (first attempt).** The first drop landed on the bar's east edge beside the hall door
  (620, 84). In 45 s nothing happened: no event, no bark, no error. A direct call showed `_carryCandidate`
  returned null because `_nearestReachable` found the item unreachable (`npc-needs.js:3477-3487`). Picked
  up and dropped again 4 tiles inside the room, it worked at once. A player who drops in a doorway sees a
  silent lever.
- **Not observed.** The pickup bark text (the mapping was set; the recorder did not hook `showBark` in this
  run, P2 and P4 hooked it but mapped no bark). The carry with the hall unopened (the earlier spike: never starts).

Plan changes: (1) the one-door band of 20 to 40 s starts at the bottom edge with a 10 x 10 hall; place the hall
`accepts` object far from the bar door (the earlier spike's 28.5 s used a far wall), then re-measure each member.
(2) Add a rule to §6.1: lever items are never dropped in a doorway; give the handler's lever line "drop it
inside the room" and keep drop-friendly floor clear of door cells. (3) §6.1's `#give_item` citation stands.

## P2: the bar fridge as a `hunger` source (`lib/break_escape/dispensers.rb:33-55`)

Setup: bar with `undercounter_fridge` (no role fields), Wrona and Kwame (`hunger` 30 / 70 / 2 per minute, as
§6.1), hall with Siobhan on the same numbers. Hall opened once so Siobhan registered.

| Event | Clock | Note |
|---|---|---|
| Pizza dropped (copy `dispensed_food__drop_*`) | 23.25 | player 4 tiles from Wrona |
| Both saw it (`npc_saw_magnet`) | 23.5 | +0.25 s |
| Kwame left post / eating / done / back | 24.25 / 25.0 to 37.0 / 37.0 / **41.25** | away **17.0 s**, 12 s eat |
| Wrona windup / left / eating / back | 37.0 / 37.75 / 40.75 to 52.75 / **57.75** | away **20.0 s**, waited 13.5 s for Kwame |
| Hunger after | Wrona 99.3, Kwame 98.8, Siobhan 67.8 | pizza restores 60 (capped at 100) |

- **Who is drawn.** Everyone peckish in the **same room**, one at a time for pizza (no `capacity`, so one
  user), so the second member's window opens 13 s after the first's. A cake has `capacity 3` and `satisfies`
  `hunger` and `social`, so it would draw both at once; the fridge's pick is random, and this run's drops
  gave pizza (the cake case was not seen). The hall NPC did not move in 406 s.
- **Sated members.** A second drop 63 s later (hunger about 98, above the pizza band top of 90): both saw it,
  nobody came in the 25 s watched.
- **Unlimited.** Seven takes and drops in a row, none refused (each take came after the last was dropped, so
  the one-held rule never bit). Five copies stood after the seventh drop, the first two gone: the per-room cap
  of 5 evicts the oldest (`MAX_DROP_COPIES_PER_ROOM`, `dispensers.rb:65`). The "already holding" toast was not
  re-tested.
- **Repeats.** The members came back at clock 337 to 353, once hunger had decayed to the pizza band top
  (98.8 minus 2 per minute reaches 90 at about 4.4 minutes after the first meal): Kwame away 17.25 s
  (337.75 to 355), Wrona 18.5 s (353.5 to 372), each eating from a different copy (`perPerson` 1 counts per
  copy). For cake the band top is 75, so the wait would be about 12 minutes (computed, not run).
- **No new engine limit.** The fridge works as the plan says (§6.1 item 2). Parking
  (`_wakeParkedFor`) was not exercised: nobody went urgent in 7 minutes at 2 a minute from 70.

Plan changes: say "one at a time for pizza, together for cake" in §6.1 (the plan promises both of a pair);
the distraction window is **17 to 20 s** away, not "eats for 12 s then back" alone; a pair-room player has about
13 s more before the second member starts.

## P3: the keylogger, rewritten per `reviews/EH_LODGE_R7_R1.md` M4

The original question (a plant trigger on the locked laptop) was not run. By the code it cannot work: the
`triggerOnInteract` branch with `requiresItem` runs first and returns (`interactions.js:1110-1196`), the
locked-item branch is later (`:1968-1972`), so a locked object carrying a plant trigger never reaches its
lock. Run instead, as the review asks: an unlocked **keyboard dock** (`workstation: true`, `owner`,
`requiresItem`, `requiresItemCondition: globalVars.<dock>_owner_away`, `consumesItem`), the NPC with
`awareness: "high"` and `captureProof: [{ planted: <kit>, on: <dock> }]`, and a separate `type: "laptop"`
(`lockType: "login"`, `access.people`) beside it.

- Both owners left for coffee at 40.75 (30.2 s after load). `<dock>_owner_away` and `_screen_locked` went true
  with the leave (`workstation_owner_left`, `screenLocked: true`).
- The plant at 44.7 s: the click also fired `workstation_locked_attempt:av_dock`, but the plant went through:
  kit item gone from the inventory, `kp_set_a` true, toast "Keylogger planted: Clipped in."
- Menon returned at **89.25** (away 48.5 s, `expectedAwayMs` 44.0). The same tick: `workstation_owner_returned`
  with `wasLocked: true`, the `addCapture`, `kp_cap_a` true. `GET capture_secrets` then served his password
  (the `planted` proof held).
- **Sign-in on the separate laptop works.** The laptop opens the sign-in picker; the captured password does not
  fill itself (`fillsPassword: false`), the player types it; the desktop opened.
- The second pair (Ana) never returned in 200+ s: `return_stuck` at one cell in my probe layout (path
  blocked by the coffee station). A layout fault in the probe, not an engine finding; she was not evaluated.

Plan changes: §6.4 keylogger row as the review says: separate unlocked docks, locked laptop and PC left
plain. Add to the row: the NPC needs `awareness: "high"` (the lock-on-leave habit) for `wasLocked`, and a
real reason to leave the dock (a need with a source); the window is the owner's whole away time (about 48 s
with a coffee). The laptop-type lock question is answered: a `laptop` with `lockType: "login"` takes the
sign-in the lab uses.

## P4: raffle card to capture to portal sign-in (`interactions.js:1110-1160`, lab `:1283`, `:2059`)

Setup: lounge (three members, interest `lodge_raffle` weight 3), a passage with a `lockType: "login"` guest PC,
a hall with the drum (`accepts: lodge_raffle`, `useSeconds: 4`). Three card items (`droppable`, same tag, own
id) dropped by each member's feet. Mapping per member on `npc_used:lodge_raffle_drum` with
`data.npcId === "<id>"`, `onceOnly`, `addCapture`.

- Each card was carried and used; each member's `npc_used` event carried `npcId` and the capture fired (all three
  appear in `se_captures`, three `kp_cap_*` globals true).
- The captured password for the one member with a valid proof (mb) was served by `capture_secrets` and signed
  in on the guest PC (picker tile, password typed, desktop opened).
- There is **no landing-page object** in the lab's QR route: the capture is the `npc_used` mapping alone
  (lab `:2059`). The plan's "landing page" is fiction or a `page-builder` view, which the probe did not test
  (L-Q6).

Plan changes: §6.4 QR row stands, with the proof change under P7 and the carry timing under P6. State that the
sign-in shows no auto-fill: the player reads the password on the tablet and types it.

## P5: what raises influence (code read, not run)

- A `social.characters` character's influence is the global `<character>_influence`
  (`public/break_escape/js/systems/social-influence.js:1-12`), written by the ink external `se_influence`
  (`ink-engine.js:149`) and by pretext say or ask. Nothing in the engine raises it on its own.
- `#influence_gained:N` and its siblings only raise a toast and an event
  (`person-chat-conversation.js:629-650`); `#influence:N` sets the older per-NPC value, which starts at 0
  (`npc-behavior.js:585`, `npc-game-bridge.js:689-698`) and turns an NPC hostile below -50
  (`npc-behavior.js:737`, `:3899-3913`).

So a gate of "influence 55 from 50" is meetable only if the small-talk ink calls `se_influence`, and the
shared start of 50 must be authored. Rev 8 already dropped the number (plan lines 29, 456), so nothing more to
change; keep the visit-count gate.

## P6: the carry across two doors (Siobhan's route)

Same run as P4: lounge, passage, hall, drum in the hall, all three rooms loaded by walking through.

| Member | Left post | Picked up | Drum use starts | Returned | Away |
|---|---|---|---|---|---|
| ma | 24.5 | 26.0 | 37.75 | 56.75 | **32.25 s** |
| mb | 42.5 | 43.75 | 56.5 | 74.75 | **32.25 s** |
| mc | 61.25 | 63.0 | 74.25 | 90.5 | **29.25 s** |

Pickup to use: 11.75 to 13.5 s for two doors. All inside the 20 to 40 s band, with `useSeconds: 4`. **The drum
serves one at a time:** all three cards lay from about 26 s, but mb's windup began at 41.75, the instant ma's use
ended, and mc's at 60.5 when mb's did (`_carryCandidate` needs a free target, `npc-needs.js:3490`). So five
members carrying to one drum leave in a line about 18 s apart, not together.

Plan changes: Siobhan's two-door raffle carry is feasible (about 30 s). Add the queue rule to §6.4 and §6.1:
one drum means staggered leaves, so a raffle drop is a window at the member's turn, not at once; a second drum
or a per-member `accepts` object removes it.

## P7: capture proofs for QR captures

Three members, same card route: ma with no `captureProof`, mb with `{ "dropped": "lodge_card_b" }`, mc with
`{ "accepted": "lodge_raffle_drum", "by": "mc" }` (the form R1 M6 offered).

- The proof kinds are `planted`, `dropped`, `session` only (`lib/break_escape/capture_model.rb:32`,
  `:391-396`). The validator rejects the `accepted` form ("a proof is one of { planted... } { dropped } or
  { session }") and flags ma ("this scenario declares capture proofs ... with none the password is never
  served").
- Live: all three captures reached the capture log, but `capture_secrets` served **only mb's** password. ma and
  mc got a log row with no password.
- A `dropped` proof holds once the server has recorded the player dropping that item id (`droppedItems`,
  `game.rb:1233-1234`) and the item is `droppable` (`capture_model.rb:530-532`). It is the player's drop of the
  card, not the member's use of it.

Plan changes: §6.4 QR row: one card item id per member (five ids), each member `captureProof: [{ "dropped":
"<that member's card id>" }]`; drop the `accepted` form from the plan and from R1 M6's fix. Because the proof
is the player's drop, a member can be captured by a card another member carries only if the player dropped
that member's own card; keep one card per member and the shared tag only for the carry.

## Not run, and a note on numbering

The review's own missing-probe list (`reviews/EH_LODGE_R7_R1.md`, "The probes, and what they miss") names P5 as
the doom bar at Finish, P6 as the EP1 hold and P7 as two interest tags. This run followed the coordinator's
message instead (influence, two doors, capture proofs). Still open: the doom bar probe, the EP1 hold, and two
interest tags on one member (by code, `npc-needs.js:1888-1892` keeps the first tag whose weight beats the best
so far, so with equal weights the key order decides).

## P10: two interest tags on one member (own item and raffle card both in reach)

Run 2026-12-03, game 1231 (`swap-scenario-game.rb test_ko_countdown probe_lodge_p10 --unlock-all`, keyless
server :3056, headless bridge at 30 steps/s). Scenario moved to `tmp/delete/probe_lodge_p10-2026-12-03`. Three
rooms in a row, one member each, each room with its own drum (`accepts: lodge_raffle`, `useSeconds: 4`) and an
own-item target. Both items dropped by the player at the same spot, in one decision window: `_select` was held
(wrapped to return null) while both drops landed, then released, so neither item had a head start. Times are
needs-clock seconds, one sample each.

| Member | Own weight | Raffle weight | Runtime key order | First carry | Then |
|---|---|---|---|---|---|
| ma | 4 | 3 | `own_a`, `lodge_raffle` | **own item** (goto_item at 26.75) | card, from 37.75 |
| mb | 3 | 3 | `own_b`, `lodge_raffle` | **own item** (85.5) | card, from 95.25 |
| mc | 3 | 3 | `lodge_raffle`, `own_item_tag_c_long` | **raffle card** (137.5) | own item, from 149.25 |

**Verdict: PASS for the plan's rule, with two traps.**

- The rule works as `npc-needs.js:1888-1892` reads: a later tag replaces the best only if its weight is strictly
  higher (`!(it.weight > best.score)` skips it), so a higher own weight wins (ma), and on equal weights the
  first key wins (mb own, mc raffle). The loser is carried next, about 9 to 11 s later (own to card: ma 11.0 s,
  mb 9.75 s after the first use ended; card to own: mc 11.75 s). Nothing is lost.
- **Trap 1, key order is not the authored order.** I authored `lodge_raffle` first for ma and mb; the runtime
  `interests` held `own_*` first. `scenario_data` is `jsonb` (`db/schema.rb:42`), which stores object keys
  shortest first, then bytewise. A short own tag (`own_a`, 5 characters) therefore sorts before `lodge_raffle`
  (12), and a tag longer than 12 sorts after it (mc: `own_item_tag_c_long`, so the card won the tie). The
  authored order cannot be relied on, and ties are decided by tag length.
- **Trap 2, timing beats weight when the drops are not in one decision window.** With the drops a quarter of a
  second apart (no hold), the item dropped first was carried first, in both orders: own first then card (ma,
  game 1215, own item first), and card first then own item (ma, game 1222, card first at 125.0 s although own
  weighs 4). So a player who drops the raffle card and then, a tick or more later, the own item gets the card
  carried first. The weight rule only decides items that are in reach at the same decision.

Plan changes: (1) keep the plan's own-weight-above-raffle-weight rule (§6.4, `EH_LODGE_PLAN.md:954`) and state it
as the thing that decides, not the tie rule, since key order is not controllable (set own weight 4 or more, raffle
3, for all five members). (2) Rewrite the "same for all five, so the tie rule never decides it" aside to say the
tie rule is jsonb length order, and that an own tag shorter than 12 characters wins a tie. (3) Add to the L5
play check that the raffle card is a window at the member's turn, not a pre-emption: if the player drops the card
and the own item in separate ticks, the first drop is carried first, so the check should drop the card alone.
(4) The L0 gate on L5's raffle wiring is cleared.

Incidental: mc's card went to `drum_b` in the neighbouring room rather than its own `drum_c` (goto_target 140.25 to
145 s, 4.75 s against about 1.5 s for the others). The target is chosen nearest to the item with no room filter
(`npc-needs.js:3492-3494`), but I did not trace why the farther drum won; with one drum in the foyer this does not
arise in the lodge.

## P8: the tide at the verdict, the close and Finish

**Verdict: PASS** (two games on `scenarios/probe_lodge_p8`, a copy of `showcase_doom_bar_case` with every outcome-list
`doom_add` (including an added `onRightClear` one), the sluice mark's `confirm_action` and each mark's handler line (a
`hint`) carrying `globalVars.deduction_closed !== true`; `onClose` sets a flag only if `doom_level >= 98`). Games made
with `swap-scenario-game.rb` (no refusal); driven through the bridge, with the case calls made by the client's own
`window.deductionRuntime` (`recordVerdict`, `close`, `finishDebrief`) and rises by `__test.doom.add`.

- **Game A (wrong call, then a close at 98).** Hesketh accused wrongly: 10 to 45 at the verdict answer
  (`wrong_guilty`, the `gallery` mark crossed, its line shown). A browser top-up to 98 (`warden` crossed, line shown).
  Close: Rowe `missed_guilty` (his list holds `wrong_call`, +35). After the close and after Finish: server level 98 and
  client 98, unchanged; no `wrong_call` applied; no confirm; no end screen; `onClose` flag true (it read 98). A further
  non-case rise to 100 after the close crossed `sluice`: the mark latched (`crossed` held it, `doom_threshold_sluice`
  true), `doomEffects` was empty, no confirm and no line. Reload: level 100, closed, no confirm.
- **Game B (nobody named, level 98).** Both unnamed: Hesketh `right_clear`, Rowe `missed_guilty`, each list holding a
  `wrong_call` that would have taken 98 to 100 and offered the sluice confirm. Close and Finish: level 98 server and
  client, no confirm, no line, `onClose` flag true. Reload: 98, closed, no confirm.
- **Control:** unguarded, the close does rise: `tools/playtest/showcase/bridge-sc7c-wrong.jsonl` (C7) has Finish take
  45 to 80 through `onMissedGuilty`.

Plan changes: none to the design. L6 and DB-I are unblocked by P8; keep checklist row 18 as written. Notes for the
L6 simulator: (1) `onRightClear` holds `doom_add` fine, so the unnamed innocent's list needs the guard too (the plan
already says "every outcome-list `doom_add`"); (2) a mark crossed after the close latches in `crossed` and sets its
`doom_threshold_*` global, so triggers on the global (not on `doom_threshold:<id>`) would still fire: keep the
guard on those triggers, as row 18 says. Engine limit: none found. Not tested: a stale confirm from a second tab (DA-1),
and a close in the middle of a pending effect.
