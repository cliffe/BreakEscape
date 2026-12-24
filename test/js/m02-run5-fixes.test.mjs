// m02 blind run 5: Ghost's offer plays in full on the first console touch whatever the cache state,
// "Back at the console" only follows a heard offer, and the ransom's cost shows up in the world.
// Run with: node --test test/js/m02-run5-fixes.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const ghostSrc = readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_phone_ghost.json'), 'utf8').replace(/^﻿/, '');

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const npcs = [];
(function walk(n) {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === 'object') { if (n.eventMappings && n.id) npcs.push(n); Object.values(n).forEach(walk); }
})(SC.rooms);
const ghost = npcs.find(n => n.id === 'ghost');
const hax = npcs.find(n => n.eventMappings.some(m => /^Ward 3, now\./.test(m.sendTimedMessage?.message || '')));
const holds = (m, globalVars, data) => new Function('data', 'globalVars', 'value', `return (${m.condition});`)(data, globalVars, undefined);
const touch = { objectType: 'backup_recovery' };
const words = s => s.trim().split(/\s+/).length;

const consoleMaps = ghost.eventMappings.filter(m => m.eventPattern === 'object_interacted');
const [first, second, twin] = consoleMaps;
const base = { restore_manifest_obtained: true };

test('Ghost console mappings: first, second ask, then the re-offer twin appended last', () => {
    assert.equal(consoleMaps.length, 3);
    assert.equal(first.targetKnot, 'on_recovery_console');
    assert.equal(second.targetKnot, 'on_console_again');
    assert.equal(twin.targetKnot, 'on_recovery_console');
    assert.ok(ghost.eventMappings.indexOf(twin) > ghost.eventMappings.indexOf(second), 'twin follows the second ask (append order is checked by check_mapping_index_drift.rb)');
    assert.ok(!twin.onceOnly, 'twin keeps offering until the terms are heard');
    assert.equal(twin.interrupt, true);
});

test('first console touch plays the offer whatever the cache state', () => {
    for (const cache of [false, true]) {
        const G = { ...base, ghost_key_material_obtained: cache };
        assert.equal(holds(first, G, touch), true, `first fires, cache ${cache}`);
        assert.equal(holds(twin, G, touch), false, 'twin silent before the offer starts');
        assert.equal(holds(second, G, touch), false, 'second ask silent before the offer is heard');
    }
    for (const m of [first, second, twin]) assert.doesNotMatch(m.condition, /key_material|entropy_key/, 'no cache term');
});

test('offer started but closed before the terms: the next touch re-offers in full, not "Back at the console"', () => {
    const G = { ...base, ghost_offer_started: true, ghost_offer_made: false };
    assert.equal(holds(twin, G, touch), true);
    assert.equal(holds(second, G, touch), false);
});

test('offer heard: the second-touch beat follows, the twin stops, a decision silences both', () => {
    const G = { ...base, ghost_offer_started: true, ghost_offer_made: true };
    assert.equal(holds(second, G, touch), true);
    assert.equal(holds(twin, G, touch), false);
    for (const done of ['ghost_deal_accepted', 'ghost_deal_refused', 'ransom_decision_made', 'backup_restore_initiated']) {
        assert.equal(holds(second, { ...G, [done]: true }, touch), false, done);
        // a deal can only follow a heard offer, so the twin needs no deal terms
        if (/^(ransom_decision_made|backup_restore_initiated)$/.test(done)) assert.equal(holds(twin, { ...base, ghost_offer_started: true, [done]: true }, touch), false, `${done} (twin)`);
    }
    assert.equal(holds(twin, { ...base, ghost_offer_started: true, bed2_ward_busy: true }, touch), false, 'waits out the ward strike');
});

test('ink: ghost_offer_made is set only once the terms are spoken', () => {
    const s = new inkjs.Story(ghostSrc);
    s.allowExternalFunctionFallbacks = true;
    s.ChoosePathString('on_recovery_console');
    const tags = [];
    while (s.canContinue) { s.Continue(); tags.push(...s.currentTags); }
    assert.equal(s.variablesState.ghost_offer_started, true);
    assert.equal(s.variablesState.ghost_offer_made, false, 'closed at the pitch: not heard');
    assert.ok(tags.includes('set_global:ghost_offer_started:true'));
    assert.ok(!tags.includes('set_global:ghost_offer_made:true'));
    s.ChooseChoiceIndex(1);
    const more = [];
    while (s.canContinue) { s.Continue(); more.push(...s.currentTags); }
    assert.equal(s.variablesState.ghost_offer_made, true, 'terms spoken');
    assert.ok(more.includes('set_global:ghost_offer_made:true'));
    assert.ok(s.currentChoices.length >= 3, 'the three-way choice follows');
});

test('ransom paid: Ghost and HaX each add one short plain text, on their lists', () => {
    const paidMaps = ghost.eventMappings.filter(m => m.eventPattern === 'global_variable_changed:paid_ransom');
    const g = paidMaps[0];
    const dealPaid = paidMaps[1];
    const h = hax.eventMappings.find(m => m.eventPattern === 'global_variable_changed:paid_ransom' && m.sendTimedMessage);
    assert.ok(g && dealPaid && h);
    assert.equal(paidMaps.length, 2);
    for (const m of [g, dealPaid, h]) {
        assert.ok(m.onceOnly);
        assert.ok(words(m.sendTimedMessage.message) <= 25, m.sendTimedMessage.message);
    }
    assert.match(g.condition, /ghost_deal_accepted !== true/);
    assert.match(g.sendTimedMessage.message, /£150,000/);
    assert.match(g.sendTimedMessage.message, /next hospital/);
    assert.match(dealPaid.condition, /ghost_deal_accepted === true/);
    assert.match(dealPaid.sendTimedMessage.message, /said yes to my keys, then paid me anyway/);
    assert.equal(dealPaid.sendTimedMessage.delay, g.sendTimedMessage.delay);
    assert.equal(dealPaid.sendTimedMessage.targetKnot, g.sendTimedMessage.targetKnot);
    assert.ok(ghost.eventMappings.includes(dealPaid), 'deal-then-paid mapping stays on the Ghost list');
    assert.match(ghost.eventMappings.at(-3).sendTimedMessage.message, /Saying yes isn't using them/); // then the R4 m4 paid-route text and the phone B3 cracker text
    assert.match(h.sendTimedMessage.message, /no trail back to Ghost/);
});

test('console: the ransom panel states the sum and that it is not recoverable, once (R4 B2 t3: in the bullet, not the confirm note)', () => {
    const find = n => (n && typeof n === 'object') ? (n.id === 'hospital_recovery_console' ? n : Object.values(n).map(find).find(Boolean)) : null;
    const src = find(SC.rooms).minigameData.backupRecoverySources.find(x => x.id === 'ransom_payment');
    assert.ok(src.bullets.some(b => /^Cost: £150,000 to the attacker\. Not recoverable\./.test(b)));
    assert.doesNotMatch(src.confirmNote, /£150,000|not recoverable/i);
});

test('S11 R1: a paid skip of the safe tasks closes the aim without a trophy; one strike text per deal state', () => {
    assert.equal(SC.closedToastOnSkip, true);
    const aim = SC.objectives.find(a => a.aimId === 'recover_offline_keys');
    for (const t of aim.tasks) assert.equal(t.skippedLabel, 'not needed', t.taskId);
    const find = (n, out = []) => { if (Array.isArray(n)) n.forEach(x => find(x, out)); else if (n && typeof n === 'object') { if (n.id === 'ghost' && n.eventMappings) out.push(n); Object.values(n).forEach(x => find(x, out)); } return out; };
    const ghost = find(SC.rooms)[0];
    const strikes = ghost.eventMappings.filter(m => m.eventPattern === 'global_variable_changed:bed2_pump_hijacked' && m.sendTimedMessage);
    const plain = strikes.find(m => /You read my log\. One pump/.test(m.sendTimedMessage.message));
    const twin = strikes.find(m => /Saying yes isn't using them/.test(m.sendTimedMessage.message));
    // the engine evaluator joins terms with && only: no || or brackets
    for (const m of [plain, twin]) assert.doesNotMatch(m.condition, /\|\||[()]/);
    assert.match(plain.condition, /!globalVars\.ghost_deal_accepted$/);
    assert.match(twin.condition, /globalVars\.ghost_deal_accepted === true$/);
});
