// Launch device (launch-abort mode): ABORT and EXECUTE LAUNCH ask through the game's own
// styled confirm (window.gameConfirm, X closes), never a native window.confirm. A second
// click while the dialog is open opens nothing; closing it leaves the buttons usable.
// Run with: node --test test/js/flag-station-game-confirm.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
const { FlagStationMinigame } = await import(pathToFileURL(join(js, 'minigames/flag-station/flag-station-minigame.js')).href);

const ABORT = { setGlobal: { player_aborted_attack: true }, emitEvent: 'attack_aborted' };
const LAUNCH = { setGlobal: { player_launched_attack: true }, emitEvent: 'attack_launched' };

let asked, resolvers, nativeCalls;
function build() {
    window.gameState = { globalVariables: { launch_code_submitted: true }, stationSubmittedFlags: {} };
    window.eventDispatcher = { emit: () => {} };
    window.playUISound = () => {};
    asked = []; resolvers = []; nativeCalls = 0;
    globalThis.confirm = window.confirm = () => { nativeCalls++; return true; };
    window.gameConfirm = (...args) => { asked.push(args); return new Promise(r => resolvers.push(r)); };
    document.body.innerHTML = '<div id="mg"></div>';
    const s = new FlagStationMinigame(document.getElementById('mg'), {
        stationId: 'dev', mode: 'launch-abort', flagCount: 1, onAbort: ABORT, onLaunch: LAUNCH,
        operationName: 'Operation Test', gameId: 1,
        abortConfirmText: 'ABORT OPERATION TEST?', launchConfirmText: 'LAUNCH OPERATION TEST?',
    });
    s.gameContainer = document.getElementById('mg');
    s.buildLaunchAbortUI();
    s.showLaunchAbortChoice();
    return s;
}
const flush = () => new Promise(r => setTimeout(r, 0));
const click = (sel) => document.querySelector(sel).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

for (const [branch, btn, label, text, global] of [
    ['abort', '#abort-btn', 'Abort', 'ABORT OPERATION TEST?', 'player_aborted_attack'],
    ['launch', '#launch-btn', 'Launch', 'LAUNCH OPERATION TEST?', 'player_launched_attack'],
]) {
    test(`${branch}: styled confirm, true applies the choice, no native dialog`, async () => {
        build();
        click(btn);
        assert.equal(asked.length, 1);
        assert.equal(asked[0][0], text);
        assert.equal(asked[0][1], label);
        assert.deepEqual(asked[0][3], { closeX: true });
        assert.equal(window.gameState.globalVariables[global], undefined, 'nothing applied while open');
        resolvers[0](true);
        await flush();
        assert.equal(window.gameState.globalVariables[global], true);
        assert.equal(nativeCalls, 0);
    });

    test(`${branch}: closing the confirm (false) applies nothing and the buttons work again`, async () => {
        const s = build();
        click(btn);
        resolvers[0](false);
        await flush();
        assert.equal(window.gameState.globalVariables[global], undefined);
        assert.equal(s.choiceMade, false);
        assert.equal(s.choicePending, false);
        click(btn);
        assert.equal(asked.length, 2, 'second attempt opens a fresh dialog');
        resolvers[1](true);
        await flush();
        assert.equal(window.gameState.globalVariables[global], true);
    });

    test(`${branch}: a second click while the dialog is open opens no second dialog`, async () => {
        build();
        click(btn);
        click(btn);
        click(btn === '#abort-btn' ? '#launch-btn' : '#abort-btn');
        assert.equal(asked.length, 1);
        resolvers[0](true);
        await flush();
        assert.equal(asked.length, 1);
    });
}

test('without window.gameConfirm the native confirm is the fallback', () => {
    const s = build();
    window.gameConfirm = undefined;
    click('#abort-btn');
    assert.equal(nativeCalls, 1);
    assert.equal(s.choiceMade, true);
});
