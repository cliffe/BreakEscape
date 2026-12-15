// eh_lodge PQ S8c: the three staff rewards open what they say, and each route is closed until the reward lands.
// Run with: node test/js/lodge-s8c-staff-rewards.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const erb = fs.readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { cwd: root, input: erb, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const quests = sc.social.deduction.quests;
const allObjects = (room) => {
    const out = [];
    const walk = (o) => { out.push(o); (o.contents || []).forEach(walk); };
    (room.objects || []).forEach(walk);
    return out;
};
const find = (room, id) => allObjects(sc.rooms[room]).find((o) => o.id === id);
function play(s, knot, vars = {}) {
    const story = new inkjs.Story(fs.readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8'));
    story.allowExternalFunctionFallbacks = true;
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    story.ChoosePathString(knot);
    let text = '';
    while (story.canContinue) text += story.Continue();
    return text;
}

test('Siobhan: the door log is closed (pick-only lock, a plain reason) until her reward unlocks it', () => {
    const log = find('lodge_office', 'lodge_door_log');
    assert.equal(log.locked, true);
    assert.equal(log.lockType, 'key');
    assert.equal(log.puzzle_graph_pick_only, true);
    assert.match(log.observations, /admin sign-in/);
    const reward = quests.ded_l_secretary.reward;
    assert.ok(reward.some((a) => a.type === 'unlock_object' && a.objectId === 'lodge_door_log'));
    assert.ok(reward.some((a) => a.type === 'set_global' && a.key === 'pq_ded_l_secretary_tool' && a.value === true));
    const pick = sc.startItemsInInventory.find((i) => i.type === 'lockpick');
    assert.ok(pick.puzzle_graph_unlocks.includes('lodge_door_log'), 'the Lockpick still opens it');
    assert.ok(log.routeFacts.every((f) => ['lodge_menon_w', 'lodge_oduya_w'].includes(f)), 'R11: only the W list');
});

test('Gwen: the cloakroom is locked until her reward; the coats hold the B route for Quayle, Oduya and Hargreaves only', () => {
    assert.equal(sc.rooms.lodge_cloakroom.locked, true);
    const reward = quests.ded_l_steward.reward;
    assert.ok(reward.some((a) => a.type === 'unlock_door' && a.room_id === 'lodge_cloakroom'));
    const rail = find('lodge_cloakroom', 'lodge_coat_rail');
    assert.equal(rail.type, 'suitcase');
    assert.notEqual(rail.locked, true, 'the room is the gate, not the coats');
    assert.deepEqual(rail.contents.map((c) => c.id).sort(), ['lodge_coat_hargreaves', 'lodge_coat_oduya', 'lodge_coat_quayle']);
    assert.deepEqual([...rail.routeFacts].sort(), ['lodge_hargreaves_b', 'lodge_oduya_b', 'lodge_quayle_b']);
    for (const who of ['quayle', 'oduya', 'hargreaves']) {
        const t = sc.triggers.find((x) => x.id === `t_lodge_coat_${who}`);
        assert.ok(t, `trigger for ${who}`);
        assert.equal(t.where.itemId, `lodge_coat_${who}`);
        assert.deepEqual(t.actions, [{ type: 'grant_fact', fact: `lodge_${who}_b` }]);
        const routes = sc.social.intelFacts[`lodge_${who}_b`].deduction.routes;
        assert.ok(routes.some((x) => x.via === 'trigger' && x.id === `t_lodge_coat_${who}` && x.room === 'lodge_cloakroom'));
    }
});

test('Kwame: the lost property and terrace topics are closed before the reward and open after it', () => {
    for (const knot of ['kwame_lost_property', 'kwame_terrace']) {
        const before = play('barman', knot, {});
        assert.match(before, /locked|won't open/, `${knot} says why it is closed`);
        assert.ok(!/#give_item/.test(before));
        const after = play('barman', knot, { pq_ded_l_barman_tool: true });
        assert.ok(!/locked|won't open/.test(after), `${knot} opens after the reward`);
    }
    const lp = play('barman', 'kwame_lost_property', { pq_ded_l_barman_tool: true });
    assert.match(lp, /Lost property|lost property|handed in|Take|take/i);
    assert.ok(quests.ded_l_barman.reward.some((a) => a.type === 'set_global' && a.key === 'pq_ded_l_barman_tool'));
    for (const k of ['pq_ded_l_barman_tool', 'pq_ded_l_steward_tool', 'pq_ded_l_secretary_tool']) assert.equal(sc.globalVariables[k], false);
});

test('the hand-in lines say what each reward gives', () => {
    const kw = play('barman', 'kwame_hand_over', { pq_ded_l_barman_ready: true });
    assert.match(kw, /drawer is open/);
    assert.match(play('steward', 'gwen_hand_over', { pq_ded_l_steward_ready: true }), /unlocked the cloakroom/);
    assert.match(play('secretary', 'siobhan_hand_over', { pq_ded_l_secretary_ready: true }), /door log in my office will open/);
});

test('Wrona: his tablet case and duffel sit clear of his frame, so a tap on his body is a tap on him', () => {
    const bar = sc.rooms.lodge_bar;
    const w = bar.npcs.find((n) => n.id === 'ded_l_wrona').position;
    // frame 80 x 80 px, feet 9 px above its bottom (lodge_rooms.py: Wrona frame x 165-245, y 108-188 at x 6.4, y 5.6)
    const frame = { x0: w.x * 32 - 40, x1: w.x * 32 + 40, y0: w.y * 32 - 71, y1: w.y * 32 + 9 };
    const size = (sprite) => { const b = fs.readFileSync(join(root, `public/break_escape/assets/objects/${sprite}.png`)); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
    for (const id of ['wrona_tablet_case', 'lodge_wrona_duffel']) {
        const o = bar.objects.find((x) => x.id === id);
        const s = size(o.sprite);
        const rect = { x0: o.position.x * 32, x1: o.position.x * 32 + s.w, y0: o.position.y * 32, y1: o.position.y * 32 + s.h };
        const overlap = rect.x0 < frame.x1 && rect.x1 > frame.x0 && rect.y0 < frame.y1 && rect.y1 > frame.y0;
        assert.ok(!overlap, `${id} overlaps Wrona's frame`);
    }
});
