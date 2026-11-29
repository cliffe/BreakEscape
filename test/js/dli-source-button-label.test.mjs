// The drug library's verification source buttons name their source (sis01 reading fix R1, A8).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const js = readFileSync('public/break_escape/js/minigames/drug-library-integrity/drug-library-integrity-minigame.js', 'utf8');
const erb = readFileSync('scenarios/sis01_healthcare/scenario.json.erb', 'utf8');

test('source button text comes from the source, with REFERENCE as the default', () => {
  assert.match(js, /source\.buttonLabel \|\| 'REFERENCE'/);
  assert.equal((js.match(/\[\$\{btnLabel\}\]/g) || []).length, 2);
  assert.doesNotMatch(js, />\[REFERENCE\]</);
});

test('sis01 gives each verification source its own button label', () => {
  assert.match(erb, /"buttonLabel":\s+"READ MAR CHART"/);
  assert.match(erb, /"buttonLabel":\s+"READ DATASHEET"/);
});

test('the locked RESTORE button says why when clicked (sis01 reading R2 D3)', () => {
  assert.match(js, /aria-disabled="true"/);
  assert.doesNotMatch(js, /id="dli-restore-btn" \$\{\(!allConsulted && !restored\) \? 'disabled'/);
  assert.match(js, /Read both sources first\./);
  // unlocked: the real handler is still attached
  assert.match(js, /allConsulted && !restored\) \{\s*const restoreBtn[^]*?_onRestore\(\)/);
});
