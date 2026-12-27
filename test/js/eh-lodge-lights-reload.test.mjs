// eh_lodge, T5 "lights fail": a reload at every moment of the blackout says exactly one true thing, and the rooms and
// the phone light agree with it. Runs the REAL scenario timer dispatcher on the rendered lodge's lights timers (the
// town's fix carries the "still out" resumeNote) and its t_tide_lights_back trigger, behind a Mission Brief.
// Moments: just after the lights fail, a fix close or due under the brief, overdue at the reload (the timer ran out
// in the last session), the player's own fix, a blackout the server wrote while the page was away, and the finale.
// Run with: node test/js/eh-lodge-lights-reload.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const dir = mkdtempSync(join(tmpdir(), 'eh-lodge-lights-reload-'));
const copy = (from, to, swaps = []) => {
    let src = readFileSync(join(js, from), 'utf8');
    for (const [a, b] of swaps) src = src.replace(a, b);
    writeFileSync(join(dir, to), src);
};
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('utils/global-condition.js', 'global-condition.mjs', [["'./parse-literal.js'", "'./parse-literal.mjs'"]]);
copy('utils/conditional-text.js', 'conditional-text.mjs', [["'./parse-literal.js'", "'./parse-literal.mjs'"]]);
const { evaluateActionCondition } = await import(pathToFileURL(join(dir, 'global-condition.mjs')).href);
const { evaluateGlobalCondition } = await import(pathToFileURL(join(dir, 'conditional-text.mjs')).href);

const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 27 });
assert.equal(r.status, 0, 'the lodge renders');
const SC = JSON.parse(r.stdout);
const ROOMS = SC.rooms;
const LIGHT_TIMERS = SC.timers.filter((t) => /^tide_lights_/.test(t.id));
const BACK = SC.triggers.find((t) => t.id === 't_tide_lights_back');
const DIM_ROOMS = ['lodge_foyer', 'lodge_hall', 'lodge_bar', 'lodge_library', 'lodge_office', 'lodge_cloakroom'];
const STILL_OUT = 'The lights are still out.';
const TOWN = 'Someone from the town has fixed the fuse. The lights are back.';
const DARK = { tide_lights_due: true, tide_lights_warned: true, tide_lights_dip2: true, tide_lights_cost: true };

const makeEmitter = () => {
    const subs = new Map();
    return {
        on(ev, fn) { if (!subs.has(ev)) subs.set(ev, new Set()); subs.get(ev).add(fn); },
        off(ev, fn) { subs.get(ev)?.delete(fn); },
        emit(ev, payload) { for (const fn of [...(subs.get(ev) || [])]) fn(payload); }
    };
};
globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: makeEmitter(), isVmContextActive: () => false };
globalThis.__said = [];
const applyUrl = dataUrl('export function applyActions(actions) { for (const a of actions) if (a.type === "hint") globalThis.__said.push(a.message); return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));
const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };

// A reload with the lodge's globals and the last save's running time for the town's fix (undefined: none saved).
// The brief is up at load; the trigger t_tide_lights_back runs as triggers do, on its global's change event.
function reloadAt(globals, ranMs) {
    window.gameState.globalVariables = { ...SC.globalVariables, ...globals };
    window.eventDispatcher = makeEmitter();
    window.missionBriefPending = true;
    globalThis.__said = [];
    window.eventDispatcher.on(BACK.on, (p) => {
        if (BACK.where && p.value !== BACK.where.value) return;
        if (BACK.condition && evaluateActionCondition(BACK.condition, window.gameState.globalVariables) !== true) return;
        for (const a of BACK.actions) if (a.type === 'hint') globalThis.__said.push(a.message);
    });
    const started = ranMs === undefined ? {} : { tide_lights_back_t: ranMs };
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: LIGHT_TIMERS },
        { saved: { elapsedMs: 900000, fired: ['tide_lights_warning_t', 'tide_lights_warning_2_t'], cancelled: [], started } }));
    const t0 = Date.now();
    return {
        d, t0,
        tick: (ms) => quiet(() => d.update(t0 + ms)),
        closeBrief(ms) { window.missionBriefPending = false; this.tick(ms); },
        said: () => [...globalThis.__said]
    };
}
// lighting.js resolveRoomLighting: the block with the first holding variant merged over it. The same answer for a
// room already loaded (resolveRoomVariant re-checks every 250 ms) and one entered later (resolved as it is built).
const resolve = (id, g) => {
    const { variants = [], ...base } = ROOMS[id].lighting;
    const v = variants.find((x) => evaluateGlobalCondition(x.condition, g));
    return v ? { ...base, ...v } : base;
};
// Every ground-floor room in the blackout, with the phone light free (dark, no playerLantern); or none.
function lights() {
    const g = window.gameState.globalVariables;
    const dark = DIM_ROOMS.filter((id) => resolve(id, g).mode === 'dark' && /tide_lights_cost/.test(ROOMS[id].lighting.variants[0].condition));
    const phone = DIM_ROOMS.filter((id) => { const c = resolve(id, g); return c.mode === 'dark' && !c.playerLantern; });
    return { dark: dark.length, phone: phone.length };
}
const ALL_DARK = { dark: DIM_ROOMS.length, phone: DIM_ROOMS.length };
const NONE_DARK = { dark: 0, phone: 0 };

test('no game_loaded row says the lights are out any more: the town fix timer is the only source', () => {
    const rows = Object.values(ROOMS).flatMap((x) => x.npcs || []).flatMap((n) => n.eventMappings || []);
    assert.deepEqual(rows.filter((m) => m.eventPattern === 'game_loaded' && /tide_lights/.test(m.condition || '')), []);
    const t = LIGHT_TIMERS.find((x) => x.id === 'tide_lights_back_t');
    assert.deepEqual(t.resumeNote.actions.map((a) => a.message), [STILL_OUT]);
    assert.ok(t.resumeNote.minRemainingMs >= 15000, 'room for the note to be read before the fix');
});

test('just after the lights fail: "still out" once, dark rooms and the phone light; the town fix later, lit', () => {
    const s = reloadAt(DARK, 4000);
    s.tick(500);
    assert.deepEqual(s.said(), [], 'nothing under the brief');
    s.closeBrief(8000);
    assert.deepEqual(s.said(), [STILL_OUT]);
    assert.deepEqual(lights(), ALL_DARK);
    s.tick(60000);
    assert.deepEqual(s.said(), [STILL_OUT], 'said once');
    s.tick(176500);
    assert.deepEqual(s.said(), [STILL_OUT, TOWN], 'the fix when it is due');
    assert.deepEqual(lights(), NONE_DARK);
});

test('the town fix due seconds after the reload: only the fix is announced', () => {
    const s = reloadAt(DARK, 172000);
    s.closeBrief(1000);
    assert.deepEqual(s.said(), [], 'no "still out" 7 s before the fix');
    assert.deepEqual(lights(), ALL_DARK, 'still dark until it comes');
    s.tick(8500);
    assert.deepEqual(s.said(), [TOWN]);
    assert.deepEqual(lights(), NONE_DARK);
});

test('the fix came due while the brief was up: the fix alone, at the close, and the rooms lit', () => {
    const s = reloadAt(DARK, 150000);
    s.tick(10000);
    s.tick(40000);
    s.closeBrief(45000);
    assert.deepEqual(s.said(), [TOWN]);
    assert.deepEqual(lights(), NONE_DARK);
});

test('overdue at the reload (the tester\'s case): "fixed" alone once the brief closes, never beside "still out"', () => {
    const s = reloadAt(DARK, 185000);
    s.tick(2000);
    assert.deepEqual(s.said(), [], 'held behind the brief');
    s.closeBrief(6000);
    assert.deepEqual(s.said(), [TOWN]);
    assert.deepEqual(lights(), NONE_DARK);
    s.tick(20000);
    assert.deepEqual(s.said(), [TOWN]);
});

test('after the town fix or the player\'s own fix: nothing said, the rooms lit, no phone light', () => {
    for (const extra of [{ tide_lights_back: true }, { tide_lights_reset: true }]) {
        const s = reloadAt({ ...DARK, ...extra }, 90000);
        s.closeBrief(1000);
        s.tick(200000);
        assert.deepEqual(s.said(), [], Object.keys(extra)[0]);
        assert.deepEqual(lights(), NONE_DARK, Object.keys(extra)[0]);
    }
    // the fix before the blackout (saved): no blackout at all
    const s = reloadAt({ tide_lights_due: true, tide_lights_warned: true, tide_lights_saved: true }, undefined);
    s.closeBrief(1000);
    s.tick(200000);
    assert.deepEqual(s.said(), []);
    assert.deepEqual(lights(), NONE_DARK);
});

test('a blackout the server wrote while the page was away (no saved start): "still out", then the fix 3 minutes on', () => {
    const s = reloadAt(DARK, undefined);
    s.closeBrief(1000);
    assert.deepEqual(s.said(), [STILL_OUT]);
    assert.deepEqual(lights(), ALL_DARK);
    s.tick(181000);
    assert.deepEqual(s.said(), [STILL_OUT, TOWN]);
    assert.deepEqual(lights(), NONE_DARK);
});

test('the finale: no "still out" (as before), and the lights still come back on time', () => {
    const s = reloadAt({ ...DARK, pq_finale: true }, 4000);
    s.closeBrief(1000);
    assert.deepEqual(s.said(), []);
    assert.deepEqual(lights(), ALL_DARK);
    s.tick(177000);
    assert.deepEqual(lights(), NONE_DARK);
});
