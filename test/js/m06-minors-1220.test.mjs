// m06 minors (PX recheck, 20 Dec): text and mapping fixes that routes cannot reach.
// Run with: node --test test/js/m06-minors-1220.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const base = join(root, 'scenarios/m06_follow_the_money');
const erb = readFileSync(join(base, 'scenario.json.erb'), 'utf8');
const phone = readFileSync(join(base, 'ink/m06_phone_agent_0x99.json'), 'utf8');
const phoneInk = readFileSync(join(base, 'ink/m06_phone_agent_0x99.ink'), 'utf8');

// The erb mapping object that contains `needle`, cut at the nearest enclosing braces.
function mappingAround(needle) {
    const at = erb.indexOf(needle);
    assert.ok(at >= 0, 'present in erb: ' + needle);
    const start = erb.lastIndexOf('            {', at);
    const end = erb.indexOf('\n            }', at);
    return erb.slice(start, end);
}

test('m1: the wordlist pickup sets its flag and sends no second HaX text about the list', () => {
    const m = mappingAround('"found_password_lists": true');
    assert.ok(!/sendTimedMessage/.test(m), 'pickup mapping sends no text');
    assert.ok(!erb.includes('Her list is the words people here pick'), 'removed text gone');
});

test('m3: the corridor line no longer says the minder holds the key to the door', () => {
    assert.ok(!phone.includes('has the key to Satoshi'), 'key clause gone');
    assert.ok(phone.includes("The minder's at Satoshi's door tonight"), 'door line kept');
});

test('m6: safe and plaque observations stop pointing at the code', () => {
    assert.ok(!erb.includes('A man this pleased with himself picks a number'), 'safe signpost gone');
    assert.ok(!erb.includes('It names the year the last bitcoin is mined'), 'plaque signpost gone');
    assert.ok(erb.includes('"observations": "Four-digit executive safe."'));
    assert.ok(erb.includes('A brass desk plaque about the supply of bitcoin.'));
});

test('m10: the fund texts point at the call and leave the figures to it', () => {
    assert.ok(!erb.includes('$12.8M, six cells, and the release fires'), 'figures gone from both texts');
    assert.equal(erb.split('Call me about the fund.').length - 1, 2, 'both variants (Irina up and Irina KO) trimmed');
});

test('m13: the sweep-finished text no longer promises a bring-in the player may already have been offered', () => {
    assert.ok(!erb.includes("Money's settled, backend's done. Look round, then call me and I'll bring you in."));
    assert.ok(erb.includes("Backend's done. Call me when you're ready to leave."));
});

test('t2 (R1): the KO call keeps "Not Ghost Protocol." only on the no-fund-call branch', () => {
    const ko = phoneInk.slice(phoneInk.indexOf('=== on_satoshi_ko'));
    const branch = ko.slice(ko.indexOf('{not reacted_fund and not ghost_told:'), ko.indexOf('}', ko.indexOf('{not reacted_fund and not ghost_told:')));
    assert.match(branch, /Satoshi's Ghost, the Crypto Anarchists' leader\. Not Ghost Protocol\./);
});
