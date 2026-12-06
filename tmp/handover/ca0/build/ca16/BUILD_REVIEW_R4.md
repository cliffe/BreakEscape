# ca16 build review, round 4

Delta review of `git diff 69c004c2f..HEAD` (fd0afacab, bc4ea206d, c465d11f2, 23b51b6f8), against BUILD_REVIEW_R3.md and the "R2 live follow-up" section of BUILD_HANDOVER.md. Static, plus the recorded live data from the B rerun (`scratchpad/ca16i/B/variant_B.json`). No server or browser run by me.

Run: validator 0 errors, 18 warnings (same as before; the run regenerated the dungeon graph files, which I reverted); `check_mapping_index_drift.rb main` 0 failures; ca16 node tests all pass (anjali-signoff-ink 4, exchange-objectives 4, twin-anjali-signoff-ink 5, when-perceivable 4, social-ca16-engine-knobs 5, validator-exchange-line-length 5, validator-social-triage-ca16-knobs 3); ink routes r1 to r6 exit 0, no FAIL. Learner copy: the diff adds no learner text; grep of scenario.json.erb and the ca16 ink for "Break Escape", "red team", "authorised exercise", "fictional firm", "Cybersecurity" finds nothing.

Counts: 0 Blocker, 1 Major, 4 minor.

## Major

**M1. The re-entry ask [3] can land over Sofia's closing line, the R2 M1 problem on the walk-away path.** scenario.json.erb:2696-2709 (delayMs 15000, no tie to the exchange ending). Live g data: Sofia's line 5 started at 419018 and runs 4500 ms (variant_B.json speaks), Craig's ask showed at 420033, so 1015 ms into the line and 3.5 s before it ended. The bc4ea206d change fixed the double ask but not this. The count was 1, so the driver step passes on count alone (see m4). Fix: gate [3] on the exchange being finished. Cheapest: append mapping [9] on `npc_chatted:ca16_op_cooler` with `data.lineId === 'ca16_cooler_talk:5'`, no delay, `setGlobal ca16_cooler_done`, and add `&& globalVars.ca16_cooler_done === true` to [3]. A player who returns before line 5 then gets the line-5 ask (6000 ms after the line) instead, still once. Index [9] goes last; run the drift check. Alternative: give [3] a delay long enough to outlast the exchange (exchange runs about 25 s from the first line), which is cruder.

## minor

**m1. The reminders [7] and [8] have no minimum gap after the ask.** scenario.json.erb:2754-2777. Ask at line 5 + 6 s, player steps out and back in at once, and the same bark repeats 15 s after the re-entry, inside the ask cue's 45 s window. Exactly-once holds for the ask itself; the reminder is by design a repeat. Optional: an `ca16_craig_asked_at`-style guard is overkill, so just accept it, or make the reminder delay 30 s. Not a blocker.

**m2. V3b warnings 40 and 41 are the real thing and now sit on two mappings that read two flags.** scenario.json.erb:2726-2738 (45 s backstop) and 2741-2753 (line 5) set `ca16_craig_asked` and read it. `_barkStillValid` (npc-manager.js:1610-1618) re-runs the condition with the current globals and, unlike `_heldMappingStillValid` (:1350-1375), does not undo the mapping's own writes. If the bark is held after the mapping fires (a minigame opens between fire and show, or the knot story is still loading), the release check fails on its own `!ca16_craig_asked`, the bubble is dropped, the flag stays true and Craig never asks. [3] avoided this by setting `_re`. Small window, but the warning was right. Fix: have these two set a third flag (for example `ca16_craig_asked_ex`) and have [7] read it with `||`-free pairs, or accept and note it in the landing notes.

**m3. The handover's explanation of the 7.7 s is wrong, and its "no variant_B.json" claim is false.** BUILD_HANDOVER.md:240 (and 23b51b6f8). See the section below. `variant_B.json` exists (4684 bytes, same second as run.out).

**m4. The driver's g step proves a count, not the mechanism.** tools/playtest/ca0_proofs/ca16-r2-variants.mjs:535-537. The regex fix (`/what do you reckon/i`, lines 452, 535, 569) is correct: all three asks end in "What do you reckon?" (craig_pickering.ink:26, 28 and the mapping barks), and Craig's own exchange line 1, "Same new job, d'you reckon?" (ink:52), does not match. But the step passes on `asks.length === 1` only. It does not check that the ask is not inside a Sofia speak window, which M1 would have caught, and nothing live covers [7], [8] or a reload after an ask. Fix: add to the step the check `ask.t >= lastSofiaEnd` using `speaks()`, and a variant that sits through the exchange, waits for the ask, walks out and back and expects exactly one reminder.

## Check 1: the double-ask guard, traced

- Global: `ca16_craig_asked_re` at scenario.json.erb:121, default false. Fine. Set only by [3] (:2701).
- [3] (:2696-2709): condition adds `!ca16_craig_asked`, sets `_re` instead of `ca16_craig_asked`. The backstop (:2727) and line-5 (:2742) conditions add `!ca16_craig_asked_re`. Each now reads the flag the other sets and sets only its own, so the exchange of flags is symmetric.
- Why it works: `_scheduleDelayedMapping` checks the condition now and `fire()` calls `_handleEventMapping`, which runs `_mappingWouldFire` again (npc-manager.js:1714), so a mapping scheduled before the other fired is cancelled at its due time. JS is single-threaded, so two timers due together cannot both pass. A mapping held by `whenPerceivable` (:963-969, retry 500 ms, :161) also goes through the same re-check when it finally fires.
- [7] and [8] (:2754-2777) were appended last (indexes 7 and 8 on Craig's list, which has 9 mappings). Drift check 0 failures; the diff shows no reorder.
- A and `_re` cannot both be true: [3] needs `!A` at fire, line 5 and the backstop need `!_re`, and `_re` needs `heard`, which makes [2] (`!heard`) unable to set A afterwards. [4] (:2712) sets A only when `!heard`, same argument. So [7] and [8] cannot both fire.

Paths:
- Stay through the exchange: line 5 ends, +6000 ms the line-5 ask sets A. The 45 s backstop and any pending [3] find `!A` false and drop. One ask. Reminder [7] fires 15 s after the next `room_entered:open_plan`. OK.
- Walk away and come back: [3] is scheduled by the first `room_entered:open_plan` after `heard` is true; `pending.has(eventKey)` (:955) ignores later room_entered events while it is pending, so the 15 s runs from that first event, not from the return. If line 5's ask fires first, [3] drops. If [3] fires first (the live g case), line 5 and the backstop drop. One ask either way. But see M1 for the overlap.
- Never hear the exchange: `heard` stays false, [2] fires the 30 s first-visit backstop, sets A. `npc_exchange_heard` never emits; the line-5 mapping still sees `npc_chatted` for an unheard line (npc-needs.js:4647/4702 emit for all lines) but `!A` blocks it. If the player never entered with `!heard` true before line 5 (no [2] scheduled), line 5 asks unheard, with the "She'd know" bark, which refers to a conversation the player did not hear. Pre-existing, not new in this delta; minor and not graded.
- Reload at each point. Timers are in memory and lost; the bark-only mappings' `maxTriggers` counts are not persisted (`exportTriggeredEvents` keeps only `persist` ones, set when a conversation closes, npc-manager.js:2601-2625); the globals A, `_re` and `heard` are. Before any ask, `heard` true: the post-reload `room_entered` emit schedules [3] and asks once. After an ask: A or `_re` blocks every ask mapping, and [7] or [8] re-fires as a reminder 15 s after the reload (maxTriggers reset). That is a reminder after each reload, which the Mission Brief note says is intentional. A reload inside the 1.5 s `requestSoon` window after an ask would lose the flag and Craig would ask once more; ignore. After the choice, `ca16_craig_choice !== ''` gates everything.

## Check 2: the 7.7 s

The delay clock for [3] started about 405.0 s, not at the return. 420033 - 15000 = 405033 on the same `performance.now` clock (barks, speaks and `nowT` all use it; "That's a yes, then" shows at 415017 against a speak at 415015). The return was read at 412299 and the walk back takes about 2 s (leave 402079 + walk + shot + 6000 sleep + walk = 10220 ms), so the room entry on return was about 411-412 s. A schedule at the return would fire near 426.5 s.

So a `room_entered:open_plan` was emitted about 3 s after the walk-out began, while the player was leaving. rooms.js:3203-3250 emits it whenever `detectedRoom` changes from the last value, and a gap or doorway sets `currentPlayerRoom` to '' (:3227), so stepping out through the gap and being detected as open_plan again re-emits it. The test bridge's `enterRoom` is a real walk (test-bridge/index.js:1268-1330), so it crosses the same gap. That is a hypothesis; the log line `⏳ room_entered:open_plan for craig_pickering fires in 15000ms` with a timestamp would settle it, and the driver does not capture console. The handover's alternative (a hold by `whenPerceivable` until the player was back) does not fit: a held fire retries every 500 ms and shows within 0.5 s of becoming perceivable, which would be near 412 s, and `perceivable` is true while Craig is on camera, not only in the same room (ask-cue.js:74-79).

Does it matter to the player? The timing itself does not: one ask, inside the 45 s cue window, nothing lost. What it exposes is M1: [3] counts from any room_entered, not from the exchange end, so the ask can land on Sofia's line.

## Check 4: the cap-timer explanation

Correct. `exportState` (scenario-timer-dispatcher.js:195-204) returns `elapsedMs = now - startTime` (whole clock) and `started[id] = now - startedAt` (run time of that timer). 10512 ms before, 17980 ms after: +7468 ms, equal to the elapsedMs change, so it kept running. A restart would have shown a value under the reload gap. The restore at :100-118 rebuilds `startedAt` from the saved run time. The 180 s `elapsedMs` is the clock, not the 150000 ms cap at scenario.json.erb:193. No change needed.

## Check 3: driver regex

Correct for the three sites (lines 452, 535, 569). See m4 for what it still does not assert.
