// Signature tricks slice 8 (eh_lodge): Gwen's claim ticket.
// (a) the route is an npc route closed by steward_trick_done; (b) the grant sits after the give in the success knot only;
// (c) the trigger takes the ticket and grants nothing; (d) a lost roll or a done trick never grants; (e) the printout is gated.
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

test('Hargreaves O has a steward npc route closed by a failed try', () => {
    const routes = J.social.intelFacts.lodge_hargreaves_o.deduction.routes;
    assert.equal(routes.length, 2);
    const r = routes.find((x) => x.via === 'npc');
    assert.equal(r.id, 'ded_l_steward');
    assert.deepEqual(r.closedBy, ['steward_trick_done']);
});

test('the fact is granted after the give, in the success knot only', () => {
    const tags = ink.match(/#grant_fact:lodge_hargreaves_o/g) || [];
    assert.equal(tags.length, 1);
    const k = knot('gwen_trick_grant');
    assert.ok(k.indexOf('#give_item:notes:lodge_hatch_printout') >= 0);
    assert.ok(k.indexOf('#give_item:notes:lodge_hatch_printout') < k.indexOf('#grant_fact:lodge_hargreaves_o'));
    for (const n of ['gwen_trick', 'gwen_trick_price', 'gwen_trick_push', 'gwen_trick_push_ok']) {
        assert.ok(!knot(n).includes('grant_fact'), `${n} grants nothing`);
    }
});

test('a lost roll sets the done flag and never reaches the grant knot', () => {
    const lost = knot('gwen_trick_push');
    assert.match(lost, /steward_trick_done = true/);
    // the loss branch ends before the grant: the only divert to the grant knot is on the won branch
    const lossStart = lost.indexOf('steward_trick_done = true');
    assert.ok(!lost.slice(lossStart).includes('-> gwen_trick_grant'), 'loss branch does not divert to the grant');
    assert.match(ink, /\{[^}\n]*not steward_trick_done[^}\n]*\}[^\n]*\[I've come for Mei Lin's bag/);
});

test('the trigger takes the ticket and grants nothing; Gwen keeps it on a failed try', () => {
    const t = J.triggers.find((x) => x.id === 't_lodge_hatch_hargreaves_o');
    assert.deepEqual(t.actions.map((a) => a.type), ['remove_item']);
    assert.equal(t.actions[0].item, 'lodge_cloak_ticket');
    assert.equal(t.where.itemId, 'lodge_hatch_printout');
    assert.equal(t.once, true);
    const k = J.triggers.find((x) => x.id === 't_lodge_gwen_keeps_ticket');
    assert.deepEqual(k.actions.map((a) => a.type), ['remove_item']);
    assert.equal(k.on, 'global_variable_changed:steward_trick_done');
});

test('the printout is gated on the ticket and dealt', () => {
    const p = gwen.itemsHeld.find((i) => i.id === 'lodge_hatch_printout');
    assert.deepEqual(p.giveRequires, { holding: 'lodge_cloak_ticket' });
    const e = J.social.deduction.roleSets.texts.find((x) => x.id === 'lodge_hatch_printout');
    assert.equal(e.member, 'ded_l_hargreaves');
    assert.equal(e.slot, 'O');
    assert.ok(gwen.syncedVars?.includes('steward_trick_done') || J.social.characters.ded_l_steward);
});
