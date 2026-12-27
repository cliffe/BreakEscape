// Every lodge deduction route that can close (closedBy, or a wrongly named suspect's NPC route) says what the player lost: its `closedText` is what the casebook's
// gone-quiet tile shows. The text is the same in every deal. Failure messages name the cell and route kind only.
// Run with: bin/test-js test/js/lodge-closed-text-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const render = (seed) => {
    const r = rubySync(['-rerb', '-e', `srand(${seed}); puts ERB.new(STDIN.read).result(binding)`],
        { input: erb, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, 'the lodge scenario renders');
    return JSON.parse(r.stdout);
};
const sc = render(1);
const routesOf = (scenario) => Object.entries(scenario.social.intelFacts)
    .flatMap(([cell, f]) => ((f.deduction && f.deduction.routes) || []).map((route, i) => ({ cell, i, route })));
const ded = sc.social.deduction;
const suspects = ded.suspects.map((s) => (typeof s === 'string' ? s : s.id));
// a route closes on a closedBy global, or (stakes.wrongNameClosesTalk) when its suspect NPC was wrongly named
const byName = ({ route }) => ded.stakes.wrongNameClosesTalk === true && route.via === 'npc' && suspects.includes(route.id);
const canClose = (x) => [].concat(x.route.closedBy || []).length > 0 || byName(x);
const where = ({ cell, i, route }) => `${cell} route ${i} (${route.via})`;

test('every route that can close has a closedText of 1 to 120 characters', () => {
    const closable = routesOf(sc).filter(canClose);
    assert.equal(closable.length, 12);
    for (const x of closable) {
        const t = x.route.closedText;
        assert.ok(typeof t === 'string' && t.trim().length > 0 && t.trim().length <= 120, where(x));
    }
});

test('no route that cannot close carries a closedText', () => {
    for (const x of routesOf(sc).filter((y) => !canClose(y))) assert.ok(!('closedText' in x.route), where(x));
});

test('the closedText of each cell is the same whichever way the case is dealt', () => {
    const texts = (scenario) => Object.fromEntries(Object.entries(scenario.social.intelFacts)
        .map(([cell, f]) => [cell, ((f.deduction && f.deduction.routes) || []).map((r) => r.closedText || '').filter(Boolean).sort().join('|')]));
    const first = texts(sc);
    for (const seed of [2, 3, 4, 5, 6]) {
        const other = texts(render(seed));
        for (const cell of Object.keys(first)) assert.ok(other[cell] === first[cell], `${cell}, seed ${seed}`);
    }
});

// CLOSED_WAY_R1 findings 1-2: a person route's text must be true for every cause that closes it, a won talk (the person just helped)
// and a knock-out included, so it says what the player can no longer get, never that the person "won't" help or talk.
const PERSON = {
    ded_l_quayle: 'Prof. Quayle', ded_l_menon: 'Menon', ded_l_barman: 'Kwame', ded_l_oduya: 'Oduya',
    ded_l_steward: 'Gwen', ded_l_wrona: 'Wrona', ded_l_hargreaves: 'Hargreaves'
};

test('every person route says "You can\'t get this from <that person> now." and none says "won\'t"', () => {
    const people = routesOf(sc).filter((x) => x.route.via === 'npc' && 'closedText' in x.route);
    assert.equal(people.length, 9);
    for (const x of people) {
        assert.ok(PERSON[x.route.id], `${where(x)}: a person with a name in this test`);
        assert.equal(x.route.closedText, `You can't get this from ${PERSON[x.route.id]} now.`, where(x));
    }
    for (const x of routesOf(sc).filter((y) => 'closedText' in y.route)) assert.ok(!/won['’]t|will not/i.test(x.route.closedText), where(x));
});
