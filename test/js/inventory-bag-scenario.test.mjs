// The bag's test scenario gives the player what it says it does (live play 4: the sealed envelope the
// tray takes was a notes item, so it went to the Notepad and never reached the bag).
// Run with: node test/js/inventory-bag-scenario.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../scenarios/test_inventory_bag/scenario.json.erb', import.meta.url), 'utf8');
const items = (key) => JSON.parse(src.slice(src.indexOf('[', src.indexOf(`"${key}"`)), src.indexOf('\n  ]', src.indexOf(`"${key}"`)) + 4));
// inventory.js addToInventory: a notes item goes to the Notepad, with no tray slot, unless addToNotes is false
const hasSlot = (d) => !(/^notes\d*$/.test(d.type) && d.addToNotes !== false);

test('every start item the tray is offered is carried, so it can be put in', () => {
    const offered = items('startItemsInInventory').filter(d => d.needsTag);
    assert.deepEqual(offered.map(d => d.name), ['Sealed envelope', 'Parcel tag']);
    for (const d of offered) assert.ok(hasSlot(d) && d.droppable === true, d.name);
});

test('the tray takes the envelope and not the tag', () => {
    assert.match(src, /"id": "bag_tray"[\s\S]*?"accepts": \[\s*"bag_desk"\s*\]/);
});

test('the first room has a card a reader off it wants, and it is not the archive’s', () => {
    const wants = (id) => src.match(new RegExp(`"${id}": \\{[\\s\\S]*?"requires": "([^"]+)"`))[1];
    const hall = src.slice(src.indexOf('"pq_hall": {'), src.indexOf('"bag_store": {'));
    assert.match(hall, /"east": "bag_store"/);
    assert.ok(hall.includes(`"card_id": "${wants('bag_store')}"`));
    // the archive holds the case's facts: a card for it in the hall settles the case from the start (DL50 R4)
    assert.ok(!hall.includes(`"card_id": "${wants('pq_archive')}"`));
});

test('what records a technique also says its name', async () => {
    const { readFileSync } = await import('node:fs');
    const dir = new URL('../../scenarios/test_inventory_bag/', import.meta.url);
    const erb = readFileSync(new URL('scenario.json.erb', dir), 'utf8');
    assert.match(erb, /has the default password it came with[\s\S]{0,120}"mentionsTechniques": \["default_password"\]/);
    assert.match(readFileSync(new URL('ink/steward.ink', dir), 'utf8'), /Tailgating, that is\. #heard:tailgate/);
});
