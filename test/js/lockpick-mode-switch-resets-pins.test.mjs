// Switching between picking and keys drops every pin, so it must also drop the tension, the
// count of set pins and the overpicked state. The old reset kept the count, so a player could
// set four pins of five, switch to the keys and back, and open the lock by setting one more.
// Run with: node --max-old-space-size=2048 test/js/lockpick-mode-switch-resets-pins.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'mode-switch-reset-'));
writeFileSync(join(dir, 'lock-configuration.mjs'), readFileSync(join(js, 'minigames/lockpicking/lock-configuration.js'), 'utf8'));
const { LockConfiguration } = await import(pathToFileURL(join(dir, 'lock-configuration.mjs')).href);

const HIGHLIGHTS = ['shearHighlight', 'setHighlight', 'bindingHighlight', 'overpickedHighlight', 'failureHighlight'];
const graphic = () => ({ visible: true, setVisible(v) { this.visible = v; } });
function lock() {
    const pin = (index, extra) => ({
        index, currentHeight: 20, keyPinHeight: 12, driverPinHeight: 8, overpickingTimer: 5, isSet: false, isOverpicked: false,
        ...Object.fromEntries(HIGHLIGHTS.map(h => [h, graphic()])), ...extra,
    });
    const calls = [];
    return {
        calls,
        pins: [pin(0, { isSet: true }), pin(1, { isSet: true }), pin(2, { isOverpicked: true })],
        lockState: { tensionApplied: true, pinsSet: 2, currentPin: {} },
        wrenchGraphics: { clear() {}, fillRect() {}, fillStyle(c) { calls.push(`wrench ${c.toString(16)}`); } },
        pinVisuals: { updatePinVisuals: () => calls.push('visuals') },
        pinMgmt: { updateBindingPins: () => calls.push('binding') },
    };
}

test('the count of set pins and the tension go with the pins', () => {
    const p = lock();
    new LockConfiguration(p).resetPinsToOriginalPositions();
    assert.equal(p.lockState.pinsSet, 0);
    assert.equal(p.pins.filter(x => x.isSet).length, 0);
    assert.equal(p.lockState.tensionApplied, false);
    assert.equal(p.lockState.currentPin, null);
    assert.deepEqual(p.calls.filter(c => c.startsWith('wrench')), ['wrench 888888'], 'the wrench is drawn released');
});

test('an overpicked pin is free again, with no red highlight left', () => {
    const p = lock();
    new LockConfiguration(p).resetPinsToOriginalPositions();
    for (const pin of p.pins) {
        assert.equal(pin.isOverpicked, false);
        assert.equal(pin.overpickingTimer, null);
        assert.deepEqual([pin.currentHeight, pin.keyPinHeight, pin.driverPinHeight], [0, 0, 0]);
        assert.deepEqual(HIGHLIGHTS.filter(h => pin[h].visible), []);
    }
});

test('a lock with no wrench or optional highlights drawn still resets', () => {
    const p = lock();
    delete p.wrenchGraphics;
    for (const pin of p.pins) for (const h of HIGHLIGHTS) delete pin[h];
    new LockConfiguration(p).resetPinsToOriginalPositions();
    assert.equal(p.lockState.pinsSet, 0);
});
