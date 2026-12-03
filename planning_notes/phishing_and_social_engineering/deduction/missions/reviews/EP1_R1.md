# EP1 review, round 1 (commit 9c69dea44)

Fresh, adversarial, read-only review of "Lodge EP1: a confirm before the first punch on a suspect records the
verdict (d17)", against the lodge plan §8.1 (EP1 bullets and rev 8 m3), §15 G20 and owner answer d17. Reviewer:
Opus 5.5, 3 Dec 2026.

Kind of game: the deduction board is an opt-in engine feature (SAFETYNET: Eldritch Hacker's lodge is the first
user). Standard: a scenario without `social.deduction` is untouched (§4.10, invariant 10); the server judges
every verdict.

Line numbers are at 9c69dea44. HEAD (108a1b943) has the same `player-combat.js`, `deduction-runtime.js`,
`deduction-strings.js` and `notifications.js` (`git diff 9c69dea44 HEAD` is empty for them). The commit also
swept in another session's `sameWord` hunk in `deduction-model.js`; ad1766b8a already took it out. Checked, no
finding.

## Verdict

The core is sound. The gate is opt-in, the confirm comes before any damage with "Not yet" first and focused,
"Fight" goes through the server's existing `/deduction/verdict` route, and a later knockout adds no second
verdict. One **major**: an existing deduction proof (bridge D-fail) punches a calm suspect and now leaves the
fight confirm open, so a later step clicks the wrong confirm. Five minors.

## Severity table

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | |
| Major | 1 | EP1-R1-1 |
| Minor | 5 | EP1-R1-2, EP1-R1-3, EP1-R1-4, EP1-R1-5, EP1-R1-6 |
| Trivial | 1 | EP1-R1-7 |

## Findings

### EP1-R1-1 (major): bridge D-fail leaves the fight confirm open and later clicks "Fight" by mistake

`tools/playtest/se/bridge-deduction-d-fail.jsonl:53-58`. Step 53 presses F at calm Chen (a suspect in
`test_social_deduction_d`, attacks on, strict) and waits for `ded_kow:ded_d_chen`. With EP1, the first press
opens the fight confirm instead. While the confirm is up, the modal holds the game's keys, so the remaining
presses do nothing. `ded_kow` is never set, so the step falls back to emitting `npc_attacked` itself. Step 55
`debugKO` records the `ko` verdict while the confirm is still on screen. Step 58's `click .game-confirm-ok`,
meant for the door's "Wait for the stop?", then finds the fight confirm first in the DOM. The click presses
"Fight", which hits the `'changed'` path and shows "You can't start that now." The door confirm stays open
(if it opened at all under the modal), and `d_stop_2` waits time out. I checked this by reading the files, not
with a live run (this review is read-only). No other bridge punches a suspect (grep of `tools/playtest/se`).
**Smallest fix:** rewrite steps 53 to 56. Press F once, wait for `.game-confirm-overlay`, then
`click .game-confirm-ok` ("Fight"). Assert a `ko` verdict at once, with `ded_fight:ded_d_chen` true and Chen
hostile. Drop the first-punch toast wait (EP1-R1-7). Keep `debugKO` and assert the verdict is unchanged (no
second one).

### EP1-R1-2 (minor): "Fight" waits on the server with no time limit

`public/break_escape/js/systems/deduction-runtime.js:1024-1028`. `startFight` awaits the queued
`request('verdict', …)` with no limit. `ApiClient.post` has no timeout, and `recordVerdict` races its job
against `verdictLimitMs` (:424-427). A slow or hung POST, or a long job ahead of it in the one queue, has two
effects:
- `fightAsking` stays set. Every later punch at any calm suspect is held with no feedback, because
  `startFight` returns `'asking'`.
- A late `recorded: true` lands the fresh hit wherever the player now is (see EP1-R1-3).

**Smallest fix:** race the enqueued job against `verdictLimitMs`, as `recordVerdict` does. On the limit,
`warn(S.fightRefused)` and return `{ started: false, reason: 'limit' }`. A late recorded answer still updates
`kase`, so the next punch passes the gate and lands as an ordinary punch.

### EP1-R1-3 (minor): the fresh hit does not check reach again

`public/break_escape/js/systems/player-combat.js:500-502` (with `landPunch` at :33-54). The confirm can stay
open for any length of time. NPCs keep walking while the modal holds only the player's keys. On "Fight",
`landPunch` damages the suspect wherever they are, even across a wall or a room. The plan asks for a fresh
hit, but a hit that lands out of reach looks like a bug. **Smallest fix:** in the `.then`, check the suspect's
sprite again with `bodyOverlapsCone(...)` (or the punch range plus some slack) and `wallClearFrom`. If the
suspect is out of reach, still call `setNPCHostile` and emit `npc_attacked` (the verdict is recorded and the
fight has started), but skip `applyDamage`.

### EP1-R1-4 (minor): strict cases lose "A wrong one loses the mission."

`public/break_escape/js/systems/deduction-runtime.js:1019` and `deduction-strings.js:104`. Before EP1, the
first punch on a suspect in a `rigidity: "strict"` case gave the toast `firstPunchNotice(S, true, …)`, which
ends "A wrong one loses the mission." EP1 puts the confirm in front of that punch, and the fresh hit lands
after the verdict, so `onFirstPunch` (:986-993) returns at `kase.verdicts[s]` and the toast no longer shows.
The default confirm text never mentions the strict loss, so in fixture D a fight that loses the mission is now
the only verdict route with no strict warning. **Smallest fix:** when the mission has not overridden
`fightConfirm`, add `S.firstPunchStrict` to the default text where `rigidity === 'strict'`. Pin it with one
test.

### EP1-R1-5 (minor): the debrief's "Named by starting a fight." depends on a client write after the answer

`deduction-runtime.js:1028` writes `ded_fight:<s>` only once the answer arrives. `deduction-model.js:502-507`
reads that global to choose the line. If the server stores the verdict and the answer is lost, or the page
reloads first, the debrief says "Verdict: cultist (knocked out)" for a member who was never knocked out.
Starting the fight again does not repair it: the gate passes for a named member, so no repeat request runs.
**Smallest fix (client only):** write `ded_fight:<s>` just before the request, and clear it when the answer
is not `recorded`. `byFight` already requires a `ko` kind, so a stale mark cannot mislabel another kind. A
cleaner fix, which needs the server owner, is to store `source` in the server's verdict record and have the
debrief read it.

### EP1-R1-6 (minor): a suspect who turns hostile during the confirm gets a wrong "You can't start that now."

`deduction-runtime.js:1022-1023`. If the suspect becomes hostile while the confirm is open (an ink line or a
behaviour turns them on the player), "Fight" re-checks the gate, gets `'pass'`, and warns `S.fightRefused`,
while the fight is plainly on. This is harmless (the next punch lands with no naming, as for any suspect who
attacks first) but the message is wrong. **Smallest fix:** if `hostileNow(s)` is true at that point, return
`{ started: false, reason: 'hostile' }` with no toast.

### EP1-R1-7 (trivial): the first-punch toast is now nearly unreachable

`deduction-runtime.js:986-993`. With attacks on, the confirm and the verdict now come before
`npc_attacked:<s>` with `wasFriendly: true` can fire. The toast shows only when a calm suspect has a pending
`ded_pv` (the gate passes on `isLocked`). Leave it for now, or remove it in a later cleanup. Either way, the D
bridge must stop waiting for it (EP1-R1-1).

## The checks asked for

**1. Opt-in (invariant 10).** The gate runs only through `window.deductionRuntime`, which is set only by
`installDeductionRuntime` when `social.deduction` is an object (`deduction-runtime.js:115-116, 1225`;
`game.js:1926`). `fightGate` also passes non-suspects, attacks-off games and closed cases. m01's Derek, and the
hostile paths in m04, m05, m06, m07 and m10 (ink `hostile` tags, `npc_attacked:*` eventMappings), run in
scenarios with no `social.deduction`, so they take the unchanged branch. That branch is a `landPunch` per hit
with the same steps in the same order: `setNPCHostile`, emit `npc_attacked` with `wasFriendly: true`, then
`applyDamage`. The one change for everyone is that a swing now collects all its hits before applying any.
Hostility does not spread synchronously between NPCs (`setNPCHostile` callers checked), so the result is the
same. The test "no case … (m01 Derek)" pins it. All 10 scenarios with `social.deduction` are deduction
fixtures, showcases or the lodge.

**2. Correctness.**
- The confirm appears before any damage, hostility or `npc_attacked` (`player-combat.js:490-507`). "Not yet"
  is placed first and focused, Esc means "Not yet" (`notifications.js:1241, 1312, 1323`), and cancelling
  lands nothing.
- "Fight" posts `kind: 'ko', value: 'guilty', source: 'fight'` to the existing route. The server grades it,
  runs the outcome lists and refuses on a closed case, an existing verdict, or attacks off
  (`deduction_case.rb:356-392, 644-658`). The server ignores `source`, so it stays the judge.
- No double verdict: `onKO` → `recordVerdict` is refused locally as "verdict already given" (:363). The test at
  `deduction-fight-gate.test.mjs:194-214` emits `npc_ko` after "Fight" and pins this.
- A member already named (any kind, or a pending verdict) and a closed case get no confirm, and the punch
  behaves as before.

**3. Edge cases.**
- Input: keyboard F (`player.js:352`), right-click (`game.js:2376`), clicking a hostile NPC
  (`interactions.js:965, 2461`) and the touch HUD all reach `attack()` → `punch()` → `checkForHits`, so all
  are gated. BE has no gamepad input (no Gamepad code in `public/break_escape/js`).
- A suspect who is hostile first: excluded by both `!h.isHostile` and `hostileNow`, so the punch lands and
  the verdict comes at the knockout (as the plan says). EP1-R1-6 covers a suspect who turns hostile during
  the confirm.
- Reload mid-confirm: nothing has been written yet, so the game comes back clean. A reload after "Fight" is
  EP1-R1-5.
- Two suspects in one swing: the whole swing is held and the nearest suspect is asked about. One confirm at a
  time (`fightAsking`). Tested.

**4. Tests.**
- At 9c69dea44, in a scratch export: the 2 new gate tests, `notifications-plain-default` and
  `social-deduction-board-model` pass. So do `combat-input`, `combat-room-rule`, `punch-cone`,
  `punch-seated-pair`, `social-hearts-no-combat`, `npc-hostile-config`, `social-deduction-runtime`,
  `social-deduction-runtime-events`, `phone-defer-combat` and `hostiles-hidden-music`.
  `network-terminal-hostile` and `phone-defer-combat-mapping` pass in the worktree; they could not load
  their helper files in the scratch export.
- With the 5 source files put back to 9c69dea44^ and the tests kept: `deduction-fight-gate` fails 10 of 10,
  `deduction-fight-gate-combat` fails 3 of 7 (the 4 that still pass are the unchanged paths),
  `notifications-plain-default` fails the `safeFirst` test, and `social-deduction-board-model` fails the EP1
  debrief test and the override-count test. The tests fail when the fix is reverted.
- Not covered: the strict text (EP1-R1-4), a hung request (EP1-R1-2), reach after the confirm (EP1-R1-3),
  and the bridge (EP1-R1-1).

## Outcomes (fix round, 3 Dec 2026)

- **EP1-R1-1 fixed.** `bridge-deduction-d-fail.jsonl` steps 53-55 now press F until the fight confirm is up (or ask `startFight` as the console), check its text (name, cost, strict line), click "Fight", then assert a `ko` verdict with `ded_fight:ded_d_chen` and Chen hostile. `debugKO` then follows with the verdict unchanged. `deduction-d-fail` passes 42/42 via `run-suite.sh` on port 3065. The same punch pattern in `tools/playtest/showcase/bridge-sc2-ko.jsonl` (Quist) fixed the same way; `sc2-ko` passes 18/18. No other bridge punches a calm suspect (the rest use `debugKO` or emit events only).
- **R1-2 fixed.** `startFight` races the queued verdict against `verdictLimitMs`; on the limit it warns "You can't start that now." and returns `reason: 'limit'`. A late answer still updates the case.
- **R1-3 fixed.** After "Fight", `player-combat.js` re-checks cone and wall (`stillInReach`); out of reach, the suspect still turns hostile and `npc_attacked` fires, but no damage lands (`landPunch` skips damage at 0).
- **R1-4 fixed.** The default confirm gets `firstPunchStrict` appended for `rigidity: "strict"`; a mission's own `fightConfirm` is used as written.
- **R1-5 fixed (client).** `ded_fight:<s>` is written before the request and cleared on a refused or failed answer. On the time limit it is kept, since the request may still land late.
- **R1-6 fixed.** A suspect hostile after the confirm returns `reason: 'hostile'` with no toast.
- **R1-7** left as is.
- **Fight wording.** New string `kindFight` ("started a fight"): the "Verdict recorded" toast (source `fight`) and the board's locked line and verdict line (`ded_fight:<s>` set) use it instead of "knocked out".
- Tests: new cases in `deduction-fight-gate.test.mjs` (limit, strict, mark order and clearing, hostile, toast), `deduction-fight-gate-combat.test.mjs` (reach) and `social-deduction-board-model.test.mjs` (locked wording). All pass with the existing gate, combat, runtime, board-model and notification tests. (The board-model edit and its test went into HEAD inside another session's commit.)

## Round 2 (Opus delta)

Delta review of the R1 fixes: ee98d7ec9 (runtime, strings, combat, gate tests, both bridges), 246e24ffb
(bridge regex, outcomes) and the board-model hunk and test that went in with 074104850. Reviewer: Opus 5.5,
3 Dec 2026, read-only. Line numbers are at 246e24ffb. Kind of game: opt-in engine feature (the lodge is the
first user); a scenario without `social.deduction` must be untouched.

### Verdict

R1-1, R1-2, R1-4 and R1-6 are closed, and the fight wording covers every place "knocked out" showed. One
**major**: the R1-3 reach re-check measures from the wrong origin, so the fresh hit after "Fight" never does
damage, even when nobody moved. The stubbed cone in the test and the bridge's hostility-only assertion both
hide it. Three minors and two trivials. Because there is a major, the next round goes back to Opus.

### Severity table

| Severity | Count | Ids |
|---|---|---|
| Blocker | 0 | |
| Major | 1 | EP1-R2-1 |
| Minor | 3 | EP1-R2-2, EP1-R2-3, EP1-R2-4 |
| Trivial | 2 | EP1-R2-5, EP1-R2-6 |

### Findings

#### EP1-R2-1 (major): `stillInReach` uses the sprite centre, so the fresh hit never lands

`public/break_escape/js/systems/player-combat.js:58-66` against `:433-443`. `checkForHits` puts the cone's
origin at the player's feet (`window.player.y + footOffsetY`, 31 px on an atlas, 23 px on a legacy sprite).
`stillInReach` passes `window.player.y` (the sprite centre) to `bodyOverlapsCone`. `punchRange` is 32
(`config/combat-config.js:50`), so moving the origin up 31 px moves it nearly a whole reach away. I checked
this with the real `bodyOverlapsCone` and `stillInReach`
(`/data/tmp/scratch/ded-EP1R2/cone.mjs`): the player is at (100,100) and an 18x10 body sits 22 px from the
player's feet. For right, left, down and up, the swing is a hit and `stillInReach` is false. So every
confirmed fight takes the `landPunch(…, 0)` branch (`:517-518`). The suspect turns hostile and
`npc_attacked` fires, but the plan's "fresh hit" does no damage. Neither check catches this:
- The combat test stubs `bodyOverlapsCone` to a flag (`deduction-fight-gate-combat.test.mjs:56`), so the
  origin is never tested.
- The D bridge asserts only hostility (step 55).

**Smallest fix:** compute the origin once (an `originOf(player)` helper returning `{x, y + footOffset}`),
use it in both `checkForHits` and `stillInReach`, and add a combat test that uses the real cone:
- nobody moved: damage lands;
- the suspect stepped 40 px away: no damage, still hostile.

#### EP1-R2-2 (minor): after the time limit, a late answer, or a second fight, gives an inconsistent state

`deduction-runtime.js:1032-1052`. Tracing the timeout path:
1. "Fight" is clicked and the request is slow. At `verdictLimitMs` the player sees "You can't start that
   now." and gets `started: false`, so combat lands nothing and the suspect stays calm. `ded_fight:<s>`
   stays true, and `fightAsking` is cleared in `finally`.
2. The answer then lands with `recorded: true`. The case gets a `ko` verdict and the toast says
   "Verdict recorded: <name>, started a fight", but no fight started and the suspect is still calm. Board
   and debrief say "started a fight" too.
3. Worse: during that window `fightGate` still returns `'confirm'`. It reads `kase.verdicts` and `ded_pv`,
   and the fight path writes neither. A second punch then opens a second confirm, and "Fight" writes the
   mark and queues a second request behind the first. The first records. The server refuses the second as
   `'verdict already given'` (`deduction_case.rb:649`, `recorded: false`), and the job clears
   `ded_fight:<s>` (`:1036`). The end state is a `ko` verdict that was named by a fight, but the mark is
   gone, so the board and debrief say "knocked out" for someone who was never knocked out (R1-5's bug, by
   another route). The player also sees a second "You can't start that now."

**Smallest fix:**
- Keep a per-suspect "fight in flight" flag until `job` settles. While it is set, `fightGate` returns
  `'pass'`, or `startFight` returns `'asking'` with no confirm.
- In the job, clear the mark only when no verdict is now held (`!kase.verdicts?.[s]`).
- Optionally, when a late answer is recorded, start the fight (hostile + `npc_attacked`, no damage) so the
  toast is true.

Add one test with a resolvable, slow stub: time out, punch again, then resolve.

#### EP1-R2-3 (minor): the R1-5 test does not fail on revert, and a lost answer still clears the mark

- **Test.** `test/js/deduction-fight-gate.test.mjs:297-311`. With the three source files put back to
  ee98d7ec9^ in an export, this test still **passes**:
  - `marks[0] === true` holds when the old code writes after a recorded answer.
  - The second assertion (`indexOf(...) < length`) is always true.
  - A refused answer leaves the global undefined in both versions.

  "Written before the request" and "kept on timeout" are not pinned. **Fix:** in the stub's `verdict`
  handler, record `g['ded_fight:ded_x']` at the moment of the request and assert it is true. With a hung
  stub, assert the mark is still true after `reason: 'limit'`.
- **Behaviour.** When `request` throws (no status, a 5xx, a dropped connection after the server stored the
  verdict), `enqueue` returns `{ error }`, and `:1050` and the late handler clear the mark. That is the
  "answer is lost" case R1-5 named, so only the reload case is fixed. **Fix:** when `out.error` and
  `keepsEntry(out.error)`, keep the mark. A stale mark is harmless without a `ko` verdict (`byFight` needs
  one, `deduction-model.js:504`). The cleaner fix is still the server-side `source`.

#### EP1-R2-4 (minor): the SC2 bridge asserts no hostility, and the D bridge's console path cannot pass

- `tools/playtest/showcase/bridge-sc2-ko.jsonl:9` checks `ko` and `ded_fight:sc2_collector`. It does not
  check that Quist is hostile, which the R1 fix and this round's brief require. Add
  `window.__s.hostile('sc2_collector')`.
- `tools/playtest/se/bridge-deduction-d-fail.jsonl:53`, the fallback for when no punch reaches Chen: the
  bridge calls `deductionRuntime.startFight` itself. Nothing then lands a hit, so Chen never turns hostile,
  and step 55's `isNPCHostile(...) === true` fails. The same applies to SC2 once it asserts hostility. The
  bridges pass only through the real-punch path, and neither returns `__punch`, so a run doesn't show which
  path it took. **Fix:**
  - in the fallback, accept "not hostile" (it was asked, not earned) or call `setNPCHostile` the way combat
    does;
  - log `__punch` in the step's `ck` detail.
- **Grep.** No other bridge or test punches a calm case suspect. The other deduction bridges
  (`bridge-deduction-a*.jsonl`, `bridge-sc2-*.jsonl`) only read hostility or use `debugKO`.
  `pressKey('f')` appears only in m01, m05, m07 and m10 tools, none of which has a case. Of the JS tests,
  only `deduction-fight-gate-combat` installs a runtime stub.

#### EP1-R2-5 (trivial): the "Not yet" test lost an assertion

ee98d7ec9 removed `assert.equal(t.g['ded_fight:ded_x'], undefined)` from the "Not yet" test
(`deduction-fight-gate.test.mjs:~170`). The code still writes nothing on "Not yet", so the assertion would
pass. Put it back, since it pins "no global" from the test's own title.

#### EP1-R2-6 (trivial): a mark left by a reload can mislabel a later knockout

If the page reloads between writing `ded_fight:<s>` and the answer, and the server never stored the verdict,
the mark stays. If that suspect is later knocked out after attacking first (a `ko` from `onKO`, source
`ko`), the board and debrief say "started a fight". This is rare. `onKO` could clear `ded_fight:<s>` before
it calls `recordVerdict`.

### The checks asked for

1. **EP1-R1-1: closed.** Both bridges press F until `.game-confirm-overlay` shows, click `.game-confirm-ok`,
   and assert a `ko` verdict and `ded_fight:<s>`. D also asserts Chen hostile, the strict line, and no
   second verdict after `debugKO`. SC2 does not assert hostility (R2-4). The step 53 regex now uses `[.]`
   (246e24ffb). The old step 58 clash is gone, because the fight confirm is answered before the door
   confirm. Grep: no other punch on a calm suspect (R2-4).
2. **Minor fixes:**
   - **Time limit (R1-2):** closed. The race uses `verdictLimitMs`, warns, returns `'limit'`, and the next
     punch asks again (tested; on revert the test hangs and is cancelled). The late-answer state is R2-2.
   - **Reach (R1-3):** reopened as R2-1 (wrong origin).
   - **Strict line (R1-4):** closed. `firstPunchStrict` starts with a space, and a mission's own
     `fightConfirm` is left as written. The bridge checks the text live.
   - **Mark (R1-5):** written before the request, cleared on a refusal, kept on the time limit and cleared
     later if the late answer is not recorded. A late landing can still leave things inconsistent (R2-2),
     and a lost answer still clears the mark (R2-3).
   - **Hostile (R1-6):** closed. `reason: 'hostile'` with no toast and no request.
   - **Wording:** closed. `kindWord` is used in the runtime's "Verdict recorded" toast (`:373`, source
     `fight` → `kindFight`) and in the board's `lockedMark` and `verdictLine` (`deduction-model.js:222`).
     The debrief uses `debriefNamedByFight` (`:504-509`). `outcomeToast` (reveal now) and the view's
     `verdictKind` (`deduction-view.js:707`, test state only) show no kind word. The server has no
     "knocked out" strings for a verdict.
3. **Opt-in: holds.** The gate is reached only through `window.deductionRuntime`
   (`player-combat.js:502-503`), which is installed only with `social.deduction`
   (`deduction-runtime.js:115-116`, `game.js:1927`). The 11 scenarios that carry it are the lodge,
   showcases and test fixtures. m01, m04, m05, m06, m07 and m10 have none. The one shared change, `if
   (damage > 0)` in `landPunch`, cannot fire for an ordinary punch: `punchDamage` falls back to the config
   value when a mode's damage is 0. `stillInReach` is used only on the gated path. The m01 Derek test passes.
4. **Tests fail on revert: partly.** I used a `git archive` export (`/data/tmp/scratch/ded-EP1R2/rev`) and
   put `deduction-runtime.js`, `deduction-strings.js` and `player-combat.js` back to ee98d7ec9^. The board
   model's fight-word line was put back by hand.
   - These fail: R1-2 (hangs, cancelled), R1-4, R1-6, the toast wording, the R1-3 combat test, and the
     board model's locked-line test.
   - The **R1-5 test passes on revert** (R2-3). The R1-3 test fails on revert but cannot catch R2-1.

   At HEAD, all pass:

   | Test | Passed |
   |---|---|
   | `deduction-fight-gate` | 15/15 |
   | `deduction-fight-gate-combat` | 8/8 |
   | `social-deduction-board-model` | 44/44 |
   | `notifications-plain-default` | 17/17 |
   | `social-deduction-runtime` | 53/53 |
   | `social-deduction-runtime-events` | 31/31 |
   | `combat-room-rule` | 17/17 |
   | `punch-cone` | 4/4 |
   | `npc-hostile-config` | 5/5 |
   | `punch-seated-pair` | 3/3 |
   | `combat-input` | 3/3 |

### Round 2 outcomes (fixes)

- **R2-1:** `punchOrigin(player)` (player-combat.js) is the one origin, used by `checkForHits` and `stillInReach`, which still calls the real `bodyOverlapsCone`. New combat tests use the real cone with a real `PlayerCombat`: nobody moved, the hit lands (22 px below the feet); stepped 40 px away, hostile and `npc_attacked` with no damage.
- **R2-2:** `fightPending` is per suspect and lasts until the request settles; a second punch gets `reason: 'asking'` with no confirm and no request. The mark is cleared only when no verdict is held. A late recorded answer starts the fight (`lateFight`: hostile + `npc_attacked`, no damage), so "started a fight" is true. Test: time out, punch again, then resolve.
- **R2-3:** the R1-5 test uses a slow stub and checks the mark at the moment the request goes out; a dropped connection (no status) keeps the mark; a refusal clears it. The hung-request test asserts the mark stays after `limit`.
- **R2-4:** both bridges lost the console shortcut (a punch that never reaches the suspect fails the step) and now assert hostile and `hp < maxHP` after "Fight". Bridge results are below.
- **R2-5:** "Not yet" asserts no `ded_fight` global again. **R2-6:** left for the server-side `source` (rare).
