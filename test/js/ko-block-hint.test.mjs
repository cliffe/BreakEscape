// The KO card's Block line: when it is owed, how it is worded, and that the card shows it.
// Run with: node test/js/ko-block-hint.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ko-block-hint-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
['ui/game-over-screen.js', 'systems/player-health.js', 'systems/player-damage-interrupt.js',
 'events/combat-events.js', 'config/combat-config.js', 'utils/desktop-app.js', 'core/respawn-checkpoint.js',
 'core/resume-spawn.js', 'systems/npc-chase-leash.js'].forEach((rel) => {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
});

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;
globalThis.window = { eventDispatcher: { on() {}, emit() {} }, addEventListener() {} };
const { GameOverScreen, blockHintText } = await import(pathToFileURL(join(dir, 'ui/game-over-screen.js')));
console.log = () => {};

const TOUCH = 'Hold Block when they swing: it stops most of the damage.';
const KEYS = 'Hold Q to block when they swing: it stops most of the damage.';
const cause = { npcId: 'guard', name: 'Guard' };

test('worded for touch or keyboard', () => {
    assert.equal(blockHintText({ cause, touch: true }), TOUCH);
    assert.equal(blockHintText({ cause, touch: false }), KEYS);
});

test('not owed: no attacker, a bystander, already blocked, attacks off', () => {
    assert.equal(blockHintText({ cause: null }), '');
    assert.equal(blockHintText({ cause: { name: 'A trap' } }), '');
    assert.equal(blockHintText({ cause, bystander: true }), '');
    assert.equal(blockHintText({ cause, hasBlocked: true }), '');
    assert.equal(blockHintText({ cause, attacksDisabled: true }), '');
    assert.equal(blockHintText(), '');
});

test('the card shows and hides the line from the live state', () => {
    const screen = new GameOverScreen();
    const line = () => document.querySelector('#game-over-block-hint');
    const show = () => { screen.hide(); screen.show(); };
    let bystander = false;
    window.npcHostileSystem = { getState: () => ({ bystander }) };
    window.playerCombat = {};
    screen.lastCause = cause;
    show();
    assert.equal(line().textContent, KEYS);
    assert.equal(line().style.display, '');
    window.getTutorialManager = () => ({ touchFirst: true });
    show();
    assert.equal(line().textContent, TOUCH);
    for (const change of [() => { bystander = true; }, () => { window.playerCombat.hasBlocked = true; },
        () => { window.gameScenario = { disableAttacks: true }; }]) {
        bystander = false; window.playerCombat = {}; window.gameScenario = {};
        change();
        show();
        assert.equal(line().style.display, 'none');
    }
    screen.hide();
});
