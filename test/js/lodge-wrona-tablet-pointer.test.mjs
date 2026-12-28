// The lodge: Wrona's Where (tablet, PIN) and Bag (inner pouch) both come from his tablet case on the terrace, which also
// holds the tablet's PIN card. A blind player with lock picks never found the case. The tablet in the bar now says where
// its case is, in its description and inside the PIN pad (lockedHint). It names the place only, never the code, and is
// the same text whether or not Wrona is guilty (it is static, not dealt).
// Run with: bin/test-js test/js/lodge-wrona-tablet-pointer.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const render = (seed) => {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', `srand(${seed}); puts ERB.new(STDIN.read).result(binding)`],
        { input: erb, encoding: 'utf8', env: plainRubyEnv() });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
};
const find = (sc, room, id) => sc.rooms[room].objects.find((o) => o.id === id);

for (const seed of [1, 2, 3]) {
    const sc = render(seed);
    const tablet = find(sc, 'lodge_bar', 'wrona_tablet');
    const caseObj = find(sc, 'lodge_terrace', 'wrona_tablet_case');

    test(`seed ${seed}: the tablet points to its case on the terrace, in the pad and in its description`, () => {
        assert.equal(tablet.lockType, 'pin');
        assert.match(tablet.lockedHint, /case/i);
        assert.match(tablet.lockedHint, /terrace/i);
        assert.match(tablet.observations, /case is out on the terrace/i);
    });

    test(`seed ${seed}: the pointer never carries a code`, () => {
        assert.doesNotMatch(tablet.lockedHint, /\d/);
        assert.doesNotMatch(tablet.observations, /\d/);
        assert.ok(!tablet.lockedHint.includes(String(tablet.requires)));
    });

    test(`seed ${seed}: the case it points to exists on the terrace and holds the Bag find`, () => {
        assert.ok(caseObj, 'wrona_tablet_case on lodge_terrace');
        const routes = sc.social.intelFacts.tc_ded_l_wrona_belongings_1.deduction.routes;
        assert.ok(routes.some((r) => r.via === 'object' && r.id === 'lodge_item_55'));
        assert.ok(caseObj.contents.some((c) => c.id === 'lodge_item_55'));
    });
}

// Each member has five cells. Where, one interest and one belonging are read from something that is not talk; the
// other interest is the member's errand, and the other belonging is what their coat shows.
test('every member can be read from finds: door log or object, portal, pocket and coat', () => {
    const sc = render(1);
    const facts = sc.social.intelFacts;
    const coats = sc.social.deduction.topicClues.objectTexts;
    const vias = (id) => facts[id].deduction.routes.map((r) => r.via);
    for (const m of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        for (const topic of ['location_0', 'interests_0', 'belongings_1']) {
            const v = vias(`tc_ded_l_${m}_${topic}`);
            assert.ok(v.some((x) => ['ops', 'object', 'osint'].includes(x)), `${m} ${topic}: ${v}`);
        }
        assert.ok(vias(`tc_ded_l_${m}_interests_1`).includes('favour'), `${m} errand`);
        assert.equal(coats[`lodge_coat_${m}`]?.cell, `tc_ded_l_${m}_belongings_0`, `${m} coat`);
    }
});
