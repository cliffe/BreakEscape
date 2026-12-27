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
        assert.deepEqual(caseObj.routeFacts, ['lodge_wrona_b']);
        assert.ok(caseObj.contents.some((c) => c.id === 'lodge_item_55'));
    });
}

// Every innocent is clearable from a find: each of the 20 dealt cells has at least one route that is an object or
// trigger, not only talk.
test('every suspect cell has a route that is a find, not only talk', () => {
    const facts = render(1).social.intelFacts || {};
    const cells = Object.entries(facts).filter(([, f]) => f && f.deduction && Array.isArray(f.deduction.routes));
    assert.equal(cells.length, 20);
    for (const [id, f] of cells) assert.ok(f.deduction.routes.some((r) => r.via === 'trigger'), id);
});
