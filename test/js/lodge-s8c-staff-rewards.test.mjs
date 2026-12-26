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
    // CUT3: Siobhan has no personal quest, so no reward opens the log; her badge (behind her PC's password) is the way in
    assert.equal(quests.ded_l_secretary, undefined, 'Siobhan has no personal quest');
    assert.ok(!Object.values(quests).some((q) => (q.reward || []).some((a) => a.type === 'unlock_object' && a.objectId === 'lodge_door_log')), 'no reward opens the log');
    const badge = find('lodge_office', 'lodge_secretary_badge');
    assert.equal(badge.card_id, log.requires);
    assert.ok(find('lodge_office', 'lodge_siobhan_pc').contents.includes(badge));
    assert.ok(log.routeFacts.every((f) => ['lodge_menon_w', 'lodge_oduya_w'].includes(f)), 'R11: only the W list');
});

test('Gwen: the cloakroom is locked until her reward; the coats hold the B route for Quayle, Oduya and Hargreaves only', () => {
    assert.equal(sc.rooms.lodge_cloakroom.locked, true);
    const reward = quests.ded_l_steward.reward;
    assert.ok(reward.some((a) => a.type === 'unlock_door' && a.room_id === 'lodge_cloakroom'));
    const rail = find('lodge_cloakroom', 'lodge_coat_rail');
    assert.equal(rail.type, 'suitcase');
    assert.notEqual(rail.locked, true, 'the room is the gate, not the coats');
    assert.deepEqual(rail.contents.map((c) => c.id).filter((i) => i !== 'lodge_coat_empty_hooks').sort(), ['lodge_coat_hargreaves', 'lodge_coat_oduya', 'lodge_coat_quayle']);
    assert.deepEqual([...rail.routeFacts].sort(), ['lodge_hargreaves_b', 'lodge_oduya_b', 'lodge_quayle_b']);
    // M1: a coat never hints at its owner's mark. Every pocket line is the same bar the name, hook and garment.
    for (const c of rail.contents.filter((x) => x.id !== 'lodge_coat_empty_hooks')) assert.match(c.text, /hook \d\. You go through the pockets\. What you find goes in your casebook\.$/, `${c.id} reads the same neutral way`);
    for (const c of rail.contents.filter((x) => x.id !== 'lodge_coat_empty_hooks')) assert.ok(!/folded|flat|stiff|lining|gone through|page|leaf/i.test(c.text), `${c.id} text`);
    for (const who of ['quayle', 'oduya', 'hargreaves']) {
        const t = sc.triggers.find((x) => x.id === `t_lodge_coat_${who}`);
        assert.ok(t, `trigger for ${who}`);
        assert.equal(t.where.itemId, `lodge_coat_${who}`);
        assert.deepEqual(t.actions, [{ type: 'grant_fact', fact: `lodge_${who}_b` }]);
        const routes = sc.social.intelFacts[`lodge_${who}_b`].deduction.routes;
        assert.ok(routes.some((x) => x.via === 'trigger' && x.id === `t_lodge_coat_${who}` && x.room === 'lodge_cloakroom'));
    }
});

test('R11 for containers: every member a shared container lists is a member the slot is general for', () => {
    // A slot is general for a member unless roleSets.questOnly holds it back (the dealer's model.general). A container
    // that serves several members (the coat rail) must list only members for whom its slot is general: a quest-only
    // route would otherwise sit in a place every player can reach.
    const questOnly = sc.social.deduction.roleSets.questOnly;
    const general = (who, slot) => !(questOnly[`ded_l_${who}`] || []).includes(slot.toUpperCase());
    const shared = [];
    for (const room of Object.values(sc.rooms)) {
        for (const o of allObjects(room)) {
            const facts = (o.routeFacts || []).map((f) => /^lodge_([a-z]+)_([wobm])$/.exec(f)).filter(Boolean);
            if (new Set(facts.map((m) => m[1])).size < 2) continue;
            shared.push(o.id);
            for (const [f, who, slot] of facts) assert.ok(general(who, slot), `${o.id}: ${f} is quest-only for ${who}`);
        }
    }
    assert.ok(shared.includes('lodge_coat_rail'), 'the coat rail is covered (the check is not vacuous)');
    // the coat items themselves: each trigger grants one fact, and that fact is general for its owner
    for (const who of ['quayle', 'oduya', 'hargreaves']) {
        const t = sc.triggers.find((x) => x.id === `t_lodge_coat_${who}`);
        for (const a of t.actions.filter((x) => x.type === 'grant_fact')) {
            const m = /^lodge_([a-z]+)_([wobm])$/.exec(a.fact);
            assert.equal(m[1], who, `${t.id} grants only ${who}'s own fact`);
            assert.ok(general(who, m[2]), `${t.id}: ${a.fact} is general`);
        }
    }
    // the coat texts never name a quest-only member; the empty-hooks note names exactly the two and is no route
    const rail = find('lodge_cloakroom', 'lodge_coat_rail');
    for (const c of rail.contents.filter((x) => x.id !== 'lodge_coat_empty_hooks')) assert.ok(!/Menon|Wrona/.test(c.text), `${c.id} names a quest-only member`);
    const empty = rail.contents.find((c) => c.id === 'lodge_coat_empty_hooks');
    assert.match(empty.text, /^Ravi Menon's and Tomasz Wrona's hooks are empty\./);
    assert.ok(!empty.takeable && !empty.routeFacts, 'a plain reason in the world, not a route or an item');
    assert.ok(!sc.triggers.some((x) => x.where?.itemId === 'lodge_coat_empty_hooks'), 'no trigger grants anything from it');
});

test('Kwame: lost property and the terrace are not offered before the reward, are offered straight after the hand-in, and the reason is given once at the ask', () => {
    const hidden = (vars) => offered('barman', 'hub.topics', vars).filter((c) => /handed in|tide bell/.test(c));
    assert.deepEqual(hidden({}), [], 'not offered before the hand-in');
    assert.equal(hidden({ pq_ded_l_barman_tool: true }).length, 2, 'offered once the reward global is set');
    assert.equal(hidden({ pq_ded_l_barman_handed: true }).length, 2, 'offered as soon as the hand-in lands in the same chat');
    const ask = play('barman', 'start');
    assert.match(ask, /lost property/i);
    assert.match(ask, /who was on the terrace at the bell/i);
    for (const knot of ['kwame_lost_property', 'kwame_terrace']) {
        const t = play('barman', knot, { pq_ded_l_barman_tool: true });
        assert.ok(!/won't open|that's locked|Open the till/.test(t), `${knot} has no refusal left`);
    }
    assert.match(play('barman', 'kwame_lost_property', { pq_ded_l_barman_tool: true }), /Whose\?/);
    assert.ok(quests.ded_l_barman.reward.some((a) => a.type === 'set_global' && a.key === 'pq_ded_l_barman_tool'));
    for (const k of ['pq_ded_l_barman_tool', 'pq_ded_l_steward_tool']) assert.equal(sc.globalVariables[k], false);
    assert.equal(sc.globalVariables.pq_ded_l_secretary_tool, undefined, 'no secretary reward global');
    assert.ok(!quests.ded_l_steward.reward.some((a) => a.type === 'hint'), 'no toast repeating Gwen\'s hand-in line');
});

test('Oduya: the PIN-locked phone route pays more than the free coat (the audit payoff gap)', () => {
    const phone = sc.triggers.find((t) => t.id === 't_lodge_14');
    const coat = sc.triggers.find((t) => t.id === 't_lodge_coat_oduya');
    const grants = (t) => t.actions.filter((a) => a.type === 'grant_fact').map((a) => a.fact);
    assert.deepEqual(grants(coat), ['lodge_oduya_b']);
    assert.ok(grants(phone).includes('lodge_oduya_b') && grants(phone).includes('lodge_oduya_trade'));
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
