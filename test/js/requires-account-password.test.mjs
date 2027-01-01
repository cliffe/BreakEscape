// requiresAccountPassword: which keyring rows count as holding an account's password.
import assert from 'node:assert/strict';
import { holdsAccountPassword } from '../../public/break_escape/js/systems/requires-item-hint.js';

const row = (extra) => ({ id: 'x', account: { npcId: 'bob' }, ...extra });
assert.equal(holdsAccountPassword('bob', []), false);
assert.equal(holdsAccountPassword('bob', undefined), false);
assert.equal(holdsAccountPassword('bob', [row({ kind: 'hash' })]), false);
assert.equal(holdsAccountPassword('bob', [row({ kind: 'password', source: 'cracked', password: 'x' })]), true);
assert.equal(holdsAccountPassword('bob', [row({ kind: 'capture', password: 'x' })]), true);
assert.equal(holdsAccountPassword('amy', [row({ source: 'cracked' })]), false);
console.log('requires-account-password: ok');
