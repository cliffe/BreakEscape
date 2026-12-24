// CA16 (both shells): when Niamh's sign-in ask records "silent". The real ScenarioTimerDispatcher, the rendered
// shell's timers and Niamh mappings, the real ObjectivesManager and the real compiled ink, on a fake clock.
// Silence is recorded only for a player who was asked: 45 s after closing her chat unanswered, or 180 s after her
// call-out if they never go over. A player never asked gets no answer recorded and the beat ends at 300 s.
// Run with: node test/js/ca16-silent-clock.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { root, renderScenario, makeSim } from './helpers/mapping-sim.mjs';

const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions() { return []; }')}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const inkJson = readFileSync(join(root, 'scenarios/_office_kit/ink/niamh_doherty_ambient.json'), 'utf8').replace(/^\uFEFF/, '');

const NIAMH = 'kit_niamh_doherty';
const INK_VARS = ['kit_defend_done', 'kit_ep', 'kit_key_caught', 'kit_ca16_out', 'kit_ca16_asked',
    'kit_ca16_signin_choice', 'kit_ca16_signin_heard', 'kit_ca16_done'];
const STEP = 500;
const realNow = Date.now;

// One play of the beat. Times are seconds from leaving the kiosk.
async function play(scenario, { caught = true } = {}) {
    const hasTask = JSON.stringify(scenario.objectives || []).includes('"see_colleague"');
    let now = 1_000_000_000;
    Date.now = () => now;
    const sim = await makeSim(scenario, { delays: true });
    const listeners = new Map();
    window.eventDispatcher = {
        on(n, f) { if (!listeners.has(n)) listeners.set(n, []); listeners.get(n).push(f); },
        off(n, f) { listeners.set(n, (listeners.get(n) || []).filter((x) => x !== f)); },
        emit(n, d) { for (const f of [...(listeners.get(n) || [])]) f(d); }
    };
    let openScene = null;
    window.MinigameFramework = { isOpen: (name) => openScene === name };
    const fire = sim.fire;
    sim.fire = async (pattern, data) => { window.eventDispatcher.emit(pattern, data); await fire(pattern, data); };

    const timers = scenario.timers.filter((t) => t.id.startsWith('kit_ca16_'));
    const queue = [];
    let dispatcher;
    const boot = (saved, clockElapsed) => {
        listeners.clear();
        dispatcher = new ScenarioTimerDispatcher({ timers }, saved
            ? { startTime: now - clockElapsed, saved, clockSavedElapsedMs: clockElapsed } : {});
        dispatcher._executeSetGlobal = (g) => queue.push(g);
    };
    boot();

    const stamp = () => { for (const p of sim.pending) p.due ??= now + p.m.delayMs; };
    const settle = async () => {
        while (queue.length) for (const [k, v] of Object.entries(queue.shift())) await sim.set(k, v);
        stamp();
    };
    let story = null;
    let said = '';
    const sync = async () => {
        for (const k of INK_VARS) {
            const v = story.variablesState[k];
            if (v !== null && v !== undefined && k.startsWith('kit_ca16_signin')) await sim.set(k, v);
        }
        stamp();
    };

    const g = sim.globals;
    g.kit_quiet = true;
    g.kit_key_caught = caught;
    g.kit_defend_done = true;
    await sim.fire('episode_step_away', {});
    await sim.set('kit_ca16_out', true);
    stamp();
    const out = now;

    const p = {
        g,
        // The attack shell has a visit task; the defend twin has none.
        status: () => (hasTask ? sim.status('see_colleague') : 'completed'),
        choices: () => story.currentChoices.length,
        async until(sec) {
            while (now < out + sec * 1000) {
                now += STEP;
                for (const due of sim.pending.filter((x) => x.due <= now)) {
                    sim.pending.splice(sim.pending.indexOf(due), 1);
                    const one = sim.pending.splice(0);
                    sim.pending.push(due);
                    await sim.tick();
                    sim.pending.unshift(...one);
                }
                dispatcher.update(now);
                await settle();
            }
        },
        // Click Niamh; `lines` stops partway through what she says.
        async open(lines = Infinity) {
            openScene = 'person-chat';
            dispatcher.update(now);
            story = new Story(inkJson);
            for (const k of INK_VARS) if (g[k] !== undefined) story.variablesState[k] = g[k];
            story.ChoosePathString('start');
            for (let n = 0; story.canContinue && n < lines; n++) { story.Continue(); await sync(); }
        },
        async close() {
            openScene = null;
            await sim.fire(`conversation_closed:${NIAMH}`, {});
            await settle();
        },
        async choose(i) {
            story.ChooseChoiceIndex(i);
            while (story.canContinue) { story.Continue(); await sync(); }
            await p.close();
        },
        dropPending() { sim.pending.length = 0; },
        // Keep the call-out from landing (she cannot be noticed yet); the returned function lets it through.
        holdAsk() {
            const held = sim.pending.filter((x) => x.m.setGlobal?.kit_ca16_asked);
            assert.equal(held.length, 1, 'the ask is waiting');
            sim.pending.splice(sim.pending.indexOf(held[0]), 1);
            return () => { held[0].due = now; sim.pending.push(held[0]); };
        },
        // Pick a reply that keeps the chat open.
        async pick(i) {
            story.ChooseChoiceIndex(i);
            said = '';
            while (story.canContinue) { said += story.Continue(); await sync(); }
        },
        said: () => said,
        async reload() {
            const saved = dispatcher.exportState(now);
            openScene = null;
            sim.pending.length = 0;          // held and delayed mappings live in memory only
            boot(saved, saved.elapsedMs);
            await sim.fire('game_loaded', {});
            await settle();
        }
    };
    return p;
}

for (const dir of ['ca16_insider_risk', 'ca16_insider_risk_defend']) {
    const { scenario, error } = renderScenario(dir);
    const run = (name, opts, body) => test(`${dir}: ${name}`, async () => {
        assert.equal(error, undefined);
        try { await body(await play(scenario, opts)); } finally { Date.now = realNow; }
    });

    for (const caught of [true, false]) {
        const route = caught ? 'caught' : 'slip';

        run(`${route}: chat opened at 30 s and read for 60 s keeps its choices`, { caught }, async (p) => {
            await p.until(30);
            await p.open();
            await p.until(90);
            assert.equal(p.g.kit_ca16_signin_choice, 'asked');
            assert.equal(p.choices(), 3);
            await p.choose(0);
            assert.equal(p.g.kit_ca16_signin_choice, 'desk');
            await p.until(97);
            assert.equal(p.g.kit_ca16_done, true);
            assert.equal(p.status(), 'completed');
        });

        run(`${route}: first visit at 100 s still gets the question`, { caught }, async (p) => {
            await p.until(100);
            assert.equal(p.g.kit_ca16_signin_choice, '', 'nothing recorded before the player reaches her');
            assert.notEqual(p.g.kit_ca16_done, true);
            await p.open();
            assert.equal(p.choices(), 3);
            assert.equal(p.g.kit_ca16_signin_choice, 'asked');
        });

        run(`${route}: closed unanswered records silent 45 s later`, { caught }, async (p) => {
            await p.until(100);
            await p.open();
            await p.until(110);
            await p.close();
            await p.until(154);
            assert.equal(p.g.kit_ca16_signin_choice, '');
            await p.until(156);
            assert.equal(p.g.kit_ca16_signin_choice, 'silent');
            await p.until(163);
            assert.equal(p.g.kit_ca16_done, true);
            assert.equal(p.status(), 'completed');
        });
    }

    run('slip: closed before the question is shown still records silent 45 s later', { caught: false }, async (p) => {
        await p.until(30);
        await p.open(1);
        assert.equal(p.g.kit_ca16_signin_heard, true);
        await p.close();
        await p.until(74);
        assert.equal(p.g.kit_ca16_signin_choice, '');
        await p.until(76);
        assert.equal(p.g.kit_ca16_signin_choice, 'silent');
        await p.until(83);
        assert.equal(p.g.kit_ca16_done, true);
    });

    run('asked, never visited: silent 180 s after the ask, done about 6 s later, task completed', {}, async (p) => {
        await p.until(13);
        const release = p.holdAsk();
        await p.until(14);
        release();
        await p.until(193);
        assert.equal(p.g.kit_ca16_asked, true);
        assert.equal(p.g.kit_ca16_signin_choice, '');
        assert.notEqual(p.g.kit_ca16_done, true);
        await p.until(195);
        assert.equal(p.g.kit_ca16_signin_choice, 'silent');
        await p.until(199);
        assert.notEqual(p.g.kit_ca16_done, true);
        await p.until(202);
        assert.equal(p.g.kit_ca16_done, true);
        assert.equal(p.status(), 'completed');
        // The success screen (and so the debrief) is held on this global.
        assert.ok(JSON.stringify(scenario).includes('"doneGlobal":"kit_ca16_done"'));
    });

    run('never asked: no answer is recorded, and the beat still ends at 300 s', {}, async (p) => {
        await p.until(13);
        p.holdAsk();
        await p.until(299);
        assert.equal(p.g.kit_ca16_signin_choice, '', 'not "silent": she never asked');
        assert.notEqual(p.g.kit_ca16_done, true);
        await p.until(302);
        assert.equal(p.g.kit_ca16_done, true);
        assert.equal(p.g.kit_ca16_signin_choice, '');
        assert.equal(p.status(), 'completed');
        // Going to her afterwards gets the same neutral line as silence, not the knot's other (answered) branches.
        const after = (choice) => {
            const s = new Story(inkJson);
            for (const k of INK_VARS) if (p.g[k] !== undefined) s.variablesState[k] = p.g[k];
            s.variablesState.kit_ca16_signin_choice = choice;
            s.ChoosePathString('start');
            let text = '';
            while (s.canContinue) text += s.Continue();
            return text;
        };
        assert.equal(after(''), after('silent'));
        assert.notEqual(after(''), after('desk'));
    });

    run('ask landing just before 180 s: the player can still go over and answer', {}, async (p) => {
        await p.until(13);
        const release = p.holdAsk();
        await p.until(178);
        release();
        await p.until(200);
        assert.equal(p.g.kit_ca16_asked, true);
        assert.equal(p.g.kit_ca16_signin_choice, '');
        await p.open();
        assert.equal(p.choices(), 3);
        await p.choose(0);
        assert.equal(p.g.kit_ca16_signin_choice, 'desk');
    });

    run('closed unanswered just before 300 s: the whole 45 s reply window runs', {}, async (p) => {
        await p.until(170);
        await p.open();
        await p.until(280);
        await p.close();
        await p.until(324);
        assert.notEqual(p.g.kit_ca16_done, true, 'the 300 s backstop must not cut the window');
        assert.equal(p.g.kit_ca16_signin_choice, '');
        await p.until(327);
        assert.equal(p.g.kit_ca16_signin_choice, 'silent');
        await p.until(335);
        assert.equal(p.g.kit_ca16_done, true);
    });

    run('a chat open across 180 s is not silenced', {}, async (p) => {
        await p.until(175);
        await p.open();
        await p.until(260);
        assert.equal(p.g.kit_ca16_signin_choice, 'asked');
        await p.choose(1);
        assert.equal(p.g.kit_ca16_signin_choice, 'lend');
    });

    run('reload mid-chat: asked again, silent only 45 s later', {}, async (p) => {
        await p.until(30);
        await p.open();
        await p.until(40);
        await p.reload();
        assert.equal(p.g.kit_ca16_signin_choice, '');
        await p.until(84);
        assert.equal(p.g.kit_ca16_signin_choice, '');
        await p.until(87);
        assert.equal(p.g.kit_ca16_signin_choice, 'silent');
        await p.until(95);
        assert.equal(p.g.kit_ca16_done, true);
    });

    run('reload mid-preamble (slip): still ends', { caught: false }, async (p) => {
        await p.until(30);
        await p.open(1);
        await p.reload();
        await p.until(77);
        assert.equal(p.g.kit_ca16_signin_choice, 'silent');
        await p.until(85);
        assert.equal(p.g.kit_ca16_done, true);
    });

    run('reload after an unanswered close keeps the clock running', {}, async (p) => {
        await p.until(30);
        await p.open();
        await p.close();
        await p.until(50);
        await p.reload();
        await p.until(100);
        assert.equal(p.g.kit_ca16_signin_choice, 'silent');
        await p.until(108);
        assert.equal(p.g.kit_ca16_done, true);
    });

    run('backstop: a lost done still ends at 300 s, and the answer is left as given', {}, async (p) => {
        await p.until(30);
        await p.open();
        await p.choose(0);
        p.dropPending();                 // lose the delayed done mapping
        await p.until(299);
        assert.notEqual(p.g.kit_ca16_done, true);
        await p.until(302);
        assert.equal(p.g.kit_ca16_done, true);
        assert.equal(p.g.kit_ca16_signin_choice, 'desk');
    });

    run('backstop: does not fire under a chat open and waiting across 300 s', {}, async (p) => {
        await p.until(100);
        await p.open();
        await p.until(330);
        assert.notEqual(p.g.kit_ca16_done, true);
        assert.equal(p.choices(), 3);
    });

    run('first "[Say nothing]" records nothing; she checks and all three replies stay', {}, async (p) => {
        await p.until(30);
        await p.open();
        await p.pick(2);
        assert.match(p.said(), /Is that a no\?/);
        assert.equal(p.g.kit_ca16_signin_choice, 'asked');
        assert.equal(p.choices(), 3);
        await p.choose(0);
        assert.equal(p.g.kit_ca16_signin_choice, 'desk');
    });

    run('second "[Say nothing]" records silent', {}, async (p) => {
        await p.until(30);
        await p.open();
        await p.pick(2);
        await p.choose(2);
        assert.equal(p.g.kit_ca16_signin_choice, 'silent');
    });

    run('reload at "Is that a no?" behaves like mid-question', {}, async (p) => {
        await p.until(30);
        await p.open();
        await p.pick(2);
        await p.until(40);
        await p.reload();
        assert.equal(p.g.kit_ca16_signin_choice, '');
        await p.until(87);
        assert.equal(p.g.kit_ca16_signin_choice, 'silent');
    });

    run('reload between the answer and done still ends', {}, async (p) => {
        await p.until(30);
        await p.open();
        await p.choose(0);
        await p.until(32);
        await p.reload();
        assert.equal(p.g.kit_ca16_done, true);
        assert.equal(p.status(), 'completed');
    });
}
