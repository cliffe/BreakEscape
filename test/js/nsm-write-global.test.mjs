// P10b-E12: the network-segmentation-map writes its globals through the shared writer.
// Run with: node --test test/js/nsm-write-global.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);

const { NetworkSegmentationMapMinigame } = await import(
    pathToFileURL(join(js, 'minigames/network-segmentation-map/network-segmentation-map-minigame.js')).href);

const PARAMS = {
    title: 'T', severVar: 'network_isolated', rulesReviewedVar: 'network_rules_reviewed',
    auth: { itsecVar: 'itsec_ok', clinicalVar: 'clin_ok', resultVar: 'isolation_authorised' },
    zones: [{ slot: 'external', label: 'E', devices: [] }, { slot: 'enterprise', label: 'N', devices: [] },
        { slot: 'clinical', label: 'C', devices: [] }, { slot: 'legacy', label: 'L', devices: [] }],
    rules: [{ id: 'r1', label: 'R1', title: 'Rule 1', connectionType: 'direct', fromSlot: 'enterprise', toSlot: 'clinical', consequences: [] }],
    severConsequences: []
};

function setup(globals) {
    const events = [];
    const bypass = [];
    window.gameState = { globalVariables: { network_isolated: false, ...globals } };
    window.eventDispatcher = { emit: (name, data) => events.push({ name, data }) };
    // an npcManager that would bypass the writer if the minigame still used it
    window.npcManager = { setGlobalVariable: () => bypass.push('bypass') };
    window.playUISound = undefined;
    document.body.innerHTML = '<div id="mg"></div>';
    const mg = new NetworkSegmentationMapMinigame(document.getElementById('mg'), PARAMS);
    window.MinigameFramework = { currentMinigame: mg, endMinigame: () => {} };
    mg.init(); mg.start();
    return { mg, events, bypass };
}
const sever = (mg) => { mg._toggleRule('r1'); document.querySelector('#nsm-sever-btn').click(); document.querySelector('#nsm-modal-yes').click(); };

test('a sever writes through the writer and emits the sever event once', () => {
    const { mg, events, bypass } = setup({ itsec_ok: true, clin_ok: true });
    sever(mg);
    const g = window.gameState.globalVariables;
    assert.equal(g.network_isolated, true);
    assert.equal(g.isolation_authorised, true);
    assert.equal(g.network_rules_reviewed, true);
    for (const n of ['network_isolated', 'isolation_authorised', 'network_rules_reviewed']) {
        assert.equal(events.filter(e => e.name === `global_variable_changed:${n}`).length, 1, n);
    }
    assert.deepEqual(bypass, [], 'npcManager.setGlobalVariable is not used');
});

test('without both authorisations the result global is not written', () => {
    const { mg } = setup({ itsec_ok: true });
    sever(mg);
    assert.equal(window.gameState.globalVariables.isolation_authorised, undefined);
    assert.equal(window.gameState.globalVariables.network_isolated, true);
});
