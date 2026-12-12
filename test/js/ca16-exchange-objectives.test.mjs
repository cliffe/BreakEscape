// ca16: the cooler exchange resolves both speakers against the scenario's NPC records, and the
// optional "Out in the office" aim settles whichever world beat is skipped or played (PLAN.md section 8).
// Run with: node --test test/js/ca16-exchange-objectives.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './helpers/aim-shim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const ca16 = JSON.parse(readFileSync(join(root, 'scenarios/ca16_insider_risk/scenario.json.erb'), 'utf8'));
const npcs = Object.values(ca16.rooms).flatMap(r => r.npcs || []);

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
window.gameAlert = () => {};

const inkjs = createRequire(import.meta.url)(join(js, '../assets/vendor/ink.js'));
const { exchangeLinesFromStory } = await import(join(js, 'systems/npc-needs-chatter.js'));
const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'))));

test('ca16_cooler_talk: every line has a speaker, Craig and Sofia, none from a tag', () => {
    const craig = npcs.find(n => n.id === 'craig_pickering');
    const story = new inkjs.Story(readFileSync(join(root, craig.storyPath), 'utf8').replace(/^﻿/, ''));
    const lines = exchangeLinesFromStory(story, 'ca16_cooler_talk', craig.id, npcs);
    assert.ok(lines.length >= 4);
    for (const l of lines) assert.ok(l.speakerId, `speaker for "${l.text}"`);
    assert.deepEqual([...new Set(lines.map(l => l.speakerId))].sort(), ['craig_pickering', 'sofia_marchetti']);
    for (const l of lines) assert.ok(l.text.length <= 40, `bubble fits: "${l.text}"`);
    assert.ok(!lines.some(l => /delivery/.test(l.text)));
});

function manager() {
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize(JSON.parse(JSON.stringify(ca16.objectives)));
    return m;
}
const aimTasks = () => ca16.objectives.find(a => a.aimId === 'leaver_desk_aim').tasks.map(t => t.taskId);

test('the desk aim is all-optional and is not the mission conclusion', () => {
    const aim = ca16.objectives.find(a => a.aimId === 'leaver_desk_aim');
    assert.ok(aim.tasks.every(t => t.optional === true));
    assert.ok(!aim.missionConclusion && !aim.concludeRequires);
    assert.deepEqual(aimTasks(), ['clear_ross_desk', 'answer_craig', 'deal_with_printout']);
});

test('W1 skipped, W2 played: the aim closes when W2 settles, the conclusion is untouched', async () => {
    const m = manager();
    await m.skipTask('clear_ross_desk');
    assert.notEqual(m.getAim('leaver_desk_aim').status, 'completed');
    await m.completeTask('answer_craig');
    assert.notEqual(m.getAim('leaver_desk_aim').status, 'completed', 'one task of W2 is not enough');
    await m.completeTask('deal_with_printout');
    assert.equal(m.getAim('leaver_desk_aim').status, 'completed');
    assert.notEqual(m.getAim('leaver_week_aim').status, 'completed', 'only the kiosk episode closes the conclusion');
});

test('W1 played, W2 skipped (Anjali 79 skips both): the aim closes, the conclusion is untouched', async () => {
    const m = manager();
    await m.completeTask('clear_ross_desk');
    assert.notEqual(m.getAim('leaver_desk_aim').status, 'completed');
    await m.skipTask('answer_craig');
    await m.skipTask('deal_with_printout');
    assert.equal(m.getAim('leaver_desk_aim').status, 'completed');
    assert.notEqual(m.getAim('leaver_week_aim').status, 'completed');
});
