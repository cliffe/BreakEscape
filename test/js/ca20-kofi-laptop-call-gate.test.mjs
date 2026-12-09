// ca20: Kofi's laptop-left chat mapping must not fire while Lorna's call is pending (ca20_call_due and not
// ca20_call_ended). A person-chat opening over the ring sends it back to the queue (row 23) and the
// banner vanishes. Before the call is due, and once it has ended, they fire as before.
// Run with: node test/js/ca20-kofi-laptop-call-gate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf, makeSim } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('ca20_remote_and_mobile_working');
const skip = error || false;
const GATE = '(!globalVars.ca20_call_due || globalVars.ca20_call_ended)';

const kofi = () => npcsOf(scenario).find((n) => n.id === 'cafe_barista');
const laptopLeft = () => (kofi()?.eventMappings || []).filter((m) => m.eventPattern === 'workstation_owner_left:player_laptop');
const evalCond = (cond, globalVars, data) => new Function('globalVars', 'data', `return !!(${cond});`)(globalVars, data);

test('Kofi opens laptop_open from two mappings that together mean "not while the call is pending"', { skip }, () => {
    const ms = laptopLeft();
    const chats = ms.filter((m) => m.targetKnot === 'laptop_open');
    assert.equal(chats.length, 2);
    assert.ok(chats.every((m) => m.onceOnly === true));
    assert.ok(ms[0].condition.includes('!globalVars.ca20_call_due'), 'the original mapping stays in place and is gated to before the call');
    assert.ok(ms[1].condition.includes('globalVars.ca20_call_due === true') && ms[1].condition.includes('globalVars.ca20_call_ended === true'), 'the twin is for after it');
    assert.ok(ms[0].setGlobal?.ca20_laptop_offered && ms[1].setGlobal?.ca20_laptop_offered && ms[1].condition.includes('!globalVars.ca20_laptop_offered'), 'each offers the chat once between them');
    const all = kofi().eventMappings;
    assert.ok(all.indexOf(ms[1]) > all.indexOf(ms[0]), 'the twin and the call-time mappings are appended after the originals');
});

test('the laptop_open chat does not fire while the call is pending, and does before and after', { skip }, () => {
    const base = { ca20_laptop_offered: false, ca20_cafe_open: true, ca20_cafe_done: false, ca20_laptop_pick: '' };
    const data = { screenLocked: false };
    const fires = (g) => laptopLeft().filter((m) => m.targetKnot === 'laptop_open').filter((m) => evalCond(m.condition, { ...base, ...g }, data)).length;
    assert.equal(fires({ ca20_call_due: false, ca20_call_ended: false }), 1, 'before the call');
    assert.equal(fires({ ca20_call_due: true, ca20_call_ended: false }), 0, 'while it rings or waits');
    assert.equal(fires({ ca20_call_due: true, ca20_call_ended: true }), 1, 'after it ends: once, not twice');
    assert.equal(fires({ ca20_call_due: true, ca20_call_ended: true, ca20_laptop_pick: 'leave_it' }), 0, 'already answered');
});

// The sequence the review found: the laptop is left lit while Lorna's call is pending, then the call ends with
// wifi_pick and ordered already set. The beat must still open, and the day must not close before it resolves.
const ready = async (extra = {}, opts = {}) => {
    const sim = await makeSim(scenario, { delays: true, ...opts });
    Object.assign(sim.globals, { ca20_cafe_open: true, ca20_wifi_pick: 'venue_guest', ca20_ordered: true, ca20_call_due: true }, extra);
    return sim;
};
const chatFired = (sim) => sim.fired.filter((id) => id.startsWith('cafe_barista#') && scenarioMapping(id)?.targetKnot === 'laptop_open');
const scenarioMapping = (id) => { const [n, i] = id.split('#'); return npcsOf(scenario).find((x) => x.id === n).eventMappings[Number(i)]; };

test('left lit during the call: Kofi opens laptop_open when the call ends and the day waits for it', { skip }, async () => {
    const sim = await ready();
    await sim.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    assert.equal(sim.globals.ca20_laptop_hold, true, 'the leave is recorded, not spent');
    assert.equal(chatFired(sim).length, 0, 'no chat over the ring');
    await sim.set('ca20_call_ended', true);
    assert.equal(chatFired(sim).length, 1, 'the beat opens once the call has ended');
    assert.equal(sim.globals.ca20_cafe_done, false, 'the day does not close before the beat resolves');
    // The player picks, then the chat closes.
    await sim.set('ca20_laptop_pick', 'leave_it');
    assert.equal(sim.globals.ca20_cafe_done, false, 'still waiting for the chat to close');
    await sim.fire('conversation_closed:cafe_barista', {});
    assert.equal(sim.globals.ca20_laptop_hold, false);
    assert.equal(sim.globals.ca20_cafe_done, true, 'the day closes after the beat');
});

test('the chat is offered once only: closing it with X leaves no second offer, and the day still closes', { skip }, async () => {
    const sim = await ready();
    await sim.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    await sim.set('ca20_call_ended', true);
    await sim.fire('conversation_closed:cafe_barista', {});   // closed with X, no pick
    assert.equal(sim.globals.ca20_laptop_pick, '');
    assert.equal(sim.globals.ca20_cafe_done, true);
    await sim.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    assert.equal(chatFired(sim).length, 1, 'the twin does not offer it a second time');
});

test('the beat before the call still counts as offered, so the twin never repeats it', { skip }, async () => {
    const sim = await ready({ ca20_call_due: false });
    await sim.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    assert.equal(chatFired(sim).length, 1);
    sim.globals.ca20_call_due = true;
    await sim.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    assert.equal(sim.globals.ca20_laptop_hold, false, 'already offered: no hold');
    await sim.set('ca20_call_ended', true);
    assert.equal(chatFired(sim).length, 1);
    assert.equal(sim.globals.ca20_cafe_done, true, 'the day is not held for a beat already offered');
});

test('laptop never left, or locked during the call: the hold is never set or is released, and the day closes', { skip }, async () => {
    const never = await ready();
    await never.set('ca20_call_ended', true);
    await never.tick();
    assert.equal(never.globals.ca20_cafe_done, true, 'never left it');
    const locked = await ready();
    await locked.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    locked.globals.player_laptop_screen_locked = true;
    await locked.set('ca20_call_ended', true);
    assert.equal(chatFired(locked).length, 0, 'locked meanwhile: nothing to warn about');
    assert.equal(locked.globals.ca20_laptop_hold, false);
    assert.equal(locked.globals.ca20_cafe_done, true);
    const taken = await ready();
    await taken.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    await taken.set('ca20_laptop_pick', 'take_it');
    await taken.set('ca20_call_ended', true);
    assert.equal(taken.globals.ca20_laptop_hold, false);
    assert.equal(taken.globals.ca20_cafe_done, true);
});

// Reload mid-hold: the player reloaded, so they spawn in the training room and Kofi's café has not loaded;
// his mappings are not listening. The release and the day close live on Zainab (start room), so nothing waits for the cap.
const reloaded = (extra = {}) => ready({ ca20_laptop_hold: true, ...extra }, { unloaded: ['cafe_barista'] });

test('reload mid-hold, laptop unlocked and unanswered: the call ends unheard by Kofi, the hold releases and the day closes', { skip }, async () => {
    const sim = await reloaded();
    await sim.set('ca20_call_ended', true);
    assert.equal(chatFired(sim).length, 0, 'Kofi is not loaded, so no chat');
    assert.equal(sim.globals.ca20_laptop_hold, true, 'not released at once: Kofi may still be about to offer it');
    await sim.tick();
    assert.equal(sim.globals.ca20_laptop_hold, false);
    assert.equal(sim.globals.ca20_cafe_done, true, 'the day closes without waiting for the cap');
    assert.equal(sim.globals.ca20_cap_hit === true, false, 'the cap was not needed');
});

test('reload mid-hold, laptop locked or taken before the call ends: released at once, day closes', { skip }, async () => {
    const locked = await reloaded({ player_laptop_screen_locked: true });
    await locked.set('ca20_call_ended', true);
    assert.equal(locked.globals.ca20_laptop_hold, false);
    assert.equal(locked.globals.ca20_cafe_done, true);
    const taken = await reloaded({ ca20_laptop_pick: 'take_it' });
    await taken.set('ca20_call_ended', true);
    assert.equal(taken.globals.ca20_laptop_hold, false);
    assert.equal(taken.globals.ca20_cafe_done, true);
});

test('the delayed release does nothing when Kofi did open the chat, and the chat close then closes the day', { skip }, async () => {
    const sim = await ready();
    await sim.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    await sim.set('ca20_call_ended', true);
    assert.equal(chatFired(sim).length, 1);
    await sim.tick();
    assert.equal(sim.globals.ca20_laptop_hold, true, 'offered is set, so the safety release stands down');
    assert.equal(sim.globals.ca20_cafe_done, false);
    await sim.fire('conversation_closed:cafe_barista', {});
    assert.equal(sim.globals.ca20_cafe_done, true);
});

test('the moved release mappings no longer need fireOnlyWhenLoaded; only the chat (it needs Kofi) keeps it', { skip }, () => {
    // Kofi keeps neutralised placeholders at his landed indices (condition can never be true); ignore those.
    const all = npcsOf(scenario).flatMap((n) => (n.eventMappings || []).map((m) => ({ n: n.id, m }))).filter(({ m }) => !String(m.condition || '').includes('ca20_moved_never'));
    const holdFalse = all.filter(({ m }) => m.setGlobal && m.setGlobal.ca20_laptop_hold === false);
    assert.ok(holdFalse.some(({ n }) => n === 'zainab_hussain'));
    for (const { n, m } of holdFalse.filter(({ n }) => n === 'zainab_hussain')) assert.notEqual(m.fireOnlyWhenLoaded, true, m.eventPattern);
    const dayClose = all.filter(({ m }) => m.eventPattern === 'global_variable_changed:ca20_laptop_hold' && m.setGlobal?.ca20_cafe_done);
    assert.deepEqual(dayClose.map(({ n }) => n), ['zainab_hussain'], 'the hold-false day close is on the always-loaded host only');
});

// Owner returned during the hold: Kofi must not ask "that your laptop?" of someone sitting at it.
test('owner returns to the laptop before the call ends: hold released, no chat, day closes when the call ends', { skip }, async () => {
    const sim = await ready();
    await sim.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    assert.equal(sim.globals.ca20_laptop_hold, true);
    await sim.fire('workstation_owner_returned:player_laptop', { objectId: 'player_laptop', ownerId: 'player' });
    assert.equal(sim.globals.ca20_laptop_hold, false, 'back at the laptop: nothing to hold for');
    assert.equal(sim.globals.ca20_cafe_done, false, 'the call has not ended, so the day is still open');
    await sim.set('ca20_call_ended', true);
    await sim.tick();
    assert.equal(chatFired(sim).length, 0, 'no chat while the player is at the laptop');
    assert.equal(sim.globals.ca20_cafe_done, true);
});

test('owner returns, then leaves it lit again before the call ends: the hold is set again and the chat opens after the call', { skip }, async () => {
    const sim = await ready();
    await sim.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    await sim.fire('workstation_owner_returned:player_laptop', { objectId: 'player_laptop', ownerId: 'player' });
    await sim.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    assert.equal(sim.globals.ca20_laptop_hold, true);
    await sim.set('ca20_call_ended', true);
    assert.equal(chatFired(sim).length, 1);
    await sim.fire('conversation_closed:cafe_barista', {});
    assert.equal(sim.globals.ca20_cafe_done, true);
});

test('owner returns after the chat has been offered: the return mapping stands down and the chat close still closes the day', { skip }, async () => {
    const sim = await ready();
    await sim.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    await sim.set('ca20_call_ended', true);
    await sim.fire('workstation_owner_returned:player_laptop', { objectId: 'player_laptop', ownerId: 'player' });
    assert.equal(sim.globals.ca20_laptop_hold, true);
    await sim.fire('conversation_closed:cafe_barista', {});
    assert.equal(sim.globals.ca20_cafe_done, true);
});

// Cap hit during the hold: the cap closes the day whatever the hold says, and nothing is left pending.
test('cap hit while the hold is set and the call has ended: the day closes, Kofi does not open late', { skip }, async () => {
    const sim = await ready();
    await sim.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    sim.globals.ca20_call_ended = true;   // ended without the event being heard
    await sim.set('ca20_cap_hit', true);
    assert.equal(sim.globals.ca20_cafe_done, true);
    await sim.tick();
    assert.equal(sim.pending.length, 0);
    assert.equal(chatFired(sim).length, 0, 'the day is over: no chat');
});

test('cap hit while the call is still pending and the hold is set: the day closes when the call ends, with no late chat', { skip }, async () => {
    const sim = await ready();
    await sim.fire('workstation_owner_left:player_laptop', { screenLocked: false });
    await sim.set('ca20_cap_hit', true);
    assert.equal(sim.globals.ca20_cafe_done, false, 'Lorna still needs that call finished');
    await sim.set('ca20_call_ended', true);
    await sim.tick();
    assert.equal(sim.globals.ca20_cafe_done, true);
    assert.equal(chatFired(sim).length, 0, 'the day closed first, so Kofi stays quiet');
    assert.equal(sim.pending.length, 0, 'nothing left waiting');
});

// R1209 persona run: after "That's all, thanks" the laptop question came up again with live choices.
// The question is now asked once: the first mapping stands down once offered, and a second entry into
// laptop_open (a stale jump) skips the question.
test('Kofi asks the laptop question once: first mapping gated on offered, and laptop_open skips it when answered', { skip }, async () => {
    const first = laptopLeft().find((m) => m.targetKnot === 'laptop_open');
    assert.ok(first.condition.includes('!globalVars.ca20_laptop_offered'), 'the pre-call mapping stands down once offered');
    const { createRequire } = await import('node:module');
    const { readFileSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    const root = fileURLToPath(new URL('../..', import.meta.url));
    const inkjs = createRequire(import.meta.url)(`${root}public/break_escape/assets/vendor/ink.js`);
    const src = readFileSync(`${root}scenarios/ca20_remote_and_mobile_working/ink/cafe_barista.json`, 'utf8').replace(/^﻿/, '');
    const run = (pick) => {
        const s = new inkjs.Story(src);
        s.variablesState.ca20_cafe_open = true; s.variablesState.ca20_ordered = true; s.variablesState.ca20_laptop_pick = pick;
        s.ChoosePathString('laptop_open');
        let text = ''; let tags = [];
        while (s.canContinue) { text += s.Continue(); tags = tags.concat(s.currentTags || []); }
        return { text, choices: s.currentChoices.map((c) => c.text), tags };
    };
    const fresh = run('');
    assert.match(fresh.text, /your laptop/, 'first time: the question is asked');
    assert.equal(fresh.choices.length, 2);
    const again = run('leave_it');
    assert.doesNotMatch(again.text, /your laptop/, 'second time: no question');
    assert.equal(again.choices.length, 0, 'and no clickable choices');
    assert.ok(again.tags.some((t) => /exit_conversation/.test(t)), 'it just closes (already ordered)');
});
