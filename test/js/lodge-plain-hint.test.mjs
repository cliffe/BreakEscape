// eh_lodge board hint (BOARD_HINT_R1 steps 4 and 5): the plain-reading offer's timer, its wrong-call and vouch
// mappings, and the board's showMarked condition read only declared globals; the hint keys stay client-owned.
// Run with: bin/test-js test/js/lodge-plain-hint.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8' });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.ink'), 'utf8');
const compiled = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.json'), 'utf8');

// The keys the server writes on every verdict (deduction_case.rb FIXED_SERVER_GLOBALS).
const rb = readFileSync(join(root, 'app/models/break_escape/deduction_case.rb'), 'utf8');
const fixed = rb.match(/FIXED_SERVER_GLOBALS = %w\[([^\]]*)\]/);
assert.ok(fixed, 'FIXED_SERVER_GLOBALS found');
const serverGlobals = new Set(fixed[1].trim().split(/\s+/));
const declared = (name) => Object.prototype.hasOwnProperty.call(sc.globalVariables, name) || serverGlobals.has(name);
const namesIn = (cond) => [...String(cond).matchAll(/globalVars\.(\w+)/g)].map((m) => m[1]);

const HINT = ['lodge_hint_offered', 'lodge_hint_taken'];
const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
const mapping = (g) => handler.eventMappings.find((m) => m.eventPattern === `global_variable_changed:${g}`);

test('hint globals: declared false in the scenario and the handler ink, never written by a deduction list', () => {
    for (const g of HINT) {
        assert.equal(sc.globalVariables[g], false, `${g} declared false`);
        assert.match(ink, new RegExp(`^VAR ${g} = false$`, 'm'), `${g} declared in the ink`);
        assert.ok(!serverGlobals.has(g));
    }
    // A key a deduction list sets becomes server-owned and loses client writes on reload (BOARD_HINT_R1 M1)
    const json = JSON.stringify(sc.social.deduction);
    for (const g of HINT) assert.ok(!new RegExp(`"key":"${g}"`).test(json), `${g} is not set by any deduction action`);
});

test('offer timer: one, 20 minutes after the brief, its start and condition read declared globals in the timer grammar', () => {
    const t = (sc.timers || []).filter((x) => x.id === 'lodge_hint_offer_t');
    assert.equal(t.length, 1);
    const [timer] = t;
    assert.equal(timer.delayMs, 1200000);
    assert.ok(declared(timer.startOnGlobal), timer.startOnGlobal);
    // The timer parser has no parentheses or ||: only `!globalVars.x` terms joined by &&
    for (const term of timer.condition.split('&&')) assert.match(term.trim(), /^!globalVars\.\w+$/, term);
    for (const n of namesIn(timer.condition)) assert.ok(declared(n), `timer condition reads undeclared ${n}`);
    assert.deepEqual(timer.setGlobal, { lodge_hint_offered: true });
});

test('wrong-call and vouch mappings: keyed on the server counts, conditions read declared globals, set the offer', () => {
    for (const g of ['deduction_wrong_calls', 'deduction_missed']) {
        assert.ok(serverGlobals.has(g), `${g} is server-written`);
        const m = mapping(g);
        assert.ok(m, `${g} mapping`);
        assert.match(m.condition, /^globalVars\.eh_briefing_done === true && value >= 1\b/);
        for (const n of namesIn(m.condition)) assert.ok(declared(n), `${g} condition reads undeclared ${n}`);
        assert.deepEqual(m.setGlobal, { lodge_hint_offered: true });
    }
    const offer = mapping('lodge_hint_offered');
    assert.equal(offer.sendTimedMessage.targetKnot, 'plain_offer');
    assert.match(offer.condition, /^globalVars\.eh_briefing_done === true \&\& /);
    for (const n of namesIn(offer.condition)) assert.ok(declared(n), `offer condition reads undeclared ${n}`);
});

test('board: showMarked waits for the plain reading; counts and nudge unchanged', () => {
    const d = sc.social.deduction;
    assert.equal(d.showMarked, 'globalVars.lodge_hint_taken === true');
    for (const n of namesIn(d.showMarked)) assert.ok(declared(n), n);
    assert.equal(d.countsView, 'grid');
    assert.equal(d.nudge, false);
});

test('handler ink: the plain reading choice, its knots, and the sigil line no longer names her before a call', () => {
    assert.match(ink, /\[Read me the profiles plainly\.\] -> plain_read$/m);
    assert.match(ink, /^=== plain_offer ===$/m);
    assert.match(ink, /^=== plain_read ===$/m);
    assert.match(ink, /#set_global:lodge_hint_taken:true/);
    const sigil = ink.slice(ink.indexOf('=== sigil ==='), ink.indexOf('=== sigil_confront ==='));
    assert.doesNotMatch(sigil, /Quayle|\bher\b|\bShe\b/);
    assert.match(ink, /Have it put to her, in your name\?/, 'the confirm still names her');
    // the compiled story is current
    assert.match(compiled, /Read me the profiles plainly\./);
    assert.match(compiled, /Whoever carries one has made their choice\./);
});
