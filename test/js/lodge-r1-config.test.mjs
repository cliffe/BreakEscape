// R1 M1/M2/M3: the sea route, the tide marks and the quest rewards agree with each other.
// Run with: node test/js/lodge-r1-config.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { cwd: root, input: fs.readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const ink = (m) => fs.readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${m}.ink`), 'utf8');
const acc = sc.social.deduction.accusation;

function evalCond(cond, globals) {
    // eslint-disable-next-line no-new-func
    return new Function('globalVars', `return !!(${cond});`)(globals);
}

test('M1: the sea steps open on go-below only with Wrona\'s tool, and the lamp exists to give', () => {
    const unlocks = acc.onGoBelow.always.filter((a) => a.type === 'unlock_door' && a.room_id === 'lodge_sea_steps');
    assert.equal(unlocks.length, 1);
    assert.equal(evalCond(unlocks[0].condition, { pq_ded_l_wrona_tool: true }), true);
    assert.equal(evalCond(unlocks[0].condition, { pq_ded_l_wrona_tool: false }), false);
    assert.equal(evalCond(unlocks[0].condition, {}), false);
    const room = sc.rooms.lodge_sea_steps;
    assert.notEqual(room.requires, 'lodge_gwen_card');
    assert.ok(room.locked && room.lockType === 'story', 'the sea steps stay shut until go-below: no card or key opens them');
    assert.match(room.lockedHint, /no card or key opens it/);
    const wrona = JSON.stringify(sc.rooms).match(/"id":"lodge_harbour_lamp"/) || JSON.stringify(sc).includes('"id":"lodge_harbour_lamp"');
    assert.ok(wrona, 'the lamp exists in the scenario');
    const quest = sc.social.deduction.quests.ded_l_wrona;
    assert.ok(quest.reward.some((a) => a.type === 'set_global' && a.key === 'pq_ded_l_wrona_tool' && a.value === true));
    assert.match(ink('wrona'), /When I go tonight, I will leave that door unlocked behind me/);
    assert.match(ink('wrona'), /#give_item:lamp:lodge_harbour_lamp/);
});

test('M2: the robes warning is on the 50 mark, 70 is the Dagon mark, Gwen\'s footprints go with 50', () => {
    const th = Object.fromEntries(sc.doom.thresholds.map((t) => [t.id, t]));
    assert.equal(th.stirs.at, 50);
    assert.match(th.stirs.toast, /Robes on the vestry stairs/);
    assert.equal(th.robes.at, 70);
    assert.doesNotMatch(th.robes.toast, /Robes on the vestry/);
    assert.match(th.robes.toast, /Dagon will be awake/);
    const s = ink('steward');
    assert.match(s, /doom_threshold_stirs and not gwen_stirs_noted:\s*\n\s*~ gwen_stirs_noted = true\s*\n\s*Gwen Pryce: Somebody's tracked wet footprints/);
    assert.equal(acc.finaleGlobals.lodge_stair_held, 'tier_index_ge_1');
});

test('M3: hand-in lines promise only what the quest reward gives', () => {
    const q = sc.social.deduction.quests;
    const unlocked = (m) => (q[m].reward.find((a) => a.type === 'unlock_object') || {}).objectId;
    // Menon, Oduya and Hargreaves are relic quests: their own gift is a key, handed over only once the relic is in.
    const all = (function walk(o, out) {
        if (o && typeof o === 'object') { out.push(o); Object.values(o).forEach((v) => walk(v, out)); }
        return out;
    })(sc.rooms, []);
    for (const [m, keyId, caseId, line] of [['menon', 'lodge_key_menon_case', 'lodge_menon_flightcase', /key to my flight case/],
        ['oduya', 'lodge_key_oduya_briefcase', 'lodge_oduya_briefcase', /spare briefcase key/],
        ['hargreaves', 'lodge_key_hargreaves_tote', 'lodge_hargreaves_tote', /Take my tote key/]]) {
        assert.equal(unlocked(`ded_l_${m}`), undefined, `${m}: the reward opens nothing itself`);
        assert.match(ink(m), line);
        assert.ok(ink(m).includes(`#give_item:key:${keyId}`), `${m} gives the key`);
        const npc = all.find((o) => o.id === `ded_l_${m}` && o.itemsHeld);
        const key = npc.itemsHeld.find((i) => (i.id || i.key_id) === keyId);
        assert.ok(key, `${m} holds the key`);
        assert.ok(JSON.stringify(key.giveRequires ?? npc.giveRequires).includes(`pq_ded_l_${m}_handed`), `${m}: only after the hand-in`);
        const box = all.find((o) => o.id === caseId && o.contents);
        assert.ok(box.locked && key.opens_lock === box.requires && JSON.stringify(key.keyPins) === JSON.stringify(box.keyPins), `${m}: the key fits ${caseId}`);
    }
    for (const [m, re] of [['menon', /admin login/], ['hargreaves', /copier card|back rooms/], ['oduya', /standing discount|my card/], ['quayle', /laptop knows your face/]]) {
        assert.doesNotMatch(ink(m), re, m);
    }
});

test('eh_circle_warned has a writer for every member (a trigger on the server-written wronged global), and the handler text is gone', () => {
    for (const m of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        const t = sc.triggers.find((x) => x.id === `t_lodge_circle_warned_${m}`);
        assert.ok(t, m);
        assert.equal(t.on, `global_variable_changed:pq_ded_l_${m}_wronged`);
        assert.ok(t.actions.some((a) => a.type === 'set_global' && a.key === 'eh_circle_warned' && a.value === true), m);
    }
    assert.doesNotMatch(r.stdout, /report them to your handler/);
});

test('owner point 3: every ending\'s credits close on play again, then the next mission', () => {
    const endings = (sc.music?.events || []).filter((e) => Array.isArray(e.credits) && e.credits.length);
    assert.ok(endings.length >= 1);
    for (const e of endings) {
        const last = e.credits.slice(-2).map((l) => l.text);
        assert.deepEqual(last, ["Play again and you'll get a new mystery to solve.", 'Or go on to the next mission.'], e.trigger);
        assert.equal(e.endChoices, undefined, e.trigger);
    }
});

test('owner point 14: the last fight is one small step lighter, base and high tide', () => {
    const l = sc.rooms.lodge_undercroft.lighting;
    assert.equal(l.ambient, '#535c7b');
    assert.equal(l.variants.find((v) => /eh_lodge_tide >= 3/.test(v.condition)).ambient, '#4c5780');
});

test('owner point 8: the deep ones swing about 11% faster on normal only; story and hard keep 3500 ms', async () => {
    const { resolveWorkingHostile } = await import('../../public/break_escape/js/systems/hostile-phases.js');
    const deep = sc.rooms.lodge_undercroft.npcs.filter((n) => /^ded_l_deep_\d$/.test(n.id));
    assert.ok(deep.length >= 1);
    for (const n of deep) {
        const base = n.behavior.hostile;
        assert.equal(base.maxHP, 30, n.id);
        assert.equal(resolveWorkingHostile(base, { phase: 1, dial: 'standard' }).attackCooldown, 3150, n.id);
        assert.equal(resolveWorkingHostile(base, { phase: 1, dial: 'story' }).attackCooldown, 3500, n.id);
        assert.equal(resolveWorkingHostile(base, { phase: 1, dial: 'hard' }).attackCooldown, 3500, n.id);
    }
});
