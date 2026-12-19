// Hostile NPCs stop attacking a knocked-out player (npc-attack-guard.js, m02 CF-D),
// and npc-combat.js consults the guard before a windup and before a windup lands.
// Run with: node --test test/js/npc-attack-guard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '../../public/break_escape/js/systems/npc-attack-guard.js');
const dir = mkdtempSync(join(tmpdir(), 'npc-attack-guard-'));
writeFileSync(join(dir, 'guard.mjs'), readFileSync(src, 'utf8'));
const { WAKE_GRACE_MS, startWakeGrace, wakeGraceActive, playerCanBeAttacked, attacksPausedByUI, minigameBlocksAttacks, confirmHoldsAttacks } = await import(pathToFileURL(join(dir, 'guard.mjs')).href);

test('a standing player can be attacked', () => {
    assert.equal(playerCanBeAttacked({ playerHealth: { isKO: () => false } }), true);
});

test('a knocked-out player cannot be attacked', () => {
    assert.equal(playerCanBeAttacked({ playerHealth: { isKO: () => true } }), false);
});

test('no health system yet: attacks are not blocked', () => {
    assert.equal(playerCanBeAttacked({ playerHealth: null }), true);
});

test('npc-combat checks the guard before a windup and before it lands', () => {
    const combat = readFileSync(join(here, '../../public/break_escape/js/systems/npc-combat.js'), 'utf8');
    assert.match(combat, /import \{ playerCanBeAttacked\b[^}]*\} from '\.\/npc-attack-guard\.js'/);
    const canAttack = combat.slice(combat.indexOf('canAttack(npcId, opts = {}) {'), combat.indexOf('attemptAttack('));
    assert.match(canAttack, /playerCanBeAttacked\(\)/);
    const land = combat.slice(combat.indexOf('startAttackAnimation(npcId, npcSprite, state) {'));
    assert.match(land.slice(0, 1200), /playerCanBeAttacked\(\)/);
});

test('combat.holdWhileConfirm: hostiles hold while a game confirm is open, only when the scenario opts in', () => {
    const g = globalThis;
    const saved = { s: g.gameScenario, c: g.gameConfirmOpen, w: g.window };
    g.window = g;
    try {
        g.gameConfirmOpen = () => true;
        g.gameScenario = {};
        assert.equal(confirmHoldsAttacks({ framework: null }), false, 'default off: other missions unchanged');
        assert.equal(attacksPausedByUI({ framework: null }), false);
        assert.equal(minigameBlocksAttacks({ framework: null }), false);
        g.gameScenario = { combat: { holdWhileConfirm: true } };
        assert.equal(confirmHoldsAttacks({ framework: null }), true);
        assert.equal(attacksPausedByUI({ framework: null }), true, 'a windup does not land');
        assert.equal(minigameBlocksAttacks({ framework: null }), true, 'no new windup starts');
        g.gameConfirmOpen = () => false;
        assert.equal(attacksPausedByUI({ framework: null }), false, 'attacks resume when the confirm closes');
        g.gameScenario = { combat: { holdWhileConfirm: 'yes' } };
        g.gameConfirmOpen = () => true;
        assert.equal(confirmHoldsAttacks({ framework: null }), false, 'only literal true opts in');
    } finally { g.gameScenario = saved.s; g.gameConfirmOpen = saved.c; if (saved.w === undefined) delete g.window; else g.window = saved.w; }
});

test('the open fingerprint reader blocks new attacks: it is a shield, not attackable like the phone (m04 fix round 4)', () => {
    const open = (sceneType) => ({ framework: { currentMinigame: { _sceneType: sceneType, params: {} } }, vmContextActive: false, confirmHold: false });
    assert.equal(minigameBlocksAttacks(open('fingerprint-reader')), true);
    assert.equal(minigameBlocksAttacks(open('phone-chat')), false, 'the phone stays attackable');
});

test('no koWakeGrace: no grace', () => {
    assert.equal(wakeGraceActive({ koWakeGrace: null }), false);
    assert.equal(playerCanBeAttacked({ playerHealth: { isKO: () => false }, koWakeGrace: null }), true);
});

test('a pending grace (clock not started) blocks attacks', () => {
    const grace = { pending: true, startedAt: null, held: 0 };
    assert.equal(playerCanBeAttacked({ playerHealth: { isKO: () => false }, koWakeGrace: grace }), false);
});

test('startWakeGrace sets startedAt once', () => {
    const win = { koWakeGrace: { pending: true, startedAt: null, held: 0 } };
    assert.equal(startWakeGrace(win, 1000), true);
    assert.equal(win.koWakeGrace.startedAt, 1000);
    assert.equal(win.koWakeGrace.pending, false);
    assert.equal(startWakeGrace(win, 5000), false);
    assert.equal(win.koWakeGrace.startedAt, 1000);
    assert.equal(startWakeGrace({}, 1), false);
});

test('the grace holds to startedAt + 2999 and is over at + 3000', () => {
    const grace = { pending: false, startedAt: 10_000, held: 0 };
    const base = { playerHealth: { isKO: () => false }, koWakeGrace: grace };
    assert.equal(WAKE_GRACE_MS, 3000);
    assert.equal(playerCanBeAttacked({ ...base, now: 10_000 + 2999 }), false);
    assert.equal(playerCanBeAttacked({ ...base, now: 10_000 + 3000 }), true);
});

test('each refused call adds one to held and only the first logs', () => {
    const grace = { pending: false, startedAt: 0, held: 0 };
    const lines = [];
    const log = console.log;
    console.log = (...a) => lines.push(a.join(' '));
    try {
        for (let i = 0; i < 3; i++) playerCanBeAttacked({ playerHealth: { isKO: () => false }, koWakeGrace: grace, now: 100 });
    } finally { console.log = log; }
    assert.equal(grace.held, 3);
    assert.equal(lines.filter((l) => l.includes('Wake grace: attack held')).length, 1);
});

test('KO and ending rules still apply during the grace, and a KO refusal is not counted as held', () => {
    const grace = { pending: true, startedAt: null, held: 0 };
    assert.equal(playerCanBeAttacked({ playerHealth: { isKO: () => true }, koWakeGrace: grace }), false);
    assert.equal(grace.held, 0);
    assert.equal(playerCanBeAttacked({ playerHealth: { isKO: () => false }, koWakeGrace: grace, endingCommitted: true }), false);
    assert.equal(grace.held, 0);
});
