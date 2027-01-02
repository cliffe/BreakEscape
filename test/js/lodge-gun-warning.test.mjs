// eh_lodge gun warning (T4_FIREARMS 2.1, slice 4b): the player hears once what firing costs, before it can cost them.
// The Private Eye hears it in the opening call (ded_l_handler.ink brief_call), which sets lodge_gun_told and then
// lodge_gun_warned. Everyone else, and a Private Eye who hung up first, gets one text: on taking the founder's
// revolver from the library case, or at the first draw (player-gun.js sets shot.warnGlobal), whichever comes first.
// lodge_gun_told is the guard the two text mappings share. Conditions go through the real safeEvaluateCondition.
// Run with: node test/js/lodge-gun-warning.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

globalThis.window = globalThis.window || {};
window.gameState = { globalVariables: {} };
const { safeEvaluateCondition } = await import('../../public/break_escape/js/systems/npc-manager.js');

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 28 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.ink'), 'utf8');
const compiled = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.json'), 'utf8').replace(/^\uFEFF/, '');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const inkVars = new Set([...ink.matchAll(/^VAR (\w+)/gm)].map((m) => m[1]));

const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
const GUN = ['item_picked_up:revolver', 'global_variable_changed:lodge_gun_warned'];
const gunMaps = handler.eventMappings.filter((m) => GUN.includes(m.eventPattern));

// ---- a small game: globals, the handler's mappings as the engine runs them, the call ------------------------------
function game(extra = {}) {
    const G = { ...sc.globalVariables, ...extra };
    window.gameState.globalVariables = G;
    const g = { G, texts: [] };
    const fire = (event, data) => {
        for (const m of handler.eventMappings) {
            if (m.eventPattern !== event) continue;
            if (m.onceOnly && m._fired) continue;
            if (m.condition !== undefined && !safeEvaluateCondition(m.condition, data)) continue;
            if (m.onceOnly) m._fired = true;
            for (const [k, v] of Object.entries(m.setGlobal || {})) g.write(k, v);
            if (m.sendTimedMessage) g.texts.push(m.sendTimedMessage.message);
        }
    };
    g.write = (name, value) => {
        const prev = G[name];
        G[name] = value;
        if (prev !== value) fire(`global_variable_changed:${name}`, { name, value });
    };
    // container-minigame.js item_picked_up:<type> data
    g.take = (id) => fire('item_picked_up:revolver', { itemType: 'revolver', itemId: id, roomId: 'lodge_library' });
    // player-gun.js warnOnce: set_global shot.warnGlobal true unless it is already true
    g.draw = () => { const k = sc.social.deduction.shot.warnGlobal; if (G[k] !== true) g.write(k, true); };
    // the call that carries the warning: the turn call in a game made since it (lodge_turn_on), else the opening call.
    // Globals into the story, run to the end (or `upTo` lines), each line's set_global tags in order
    g.call = (picks = ['What does that change', 'work it out'], upTo = Infinity) => {
        const story = new Story(compiled);
        for (const [k, v] of Object.entries(G)) if (inkVars.has(k)) story.variablesState[k] = v;
        story.ChoosePathString(G.lodge_turn_on ? 'turn_call' : 'brief_call');
        const lines = [];
        const run = () => {
            while (story.canContinue && lines.length < upTo) {
                lines.push(story.Continue().trim());
                for (const t of story.currentTags || []) {
                    const [, k, v] = t.match(/^set_global:(\w+):(.*)$/) || [];
                    if (k) g.write(k, v === 'true' ? true : v === 'false' ? false : v);
                }
            }
        };
        run();
        for (const p of picks) {
            if (lines.length >= upTo) break;
            const i = story.currentChoices.findIndex((c) => c.text.includes(p));
            assert.ok(i >= 0, `choice "${p}" offered`);
            story.ChooseChoiceIndex(i);
            run();
        }
        return lines;
    };
    return g;
}
const reset = () => { for (const m of gunMaps) delete m._fired; };
const gunLines = (lines) => lines.filter((l) => /revolver|whoever goes down|hurt someone/.test(l));
const words = (s) => s.split(/\s+/).filter(Boolean).length;

// ---- structure ----------------------------------------------------------------------------------------------------
test('globals, warnGlobal and the two text mappings, appended last', () => {
    assert.equal(sc.globalVariables.lodge_gun_warned, false);
    assert.equal(sc.globalVariables.lodge_gun_told, false);
    assert.equal(sc.globalVariables.player_role, '');
    assert.equal(sc.social.deduction.shot.warnGlobal, 'lodge_gun_warned');
    // Order is pinned up to the Deep One's warning text; later work appends after it (older indexes still hold)
    const pinned = handler.eventMappings.slice(0, handler.eventMappings.findIndex((m) => m.eventPattern === 'global_variable_changed:tide_deep_warned') + 1);
    // Only the Deep One's warning text (tide slice 5) was appended after the pair.
    assert.deepEqual(pinned.slice(-3).map((m) => m.eventPattern), [...GUN, 'global_variable_changed:tide_deep_warned']);
    for (const m of gunMaps) {
        assert.equal(m.onceOnly, true);
        assert.deepEqual(m.setGlobal, { lodge_gun_told: true });
        const t = m.sendTimedMessage;
        assert.ok(words(t.message) <= 30, `at most 30 words: ${t.message}`);
        assert.ok(!('targetKnot' in t), 'a plain text, no knot');
        assert.doesNotMatch(t.message, /Quayle|Menon|Oduya|Wrona|Hargreaves|Eddie|Gwen|Kwame|Siobhan/);
    }
    assert.equal(gunMaps[0].sendTimedMessage.message, gunMaps[1].sendTimedMessage.message, 'one warning, whichever fires');
    assert.ok(sc.playerRoles.some((role) => role.id === 'private_eye'));
});

// Lodge follow-up fix 6: the tray's "DRAWN n" tag shows the rounds left, so the kit revolver's name carries no count
// (it read "Revolver (6 rounds)" after shots had been fired). The description may still say six-shot.
test('the Private Eye kit revolver is named "Revolver", with no round count in any revolver name', () => {
    const kit = sc.playerRoles.find((role) => role.id === 'private_eye');
    const gun = kit.items.find((it) => it.type === 'revolver');
    assert.equal(gun.name, 'Revolver');
    const names = [];
    const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { if (v.type === 'revolver') names.push(v.name); Object.values(v).forEach(walk); } };
    walk(sc);
    assert.ok(names.length >= 2);
    for (const n of names) assert.doesNotMatch(n, /round|\(\d/i, n);
});

// ---- the call -----------------------------------------------------------------------------------------------------
test('Private Eye: the call says it once, sets both globals, and no text ever follows', () => {
    reset();
    const g = game({ player_role: 'private_eye' });
    const said = gunLines(g.call());
    assert.equal(said.length, 3, said.join(' | '));
    for (const l of said) assert.ok(words(l) <= 25, `phone line of at most 25 words: ${l}`);
    assert.equal(g.G.lodge_gun_told, true);
    assert.equal(g.G.lodge_gun_warned, true);
    g.draw();
    g.take('lodge_revolver_founder');
    // The handler's once-only ringing text (not a gun line) may follow the call; no gun text may.
    assert.deepEqual(g.texts.filter((t) => !/members are in your phone/.test(t)), []);
    assert.equal(gunLines(g.call()).length, 0, 'a call back does not say it again');
});

test('Private Eye who hangs up before the warning ends: the first draw brings the text, once', () => {
    reset();
    const g = game({ player_role: 'private_eye' });
    const lines = g.call(['What does that change'], 8); // cut after two of the three warning lines
    assert.equal(gunLines(lines).length, 2, lines.join(' | '));
    assert.equal(g.G.lodge_gun_told, false);
    assert.equal(g.G.lodge_gun_warned, false);
    g.draw();
    g.draw();
    assert.equal(g.texts.length, 1);
    assert.equal(g.G.lodge_gun_told, true);
});

test('Private Eye: the kit revolver arriving sends nothing', () => {
    reset();
    const g = game({ player_role: 'private_eye' });
    g.take('lodge_revolver_kit');
    assert.deepEqual(g.texts, []);
});

for (const role of ['examiner', 'technician', 'con_artist']) {
    test(`${role}: no gun lines in the call; taking the founder's revolver brings the text, the draw adds none`, () => {
        reset();
        const g = game({ player_role: role });
        assert.equal(gunLines(g.call()).length, 0);
        assert.equal(g.G.lodge_gun_told, false);
        g.take('lodge_revolver_founder');
        assert.equal(g.texts.length, 1);
        g.draw();
        g.take('lodge_revolver_founder');
        assert.equal(g.texts.length, 1);
        assert.equal(g.G.lodge_gun_warned, true);
    });
}
