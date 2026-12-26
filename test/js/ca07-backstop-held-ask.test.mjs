// ca07: the 145 s backstop (`kit_ca07_t_done_out`, a clock from `out`) could set `done` while Graham's ask was still
// held (the ask waits until no minigame is open and Graham is on camera or in the room), so the success screen
// came back without Graham ever having asked. The set piece now has `noBackstop`: the beat ends only from the ask.
// This drives the real mappings (mapping-sim) with the scenario's own timers on a small clock.
// Run with: node --test test/js/ca07-backstop-held-ask.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { makeSim, renderScenario, holds } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const kit = JSON.parse(readFileSync(join(here, '../../planning_notes/phishing_and_social_engineering/awareness/office_kits/brightwell_foods.json'), 'utf8'));

// a timer starts when its startOnGlobal becomes true, fires delayMs later and, if its condition holds then, sets its globals
function clock(sim, timers) {
    const started = new Map(); let now = 0;
    const queue = [];
    const arm = (key, v) => { if (v === true || (typeof v === 'string' && v)) for (const t of timers) if (t.startOnGlobal === key && !started.has(t.id)) { started.set(t.id, now); queue.push({ at: now + t.delayMs, t }); } };
    return {
        async set(key, v) { await sim.set(key, v); arm(key, v); },
        async advance(toSec) {
            for (;;) {
                queue.sort((a, b) => a.at - b.at);
                if (!queue.length || queue[0].at > toSec * 1000) break;
                const { at, t } = queue.shift(); now = at;
                if (holds(t.condition, { data: {}, globals: sim.globals })) for (const [k, v] of Object.entries(t.setGlobal || {})) { await sim.set(k, v); arm(k, v); }
            }
            now = toSec * 1000;
        },
    };
}

test('the kit piece asks for no backstop, and the shell has none', () => {
    assert.equal(kit.setPieces.ca07_call_on_hold.noBackstop, true);
    const { scenario, error } = renderScenario('ca07_voice_ceo');
    assert.ifError(error);
    const ids = scenario.timers.map((t) => t.id);
    assert.ok(!ids.includes('kit_ca07_t_done_out'));
    assert.ok(ids.includes('kit_ca07_t_done'), 'the ask-based timer stays');
});

test('a held ask is not cut off: no done by 400 s, then Graham asks and the beat ends from the ask', async () => {
    const { scenario, error } = renderScenario('ca07_voice_ceo');
    assert.ifError(error);
    const sim = await makeSim(scenario, { delays: true });
    const c = clock(sim, scenario.timers);
    await sim.set('kit_quiet', true);
    await c.set('kit_ca07_out', true);
    await sim.tick();                                   // Graham's walk-up: kit_ca07_there is set; the ask is now armed and waiting
    assert.equal(sim.globals.kit_ca07_there, true);
    assert.ok(sim.pending.some((p) => p.m.setGlobal?.kit_ca07_asked), 'the ask is waiting (held: no tick)');
    await c.advance(400);                               // the player is in a minigame or another room for 400 s
    assert.equal(sim.globals.kit_ca07_asked, false, 'not asked yet');
    assert.equal(sim.globals.kit_ca07_done, false, 'the old backstop set done at 145 s, before the ask');
    await sim.tick();                                   // the player is back: the held ask fires
    assert.equal(sim.globals.kit_ca07_asked, true, 'Graham asked');
    await c.set('kit_ca07_asked', true);
    await c.advance(400 + 44);
    assert.equal(sim.globals.kit_ca07_done, false, 'the reply window and tail are still running');
    await c.advance(400 + 90);
    assert.equal(sim.globals.kit_ca07_call_choice, 'silent', 'no answer: the window lapsed to silent');
    assert.equal(sim.globals.kit_ca07_done, true, 'done follows the ask');
});

// The other 11 step-away shells with this backstop (`heldAskAware`): the 145 s backstop also needs the armed global (there, or ca09's note_up)
// not true, so it cannot end a beat whose ask is armed but held; `_t_done_late` (300 s from out) always sets done.
const HELD = { ca02_cv_lures: 'there', ca03_helpdesk_reset: 'there', ca05_signin_pages: 'there', ca06_texts_and_qr: 'there', ca09_passwords: 'note_up', ca10_downloads_and_fake_checks: 'there', ca13_ai_assistant: 'there', ca14_social_media: 'there', ca15_shadow_it: 'there', ca18_credential_attacks_at_scale: 'there', ca19_malware_and_updates: 'there' };
for (const [name, armed] of Object.entries(HELD)) {
    test(`${name}: held ask is not cut off at 145 s, and 300 s still ends the beat`, () => {
        const sc = JSON.parse(readFileSync(join(here, `../../scenarios/${name}/scenario.json.erb`), 'utf8'));
        const ep = name.slice(0, 4);
        const back = sc.timers.find((t) => t.id === `kit_${ep}_t_done_out`);
        const late = sc.timers.find((t) => t.id === `kit_${ep}_t_done_late`);
        assert.ok(back && late, 'both timers exist');
        assert.ok(back.delayMs < late.delayMs, 'backstop precedes the fallback');
        assert.ok(back.condition.endsWith(`globalVars.kit_${ep}_${armed} !== true`), back.condition);
        assert.equal(late.delayMs, name === 'ca05_signin_pages' ? 460000 : 300000);   // ca05 holds its ask 5 minutes: backstop + 60 s
        assert.equal(late.startOnGlobal, back.startOnGlobal);
        assert.equal(late.condition, `!globalVars.kit_${ep}_done`);
        for (const t of [back, late]) assert.ok(!/\|\||\(/.test(t.condition), t.condition);
        // held ask: out, armed, asked false. The backstop's condition is false; the fallback's holds.
        const g = { [`kit_${ep}_done`]: false, [`kit_${ep}_asked`]: false, [`kit_${ep}_${armed}`]: true };
        const ev = (c) => new Function('globalVars', `return ${c};`)(g);
        assert.equal(ev(back.condition), false, 'backstop must not fire for a held ask');
        assert.equal(ev(late.condition), true, 'fallback fires regardless');
    });
}

// ca16 (`clockAfterClose`, both shells): no 145 s backstop. From `out` there are only two 300 s timers: `_t_done_back`
// for a player never asked and never there, `_t_done_lost` for an answer whose done was lost. Silence is only ever
// recorded 180 s after the ask (`_t_unvisited`), never from `out`.
for (const name of ['ca16_insider_risk', 'ca16_insider_risk_defend']) {
    test(`${name}: held ask is not cut off at 145 s, and 300 s still ends the beat`, () => {
        const sc = JSON.parse(readFileSync(join(here, `../../scenarios/${name}/scenario.json.erb`), 'utf8'));
        const writes = (t) => ['kit_ca16_done', 'kit_ca16_signin_choice'].some((k) => k in (t.setGlobal || {}));
        const fromOut = sc.timers.filter((t) => t.startOnGlobal === 'kit_ca16_out' && writes(t));
        assert.deepEqual(fromOut.map((t) => [t.id, t.delayMs, t.waitUntilIdle]), [['kit_ca16_t_done_back', 300000, true], ['kit_ca16_t_done_lost', 300000, true]]);
        const [back, lost] = fromOut;
        const unvisited = sc.timers.find((t) => t.id === 'kit_ca16_t_unvisited');
        assert.deepEqual([unvisited.startOnGlobal, unvisited.delayMs, unvisited.waitUntilIdle], ['kit_ca16_asked', 180000, true]);
        const ev = (c, g) => new Function('globalVars', `return ${c};`)({ kit_ca16_done: false, kit_ca16_signin_choice: '', ...g });
        assert.equal(ev(unvisited.condition, { kit_ca16_signin_heard: true }), false, 'a player who reached the colleague is not answered for');
        assert.equal(ev(back.condition, {}), true, 'a held ask still ends');
        assert.equal(ev(back.condition, { kit_ca16_asked: true }), false, 'an asked beat is not cut off');
        assert.equal(ev(back.condition, { kit_ca16_signin_heard: true }), false, 'nor one whose chat was closed (reply window)');
        assert.equal(ev(lost.condition, {}), false, 'no answer yet: the reply window is left to run');
        assert.equal(ev(lost.condition, { kit_ca16_signin_choice: 'asked' }), false, 'an open question is not cut off');
        assert.equal(ev(lost.condition, { kit_ca16_signin_choice: 'desk' }), true, 'an answered beat still ends');
    });
}
