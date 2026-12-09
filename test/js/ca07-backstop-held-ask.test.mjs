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
