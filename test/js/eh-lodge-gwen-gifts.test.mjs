// eh_lodge: Gwen's three gifts (ded_l_steward.ink, gwen_open). She hands over the collection store code on a slip,
// the robing chest code on a card and the lectern cupboard key. Each item must be in her itemsHeld (give_item matches
// type, then id; she also holds lodge_gwen_keys), each must open what it names, each place must have a second way in
// that does not need Gwen, and a burned Gwen no longer offers to help.
// Assertion messages carry ids only, never codes or pins.
// Run with: node test/js/eh-lodge-gwen-gifts.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { renderScenario, root, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('eh_lodge');
assert.ok(!error, 'eh_lodge renders');

function findById(node, id, seen = new Set()) {
    if (!node || typeof node !== 'object' || seen.has(node)) return null;
    seen.add(node);
    if (node.id === id) return node;
    for (const v of Object.values(node)) {
        const hit = findById(v, id, seen);
        if (hit) return hit;
    }
    return null;
}
const gwen = npcsOf(scenario).find((n) => n.id === 'ded_l_steward');
const held = (id) => (gwen.itemsHeld || []).find((i) => i.id === id);
const store = findById(scenario.rooms, 'lodge_av_cupboard');
const chest = findById(scenario.rooms, 'lodge_robing_chest');
const lectern = findById(scenario.rooms, 'lectern_laptop');

test('1. the three gifts are in her itemsHeld, with the types the ink names', () => {
    const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_steward.ink'), 'utf8');
    for (const [type, id] of [['notes', 'lodge_note_store_code'], ['notes', 'lodge_note_chest_code'], ['key', 'lodge_key_lectern']]) {
        assert.ok(ink.includes(`#give_item:${type}:${id}`), `ink gives ${id}`);
        const item = held(id);
        assert.ok(item, `${id} held`);
        assert.equal(item.type, type, `${id} type`);
        assert.equal(item.takeable, true, `${id} takeable`);
    }
    assert.ok(held('lodge_gwen_keys'), 'her own keys are still a separate item');
});

test('2. each gift opens what it names', () => {
    assert.equal(store.lockType, 'pin', 'store is a code lock');
    assert.equal(chest.lockType, 'pin', 'chest is a code lock');
    assert.ok(held('lodge_note_store_code').text.includes(String(store.requires)), 'slip carries the store code');
    assert.ok(held('lodge_note_chest_code').text.includes(String(chest.requires)), 'card carries the chest code');
    const key = held('lodge_key_lectern');
    assert.equal(key.opens_lock, lectern.requires, 'key fits the lectern lock');
    assert.deepEqual(key.keyPins, lectern.keyPins, 'key pins match the lectern');
    const others = [];
    (function walk(n) {
        if (!n || typeof n !== 'object') return;
        if (n !== lectern && n.lockType === 'key' && Array.isArray(n.keyPins) && JSON.stringify(n.keyPins) === JSON.stringify(lectern.keyPins)) others.push(n.id);
        Object.values(n).forEach(walk);
    })(scenario.rooms);
    assert.deepEqual(others, [], 'no other lock shares the lectern pins');
});

test('3. each place has a second way in that does not need Gwen', () => {
    const jobs = findById(scenario.rooms, 'lodge_printer_jobs');
    assert.ok(jobs && jobs.text.includes(String(store.requires)), 'printer job list carries the store code');
    const memo = findById(scenario.rooms, 'lodge_robing_chest_memo');
    assert.ok(memo && String(memo.text).includes(String(chest.requires)), 'the memo on the front desk PC carries the chest code');
    const drawer = findById(scenario.rooms, 'lodge_gwen_drawer');
    assert.equal(drawer.locked, false, 'her drawer is open');
    assert.ok((drawer.contents || []).some((i) => i.type === 'lockpick'), 'picks in the drawer');
    assert.equal(lectern.lockType, 'key', 'lectern is a key lock');
    assert.notEqual(lectern.pickable, false, 'lectern lock takes a pick');
    for (const id of ['lodge_printer_jobs', 'lodge_robing_chest_memo', 'lockpick']) assert.ok(!held(id), `${id} is not hers to give`);
});

// ── the ink ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_steward.json'), 'utf8');
function visit(vars) {
    const s = new Story(compiled);
    s.BindExternalFunction('se_influence', () => 0, false);
    // The scenario sets the topic flag true; older ink still declares it.
    try { s.variablesState.lodge_topic_mode = true; } catch { /* gone: always on */ }
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('start');
    const v = { s, tags: [] };
    run(v);
    return v;
}
function run(v) {
    while (v.s.canContinue) { v.s.Continue(); v.tags.push(...v.s.currentTags); }
    v.choices = v.s.currentChoices.map((c) => c.text);
}
const pick = (v, re) => {
    const i = v.choices.findIndex((c) => re.test(c));
    assert.ok(i >= 0, `choice ${re.source.slice(0, 16)} present`);
    v.s.ChooseChoiceIndex(i);
    run(v);
    return v;
};
const OPEN = /help me open something/;
const BASE = { gwen_met: true, gwen_night_heard: true };

test('4. she gives each item once, and the ask closes after all three', () => {
    const v = visit(BASE);
    for (const [re, id] of [[/collection store/, 'lodge_note_store_code'], [/robing chest/, 'lodge_note_chest_code'], [/lectern cupboard/, 'lodge_key_lectern']]) {
        pick(v, OPEN);
        pick(v, re);
        assert.ok(v.tags.some((t) => t.trim().endsWith(`:${id}`) && t.includes('give_item')), `${id} given`);
    }
    assert.ok(!v.choices.some((c) => OPEN.test(c)), 'ask gone after all three');
});

test('5. a burned Gwen does not offer to help', () => {
    assert.ok(visit(BASE).choices.some((c) => OPEN.test(c)), 'offered while friendly');
    const burned = visit({ ...BASE, ded_l_steward_burned: true, ded_l_steward_cold: true });
    assert.ok(!burned.choices.some((c) => OPEN.test(c)), 'closed when burned');
});
