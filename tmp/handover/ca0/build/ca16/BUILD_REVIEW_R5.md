# ca16 build review, round 5 (final)

Delta review of `git diff 3049ae82c..HEAD` (e209e9ee0, f85e72e7a), against BUILD_REVIEW_R4.md and FIX_R4.md. Static trace plus the recorded live run (`scratchpad/ca16j/B/run.out`, `variant_B.json`). No server or browser run by me.

Run, all at HEAD f85e72e7a: validator 0 errors, 16 warnings (the five V3b self-read ones left are [2], [4] and Ross's intro, as FIX_R4 says); `tools/check_mapping_index_drift.rb main` 0 failures; ca16-anjali-signoff-ink 4, ca16-exchange-objectives 4, ca16-twin-anjali-signoff-ink 5, ca16-when-perceivable 4, social-ca16-engine-knobs 5, validator-social-triage-ca16-knobs 3, validator-exchange-line-length 5, global-sync-declared 20, event-mapping-order 5, all pass; ink routes r1-r6 exit 0, no FAIL. The validator regenerated dungeon_graph files; left unstaged.

Counts: 0 Blocker, 1 Major, 4 minor.

## Major

**M1. A reload after the exchange has started and before line 5 plus 5.5 s leaves Craig never asking.** scenario.json.erb:2702 (the [3] condition now needs `ca16_cooler_done === true`), :2786-2793 ([9] sets it). `heard_ca16_cooler_talk` and `npc_exchange_heard` are set at the first overheard line, not the end (npc-needs.js:3177-3186, 4636-4650), and an exchange already heard is never replayed (npc-needs.js:3083). So after a reload during the exchange (about 27 s) or in the 5.5 s after line 5 starts: `heard` true (persisted), `ca16_cooler_done` false, `ca16_craig_asked` false. The timers for [5] (45 s backstop), [6] (line 5 + 6 s) and [9] are in memory and gone. Nothing emits `npc_chatted ... :5` again, so [9] never runs. [2] and [4] need `!heard`. [3] needs `done`. No path asks. The 110 s timer `ca16_w2_t_craig` (:215) then sets `ca16_craig_choice` to "gone" and the player never gets the decision. R4's trace had this case covered by [3] on re-entry (15 s after the first room_entered post-reload); the new gate removed that cover. Same dead end if the exchange is cut short before line 5 and the player reloads before the backstop's 45 s.
Fix: append mapping [10] on `room_entered:open_plan`, condition `ca16_w2_live === true && heard_ca16_cooler_talk === true && !ca16_cooler_done && !ca16_craig_asked && ca16_craig_choice === ''`, `delayMs` 40000, `setGlobal {ca16_cooler_done: true}`, no bark. In a normal run it is a no-op (done is set by [9] first, so its re-check fails at fire time); after a reload it opens [3] 40 s later, after any exchange is over. Needs `ca16_cooler_done` already declared (it is). Append last, then run the drift check. Add a driver step: reload 10 s after the first exchange line, then expect one ask within about 90 s of re-entry.

## minor

**m1. Driver step g-reminder-gap-after-ask has about 2 s of slack against the 110 s Craig timer.** ca16-r2-variants.mjs:547-559. The reminder is 45 s after the quick re-entry at ask + 24 s, so it lands near ask + 69 s (507896 live). `ca16_w2_t_craig` (scenario.json.erb:215-223) starts at the W2 Look up and sets choice to "gone" at about 510 s in that run, and the reminder's `choice === ''` gate then closes. The recorded run won, the next may not. Fix: step out and in straight after the ask (within 2 s), so the reminder is near ask + 47 s, and keep the 80 s sleep shorter than the timer.

**m2. Two driver checks pass vacuously.** (a) g-reload-after-ask (ca16-r2-variants.mjs:561-573): by the reload `ca16_craig_choice` was already "gone" (run.out shows it), which gates every ask and reminder, so `within40s` and `within80s` empty prove nothing about reload and the flags comparison is trivially equal. FIX_R4 admits the reminder is not covered but still calls the step PASS. Check 2 (reminder after reload) therefore rests on the static trace below. (b) g-ask-after-exchange-no-overlap (:545): `lastEnd === null` passes with no exchange windows; g-walk-away's `started` covers this in practice. Fix for (a): reload within the first 30 s after the ask (needs a faster boot, or set the timer longer with a test knob), or assert `gBefore.ca16_craig_choice === ''` and fail otherwise.

**m3. [9]'s 5500 ms is a number tied to line 5's length, with 1 s of margin.** scenario.json.erb:2790. Line 5 is "And don't go reading anything into that." (craig_pickering.ink:56), speak window 4500 ms in the live run (variant_B.json: 432943 to 437443). Done at 5.5 s, line-5 ask at 6 s, so [3] can fire in the 0.5 s between them, which is fine (see Check 1). If the line is lengthened or the voiced clip outruns 5.5 s, [3] lands over it again, with no test to say so. Fix: a node test that reads the ink line and the mapping and fails if the estimated window plus 500 ms exceeds the delay, or accept and note in the landing notes.

**m4. BUILD_HANDOVER.md still carries the two claims FIX_R4 says are wrong, and step e leaves an open INFO.** BUILD_HANDOVER.md:240 (7.7 s from `whenPerceivable`, and "no variant_B.json was written"): e209e9ee0 only appended step e, f85e72e7a did not touch the file, and FIX_R4's "m3: correction to the handover" is in FIX_R4 only. Step e section (:243-251) matches `ca16e/result.md` (checked), but `ca16_box_sealed_show` false and the unclear sealed box (:249) is unresolved, and the section gives no HEAD hash. Fix: edit line 240 to point at FIX_R4 m3; resolve or log the sealed-box INFO as a human look item.

## Check 1: Craig's ask, traced

Mapping indexes on craig_pickering: [0] W1 bark, [1] needs, [2] first-visit ask (30 s, sets A and `_pre`), [3] re-entry (15 s, sets `_re`), [4] unheard repeat (4 s, sets A), [5] backstop 45 s (A, `_bk`), [6] line 5 + 6 s (A, `_l5`), [7] reminder on A (45 s), [8] reminder on `_re` (45 s), [9] done (5.5 s). A = `ca16_craig_asked`. Drift check clean, [9] is last.

- Self-reads: [3] sets `_re`, reads A, done. [5] sets A, `_bk`, reads `_pre`, `_re`, `_l5`. [6] sets A, `_l5`, reads `_pre`, `_re`, `_bk`. [7], [8] set nothing. [9] reads only `data.lineId`. [2] (sets A, reads `!A`) and [4] (sets A, reads `A === true`) are the only self-readers, as stated. Confirmed.
- Exactly once, by path:
  - Never heard: [2] at 30 s sets A and `_pre`; [5], [6] blocked by `_pre`, [3] by A. Hears the exchange afterwards: still blocked, [7] gives one reminder. One ask.
  - Stays through the exchange: line 5 start + 5.5 s done; +6 s [6] asks (sets A, `_l5`); [5], [3] fail their re-check. One ask.
  - Walks out and back: [3] scheduled by each room_entered once `heard`; a fire before done is dropped (live: dropped, [3] "stayed quiet"); a fire between 5.5 s and 6 s sets `_re`, then [6] and [5] drop on `!_re`; a fire after [6] drops on A. One ask. The delayed re-check is npc-manager.js:1559-1600 through :1714, and JS timers cannot both pass.
  - [5] first (exchange cut short, or a long walk): sets A, `_bk`; [6] drops on `_bk`; [3] drops on A. One ask.
  - Reload after an ask: A, `_re`, `_l5`, `_bk`, `_pre` and done persist; every ask blocked; one reminder per load (maxTriggers is not persisted, npc-manager.js:2601-2625). Reload before the ask: M1.
- 5500 against 6000: 5500 covers Sofia's last line (4500 ms live) with 1 s to spare, and leaves 500 ms before the line-5 ask, so [3] cannot fire between done and the ask without the ask being dropped; it asks once instead. Live g run: ask at 438967, last exchange window ended 437443 (1.5 s after), no overlap.
- Held-bark window on [2] and [4]: `fire()` waits while a minigame is open (npc-manager.js:963-969) and for `whenPerceivable`, then calls `_handleEventMapping` in the same tick, and the bark path shows at once (`_delayBark` with no barkDelay). The world bubble's own 250 ms `stillValid` check lets a line already being read finish (npc-world-bubbles.js:1003-1020), so the self-read does not cut the ask. A hold would need a minigame to open in the same tick; not something a player can hit. Noted, no action.

## Check 2: reminder after a reload, static

After a reload `room_entered:open_plan` re-emits, [7] (A true) or [8] (`_re` true) passes its schedule check if `choice === ''` and `heard`, waits 45 s, re-checks, holds for `whenPerceivable`, then barks once (maxTriggers reset on load). Reload takes 60-100 s, so it is always at least 45 s after the ask. [7] and [8] exclude each other (A and `_re` never both true: [3] needs `!A`; [5] and [6] need `!_re`). Sound by trace; the live run could not reach it (m2).

## Check 3: globals

All four new globals declared at scenario.json.erb:122-125, default false; `global-sync-declared` passes. Each setGlobal writes its own key; nothing sets a structure, so nothing is re-sent as a whole (player-state delta rule). No ink or mission.json file reads them.

## Check 4: mapping order

[9] is the tenth entry, appended last; no existing index moved (the diff only edits fields in place). Drift check 0 failures, event-mapping-order 5/5.

## Check 5: driver g1-g4

- g1 g-walk-away-no-double-ask (:544): count of craigAsks, waited 60 s for a first plus 20 s, regex `what do you reckon` excludes the exchange line. Sound; the 20 s is under the 45 s reminder delay, so a reminder cannot be counted as a second ask.
- g2 g-ask-after-exchange-no-overlap (:545): sound apart from the vacuous null case (m2b). Live: 1.5 s after the last window.
- g3 g-reminder-gap-after-ask (:559): logic right, timing fragile (m1).
- g4 g-reload-after-ask (:573): vacuous in the recorded run (m2a).

## Check 6: step e section

Matches `ca16e/result.md` line for line (checks, timings 15 s against guard 1b at scenario.json.erb:2063, 23.5 s; the not-run list). Open items in m4.
