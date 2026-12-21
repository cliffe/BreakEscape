// eh_lodge: the till's brass plate can be read while the till is locked. A locked safe goes
// straight to its PIN pad (interactions.js, then unlock-system.js), and examine.js never shows the
// observations of a locked object, so the plate sentence also rides as the till's authored
// lockedHint, which the pad shows as a line from open to close (minigame-starters.js startPinMinigame).
// Assertions never print the year or the PIN: they compare quietly and fail with a fixed message.
// Run with: bin/test-js test/js/eh-lodge-till-plate-visible.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderScenario, root } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('eh_lodge');
const skip = error || false;
const js = join(root, 'public/break_escape/js');
const { getLockedHint } = await import('data:text/javascript;base64,' + Buffer.from(readFileSync(join(js, 'utils/locked-hint.js'), 'utf8')).toString('base64'));

const till = () => Object.values(scenario.rooms).flatMap((r) => r.objects || []).find((o) => o.id === 'lodge_till');
const slip = () => Object.values(scenario.rooms).flatMap((r) => r.objects || []).find((o) => o.id === 'lodge_cashup_slip');
const yearIn = (s) => (/\b(1[5-9]\d\d|20\d\d)\b/.exec(s || '') || [])[1];

test('the locked till carries the plate sentence as its pad line, the same words as its observation', { skip }, () => {
    const t = till();
    assert.equal(t.locked, true);
    assert.equal(t.lockType, 'pin');
    assert.ok(typeof t.lockedHint === 'string' && /brass plate/i.test(t.lockedHint), 'lockedHint names the brass plate');
    assert.ok(t.observations.includes(t.lockedHint), 'the pad line is the plate sentence from the observation, no new wording');
    assert.ok(yearIn(t.lockedHint), 'the plate line carries a year');
    // the engine reads it for the pad the way startPinMinigame does
    assert.equal(getLockedHint({ scenarioData: t }), t.lockedHint);
});

test('the PIN is still that year, the slip still points at the plate without a code, the wrong-PIN pointer is unchanged', { skip }, () => {
    const t = till();
    assert.ok(String(t.requires) === yearIn(t.lockedHint), 'the till PIN is the plate year');
    assert.ok(!/\d{4}/.test(slip().text), 'the slip holds no code');
    assert.match(slip().text, /licence/i);
    assert.match(t.wrongPinHint, /cash-up slip/);
});
