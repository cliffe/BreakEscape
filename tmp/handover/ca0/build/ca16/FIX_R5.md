# ca16 build review R5 fixes

## M1: reload mid-exchange left Craig never asking
Reviewer's [10] (set cooler_done after 40 s) is not enough alone. After a reload the first `room_entered:open_plan` schedules [3], whose condition needs `ca16_cooler_done === true` at schedule time and again at fire time. Done is still false then, so [3] is dropped, and [10] setting done 40 s later has nothing to open it until the player leaves and re-enters.

Design (smallest that works): new LAST mapping [10] on `room_entered:open_plan`, 40000 ms, maxTriggers 1, whenPerceivable, the same "She'd know, wouldn't she? What do you reckon?" ask with ask cue. It gives the ask itself and sets `ca16_craig_asked` and its own flag `ca16_craig_asked_rl` (new global, declared false).
- Condition: w2_live, choice '', `heard_ca16_cooler_talk === true`, and none of `_pre`, `_re`, `_bk`, `_l5`, `_rl`. It does not read `ca16_cooler_done`, so it is not tied to the done mapping, and it never reads `ca16_craig_asked`.
- Normal run: [10] is not scheduled on the first entry (heard is false then). On a walk-out and back after heard, it is scheduled but [6] (line 5 + 6 s), [5] (45 s backstop) or [3] (15 s) has set its flag by 40 s, so it drops at fire time.
- Mid-exchange reload: heard persisted, no ask flag set, so [10] asks 40 s after re-entry. The exchange does not replay (an exchange already heard is not replayed, npc-needs.js:3083), and a full exchange is about 27 s plus line 5, so 40 s sits after any exchange line.
- Never twice: [5] and [6] now also need `!_rl`, so whichever of the three fires first blocks the others at their fire-time re-check (single-threaded timers). [3] is blocked by `asked`, which [10] sets. After a reload following any ask, its flag persists and blocks every ask; [7] gives one reminder (it reads `asked`).
- The one self-read is `_rl` (needed so a reload after the [10] ask does not ask again). To stay at 16 warnings I removed the redundant `setGlobal ca16_craig_asked: true` from [4] (its condition already requires asked === true), which removes [4]'s V3b self-read. Net warnings 16. [2] and Ross's intro remain.
- Rejected: a shorter [10] delay that only sets done. It leaves [3] dead on that entry.

## m1 driver: reminder gap
g-reminder-gap-after-ask now steps out and in 1.5 s after the first ask is seen, then polls for the reminder (ends near ask + 50 s, well before the 110 s Craig timer at about ask + 70 s).

## m2 driver
- g-ask-after-exchange-no-overlap now needs at least one exchange window (no vacuous null).
- New step g-reload-precondition-choice-open fails unless `ca16_craig_choice === ''` and asked is true before the reload; g-reload-after-ask step also requires choice '' before. Limit: after the gap step the reload happens near ask + 55 s, so the reminder after reload (45 s later) falls past the timer's "gone" at about ask + 70 s, and only "no new ask, flags unchanged" is proven live. The reminder-after-reload is still by static trace (R5 Check 2). A reload and a gap check cannot both fit inside the 110 s timer in one run.
- New g-mid-precondition and g-reload-mid-exchange-one-ask (env `G_MID=1`, VARIANT=B): reload 8 s into the exchange (needs an exchange window, heard true, done false, asked false, choice ''), then expects exactly one Craig ask at 38 s or more after re-entry, no exchange line after the reload overlapping it, asked true and choice '' after. It replaces the walk-away block in that run, since the exchange can only be heard once per game, so VARIANT=B runs twice on two fresh games (plain, then G_MID=1).

## m3: node test
test/js/ca16-craig-ask-timing.test.mjs (3 tests). The engine has a per-line estimate for exchange bubbles (`exchangeLineMs` in npc-needs.js: 2.5 s base plus 50 ms per character, capped at 6 s). The test asserts [9]'s delay is at least that estimate for line 5 plus 500 ms and under the line-5 ask delay, pins the ink line order, and pins [10] (last, 40 s or more, guarded by every ask flag, [5] and [6] yield to it). The voiced clip length is not known to the engine, so the live window (about 4500 ms) stays a driver check.

## m4: correction for BUILD_HANDOVER.md (CA0 to apply; I did not edit that file)
Replace the claim at line 240 (7.7 s from `whenPerceivable` hold, and "no variant_B.json was written") with: the 7.7 s was not a whenPerceivable hold. `room_entered:open_plan` is re-emitted on a gap pass-through (rooms.js:3203-3250), so one fired about 3 s after the walk-out began; the mapping's 15 s pending timer ran from that first event, so the ask came at 405.0 s, not 15 s after the return at 412.3 s. `variant_B.json` does exist (4684 bytes). See FIX_R4.md m3. Also log the unclear sealed box (`ca16_box_sealed_show` false) from step e as a human look item.

## Tests (HEAD before the live run)
Validator 0 errors, 16 warnings; mapping drift 0 failures; ca16-anjali-signoff-ink 4, exchange-objectives 4, twin-anjali-signoff-ink 5, when-perceivable 4, social-ca16-engine-knobs 5, validator-social-triage-ca16-knobs 3, validator-exchange-line-length 5, ca16-craig-ask-timing 3, global-sync-declared 20, event-mapping-order 5; ink routes 592 routes, 0 failed.

## Live proof (keyless :3410 from this worktree, stopped; games via new-game.sh, BE_SPRITE=female_office_worker_v2; code at 1d655946f, driver fix ced170b19)
Evidence dir: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16k/ (Bmid/ = mid-exchange run, game 14945; B/ = plain run, game 14944, first attempt; B2/ = plain run, game 14955, after the driver fix). Games 14942 and 14943 were created by mistake and not used.
- Bmid (G_MID=1): g-mid-precondition PASS (3 exchange windows heard, heard true, done false, asked false, choice ''); g-reload-mid-exchange-one-ask PASS: exactly one ask 39.8 s after re-entry, no exchange line after the reload, asked true, choice '' (ask at 77539 vs re-entry 37726).
- B (first attempt): all g steps PASS except g-reload-after-ask-one-reminder-no-new-ask FAIL, a driver bug: after the reload, game time resumed and the Craig timer set choice to "gone" inside the 80 s window, so the flags comparison differed on that one key. Reminder was seen 47.4 s after reload, no new ask. Fixed in ced170b19 (compare without choice, require '' or 'gone').
- B2 (rerun, all g steps PASS): g-walk-away-no-double-ask (one ask at 414173), g-ask-after-exchange-no-overlap (last exchange end 412642, no overlap, 6 windows), g-reminder-gap-after-ask (reminder 50 s after the ask, none within 35 s), g-reload-precondition-choice-open, g-reload-after-ask-one-reminder-no-new-ask (flags unchanged bar choice, nothing in 40 s, one reminder 47.8 s after reload).
- Note: the reminder after reload was exercised live after all. Game time stands still during the reload, so the 110 s timer did not shut the gate; this corrects the "static trace only" limit written above for m2.
