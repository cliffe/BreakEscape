// m04 story slice S6: the OptiGrid call (cover route) and the ally-route text, both on robert_vance_phone.
// Run with: node --test test/js/m04-vance-call.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const render = erb => {
    const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(erb)})
  STDOUT.puts JSON.generate(json)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
};
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const SC = render(join(root, 'scenarios/m04_critical_failure/scenario.json.erb'));
const phone = findAll(SC.rooms, n => n.id === 'robert_vance_phone' && n.eventMappings)[0];
const ink = join(root, 'scenarios/m04_critical_failure/ink');
const maps = phone.eventMappings;
const call = maps.filter(m => m.targetKnot === 'vance_call');
const text = maps.filter(m => m.eventPattern === 'room_entered:battery_hall_1' && m.sendTimedMessage && /OptiGrid rang the desk asking where the regulator/.test(m.sendTimedMessage.message));
const klaxonText = maps.filter(m => m.sendTimedMessage && /OptiGrid rang the desk about the klaxon/.test(m.sendTimedMessage.message)); // R4 m5 twin, appended last
const words = s => s.trim().split(/\s+/).length;

test('S6-20 the call mapping exists once, last-but-two (the R4 m5 twin is last), once-only, on first Hall 1 entry', () => {
    assert.equal(call.length, 1);
    const m = call[0];
    assert.equal(m.eventPattern, 'room_entered:battery_hall_1');
    assert.equal(m.onceOnly, true);
    assert.equal(m.conversationMode, 'phone-chat');
    assert.ok(m.ring && m.ring.onMissed === 'callback');
    assert.equal(maps.indexOf(m), maps.length - 3);
});

test('S6-20 the call needs the number, a first meeting, a standing Vance and a cover route', () => {
    const c = call[0].condition;
    for (const need of ['vance_number_given === true', 'vance_spoken === true', 'robert_vance_ko !== true', 'vance_is_ally !== true']) {
        assert.ok(c.includes(need), need);
    }
});

test('S6-23 the ally route gets a text, last, and never the call', () => {
    assert.equal(text.length, 1);
    assert.equal(maps.indexOf(text[0]), maps.length - 2);
    assert.equal(klaxonText.length, 1);
    assert.equal(maps.indexOf(klaxonText[0]), maps.length - 1);
    assert.ok(klaxonText[0].condition.includes('crew_warned === true') && text[0].condition.includes('crew_warned !== true'));
    assert.ok(text[0].condition.includes('vance_is_ally === true'));
    assert.ok(text[0].condition.includes('robert_vance_ko !== true'));
    assert.ok(words(text[0].sendTimedMessage.message) <= 25);
    assert.ok(!/auditor/i.test(text[0].sendTimedMessage.message));
    assert.ok(!call[0].condition.includes('vance_is_ally === true'));
});

test('S6 Vance texts say regulator, and "on comms" is gone', () => {
    const all = maps.map(m => m.sendTimedMessage && m.sendTimedMessage.message).filter(Boolean).join('\n') + (phone.timedMessages || []).map(t => t.message).join('\n');
    assert.ok(!/on comms|auditor/i.test(all));
    for (const f of ['m04_npc_robert_vance.ink', 'm04_phone_robert_vance.ink']) {
        assert.ok(!/on comms/.test(readFileSync(join(ink, f), 'utf8')), f);
    }
});

test('S6-21/22 the call knots set the right globals, and the opener is 25 words or fewer', () => {
    const src = readFileSync(join(ink, 'm04_phone_robert_vance.ink'), 'utf8');
    const knot = n => src.split(/^=== /m).find(k => k.startsWith(n + ' ===')) || '';
    assert.ok(knot('vance_call_lie').includes('#set_global:vance_lied_escort:true'));
    assert.ok(!knot('vance_call_lie').includes('vance_told_on_phone'));
    assert.ok(knot('vance_call_truth').includes('#set_global:vance_told_on_phone:true'));
    assert.ok(!knot('vance_call_truth').includes('vance_lied_escort'));
    const opener = knot('vance_call').split('\n').filter(l => l && !l.startsWith('//') && !l.startsWith('->') && !l.includes('===')).join(' ');
    assert.ok(words(opener) <= 25, opener);
    for (const k of ['vance_call', 'vance_call_choices', 'vance_call_lie', 'vance_call_truth']) assert.ok(knot(k).includes('// lint: call-knot'), k);
});

test('S6-18/19 the hub openers are once-only and the number choice is cover-route only', () => {
    const src = readFileSync(join(ink, 'm04_npc_robert_vance.ink'), 'utf8');
    assert.ok(/vance_lied_escort and not vance_lie_faced:\n\s+~ vance_lie_faced = true\n\s+#set_global:vance_lie_faced:true/.test(src));
    assert.ok(/vance_told_on_phone and not vance_phone_faced:\n\s+~ vance_phone_faced = true/.test(src));
    assert.ok(/racks_vented and not vance_vent_spoken:\n\s+~ vance_vent_spoken = true/.test(src));
    assert.ok(src.includes('+ {not vance_is_ally and not vance_number_given and vance_spoken and not robert_vance_ko and not vance_met_late} [If anything turns up, ring me.]'));
});
