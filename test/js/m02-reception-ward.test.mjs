// m02 S3 (reception and ward): Bernie signposts the ward store on both key branches,
// Doyle's "Tell me to go" counts as empathy and her cold branch points at the snag list,
// Ms Chen's sighting is a once-only choice, Mrs Hargreaves has a distressed opener, and
// Kim's escrow talk sends the player to Doyle for the code without setting the clue global.
// Run with: node --test test/js/m02-reception-ward.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const inkDir = join(root, 'scenarios/m02_ransomed_trust/ink');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const load = n => readFileSync(join(inkDir, `${n}.json`), 'utf8').replace(/^﻿/, '');
const open = (name, vars = {}, path = 'start') => {
    const s = new Story(load(name));
    s.BindExternalFunction('player_name', () => 'Agent');
    for (const [k, val] of Object.entries(vars)) if (s.variablesState.GlobalVariableExistsWithName(k)) s.variablesState[k] = val;
    s.ChoosePathString(path);
    return s;
};
const run = s => {
    const text = [], tags = [];
    while (s.canContinue) { const t = s.Continue().trim(); if (t) text.push(t); tags.push(...(s.currentTags || [])); }
    return { text, tags, choices: s.currentChoices.map(c => c.text) };
};
const pick = (s, label) => {
    const i = s.currentChoices.findIndex(c => c.text.includes(label));
    assert.notEqual(i, -1, `"${label}" offered in ${JSON.stringify(s.currentChoices.map(c => c.text))}`);
    s.ChooseChoiceIndex(i);
    return run(s);
};

test('Bernie signposts the ward store on the key branch and the withheld branch', () => {
    for (const [bernie_influence, withheld] of [[2, false], [0, true]]) {
        const s = open('m02_npc_receptionist', { bernie_influence }, 'offer_key');
        const r = run(s);
        assert.ok(r.tags.includes('set_global:escrow_safe_known:true'), `withheld=${withheld}`);
        assert.ok(r.text.join(' ').includes('Sister Doyle'), `withheld=${withheld}`);
        assert.equal(r.text.join(' ').includes("Gary's been on at Estates"), !withheld);
    }
});

test('Bernie no longer has the records rant', () => {
    const j = load('m02_npc_receptionist');
    assert.ok(!j.includes('Nobody knows anything about anybody'));
    assert.ok(!j.includes('forgotten everybody'));
    assert.ok(!j.includes('Six weeks ago there was a fire drill'));
});

test('Doyle: "Tell me to go" sets showed_empathy; cold branch points at the snag list', () => {
    const s = open('m02_npc_ward_nurse');
    run(s);
    pick(s, 'Tell me to go');
    assert.equal(s.variablesState.showed_empathy, true);
    const c = open('m02_npc_ward_nurse', {}, 'timeline');
    const r = run(c);
    const t = r.text.join(' ');
    assert.ok(t.includes("snag list in the handover room"));
    assert.ok(!t.includes('half two'));
});

test('Ms Chen: the sighting is offered once and does not stay on the menu', () => {
    const s = open('m02_npc_patient_bed5', { spoke_to_player: true, cover_burned: true });
    let r = run(s);
    assert.ok(r.choices.some(c => c.includes('awake all night')));
    r = pick(s, 'awake all night');
    assert.ok(r.text.join(' ').includes('not long before security started asking'));
    assert.ok(!r.choices.some(c => c.includes('awake all night')));
    r = pick(s, 'Thank you for watching');
    assert.ok(!r.choices.some(c => c.includes('Thank you for watching')));
});

test('Ms Chen: without a burned cover the sighting is not offered', () => {
    const r = run(open('m02_npc_patient_bed5', { spoke_to_player: true }));
    assert.ok(!r.choices.some(c => c.includes('awake all night')));
});

test('Mrs Hargreaves opens distressed on return only when distressed', () => {
    const d = run(open('m02_npc_patient_bed2', { spoke_to_player: true, patient_bed2_state: 'distressed' }));
    assert.ok(d.text.join(' ').includes('Can\'t get me breath right'));
    const n = run(open('m02_npc_patient_bed2', { spoke_to_player: true, patient_bed2_state: 'stable' }));
    assert.ok(n.text.join(' ').includes('any news on the screen'));
});

test('Kim escrow talk sets escrow_safe_known, not found_safe_pin_clue, and sends to Doyle', () => {
    const s = open('m02_npc_sarah_kim', {}, 'escrow_safe');
    let r = run(s);
    assert.ok(r.tags.includes('set_global:escrow_safe_known:true'));
    assert.ok(!r.tags.includes('set_global:found_safe_pin_clue:true'));
    r = pick(s, "What's the code");
    assert.ok(r.text.join(' ').includes('Sister Doyle uses that store'));
});
