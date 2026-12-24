// sis01 live check, 24 Dec: Mr Ahmed's deceased knot opens with "Background[file]:" (person-chat's scene
// change), and the knot bark showed that raw text as his words. A scene line is skipped, like narration.
// Run with: bin/test-js test/js/bark-knot-scene-line.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };
const mod = await import(pathToFileURL(join(js, 'systems/npc-manager.js')).href);
const NPCManager = mod.default || mod.NPCManager;

async function run(lines) {
    const barks = [], thread = [], dropped = [];
    const left = lines.slice();
    const engine = { story: {}, goToKnot() {}, continue: () => ({ text: left.shift() || '', tags: [] }) };
    const self = Object.assign(Object.create(NPCManager.prototype), {   // the real methods, so a new helper call still works
        _storyFromLoader: () => ({}),
        inkEngineCache: new Map([['pat', engine]]),
        storyCache: new Map(),
        timedMessages: [],
        gameStartTime: Date.now(),
        addMessage: (id, type, text) => thread.push([type, text.trim()]),
        barkSystem: { showBark: (p) => barks.push(p.message.trim()) }
    });
    await NPCManager.prototype._showBarkFromKnot.call(self, 'pat', { id: 'pat', displayName: 'Pat', storyPath: 'x' },
        'k', 'ev', () => true, null, null, { onShown() {}, onDropped: (o) => dropped.push(o) });
    return { barks, thread, dropped };
}

const BG = 'Background[assets/backgrounds/rooms/ward_blended.png]:\n';

test('a knot of scene line and narration barks nothing, and the scene line stays out of the thread', async () => {
    const r = await run([BG, 'Narrator[none]: The curtains are drawn.\n']);
    assert.deepEqual(r.barks, []);
    assert.deepEqual(r.thread, [['narrator', 'The curtains are drawn.']]);
    assert.equal(r.dropped.length, 1);
});

test('speech after a scene line is the bark', async () => {
    const r = await run([BG, 'Could you fetch the nurse?\n']);
    assert.deepEqual(r.barks, ['Could you fetch the nurse?']);
    assert.deepEqual(r.thread, [['npc', 'Could you fetch the nurse?']]);
});

test('speech that only mentions a background is still spoken', async () => {
    const r = await run(['Background noise, that is all it is.\n']);
    assert.deepEqual(r.barks, ['Background noise, that is all it is.']);
});
