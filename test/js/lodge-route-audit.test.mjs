// Slice A of MISTAKES_COST_INFO_PLAN: the eh_lodge route audit.
//
// Runs in the node-tests CI job (no database): the scenario is rendered with plain ruby ERB, the evaluator is the JS
// module social-deduction.js. Enumerates minimal settling sets per call, crosses tampers with talk closures, and checks
// independence, parts, contradiction and payoff (test/js/helpers/lodge-route-audit.mjs). Every failure is recorded in
// test/js/fixtures/lodge_route_audit/pending.json; the test fails on a failure that is not listed (a regression) and on
// a listed failure that no longer happens (a later slice fixed it: empty the entry). Report: tmp/lodge-route-audit/report.md
// (override with LODGE_AUDIT_REPORT). LODGE_AUDIT_UPDATE=1 rewrites pending.json and the committed baseline report.
// Run with: bin/test-js test/js/lodge-route-audit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import * as A from './helpers/lodge-route-audit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const fixtures = join(here, 'fixtures/lodge_route_audit');
const dir = mkdtempSync(join(tmpdir(), 'lodge-route-audit-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const D = await import(pathToFileURL(join(dir, 'systems/social-deduction.js')).href);

function render(file) {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: readFileSync(file, 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const sc = render(join(root, 'scenarios/eh_lodge/scenario.json.erb'));
const pendingFile = join(fixtures, 'pending.json');
const pending = existsSync(pendingFile) ? JSON.parse(readFileSync(pendingFile, 'utf8')).pending : {};
const result = A.runAudit(sc, D);
const report = A.renderReport(result, pending);
const reportPath = process.env.LODGE_AUDIT_REPORT || join(root, 'tmp/lodge-route-audit/report.md');
mkdirSync(dirname(reportPath), { recursive: true });
writeFileSync(reportPath, report);

if (process.env.LODGE_AUDIT_UPDATE === '1') {
    mkdirSync(fixtures, { recursive: true });
    const next = {};
    for (const k of A.failureKeys(result)) next[k] = result.failures[k].length;
    writeFileSync(pendingFile, JSON.stringify({
        _why: 'Expected audit failures on today\'s data (MISTAKES_COST_INFO_PLAN slice A). Key -> number of failing hands. Later slices (D, H, C, F) empty it; the test fails on a new failure and on an entry that no longer fails.',
        pending: next,
    }, null, 2) + '\n');
    writeFileSync(join(fixtures, 'report.md'), A.renderReport(result, next));
}

test('the audit finds the model it expects in eh_lodge', () => {
    assert.equal(result.ix.ded.suspects.length, 5);
    assert.ok(result.ix.cells.length >= 17);
    for (const s of result.ix.ded.suspects) assert.ok(result.sets[s].sets.length > 0, `${s} has a settling set`);
    assert.equal(result.tampers.wrong_call.length, 3);
    assert.equal(result.tampers.word_out.length, 4);
});

test('every failure is on the pending list, and every pending entry still fails', () => {
    const now = new Set(A.failureKeys(result));
    const listed = new Set(Object.keys(pending));
    const fresh = [...now].filter((k) => !listed.has(k));
    const stale = [...listed].filter((k) => !now.has(k));
    assert.deepEqual(fresh, [], `new audit failures (fix the route data, or list them with LODGE_AUDIT_UPDATE=1): ${fresh.join(', ')}`);
    assert.deepEqual(stale, [], `pending entries that now pass (remove them): ${stale.join(', ')}`);
});

test('expected failures on today\'s data are present', () => {
    const keys = A.failureKeys(result);
    assert.ok(keys.some((k) => /^light:part:quayle:tidemarked\/wave_tattoo$/.test(k)), 'Quayle\'s tattoo, one Cold or refused push');
    assert.ok(keys.some((k) => /^moderate:part:quayle:tidemarked\/wave_tattoo$/.test(k)), 'Quayle\'s tattoo, moderate hand');
    assert.ok(keys.some((k) => /^moderate:call:oduya$/.test(k)), 'Oduya after both tampers');
});

test('severe hand: every call keeps at least one settling set (never a soft lock)', () => {
    const bad = A.failureKeys(result).filter((k) => k.startsWith('severe:'));
    assert.deepEqual(bad, []);
});

// ---- Rules of the model, on a small fixture so a data change cannot hide a broken rule ----

function fixtureScenario() {
    const route = (o) => o;
    return {
        social: {
            intelFacts: {
                f_a_where: { deduction: { suspect: 'a', clue: 'room', routes: [route({ via: 'npc', id: 'a' }), route({ via: 'npc', id: 'w' }), route({ via: 'npc', id: 'b' }), route({ via: 'object', id: 'board' })] } },
                f_b_where: { deduction: { suspect: 'b', clue: 'room', routes: [route({ via: 'object', id: 'board' }), route({ via: 'trigger', id: 't_b', closedBy: 'deduction_faded_f_b_where' })] } },
            },
            deduction: {
                suspects: ['a', 'b'],
                slots: [{ id: 'where', perSuspect: 'exactlyOne' }],
                clues: { room: { slot: 'where', count: 1 } },
                profiles: [{ id: 'p', rule: { has: 'room' } }],
                onEarn: {},
            },
        },
        rooms: { r: { objects: [{ id: 'c1', type: 'suitcase', locked: true, lockType: 'key', contents: [{ id: 'it1', type: 'notes' }] }] } },
        triggers: [{ id: 't_b', on: 'item_picked_up:notes', where: { itemId: 'it1' }, actions: [{ type: 'grant_fact', fact: 'f_b_where' }] }],
    };
}
const hand = (o = {}) => ({ id: 'h', globals: new Set(o.globals || []), cold: new Set(o.cold || []), refused: new Set(o.refused || []) });

test('a via:npc route is closed while its NPC is Cold or Burned, with no closedBy data', () => {
    const ix = A.indexScenario(fixtureScenario());
    const cell = ix.cellById.get('f_a_where');
    const ids = (h) => A.factOptions(ix, 'f_a_where', h).map((o) => o.route.id).sort();
    assert.deepEqual(ids(hand()), ['a', 'b', 'board', 'w']);
    assert.deepEqual(ids(hand({ cold: ['a'] })), ['b', 'board', 'w']);
    assert.ok(A.routeClosed(ix, cell.routes[0], cell, hand({ cold: ['a'] })));
});

test('a refused request closes only that request\'s own routes', () => {
    const ix = A.indexScenario(fixtureScenario());
    const ids = (h) => A.factOptions(ix, 'f_a_where', h).map((o) => o.route.id).sort();
    assert.deepEqual(ids(hand({ refused: ['a|show'] })), ['b', 'board', 'w']);
    assert.deepEqual(ids(hand({ refused: ['b|gossip'] })), ['a', 'board', 'w']);
    assert.deepEqual(ids(hand({ refused: ['w|witness'] })), ['a', 'b', 'board']);
    // a's show-me refused leaves a's gossip route on another cell alone
    assert.deepEqual(A.factOptions(A.indexScenario(fixtureScenario()), 'f_b_where', hand({ refused: ['a|show'] })).length, 2);
});

test('a tamper closes only the routes carrying its closedBy global', () => {
    const ix = A.indexScenario(fixtureScenario());
    const objs = (h) => A.factOptions(ix, 'f_b_where', h).map((o) => o.objects[0]).sort();
    assert.deepEqual(objs(hand()), ['c1', 'object:board']);
    assert.deepEqual(objs(hand({ globals: ['deduction_faded_f_b_where'] })), ['object:board']);
});

test('independence needs no shared fact and no shared object', () => {
    const ix = A.indexScenario(fixtureScenario());
    // f_a_where and f_b_where both have the board: they cannot be met through disjoint objects when the board is all b has
    const h = hand({ globals: ['deduction_faded_f_b_where'] });
    assert.equal(A.independentPair(ix, ['f_a_where'], ['f_a_where'], h), null, 'a set shares its own fact');
    const free = A.independentPair(ix, ['f_a_where'], ['f_b_where'], hand());
    assert.ok(free, 'a (npc) and b (bag) are independent when the bag is open');
    // with the bag faded both would need the board; a still has the npcs so they stay independent
    assert.ok(A.independentPair(ix, ['f_a_where'], ['f_b_where'], h));
    // but if every route of a ends at the board, sharing it fails
    const cold = hand({ globals: ['deduction_faded_f_b_where'], cold: ['a', 'w', 'b'] });
    assert.equal(A.independentPair(ix, ['f_a_where'], ['f_b_where'], cold), null);
});

test('onEarn chain counts as the object it depends on', () => {
    const f = fixtureScenario();
    f.social.intelFacts.f_a_mail = { deduction: { suspect: 'a', clue: 'room', routes: [{ via: 'mail', room: 'r', place: 'a mailbox' }] } };
    f.social.deduction.onEarn = { f_b_where: [{ type: 'set_global', key: 'acct_lodge_a', value: true }] };
    const ix = A.indexScenario(f);
    const opts = A.factOptions(ix, 'f_a_mail', hand());
    assert.deepEqual(opts.map((o) => o.objects).sort(), [['mailbox:a', 'c1'], ['mailbox:a', 'object:board']]);
    assert.deepEqual(A.factOptions(ix, 'f_a_mail', hand({ globals: ['deduction_faded_f_b_where'] })).map((o) => o.objects), [['mailbox:a', 'object:board']]);
});

test('contradiction: a false hearsay item is contradictable only while a confirmed cell survives', () => {
    const f = fixtureScenario();
    f.social.intelFacts.h1 = { hearsay: { suspect: 'a', clue: 'room' } };
    // b has the room; a claim that a has it is false only when the truth says so, so make a not have it: drop a's cell
    delete f.social.intelFacts.f_a_where;
    const ix = A.indexScenario(f);
    const item = A.hearsayItems(ix)[0];
    assert.ok(A.contradictable(ix, D, item, hand()).false);
    assert.ok(A.contradictable(ix, D, item, hand()).ok);
    const closed = hand({ globals: ['deduction_faded_f_b_where'] });
    closed.cold = new Set();
    // the bag is faded but the board still reaches b's cell: still contradictable
    assert.ok(A.contradictable(ix, D, item, closed).ok);
});

test('payoff: a dearer route with nothing of its own is a gap, a trigger with extra grants is not', () => {
    const f = fixtureScenario();
    const ix = A.indexScenario(f);
    const gaps = A.payoffGaps(ix);
    assert.deepEqual(gaps.map((g) => g.key), ['t_b@f_b_where']);
    f.triggers[0].actions.push({ type: 'grant_fact', fact: 'f_a_where' });
    assert.deepEqual(A.payoffGaps(A.indexScenario(f)).map((g) => g.key), []);
});
