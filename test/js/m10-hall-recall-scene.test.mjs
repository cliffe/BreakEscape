// m10 hall guards after the console kill is traced (zd_guards_recalled): the wave is refused, and with
// both hall guards down the gallery guard waits and opens his own chat.
// Run with: node test/js/m10-hall-recall-scene.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '../..');
const { Story } = createRequire(import.meta.url)(join(repo, 'public/break_escape/assets/vendor/ink.js'));
const json = readFileSync(join(repo, 'scenarios/m10_full_disclosure/ink/m10_guards.json'), 'utf8');

const open = (knot, vars = {}) => {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    return s;
};
const run = (s) => {
    let text = '', tags = [];
    while (s.canContinue) { text += s.Continue(); tags = tags.concat(s.currentTags || []); }
    return { text, tags, choices: s.currentChoices.map((c) => c.text) };
};
const pick = (s, label) => {
    const at = s.currentChoices.findIndex((c) => c.text === label);
    assert.ok(at >= 0, `no choice ${label}`);
    s.ChooseChoiceIndex(at);
    return run(s);
};

const WAVE = '(Wave the team up behind you.)';
const refusal = { hall_a: "Wave all you like. I'm not losing my job over you.", hall_b: "Save it. Bring all your friends, I'm not moving." };
const wayOut = { '': '(Back off.)', _final: '(Hands up. Back off.)', _recalled: '(Hands up. Back off.)' };

for (const wv of ['hall_a', 'hall_b']) {
    const w = `${wv}_warnings`;
    for (const [suffix, start] of [['', 0], ['_final', 1], ['_recalled', 0]]) {
        test(`${wv}${suffix}: recalled, the wave is refused once, counts one warning, then hands up`, () => {
            const vars = { zd_guards_recalled: true, hall_team_present: true, [w]: start };
            const s = open(wv + suffix, vars);
            let r = run(s);
            // A tap on an opener leads to the warning knot through the refusal
            assert.ok(r.choices.includes(WAVE), 'offered once');
            r = pick(s, WAVE);
            assert.ok(r.text.includes(refusal[wv]));
            assert.ok(!r.choices.includes(WAVE), 'not offered again');
            assert.ok(r.choices.includes(wayOut[suffix]), r.choices.join(' | '));
            assert.equal(s.variablesState[w], start + 1, 'one warning');
            assert.equal(s.variablesState.hall_guards_stood_down, false);
            assert.equal(s.variablesState[`${wv}_wave_refused`], true);
            const again = run(open(wv + suffix, { ...vars, [`${wv}_wave_refused`]: true, [w]: 1 }));
            assert.ok(!again.choices.includes(WAVE), 'closed and reopened: still not offered');
            assert.ok(again.choices.length > 0, 'reopens with a menu');
        });
    }

    test(`${wv}: before the recall the wave still stands them down`, () => {
        const s = open(wv, { hall_team_present: true });
        run(s);
        pick(s, WAVE);
        assert.equal(s.variablesState.hall_guards_stood_down, true);
    });
}

test('gallery guard: the waiting menu only when recalled, both down, camera live and not closed', () => {
    const on = { zd_guards_recalled: true, hall_a_ko: true, hall_b_ko: true, gallery_camera_blinded: false, closing_done: false };
    const waiting = run(open('monitor', on));
    assert.ok(waiting.text.includes("Desk says somebody was on the hall console, and now the hall's gone quiet. That was you."), waiting.text);
    // A hall guard already said the desk line: he doesn't tell it again.
    const heard = run(open('monitor', { ...on, zd_recall_heard: true }));
    assert.ok(heard.text.includes('Heard the fight from up here. Don\'t move.'), heard.text);
    assert.ok(!heard.text.includes('Desk says'), heard.text);
    assert.ok(heard.tags.includes('hostile:monitor_guard'), 'hostile on the heard line too');
    assert.ok(waiting.choices.includes("They won't be answering. (Fight him.)"), waiting.choices.join(' | '));
    for (const key of Object.keys(on)) {
        const r = run(open('monitor', { ...on, [key]: !on[key] }));
        assert.ok(!r.text.includes("hall's gone quiet"), `${key} flipped`);
    }
});

test('gallery guard: the waiting opener itself turns him hostile, so X does not get past him', () => {
    const on = { zd_guards_recalled: true, hall_a_ko: true, hall_b_ko: true };
    const s = open('monitor', on);
    const r = run(s);
    assert.ok(r.tags.includes('hostile:monitor_guard'), 'on the opener, before any pick');
    assert.equal(s.variablesState.monitor_fought, true);
    const ordinary = open('monitor', {});
    assert.ok(!run(ordinary).tags.some((t) => t.startsWith('hostile')));
    assert.equal(ordinary.variablesState.monitor_fought, false);
});

test('gallery guard: each fight choice records the fight', () => {
    for (const [vars, label] of [[{}, "Netherton's orders. (Fight him.)"], [{}, 'Nobody. I let myself up. (Fight him.)']]) {
        const s = open('monitor', vars);
        run(s);
        pick(s, label);
        assert.equal(s.variablesState.monitor_fought, true, label);
    }
});

test('gallery guard: once waiting, a re-tap with the camera blinded still gives the waiting opener', () => {
    const r = run(open('monitor', { monitor_waiting: true, gallery_camera_blinded: true }));
    assert.ok(r.text.includes("hall's gone quiet"), r.text);
});

// The scene's mapping rows, read from the rendered scenario and run under the engine's own condition
// evaluator. A KO'd kill and a KO both arrive as global_variable_changed, so either can come second.
const js = join(repo, 'public/break_escape/js');
const script = `require 'json'; require 'erb'
require ${JSON.stringify(join(repo, 'lib/break_escape/scenario_binding'))}
b = BreakEscape::ScenarioBinding.new({}).get_binding
puts ERB.new(File.read(${JSON.stringify(join(repo, 'scenarios/m10_full_disclosure/scenario.json.erb'))})).result(b)`;
const rendered = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 28 });
assert.equal(rendered.status, 0, rendered.stderr);
const scenario = JSON.parse(rendered.stdout);

const tmp = mkdtempSync(join(tmpdir(), 'm10-scene-'));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(tmp, 'npc-los.mjs'), readFileSync(join(js, 'systems/npc-los.js'), 'utf8'));
writeFileSync(join(tmp, 'timed-text-hold.mjs'), readFileSync(join(js, 'systems/timed-text-hold.js'), 'utf8'));
writeFileSync(join(tmp, 'talk-busy.mjs'), readFileSync(join(js, 'systems/talk-busy.js'), 'utf8'));
writeFileSync(join(tmp, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(tmp, 'npc-manager.mjs'),
    readFileSync(join(js, 'systems/npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'")
        .replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`));
globalThis.window = { gameState: { globalVariables: {} } };
const quiet = { ...console };
console.log = console.warn = console.info = () => {};
const { safeEvaluateCondition } = await import(pathToFileURL(join(tmp, 'npc-manager.mjs')).href);
Object.assign(console, quiet);

const npcs = [];
(function walk(node) {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') { if (node.npcType) npcs.push(node); Object.values(node).forEach(walk); }
})(scenario);
const npc = (id) => { const n = npcs.find((x) => x.id === id); assert.ok(n, id); return n; };

// One game's worth of listeners: rows run in list order, setGlobal applies as each fires
const game = (globals = {}) => {
    const vars = { ...scenario.globalVariables, ...globals };
    const spent = new Set(), chats = [], lines = [], walks = [];
    let at = null;
    const rows = [...npc('hall_guard_a').eventMappings.filter((m) => m.setGlobal && 'player_in_gallery' in m.setGlobal), ...npc('monitor_guard').eventMappings];
    const emit = (event, data = {}) => {
        rows.forEach((m, i) => {
            if (m.eventPattern !== event || spent.has(i)) return;
            globalThis.window = { gameState: { globalVariables: vars } };
            if (m.condition && !safeEvaluateCondition(m.condition, data)) return;
            if (m.onceOnly) spent.add(i);
            Object.assign(vars, m.setGlobal || {});
            if (m.targetKnot) chats.push(m.targetKnot);
            if (m.bark) lines.push(m.bark);
            if (m.walkOut) walks.push(m.walkOut.to);
        });
    };
    const set = (name) => { vars[name] = true; emit(`global_variable_changed:${name}`, { name, value: true }); };
    // As rooms.js does: the new room's entry events fire before the old room's exit
    const enter = (room) => {
        const from = at;
        at = room;
        emit('room_entered', { roomId: room });
        emit(`room_entered:${room}`, { roomId: room });
        if (from && from !== room) emit('room_exited', { roomId: from });
    };
    return { vars, chats, lines, walks, set, enter, emit };
};
const ALL = ['zd_guards_recalled', 'hall_a_ko', 'hall_b_ko'];

// The kill is always in the server hall, so only a KO can come last with the player in the gallery
for (const last of ['hall_a_ko', 'hall_b_ko']) {
    test(`the gallery scene opens once when ${last} comes last with the player in the gallery`, () => {
        const g = game();
        g.enter('gallery');
        for (const name of ALL.filter((n) => n !== last)) g.set(name);
        assert.deepEqual(g.chats, []);
        g.set(last);
        assert.deepEqual(g.chats, ['monitor']);
        assert.equal(g.vars.monitor_waiting, true);
        g.enter('core'); g.enter('gallery'); g.set(last);
        assert.deepEqual(g.chats, ['monitor'], 'once only');
    });
}

for (const last of ALL) {
    test(`the gallery scene waits for entry when ${last} comes last in the hall`, () => {
        const g = game();
        g.enter('gallery'); g.enter('server_hall');
        for (const name of [...ALL.filter((n) => n !== last), last]) g.set(name);
        assert.deepEqual(g.chats, [], 'not while the player is in the hall');
        g.enter('gallery');
        assert.deepEqual(g.chats, ['monitor']);
    });
}

test('each condition false in turn keeps the gallery scene shut', () => {
    const on = { zd_guards_recalled: true, hall_a_ko: true, hall_b_ko: true };
    for (const off of [{ zd_guards_recalled: false }, { hall_a_ko: false }, { hall_b_ko: false },
        { gallery_camera_blinded: true }, { closing_done: true }, { monitor_waiting: true }, { monitor_fought: true }]) {
        const g = game({ ...on, ...off });
        g.enter('gallery');
        assert.deepEqual(g.chats, [], JSON.stringify(off));
    }
    const g = game(on);
    g.enter('gallery');
    assert.deepEqual(g.chats, ['monitor']);
});

test('after a reload in the gallery the stale room flag clears in the hall, and a saved monitor_waiting stops a replay', () => {
    const g = game({ player_in_gallery: true, zd_guards_recalled: true, hall_a_ko: true });
    g.enter('server_hall');
    g.set('hall_b_ko');
    assert.deepEqual(g.chats, []);
    g.enter('gallery');
    assert.deepEqual(g.chats, ['monitor'], 'and opens when they walk in');
    const reloaded = game({ zd_guards_recalled: true, hall_a_ko: true, hall_b_ko: true, monitor_waiting: true });
    reloaded.enter('gallery');
    assert.deepEqual(reloaded.chats, []);
});

test('the chat opens about a second after entry and the other entry barks stay quiet over it', () => {
    const rows = npc('monitor_guard').eventMappings;
    const chats = rows.filter((m) => m.targetKnot === 'monitor' && m.conversationMode === 'person-chat');
    assert.equal(chats.length, 3);
    assert.ok(!chats.some((m) => m.eventPattern.endsWith('zd_guards_recalled')), 'the kill cannot come with the player here');
    for (const m of chats) assert.deepEqual([m.delayMs, m.onceOnly], [1000, true]);
    for (const m of rows.filter((x) => /Farah|Camera had you/.test(x.bark || ''))) assert.match(m.condition, /!globalVars\.monitor_waiting/);
});

test('blinded camera: one line, carrying the recall only when recalled, and nothing after he has gone', () => {
    const quietBlind = game({ gallery_camera_blinded: true });
    quietBlind.enter('gallery');
    assert.deepEqual(quietBlind.lines, ["Camera's dead again. I'll go and look."]);
    quietBlind.set('zd_guards_recalled'); quietBlind.enter('gallery');
    assert.equal(quietBlind.lines.length, 1, 'he has gone');
    const recalled = game({ gallery_camera_blinded: true, zd_guards_recalled: true });
    recalled.enter('gallery');
    assert.deepEqual(recalled.lines, ["Camera's dead and the desk wants someone in the hall. I'm going."]);
});

test('an earlier fight keeps the scene off him when both guards go down later', () => {
    const s = open('monitor', {});
    run(s);
    pick(s, 'Nobody. I let myself up. (Fight him.)');
    const g = game({ monitor_fought: s.variablesState.monitor_fought, zd_guards_recalled: true, hall_a_ko: true });
    g.enter('gallery');
    g.set('hall_b_ko');
    assert.deepEqual(g.chats, []);
});

test('camera blinded after the scene: no bark, no walk-out, and he is not marked as gone', () => {
    const g = game({ zd_guards_recalled: true, hall_a_ko: true, hall_b_ko: true });
    g.enter('gallery');
    assert.deepEqual(g.chats, ['monitor']);
    g.vars.gallery_camera_blinded = true;
    g.enter('server_hall');
    g.enter('gallery');
    assert.deepEqual([g.lines, g.walks, g.vars.monitor_left], [[], [], false]);
});

test('blinded before the scene he still walks out', () => {
    const g = game({ gallery_camera_blinded: true, zd_guards_recalled: true });
    g.enter('gallery');
    assert.deepEqual(g.walks, ['server_hall']);
});
