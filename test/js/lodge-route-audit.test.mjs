// Slice A of MISTAKES_COST_INFO_PLAN: the eh_lodge route audit.
//
// Runs in the node-tests CI job (no database): the scenario is rendered with plain ruby ERB, the evaluator is the JS
// module social-deduction.js. Enumerates minimal settling sets per call, crosses tampers with talk closures, and checks
// independence, parts, contradiction and payoff (test/js/helpers/lodge-route-audit.mjs). Every failure is recorded in
// test/js/fixtures/lodge_route_audit/pending.json; the test fails on a failure that is not listed (a regression) and on
// a listed failure that no longer happens or whose hand count changed in either direction (a later slice moved it:
// run LODGE_AUDIT_UPDATE=1). Report: tmp/lodge-route-audit/report.md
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
import { rubySync } from './helpers/ruby-preload.mjs';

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

// Plain ERB, no rails. The server renders through lib/break_escape/scenario_binding.rb; the lodge template uses only
// Kernel.rand and locals today, so the structure is the same. If a later slice calls a binding helper this fails with a
// message that says so.
function render(file) {
    const r = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: readFileSync(file, 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.error) assert.fail(`ruby is needed on PATH to render the lodge ERB (${r.error.message})`);
    if (r.status !== 0 && /undefined (local variable or )?method [`'‘]?(\w+)/.test(r.stderr)) {
        const name = /undefined (?:local variable or )?method [`'‘]?(\w+)/.exec(r.stderr)[1];
        assert.fail(`the lodge ERB calls "${name}", a BreakEscape::ScenarioBinding helper this test's plain ERB render does not have. `
            + `Render through lib/break_escape/scenario_binding.rb (see lodge-ask-about.test.mjs) or add the helper here.\n${r.stderr}`);
    }
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const sc = render(join(root, 'scenarios/eh_lodge/scenario.json.erb'));
const pendingFile = join(fixtures, 'pending.json');
const pendingRaw = existsSync(pendingFile) ? JSON.parse(readFileSync(pendingFile, 'utf8')) : {};
let pending = pendingRaw.pending || {};
const result = A.runAudit(sc, D);
const report = A.renderReport(result, pending);
const reportPath = process.env.LODGE_AUDIT_REPORT || join(root, 'tmp/lodge-route-audit/report.md');
mkdirSync(dirname(reportPath), { recursive: true });
writeFileSync(reportPath, report);

if (process.env.LODGE_AUDIT_UPDATE === '1') {
    mkdirSync(fixtures, { recursive: true });
    const next = {};
    for (const k of A.failureKeys(result)) {
        next[k] = { hands: result.failures[k].length };
        if (pending[k] && pending[k].note) next[k].note = pending[k].note; // notes survive a rebaseline
    }
    writeFileSync(pendingFile, JSON.stringify({
        _why: 'Expected audit failures on today\'s data (MISTAKES_COST_INFO_PLAN slice A). Key -> { hands: number of failing hands, note? }. Later slices (D, H, C, F) empty it; the test fails on a new failure, on an entry that no longer fails and on an entry whose hand count changed (run LODGE_AUDIT_UPDATE=1 to rebaseline once the change is intended).',
        _notes: pendingRaw._notes, // free-text notes about entries that no longer show; kept across a rebaseline
        pending: next,
    }, null, 2) + '\n');
    pending = next;
    writeFileSync(join(fixtures, 'report.md'), A.renderReport(result, pending));
}

test('the audit finds the model it expects in eh_lodge', () => {
    assert.equal(result.ix.ded.suspects.length, 5);
    assert.ok(result.ix.cells.length >= 17);
    for (const s of result.ix.ded.suspects) assert.ok(result.sets[s].sets.length > 0, `${s} has a settling set`);
    // PQ slice 7: the deduction_tamper actions are gone, so no tamper has a global to set.
    assert.equal(result.tampers.wrong_call.globals.length, 0);
    assert.equal(result.tampers.word_out.globals.length, 0);
    // MCI F3: Kwame's answers are hearsay now, so word_out leaves no talk route Cold.
    assert.deepEqual(result.tampers.word_out.cold, []);
    assert.deepEqual(result.tampers.both.cold, []);
});

test('MCI F3: Kwame has no talk route on any cell (only the slice-9 card trick on Menon B), so word_out and both hands have no route of his to close', () => {
    for (const c of result.ix.cells) assert.ok(!c.routes.some((r) => r.via === 'npc' && r.id === 'ded_l_barman' && c.id !== 'lodge_menon_b'), `${c.id}: no Kwame route`);
    const none = A.closures(result.ix).find((c) => c.id === 'none');
    for (const [name, tamper] of Object.entries(result.tampers)) assert.equal(A.makeHand(name, tamper, none).cold.has('ded_l_barman'), false, name);
});

test('every failure is on the pending list, and every pending entry still fails', () => {
    const d = A.comparePending(result.failures, pending);
    const how = 'Fix the route data, or run LODGE_AUDIT_UPDATE=1 to rebaseline once the change is intended';
    assert.deepEqual(d.fresh, [], `new audit failures. ${how}: ${d.fresh.join(', ')}`);
    assert.deepEqual(d.grew, [], `a pending failure now appears in more hands (a regression). ${how}: ${d.grew.join(' | ')}`);
    assert.deepEqual(d.shrank, [], `a pending failure now appears in fewer hands (a later slice improved it). Run LODGE_AUDIT_UPDATE=1 to update the baseline: ${d.shrank.join(' | ')}`);
    assert.deepEqual(d.stale, [], `pending entries that now pass. Run LODGE_AUDIT_UPDATE=1 to drop them: ${d.stale.join(', ')}`);
});

test('the committed report.md is the report for the current data and pending list', () => {
    const committed = join(fixtures, 'report.md');
    assert.ok(existsSync(committed), 'run LODGE_AUDIT_UPDATE=1 to write the baseline report');
    assert.equal(readFileSync(committed, 'utf8'), A.renderReport(result, pending), 'report.md is stale: run LODGE_AUDIT_UPDATE=1');
});

test('pending comparison: spread, shrink, new and stale are each reported', () => {
    const f = { a: ['h1', 'h2'], b: ['h1'], c: ['h1'] };
    const d = A.comparePending(f, { a: 1, b: { hands: 2 }, d: 1 });
    assert.equal(d.grew.length, 1);
    assert.ok(/^a: 1 -> 2/.test(d.grew[0]));
    assert.equal(d.shrank.length, 1);
    assert.ok(/^b: 2 -> 1/.test(d.shrank[0]));
    assert.deepEqual(d.fresh, ['c (1 hand(s))']);
    assert.deepEqual(d.stale, ['d']);
    const same = A.comparePending({ a: ['x', 'y'] }, { a: { hands: 2, note: 'n' } });
    assert.deepEqual(same, { fresh: [], stale: [], grew: [], shrank: [] });
});

test('expected failures on today\'s data are present, and the ones slices D and H cleared stay cleared', () => {
    const keys = A.failureKeys(result);
    // slice D (second clues) cleared Quayle's talk-only tattoo in the light hands, Oduya's Codex half and Oduya's call
    assert.ok(!keys.some((k) => /^light:part:quayle:/.test(k)), 'no light-hand part failure for Quayle');
    assert.ok(!keys.some((k) => /^moderate:part:oduya:/.test(k)), 'Oduya\'s Scribe parts keep two independent routes');
    // slice H (rule 1d fills) cleared the degree summons part and the three payoff gaps
    assert.ok(!keys.some((k) => /^moderate:part:quayle:tidemarked\/wave_tattoo\|tidemark_degree$/.test(k)), 'the handbag summons is a second degree route outside the office gate');
    // PQ slice 7 retired routes; the payoff entries left on the pending list are rivals that grant what a sibling grants.
    assert.ok(keys.every((k) => !k.startsWith('payoff:') || pending[k]), 'every payoff gap is a known, baselined one');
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
        rooms: {
            r: {
                objects: [
                    { id: 'c1', type: 'suitcase', locked: true, lockType: 'key', contents: [{ id: 'it1', type: 'notes' }] },
                    { id: 'board', type: 'notes' },
                    { id: 'pc_a', type: 'mail_terminal', minigameData: { accountIds: ['lodge_a_mail'] } },
                    { id: 'safe1', type: 'safe', locked: true, lockType: 'password', requires: 'Brinesong' },
                ],
            },
        },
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
    assert.deepEqual(objs(hand()), ['board', 'c1']);
    assert.deepEqual(objs(hand({ globals: ['deduction_faded_f_b_where'] })), ['board']);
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
    assert.deepEqual(opts.map((o) => o.objects).sort(), [['pc_a', 'board'], ['pc_a', 'c1']]);
    assert.deepEqual(A.factOptions(ix, 'f_a_mail', hand({ globals: ['deduction_faded_f_b_where'] })).map((o) => o.objects), [['pc_a', 'board']]);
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

test('payoff: an access payoff is judged by what the item gives, a written password included', () => {
    const f = fixtureScenario();
    f.rooms.r.objects[0].contents.push({ id: 'it2', type: 'notes', text: 'Laptop: Brinesong (the band)' });
    const ix = A.indexScenario(f);
    assert.ok(A.givesAccess(ix, { id: 'x', type: 'notes', text: 'AV laptop: Brinesong' }), 'a password in the text opens the safe');
    assert.ok(!A.givesAccess(ix, { id: 'x', type: 'notes', text: 'Shopping list' }));
    assert.ok(!A.givesAccess(ix, { id: 'x', type: 'key' }), 'item type alone is not a payoff');
    assert.deepEqual(A.routePayoff(ix, ix.cellById.get('f_b_where').routes[1], ix.cellById.get('f_b_where')).access, ['it2']);
    assert.deepEqual(A.payoffGaps(ix).map((g) => g.key), [], 'the written password turns the gap green');
});

// Two routes to one cell at the same cost, nothing cheaper: only `<=` flags both (strict `<` flags neither).
function twinFixture() {
    const f = fixtureScenario();
    f.social.intelFacts.f_b_where.deduction.routes = [{ via: 'trigger', id: 't_b' }, { via: 'trigger', id: 't_b2' }];
    f.rooms.r.objects.push({ id: 'c2', type: 'suitcase', locked: true, lockType: 'key', contents: [{ id: 'it3', type: 'notes' }] });
    f.triggers.push({ id: 't_b2', on: 'item_picked_up:notes', where: { itemId: 'it3' }, actions: [{ type: 'grant_fact', fact: 'f_b_where' }] });
    return f;
}

test('payoff: the same-or-lower rule flags both routes of an equal-cost pair that pay nothing (pins <= over <)', () => {
    const ix = A.indexScenario(twinFixture());
    const [a, b] = ix.cellById.get('f_b_where').routes;
    assert.equal(A.routeCost(ix, a, ix.cellById.get('f_b_where')), A.routeCost(ix, b, ix.cellById.get('f_b_where')));
    assert.deepEqual(A.payoffGaps(ix).map((g) => g.key).sort(), ['t_b2@f_b_where', 't_b@f_b_where']);
});

test('payoff: a gate output in a shared room does not separate two peers there, but pays against a rival elsewhere', () => {
    const f = twinFixture();
    f.triggers.push({ id: 't_print', on: 'biometric_scan', where: { targetId: 'r' }, actions: [{ type: 'set_global', key: 'the_print', value: 'a' }] });
    f.rooms.r.objects.push({ id: 'disp', type: 'notes', observationVariants: [{ condition: 'globalVars.the_print === "a"', value: 'Last print: A' }] });
    let ix = A.indexScenario(f);
    assert.deepEqual(A.roomOutputs(ix, 'r'), ['the_print']);
    assert.deepEqual(A.payoffGaps(ix).map((g) => g.key).sort(), ['t_b2@f_b_where', 't_b@f_b_where'], 'two equal routes in the gated room are both gaps');
    // one route in the gated room against a rival in a room without the output: the print pays it
    f.social.intelFacts.f_b_where.deduction.routes = [{ via: 'trigger', id: 't_b' }, { via: 'object', id: 'far' }];
    f.rooms.r2 = { objects: [{ id: 'far', type: 'notes' }] };
    ix = A.indexScenario(f);
    assert.deepEqual(A.payoffGaps(ix).map((g) => g.key), []);
    assert.deepEqual(A.routePayoff(ix, ix.cellById.get('f_b_where').routes[0], ix.cellById.get('f_b_where'), undefined,
        [ix.cellById.get('f_b_where').routes[1]]).outputs, ['the_print']);
});

test('room outputs: readers match by whole key, and the setting trigger does not read its own key', () => {
    const f = fixtureScenario();
    f.triggers.push({ id: 't_print', on: 'biometric_scan', where: { targetId: 'r' }, actions: [{ type: 'set_global', key: 'the_print', value: 'a' }] });
    f.rooms.r.objects.push({ id: 'disp', type: 'notes', observationVariants: [{ condition: 'globalVars.the_print_log === "a"', value: 'x' }] });
    assert.deepEqual(A.roomOutputs(A.indexScenario(f), 'r'), [], 'the_print_log is a different key');
    f.triggers[1].condition = 'globalVars.the_print';
    assert.deepEqual(A.roomOutputs(A.indexScenario(f), 'r'), [], 'the setter itself is not a reader');
    f.triggers.push({ id: 't_read', on: 'global_variable_changed:the_print', actions: [] });
    assert.deepEqual(A.roomOutputs(A.indexScenario(f), 'r'), ['the_print']);
});

test('access: a key id counts only when some lock asks for it, and a PIN matches as a whole token', () => {
    const f = fixtureScenario();
    f.rooms.r.objects.push({ id: 'door', type: 'safe', locked: true, lockType: 'pin', pin: '1403' });
    const ix = A.indexScenario(f);
    assert.ok(!A.givesAccess(ix, { id: 'x', type: 'key', key_id: 'decoy_key' }), 'a decoy key opens nothing');
    f.rooms.r.objects.push({ id: 'door2', type: 'safe', locked: true, lockType: 'key', requires: 'real_key' });
    assert.ok(A.givesAccess(A.indexScenario(f), { id: 'x', type: 'key', key_id: 'real_key' }));
    assert.ok(A.givesAccess(ix, { id: 'x', type: 'notes', text: 'Code 1403 for the cellar' }));
    assert.ok(!A.givesAccess(ix, { id: 'x', type: 'notes', text: 'Opens at 214035 hours' }), 'a PIN inside a longer number is not the PIN');
});

test('ambiguity: two objects that set one global, or two osint desks in a room, throw instead of taking the first', () => {
    const f = fixtureScenario();
    f.triggers.push({ id: 't_g', on: 'global_variable_changed:flag_x', actions: [{ type: 'grant_fact', fact: 'f_a_where' }] });
    f.social.intelFacts.f_a_where.deduction.routes.push({ via: 'trigger', id: 't_g' });
    const setter = (id) => ({ id, type: 'notes', onRead: { actions: [{ type: 'set_global', key: 'flag_x', value: true }] } });
    f.rooms.r.objects.push(setter('s1'));
    const route = f.social.intelFacts.f_a_where.deduction.routes.at(-1);
    const cell = (x) => x.cellById.get('f_a_where');
    try { A.objectOf(A.indexScenario(f), route, cell(A.indexScenario(f))); } catch (e) { assert.fail(`one setter should resolve: ${e.message}`); }
    f.rooms.r.objects.push(setter('s2'));
    const ix = A.indexScenario(f);
    assert.throws(() => A.objectOf(ix, route, cell(ix)), /2 objects set "flag_x"/);
    // Several setters are accepted when each names this cell in routeFacts, and only then.
    const named = (id, facts) => ({ ...setter(id), routeFacts: facts });
    f.rooms.r.objects.splice(-2, 2, named('s1', ['f_a_where']), named('s2', ['f_a_where']));
    const ok = A.indexScenario(f);
    assert.equal(A.objectOf(ok, route, cell(ok)), 's1', 'two setters naming the same fact resolve');
    f.rooms.r.objects.splice(-2, 2, named('s1', ['f_a_where']), named('s2', ['f_other']));
    const bad = A.indexScenario(f);
    assert.throws(() => A.objectOf(bad, route, cell(bad)), /2 objects set "flag_x"/);
    const g = fixtureScenario();
    g.rooms.r.objects.push({ id: 'o1', type: 'osint-workstation' }, { id: 'o2', type: 'osint-workstation' });
    const ig = A.indexScenario(g);
    assert.throws(() => A.objectOf(ig, { via: 'osint', room: 'r' }, ig.cells[0]), /2 osint-workstations/);
});

test('one object is one id: an object route and a trigger route on the same container share it', () => {
    const f = fixtureScenario();
    f.social.intelFacts.f_a_where.deduction.routes = [{ via: 'object', id: 'c1' }];
    f.social.intelFacts.f_b_where.deduction.routes = [{ via: 'trigger', id: 't_b' }];
    let ix = A.indexScenario(f);
    const a = ix.cellById.get('f_a_where');
    const b = ix.cellById.get('f_b_where');
    assert.equal(A.objectOf(ix, a.routes[0], a), 'c1');
    assert.equal(A.objectOf(ix, b.routes[0], b), 'c1');
    assert.equal(A.independentPair(ix, ['f_a_where'], ['f_b_where'], hand()), null, 'one container is not independent of itself');
    // a global-fired trigger resolves to the log terminal whose flag action sets the global
    f.rooms.r.objects.push({ id: 'logterm', type: 'ops_log_terminal', minigameData: { flagActions: [{ type: 'set_global', key: 'log_done', value: true }] } });
    f.triggers.push({ id: 't_log', on: 'global_variable_changed:log_done', where: { value: true }, actions: [{ type: 'grant_fact', fact: 'f_b_where' }] });
    f.social.intelFacts.f_b_where.deduction.routes = [{ via: 'trigger', id: 't_log' }];
    f.social.intelFacts.f_a_where.deduction.routes = [{ via: 'object', id: 'logterm' }];
    ix = A.indexScenario(f);
    assert.equal(A.objectOf(ix, ix.cellById.get('f_b_where').routes[0], ix.cellById.get('f_b_where')), 'logterm');
    assert.equal(A.independentPair(ix, ['f_a_where'], ['f_b_where'], hand()), null);
});

test('B1 in the small: a trigger-fired tamper keyed on an NPC\'s report global closes that NPC in every hand', () => {
    const f = fixtureScenario();
    f.triggers.push({ id: 't_lodge_word_out', on: 'global_variable_changed:b_reported', where: { value: true },
        actions: [{ type: 'deduction_tamper', facts: ['f_a_where'] }] });
    const ix = A.indexScenario(f);
    const t = A.tamperHands(ix);
    assert.deepEqual(t.word_out.cold, ['b']);
    assert.deepEqual(t.both.cold, ['b']);
    assert.deepEqual(t.wrong_call.cold, []);
    const none = { id: 'none', tier: 'none', cold: [], refused: [] };
    const pair = { id: 'pair', tier: 'pair', cold: ['a'], refused: [] };
    for (const c of [none, pair]) {
        const h = A.makeHand('word_out', t.word_out, c);
        assert.ok(h.cold.has('b'));
        assert.ok(!A.factOptions(ix, 'f_a_where', h).some((o) => o.route.id === 'b'), 'b\'s route is closed');
    }
    assert.ok(A.factOptions(ix, 'f_a_where', A.makeHand('wrong_call', t.wrong_call, none)).some((o) => o.route.id === 'b'));
});

test('contradiction: a hand that closes every route to the cells loses it, and a true item is skipped', () => {
    const f = fixtureScenario();
    f.social.deduction.clues = { room: { slot: 'where', count: 1 }, other: { slot: 'where', count: 1 } };
    f.social.intelFacts.f_a_where.deduction = { suspect: 'a', clue: 'other', routes: [{ via: 'object', id: 'board', closedBy: 'board_gone' }] };
    f.social.intelFacts.f_b_where.deduction.routes = [{ via: 'object', id: 'board', closedBy: 'board_gone' }];
    f.social.intelFacts.h1 = { hearsay: { suspect: 'a', clue: 'room' } }; // false: b has the room
    const ix = A.indexScenario(f);
    const item = A.hearsayItems(ix)[0];
    const open = A.contradictable(ix, D, item, hand());
    assert.equal(open.false, true);
    assert.equal(open.ok, true);
    const lost = A.contradictable(ix, D, item, hand({ globals: ['board_gone'] }));
    assert.equal(lost.false, true);
    assert.equal(lost.ok, false, 'no cell reachable, so the false claim stands');
    // a true item (b has the room) is skipped
    assert.equal(A.contradictable(ix, D, { id: 'h2', suspect: 'b', clue: 'room' }, hand()).false, false);
});

test('settling sets: a bounded search throws whenever it is cut short, even when no set reaches the bound', () => {
    const ix = A.indexScenario(fixtureScenario());
    const full = A.settlingSets(ix, D, 'a');
    assert.ok(full.sets.length > 0);
    assert.equal(A.settlingSets(ix, D, 'a', ix.cells.length).sets.length, full.sets.length);
    assert.throws(() => A.settlingSets(ix, D, 'a', ix.cells.length - 1), /cut short/);
    assert.throws(() => A.settlingSets(ix, D, 'a', 1), /cut short/);
});

// ---- Follow-up to review R3 (m1 to m4 and the optional `object` field) ----

test('m1 ambiguity: two PCs that admit one person throw, and a route `object` resolves it', () => {
    const f = fixtureScenario();
    f.accountProfiles = { prof_g: { for: { people: ['p1'] }, contents: [{ id: 'file1', onRead: { setVariable: 'prof_g' } }] } };
    f.triggers.push({ id: 't_prof', on: 'global_variable_changed:prof_g', actions: [{ type: 'grant_fact', fact: 'f_a_where' }] });
    f.social.intelFacts.f_a_where.deduction.routes.push({ via: 'trigger', id: 't_prof' });
    const pc = (id) => ({ id, type: 'pc', access: { people: ['p1'] } });
    f.rooms.r.objects.push(pc('pc1'));
    const route = () => f.social.intelFacts.f_a_where.deduction.routes.at(-1);
    let ix = A.indexScenario(f);
    assert.equal(A.objectOf(ix, route(), ix.cellById.get('f_a_where')), 'pc1', 'one PC resolves');
    f.rooms.r.objects.push(pc('pc2'));
    ix = A.indexScenario(f);
    assert.throws(() => A.objectOf(ix, route(), ix.cellById.get('f_a_where')), /2 PCs admit p1 \(pc1,pc2\)/);
    route().object = 'pc2';
    assert.equal(A.objectOf(ix, route(), ix.cellById.get('f_a_where')), 'pc2', 'an explicit object wins');
});

test('route `object`: preferred over the inferred object, and a name that is no room object throws', () => {
    const f = fixtureScenario();
    f.rooms.r.objects.push({ id: 'o1', type: 'osint-workstation' }, { id: 'o2', type: 'osint-workstation' });
    let ix = A.indexScenario(f);
    const cell = ix.cells[0];
    assert.throws(() => A.objectOf(ix, { via: 'osint', room: 'r' }, cell), /2 osint-workstations/);
    assert.equal(A.objectOf(ix, { via: 'osint', room: 'r', object: 'o2' }, cell), 'o2');
    assert.equal(A.objectOf(ix, { via: 'object', id: 'board', object: 'c1' }, cell), 'c1', 'it wins even where the id resolves');
    assert.equal(A.objectOf(ix, { via: 'trigger', id: 't_b', object: 'board' }, cell), 'board');
    assert.throws(() => A.objectOf(ix, { via: 'osint', room: 'r', object: 'nope' }, cell), /"nope" is not a room object/);
});

test('m2 payoff: a gated-room route against a talk rival is credited the room output, and against a same-room route is not', () => {
    const f = twinFixture();
    f.triggers.push({ id: 't_print', on: 'biometric_scan', where: { targetId: 'r' }, actions: [{ type: 'set_global', key: 'the_print', value: 'a' }] });
    f.rooms.r.objects.push({ id: 'disp', type: 'notes', observationVariants: [{ condition: 'globalVars.the_print === "a"', value: 'Last print: A' }] });
    f.social.intelFacts.f_b_where.deduction.routes = [{ via: 'trigger', id: 't_b' }, { via: 'npc', id: 'w' }];
    let ix = A.indexScenario(f);
    const cell = ix.cellById.get('f_b_where');
    const [vestry, talk] = cell.routes;
    assert.deepEqual(A.routePayoff(ix, vestry, cell, undefined, [talk]).outputs, ['the_print'], 'a rival with no room carries no output');
    assert.ok(!A.payoffGaps(ix).some((g) => g.key === 't_b@f_b_where'), 'the vestry route is not a gap against the talk rival');
    f.social.intelFacts.f_b_where.deduction.routes = [{ via: 'trigger', id: 't_b' }, { via: 'trigger', id: 't_b2' }];
    ix = A.indexScenario(f);
    assert.ok(A.payoffGaps(ix).some((g) => g.key === 't_b@f_b_where'), 'against a second route in the same room it is still a gap');
});

test('m3 tamper: a trigger keyed on any event but <npc>_reported throws, with a message that says how to model it', () => {
    const f = fixtureScenario();
    f.triggers.push({ id: 't_other', on: 'item_picked_up:notes', where: { itemId: 'it1' }, actions: [{ type: 'deduction_tamper', facts: ['f_a_where'] }] });
    assert.throws(() => A.tamperHands(A.indexScenario(f)), (e) => /t_other/.test(e.message) && /item_picked_up:notes/.test(e.message)
        && /its own hand/.test(e.message) && /tamperFacts/.test(e.message));
    // a report global of something that is not a talk route's NPC throws too
    const g = fixtureScenario();
    g.triggers.push({ id: 't_x', on: 'global_variable_changed:zed_reported', actions: [{ type: 'deduction_tamper', facts: ['f_a_where'] }] });
    assert.throws(() => A.tamperHands(A.indexScenario(g)), /not "<npc>_reported" for a talk route's NPC/);
});

// A fake evaluator: a call settles once the held facts contain any one of the `sets` (so settling is monotone).
function fakeSettling(n, sets) {
    const ids = Array.from({ length: n }, (_, i) => `c${i}`);
    const fakeD = {
        truth: () => ({ s: { status: 'guilty' } }),
        evaluateSuspect: (_s, held) => ({ status: sets.some((m) => m.every((x) => held.includes(x))) ? 'guilty' : 'open' }),
    };
    return { ix: { ded: {}, facts: {}, cells: ids.map((id) => ({ id })) }, fakeD };
}
const brute = (ids, sets) => {
    // every subset by size: the old search, as the reference
    const out = [];
    const has = (cur) => sets.some((m) => m.every((x) => cur.includes(x)));
    for (let mask = 1; mask < 1 << ids.length; mask++) {
        const cur = ids.filter((_, i) => mask & (1 << i));
        if (has(cur) && cur.every((x) => !has(cur.filter((y) => y !== x)))) out.push(cur);
    }
    const rank = new Map(ids.map((id, i) => [id, i]));
    return out.sort((x, y) => x.length - y.length || x.map((c) => rank.get(c)).join() .localeCompare(y.map((c) => rank.get(c)).join(), undefined, { numeric: true }));
};

test('m4 settling sets: the pruned search gives the same sets as the exhaustive one, in the same order', () => {
    let seed = 7;
    const rnd = (k) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % k; };
    for (let round = 0; round < 40; round++) {
        const n = 6 + rnd(5);
        const sets = Array.from({ length: 1 + rnd(5) }, () => Array.from(new Set(Array.from({ length: 1 + rnd(4) }, () => `c${rnd(n)}`))));
        const { ix, fakeD } = fakeSettling(n, sets);
        const ids = ix.cells.map((c) => c.id);
        const want = brute(ids, sets);
        const got = A.settlingSets(ix, fakeD, 's').sets;
        assert.deepEqual(new Set(got.map((x) => x.join())), new Set(want.map((x) => x.join())), `round ${round}`);
        assert.deepEqual(got.map((x) => x.length), want.map((x) => x.length), `round ${round}: sorted by size`);
    }
    const { ix, fakeD } = fakeSettling(4, [['c2', 'c3'], ['c0'], ['c1', 'c3']]);
    assert.deepEqual(A.settlingSets(ix, fakeD, 's').sets, [['c0'], ['c1', 'c3'], ['c2', 'c3']]);
});

// About 4.5 s locally and 7 s on the CI runner. The limit is generous so a slow
// runner passes; a combinatorial blow-up (one more doubling or worse) still fails.
test('m4 timing guard: 22 cells settle in under 30 s', () => {
    const sets = [['c0', 'c1'], ['c2', 'c3', 'c4'], ['c5'], ['c6', 'c20'], ['c7', 'c8', 'c9', 'c10'], ['c11', 'c21'], ['c12', 'c13'], ['c14', 'c15', 'c16'], ['c17', 'c18', 'c19']];
    const { ix, fakeD } = fakeSettling(22, sets);
    const t0 = performance.now();
    const got = A.settlingSets(ix, fakeD, 's').sets;
    const ms = performance.now() - t0;
    assert.equal(got.length, sets.length);
    assert.ok(ms < 30000, `22 cells took ${Math.round(ms)} ms`);
});
