// sis01: when Mr Ahmed (Bed 4) dies, Sarah's alert says so, his figure goes and a drawn curtain stands in his place.
// Reads only the three entries it checks, as text. Run with: node test/js/sis01-bed4-curtain.test.mjs
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const src = readFileSync(join(root, 'scenarios/sis01_healthcare/scenario.json.erb'), 'utf8').replace(/<%#[\s\S]*?%>/g, '');
const mappings = [...src.matchAll(/\{\s*"eventPattern": "global_variable_changed:patient_bed4_deceased"(?:[^{}]|\{[^{}]*\})*\}/g)].map(m => JSON.parse(m[0]));
const ALERT = "Mr Ahmed in Bed 4 has had a cardiac arrest. The crash team couldn't get him back.";

test("Sarah's alert says what happened, once, and is voiced", () => {
    const said = mappings.filter(m => m.bark === ALERT);
    assert.equal(said.length, 1);
    assert.equal(said[0].onceOnly, true);
    assert.ok(existsSync(join(root, 'tts_cache/sis01_healthcare/844decfbfb401f64e40ffa97f0f93752.mp3')));
});

// Held behind a conversation, a line without this key is dropped after 8 s (npc-barks.js _heldBarkNeeded)
test("Sarah's and Hartley's lines wait for a player who is mid-conversation; Amy's crash call doesn't", () => {
    const kept = mappings.filter(m => m.applyOnShow === true).map(m => m.bark);
    assert.deepEqual(kept, [ALERT, "Mr Ahmed? I'll have to tell the Board."]);
    // The validator refuses applyOnShow without a setGlobal: each line records that it was shown, in its own global
    const shown = mappings.filter(m => m.applyOnShow === true).map(m => m.setGlobal);
    assert.deepEqual(shown, [{ bed4_alert_shown: true }, { bed4_board_line_shown: true }]);
    for (const set of shown) for (const g of Object.keys(set)) assert.equal(src.split(`"${g}": false`).length, 2, `${g} is declared once`);
});

test('his figure is hidden by the same event that sets his deceased knot', () => {
    const his = mappings.filter(m => m.targetKnot === 'state_deceased');
    assert.equal(his.length, 1);
    assert.equal(his[0].setVisible, false);
});

test('the drawn curtain appears on his death and only then', () => {
    const found = [...src.matchAll(/\{ "type": "ward_bed4_curtain"[^{}]*\{[^{}]*\}[^{}]*\}/g)].map(m => JSON.parse(m[0]));
    assert.equal(found.length, 1);
    const [c] = found;
    assert.equal(c.id, c.type);   // a type of its own must be the item's id, or the validator refuses it
    assert.equal(c.revealOnGlobal, 'patient_bed4_deceased');
    assert.equal(c.takeable, false);
    assert.equal(c.sprite, 'curtain-drawn-bed2');
    assert.equal(c.observations, "The curtain is drawn round Bed 4. The crash team couldn't get Mr Ahmed back. Nobody was sitting with him when his heart stopped, and outreach hadn't come yet.");
});

test("Sarah's talk doesn't repeat the alert", () => {
    const ink = readFileSync(join(root, 'scenarios/sis01_healthcare/ink/npc_sarah.ink'), 'utf8');
    const knot = ink.split('=== bed4_death ===')[1].split('\n===')[0].replace(/^\/\/.*$/gm, '');
    assert.doesNotMatch(knot, /crash (call|team)|arrest/i);
    assert.match(knot, /Mr Ahmed's alarm had been sounding/);
});
