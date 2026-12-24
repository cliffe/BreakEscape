// __test.minigame.completeLockpick (test-bridge/minigames.js) must not return until the lock reads
// open. The starter's onComplete awaits the server's /unlock answer and unlockTarget clears the lock
// 100 ms after that, so a caller that went straight on to `enter` saw door-locked once and then
// succeeded (eh_lodge cloakroom, game 19062). The real minigames.js is imported; its siblings are stubbed.
// Run with: bin/test-js test/js/test-bridge-complete-lockpick-waits.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '../../public/break_escape/js/systems/test-bridge');
const dir = mkdtempSync(join(tmpdir(), 'bridge-lockpick-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const sys = join(dir, 'systems/test-bridge');
mkdirSync(sys, { recursive: true });
mkdirSync(join(dir, 'utils'), { recursive: true });
writeFileSync(join(sys, 'minigames.js'), readFileSync(join(src, 'minigames.js'), 'utf8'));
writeFileSync(join(sys, 'input.js'),
    'export const sleepFrames = async () => {};\nexport const sleep = (ms) => new Promise(r => setTimeout(r, ms));\n' +
    ['clickElement', 'disabledState', 'typeInto', 'keyDown', 'keyUp'].map(n => `export const ${n} = () => {};`).join('\n') + '\n');
writeFileSync(join(sys, 'log.js'), 'export const logAction = () => {};\n');
writeFileSync(join(sys, 'state.js'), 'export const activeMinigameSummary = () => null;\n');
writeFileSync(join(dir, 'utils/overlay-open.js'), 'export const openWorkstationPopup = () => {};\n');
writeFileSync(join(dir, 'utils/display-dashes.js'), 'export const displayDashes = (s) => s;\n');

const { minigameBridge } = await import(pathToFileURL(join(sys, 'minigames.js')).href);

function rig(lockable, { applyAfterMs = null } = {}) {
    const mg = {
        keyMode: false,
        params: { lockable },
        getTestState: () => ({ nestedCanvas: true, lockableName: 'Cloakroom' }),
        complete() {
            window.MinigameFramework.currentMinigame = null;
            if (applyAfterMs !== null) setTimeout(() => {
                if (lockable.doorProperties) lockable.doorProperties.locked = false;
                else if (lockable.scenarioData) lockable.scenarioData.locked = false;
            }, applyAfterMs);
        }
    };
    globalThis.window = {
        MinigameFramework: { currentMinigame: mg },
        inventory: { items: [{ scenarioData: { type: 'lockpick' } }] },
        breakEscapeConfig: { testBridge: true }
    };
}

test('a door lock: returns only once doorProperties.locked is false', async () => {
    const door = { doorProperties: { locked: true } };
    rig(door, { applyAfterMs: 120 });
    const r = await minigameBridge.completeLockpick();
    assert.equal(r.ok, true);
    assert.equal(r.unlockApplied, true);
    assert.equal(door.doorProperties.locked, false, 'the lock was already open when the call returned');
    assert.equal(r.hint, undefined);
});

test('an item lock reads scenarioData.locked', async () => {
    const item = { scenarioData: { locked: true } };
    rig(item, { applyAfterMs: 60 });
    const r = await minigameBridge.completeLockpick();
    assert.equal(r.unlockApplied, true);
    assert.equal(item.scenarioData.locked, false);
});

test('an already-open lock returns straight away', async () => {
    const door = { doorProperties: { locked: false } };
    rig(door);
    const t0 = Date.now();
    const r = await minigameBridge.completeLockpick();
    assert.equal(r.unlockApplied, true);
    assert.ok(Date.now() - t0 < 500);
});

test('a lock that never opens: ok:true, unlockApplied:false, with a hint (after the wait)', { timeout: 20000 }, async () => {
    const door = { doorProperties: { locked: true } };
    rig(door);
    const r = await minigameBridge.completeLockpick();
    assert.equal(r.ok, true);
    assert.equal(r.unlockApplied, false);
    assert.match(r.hint, /still reads locked/);
});

test('no lockable on the minigame: unlockApplied is null, nothing waits', async () => {
    rig(null);
    const r = await minigameBridge.completeLockpick();
    assert.equal(r.ok, true);
    assert.equal(r.unlockApplied, null);
});
