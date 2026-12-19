// m04 S5: HaX phone ink (PLAN/S5_hax.md): the call refusal reads the external hostile_in_player_room,
// Relay's hunter line, relay_done(), the once-only progress read, and the deleted lines.
// Run with: node --test test/js/m04-hax-extract.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const inkDir = join(root, 'scenarios/m04_critical_failure/ink');
const raw = readFileSync(join(inkDir, 'm04_phone_agent0x99.json'), 'utf8').replace(/^﻿/, '');
const src = readFileSync(join(inkDir, 'm04_phone_agent0x99.ink'), 'utf8');

// who -> bool; `fn` is called with the id the ink passed.
function story(knot, vars, fn) {
    const s = new Story(raw);
    s.BindExternalFunction('player_name', () => 'Agent', true);
    s.BindExternalFunction('hostile_in_player_room', (who) => fn(who), true);
    for (const [k, v] of Object.entries(vars || {})) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    return s;
}
function lines(s, picks = []) {
    let out = [];
    for (let i = 0; i < 60; i++) {
        while (s.canContinue) out.push(s.Continue().trim());
        if (!s.currentChoices.length) break;
        const p = picks.shift();
        if (p === undefined) break;
        const idx = s.currentChoices.findIndex((c) => c.text.includes(p));
        assert.ok(idx >= 0, `choice "${p}" not offered: ${s.currentChoices.map((c) => c.text).join(' | ')}`);
        s.ChooseChoiceIndex(idx);
    }
    return out.join('\n');
}

test('extract_call refuses when the external says a hostile is in the room', () => {
    const s = story('extract_call', { static_engaged: true }, () => true);
    const t = lines(s);
    assert.ok(t.includes('Not with Static still on you'), t);
    assert.ok(s.currentChoices.some((c) => /well clear/i.test(c.text)), 'refusal offers the well-clear way out');
    // The external, not the engaged globals, decides: no engaged global, external true, still the refusal choices.
    const s2 = story('extract_call', {}, () => true);
    lines(s2);
    assert.ok(s2.currentChoices.some((c) => /well clear/i.test(c.text)));
});

test('extract_call goes ahead when the external is false (even with stale engaged globals unset)', () => {
    const s = story('extract_call', {}, () => false);
    lines(s);
    assert.ok(!s.currentChoices.some((c) => /well clear/i.test(c.text)), 'no refusal choices');
});

test("Relay's hunter line shows only for relay_hunter in the room", () => {
    const RELAY = "Relay's still loose in the halls. Our people will collect her once the site's safe.";
    const hunter = lines(story('extract_call', { relay_hunting: true }, (w) => w === '' || w === 'relay_hunter'));
    assert.ok(hunter.includes(RELAY), hunter);
    const other = lines(story('extract_call', { relay_hunting: true, static_engaged: true }, (w) => w === ''));
    assert.ok(!other.includes(RELAY), 'another operative in the room does not bring the Relay line');
    const notHunting = lines(story('extract_call', { relay_hunting: false }, (w) => w === '' || w === 'relay_hunter'));
    assert.ok(!notHunting.includes(RELAY));
    const down = lines(story('extract_call', { relay_hunting: true, operative_relay_defeated: true }, (w) => true));
    assert.ok(!down.includes(RELAY));
});

test('Voltage line only while his fight is on', () => {
    const on = lines(story('extract_call', { voltage_fight_started: true }, () => true));
    assert.ok(on.includes('Not with Voltage still on his feet. Put him down, then call.'));
    const off = lines(story('extract_call', {}, () => true));
    assert.ok(!off.includes('Not with Voltage'));
});

test('relay_done counts a clone only while she is not hunting', () => {
    const run = (v) => lines(story('report_progress', { guard_admitted: true, vance_met: true, vance_provided_keycard: true, anomaly_detected: true, ...v }, () => false));
    const cloned = run({ relay_card_cloned: true });
    assert.ok(cloned.includes("One of their four is down"), cloned);
    assert.ok(cloned.includes("Relay's handled"), cloned);
    const hunting = run({ relay_card_cloned: true, relay_hunting: true });
    assert.ok(!hunting.includes('of 4'), hunting);
    const ko = run({ operative_relay_defeated: true, relay_hunting: true });
    assert.ok(ko.includes("One of their four is down"), ko);
});

test('the progress read plays once per state, then "Nothing new on that."', () => {
    const s = story('report_progress', { guard_admitted: true, vance_met: true, vance_provided_keycard: true }, () => false);
    const first = lines(s);
    assert.ok(first.includes('Prove the screens are lying'), first);
    s.ChoosePathString('report_progress');
    const second = lines(s);
    assert.ok(second.includes('Nothing new on that.'), second);
    assert.ok(!second.includes('Prove the screens'), 'no re-explanation');
    s.variablesState.anomaly_detected = true;
    s.ChoosePathString('report_progress');
    const third = lines(s);
    assert.ok(!third.includes('Nothing new on that.'), 'a changed state reads again');
});

test('deleted and reworded lines are gone from the source', () => {
    for (const gone of ['ENTROPY are feeding the control room', "hall doesn't care who's winning", 'Nobody on that site knows those systems better',
        'Nobody knows that plant better', "Whatever it is, it's set for 0800", 'under the workshop bench', 'pin tumbler', 'pulled her Level 2 number',
        'doing his job properly', "Message me when you've got something", 'I\'m on the OT network']) {
        assert.ok(!src.includes(gone), `still present: ${gone}`);
    }
    assert.ok(src.includes('Keep an eye on the door'), 'kept');
    assert.ok(!/hostile_standing\(\)\s*:\s*->\s*extract_blocked/.test(src), 'the gate no longer uses hostile_standing');
});
