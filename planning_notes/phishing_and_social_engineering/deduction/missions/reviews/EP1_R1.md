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
