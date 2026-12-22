// m08 lock-in: the case-file board ("How the case stood") shows before the closing debrief on every route.
// The lock-in chat's own close (conversation_closed, and minigame_completed from PersonChatMinigame) must not
// start the debrief while a board is coming; the board's close (IntelBoardMinigame) starts it; room entry
// stays the backstop. Same mappings, same order (the server keys mappings by index).
// Renders the real scenario ERB with the validator's binding (no Rails). Conditions run through the engine's
// own evaluator via NPCManager._mappingWouldFire (safeEvaluateCondition is module-private).
// Run with: node test/js/m08-lockin-board-first.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m08_the_mole/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const ROOMS = ['main_lobby', 'director_office', 'operations_floor', 'intel_analysis', 'server_room',
    'security_archives', 'cryptography_lab', 'interrogation_room', 'break_room'];
const TRIGGERS = ['conversation_closed:nightshade_confrontation', 'minigame_completed', 'minigame_failed',
    ...ROOMS.map((r) => `room_entered:${r}`)];
const BASE = 'globalVars.fate_decided === true && globalVars.flag1_submitted === true && globalVars.flag2_submitted === true'
    + ' && globalVars.flag3_submitted === true && globalVars.flag4_submitted === true && globalVars.debrief_played !== true'
    + ' && globalVars.start_debrief_cutscene !== true';
const BOARD = " && data.minigameName === 'IntelBoardMinigame'";

function debriefNpc(s) {
    for (const room of Object.values(s.rooms)) {
        const npc = (room.npcs || []).find((n) => n.id === 'closing_debrief');
        if (npc) return npc;
    }
    throw new Error('closing_debrief not found');
}
function debriefMappings(npc) {
    const all = npc.eventMappings;
    const idx = all.map((m, i) => (m.setGlobal && m.setGlobal.start_debrief_cutscene === true ? i : -1)).filter((i) => i >= 0);
    return { all, idx, maps: idx.map((i) => all[i]) };
}

// The engine's evaluator, from a copy of npc-manager.js kept under the repo's gitignored tmp/ (never the OS temp dir)
const sys = join(root, 'public/break_escape/js/systems');
const dir = join(root, 'tmp', 'test-js-m08-lockin-board-first');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(sys, '../utils/parse-literal.js')).href}'`));
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const mgr = new NPCManager(null, null);
mgr.npcs.set('closing_debrief', { id: 'closing_debrief', npcType: 'person' });
let handler = 0;
const fires = (mapping, eventData) =>
    mgr._mappingWouldFire('closing_debrief', mapping.eventPattern, { handlerIndex: handler++, condition: mapping.condition, cooldown: 0 }, eventData).fire;

// After lock-in: fate decided, all four flags in, debrief not yet played
const lockedIn = (extra = {}) => Object.assign(window.gameState.globalVariables = {
    fate_decided: true, flag1_submitted: true, flag2_submitted: true, flag3_submitted: true, flag4_submitted: true,
    debrief_played: false, start_debrief_cutscene: false, deduction_closed: true
}, extra);

test('the debrief mappings keep their count, order and one-per-trigger shape', { skip }, () => {
    const { maps, idx } = debriefMappings(debriefNpc(render()));
    assert.deepEqual(maps.map((m) => m.eventPattern), TRIGGERS);
    assert.equal(maps.length, 12);
    for (let k = 1; k < idx.length; k++) assert.equal(idx[k], idx[k - 1] + 1, 'contiguous, one mapping per trigger');
    for (const m of maps) {
        assert.equal(m.onceOnly, true);
        assert.equal(m.conversationMode, 'person-chat');
        assert.equal(m.targetKnot, 'start');
        assert.equal(m.endingCheck, true);
        assert.equal(m.disableClose, true);
    }
});

test('conditions: the confrontation close needs a never-closed case; minigame closes need the board; room entry unchanged', { skip }, () => {
    const { maps } = debriefMappings(debriefNpc(render()));
    const by = Object.fromEntries(maps.map((m) => [m.eventPattern, m.condition]));
    assert.equal(by['conversation_closed:nightshade_confrontation'], `${BASE} && globalVars.deduction_closed !== true`);
    assert.equal(by.minigame_completed, BASE + BOARD);
    assert.equal(by.minigame_failed, BASE + BOARD);
    for (const r of ROOMS) assert.equal(by[`room_entered:${r}`], BASE, r);
});

test('engine evaluator: a normal lock-in close does not start the debrief; the board close does', { skip }, () => {
    const { maps } = debriefMappings(debriefNpc(render()));
    const by = Object.fromEntries(maps.map((m) => [m.eventPattern, m]));
    lockedIn();
    assert.equal(fires(by['conversation_closed:nightshade_confrontation'], { npcId: 'nightshade_confrontation' }), false, 'lock-in close');
    assert.equal(fires(by.minigame_completed, { minigameName: 'PersonChatMinigame', success: true }), false, 'the lock-in chat completing');
    assert.equal(fires(by.minigame_completed, { minigameName: 'LockpickingMinigamePhaser', success: true }), false, 'another minigame');
    assert.equal(fires(by.minigame_failed, { minigameName: 'PersonChatMinigame', success: false }), false);
    assert.equal(fires(by.minigame_completed, { minigameName: 'IntelBoardMinigame', success: true }), true, 'board Finish, X or Esc');
    assert.equal(fires(by.minigame_failed, { minigameName: 'IntelBoardMinigame', success: false }), true, 'board abort');
    assert.equal(fires(by['room_entered:cryptography_lab'], { roomId: 'cryptography_lab' }), true, 'room entry backstop');
});

test('engine evaluator: with the case never closed (no board coming) the confrontation close still starts it', { skip }, () => {
    const { maps } = debriefMappings(debriefNpc(render()));
    const close = maps.find((m) => m.eventPattern === 'conversation_closed:nightshade_confrontation');
    lockedIn({ deduction_closed: false });
    assert.equal(fires(close, { npcId: 'nightshade_confrontation' }), true);
    lockedIn({ deduction_closed: undefined });
    assert.equal(fires(close, { npcId: 'nightshade_confrontation' }), true, 'unset reads as not closed');
});

test('engine evaluator: nothing starts the debrief before the fate, or after it has played', { skip }, () => {
    const { maps } = debriefMappings(debriefNpc(render()));
    for (const state of [{ fate_decided: false }, { debrief_played: true }, { start_debrief_cutscene: true }]) {
        lockedIn(state);
        for (const m of maps) {
            const data = m.eventPattern.startsWith('minigame') ? { minigameName: 'IntelBoardMinigame' } : {};
            assert.equal(fires(m, data), false, `${m.eventPattern} with ${JSON.stringify(state)}`);
        }
    }
});

test('a reload mid-debrief: every room entry reopens it at `resume`, until it has finished', { skip }, () => {
    const s = render();
    const all = debriefNpc(s).eventMappings;
    const reopen = all.slice(-ROOMS.length);
    assert.deepEqual(reopen.map((m) => m.eventPattern), ROOMS.map((r) => `room_entered:${r}`), 'last in the list (index rule)');
    for (const m of reopen) {
        assert.equal(m.targetKnot, 'resume');
        assert.equal(m.conversationMode, 'person-chat');
        assert.equal(m.disableClose, true);
        assert.ok(!m.onceOnly, 'a second reload is covered too');
        assert.ok(!m.setGlobal && !m.completeTask, 'reopens the scene, never completes it');
        lockedIn({ start_debrief_cutscene: true, debrief_played: true, mission_complete: false });
        assert.equal(fires(m, {}), true, `${m.eventPattern} after a reload`);
        lockedIn({ start_debrief_cutscene: true, debrief_played: true, mission_complete: true });
        assert.equal(fires(m, {}), false, `${m.eventPattern} after the last line`);
        lockedIn();
        assert.equal(fires(m, {}), false, `${m.eventPattern} before the debrief`);
    }
    // Nothing in the scenario finishes the debrief for the player: only the ink's last line does
    assert.ok(!JSON.stringify(s).includes('"completeTask":"take_the_debrief"'));
});
