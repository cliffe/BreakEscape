// sis01 minors pass: one action per task title, the map review is its own task completed by Sarah
// (appended last, with a game_loaded twin), the datasheet source carries a locked-click message.
// Run with: node test/js/sis01-minors-scenario.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const raw = fs.readFileSync(join(here, '../../scenarios/sis01_healthcare/scenario.json.erb'), 'utf8').replace(/<%[\s\S]*?%>/g, '');
const sc = JSON.parse(raw);
const tasks = sc.objectives.flatMap(a => a.tasks);
const byId = id => tasks.find(t => t.taskId === id);
const rooms = Object.values(sc.rooms);
const npcs = rooms.flatMap(r => r.npcs || []);
const sarah = npcs.find(n => n.id === 'sarah_mitchell');

test('no task title bundles two actions with "then"', () => {
    for (const t of tasks) assert.ok(!/,\s*then\b|\bfirst,? then\b|\bthen get\b/i.test(t.title), t.taskId + ': ' + t.title);
    assert.ok(!/ first,? /.test(byId('david_safety_case').title));
});

test('the map review is its own required task before David\'s sign-off', () => {
    const ids = sc.objectives.find(a => a.aimId === 'authorise_isolation').tasks.map(t => t.taskId);
    assert.ok(ids.indexOf('review_network_rules') >= 0 && ids.indexOf('review_network_rules') < ids.indexOf('david_safety_case'));
    assert.ok(!byId('review_network_rules').optional);
    assert.match(byId('review_network_rules').title, /network rules/i);
});

test('Sarah completes it on network_rules_reviewed, appended last, with a game_loaded twin', () => {
    const m = sarah.eventMappings;
    const a = m[m.length - 2], b = m[m.length - 1];
    assert.equal(a.eventPattern, 'global_variable_changed:network_rules_reviewed');
    assert.equal(a.completeTask, 'review_network_rules');
    assert.equal(a.onceOnly, true);
    assert.equal(b.eventPattern, 'game_loaded');
    assert.match(b.condition, /network_rules_reviewed/);
    assert.equal(b.completeTask, 'review_network_rules');
});

test('the datasheet source has a short locked-click message that says where the binder is', () => {
    const src = JSON.stringify(sc).match(/"lockedClickMessage":"([^"]+)"/);
    assert.ok(src, 'lockedClickMessage present');
    assert.match(src[1], /binder/i);
    assert.ok(src[1].split(/\s+/).length <= 20);
});
