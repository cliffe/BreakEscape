// lockType "story": the door gets no lock picture, since no key, code or tool opens it.
// Every other lock type keeps the picture it had.
// Run with: node test/js/story-lock-icon.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const file = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/systems/interactions.js');
const found = readFileSync(file, 'utf8').match(/^function getInteractionSpriteKey\(obj\) \{[\s\S]*?^\}$/m);
assert.ok(found, 'getInteractionSpriteKey found in interactions.js');
const spriteKey = new Function(`${found[0]}; return getInteractionSpriteKey;`)();

const door = (lockType, locked = true) => ({ doorProperties: { locked, lockType } });

test('a story door shows no picture', () => {
    assert.equal(spriteKey(door('story')), null);
});

test('other locked doors keep their picture', () => {
    const expected = { key: 'keyway', password: 'password', pin: 'pin', backup_recovery: 'password',
        biometric: 'fingerprint', rfid: 'nfc-waves', npc: 'keyway', flag: 'keyway' };
    for (const [lockType, key] of Object.entries(expected)) assert.equal(spriteKey(door(lockType)), key, lockType);
    assert.equal(spriteKey(door(undefined)), 'keyway');
});

test('an unlocked door shows nothing', () => {
    assert.equal(spriteKey(door('story', false)), null);
    assert.equal(spriteKey(door('pin', false)), null);
});
