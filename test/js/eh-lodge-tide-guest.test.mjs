// eh_lodge, the missing guest (Mrs Tregear): warned, handled, pushed, let go, ignored, hurt and carried in, the finale,
// and a reload in each state. The lodge is rendered in memory; its mappings that read the guest are replayed here
// (setGlobal, setVisible, walkIn, walkOut, lose_ally, delayed rows), its two guest timers (and the early Deep One's
// scene timer, which waits for her) run on the real ScenarioTimerDispatcher, and her ink is played with the game's ink runtime. The server's writes (due, cost) are made
// by the test. Failure messages name ids only.
// Run with: node test/js/eh-lodge-tide-guest.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { holds, root } from './helpers/mapping-sim.mjs';

const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');

const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 27 });
assert.equal(r.status, 0, 'the lodge renders');
const sc = JSON.parse(r.stdout);

let listeners = {};
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: {
        on: (ev, f) => { (listeners[ev] ||= []).push(f); },
        off() {},
        emit: (ev, d) => (listeners[ev] || []).forEach((f) => f(d))
    },
    playerInFight: () => false
};
['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
await import(join(js, 'utils/global-condition.js'));
const { ScenarioTimerDispatcher } = await import(dataUrl(read('ui/scenario-timer-dispatcher.js')
    .split("'../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions() { return []; }')}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(read('utils/parse-literal.js'))}'`)));

const TERRACE = 'tide_guest_tregear';
const IN = 'tide_guest_tregear_in';
const HURT = 'tide_guest_tregear_hurt';
const BAR = [IN, HURT, 'tide_guest_townsman_a', 'tide_guest_townsman_b'];
const FINALE = sc.tideEvents.finaleGlobals;
const npcs = new Map();
for (const [room, rm] of Object.entries(sc.rooms)) {
    for (const n of rm.npcs || []) {
        const maps = (n.eventMappings || []).map((m, i) => ({ m, i })).filter(({ m }) => /tide_guest/.test(JSON.stringify(m)));
        if (maps.length) npcs.set(n.id, { room, npc: n, maps });
    }
}
const timersCfg = sc.timers.filter((t) => t.id.startsWith('tide_guest_') || t.id === 'lodge_deep_a_armed_t' || t.id === 'tide_sleeper_beast_t');

const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = readFileSync(join(root, 'scenarios/eh_lodge/ink/tide_guest.json'), 'utf8').replace(/^\uFEFF/, '');

/** A game: what a save keeps (globals, recorded visibility, used onceOnly rows, timers) and one page load on top. */
function game() {
    const globals = structuredClone(sc.globalVariables);
    const vis = new Map();
    const used = new Set();
    const loaded = new Set(); // rooms whose NPC mappings listen; the start room always does
    const log = { walkIns: {}, barks: 0, texts: 0, warnings: 0 }; // texts: every handler text but the warning
    let timers = null;
    let pending = [];
    let leaving = false;

    const shown = (id) => vis.get(id) ?? npcs.get(id)?.npc.behavior?.initiallyHidden !== true;
    function check(where) {
        const her = [TERRACE, IN, HURT].filter(shown);
        assert.ok(her.length <= 1, `two of her visible after ${where}: ${her.join(', ')}`);
    }
    function set(key, value) {
        const oldValue = globals[key];
        if (oldValue === value) return;
        globals[key] = value;
        window.eventDispatcher.emit(`global_variable_changed:${key}`, { name: key, value, oldValue });
        fire(`global_variable_changed:${key}`, { name: key, value, oldValue });
    }
    function apply(id, m) {
        if (m.sendTimedMessage) log[m.sendTimedMessage.message.startsWith('Urgent:') ? 'warnings' : 'texts']++;
        if (m.bark) log.barks++;
        for (const [k, v] of Object.entries(m.setGlobal || {})) set(k, v);
        if (m.setVisible !== undefined) vis.set(id, m.setVisible);
        if (m.walkIn && !shown(id)) { vis.set(id, true); log.walkIns[id] = (log.walkIns[id] || 0) + 1; }
        if (m.walkOut && shown(id)) leaving = true;
        for (const a of m.actions || []) {
            assert.equal(a.type, 'lose_ally', `${id}: unhandled action ${a.type}`);
            vis.set(a.npc, false); // apply-actions.js: walked out if loaded, else recorded hidden
        }
    }
    function fire(pattern, data = {}) {
        for (const [id, { room, maps }] of npcs) {
            if (room !== sc.startRoom && !loaded.has(room)) continue;
            for (const { m, i } of maps) {
                const key = `${id}#${i}`;
                if (m.eventPattern !== pattern || used.has(key) || !holds(m.condition, { data, globals })) continue;
                if (m.onceOnly) used.add(key);
                if (m.delayMs) pending.push({ id, m, data }); else apply(id, m);
            }
        }
    }
    function load() {
        const saved = timers ? timers.exportState() : undefined;
        listeners = {};
        loaded.clear();
        pending = [];
        leaving = false;
        window.gameState.globalVariables = globals;
        timers = new ScenarioTimerDispatcher(structuredClone({ timers: timersCfg }), { saved });
        timers._executeSetGlobal = (u) => Object.entries(u).forEach(([k, v]) => set(k, v));
        timers._runActions = (t) => {
            for (const a of t.actions || []) if (a.type === 'set_global') set(a.key, a.value);
            return [];
        };
    }
    const g = {
        globals, log, shown,
        set(k, v) { set(k, v); check(`set ${k}`); },
        enter(room) { loaded.add(room); fire(`room_entered:${room}`); check(`entering ${room}`); },
        reload() { load(); fire('game_loaded'); check('a reload'); },
        /** An open talk closes and short delays are up: delayed rows re-check their condition and fire. */
        closeTalk() { for (const p of pending.splice(0)) if (holds(p.m.condition, { data: p.data, globals })) apply(p.id, p.m); check('the talk closing'); },
        /** Her walk off the terrace ends (npc-walk.js hideAndHome). */
        endWalk() {
            if (!leaving) return;
            leaving = false;
            vis.set(TERRACE, false);
            fire(`npc_left:${TERRACE}`, { npcId: TERRACE });
            check('her walk ending');
        },
        walking: () => leaving,
        wait(ms) { timers.update(Date.now() + ms); this.closeTalk(); },
        /** Where she and the townsmen are. */
        seen: () => [TERRACE, ...BAR].filter(shown)
    };
    load();
    return g;
}

/** Dealt, warned, and (by default) the player out on the terrace with her. */
function warned({ terrace = true } = {}) {
    const g = game();
    g.enter('lodge_bar');
    g.set('tide_guest_due', true);
    g.wait(2000);
    assert.equal(g.globals.tide_guest_warned, true, 'tide_guest_warn_t');
    if (terrace) g.enter('lodge_terrace');
    return g;
}

/** Her ink, with the scenario globals synced in and its tags written back. */
function talk(g) {
    const story = new Story(compiled);
    const sync = () => { for (const k of ['tide_guest_safe', 'tide_guest_left', 'tide_guest_cost']) story.variablesState[k] = g.globals[k]; };
    const run = () => {
        const lines = []; const tags = [];
        while (story.canContinue) {
            const l = story.Continue().trim();
            if (l) lines.push(l);
            tags.push(...story.currentTags.map((t) => t.trim()));
        }
        for (const t of tags) {
            const m = t.match(/^set_global:(\w+):true$/);
            if (m) g.set(m[1], true);
        }
        return { lines, tags, choices: story.currentChoices.map((c) => c.text) };
    };
    sync();
    story.ChoosePathString('start');
    const first = run();
    return {
        first,
        sync,
        pick(start) {
            sync();
            const i = story.currentChoices.findIndex((c) => c.text.startsWith(start));
            assert.ok(i >= 0, `no choice "${start}" in ${story.currentChoices.map((c) => c.text).join(' | ')}`);
            story.ChooseChoiceIndex(i);
            return run();
        }
    };
}
const ask = (t) => { t.pick('Why would a boatman'); t.pick("If her boat's"); };
// Gets the named choice on offer: the trap needs both questions first.
const ready = (t, next) => { if (next === 'Alone, in a rush') ask(t); };
const talkDown = (t) => { ask(t); return t.pick('Alone, in a rush'); };
const REFUSAL = /^Mrs Tregear: I can't stop\./;
const LATE = /^Mrs Tregear: There's the boathouse bell\..*late/;

/** Server charges (or she is let go and it charges at once), then the carry delay passes with the bar loaded. */
function carried(g) {
    g.set('tide_guest_cost', true);
    g.closeTalk();
    g.endWalk();
    g.wait(400000);
    assert.equal(g.globals.tide_guest_carried, true, 'tide_guest_carry_t');
}

test('warned: she is on the terrace only, the barman barks once, and a reload keeps her there', () => {
    const g = warned({ terrace: false });
    assert.deepEqual([g.seen(), g.log.barks], [[], 1]);
    g.enter('lodge_terrace');
    assert.deepEqual(g.seen(), [TERRACE]);
    g.reload();
    g.enter('lodge_bar');
    g.enter('lodge_terrace');
    g.wait(2000);
    assert.deepEqual([g.seen(), g.log.barks, g.log.texts, g.log.warnings], [[TERRACE], 1, 0, 1], 'one toast, one handler warning');
});

test('handled: the trap choice needs both questions; she walks in, and only the bar copy shows', () => {
    const g = warned();
    const t = talk(g);
    assert.ok(!t.first.choices.some((c) => c.startsWith('Alone')), 'no trap choice unasked');
    const end = talkDown(t);
    assert.ok(end.tags.includes('complete_task:tide_guest_fixed'), 'the hidden task completes');
    assert.deepEqual([g.globals.tide_guest_safe, g.seen()], [true, [TERRACE]]);
    g.closeTalk();
    g.enter('lodge_bar');
    assert.deepEqual([g.walking(), g.shown(IN)], [true, false], 'no bar copy while she is still walking');
    g.endWalk();
    g.closeTalk();
    assert.deepEqual([g.seen(), g.globals.tide_guest_indoors, g.log.walkIns[IN], g.log.texts], [[IN], true, 1, 1]);
    g.wait(400000);
    assert.deepEqual([g.globals.tide_guest_carried, g.seen()], [false, [IN]], 'nobody is carried in');
});

test('handled, then reloaded before she moves or mid-walk: one step hides the terrace copy, one bar copy, once', () => {
    for (const midWalk of [false, true]) {
        const g = warned();
        talkDown(talk(g));
        if (midWalk) g.closeTalk();
        g.reload();
        assert.deepEqual([g.shown(TERRACE), g.globals.tide_guest_indoors], [false, true], `hidden at game_loaded, mid-walk ${midWalk}`);
        for (let i = 0; i < 2; i++) {
            g.enter('lodge_bar');
            g.enter('lodge_terrace');
            g.closeTalk();
            assert.deepEqual([g.seen(), g.walking(), g.log.walkIns[IN], g.log.texts], [[IN], false, 1, 1], `reload ${i + 1}, mid-walk ${midWalk}`);
            g.reload();
        }
    }
});

test('pushed the wrong way, then handled: a refusal sets nothing and the choices come back', () => {
    const g = warned();
    const t = talk(g);
    const pushed = t.pick("Don't be daft");
    assert.deepEqual([pushed.tags.filter((x) => x.startsWith('set_global')), g.seen()], [[], [TERRACE]]);
    g.reload();
    g.enter('lodge_terrace');
    const again = talk(g);
    assert.equal(again.first.choices.length, 6);
    talkDown(again);
    g.closeTalk();
    g.endWalk();
    g.enter('lodge_bar');
    assert.deepEqual([g.seen(), g.globals.tide_guest_safe, g.globals.tide_guest_cost], [[IN], true, false]);
});

test('let go: left (the pool\'s lostTo) is set on that choice, she walks off, and is carried in once', () => {
    assert.equal(sc.tideEvents.pool.find((e) => e.id === 'guest').lostTo, 'tide_guest_left');
    const g = warned();
    const end = talk(g).pick("It's your sister");
    assert.ok(end.tags.includes('set_global:tide_guest_left:true'), 'lostTo at once');
    g.closeTalk();
    g.endWalk();
    assert.deepEqual([g.seen(), g.globals.tide_guest_indoors, g.log.texts], [[], false, 0]);
    assert.match(talk(g).first.lines[0], REFUSAL);
    carried(g);
    assert.deepEqual(g.seen(), BAR.slice(1));
    g.enter('lodge_terrace');
    assert.deepEqual([g.seen(), g.log.texts], [BAR.slice(1), 1]);
});

test('a chat closed at the choices cannot talk her down once she is let go or too late', () => {
    for (const key of ['tide_guest_left', 'tide_guest_cost']) {
        const g = warned();
        const t = talk(g);
        ask(t); // the chat closes here and resumes at the choices
        g.set(key, true);
        g.closeTalk();
        g.endWalk();
        const end = t.pick('Alone, in a rush');
        assert.match(end.lines.at(-1), key === 'tide_guest_cost' ? LATE : REFUSAL, key);
        assert.deepEqual([end.tags, end.choices, g.globals.tide_guest_safe], [[], [], false], key);
    }
});

test('time runs out mid-chat: whatever is said next, she says she is late, and nothing more is set', () => {
    for (const next of ['Who brought', 'Why would a boatman', 'Alone, in a rush', "Don't be daft", "It's your sister"]) {
        const g = warned();
        const t = talk(g);
        ready(t, next);
        g.set('tide_guest_cost', true);
        const end = t.pick(next);
        assert.match(end.lines.at(-1), LATE, next);
        assert.deepEqual([end.tags, end.choices, g.log.texts], [[], [], 1], next);
        assert.match(talk(g).first.lines[0], LATE, `${next}: asked again`);
    }
});

test('ignored: the cost takes her off the terrace; two townsmen carry her in once, across re-entries and reloads', () => {
    const g = warned();
    g.set('tide_guest_cost', true);
    g.closeTalk();
    g.endWalk();
    assert.deepEqual([g.seen(), g.globals.tide_guest_carried], [[], false]);
    g.reload();
    g.enter('lodge_bar');
    g.wait(400000);
    assert.deepEqual(g.seen(), BAR.slice(1));
    for (let i = 0; i < 2; i++) {
        g.reload();
        g.enter('lodge_terrace');
        g.enter('lodge_bar');
        g.closeTalk();
        g.wait(400000);
        assert.deepEqual([g.seen(), g.log.walkIns[HURT], g.log.texts], [BAR.slice(1), 1, 1], `reload ${i + 1}`);
    }
});

test('talked down but still walking in: nothing climbs up until she has left the terrace', () => {
    const g = warned();
    let line = 0;
    window.eventDispatcher.on('global_variable_changed:lodge_deep_a_line', () => line++);
    g.set('tide_sleeper_cost', true);
    g.set('lodge_deep_a_armed', true);
    g.wait(61000);
    talkDown(talk(g));
    g.closeTalk();
    assert.equal(g.walking(), true);
    g.wait(5000);
    assert.deepEqual([g.globals.tide_guest_on_terrace, line, g.globals.tide_sleeper_beast_up === true], [true, 0, false], 'held mid-walk');
    g.endWalk();
    assert.equal(g.globals.tide_guest_on_terrace, false, 'released as she goes');
});

test('her walk never reports an end: the hold on creatures still lifts within half a minute', () => {
    const g = warned();
    talkDown(talk(g));
    g.closeTalk();
    g.wait(31000);
    assert.equal(g.globals.tide_guest_on_terrace, false);
});

test('the urgent warning is marked stale once she is safe, lost, carried in or the finale starts', () => {
    const urgent = [...npcs.values()].flatMap(({ maps }) => maps.map(({ m }) => m))
        .filter((m) => m.sendTimedMessage?.message.startsWith('Urgent:'));
    assert.equal(urgent.length, 1);
    const flag = urgent[0].sendTimedMessage.skipIfGlobal;
    for (const end of ['tide_guest_safe', 'tide_guest_left', 'tide_guest_cost', 'tide_guest_carried', ...FINALE]) {
        for (const reload of [false, true]) {
            const g = warned();
            assert.ok(!g.globals[flag], `still wanted while she is out, ${end}`);
            if (reload) { g.globals[end] = true; g.reload(); } else g.set(end, true); // reload: written while the page was away
            assert.equal(g.globals[flag], true, `${end}, reload ${reload}`);
        }
    }
});

test('the warning waits while the story\'s early Deep One is up on the terrace; she is not there beside it', () => {
    const g = game();
    g.set('tide_sleeper_deep_a_up', true);
    g.set('tide_guest_due', true);
    g.wait(2000);
    g.enter('lodge_terrace');
    assert.deepEqual([g.globals.tide_guest_warned, g.seen(), g.log.barks], [false, [], 0], 'held');
    g.set('tide_sleeper_deep_a_up', false);
    g.wait(2000);
    g.enter('lodge_terrace');
    assert.deepEqual([g.globals.tide_guest_warned, g.seen()], [true, [TERRACE]], 'warned once it is down');
});

test('the warning waits while the sleepwalker\'s lesser creature is up; with both holds, until the last clears', () => {
    for (const reload of [false, true]) {
        const g = game();
        g.set('tide_sleeper_beast_up', true);
        g.set('tide_sleeper_deep_a_up', true);
        g.set('tide_guest_due', true);
        g.wait(2000);
        g.set('tide_sleeper_deep_a_up', false);
        if (reload) g.reload();
        g.wait(2000);
        g.enter('lodge_terrace');
        assert.deepEqual([g.globals.tide_guest_warned, g.seen(), g.log.barks], [false, [], 0], `held, reload ${reload}`);
        g.set('tide_sleeper_beast_up', false);
        g.wait(2000);
        g.enter('lodge_terrace');
        assert.deepEqual([g.globals.tide_guest_warned, g.seen()], [true, [TERRACE]], `warned, reload ${reload}`);
    }
});

test('the lesser creature does not climb up while the guest is on the terrace; it comes once she is gone', () => {
    for (const end of ['tide_guest_safe', 'tide_guest_left', 'tide_guest_cost', 'pq_seal']) {
        for (const reload of [false, true]) {
            const g = warned();
            assert.equal(g.globals.tide_guest_on_terrace, true);
            g.set('tide_sleeper_cost', true);
            if (reload) g.reload();
            g.wait(400000);
            assert.notEqual(g.globals.tide_sleeper_beast_up, true, `held, ${end}, reload ${reload}`);
            if (reload) g.enter('lodge_terrace'); // she can only be talked down with the terrace loaded
            g.set(end, true);
            g.closeTalk();
            g.endWalk();
            g.wait(400000);
            // a finale ends the night, so there it never comes; every other ending lets it up
            assert.equal(g.globals.tide_sleeper_beast_up === true, end !== 'pq_seal', `${end}, reload ${reload}`);
        }
    }
});

test('the carry-in waits while the Deep One is arriving, then comes once it is in', () => {
    const g = warned();
    g.enter('lodge_bar');
    g.set('tide_sleeper_deep_arriving', true);
    g.set('tide_guest_cost', true);
    g.closeTalk();
    g.endWalk();
    g.wait(400000);
    assert.deepEqual([g.globals.tide_guest_carried, g.log.texts], [false, 1], 'the carry-in is held while arriving; the news of the loss is not');
    g.set('tide_sleeper_deep_arriving', false);
    g.wait(400000);
    assert.equal(g.globals.tide_guest_carried, true, 'carried once the hold ends');
});

test('carried while the player is away from the bar: they are there on arrival', () => {
    const g = warned({ terrace: false });
    g.reload(); // the bar has not been entered since
    carried(g);
    assert.deepEqual(g.seen(), []);
    g.enter('lodge_bar');
    g.closeTalk();
    assert.deepEqual(g.seen(), BAR.slice(1));
});

test('seen on the terrace, reloaded, then ignored: no terrace copy is left once she has been carried in', () => {
    const g = warned();
    g.reload();
    g.enter('lodge_bar');
    carried(g);
    assert.deepEqual(g.seen(), BAR.slice(1));
});

test('finale before the warning: no warning, nobody appears', () => {
    for (const f of FINALE) {
        const g = game();
        g.enter('lodge_bar');
        g.set(f, true);
        g.set('tide_guest_due', true);
        g.wait(2000);
        g.enter('lodge_terrace');
        assert.deepEqual([g.globals.tide_guest_warned, g.seen()], [false, []], f);
    }
});

test('finale during: no one is carried in after it, also after a reload', () => {
    for (const f of FINALE) {
        const g = warned();
        g.set('tide_guest_cost', true);
        g.closeTalk();
        g.endWalk();
        g.set(f, true);
        g.reload();
        g.enter('lodge_bar');
        g.wait(400000);
        assert.deepEqual([g.globals.tide_guest_carried, g.seen()], [false, []], f);
    }
});

test('finale after: whoever is in the bar stays, one of her, across a reload', () => {
    for (const handled of [true, false]) {
        const g = warned();
        if (handled) {
            talkDown(talk(g));
            g.closeTalk();
            g.endWalk();
        } else carried(g);
        g.set('pq_finale', true);
        g.reload();
        g.enter('lodge_bar');
        g.enter('lodge_terrace');
        g.closeTalk();
        assert.deepEqual(g.seen(), handled ? [IN] : BAR.slice(1), `handled ${handled}`);
    }
});

test('finale while she is only warned: she is hidden on the next terrace entry and nobody else appears', () => {
    for (const f of FINALE) {
        for (const reload of [false, true]) {
            const g = warned();
            g.set(f, true);
            if (reload) g.reload();
            g.enter('lodge_terrace');
            g.closeTalk();
            g.wait(400000);
            g.enter('lodge_bar');
            assert.deepEqual([g.seen(), g.walking()], [[], false], `${f}, reload ${reload}`);
        }
    }
});

test('her name: Mrs Tregear appears, and no line of the event says Penrose', () => {
    const records = [...npcs.values()].flatMap(({ npc, maps }) => [npc.id.startsWith('tide_guest_') ? npc : null, ...maps.map(({ m }) => m)]);
    const credits = sc.music.events.flatMap((e) => e.credits || []).filter((c) => c.condition?.includes('tide_guest_'));
    const barmanInk = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_barman.ink'), 'utf8')
        .split('\n').filter((l) => /You found Mrs|look on the terrace for her/.test(l));
    assert.equal(barmanInk.length, 2, 'ded_l_barman hub lines');
    for (const [label, text] of [['records', JSON.stringify(records)], ['credits', JSON.stringify(credits)],
        ['tide_guest.ink', compiled], ['ded_l_barman', barmanInk.join('\n')]]) {
        assert.ok(text.includes('Mrs Tregear'), `${label}: the new name`);
        assert.ok(!/penrose/i.test(text), `${label}: the old name`);
    }
});

test('credits: both lists (win and lost) carry both lines, and no state shows the two together', () => {
    const lists = [];
    const visit = (x) => {
        if (Array.isArray(x)) {
            const mine = x.filter((c) => c?.condition?.includes('tide_guest_'));
            if (mine.length) lists.push(mine);
        }
        if (x && typeof x === 'object') Object.values(x).forEach(visit);
    };
    visit(sc.music);
    assert.equal(lists.length, 2);
    for (const mine of lists) {
        assert.equal(mine.length, 2);
        for (const safe of [false, true]) {
            for (const cost of [false, true]) {
                const on = mine.map((c) => holds(c.condition, { data: {}, globals: { tide_guest_safe: safe, tide_guest_cost: cost } }));
                assert.deepEqual(on, [safe, cost && !safe], `safe ${safe}, cost ${cost}`);
            }
        }
    }
});

/** She is on the terrace and the story's early Deep One is armed (both the entry and the case path set this global). */
function armed() {
    const g = warned();
    let starts = 0;
    window.eventDispatcher.on('global_variable_changed:lodge_deep_a_line', () => starts++);
    g.set('lodge_deep_a_armed', true);
    g.wait(60000);
    assert.equal(g.globals.lodge_deep_a_line, false, 'held while she is on the terrace');
    return { g, starts: () => starts };
}

test('the story\'s early Deep One waits while she is on the terrace, then starts once, also after a reload', () => {
    for (const reload of [false, true]) {
        const { g, starts } = armed();
        let after = 0;
        if (reload) {
            g.reload();
            g.wait(60000);
            assert.equal(g.globals.lodge_deep_a_line, false, 'still held after a reload');
        }
        window.eventDispatcher.on('global_variable_changed:lodge_deep_a_line', () => after++);
        talkDown(talk(g));
        g.wait(1000);
        g.wait(60000);
        g.reload();
        g.wait(60000);
        assert.deepEqual([g.globals.lodge_deep_a_line, reload ? after : starts()], [true, 1], `reload ${reload}`);
    }
});

test('every way she leaves lets the early Deep One go: let go, charged, finale, dropped', () => {
    const ways = [['tide_guest_left', true], ['tide_guest_cost', true], ['tide_guest_due', false], ...FINALE.map((f) => [f, true])];
    for (const [key, value] of ways) {
        const { g } = armed();
        g.set(key, value);
        g.wait(1000);
        assert.deepEqual([g.globals.tide_guest_on_terrace, g.globals.lodge_deep_a_line], [false, true], key);
    }
});

test('the server wrote while the page was away: the reload clears the hold, or keeps it if she is still there', () => {
    const ways = [['tide_guest_cost', true], ['tide_guest_due', false], ...FINALE.map((f) => [f, true])];
    for (const [key, value] of ways) {
        const { g } = armed();
        g.globals[key] = value; // no change event on this page
        g.reload();
        g.wait(1000);
        g.wait(60000);
        assert.deepEqual([g.globals.tide_guest_on_terrace, g.globals.lodge_deep_a_line], [false, true], key);
    }
    const { g } = armed();
    g.reload();
    g.wait(60000);
    assert.deepEqual([g.globals.tide_guest_on_terrace, g.globals.lodge_deep_a_line], [true, false]);
});

test('the handler tells of the loss at once, once, wherever the player is, long before any carry-in', () => {
    for (const end of ['closed case', 'carried in', 'reload']) {
        const g = warned({ terrace: false });
        g.enter('lodge_terrace');
        g.set('tide_sleeper_deep_arriving', true);
        g.set('tide_guest_cost', true);
        assert.deepEqual([g.log.texts, g.globals.tide_guest_carried], [1, false], end);
        if (end === 'closed case') g.set('deduction_closed', true);
        if (end === 'reload') g.reload();
        g.set('tide_sleeper_deep_arriving', false);
        g.wait(400000);
        assert.equal(g.log.texts, 1, `${end}: never a second text`);
    }
    // the server wrote the loss while the page was away: the load sends it
    const g = warned();
    g.globals.tide_guest_cost = true;
    g.reload();
    assert.equal(g.log.texts, 1, 'sent on load');
    g.reload();
    assert.equal(g.log.texts, 1, 'once');
});
