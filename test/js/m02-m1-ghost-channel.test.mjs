// m02 M1 fixes: Ghost's phone channel when the Planted Network Device is not (yet) taken.
// Covers the HaX pointer to the device, the dropped ghost_contacted_player gates, the late-pickup
// `start` knot, the post-decision text, and that the strike text is one mapping (not a data twin).
// Run with: node --test test/js/m02-m1-ghost-channel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const ghostSrc = readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_phone_ghost.json'), 'utf8').replace(/^﻿/, '');

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m02_ransomed_trust/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const findNpc = (node, id) => {
    if (Array.isArray(node)) { for (const x of node) { const f = findNpc(x, id); if (f) return f; } return null; }
    if (node && typeof node === 'object') {
        if (node.id === id && Array.isArray(node.eventMappings)) return node;
        for (const x of Object.values(node)) { const f = findNpc(x, id); if (f) return f; }
    }
    return null;
};
const GHOST = findNpc(SC, 'ghost').eventMappings;
const HAX = findNpc(SC, 'agent_0x99').eventMappings;
const holds = (m, value, globalVars, data = {}) =>
    !m.condition || new Function('value', 'globalVars', 'data', `return (${m.condition});`)(value, globalVars, data);
const words = t => t.trim().split(/\s+/).length;

function open(knot, vars = {}) {
    const s = new inkjs.Story(ghostSrc);
    s.BindExternalFunction('player_name', () => 'Agent', false);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    let text = '';
    const tags = [];
    while (s.canContinue) { text += s.Continue(); tags.push(...s.currentTags); }
    return { s, text, tags };
}

test('fix 1: HaX points at the device once after flag 2, only while it is not taken', () => {
    const idx = HAX.findLastIndex(m => m.eventPattern === 'global_variable_changed:flag_proftpd_submitted');
    assert.equal(idx, 113, 'the M1 device pointer keeps its index; later appends (slices 3 and 5) go after it');
    const m = HAX[idx];
    assert.equal(m.onceOnly, true);
    assert.ok(words(m.sendTimedMessage.message) <= 30, 'plain instruction, 30 words or fewer');
    assert.match(m.sendTimedMessage.message, /device in the IT room/);
    assert.match(m.sendTimedMessage.message, /isn't hospital kit/);
    assert.match(m.sendTimedMessage.message, /Ghost is using it to talk/);
    assert.match(m.sendTimedMessage.message, /pick it up/);
    // PX fix M5: retired with a never-true condition (the first Ghost contact now works by device or text).
    assert.equal(holds(m, true, {}), false);
    assert.equal(holds(m, true, { ghost_device_taken: false }), false);
    assert.equal(holds(m, true, { ghost_device_taken: true }), false, 'retired: never fires');
    // Ghost's own flag-2 setter raises flag_proftpd_submitted, so the pointer has a source
    assert.ok(GHOST.some(g => g.eventPattern === 'objective_task_completed:submit_proftpd_flag' && g.setGlobal?.flag_proftpd_submitted === true));
    // later than Ghost's own flag-2 text
    const ghostText = GHOST.find(g => g.sendTimedMessage?.targetKnot === 'on_proftpd_exploited');
    assert.ok(m.sendTimedMessage.delay > ghostText.sendTimedMessage.delay);
});

test('fix 1: the pickup sets ghost_device_taken, and the global has a default', () => {
    const p = GHOST[0];
    assert.equal(p.eventPattern, 'item_picked_up:phone');
    assert.equal(p.targetKnot, 'start');
    assert.deepEqual(p.setGlobal, { ghost_device_taken: true });
    assert.equal(holds(p, undefined, {}, { itemId: 'ghost_terminal_device' }), true);
    assert.equal(holds(p, undefined, {}, { itemId: 'something_else' }), false);
    assert.equal(SC.globalVariables.ghost_device_taken, false);
});

test('fix 2: flag 2, flag 3 and keys texts no longer wait for ghost_contacted_player', () => {
    const f2 = GHOST.find(g => g.sendTimedMessage?.targetKnot === 'on_proftpd_exploited');
    const f3 = GHOST.find(g => g.sendTimedMessage?.targetKnot === 'on_backup_located');
    const keys = GHOST.find(g => /You found the offline keys/.test(g.sendTimedMessage?.message || ''));
    for (const m of [f2, f3, keys]) {
        assert.ok(!/ghost_contacted_player/.test(m.condition || ''), m.eventPattern);
        assert.equal(m.onceOnly, true);
    }
    assert.equal(holds(keys, true, {}), true);
    assert.equal(holds(keys, false, {}), false);
    assert.deepEqual(keys.setGlobal, { ghost_keys_text_sent: true });
    assert.equal(SC.globalVariables.ghost_keys_text_sent, false);
});

test('fix 2: late pickup reads in order, with no repeated intro or repeated keys line', () => {
    // keys text already sent before the device was taken: `start` does not say it again
    const sent = open('start', { offline_keys_recovered: true, ghost_keys_text_sent: true });
    assert.doesNotMatch(sent.text, /ward store/);
    assert.doesNotMatch(sent.text, /thirty minutes/);
    // keys found but the text not sent (found after contact is impossible here): the old line stays
    const unsent = open('start', { offline_keys_recovered: true, ghost_keys_text_sent: false });
    assert.match(unsent.text, /You've already been in the ward store/);
    // a player Ghost has already texted about flag 2 is greeted as a late finder
    const late = open('start', { flag_proftpd_submitted: true });
    assert.match(late.text, /You found it at last\. I've been sending you messages for a while\./);
    assert.doesNotMatch(late.text, /You found it\.\s*\n/);
    assert.match(late.text, /That drill ran on a security override\./);
    assert.ok(late.tags.includes('set_global:ghost_contacted_player:true'));
    // a first-time finder keeps the original greeting
    const fresh = open('start', {});
    assert.match(fresh.text, /You found it\./);
    assert.doesNotMatch(fresh.text, /at last/);
    // and a returning player skips the intro entirely
    assert.doesNotMatch(open('start', { ghost_contacted_player: true }).text, /You found it/);
});

test('fix 3: post-decision scene is reachable by a text on every branch, once, without a repeat', () => {
    // PX fix m14: the first (M1) mapping is now the plain-offline case; GK, CR and arrested follow it, appended.
    const group = GHOST.filter(g => g.eventPattern === 'objective_task_completed:make_ransom_decision' && g.sendTimedMessage?.targetKnot === 'post_decision_contact');
    assert.equal(group.length, 4);
    const m = group[0];
    assert.equal(GHOST.indexOf(group[3]), GHOST.length - 8, 'appended before the ghost_deal_broken text, the two S2-10 texts, the deal-then-paid text, the S11 deal-accepted strike text, the R4 m4 paid-route text and the phone B3 cracker text');
    for (const g of group) {
        assert.equal(g.onceOnly, true);
        assert.equal(holds(g, undefined, { paid_ransom: true }), false, 'paid already has its text');
        assert.ok(words(g.sendTimedMessage.message) <= 30);
        assert.doesNotMatch(g.sendTimedMessage.message, /received|£/);
    }
    const fires = vars => group.filter(g => holds(g, undefined, vars)).length;
    assert.equal(fires({ paid_ransom: false }), 1, 'plain offline');
    assert.equal(fires({}), 1);
    assert.equal(fires({ paid_ransom: false, ghost_keys_used: true, ward_recovering: true }), 1, 'keys: the keys text only');
    assert.equal(fires({ paid_ransom: false, ward_recovering: true }), 1, 'combined restore');
    assert.equal(fires({ paid_ransom: false, bed2_arrested: true, bed2_arrest_known_at_decision: true }), 1, 'arrest known');
    assert.equal(fires({ paid_ransom: true }), 0);
    // the paid text carries the same knot instead of a second message
    const paidMaps = GHOST.filter(g => g.eventPattern === 'global_variable_changed:paid_ransom' && g.sendTimedMessage);
    assert.equal(paidMaps.length, 2, 'plain paid text, plus the deal-then-paid twin');
    const paid = paidMaps[0];
    assert.equal(paid.sendTimedMessage.targetKnot, 'post_decision_contact');
    assert.equal(holds(paid, true, { ghost_deal_accepted: false }), true);
    assert.equal(holds(paid, true, { ghost_deal_accepted: true }), false, 'accepted then paid uses the twin');
    assert.equal(holds(paidMaps[1], true, { ghost_deal_accepted: true }), true);
    assert.equal(paidMaps[1].sendTimedMessage.targetKnot, 'post_decision_contact');
    assert.equal(paidMaps[1].sendTimedMessage.delay, paid.sendTimedMessage.delay);
    assert.equal(GHOST.filter(g => g.sendTimedMessage?.targetKnot === 'post_decision_contact').length, 7);
    // the text comes after any other Ghost text on that decision (paid: 12 s)
    assert.ok(m.sendTimedMessage.delay > paid.sendTimedMessage.delay);
    // the knot branches
    assert.match(open('post_decision_contact', { paid_ransom: true }).text, /keys are already on their way/);
    assert.match(open('post_decision_contact', { ghost_keys_used: true }).text, /You took them/);
    assert.match(open('post_decision_contact', {}).text, /You're doing it on their offline keys/);
    // every decision route completes the task the mapping keys on
    const routes = JSON.stringify(SC).match(/"completeTask":"make_ransom_decision"/g) || [];
    assert.ok(routes.length >= 4, 'paid, offline, combined and keys routes');
});

test('fix 4: the strike text is one onceOnly mapping on one Ghost record (no data twin)', () => {
    const strike = GHOST.filter(g => /You read my log/.test(g.sendTimedMessage?.message || '') && !/Ward 3's pumps were next/.test(g.sendTimedMessage.message));
    assert.equal(strike.length, 1);
    const dealStrike = GHOST.filter(g => /You said yes to my keys\. Saying yes isn.t using them/.test(g.sendTimedMessage?.message || ''));
    assert.equal(dealStrike.length, 1);
    assert.equal(strike[0].onceOnly, true);
    assert.equal(JSON.stringify(SC).split('You read my log. One pump').length - 1, 1, 'the strike text exists once in the scenario (S2-10 adds two other "You read my log" texts)');
    const ghosts = [];
    (function walk(n) { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { if (n.id === 'ghost' && n.eventMappings) ghosts.push(n); Object.values(n).forEach(walk); } })(SC);
    assert.equal(ghosts.length, 1, 'one Ghost record');
});

test('m02 phone B1: the offline post-decision texts wait for Bed 4 to settle, keyed on decision-time facts', () => {
    const group = GHOST.filter(g => g.eventPattern === 'objective_task_completed:make_ransom_decision' && g.sendTimedMessage?.targetKnot === 'post_decision_contact');
    const offline = group.filter(g => !/ghost_keys_used === true|ward_recovering === true/.test(g.condition));
    assert.equal(offline.length, 2, 'plain offline and arrest known');
    for (const g of offline) {
        assert.equal(g.holdWhileGlobal, 'bed4_crisis_live');
        assert.doesNotMatch(g.condition, /bed2_arrested\b/, 'judged again at release: a later arrest must not swap the text');
    }
    // a Bed 2 arrest during the hold does not change which text the player gets
    const late = { paid_ransom: false, bed2_arrested: true, bed2_arrest_known_at_decision: false };
    assert.deepEqual(offline.filter(g => holds(g, undefined, late)).map(g => g.sendTimedMessage.message), [offline[0].sendTimedMessage.message]);
});
