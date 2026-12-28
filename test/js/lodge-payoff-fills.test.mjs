// MISTAKES_COST_INFO_PLAN slice H: the rule 1d payoff fills in eh_lodge (handbag summons, briefcase forum printout,
// duffel receipt; the trigger fills are gone since the topic clues) and the member files on Siobhan's PC. Run with: bin/test-js test/js/lodge-payoff-fills.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const facts = sc.social.intelFacts;
const trig = (id) => sc.triggers.find((t) => t.id === id);
const objects = Object.fromEntries(Object.values(sc.rooms).flatMap((rm) => (rm.objects || []).map((o) => [o.id, o])));
const item = (obj, id) => (objects[obj].contents || []).find((c) => c.id === id);

test('Quayle\'s zipped pouch is still in her locked handbag and is the find for her bag clue', () => {
    const it = item('lodge_quayle_handbag', 'lodge_item_20');
    assert.ok(it && it.takeable && it.readable);
    assert.equal(objects.lodge_quayle_handbag.locked, true);
    const routes = facts.tc_ded_l_quayle_belongings_1.deduction.routes;
    assert.ok(routes.some((x) => x.via === 'object' && x.id === 'lodge_item_20'));
    for (const id of ['t_lodge_30', 't_lodge_31']) assert.equal(trig(id), undefined, id);
});

test('the retired fills grant nothing: no trigger on the loan slip, forum printout, website proof or bar receipt, and the notice board gives no fact', () => {
    for (const id of ['lodge_item_38', 'lodge_item_40', 'lodge_item_47', 'lodge_item_41']) {
        assert.deepEqual(sc.triggers.filter((t) => t.where && t.where.itemId === id).map((t) => t.id), [], `${id} grants nothing`);
    }
    for (const id of ['t_lodge_32', 't_lodge_33', 't_lodge_34']) assert.equal(trig(id), undefined, id);
    const grants = (objects.lodge_notice_board.triggerOnInteract || []).filter((a) => a.type === 'grant_fact');
    assert.deepEqual(grants, [], 'the notice board gives no fact');
});

test('H R1 m2-m5: wording of the fills stays route-neutral and consistent', () => {
    const rec = item('lodge_wrona_duffel', 'lodge_item_41').text;
    assert.doesNotMatch(rec, /tobacco|hatch/i);
    assert.doesNotMatch(item('lodge_oduya_briefcase', 'lodge_item_40').text, /dealer|leaf/i);
    const summons = item('lodge_quayle_handbag', 'lodge_item_39').text;
    assert.doesNotMatch(summons, /who holds|vestry/i);
});

test('no cell has a mail route naming the guest PC any more, and no old online or have cell is left', () => {
    for (const [id, f] of Object.entries(facts)) {
        for (const r of (f.deduction && f.deduction.routes) || []) assert.notEqual(r.via, 'mail', `${id}: no mail route`);
    }
    for (const id of ['lodge_menon_online', 'lodge_oduya_have_1', 'lodge_quayle_have_1', 'lodge_wrona_have_1']) assert.equal(facts[id], undefined, `${id} is gone`);
});

test('the fills add no tamper fade: no deduction_faded global anywhere in the lodge', () => {
    assert.ok(!JSON.stringify(sc).includes('deduction_faded_'));
});

test('every lodge member has a member file on Siobhan\'s PC, in one format; none grants anything', () => {
    const files = (objects.lodge_siobhan_pc.contents || []).filter((c) => /^Member file: /.test(c.name));
    assert.deepEqual(files.map((c) => c.name.slice(13)).sort(), ['Hargreaves', 'Menon', 'Oduya', 'Quayle', 'Wrona']);
    const re = /^MEMBER FILE\. [A-Za-z ]+, [A-Za-z ]+( \(Prof\.\))?\. Joined [^.]+\. Standing: [^.]+\. Degrees: [^.]+\. Sponsor: .+\. Subscription paid to [^.]+\.$/;
    for (const c of files) {
        assert.match(c.text, re, c.name);
        assert.equal(c.takeable, true);
        assert.equal(c.readable, true);
        assert.match(c.text, /Degrees: none conferred/);
        assert.deepEqual(sc.triggers.filter((t) => t.where && t.where.itemId === c.id), [], `${c.name} grants nothing`);
    }
    // Quayle's file agrees with the portal and the ink on the year she joined
    assert.match(files.find((c) => c.name.endsWith('Quayle')).text, /Joined 1987/);
});
