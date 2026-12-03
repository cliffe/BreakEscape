// Parity for the server lure judge (BreakEscape::LureJudge, lib/break_escape/lure_judge.rb): for the narrow
// target shape (trusts ["*"], requiredFactors ["pretextRelevant"]), the browser judge evaluateMessage in
// systems/phish-rules.js must say `landed` exactly as the shared fixtures record. The Ruby half
// (test/lib/break_escape/lure_judge_test.rb) asserts LureJudge reaches the same verdicts, so a change to
// either judge that is not mirrored fails a red test.
// Run with: bin/test-js test/js/lure-judge-parity.test.mjs

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'lure-judge-parity-'));
writeFileSync(join(dir, 'phish-rules.mjs'), readFileSync(join(here, '../../public/break_escape/js/systems/phish-rules.js')));
const { evaluateMessage } = await import(pathToFileURL(join(dir, 'phish-rules.mjs')).href);

const fx = JSON.parse(readFileSync(join(here, '../fixtures/files/lure_parity/cases.json'), 'utf8'));
const ctx = { accounts: fx.accounts, people: fx.people, templates: fx.templates };

test('the fixture has cases of both verdicts', () => {
  assert.ok(fx.cases.some((c) => c.landed === true));
  assert.ok(fx.cases.some((c) => c.landed === false));
});

for (const kase of fx.cases) {
  if (kase.unsupported) continue; // outside the narrow shape: the server refuses it, the browser judges it as factors
  test('browser judge matches recorded verdict: ' + kase.name, () => {
    const result = evaluateMessage(fx.targets[kase.target], kase.message, ctx);
    assert.equal(result.landed, kase.landed);
    // The open check passes at once for trusts "*", so only the pretext decides.
    assert.equal(result.open.opened, true);
  });
}
