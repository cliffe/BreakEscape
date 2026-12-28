// Signature tricks slice 6 (eh_lodge): Oduya's buyer pretext ("I collect sea charts").
// (a) ink gate, grant, failure and price lines; (b) the route, globals, roll and synced vars in the rendered template;
// (c) the setup is reachable with no credential (guest terminal, guest account); (d) what her O cell renders per role;
// (e) the route fixtures exist. The scenario is the rendered eh_lodge template (plain ruby ERB, no database).
// Run with: bin/test-js test/js/lodge-signature-oduya.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const inkDir = join(root, 'scenarios/eh_lodge/ink');
const routesDir = join(root, 'scripts/ink_runtime_check/eh_lodge_routes');
const ink = (f) => readFileSync(join(inkDir, f), 'utf8');
const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const rendered = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: erb, encoding: 'utf8', maxBuffer: 1 << 28 });
assert.equal(rendered.status, 0, rendered.stderr);
const J = JSON.parse(rendered.stdout);
const allObjects = () => Object.values(J.rooms).flatMap((r) => r.objects || []);

test('(a) ink: the option is gated on the setup, the hook and its own closers; the ink never writes the intel global', () => {
    const o = ink('ded_l_oduya.ink');
    const line = o.split('\n').find((l) => l.startsWith('+') && l.endsWith('-> oduya_trick'));
    assert.ok(line, 'the option line');
    for (const c of ['se_intel_lodge_oduya_trade', 'se_intel_lodge_oduya_online', 'oduya_trade_heard', 'not se_intel_lodge_oduya_o', 'not oduya_trick_done', 'not oduya_trick_won', 'not ded_l_oduya_cold', 'not oduya_went_cold', 'not pq_ded_l_oduya_revealed', 'not pq_ded_l_oduya_beaten', 'not pq_ded_l_oduya_wronged']) assert.ok(line.includes(c), c);
    assert.ok(line.includes('[I collect sea charts. Is there a name I can message you under? #kind:trick]'));
    assert.ok(!/^\s*~\s*se_intel_lodge_oduya_o\b/m.test(o), 'the grant tag sets se_intel_lodge_oduya_o, never a pre-write');
    assert.ok(/#grant_fact:lodge_oduya_o/.test(o) && /#set_global:oduya_trick_done:true/.test(o) && /#set_global:oduya_trick_won:true/.test(o));
    assert.ok(/My best sales are private\. A collector gets in touch and I deal with them direct\./.test(o), 'the hook line');
    assert.ok(/Always glad to hear from a collector\./.test(o));
    assert.ok(/I deal with people I know, not strangers at the bar\. Who sent you to me\?/.test(o));
    assert.ok(/I don't give my private details to people I've only just met\./.test(o));
    assert.ok(/After tonight's letter, I'm careful who I answer\./.test(o));
    assert.ok(/=== oduya_talk_trade ===\n~ oduya_trade_heard = true/.test(o), 'the hook sets an NPC-local flag, so a reload keeps the option');
    assert.ok(/oduya_trick_done or ded_l_oduya_cascade_heard/.test(o), 'a failed trick is not a catch');
    assert.ok(/lodge_lure_collector_landed and ded_l_oduya_influence < 15/.test(o), 'the price is 15 with the lure');
    assert.ok(/not lodge_lure_collector_landed and ded_l_oduya_influence < 10/.test(o), 'the price is 10 without it');
});

test('(a) every ink line the slice adds is at most 30 words', () => {
    const o = ink('ded_l_oduya.ink');
    const knots = [...o.matchAll(/^=== (oduya_trick\w*) ===\n([\s\S]*?)(?=^===)/gm)].map((m) => m[2]).join('\n');
    const lines = [...knots.matchAll(/^(?:Delphine Oduya|Narrator): (.*?)(?: #.*)?$/gm)].map((m) => m[1]).concat(['My best sales are private. A collector gets in touch and I deal with them direct.']);
    assert.ok(lines.length >= 5, String(lines.length));
    for (const l of lines) assert.ok(l.split(/\s+/).length <= 30, l);
});

test('(b) data: the talk route, the surviving trigger route, globals, roll and synced vars', () => {
    const routes = J.social.intelFacts.lodge_oduya_o.deduction.routes;
    const talk = routes.filter((x) => x.via === 'npc' && x.id === 'ded_l_oduya');
    assert.equal(talk.length, 1);
    assert.ok(talk[0].id === 'ded_l_oduya' && /^Talk: /.test(talk[0].place) && talk[0].room === 'lodge_bar');
    assert.deepEqual(talk[0].closedBy, ['ded_l_oduya_cold', 'oduya_trick_done', 'pq_ded_l_oduya_revealed', 'pq_ded_l_oduya_wronged']);
    assert.equal(routes.length, 3);
    assert.ok(routes.some((x) => x.via === 'trigger' && x.id === 't_lodge_pq_oduya_o'), 'the quest route is untouched');
    for (const k of ['oduya_trick_done', 'oduya_trick_won']) assert.equal(J.globalVariables[k], false, k);
    assert.ok(J.globalVariables.lodge_push_oduya_trick >= 1 && J.globalVariables.lodge_push_oduya_trick <= 100);
    const sv = J.social.characters.ded_l_oduya.syncedVars;
    assert.ok(sv.includes('oduya_trick_done') && sv.includes('oduya_trick_won'));
    assert.match(erb, /"oduya" => %w\[show gossip trick\]/);
});

test('(c) the setup needs no credential: the collectors mail is on the guest terminal, whose account is given', () => {
    const pc = allObjects().find((o) => o.id === 'lodge_guest_pc');
    assert.ok(pc && !pc.locked && !pc.lockType, 'the guest terminal has no lock');
    assert.ok(pc.minigameData.accountIds.includes('lodge_guest'));
    const acct = J.social.mailClient.accounts.find((a) => a.id === 'lodge_guest');
    assert.equal(acct.kind, 'given');
    assert.ok(!acct.unlockedBy, 'the guest account has no unlock');
    const mail = J.social.mailClient.seededMessages.find((m) => (m.highlights || []).some((h) => h.id === 'lodge_h_collectors'));
    assert.ok(mail, 'the collectors mail exists');
    assert.equal(mail.mailbox, 'lodge_guest', 'the collectors mail sits in the guest mailbox');
    assert.equal(mail.highlights.find((h) => h.id === 'lodge_h_collectors').grants, 'lodge_oduya_trade');
    assert.ok(J.social.intelFacts.lodge_oduya_trade, 'the trade fact exists');
});

test('(d) her O cell never says "the name she trades under", so the grant uses the plain narrator line', () => {
    const t = JSON.stringify(J.social.intelFacts.lodge_oduya_o);
    assert.ok(!/trades under/i.test(t));
    assert.ok(/She opens the forum on her phone and shows you her profile\./.test(ink('ded_l_oduya.ink')));
});

// PUSH-COLD: the granted push marks the -10 due; oduya_push_charge takes it after the clue line.
test('(f) the influence cost: the failure knot takes 20, the granted push takes 10 after the clue', () => {
    const o = ink('ded_l_oduya.ink');
    const knot = (n) => (o.match(new RegExp(`^=== ${n} ===\\n([\\s\\S]*?)(?=^===)`, 'm')) || [])[1] || '';
    assert.ok(knot('oduya_trick_push').includes('~ se_influence(-20, "push_failed")'));
    assert.ok(knot('oduya_trick_push_ok').includes('~ lodge_oduya_push_due = true'));
    assert.ok(!knot('oduya_trick_push_ok').includes('se_influence('), 'no charge before the clue line');
    assert.ok(knot('oduya_push_charge').includes('~ se_influence(-10, "push_granted")'));
    assert.ok(knot('oduya_push_close').startsWith('// After a granted push') && knot('oduya_push_close').includes('-> oduya_push_charge ->'));
});

test('(e) the route fixtures named in the slice exist', () => {
    for (const f of ['option_gated', 'option_needs_hook', 'option_online_fact', 'success', 'success_online', 'price_prompt', 'price_prompt_lure', 'lure_price_met', 'failure', 'failure_lure', 'push_granted', 'cold_closed', 'done_closed', 'option_gone_after_win', 'option_gone_after_cell']) assert.ok(existsSync(join(routesDir, `oduya_trick_${f}.json`)), f);
});
