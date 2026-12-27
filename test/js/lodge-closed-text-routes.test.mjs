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
