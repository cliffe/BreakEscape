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

// CLOSED_WAY_R1 finding 7: a talk route the ink has shut must say so (closedBy), or its cell's tile claims the person is still a way.
// Each closure added here is tied to the ink condition that really hides the option, and to a declared boolean global.
const ink = (name) => readFileSync(join(root, `scenarios/eh_lodge/ink/${name}.ink`), 'utf8');
const npcRoute = (cell, id) => sc.social.intelFacts[cell].deduction.routes.find((r) => r.via === 'npc' && r.id === id);
const declaredFalse = (g) => sc.globalVariables[g] === false;
const guardLine = (src, marker) => src.split('\n').find((l) => l.includes(marker)) || '';

test('Gwen\'s claim-ticket route closes when she is Cold or Burned, as her ink hides the option', () => {
    const r = npcRoute('lodge_oduya_o', 'ded_l_steward');
    const line = guardLine(ink('ded_l_steward'), '-> gwen_trick');
    for (const g of ['ded_l_steward_cold', 'ded_l_steward_burned']) {
        assert.ok(r.closedBy.includes(g), `steward route closedBy has ${g}`);
        assert.ok(line.includes(`not ${g}`), `the option is hidden by ${g}`);
        assert.ok(declaredFalse(g), `${g} is a declared boolean`);
    }
});

test('Kwame\'s card route closes once he has reported, as his ink hides the offer', () => {
    const r = npcRoute('lodge_menon_b', 'ded_l_barman');
    assert.ok(r.closedBy.includes('ded_l_barman_reported'));
    const src = ink('ded_l_barman');
    const lines = src.split('\n').filter((l) => l.includes('not barman_trick_done and not barman_trick_won'));
    assert.ok(lines.length > 0 && lines.every((l) => l.includes('not ded_l_barman_reported')), 'every gate of the card trick checks the report');
    assert.ok(declaredFalse('ded_l_barman_reported'));
});

test('Menon\'s bag route closes after a fight that knocks him out, whichever way it is graded', () => {
    const r = npcRoute('lodge_menon_b', 'ded_l_menon');
    const src = ink('ded_l_menon');
    assert.ok(/lodge_menon_qpq and not menon_qpq_seen and (?:not lodge_topic_mode and )?not ded_l_menon_cold and not ded_l_menon_burned and not pq_ded_l_menon_beaten and not pq_ded_l_menon_wronged and not menon_done\(\)/.test(src), 'the thanks greeting is hidden by a knockout either way');
    const done = src.slice(src.indexOf('=== function menon_done()'), src.indexOf('=== function menon_done()') + 300);
    for (const g of ['pq_ded_l_menon_beaten', 'pq_ded_l_menon_wronged']) {
        assert.ok(r.closedBy.includes(g), `menon route closedBy has ${g}`);
        assert.ok(done.includes(g), `menon_done() reads ${g}`);
        assert.ok(declaredFalse(g), `${g} is a declared boolean`);
    }
});

// No closure may happen for one side only: a route closed by a wrong knockout (pq_<s>_wronged) must also close on a right one
// (pq_<s>_beaten, or pq_<s>_revealed, which the server writes with every beaten), and the reverse.
test('every route closed by one fight outcome is closed by the other', () => {
    for (const x of routesOf(sc)) {
        const by = [].concat(x.route.closedBy || []);
        for (const s of suspects) {
            const wronged = by.includes(`pq_${s}_wronged`);
            const right = by.includes(`pq_${s}_beaten`) || by.includes(`pq_${s}_revealed`);
            assert.equal(wronged, right, where(x));
        }
        assert.ok(by.length <= 4, `${where(x)}: at most 4 closedBy globals`);
    }
});
