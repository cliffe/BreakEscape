// Signature tricks slice 8 (eh_lodge): Gwen's claim ticket, topic mode.
// (a) the ask grant sits in the success knot only; (b) a lost roll or a done trick never grants;
// (c) a win takes the ticket and grants nothing more; Gwen keeps it on a loss.
// Run with: bin/test-js test/js/lodge-signature-gwen.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const rendered = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 28 });
assert.equal(rendered.status, 0, rendered.stderr);
const J = JSON.parse(rendered.stdout);
const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_steward.ink'), 'utf8');
const knot = (name) => {
    const i = ink.indexOf(`=== ${name} ===`);
    assert.ok(i >= 0, name);
    const j = ink.indexOf('\n===', i + 5);
    return ink.slice(i, j < 0 ? undefined : j);
};
const gwen = Object.values(J.rooms).flatMap((r) => r.npcs || []).find((n) => n.id === 'ded_l_steward');

// Topic mode (S4 step 2): the trick no longer hands over a printout or grants a clue. A win grants only the right
// to ask Mei Lin (lodge_ask_ded_l_hargreaves) and Gwen takes the ticket; a loss closes the trick, never Mei Lin.
test('the ask fact is granted once, in the success knot only, with the won flag', () => {
    const tags = ink.match(/#grant_fact:lodge_ask_ded_l_hargreaves/g) || [];
    assert.equal(tags.length, 1);
    const k = knot('gwen_trick_grant');
    assert.match(k, /#grant_fact:lodge_ask_ded_l_hargreaves #set_global:steward_trick_won/);
    assert.ok(!k.includes('#give_item'), 'no printout or other item is handed over');
    for (const n of ['gwen_trick', 'gwen_trick_price', 'gwen_trick_push', 'gwen_trick_push_ok']) {
        assert.ok(!knot(n).includes('grant_fact'), `${n} grants nothing`);
    }
});

test('a lost roll sets the done flag and never reaches the grant knot; the option is gated', () => {
    const lost = knot('gwen_trick_push');
    assert.match(lost, /steward_trick_done = true/);
    const lossStart = lost.indexOf('steward_trick_done = true');
    assert.ok(!lost.slice(lossStart).includes('-> gwen_trick_grant'), 'loss branch does not divert to the grant');
    assert.match(ink, /\{[^}\n]*not steward_trick_done[^}\n]*not steward_trick_won[^}\n]*\}[^\n]*\[I've come for Mei Lin's bag/);
    assert.match(ink, /not tc_open_ded_l_hargreaves\}[^\n]*\[I've come for Mei Lin's bag/);
    // A loss closes only the trick: nothing in it shuts Mei Lin off (her own show-me and mark stay open).
    assert.ok(!/hargreaves_(cold|burned|show_refused)/.test(lost), 'a loss writes nothing about Mei Lin');
});

test('a win takes the ticket and grants nothing; Gwen keeps it on a failed try', () => {
    const t = J.triggers.find((x) => x.id === 't_lodge_gwen_takes_ticket');
    assert.equal(t.on, 'global_variable_changed:steward_trick_won');
    assert.deepEqual(t.where, { value: true });
    assert.deepEqual(t.actions, [{ type: 'remove_item', item: 'lodge_cloak_ticket' }]);
    assert.equal(t.once, true);
    const k = J.triggers.find((x) => x.id === 't_lodge_gwen_keeps_ticket');
    assert.deepEqual(k.actions.map((a) => a.type), ['remove_item']);
    assert.equal(k.on, 'global_variable_changed:steward_trick_done');
    assert.ok(!J.triggers.some((x) => x.id === 't_lodge_hatch_ticket_back'), 'the printout trigger is gone');
    assert.ok(!(gwen.itemsHeld || []).some((i) => i.id === 'lodge_hatch_printout'), 'no printout in her items');
    assert.ok(J.social.characters.ded_l_steward.syncedVars.includes('steward_trick_won'));
});

test('the ticket sits in the foyer, apart from the hatch and the other foyer objects', () => {
    const foyer = J.rooms.lodge_foyer;
    const t = foyer.objects.find((o) => o.id === 'lodge_cloak_ticket');
    assert.ok(t, 'ticket in the foyer');
    assert.ok(!Object.entries(J.rooms).some(([k, r]) => k !== 'lodge_foyer' && (r.objects || []).some((o) => o.id === 'lodge_cloak_ticket')), 'only in the foyer');
    assert.ok(Math.hypot(t.position.x - gwen.position.x, t.position.y - gwen.position.y) >= 3, 'three tiles from the hatch');
    for (const o of foyer.objects) {
        if (o === t || !o.position) continue;
        assert.ok(Math.hypot(t.position.x - o.position.x, t.position.y - o.position.y) >= 1.1, `clear of ${o.id}`);
    }
});
