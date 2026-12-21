// A stuck opening flag (an opening conversation that is never delivered) holds the tutorial prompt in
// its wait, but must not hold phone rings: phone-ringer-dom's tutorialPromptOpen reads isPromptDue.
// Goes through the real ringer (phone-ring-harness) with a real TutorialManager, not the promptOpen fallback.
// Run with: node test/js/tutorial-prompt-stuck-flag-rings.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { makeWorld } from './phone-ring-harness.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true, writable: true });
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const { TutorialManager } = await import(dataUrl(readFileSync(join(js, 'systems/tutorial-manager.js'), 'utf8')
    .split("'../ui/hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`)));

const npc = { id: 'caller', displayName: 'Caller One', avatar: 'assets/x.png' };
const ring = { handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0 };

test('a stuck opening flag holds the prompt wait but not a ring; the due prompt does hold it', async () => {
    // Real timers for the manager; the harness's fake clock only runs inside makeWorld..restore
    window.gameState = { globalVariables: {} };
    window.innerWidth = 1280;
    const tm = new TutorialManager();
    let stuck = true;
    // isPromptDue and promptOpen are state the wait drives; read them as the ringer does
    const answer = tm.showTutorialPrompt({ delayMs: 10, pollMs: 20, isBlocked: () => stuck });
    await new Promise(r => setTimeout(r, 60));
    assert.equal(tm.isPromptOpen(), true);
    assert.equal(tm.isPromptDue(), false, 'held by the stuck flag');

    const w = makeWorld({ npcs: [npc] });
    try {
        w.win.getTutorialManager = () => tm;
        w.nm._handleEventMapping('caller', 'room_entered:main_office_area', ring, {});
        await w.advance(2000);
        assert.equal(w.ringer.stateOf('caller'), 'ringing', 'rings flow behind a stuck flag');
    } finally { w.restore(); }

    // Control: with the prompt due (settle delay / debounce / showing) the same ring is held
    const w2 = makeWorld({ npcs: [npc] });
    try {
        tm.promptDue = true;
        w2.win.getTutorialManager = () => tm;
        w2.nm._handleEventMapping('caller', 'room_entered:main_office_area', ring, {});
        await w2.advance(2000);
        assert.notEqual(w2.ringer.stateOf('caller'), 'ringing', 'held while the prompt is due');
        tm.promptDue = false;
        await w2.advance(1500);
        assert.equal(w2.ringer.stateOf('caller'), 'ringing', 'rings once it is not due');
    } finally { w2.restore(); }
    // End the wait: the flag clears, the debounce passes, the modal opens on the page's document and is answered
    tm.promptDue = false;
    stuck = false;
    await new Promise(r => setTimeout(r, 150));
    document.getElementById('tutorial-no').click();
    assert.equal(await answer, false);
});
