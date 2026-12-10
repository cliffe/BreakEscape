// MISTAKES_COST_INFO_PLAN slice H: the rule 1d payoff fills in eh_lodge (handbag summons, briefcase forum printout,
// duffel receipt) and the member files on Siobhan's PC. Run with: bin/test-js test/js/lodge-payoff-fills.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const facts = sc.social.intelFacts;
const trig = (id) => sc.triggers.find((t) => t.id === id);
const objects = Object.fromEntries(Object.values(sc.rooms).flatMap((rm) => (rm.objects || []).map((o) => [o.id, o])));
const item = (obj, id) => (objects[obj].contents || []).find((c) => c.id === id);

const FILLS = [
    { t: 't_lodge_30', item: 'lodge_item_39', obj: 'lodge_quayle_handbag', fact: 'lodge_quayle_have_3', room: 'lodge_library', text: /Tidemark degree/ },
    { t: 't_lodge_31', item: 'lodge_item_40', obj: 'lodge_oduya_briefcase', fact: 'lodge_hargreaves_online', room: 'lodge_bar', text: /Mei Lin Hargreaves/ },
    { t: 't_lodge_32', item: 'lodge_item_41', obj: 'lodge_wrona_duffel', fact: 'lodge_wrona_where', room: 'lodge_bar', text: /21:14[\s\S]*terrace/ },
];

for (const f of FILLS) {
    test(`${f.t}: ${f.item} in ${f.obj} grants ${f.fact}, once, with no fade, and the cell lists the route`, () => {
        const it = item(f.obj, f.item);
        assert.ok(it && it.takeable && it.readable, 'item is a takeable readable note in its container');
        assert.match(it.text, f.text);
        const t = trig(f.t);
        assert.equal(t.on, 'item_picked_up:notes');
        assert.equal(t.where.itemId, f.item);
        assert.equal(t.once, true);
        assert.equal(t.condition, undefined, 'no tamper fades the new route');
        assert.deepEqual(t.actions, [{ type: 'grant_fact', fact: f.fact }]);
        const route = facts[f.fact].deduction.routes.find((x) => x.id === f.t);
        assert.ok(route, 'route listed on the cell');
        assert.equal(route.room, f.room);
        assert.equal(route.closedBy, undefined);
        assert.equal(objects[f.obj].locked, true, 'still behind a lock');
    });
}

test('the fills add no tamper fade: none of their cells has a deduction_faded global', () => {
    const blob = JSON.stringify(sc);
    for (const id of ['lodge_quayle_have_3', 'lodge_hargreaves_online', 'lodge_wrona_where']) {
        assert.ok(!blob.includes(`deduction_faded_${id}`), `${id} is not faded by any tamper`);
    }
});

test('every lodge member has a member file on Siobhan\'s PC, in one format; only Quayle\'s grants and holds a degree', () => {
    const files = (objects.lodge_siobhan_pc.contents || []).filter((c) => /^Member file: /.test(c.name));
    assert.deepEqual(files.map((c) => c.name.slice(13)).sort(), ['Hargreaves', 'Menon', 'Oduya', 'Quayle', 'Wrona']);
    const re = /^MEMBER FILE\. [A-Za-z ]+, [A-Za-z ]+( \(Prof\.\))?\. Joined [^.]+\. Standing: [^.]+\. Degrees: [^.]+\. Sponsor: .+\. Subscription paid to [^.]+\.$/;
    for (const c of files) {
        assert.match(c.text, re, c.name);
        assert.equal(c.takeable, true);
        assert.equal(c.readable, true);
        const grants = sc.triggers.filter((t) => t.where && t.where.itemId === c.id);
        if (c.name.endsWith('Quayle')) {
            assert.match(c.text, /Degrees: Tidemark degree/);
            assert.equal(grants.length, 1);
        } else {
            assert.match(c.text, /Degrees: none conferred/);
            assert.equal(grants.length, 0, `${c.name} grants nothing`);
        }
    }
    // Quayle's file agrees with the portal and the ink on the year she joined
    assert.match(files.find((c) => c.name.endsWith('Quayle')).text, /Joined 1987/);
});
