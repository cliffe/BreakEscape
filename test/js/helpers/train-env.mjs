// The environment for a train script (tools/playtest/train-check.sh, train-tier.sh, tools/pre-pr.sh) that a test
// runs against its own throwaway repo. The outer train's settings must not reach it:
//   - TRAIN_CHECK_TIER, TRAIN_TIER_BASE, MAPDRIFT_BASE: would force the nested tier or point its diff at a ref
//     the throwaway repo lacks.
//   - TRAIN_CHECK_SKIP_* (the bot's rerun flags, any group): the nested run would skip steps and exit PARTIAL.
//   - TRAIN_CHECK_LOCK_ONLY, TRAIN_CHECK_PRINT_LOCK: dry modes that stop the nested run early.
//   - SHELL_X, SHELL_X_* and MERGE_BATCH: the outer train's shell X switch and settings.
//   - TESTS_LOCK: the outer train's lock; a nested run that needs one sets its own.
//   - TEST_JS_TIMINGS: the outer bin/test-js's timings file, which a nested bin/test-js would write into.
//   - TRAIN_CHECK_OVERLAP, TRAIN_CHECK_RAILS_BESIDE_JS, TRAIN_CHECK_SMOKE_BESIDE_JS and their *_MIN_MB floors:
//     the outer train's step-order switches; a train run with them at 0 would change the order the nested
//     train-check tests assert.
//   - TRAIN_TIER_GATE, TRAIN_TIER_GATE_MAX_AGE, TRAIN_CHECK_PRINT_TIER: the ruby tier's gate file and age limit,
//     and the print-tier dry mode (#224); they would change the tier the nested run picks.
//   - NODE_TEST_CONTEXT: node --test sets it in its children; a nested bin/test-js that inherits it prints
//     binary v8 output, so the summary gets no Files:/Failed: lines.
//   - HEAVY_SLOT_*: the outer run's slot, skip switch and settings (tools/heavy-slot.sh).
// A test that wants one of these in the nested run sets it explicitly on the returned object.
export const OUTER_TRAIN_VARS = ['TRAIN_CHECK_TIER', 'TRAIN_TIER_BASE', 'MAPDRIFT_BASE', 'SHELL_X', 'MERGE_BATCH',
    'NODE_TEST_CONTEXT', 'TRAIN_CHECK_LOCK_ONLY', 'TRAIN_CHECK_PRINT_LOCK', 'TESTS_LOCK', 'TEST_JS_TIMINGS',
    'TRAIN_CHECK_OVERLAP', 'TRAIN_CHECK_OVERLAP_MIN_MB', 'TRAIN_CHECK_RAILS_BESIDE_JS', 'TRAIN_CHECK_RAILS_BESIDE_MIN_MB',
    'TRAIN_CHECK_SMOKE_BESIDE_JS', 'TRAIN_TIER_GATE', 'TRAIN_TIER_GATE_MAX_AGE', 'TRAIN_CHECK_PRINT_TIER'];
export const OUTER_TRAIN_PREFIXES = ['TRAIN_CHECK_SKIP_', 'SHELL_X_', 'HEAVY_SLOT_'];

export function trainEnv(env = process.env) {
    return Object.fromEntries(Object.entries(env).filter(([k]) =>
        !OUTER_TRAIN_VARS.includes(k) && !OUTER_TRAIN_PREFIXES.some((p) => k.startsWith(p))));
}
