// m02 S4: Hodan's sighting, Val's Kim's-badge exit, val_vouched, and the notebook (report-back only,
// lost to a caught lock-pick). Run with: node --test test/js/m02-night-staff-val.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const ink = (n) => readFileSync(join(root, `scenarios/m02_ransomed_trust/ink/${n}.json`), 'utf8').replace(/^﻿/, '');
const guardSrc = ink('m02_npc_security_guard');
const hodanSrc = ink('m02_npc_hodan_warsame');
const sc = readFileSync(join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb'), 'utf8');

function open(src, knot, vars = {}) {
    const s = new inkjs.Story(src);
    s.BindExternalFunction('player_name', () => 'Agent', false);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const out = { text: '', tags: [] };
    const pump = () => { while (s.canContinue) { out.text += s.Continue(); out.tags.push(...s.currentTags); } };
    pump();
    return { s, out, pump, labels: () => s.currentChoices.map((c) => c.text.trim()) };
}
function pick(r, needle) {
    const i = r.labels().findIndex((t) => t.includes(needle));
    assert.ok(i >= 0, `no choice "${needle}" in ${JSON.stringify(r.labels())}`);
    r.s.ChooseChoiceIndex(i);
    r.pump();
}

test('Hodan: the phone sighting appears only after the burn, once, with no task or setter', () => {
    const before = open(hodanSrc, 'hub', { cover_burned: false });
    assert.ok(!before.labels().some((t) => t.includes('on a phone')));
    const r = open(hodanSrc, 'hub', { cover_burned: true });
    assert.ok(r.labels().some((t) => t.includes('on a phone')));
    pick(r, 'on a phone');
    assert.match(r.out.text, /boardroom bins/);
    assert.match(r.out.text, /wall phone/);
    assert.ok(!r.out.tags.some((t) => /^(set_global|complete_task|give_item)/.test(t)), JSON.stringify(r.out.tags));
    assert.ok(!r.labels().some((t) => t.includes('on a phone')), 'sighting offered twice');
});

test('Hodan: not offered once the night staff are attacked', () => {
    const r = open(hodanSrc, 'hub', { cover_burned: true, night_staff_attacked: true });
    assert.ok(!r.labels().some((t) => t.includes('on a phone')));
});

test("Val: Kim's badge exit needs the badge", () => {
    assert.ok(!open(guardSrc, 'cover_challenge_options', { cover_burned: true }).labels().some((t) => t.includes('Ring Dr Kim')));
    assert.ok(open(guardSrc, 'cover_challenge_options', { cover_burned: true, has_countersigned_badge: true }).labels().some((t) => t.includes('Ring Dr Kim')));
});

test("Val: Kim's badge exit clears the player and opens the office", () => {
    const r = open(guardSrc, 'cover_challenge_options', { cover_burned: true, has_countersigned_badge: true });
    pick(r, 'Ring Dr Kim');
    assert.ok(r.out.tags.includes('set_global:cover_restored:true'), JSON.stringify(r.out.tags));
    assert.ok(r.out.tags.some((t) => t.startsWith('unlock_door')), JSON.stringify(r.out.tags));
    assert.equal(r.s.variablesState['cover_restored'], true);
});

test("Val: with Kim knocked out the radio gets static, nothing is granted, and the exit is gone", () => {
    const r = open(guardSrc, 'cover_challenge_options', { cover_burned: true, has_countersigned_badge: true, dr_kim_ko: true });
    pick(r, 'Ring Dr Kim');
    assert.match(r.out.text, /Static/);
    assert.ok(!r.out.tags.includes('set_global:cover_restored:true'));
    assert.equal(r.s.variablesState['cover_restored'], false);
    assert.ok(r.labels().length > 0 && !r.labels().some((t) => t.includes('Ring Dr Kim')), JSON.stringify(r.labels()));
});

test('Val: earn_it sets val_vouched, and the global is declared in the scenario', () => {
    const r = open(guardSrc, 'earn_it', { cover_burned: true, influence: 20 });
    assert.ok(r.out.tags.includes('set_global:val_vouched:true'), JSON.stringify(r.out.tags));
    assert.match(sc, /"val_vouched": false/);
});

test('Val: the first mention of the notebook gives nothing', () => {
    const r = open(guardSrc, 'reeves_notebook', { cover_restored: true, talked_about_reeves: true, influence: 30 });
    assert.ok(!r.out.tags.some((t) => t.startsWith('give_item')), JSON.stringify(r.out.tags));
    assert.ok(!r.out.tags.includes('set_global:val_notebook_given:true'));
    assert.equal(r.s.variablesState['val_notebook_given'], false);
    assert.match(r.out.text, /come and tell me, and you can have it/);
    assert.ok(!r.labels().some((t) => t.includes('written down')), 'mention repeats');
});

test('Val: the report-back hands over the notebook, once', () => {
    const r = open(guardSrc, 'report_back', { cover_restored: true, insider_identified: true });
    assert.ok(r.out.tags.includes('give_item:notes:val_notebook'), JSON.stringify(r.out.tags));
    assert.ok(r.out.tags.includes('set_global:val_notebook_given:true'));
    const again = open(guardSrc, 'report_back', { cover_restored: true, insider_identified: true, val_notebook_given: true });
    assert.ok(!again.out.tags.some((t) => t.startsWith('give_item')));
});

test('Val: "You were right" also counts as the report and hands over the notebook', () => {
    const r = open(guardSrc, 'reeves_vindicated', { cover_restored: true, insider_identified: true, talked_about_reeves: true });
    assert.ok(r.out.tags.includes('give_item:notes:val_notebook'), JSON.stringify(r.out.tags));
});

test('Val: a caught lock-pick loses the notebook but the report still ticks tell_val_findings', () => {
    const vars = { cover_restored: true, insider_identified: true, talked_about_reeves: true, val_caught_picking: true };
    for (const knot of ['report_back', 'reeves_vindicated']) {
        const r = open(guardSrc, knot, vars);
        assert.ok(!r.out.tags.some((t) => t.startsWith('give_item')), knot + ' gave the notebook');
        assert.ok(!r.out.tags.includes('set_global:val_notebook_given:true'), knot);
        assert.ok(r.out.tags.includes('complete_task:tell_val_findings'), knot + ' did not tick the task');
        assert.ok(r.out.tags.includes('set_global:val_reported_back:true'), knot);
    }
    const rb = open(guardSrc, 'report_back', vars);
    assert.match(rb.out.text, /The notebook stays with me/);
    const hub = open(guardSrc, 'hub', { ...vars, cover_burned: true });
    assert.ok(hub.labels().some((t) => t.includes("I said I'd tell you")), JSON.stringify(hub.labels()));
    const done = open(guardSrc, 'hub', { ...vars, cover_burned: true, val_reported_back: true });
    assert.ok(!done.labels().some((t) => t.includes("I said I'd tell you")), 'taken choice leaves the menu');
    const m = open(guardSrc, 'reeves_notebook', { val_caught_picking: true });
    assert.ok(!m.out.tags.some((t) => t.startsWith('give_item')));
});
