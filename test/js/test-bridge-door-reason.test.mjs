// enterRoom's failure reason when a door click does not open the door (test-bridge/door-reason.js).
// Run with: bin/test-js test/js/test-bridge-door-reason.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { doorNotOpenReason, isLockMinigame, isConversationMinigame } from '../../public/break_escape/js/systems/test-bridge/door-reason.js';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');

test('no minigame: door-did-not-open', () => {
    assert.equal(doorNotOpenReason(null).reason, 'door-did-not-open');
});

test('real lock minigames report door-locked', () => {
    for (const id of ['lockpicking', 'lockpicking-phaser', 'pin', 'password', 'rfid', 'fingerprint-reader', 'ble-scanner']) {
        assert.equal(doorNotOpenReason({ id, type: 'X' }).reason, 'door-locked', id);
    }
});

test('non-lock minigames report blocked-by-minigame with the name', () => {
    for (const id of ['person-chat', 'phone-chat', 'mail-client', 'container']) {
        const r = doorNotOpenReason({ id, type: 'X' });
        assert.equal(r.reason, 'blocked-by-minigame', id);
        assert.equal(r.details.minigame, id);
        assert.match(r.hint, new RegExp(id));
    }
});

test('conversation detection', () => {
    assert.ok(isConversationMinigame({ id: 'person-chat' }));
    assert.ok(isConversationMinigame({ id: 'phone-chat' }));
    assert.ok(!isConversationMinigame({ id: 'pin' }));
    assert.ok(!isLockMinigame({ id: 'person-chat' }));
});

test('every lock id is a registered minigame scene', () => {
    const reg = readFileSync(join(js, 'minigames/index.js'), 'utf8');
    const src = readFileSync(join(js, 'systems/test-bridge/door-reason.js'), 'utf8');
    const ids = [...src.match(/LOCK_MINIGAME_IDS = new Set\(\[([\s\S]*?)\]\)/)[1].matchAll(/'([a-z-]+)'/g)].map(m => m[1]);
    for (const id of ids) assert.ok(reg.includes(`registerScene('${id}'`), id);
});

test('enterRoom wires the helper', () => {
    const idx = readFileSync(join(js, 'systems/test-bridge/index.js'), 'utf8');
    assert.match(idx, /doorNotOpenReason\(mg\)/);
    assert.doesNotMatch(idx, /mg \? 'door-locked'/);
});
