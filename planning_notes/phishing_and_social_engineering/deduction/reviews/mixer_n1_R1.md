# Mixer-match n1 change review (R1)

Scope: d7825bc89 (and E15, 81b80dc6f) on `mixer-match-board.js` and `mixer-match-model.js`. Read the diffs line by line.

## Checks

1. Backward compatibility, `skipFinalTrace` absent or false: identical, with one edge exception (minor 1).
   - `board.js:63` `md.skipFinalTrace === true` is false for absent, false or any non-boolean value.
   - `board.js:160-166`: `allMatched() && false` falls to the old `else if (allMatched())` branch, same text and no write. The `onTraced` write still happens only in `nameSlot` (`:178-181`).
   - `model.js:125,133`: the default `skipFinalTrace = false` makes `!skipFinalTrace` true, so the one-slot rule runs as before.
   - `board.js:72` passes `false`: same call result.
   - `board.js:323`: for a non-null slot the output is the old string, byte for byte after template expansion.
2. `skipFinalTrace` true cannot count a wrong set of links as solved.
   - `traced` is set only when `allMatched()` (`:114`, every required deposit has a match, `:160`).
   - Every entry in `matches` came from `evaluateLink(...).ok` (`:149-153`), and a withdrawal can match only one deposit (`:144-148`). So every link is rule-correct and none is reused.
   - The skipped rule is only the "all in one slot" authoring check in `checkCase` (`model.js:133`). The "exactly one candidate per required deposit" check stays (`:130`).
   - Residual: `checkCase` only warns (`board.js:73`), as before. Uniqueness is an authoring lint, not a gate.
3. m06_follow_the_money does not set `skipFinalTrace`. The `mixer_board` block starts at `scenarios/m06_follow_the_money/scenario.json.erb:99`, and the key appears nowhere in that folder. The only scenario using it is `scenarios/showcase_deduction_kit/scenario.json.erb:1143`. m06 has one shared slot (4471), so its finished panel is unchanged.

## Proof

- `bin/test-js` (Node 22) on all 7 tests naming mixer-match or blockchain-explorer: 7 of 7 pass. They are blockchain-mixer-match, engine-fixes-pass4b, escaping-shared-helpers, gnf-grid-missions-round1, minigame-consoles-fit, minigame-html-sweep-b and mixer-match-onmatched.
- Validator on `scenarios/m06_follow_the_money/scenario.json.erb` with `--no-graph --skip-ink`: 0 errors, 35 warnings, 3 acknowledged clues. Neither commit touches m06 or the validator, and the validator does not read the board JS, so the output at E15's commit must be the same. This is a logical comparison, not a re-run at E15.

## Findings

### Blocker
None.

### Major
None.

### Minor
1. `board.js:321-324`, default path edge: `slot === null` now drops the big line even when `skipFinalTrace` is off. This can happen only if the board reloads already traced (`init`, `:77-91`) with bad data, where it previously showed "<label> null". Arguably better, but not byte-identical. Tighten to `slot === null && this.skipFinalTrace` if strictness is wanted.
2. `board.js:324`: with `skipFinalTrace` and split slots, no `completionText` fallback prints "Every deposit came out in <label> null". The showcase fixture avoids this by supplying `completionText`. Guard the fallback, or make `completionText` required whenever `skipFinalTrace` is set.
3. `test/js/mixer-match-onmatched.test.mjs`, new test: `assert.ok(d)` asserts nothing, and the default-path-with-split-slots panel (minor 1) is untested.

## Count

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 0 |
| Minor | 3 |

## Outcome (minors fixed)

- Minor 1: the null-slot drop of the big line now applies only when `skipFinalTrace` is true. Default mode renders as before d7825bc89.
- Minor 2: with `skipFinalTrace`, a null slot and no `completionText`, the panel says "Trace complete." (no "null"). Default text is unchanged.
- Tests added to `test/js/mixer-match-onmatched.test.mjs` (one each). Mixer/blockchain test files all pass under Node 22.
