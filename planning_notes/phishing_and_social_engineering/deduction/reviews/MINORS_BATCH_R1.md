# MINORS_BATCH_R1: delta review of 5f21b9086, 9312ee41e, 9ab3afbb0, 2356baf98

Reviewer: read-only (no code edits, no live games). Node 22. Date 3 Dec 2026.

## Verdict: PASS (no blockers; two minor notes)

## Proof run
- `bash -n` on bootstrap-check.sh and all 10 touched routes: all OK. `ruby -c scripts/validate_scenario.rb`: OK.
- `bin/test-js` passed: playtest-bootstrap-check, test-bridge-take-wait, validator-declared-top-level, validator-social-triggers,
  plus neighbours note-returns-to-container, container-shares, test-bridge-parses (7 files, 0 failed).

## 5f21b9086 bootstrap-check.sh in 14 bootstrap calls
- Routes still work when bootstrap succeeds: the filter reads stdin, prints nothing and exits 0 on a settled reply, so the
  discard-to-/dev/null behaviour is unchanged. It reads all of stdin (`cat`), so no SIGPIPE on cmd.sh.
- No caller parsed bootstrap output (all 14 sites were `>/dev/null`); none now relies on stdout.
- Path: the relative `tools/playtest/bootstrap-check.sh` needs cwd = repo root. All routes get it: a2b_lib.sh `cd`s to the
  root (a4, a6, m09_m1, m10_lib source it), m09_m3, m09_recruiter_hit_resume, note_preload_reload and se_dev `cd` themselves,
  and chat-background-shot and lighting-tour `cd` at line 16 and 35. Executable bit is set (rwxrwxr-x).
- Exit 3 and loops: no touched route (and no route in tools/phone_calls/routes) uses `set -e`; the two playtest scripts use
  `set -uo pipefail` without -e. So exit 3 only logs "BOOTSTRAP BLOCKED" to stderr and the route continues, as the header
  says. It cannot kill a loop. Where a `reload()` ends in the pipeline (a4, a6, m10_lib) the function returns 3 on a
  blocked bootstrap; no caller gates on `reload` (`gate`, `&&`, `||` checked), so this is harmless today. m09_m1 `reload`
  ends in `sleep 3` and always returns 0.
- confirmPending only appears when leaveConfirms (default true) meets a game confirm, i.e. deduction or doom scenarios;
  these phone-call routes target non-deduction missions, so the filter should stay silent for them.
- Minor 1: a route whose bootstrap now fails loudly still continues; that is by design but means the stderr line is easy to
  miss in routes with long output. Not a defect.
- Minor 2: the test greps only `"cmd":"bootstrap"` lines containing /dev/null; a route that builds the command string in a
  variable would escape it. No such route exists now.

## 9312ee41e playerRegen in the schema
Consistent with the engine. player-regen.js reads `delayMs, tickMs, hpPerTick, capFraction` plus `enabled`, and `false`
turns it off; the schema's oneOf (boolean enum [false] | object with exactly those five keys, additionalProperties false,
`^_` allowed) matches, and the new test derives the key list from the source so it will catch drift. Numbers are `minimum 0`;
the engine also rejects tickMs/hpPerTick/capFraction of 0 (returns null = off), which is a semantic nuance the schema does
not need to express. `capFraction` above 1 is clamped by the engine and accepted by the schema (fine). eh_lodge's erb emits
the same keys.

## 9ab3afbb0 validator exempts top-level trigger `||`
Tight. The exemption is `path.match?(/\Atriggers\[\d+\]\z/)`: anchored, so it covers only the condition of a top-level
trigger node, not `rooms.x.triggers[0]`, nor anything nested inside a trigger (its actions follow the :action rules, and an
item or lighting block inside a trigger action is still checked by its own context). The engine side is verified:
scenario-triggers.js line 113 calls `evaluateActionCondition`, which supports `||`. The test also checks DL16 still flags
`globalVars.a ||` (empty term), so malformed conditions are not hidden. Residual: nothing else in the generic check
validates a trigger condition's grammar beyond DL16; that is the stated intent.

## 2356baf98 take waits for container items
- New behaviour: when no item is drawn and the container minigame is active (with or without `.loading`), `take` polls every
  50 ms, up to 2 s (5 s when `.loading` was seen, as before), and returns as soon as items appear.
- Cost: only a container that is genuinely empty (all items taken, or an empty box) now costs 2 s before
  `no-takeable-items`, where it was immediate. The happy path is unchanged (items found at once skip the block).
  A non-container top minigame (note viewer) skips the wait and still returns `note-open` straight away.
- Flake risk: low. It only turns a race into a short wait. The 2 s total is far below cmd.sh's 60 s default and the bridge
  throttle. I found no route or test that takes repeatedly until it fails on an empty container or expects an immediate
  failure; the existing take-related tests (note-returns-to-container, container-shares, test-bridge-parses) pass. Anything
  that deliberately probes "container is empty now" via `take` will see a 2 s delay, so prefer a state read for that.
- Minor: after the wait on a container that is up but legitimately empty, the loop exits without a "settled" signal; fine.

## Findings summary
No blockers, no required changes. Two cosmetic notes above (stderr-only failure in routes without set -e; the grep test's reach).
