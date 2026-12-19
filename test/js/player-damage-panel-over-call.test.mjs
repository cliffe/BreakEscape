// A hit while the Notepad or Casebook is open over a call (player-damage-interrupt.js): over a
// non-forced call it counts as the player's own close (the call comes back); a knock-out, or a hit
// over a forced call, takes the normal route (the panel closes as a failure and the call is released).
// Run with: node test/js/player-damage-panel-over-call.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '../../public/break_escape/js/systems/player-damage-interrupt.js');
const dir = mkdtempSync(join(tmpdir(), 'player-damage-panel-'));
writeFileSync(join(dir, 'interrupt.mjs'), readFileSync(src, 'utf8'));
const { closeMinigameOnDamage } = await import(pathToFileURL(join(dir, 'interrupt.mjs')).href);
console.log = () => {};

function over(callParams) {
    const fw = { currentMinigame: null, closes: [] };
    fw.forceCloseMinigame = () => { fw.currentMinigame = null; };
    fw.currentMinigame = {
        _sceneType: 'notes',
        params: { returnTo: { sceneType: 'phone-chat', onOwnClose: true, _parentParams: callParams } },
        complete(success) { fw.closes.push({ success, own: this.closedByPlayer === true }); fw.currentMinigame = null; },
    };
    return fw;
}

test('a hit on the panel over a non-forced call is the player\'s own close, with the hit notice', () => {
    const fw = over({ ringerCall: { id: 'c' } });
    const notes = [];
    const r = closeMinigameOnDamage(10, { framework: fw, notify: (...a) => notes.push(a) });
    assert.equal(r, false);
    assert.deepEqual(fw.closes, [{ success: false, own: true }]);
    assert.equal(notes.length, 1);
});

test('a knock-out over a non-forced call releases it (normal close, not an own close)', () => {
    const fw = over({ ringerCall: { id: 'c' } });
    closeMinigameOnDamage(100, { framework: fw, notify: () => {}, ko: true });
    assert.deepEqual(fw.closes, [{ success: false, own: false }]);
});

test('a hit over a forced call releases it (normal close)', () => {
    const fw = over({ ringerCall: { id: 'c' }, disableClose: true });
    closeMinigameOnDamage(10, { framework: fw, notify: () => {} });
    assert.deepEqual(fw.closes, [{ success: false, own: false }]);
});

test('a panel with no call under it still closes on a hit as before', () => {
    const fw = over(undefined);
    fw.currentMinigame.params.returnTo.onOwnClose = false;
    assert.equal(closeMinigameOnDamage(10, { framework: fw, notify: () => {} }), true);
    assert.deepEqual(fw.closes, [{ success: false, own: false }]);
});
