// ca16 R5 C16 fixes pinned in the scenario source: the desk-beat timers arm only once the player has
// found the open-plan desk (so time in the training room cannot steal the beat), the last-chance toast
// is cancelled the moment the desk is cleared, the pointers name the right rooms, the export wording
// agrees across both variants, and concernForm stays byte-identical in both erbs and the e16 JSON.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const load = (p) => JSON.parse(readFileSync(join(root, p), 'utf8').replace(/<%[\s\S]*?%>/g, ''));
const full = load('scenarios/ca16_insider_risk/scenario.json.erb');
const twin = load('scenarios/ca16_insider_risk_defend/scenario.json.erb');
const fullOnly = JSON.parse(readFileSync(join(root, 'planning_notes/phishing_and_social_engineering/awareness/e16/full_only.json'), 'utf8'));
const timers = full.timedMessages || full.scenarioTimers || full.timers || [];
const timer = (id) => timers.find((t) => t.id === id);

test('the three desk-beat timers start on ca16_w1_seen, not ca16_w1_on', () => {
    for (const id of ['ca16_w1_t_cap', 'ca16_w1_t_warn1', 'ca16_w1_t_warn2']) {
        assert.ok(timer(id), id);
        assert.equal(timer(id).startOnGlobal, 'ca16_w1_seen', id);
    }
});

test('the last-chance toast is cancelled when every item is placed', () => {
    assert.equal(timer('ca16_w1_t_warn2').cancelOnGlobal, 'ca16_w1_placed');
    assert.match(timer('ca16_w1_t_warn2').condition, /!globalVars\.ca16_w1_done/);
});

test('nothing marks the desk beat done before open_plan entry just because time passed', () => {
    const cap = timer('ca16_w1_t_cap');
    assert.equal(cap.startOnGlobal, 'ca16_w1_seen');
    assert.ok(full.globalVariables.ca16_w1_seen === false);
});

test('Niamh pointers name the training room in both variants', () => {
    const f = JSON.stringify(full), t = JSON.stringify(twin);
    assert.match(f, /Niamh Doherty's desk in the training room/);
    assert.doesNotMatch(f, /Niamh Doherty[^"]{0,40}open-plan/);
    assert.doesNotMatch(t, /Niamh Doherty[^"]{0,40}open-plan/);
    assert.match(t, /Niamh Doherty at her desk in the training room/);
});

test('the Ross desk kiosk text names the open-plan office', () => {
    const s = full.social.awarenessEpisode.strings;
    assert.match(s.worldBeat, /open-plan office/);
    assert.match(s.worldBeatWaiting, /open-plan office/);
});

test('the export is called his accounts in both variants (the client list stays the rumour)', () => {
    for (const sc of [full, twin]) {
        const j = JSON.stringify(sc);
        assert.doesNotMatch(j, /Sending the client list/);
        assert.doesNotMatch(j, /the client list stays inside the firm/);
        assert.match(j, /Ross is stealing the client list/);
    }
});

test('concernForm is byte-identical in both variants and the e16 source', () => {
    const a = JSON.stringify(full.social.awarenessEpisode.concernForm);
    assert.equal(a, JSON.stringify(twin.social.awarenessEpisode.concernForm));
    const src = JSON.parse(JSON.stringify(fullOnly.concernForm)); delete src.strings._launch;   // authoring note, stripped from the erbs
    assert.equal(a, JSON.stringify(src));
    assert.doesNotMatch(full.social.awarenessEpisode.concernForm.strings.feedbackFacts, /^Good\./);
});

test('tasks carry a completion line and the wrong pick has its own label', () => {
    const tasks = full.objectives.flatMap((a) => a.tasks || []);
    for (const id of ['clear_ross_desk', 'answer_craig', 'deal_with_printout', 'see_colleague']) {
        const t = tasks.find((x) => x.taskId === id);
        assert.ok(t && t.completionText && t.completionText !== t.title, id);
    }
    assert.equal(full.social.awarenessEpisode.strings.flipMontageTagUnsafe, 'Your call');
    assert.equal(full.social.awarenessEpisode.strings.flipMontageTagSafe, 'Your call', 'the tag does not give away the safe route');
});

test('R1211 debrief: Samira line claims only what happened, a Reuben verdict claim is gated on the sort result, a pass in the waste is named', () => {
    const panel = full.social.awarenessEpisode.strings.conceptPanel;
    const heard = panel.filter((p) => /heard Samira/i.test(p.text));
    assert.equal(heard.length, 0, 'no card claims the player heard Samira');
    const asked = panel.find((p) => /You asked Samira/.test(p.text));
    assert.match(asked.condition, /ca16_samira_asked/);
    const reuben = panel.filter((p) => /Reuben's request/.test(p.text));
    assert.equal(reuben.length, 6, 'one Reuben line per sign-in outcome');
    for (const p of reuben) {
        const said = /you reported or checked Reuben/.test(p.text) ? '===' : '!==';
        assert.match(p.condition, new RegExp(`kit_key_caught ${said} true`), 'the verdict a card names matches its condition');
    }
    assert.ok(!panel.some((p) => /sort_e16_shared_login_req/.test(p.condition || '')), 'sort_<id> is not a real global');
    const pass = panel.find((p) => p.heading === "Ross's pass");
    assert.match(pass.text, /wrong container/);
    assert.match(pass.condition, /ca16_ross_pass_to === 'waste'/);
    assert.ok(!panel.some((p) => /so that's fine/.test(p.text)));
});

test('R1211 R1: no "both times" overclaim; the notes stick in the waste is named and not double-carded', () => {
    const panel = full.social.awarenessEpisode.strings.conceptPanel;
    assert.ok(!panel.some((p) => /desk was the answer/.test(p.text)), 'Reuben/Niamh card does not claim Reuben was sent to the desk');
    const desk = panel.find((p) => /Niamh asked for the same thing, and you sent her to the service desk/.test(p.text));
    assert.ok(desk, 'the desk card names only what Niamh was told');
    const usb = panel.find((p) => p.heading === "Ross's notes stick");
    assert.match(usb.condition, /ca16_ross_usb_to === 'waste'/);
    const generic = panel.filter((p) => p.heading === "Ross's desk" && /felt reasonable/.test(p.text) && /usb_to !== 'folder'/.test(p.condition || ''));
    assert.ok(generic.length > 0 && generic.every((p) => /usb_to !== 'waste'/.test(p.condition)), 'the generic card steps aside for the waste');
    assert.match(full.social.awarenessEpisode.strings.flipMontageTagSafe, /^Your call$/);
});

test('ca16 leftovers: m2 task names the pick-up-then-box steps; m6 insider-risk habit line, no repeated closing block; m8 cooler is stood at', () => {
    const task = full.objectives.flatMap((o) => o.tasks).find((t) => t.taskId === 'clear_ross_desk');
    assert.match(task.title, /Pick up each of his things, then put each one in the right place/);
    for (const sc of [full, twin]) {
        const s = sc.social.awarenessEpisode.strings;
        assert.match(s.habitLine, /facts, not a verdict/, 'on-topic habit line');
        assert.ok(!(s.conceptPanel || []).some((p) => p.heading === 'Three things to keep'), 'the closing block that repeated Monday is gone');
    }
    const objs = Object.values(full.rooms).flatMap((r) => r.objects || []);
    const cooler = objs.find((o) => o.id === 'ca16_op_cooler');
    assert.equal(cooler.affordance.seat, 'stand', 'Craig stands at the cooler instead of fetching a chair to it');
});
