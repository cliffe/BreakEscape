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

// The choices offered at the hub once the story has run `knot` (no pick made).
function offered(s, knot, vars = {}) {
    const story = new inkjs.Story(fs.readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${s}.json`), 'utf8'));
    story.allowExternalFunctionFallbacks = true;
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    story.ChoosePathString(knot);
    while (story.canContinue) story.Continue();
    return story.currentChoices.map((c) => c.text);
}

test('Siobhan: the door log is a badge lock for her alone; the Lockpick no longer opens it, and no quest reward does either', () => {
    const log = find('lodge_office', 'lodge_door_log');
    assert.equal(log.locked, true);
    assert.notEqual(log.lockType, 'key', 'not a pin lock any more');
    assert.deepEqual(log.access, { people: ['ded_l_secretary'] });
    assert.match(log.observations, /staff badge/);
    // Every Lockpick wherever it is now: a role kit, the find spot, or anywhere else.
    const picks = [];
    const walk = (o) => {
        if (Array.isArray(o)) o.forEach(walk);
        else if (o && typeof o === 'object') { if (o.type === 'lockpick') picks.push(o); Object.values(o).forEach(walk); }
    };
    walk(sc);
    const kitPicks = [];
    const before = picks.length;
    walk(sc.playerRoles);
    kitPicks.push(...picks.splice(before));
    assert.ok(kitPicks.length >= 1, 'a role kit holds a Lockpick');
    assert.ok(picks.length > kitPicks.length, 'and one can be found in play');
    for (const p of picks) assert.ok(!(p.puzzle_graph_unlocks || []).includes('lodge_door_log'), 'no Lockpick lists it');
    assert.notEqual(log.puzzle_graph_pick_only, true);
    // CUT3: Siobhan has no personal quest, so no reward opens the log. Her badge stays on its lanyard all night:
    // nothing placed in the lodge holds it (it used to sit in her PC), and the card the log wants is the one she
    // wears, copied while she talks.
    assert.equal(quests.ded_l_secretary, undefined, 'Siobhan has no personal quest');
    assert.ok(!Object.values(quests).some((q) => (q.reward || []).some((a) => a.type === 'unlock_object' && a.objectId === 'lodge_door_log')), 'no reward opens the log');
    for (const room of Object.values(sc.rooms)) {
        for (const o of allObjects(room)) assert.notEqual(o.card_id, log.requires, `${o.id} holds Siobhan's badge`);
    }
    const siobhan = Object.values(sc.rooms).flatMap((room) => room.npcs || []).find((n) => n.id === 'ded_l_secretary');
    assert.equal(siobhan.rfidCard?.card_id, log.requires, 'the badge she wears is the one the log wants');
    // Every role still reads the same log: another reader of it that is not behind her badge.
    const source = log.minigameData?.logSource;
    assert.ok(source, 'the log panel names its log');
    const elsewhere = Object.values(sc.rooms).flatMap(allObjects)
        .filter((o) => o.id !== log.id && o.minigameData?.logSource === source && o.requires !== log.requires);
    assert.ok(elsewhere.length >= 1, 'the same log can be read without her badge');
});

test('Gwen: the cloakroom is locked until her reward; the coat tree holds one pocket per member, all read the same way', () => {
    assert.equal(sc.rooms.lodge_cloakroom.locked, true);
    const reward = quests.ded_l_steward.reward;
    assert.ok(reward.some((a) => a.type === 'unlock_door' && a.room_id === 'lodge_cloakroom'));
    const rail = find('lodge_cloakroom', 'lodge_coat_rail');
    assert.equal(rail.type, 'suitcase');
    assert.notEqual(rail.locked, true, 'the room is the gate, not the coats');
    const members = ['hargreaves', 'menon', 'oduya', 'quayle', 'wrona'];
    const coats = rail.contents.filter((c) => c.id.startsWith('lodge_coat_'));
    assert.deepEqual(coats.map((c) => c.id).sort(), members.map((m) => `lodge_coat_${m}`));
    // M1: a coat never hints at its owner's mark. Every pocket line is the same bar the name, hook and garment.
    for (const c of coats) assert.match(c.text, /hook \d\. You go through the pockets\. What you find goes in your casebook\.$/, `${c.id} reads the same neutral way`);
    for (const c of coats) assert.ok(!/folded|flat|stiff|lining|gone through|page|leaf/i.test(c.text), `${c.id} text`);
});

test('Kwame: lost property is not offered before the reward, is offered straight after the hand-in, and the reason is given once at the ask', () => {
    // The terrace question was staff hearsay and went with topic mode (staff answer no clue questions).
    const hidden = (vars) => offered('barman', 'hub.topics', vars).filter((c) => /handed in|tide bell/.test(c));
    assert.deepEqual(hidden({}), [], 'not offered before the hand-in');
    assert.equal(hidden({ pq_ded_l_barman_tool: true }).length, 1, 'offered once the reward global is set');
    assert.equal(hidden({ pq_ded_l_barman_handed: true }).length, 1, 'offered as soon as the hand-in lands in the same chat');
    const ask = play('barman', 'start');
    assert.match(ask, /lost property/i);
    assert.ok(!/terrace at the bell/i.test(ask), 'no terrace question left in the ask');
    assert.ok(!/=== kwame_terrace ===/.test(fs.readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_barman.ink'), 'utf8')), 'the terrace knot is gone');
    for (const knot of ['kwame_lost_property']) {
        const t = play('barman', knot, { pq_ded_l_barman_tool: true });
        assert.ok(!/won't open|that's locked|Open the till/.test(t), `${knot} has no refusal left`);
    }
    assert.match(play('barman', 'kwame_lost_property', { pq_ded_l_barman_tool: true }), /Whose\?/);
    assert.ok(quests.ded_l_barman.reward.some((a) => a.type === 'set_global' && a.key === 'pq_ded_l_barman_tool'));
    for (const k of ['pq_ded_l_barman_tool', 'pq_ded_l_steward_tool']) assert.equal(sc.globalVariables[k], false);
    assert.equal(sc.globalVariables.pq_ded_l_secretary_tool, undefined, 'no secretary reward global');
    assert.ok(!quests.ded_l_steward.reward.some((a) => a.type === 'hint'), 'no toast repeating Gwen\'s hand-in line');
});

test('the hand-in lines say what each reward gives', () => {
    const kw = play('barman', 'kwame_hand_over', { pq_ded_l_barman_ready: true });
    assert.match(kw, /Lost property's yours/);
    assert.match(play('steward', 'gwen_hand_over', { pq_ded_l_steward_ready: true }), /cloakroom door working again/);
});

test('Wrona: his duffel sits clear of his frame, so a tap on his body is a tap on him (his tablet case is out on the terrace, EH early fights)', () => {
    const bar = sc.rooms.lodge_bar;
    const w = bar.npcs.find((n) => n.id === 'ded_l_wrona').position;
    // frame 80 x 80 px, feet 9 px above its bottom (lodge_rooms.py: Wrona frame x 5.9 after the S8c move)
    const frame = { x0: w.x * 32 - 40, x1: w.x * 32 + 40, y0: w.y * 32 - 71, y1: w.y * 32 + 9 };
    const size = (sprite) => { const b = fs.readFileSync(join(root, `public/break_escape/assets/objects/${sprite}.png`)); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
    for (const id of ['lodge_wrona_duffel']) {
        const o = bar.objects.find((x) => x.id === id);
        const s = size(o.sprite);
        const rect = { x0: o.position.x * 32, x1: o.position.x * 32 + s.w, y0: o.position.y * 32, y1: o.position.y * 32 + s.h };
        const overlap = rect.x0 < frame.x1 && rect.x1 > frame.x0 && rect.y0 < frame.y1 && rect.y1 > frame.y0;
        assert.ok(!overlap, `${id} overlaps Wrona's frame`);
    }
});
