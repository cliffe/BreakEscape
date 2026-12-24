// m10 core scene: a close with X during Tesseract's arrival, or on HaX's first flag-4 line,
// never sends the player back to the finished terminal, and Seattle's count (flag4_heard)
// starts once. The purge reach: tess_reaching (which starts both purge timers) is set only
// after HaX says she is on the purge controls.
// X is modelled as the engine does it: the line on screen is the last Continue(); nothing
// after it runs. The next talk opens core_router (the flag-4 mapping's targetKnot). A reload
// is a fresh story that keeps the globals and loses the file-locals (tess_ prefix).
// Run with: node test/js/m10-core-close-early.test.mjs
// M10_TESS_JSON=<path> runs the same tests against another compiled m10_tesseract.json.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const read = (p) => readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
const TESS = read(process.env.M10_TESS_JSON || join(root, 'scenarios/m10_full_disclosure/ink/m10_tesseract.json'));
const SIX = read(join(root, 'scenarios/m10_full_disclosure/ink/m10_six_oclock.json'));
const ERB = read(join(root, 'scenarios/m10_full_disclosure/scenario.json.erb'));

const HAX_BOX = /^agent_0x99: I'm on his box\./;
const HAX_VAULT = /^agent_0x99: Our vault's line is open from here/;
const ARMED = /^Narrator: He turns a small key beside the cover\. The readout above it changes to ARMED\.$/;
const REST = /^Dr Adrian Tesseract: The rest go at six, whatever we say\./;
const TRACE = /^Dr Adrian Tesseract: Zero Day traced you at that console\./;
// Lines that send the player back to a terminal already finished.
const BACK_TO_BOX = /Get on his box|When you've finished on my terminal|Finish on the core host terminal|Finish on my box|isn't done\. Go back/;

// Every optional arrival line on, so X can land on each one.
const BEFORE_F4 = {
    flag1_submitted: true, flag2_submitted: true, flag3_submitted: true, flag4_submitted: false,
    zd_counter_trace: true, m06_assets_seized: true, m04_voltage_captured: true,
};

function story(json, vars = {}) {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    return s;
}
/** Counts every change of flag4_heard to true (the clock's start). */
function watchF4(s, box) {
    s.ObserveVariable('flag4_heard', (_n, v) => { if (v === true) box.n += 1; });
}
function drain(s) {
    const lines = [], tags = [];
    while (s.canContinue) {
        lines.push(s.Continue().trim());
        tags.push(...(s.currentTags || []));
    }
    return { lines, tags };
}
/** Show `n` lines, then close with X on the last one. */
function showThenX(s, n) {
    const lines = [];
    for (let i = 0; i < n && s.canContinue; i += 1) lines.push(s.Continue().trim());
    return lines;
}
function take(s, re) {
    const i = s.currentChoices.findIndex((c) => re.test(c.text));
    assert.ok(i >= 0, `${re} not offered: ${s.currentChoices.map((c) => c.text).join(' | ')}`);
    s.ChooseChoiceIndex(i);
}
/** A reload: globals survive, the file-locals do not. */
function reload(s) {
    const vars = {};
    for (const name of s.variablesState._globalVariables.keys()) {
        if (!name.startsWith('tess_')) vars[name] = s.variablesState[name];
    }
    return story(TESS, vars);
}
function arrivalLineCount() {
    const s = story(TESS, BEFORE_F4);
    s.ChoosePathString('core_router');
    return drain(s).lines.length;
}

/** After flag 4 the chat opens on core_router: HaX's scene, once, never the terminal again. */
function assertFlag4Scene(s, box, seen, reloaded = false) {
    s.variablesState.flag4_submitted = true;
    s.ChoosePathString('core_router');
    const out = drain(s).lines;
    const all = seen.concat(out);
    assert.ok(out.some((l) => HAX_BOX.test(l)), `HaX's flag-4 scene follows: ${out.join(' / ')}`);
    assert.ok(!out.some((l) => BACK_TO_BOX.test(l)), `never sent back to the finished terminal: ${out.join(' / ')}`);
    assert.ok(!out.some((l) => /When you've finished on my terminal/.test(l)));
    assert.equal(s.variablesState.core_greeted, true);
    assert.equal(s.variablesState.release_armed, true);
    assert.equal(s.variablesState.flag4_heard, true);
    assert.ok(all.some((l) => ARMED.test(l)), 'the key turning to ARMED is seen');
    assert.ok(all.some((l) => REST.test(l)), '"The rest go at six" is seen');
    assert.ok(all.some((l) => TRACE.test(l)), 'the Zero Day trace is seen');
    // A reload loses the file-local trace guard, so only that line may come back after one.
    for (const re of reloaded ? [ARMED, REST] : [ARMED, REST, TRACE]) {
        // ARMED replays when the close came between it and "The rest go at six": that line is still owed.
        const owed = seen.some((l) => ARMED.test(l)) && !seen.some((l) => REST.test(l));
        const max = re === ARMED && owed ? 2 : 1;
        const n = all.filter((l) => re.test(l)).length;
        assert.ok(n <= max, `${re} said ${n} times`);
    }
    // The next talk goes on to his case; HaX's scene is not played again.
    s.ChoosePathString('core_router');
    const next = drain(s).lines;
    assert.ok(!next.some((l) => HAX_BOX.test(l)), 'HaX\'s flag-4 lines are said once');
    assert.equal(box.n, 1, 'flag4_heard turns true once');
}

const N = arrivalLineCount();

test('the arrival has the lines this file expects (trace, ARMED, rest, HaX)', () => {
    const s = story(TESS, BEFORE_F4);
    s.ChoosePathString('core_router');
    const { lines } = drain(s);
    assert.ok(N >= 8, `arrival lines: ${N}`);
    for (const re of [TRACE, ARMED, REST]) assert.ok(lines.some((l) => re.test(l)), String(re));
});

for (let n = 1; n <= N; n += 1) {
    test(`X on arrival line ${n} of ${N}, then flag 4: HaX's scene, never the terminal`, () => {
        const s = story(TESS, BEFORE_F4);
        const box = { n: 0 };
        watchF4(s, box);
        s.ChoosePathString('core_router');
        const seen = showThenX(s, n);
        assertFlag4Scene(s, box, seen);
    });
    test(`X on arrival line ${n} of ${N}, a reload, then flag 4: the same`, () => {
        const a = story(TESS, BEFORE_F4);
        a.ChoosePathString('core_router');
        const seen = showThenX(a, n);
        const s = reload(a);
        const box = { n: 0 };
        watchF4(s, box);
        assertFlag4Scene(s, box, seen, true);
    });
}

test('X on "The rest go at six", a walk-up that resumes there, then flag 4: nothing is said twice', () => {
    const s = story(TESS, BEFORE_F4);
    const box = { n: 0 };
    watchF4(s, box);
    s.ChoosePathString('core_router');
    const seen = [];
    while (s.canContinue && !REST.test(seen[seen.length - 1] || '')) seen.push(s.Continue().trim());
    assert.equal(s.variablesState.release_armed, true, 'kept by a close on this line');
    const resumed = drain(s).lines; // a walk-up picks the story up where it stopped
    assert.ok(resumed.length > 0);
    assertFlag4Scene(s, box, seen.concat(resumed));
});

test('no X: the arrival to its menu, to the terminal, then flag 4: HaX\'s scene once', () => {
    const s = story(TESS, BEFORE_F4);
    const box = { n: 0 };
    watchF4(s, box);
    s.ChoosePathString('core_router');
    const seen = drain(s).lines;
    take(s, /^\(Go to his terminal\.\)$/);
    drain(s);
    assertFlag4Scene(s, box, seen);
});

test('X on HaX\'s first flag-4 line: the clock has started, and the next talk goes on to his case', () => {
    const s = story(TESS, { ...BEFORE_F4, flag4_submitted: true, core_greeted: true, release_armed: true });
    const box = { n: 0 };
    watchF4(s, box);
    s.ChoosePathString('core_router');
    const seen = showThenX(s, 1);
    assert.match(seen[0], HAX_BOX);
    assert.equal(s.variablesState.flag4_heard, true, 'flag4_heard is set before her first line');
    assert.equal(box.n, 1);
    s.ChoosePathString('core_router');
    const out = drain(s).lines;
    assert.ok(!out.some((l) => HAX_BOX.test(l)), 'HaX\'s scene is not replayed');
    assert.ok(!out.some((l) => BACK_TO_BOX.test(l)));
    assert.ok(out.some((l) => /^Dr Adrian Tesseract: All four\. Good\./.test(l)), `his case starts: ${out.join(' / ')}`);
    assert.equal(box.n, 1, 'flag4_heard turns true once');
});

test('X on HaX\'s first flag-4 line, then a reload: the same', () => {
    const a = story(TESS, { ...BEFORE_F4, flag4_submitted: true, core_greeted: true, release_armed: true });
    a.ChoosePathString('core_router');
    showThenX(a, 1);
    const s = reload(a);
    assert.equal(s.variablesState.flag4_heard, true);
    s.ChoosePathString('core_router');
    const out = drain(s).lines;
    assert.ok(!out.some((l) => HAX_BOX.test(l)));
    assert.ok(out.some((l) => /^Dr Adrian Tesseract: All four\. Good\./.test(l)));
});

// ---- The purge reach ----
// Every earlier router step done, so a reopen through core_router reaches his_end.
const SEATED_LIVE = {
    exchange_1: 'miss', exchange_2: 'miss', exchange_3: 'miss',
    core_greeted: true, flag1_submitted: true, flag2_submitted: true, flag3_submitted: true,
    flag4_submitted: true, flag4_heard: true, case_heard: true, release_armed: true,
    console_choice: 'stopped', database_outcome: 'secured',
};
function toReach(vars = SEATED_LIVE) {
    const s = story(TESS, vars);
    s.ChoosePathString('his_end');
    drain(s);
    take(s, /^You're under arrest\.$/);
    return s;
}
const SECOND_KEY = /^Narrator: His hand goes under the console to a second key\./;
const HAX_PURGE = /^agent_0x99: I'm on the purge controls\./;
const TEN = /^Dr Adrian Tesseract: You have ten seconds\.$/;
const LIVE_HOLD = 'Hold fire. (Give HaX time to cut the purge.)';

test('reach: second key, then HaX, then tess_reaching, then "You have ten seconds."', () => {
    const s = toReach();
    const order = [];
    while (s.canContinue) {
        const line = s.Continue().trim();
        order.push(line);
        if (SECOND_KEY.test(line) || HAX_PURGE.test(line)) {
            assert.equal(s.variablesState.tess_reaching, false, `no timer yet on: ${line}`);
        }
        if (TEN.test(line)) assert.equal(s.variablesState.tess_reaching, true);
    }
    assert.ok(SECOND_KEY.test(order[0]) && HAX_PURGE.test(order[1]) && TEN.test(order[2]), order.join(' / '));
    assert.deepEqual(s.currentChoices.map((c) => c.text), ['Fire.', LIVE_HOLD]);
});

test('both purge timers start on tess_reaching (so HaX\'s 5 s cut follows her line)', () => {
    const block = (id) => ERB.match(new RegExp(`"id": "${id}"[\\s\\S]*?\\}`))[0];
    assert.match(block('purge_reach'), /"startOnGlobal": "tess_reaching"/);
    assert.match(block('purge_disarm'), /"startOnGlobal": "tess_reaching"/);
});

test('reach: after HaX\'s cut the line is hers, and the hold label is plain', () => {
    const s = toReach();
    drain(s);
    s.variablesState.purge_disarmed = true;
    s.ChoosePathString('reach_purge_off');
    const out = drain(s).lines;
    assert.deepEqual(out, ["agent_0x99: I've cut the purge. He can't hurt anyone now. Take him in."]);
    assert.deepEqual(s.currentChoices.map((c) => c.text), ['Fire.', 'Hold fire.']);
});

test('reach endings: hold live is arrest with HaX\'s cut; fire live is lethal', () => {
    let s = toReach();
    drain(s);
    take(s, /^Hold fire\. \(Give HaX/);
    let out = drain(s);
    assert.equal(s.variablesState.ending, 'arrest');
    assert.equal(s.variablesState.fire_held, true);
    assert.ok(out.lines.includes("agent_0x99: I've cut the purge. He can't seal the room."));
    assert.ok(out.tags.includes('exit_conversation'));
    s = toReach();
    drain(s);
    take(s, /^Fire\.$/);
    drain(s);
    assert.equal(s.variablesState.ending, 'lethal');
});

test('reach endings: after the cut, hold is arrest; fire is executed', () => {
    let s = toReach();
    drain(s);
    s.variablesState.purge_disarmed = true;
    s.ChoosePathString('reach_purge_off');
    drain(s);
    take(s, /^Hold fire\.$/);
    drain(s);
    assert.equal(s.variablesState.ending, 'arrest');
    assert.equal(s.variablesState.fire_held, true);
    s = toReach();
    drain(s);
    s.variablesState.purge_disarmed = true;
    s.ChoosePathString('reach_purge_off');
    drain(s);
    take(s, /^Fire\.$/);
    drain(s);
    assert.equal(s.variablesState.ending, 'executed');
});

test('reach: the live label picked just after the cut lands still gives the after-cut arrest', () => {
    const s = toReach();
    drain(s);
    s.variablesState.purge_disarmed = true; // the timer fires while the menu is up
    take(s, /^Hold fire\. \(Give HaX/);
    const out = drain(s).lines;
    assert.equal(s.variablesState.ending, 'arrest');
    assert.ok(!out.some((l) => /I've cut the purge\./.test(l)), 'no second "cut" line');
});

test('reach: X on the second-key or HaX line, then a talk: his_end\'s menu, then the whole reach again', () => {
    for (const n of [1, 2]) {
        const s = toReach();
        showThenX(s, n);
        assert.equal(s.variablesState.tess_reaching, false);
        s.ChoosePathString('core_router');
        drain(s);
        take(s, /^You're under arrest\.$/);
        const out = drain(s).lines;
        assert.ok(SECOND_KEY.test(out[0]) && HAX_PURGE.test(out[1]) && TEN.test(out[2]), out.join(' / '));
    }
});

test('reach: X on "You have ten seconds.", then a talk: "Ten seconds, Agent. Decide." and the choices', () => {
    const s = toReach();
    showThenX(s, 3);
    assert.equal(s.variablesState.tess_reaching, true);
    s.ChoosePathString('core_router');
    const out = drain(s).lines;
    assert.deepEqual(out, ['Dr Adrian Tesseract: Ten seconds, Agent. Decide.']);
    assert.deepEqual(s.currentChoices.map((c) => c.text), ['Fire.', LIVE_HOLD]);
});

// ---- The six o'clock scene and the ending check ----
const HELD_LINE = 'Director Magnus Netherton: You held fire with his hand on a live purge key. That goes in my report, and it counts for you.';
function numbersCost(vars) {
    const s = story(SIX, { ending: 'arrest', tess_reaching: true, ...vars });
    s.ChoosePathString('numbers_cost');
    return drain(s).lines;
}

test('six o\'clock: Netherton remembers a hold of fire only while the purge was live', () => {
    assert.ok(numbersCost({ fire_held: true, purge_disarmed: false }).includes(HELD_LINE));
    assert.ok(!numbersCost({ fire_held: true, purge_disarmed: true }).includes(HELD_LINE));
    assert.ok(!numbersCost({ fire_held: false, purge_disarmed: false }).includes(HELD_LINE));
});

test('use_the_console is off the ending check', () => {
    const line = ERB.split('\n').find((l) => /"taskId": "use_the_console"/.test(l));
    assert.ok(line, 'the task');
    assert.match(line, /"endingCheck": false/);
});
